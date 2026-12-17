import { useRef, useState, type ReactNode } from 'react'
import { exportEncryptedBackup, importEncryptedBackup, importJson, isEncryptedBackup } from '../domain/backup'
import type { AppData } from '../domain/types'
import { download } from '../utils/download'
import { Button, Field, Modal, Notice } from './ui'

/** バックアップの書き出し：パスワードを決めて暗号化したファイルを保存する */
export function ExportBackupModal({ open, onClose, data, today }: { open: boolean; onClose: () => void; data: AppData; today: string }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const short = pw.length > 0 && pw.length < 8
  const mismatch = pw2.length > 0 && pw !== pw2
  const close = () => {
    setPw('')
    setPw2('')
    onClose()
  }
  const save = async () => {
    setBusy(true)
    download(`money-roadmap-backup-${today}.json`, await exportEncryptedBackup(data, pw))
    setBusy(false)
    close()
  }
  return (
    <Modal open={open} onClose={close} title="バックアップを書き出す">
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">ファイルはパスワードで暗号化します。読み込むときに同じパスワードが必要なので、忘れないものにしてください。</p>
        <Field label="バックアップのパスワード（8文字以上）" error={short ? '8文字以上にしてください' : undefined}>
          <input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus />
        </Field>
        <Field label="もう一度" error={mismatch ? '一致しません' : undefined}>
          <input className="field" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        </Field>
        <Button variant="primary" size="lg" className="w-full" disabled={busy || pw.length < 8 || pw !== pw2} onClick={() => void save()}>
          {busy ? '暗号化中…' : '書き出す'}
        </Button>
      </div>
    </Modal>
  )
}

/** バックアップの読み込み：暗号化されたファイルならパスワードを聞く。open() でファイル選択を開く */
export function useBackupImport(onData: (d: AppData) => void, onError: (errors: string[]) => void): { open: () => void; ui: ReactNode } {
  const fileRef = useRef<HTMLInputElement>(null)
  const [locked, setLocked] = useState<string | null>(null)
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onFile = async (f?: File) => {
    if (!f) return
    const text = await f.text()
    if (fileRef.current) fileRef.current.value = ''
    if (isEncryptedBackup(text)) {
      setLocked(text)
      return
    }
    const r = importJson(text)
    if (r.ok) onData(r.data)
    else onError(r.errors)
  }
  const close = () => {
    setLocked(null)
    setPw('')
    setError('')
  }
  const unlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!locked) return
    setBusy(true)
    const r = await importEncryptedBackup(locked, pw)
    setBusy(false)
    if (!r.ok) return setError(r.errors.join('\n'))
    close()
    onData(r.data)
  }

  const ui = (
    <>
      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <Modal open={locked !== null} onClose={close} title="パスワードを入れてください">
        <form onSubmit={unlock} className="space-y-4">
          {error && <Notice tone="bad">{error}</Notice>}
          <p className="text-sm text-slate-600 dark:text-slate-300">このバックアップは暗号化されています。書き出したときのパスワードを入れてください。</p>
          <Field label="バックアップのパスワード">
            <input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !pw}>
            {busy ? '確認中…' : '開く'}
          </Button>
        </form>
      </Modal>
    </>
  )
  return { open: () => fileRef.current?.click(), ui }
}
