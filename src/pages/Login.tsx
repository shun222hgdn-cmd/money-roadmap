import { useState } from 'react'
import { Button, Field, Notice } from '../components/ui'
import { useStore } from '../state/store'

export function Login() {
  const { signIn } = useStore()
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id.trim() || !pw) return
    setBusy(true)
    setError('')
    const err = await signIn(id, pw)
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-14">
      <div className="mb-8 text-center">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="mx-auto h-14 w-14" />
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 dark:text-white">Money Roadmap</h1>
        <p className="mt-2 text-sm text-slate-500">ログインすると、スマホとPCで同じデータを使えます</p>
      </div>
      <form onSubmit={submit} className="card space-y-4 p-5">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="ID">
          <input className="field" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus />
        </Field>
        <Field label="パスワード">
          <input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !id.trim() || !pw}>
          {busy ? 'ログイン中…' : 'ログイン'}
        </Button>
      </form>
      <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
        データはこの端末でパスワードを使って暗号化してから保存します。サーバー側では中身を読めません。
      </p>
    </div>
  )
}
