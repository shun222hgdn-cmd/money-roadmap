/** 端末内の保存（localStorage）。同期するときもここが手元のコピーになる */
import { migrate, validateData } from '../domain/backup'
import type { AppData } from '../domain/types'

const KEY = 'money-roadmap:data:v2'
const META = 'money-roadmap:sync'
const CRYPTO = 'money-roadmap:key'

export interface SyncMeta {
  userId: string
  /** サーバーで最後に確認した version */
  version: number
  /** まだサーバーに送っていない変更がある */
  dirty: boolean
}

const read = <T,>(k: string): T | null => {
  try {
    const raw = localStorage.getItem(k)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export const storage = {
  load(): AppData | null {
    const d = migrate(read<AppData>(KEY))
    return d && !validateData(d).length ? d : null
  },
  save(d: AppData) {
    localStorage.setItem(KEY, JSON.stringify(d))
  },
  clear() {
    localStorage.removeItem(KEY)
  },
  meta: () => read<SyncMeta>(META),
  setMeta: (m: SyncMeta | null) => (m ? localStorage.setItem(META, JSON.stringify(m)) : localStorage.removeItem(META)),
  key: () => localStorage.getItem(CRYPTO),
  setKey: (k: string | null) => (k ? localStorage.setItem(CRYPTO, k) : localStorage.removeItem(CRYPTO)),
}
