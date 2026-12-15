/**
 * 保存先。いまはブラウザの localStorage。
 * 将来ほかの端末と同期する場合は、この load/save を差し替える。
 */
import { validateData } from '../domain/backup'
import type { AppData } from '../domain/types'

const KEY = 'money-roadmap:data:v2'

export const storage = {
  load(): AppData | null {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return null
      const d = JSON.parse(raw) as AppData
      return validateData(d).length ? null : d
    } catch {
      return null
    }
  },
  save(d: AppData) {
    localStorage.setItem(KEY, JSON.stringify(d))
  },
  clear() {
    localStorage.removeItem(KEY)
  },
}
