/** バックアップ（JSON）の書き出し・読み込み */
import { decrypt, deriveKey, encrypt } from '../sync/crypto'
import { addMonths, isValidDate, isValidMonth, monthOf } from './dates'
import { buildEntries } from './engine'
import { SCHEMA_VERSION, type AppData } from './types'

export const BACKUP_NOTICE = 'このファイルには残高や収支などの個人情報が含まれます。公開の場所に置かないでください。'

export function exportBackup(data: AppData): string {
  return JSON.stringify({ format: 'money-roadmap', notice: BACKUP_NOTICE, data }, null, 2)
}

/** 古い形式のデータを今の形式にする（中身は消さない） */
export function migrate<T>(d: T): T {
  const x = d as unknown as AppData
  if (!x || typeof x !== 'object') return d
  if (x.schemaVersion === 2 || x.schemaVersion === 3) {
    // v3まで: cardBills = 引き落とし額そのもの（手入力）。v4: cardExtra = 登録したカード利用に足す分
    const old = (x as unknown as { cardBills?: Record<string, number> }).cardBills ?? {}
    x.cardExtra = {}
    const used = new Map<string, number>()
    for (const e of buildEntries({ ...x, cardExtra: {} })) if (e.card) used.set(e.date.slice(0, 7), (used.get(e.date.slice(0, 7)) ?? 0) - e.signed)
    for (const [m, v] of Object.entries(old)) if (v - (used.get(m) ?? 0) !== 0) x.cardExtra[m] = v - (used.get(m) ?? 0)
    delete (x as unknown as { cardBills?: unknown }).cardBills
    // used は前月分の固定カードもふくめて数えたので、v5 の調整は不要
    x.schemaVersion = SCHEMA_VERSION
  }
  x.cardExtra ??= {}
  if (x.schemaVersion === 4) {
    // v5: カード払いの固定費を前月の利用分からも数える。前月分を手入力していたら、合計額が変わらないよう差を減らす
    const prev = addMonths(monthOf(x.balance.date), -1)
    if (x.cardExtra[prev] !== undefined) {
      const fixedSum = buildEntries(x)
        .filter((e) => e.card && e.type === 'fixed' && monthOf(e.date) === prev)
        .reduce((t, e) => t - e.signed, 0)
      const v = x.cardExtra[prev] - fixedSum
      if (v === 0) delete x.cardExtra[prev]
      else x.cardExtra[prev] = v
    }
    x.schemaVersion = SCHEMA_VERSION
  }
  // 名前は使わない・保存しない（個人情報を減らす）
  x.name = ''
  x.theme ??= 'system'
  for (const f of x.fixed ?? []) f.overrides ??= {}
  return d
}

export function validateData(d: unknown): string[] {
  const x = d as AppData
  const e: string[] = []
  if (!x || typeof x !== 'object') return ['データの形式が正しくありません']
  if (x.schemaVersion !== SCHEMA_VERSION) e.push('このアプリの形式のデータではありません')
  if (!x.balance || !isValidDate(x.balance.date) || !Number.isSafeInteger(x.balance.bank) || !Number.isSafeInteger(x.balance.cardUnpaid))
    e.push('残高の情報が不正です')
  if (!x.plan || !isValidDate(x.plan.endDate) || !Number.isSafeInteger(x.plan.target)) e.push('目標の情報が不正です')
  if (!Array.isArray(x.fixed) || !Array.isArray(x.variable)) e.push('収支の一覧がありません')
  for (const f of x.fixed ?? [])
    if (!Number.isSafeInteger(f.amount) || !isValidMonth(f.startMonth) || (f.endMonth && !isValidMonth(f.endMonth))) {
      e.push(`固定「${f.name}」が不正です`)
      break
    }
  for (const v of x.variable ?? [])
    if (!Number.isSafeInteger(v.amount) || !isValidDate(v.date)) {
      e.push(`変動「${v.name}」が不正です`)
      break
    }
  return e
}

export function importJson(text: string): { ok: true; data: AppData } | { ok: false; errors: string[] } {
  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['JSONとして読み込めませんでした'] }
  }
  const data = migrate((obj?.format === 'money-roadmap' ? obj.data : obj) as AppData)
  const errors = validateData(data)
  if (errors.length) return { ok: false, errors }
  return { ok: true, data }
}

// ---- パスワードで暗号化したバックアップ ----
// 中身は AES-GCM（鍵はバックアップ用パスワードから PBKDF2、ファイルごとにランダムな salt）。
// ファイルを持っていてもパスワードがなければ読めない。

export const ENCRYPTED_NOTICE = 'このファイルはパスワードで暗号化されています。読み込むにはそのパスワードが必要です。'

const randomSalt = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))

export async function exportEncryptedBackup(data: AppData, password: string): Promise<string> {
  const salt = randomSalt()
  const key = await deriveKey(password, `money-roadmap-backup:${salt}`)
  const box = JSON.parse(await encrypt(key, JSON.stringify(data)))
  return JSON.stringify({ format: 'money-roadmap', notice: ENCRYPTED_NOTICE, encrypted: { ...box, salt } }, null, 2)
}

export function isEncryptedBackup(text: string): boolean {
  try {
    return Boolean(JSON.parse(text)?.encrypted)
  } catch {
    return false
  }
}

/** パスワードが違うときは ok:false */
export async function importEncryptedBackup(text: string, password: string): Promise<ReturnType<typeof importJson>> {
  const { encrypted } = JSON.parse(text) as { encrypted: { v: number; iv: string; ct: string; salt: string } }
  try {
    const key = await deriveKey(password, `money-roadmap-backup:${encrypted.salt}`)
    return importJson(await decrypt(key, JSON.stringify({ v: encrypted.v, iv: encrypted.iv, ct: encrypted.ct })))
  } catch {
    return { ok: false, errors: ['パスワードが違います'] }
  }
}
