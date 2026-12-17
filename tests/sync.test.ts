import { describe, expect, it } from 'vitest'
import type { AppData } from '../src/domain/types'
import { decrypt, deriveKey, encrypt, exportKey, importKey } from '../src/sync/crypto'
import { choose } from '../src/sync/merge'

const d = (updatedAt: string) => ({ updatedAt }) as AppData

describe('暗号化', () => {
  it('同じパスワードとユーザーなら復号でき、違えば失敗する', async () => {
    const k = await deriveKey('pass-1234', 'money-roadmap:u1')
    const box = await encrypt(k, '{"bank":203315}')
    expect(box).not.toContain('203315')
    expect(await decrypt(k, box)).toBe('{"bank":203315}')
    const k2 = await importKey(await exportKey(k))
    expect(await decrypt(k2, box)).toBe('{"bank":203315}')
    const wrong = await deriveKey('pass-9999', 'money-roadmap:u1')
    await expect(decrypt(wrong, box)).rejects.toThrow()
    const otherUser = await deriveKey('pass-1234', 'money-roadmap:u2')
    await expect(decrypt(otherUser, box)).rejects.toThrow()
  })
  it('毎回ちがう暗号文になる', async () => {
    const k = await deriveKey('p', 's')
    expect(await encrypt(k, 'x')).not.toBe(await encrypt(k, 'x'))
  })
})

describe('どちらのデータを使うか', () => {
  const old = d('2026-12-16T01:00:00.000Z')
  const neu = d('2026-12-16T02:00:00.000Z')
  it('片方しか無ければそれ', () => {
    expect(choose(null, null, false)).toBe('none')
    expect(choose(old, null, false)).toBe('local')
    expect(choose(null, old, true)).toBe('remote')
  })
  it('未送信の変更があり手元が新しいときだけ手元', () => {
    expect(choose(neu, old, true)).toBe('local')
    expect(choose(neu, old, false)).toBe('remote')
    expect(choose(old, neu, true)).toBe('remote')
  })
})

// ---- 2台の端末とサーバーを模した同期テスト ----
import { syncOnce } from '../src/sync/engine'
import { SCHEMA_VERSION } from '../src/domain/types'

function server() {
  let row: { payload: string; version: number } | null = null
  return {
    get row() {
      return row
    },
    pull: async () => (row ? { ...row } : null),
    push: async (payload: string, base: number) => {
      if ((row?.version ?? 0) !== base) return 'conflict' as const
      row = { payload, version: base + 1 }
      return 'ok' as const
    },
    wipe: () => {
      row = null
    },
  }
}

function device(srv: ReturnType<typeof server>) {
  let data: AppData | null = null
  let meta = { version: 0, dirty: false }
  const dev = {
    get data() {
      return data
    },
    get meta() {
      return meta
    },
    edit(bank: number, at: string) {
      data = {
        schemaVersion: SCHEMA_VERSION,
        name: '',
        balance: { date: '2026-12-16', bank, cardUnpaid: 0, setAt: at },
        plan: { endDate: '2028-02-29', target: 100000 },
        fixed: [],
        variable: [],
        cardBills: {},
        theme: 'system',
        updatedAt: at,
      }
      meta = { ...meta, dirty: true }
    },
    sync: () =>
      syncOnce({
        pull: srv.pull,
        push: srv.push,
        encrypt: async (t) => `enc:${t}`,
        decrypt: async (p) => p.slice(4),
        getLocal: () => data,
        setLocal: (d) => {
          data = d
        },
        getMeta: () => meta,
        setMeta: (m) => {
          meta = m
        },
      }),
  }
  return dev
}

