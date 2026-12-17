import { useState } from 'react'
import { Button, Field, Notice } from '../components/ui'
import { useStore, type MfaStep } from '../state/store'

export function Login() {
  const { signIn, mfa } = useStore()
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
    setPw('')
    if (err) setError(err)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-sm px-5 py-14">
      <div className="mb-8 text-center">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="mx-auto h-14 w-14" />
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 dark:text-white">Money Roadmap</h1>
      </div>
      {mfa ? (
        <CodeStep step={mfa} />
      ) : (
        <form onSubmit={submit} className="card space-y-4 p-5">
          {error && <Notice tone="bad">{error}</Notice>}
          <Field label="ID">
            <input className="field" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus />
          </Field>
          <Field label="パスワード">
            <input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !id.trim() || !pw}>
            {busy ? 'ログイン中…' : '次へ'}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
        パスワードと認証アプリの6桁コードの2段階でログインします。データは端末で暗号化してから保存するので、サーバー側では中身を読めません。
      </p>
    </div>
  )
}

/** 2段階認証：初回は認証アプリに登録してから、2回目以降はコードだけ */
function CodeStep({ step }: { step: MfaStep }) {
  const { verifyCode, cancelMfa } = useStore()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const err = await verifyCode(code)
    setBusy(false)
    if (err) {
      setError(err)
      setCode('')
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      {error && <Notice tone="bad">{error}</Notice>}
      {step.mode === 'enroll' ? (
        <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-navy-900 dark:text-white">はじめに認証アプリを登録します</p>
          <p>Google Authenticator などの認証アプリで、このQRコードを読み取ってください。</p>
          <img src={step.qr} alt="認証アプリ登録用のQRコード" className="mx-auto h-44 w-44 rounded-xl bg-white p-2" />
          <p>
            スマホでこの画面を見ているときは{' '}
            <a href={step.uri} className="font-semibold text-navy-700 underline dark:text-navy-200">
              認証アプリで開く
            </a>{' '}
            か、次のキーをアプリに手で入れてください。
          </p>
          <code className="block break-all rounded-lg bg-slate-100 px-3 py-2 text-xs select-all dark:bg-white/10">{step.secret}</code>
          <p className="text-xs text-amber-700 dark:text-amber-400">このキーは他人に見せないでください。スマホをなくしたときのために、認証アプリのバックアップをオンにしておくと安心です。</p>
        </div>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300">認証アプリに出ている6桁のコードを入れてください。</p>
      )}
      <Field label="6桁のコード">
        <input
          className="field num text-center text-2xl tracking-[0.4em]"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
        />
      </Field>
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || code.length !== 6}>
        {busy ? '確認中…' : 'ログイン'}
      </Button>
      <button type="button" onClick={() => void cancelMfa()} className="w-full text-center text-xs text-slate-500 underline">
        最初からやり直す
      </button>
    </form>
  )
}
