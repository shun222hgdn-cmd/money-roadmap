import { CreditCard, Landmark, Pencil, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { BalanceChart } from '../components/BalanceChart'
import { BalanceForm } from '../components/BalanceForm'
import { Button, Card, Modal, MoneyInput, Notice, StatusBadge, cx } from '../components/ui'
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
  const balanceLabel = data.balance.date > today ? `${formatDateJa(data.balance.date)}時点` : '今日'

  return (
    <div className="space-y-4">
      {/* いちばん大事な数字 */}
      <section className="rounded-3xl bg-gradient-to-br from-navy-800 to-navy-900 p-5 text-white shadow-lg sm:p-7 dark:from-navy-700 dark:to-navy-950">
        <div className="text-sm text-navy-100">目標（{end}に{yen(data.plan.target)}）を残して、あと自由に使えるお金</div>
        {ok ? (
          <>
            <div className="num mt-1 text-5xl font-bold tracking-tight sm:text-6xl">{yen(fc.margin)}</div>
            <div className="mt-2 text-sm text-navy-100">
              月あたり <b className="num text-lg text-white">{yen(Math.max(0, fc.perMonth))}</b> くらい（残り{fc.monthsLeft}か月）
            </div>
          </>
        ) : (
          <>
            <div className="num mt-1 text-5xl font-bold tracking-tight text-rose-300 sm:text-6xl">−{yen(-fc.margin)}</div>
            <div className="mt-2 text-sm text-rose-100">目標に足りません。支出を減らすか収入を増やす必要があります（月あたり {yen(Math.ceil(-fc.margin / Math.max(1, fc.monthsLeft)))}）。</div>
          </>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <div className="text-[11px] text-navy-100">{end}の銀行残高（予測）</div>
            <div className="num text-lg font-semibold">{yen(fc.final)}</div>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <div className="text-[11px] text-navy-100">未払いカード代を引いた実質残高</div>
            <div className="num text-lg font-semibold">{yen(real)}</div>
            {fc.unpaidAtEnd > 0 && <div className="num text-[11px] text-navy-100">翌月末に −{yen(fc.unpaidAtEnd)}</div>}
          </div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に銀行残高が {yen(fc.lowest.balance)} になる見込みです。支払いの時期か金額を見直してください。
        </Notice>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card
          title="いまの銀行残高"
          icon={<Landmark size={15} />}
          action={
            <Button size="sm" onClick={() => setBalanceOpen(true)}>
              <RefreshCw size={13} />
              残高を合わせる
            </Button>
          }
        >
          <div className="num text-3xl font-bold">{yen(fc.balanceAt(today))}</div>
          <div className="mt-1 text-xs text-slate-500">{balanceLabel}の残高（{formatDateJa(data.balance.date)}に合わせた額から計算）</div>
        </Card>

        <Card title="クレジットカードの引き落とし" icon={<CreditCard size={15} />}>
          <BillRow label={`今月末（${formatMonthJa(billNow.month)}利用分）`} b={billNow} included={billNow.date <= data.balance.date} onEdit={() => setBillEdit(billNow)} />
          <BillRow label={`来月末（${formatMonthJa(billNext.month)}利用分）`} b={billNext} onEdit={() => setBillEdit(billNext)} />
          <div className="mt-1 text-[11px] text-slate-500">登録したカード利用の合計。明細と違うときは鉛筆で金額を直せます。</div>
        </Card>
      </div>

      {repay && (
        <Card title={`${repay.name}のあと`}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className={cx('num text-2xl font-bold', fc.balanceAt(repay.date) < 0 && 'text-rose-600')}>{yen(fc.balanceAt(repay.date))}</div>
              <div className="mt-1 text-xs text-slate-500">
                {formatDateJa(repay.date)}に {yen(repay.amount)} を払ったあとの銀行残高（予測）
              </div>
            </div>
            <StatusBadge level={fc.balanceAt(repay.date) < 0 ? 'bad' : 'good'}>{fc.balanceAt(repay.date) < 0 ? '足りません' : '払えます'}</StatusBadge>
          </div>
        </Card>
      )}

      <Card title="月末の銀行残高の推移" action={<StatusBadge level={!ok ? 'bad' : fc.margin < 10000 ? 'warn' : 'good'}>{!ok ? '目標未達' : fc.margin < 10000 ? 'ぎりぎり達成' : '目標達成見込み'}</StatusBadge>}>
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

function BillRow({ label, b, onEdit, included }: { label: string; b: CardBill; onEdit: () => void; included?: boolean }) {
  if (included)
    return (
      <div className="flex items-center justify-between gap-2 py-1.5 text-sm">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="text-xs text-slate-400">残高に反映済み</span>
      </div>
    )
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <span className="text-slate-600 dark:text-slate-300">
        {label}
        {b.manual && <span className="ml-1 text-[11px] text-amber-600">手入力</span>}
      </span>
      <span className="flex items-center gap-1">
        <span className="num font-semibold">{yen(b.amount)}</span>
        <Button size="sm" variant="ghost" aria-label="引き落とし額を変える" onClick={onEdit}>
          <Pencil size={13} />
        </Button>
      </span>
    </div>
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
