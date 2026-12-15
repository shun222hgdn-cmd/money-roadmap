import { useState } from 'react'
import { yen } from '../domain/money'
import { useApp } from '../state/store'
import { Button, Field, MoneyInput } from './ui'

/** いまの残高を合わせる（予定がずれたときにいつでも設定し直せる） */
export function BalanceForm({ onDone }: { onDone: () => void }) {
  const { data, today, update, fc } = useApp()
  const [bank, setBank] = useState<number | null>(null)
  const [card, setCard] = useState<number | null>(data.balance.date === today ? data.balance.cardUnpaid : null)
  const calc = fc.balanceAt(today)
  const next = bank === null ? null : bank - (card ?? 0)

  const save = () => {
    if (bank === null) return
    update((d) => ({ ...d, balance: { date: today, bank, cardUnpaid: card ?? 0, setAt: new Date().toISOString() } }), '残高を合わせました')
    onDone()
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        銀行アプリの残高を入れると、今日までの収支はその残高に含まれているものとして、ここから先を計算し直します。
      </p>
      <Field label="いまの銀行残高">
        <MoneyInput value={bank} onChange={setBank} autoFocus className="[&_input]:py-3 [&_input]:text-xl [&_input]:font-bold" />
      </Field>
      <Field label="まだ引き落とされていないカードの請求（任意）" hint="カードで払って銀行からまだ引かれていない分">
        <MoneyInput value={card} onChange={setCard} />
      </Field>
      <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-white/5">
        アプリの計算では今日の残高は <b className="num">{yen(calc)}</b>
        {next !== null && (
          <div className="mt-1">
            新しい残高 <b className="num">{yen(next)}</b>（差 {next - calc >= 0 ? '+' : ''}
            {yen(next - calc)}）
          </div>
        )}
      </div>
      <Button variant="primary" size="lg" className="w-full" disabled={bank === null} onClick={save}>
        この残高に合わせる
      </Button>
    </div>
  )
}