describe('2台での同期', () => {
  it('PCで入れたデータがスマホに届き、スマホの変更がPCに戻る', async () => {
    const srv = server()
    const pc = device(srv)
    const phone = device(srv)
    pc.edit(200000, '2026-12-16T01:00:00.000Z')
    await pc.sync()
    expect(srv.row?.version).toBe(1)
    expect(srv.row?.payload.startsWith('enc:')).toBe(true)
    await phone.sync()
    expect(phone.data?.balance.bank).toBe(200000)
    phone.edit(190000, '2026-12-16T02:00:00.000Z')
    await phone.sync()
    await pc.sync()
    expect(pc.data?.balance.bank).toBe(190000)
    expect(pc.meta).toEqual({ version: 2, dirty: false })
  })

  it('同期前に両方で変更したら、あとで変更した方が残る', async () => {
    const srv = server()
    const pc = device(srv)
    const phone = device(srv)
    pc.edit(1, '2026-12-16T01:00:00.000Z')
    await pc.sync()
    await phone.sync()
    pc.edit(2, '2026-12-16T03:00:00.000Z') // 新しい
    phone.edit(3, '2026-12-16T02:00:00.000Z')
    await phone.sync() // スマホが先に送る
    await pc.sync() // PCは競合→自分の方が新しいので送り直す
    await phone.sync()
    expect(pc.data?.balance.bank).toBe(2)
    expect(phone.data?.balance.bank).toBe(2)
    expect(srv.row?.version).toBe(3)
  })

  it('変更が無ければ何も送らない', async () => {
    const srv = server()
    const pc = device(srv)
    pc.edit(1, '2026-12-16T01:00:00.000Z')
    await pc.sync()
    await pc.sync()
    await pc.sync()
    expect(srv.row?.version).toBe(1)
  })

  it('ほかの端末で初期化されたら、こちらも空になる', async () => {
    const srv = server()
    const pc = device(srv)
    const phone = device(srv)
    pc.edit(1, '2026-12-16T01:00:00.000Z')
    await pc.sync()
    await phone.sync()
    srv.wipe()
    await phone.sync()
    expect(phone.data).toBeNull()
  })

  it('ログイン前に入れていたデータは、サーバーが空なら送られる', async () => {
    const srv = server()
    const phone = device(srv)
    phone.edit(5, '2026-12-16T01:00:00.000Z')
    await phone.sync()
    expect(srv.row?.version).toBe(1)
    expect(phone.meta.dirty).toBe(false)
  })
})

describe('名前を消す', () => {
  it('サーバーに名前入りのデータが残っていたら、消した状態で保存し直す', async () => {
    const srv = server()
    const pc = device(srv)
    pc.edit(1, '2026-12-16T01:00:00.000Z')
    // 以前の版が名前入りで保存していた状態を作る
    await srv.push(`enc:${JSON.stringify({ ...pc.data, name: 'テスト 太郎' })}`, 0)
    const phone = device(srv)
    await phone.sync()
    expect(phone.data?.name).toBe('')
    expect(srv.row?.payload).not.toContain('テスト 太郎')
    expect(srv.row?.version).toBe(2)
  })
})

import { exportEncryptedBackup, importEncryptedBackup, isEncryptedBackup } from '../src/domain/backup'

describe('パスワード付きバックアップ', () => {
  const sample: AppData = {
    schemaVersion: SCHEMA_VERSION,
    name: '',
    balance: { date: '2026-12-31', bank: 123456, cardUnpaid: 0, setAt: '2026-12-31T00:00:00.000Z' },
    plan: { endDate: '2028-02-29', target: 100000 },
    fixed: [],
    variable: [],
    cardBills: {},
    theme: 'system',
    updatedAt: '2026-12-31T00:00:00.000Z',
  }

  it('中身は平文で入らず、正しいパスワードでだけ戻せる', async () => {
    const file = await exportEncryptedBackup(sample, 'correct horse')
    expect(isEncryptedBackup(file)).toBe(true)
    expect(file).not.toContain('123456')
    const ok = await importEncryptedBackup(file, 'correct horse')
    expect(ok.ok && ok.data.balance.bank).toBe(123456)
    const ng = await importEncryptedBackup(file, 'wrong password')
    expect(ng.ok).toBe(false)
  }, 20000)
})
