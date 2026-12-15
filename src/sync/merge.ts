import type { AppData } from '../domain/types'

/**
 * 端末のデータとサーバーのデータのどちらを使うか。
 * - 片方しか無ければそれ
 * - 端末に未送信の変更があり、端末の方が新しければ端末（このあと送信する）
 * - それ以外はサーバー
 */
export function choose(local: AppData | null, remote: AppData | null, localDirty: boolean): 'local' | 'remote' | 'none' {
  if (!local && !remote) return 'none'
  if (!remote) return 'local'
  if (!local) return 'remote'
  if (localDirty && local.updatedAt > remote.updatedAt) return 'local'
  return 'remote'
}
