import { FileJson, PenLine } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Field, MoneyInput, Notice } from '../components/ui'
import { importJson } from '../domain/backup'
import { addMonths, monthOf } from '../domain/dates'
import { SCHEMA_VERSION } from '../domain/types'
import { useStore } from '../state/store'

export function Setup() {
  const { replace, today, auth } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [manual, setManual] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [bank, setBank] = useState<number | null>(null)
  const [card, setCard] = useState<number | null>(null)
  const [target, setTarget] = useState<number | null>(100000)
  const [endDate, setEndDate] = useState('2028-02-29')

  const onFile = async (f?: File) => {
    if (!f) return
    const r = importJson(await f.text())
    if (r.ok) replace(r.data, 'データを読み込みました')
    else setErrors(r.errors)
  }

  const start = () => {
    if (bank === null || target === null) return setErrors(['残高と目標を入力してください'])
    if (endDate <= today) return setErrors(['最終日は明日以降にしてください'])
    const now = new Date().toISOString()
    replace(
      {
        schemaVersion: SCHEMA_VERSION,
        name: '',
        balance: { date: today, bank, cardUnpaid: 0, setAt: now },
        plan: { endDate, target },
        fixed: [],
        variable: [],
        cardBills: card ? { [addMonths(monthOf(today), -1)]: card } : {},
        theme: 'system',
        updatedAt: now,
      },
      'はじめましょう。まず固定の収支を登録します',
    )
    location.hash = '#/records'
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 py-12">
      <div className="mb-8 text-center">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="mx-auto h-14 w-14" />
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 dark:text-white">Money Roadmap</h1>
        <p className="mt-2 text-sm text-slate-500">収支を入れると、目標の日に残るお金と、自由に使えるお金がわかります</p>
      </div>
      {errors.length > 0 && <div className="mb-4"><Notice tone="bad">{errors.join(' / ')}</Notice></div>}
      {!manual ? (
        <div className="space-y-3">
          <button onClick={() => fileRef.current?.click()} className="card flex w-full items-start gap-4 p-5 text-left">
            <FileJson className="mt-0.5 shrink-0 text-navy-600 dark:text-navy-200" />
            <div>
              <div className="font-semibold">データファイルを読み込む</div>
              <div className="mt-1 text-sm text-slate-500">private/personal.json やバックアップを選びます</div>
            </div>
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button onClick={() => setManual(true)} className="card flex w-full items-start gap-4 p-5 text-left">
            <PenLine className="mt-0.5 shrink-0 text-navy-600 dark:text-navy-200" />
            <div>
              <div className="font-semibold">残高と目標を入力して始める</div>
            </div>
          </button>
        </div>
      ) : (
        <div className="card space-y-4 p-5">
          <Field label="いまの銀行残高"><MoneyInput value={bank} onChange={setBank} autoFocus /></Field>
          <Field label="今月末に引き落とされるカード代（任意）" hint="先月のカード利用分"><MoneyInput value={card} onChange={setCard} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="最終日"><input type="date" className="field" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
            <Field label="最終日に残したい金額"><MoneyInput value={target} onChange={setTarget} /></Field>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setManual(false)}>戻る</Button>
            <Button variant="primary" className="flex-1" onClick={start}>はじめる</Button>
          </div>
        </div>
      )}
      <p className="mt-8 text-center text-xs text-slate-500">
        {auth === 'ready' ? '入力したデータは暗号化して保存し、ログインしたほかの端末にも反映されます。' : 'データはこのブラウザ内にだけ保存され、外部へは送信されません。'}
      </p>
    </div>
  )
}
