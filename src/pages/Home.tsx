import { CreditCard, Landmark, Pencil, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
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
  const now = fc.balanceAt(today)

  return (
    <div className="space-y-4">
      {/* いちばん大事な数字：いまの銀行残高 */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-navy-600 via-navy-800 to-navy-950 p-6 text-white shadow-[0_20px_40px_-16px_rgba(13,29,54,0.7)] ring-1 ring-inset ring-white/10">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-navy-300/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-10 h-56 w-56 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-navy-100/90">
              <Landmark size={14} />
              いまの銀行残高
            </span>
            <button onClick={() => setBalanceOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white ring-1 ring-inset ring-white/15 backdrop-blur transition hover:bg-white/15 active:scale-95">
              <RefreshCw size={12} />
              残高を合わせる
            </button>
          </div>
          <div className={cx('num mt-3 flex items-baseline gap-1 font-bold tracking-tight', now < 0 && 'text-rose-200')}>
            <span className="text-[52px] leading-none">{now < 0 ? '−' : ''}{Math.abs(Math.round(now)).toLocaleString('ja-JP')}</span>
            <span className="text-xl font-semibold text-white/70">円</span>
          </div>
          <div className="mt-2.5 text-[12px] text-navy-100/80">{formatDateJa(data.balance.date > today ? data.balance.date : today)}の時点</div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に銀行残高が {yen(fc.lowest.balance)} になります。
        </Notice>
      )}

      {/* 0円の引き落としは出さない。両方0円なら欄ごと隠す */}
      {(billNow.amount !== 0 || billNext.amount !== 0) && (
        <Card className="!py-2">
          {billNow.amount !== 0 && <BillRow label="今月末のカード" sub={`${formatMonthJa(billNow.month)}分`} b={billNow} included={billNow.date <= data.balance.date} onEdit={() => setBillEdit(billNow)} />}
          {billNext.amount !== 0 && <BillRow label="来月末のカード" sub={`${formatMonthJa(billNext.month)}分`} b={billNext} onEdit={() => setBillEdit(billNext)} />}
        </Card>
      )}

      {/* 自由に使えるお金 */}
      <Card>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">自由に使えるお金</span>
          <StatusBadge level={ok ? 'good' : 'bad'}>{ok ? '目標達成ペース' : '目標に足りません'}</StatusBadge>
        </div>
        <div className={cx('num mt-1.5 flex items-baseline gap-1 font-bold tracking-tight text-navy-900 dark:text-white', !ok && '!text-rose-600 dark:!text-rose-400')}>
          <span className="text-[34px] leading-none">{ok ? '' : '−'}{Math.abs(fc.margin).toLocaleString('ja-JP')}</span>
          <span className="text-base font-semibold text-slate-400">円</span>
        </div>
        <div className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
          {ok ? (
            <>
              月 <b className="num text-slate-800 dark:text-slate-100">{yen(Math.max(0, fc.perMonth))}</b> くらいまで・あと{fc.monthsLeft}か月
            </>
          ) : (
            <>月 {yen(Math.ceil(-fc.margin / Math.max(1, fc.monthsLeft)))} ずつ減らす必要があります</>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Tile label={`${end}の残高`} value={yen(fc.final)} />
          <Tile label="カード未払いを引くと" value={yen(real)} />
        </div>
        <div className="mt-3 text-[11px] text-slate-400">目標：{end}に{yen(data.plan.target)}を残す</div>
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

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3.5 py-3 ring-1 ring-inset ring-slate-200/70 dark:bg-white/[0.04] dark:ring-white/[0.06]">
      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
      <div className="num mt-0.5 text-[17px] font-semibold">{value}</div>
    </div>
  )
}

const TONE = {
  navy: 'bg-navy-50 text-navy-600 dark:bg-navy-400/15 dark:text-navy-200',
  violet: 'bg-violet-50 text-violet-600 dark:bg-violet-400/15 dark:text-violet-200',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
}

function Row({ icon, tone, label, sub, value, big, bad, muted, children }: { icon: ReactNode; tone: keyof typeof TONE; label: string; sub?: string; value: string; big?: boolean; bad?: boolean; muted?: boolean; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0 dark:border-white/[0.05]">
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', TONE[tone])}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
        {sub && <span className="block text-[11px] text-slate-400">{sub}</span>}
      </span>
      <span className="flex items-center gap-0.5">
        <span className={cx('num font-semibold', big && 'text-lg font-bold', bad && 'text-rose-600', muted && 'text-xs font-medium text-slate-400')}>{value}</span>
        {children}
      </span>
    </div>
  )
}

function BillRow({ label, sub, b, onEdit, included }: { label: string; sub: string; b: CardBill; onEdit: () => void; included?: boolean }) {
  const icon = <CreditCard size={17} />
  if (included) return <Row icon={icon} tone="violet" label={label} sub={sub} value="引き落とし済み" muted />
  return (
    <Row icon={icon} tone="violet" label={label} sub={sub + (b.manual ? '・手入力' : '')} value={yen(b.amount)}>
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
      const cardExtra = { ...d.cardExtra }
      if (v === undefined || v === b.used) delete cardExtra[b.month]
      else cardExtra[b.month] = v - b.used
      return { ...d, cardExtra }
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
