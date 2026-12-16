import { migrate, validateData } from '../domain/backup'
import type { AppData } from '../domain/types'
import { choose } from './merge'

export interface SyncDeps {
  pull: () => Promise<{ payload: string; version: number } | null>
  push: (payload: string, base: number) => Promise<'ok' | 'conflict'>
  encrypt: (text: string) => Promise<string>
  decrypt: (payload: string) => Promise<string>
  getLocal: () => AppData | null
  setLocal: (d: AppData | null) => void
  getMeta: () => { version: number; dirty: boolean }
  setMeta: (m: { version: number; dirty: boolean }) => void
  onSaving?: () => void
}

/**
 * サーバーと1回突き合わせる。
 * 新しい方を採用し、手元に未送信の新しい変更があれば送る。
 * 送信が競合したら（ほかの端末が先に保存）取り直してやり直す。
 */
export async function syncOnce(x: SyncDeps): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const m = x.getMeta()
    const local = x.getLocal()
    const row = await x.pull()
    let remote: AppData | null = null
    let stale = false // サーバーの中身が古い形式（名前入りなど）で、送り直しが必要
    if (row) {
      const raw = JSON.parse(await x.decrypt(row.payload)) as AppData
      stale = Boolean(raw.name)
      remote = migrate(raw)
      if (validateData(remote).length) throw new Error('invalid remote data')
    }
    const version = row?.version ?? 0
    if (x.getLocal() !== local) continue // 取得中に編集があった

    if (!row && m.version > 0 && !m.dirty) {
      // ほかの端末で初期化された
      x.setLocal(null)
      x.setMeta({ version: 0, dirty: false })
      return
    }
    const pick = choose(local, remote, m.dirty)
    if (pick === 'none') {
      x.setMeta({ version, dirty: false })
      return
    }
    if (pick === 'remote') {
      if (JSON.stringify(remote) !== JSON.stringify(local)) x.setLocal(remote)
      x.setMeta({ version, dirty: false })
      if (!stale) return
    }
    // 手元を送る（サーバーの古い形式を上書きする場合も）
    const send = pick === 'remote' ? remote! : local!
    x.onSaving?.()
    const r = await x.push(await x.encrypt(JSON.stringify(send)), version)
    if (r === 'ok') {
      const changed = x.getLocal() !== send
      x.setMeta({ version: version + 1, dirty: changed })
      if (!changed) return
    }
  }
  throw new Error('sync did not settle')
}
