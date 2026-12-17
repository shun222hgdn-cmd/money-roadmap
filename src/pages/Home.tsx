import { Pencil, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BalanceChart } from '../components/BalanceChart'
import { BalanceForm } from '../components/BalanceForm'
import { Button, Card, Modal, MoneyInput, Notice, cx } from '../components/ui'
import { addMonths, formatDateJa, formatMonthJa, monthOf } from '../domain/dates'
import type { CardBill } from '../domain/engine'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

export function Home() {
  const { data, fc, today } = useApp()
  const [balanceOpen, setBalanceOpen] = useState(false)
  const [billEdit, setBillEdit] = useState<CardBill | null>(null)
  const ok = fc.margin >= 0
  const end = formatDateJa(data.plan.endDate)
  const thisMonth = monthOf(today)
  const billNow = fc.bill(addMonths(thisMonth, -1)) // 今月末に引かれる（先月利用分）
  const billNext = fc.bill(thisMonth) // 来月末に引かれる（今月利用分）
  const real = fc.final - fc.unpaidAtEnd
  // 返済（名前に「返済」を含むこれからの支出）のあとの残高
  const repay = data.variable
    .filter((v) => v.kind === 'expense' && v.name.includes('返済') && v.date >= today && v.date <= data.plan.endDate)
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0]

  return (
    <div className="space-y-4">
      {/* いちばん大事な数字 */}
      <section className="rounded-3xl bg-gradient-to-br from-navy-800 to-navy-900 p-5 text-white shadow-lg dark:from-navy-700 dark:to-navy-950">
        <div className="text-sm text-navy-100">自由に使えるお金</div>
        <div className={cx('num mt-1 text-5xl font-bold tracking-tight', !ok && 'text-rose-300')}>{ok ? yen(fc.margin) : '−' + yen(-fc.margin)}</div>
        <div className="mt-1 text-sm text-navy-100">
          {ok ? <>月 <b className="num text-white">{yen(Math.max(0, fc.perMonth))}</b> くらいまで</> : '目標に足りません'}（{end}に{yen(data.plan.target)}残す）
        </div>
        <div className="mt-4 space-y-1 border-t border-white/15 pt-3 text-sm">
          <div className="flex justify-between"><span className="text-navy-100">{end}の銀行残高</span><span className="num font-semibold">{yen(fc.final)}</span></div>
          <div className="flex justify-between"><span className="text-navy-100">カード未払い分を引くと</span><span className="num font-semibold">{yen(real)}</span></div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に銀行残高が {yen(fc.lowest.balance)} になります。
        </Notice>
      )}

      <Card>
        <Row label="いまの銀行残高" value={yen(fc.balanceAt(today))} big>
          <Button size="sm" variant="ghost" aria-label="残高を合わせる" onClick={() => setBalanceOpen(true)}>
            <RefreshCw size={14} />
          </Button>
        </Row>
        <BillRow label={`今月末のカード（${formatMonthJa(billNow.month)}分）`} b={billNow} included={billNow.date <= data.balance.date} onEdit={() => setBillEdit(billNow)} />
        <BillRow label={`来月末のカード（${formatMonthJa(billNext.month)}分）`} b={billNext} onEdit={() => setBillEdit(billNext)} />
        {repay && (
          <Row label={`${repay.name}のあと（${formatMonthJa(monthOf(repay.date))}）`} value={yen(fc.balanceAt(repay.date))} bad={fc.balanceAt(repay.date) < 0} />
        )}
      </Card>

      <Card title="月末の銀行残高">
        <BalanceChart fc={fc} target={data.plan.target} />
      </Card>

      <Modal open={balanceOpen} onClose={() => setBalanceOpen(false)} title="残高を合わせる">
        <BalanceForm onDone={() => setBalanceOpen(false)} />
      </Modal>
      <Modal open={billEdit !== null} onClose={() => setBillEdit(null)} title="カードの引き落とし額">
        {billEdit && <BillEditor b={billEdit} onDone={() => setBillEdit(null)} />}
      </Modal>
    </div>
  )
}

function Row({ label, value, big, bad, children }: { label: string; value: string; big?: boolean; bad?: boolean; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 py-2.5 last:border-0 dark:border-white/5">
      <span className="text-sm text-slate-600 dark:text-slate-300">{label}</span>
      <span className="flex items-center gap-1">
        <span className={cx('num font-semibold', big && 'text-xl font-bold', bad && 'text-rose-600')}>{value}</span>
        {children}
      </span>
    </div>
  )
}

function BillRow({ label, b, onEdit, included }: { label: string; b: CardBill; onEdit: () => void; included?: boolean }) {
  if (included) return <Row label={label} value="引き落とし済み" />
  return (
    <Row label={label} value={yen(b.amount) + (b.manual ? '＊' : '')}>
      <Button size="sm" variant="ghost" aria-label="引き落とし額を変える" onClick={onEdit}>
        <Pencil size={13} />
      </Button>
    </Row>
  )
}

function BillEditor({ b, onDone }: { b: CardBill; onDone: () => void }) {
  const { update } = useApp()
  const [amount, setAmount] = useState<number | null>(b.amount)
  const set = (v: number | undefined) => {
    update((d) => {
      const cardBills = { ...d.cardBills }
      if (v === undefined) delete cardBills[b.month]
      else cardBills[b.month] = v
      return { ...d, cardBills }
    }, v === undefined ? '自動計算に戻しました' : '引き落とし額を変更しました')
    onDone()
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {formatMonthJa(b.month)}のカード利用分として、{formatDateJa(b.date)}に銀行から引かれる額です。登録したカード利用の合計は {yen(b.used)} です。
      </p>
      <div>
        <MoneyInput value={amount} onChange={setAmount} autoFocus className="[&_input]:py-3 [&_input]:text-xl [&_input]:font-bold" />
      </div>
      <div className="flex gap-2">
        {b.manual && (
          <Button onClick={() => set(undefined)}>
            自動計算に戻す
          </Button>
        )}
        <Button variant="primary" size="lg" className="flex-1" disabled={amount === null} onClick={() => amount !== null && set(amount)}>
          この額にする
        </Button>
      </div>
    </div>
  )
}
