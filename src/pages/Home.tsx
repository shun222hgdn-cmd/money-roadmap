import { Landmark, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { BalanceChart } from '../components/BalanceChart'
import { BalanceForm } from '../components/BalanceForm'
import { Button, Card, Modal, Notice, StatusBadge, cx } from '../components/ui'
import { formatDateJa, formatMonthJa } from '../domain/dates'
import { spentThisMonth } from '../domain/engine'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

export function Home() {
  const { data, fc, today } = useApp()
  const [balanceOpen, setBalanceOpen] = useState(false)
  const cur = fc.months.find((m) => m.month === today.slice(0, 7)) ?? fc.months[0]
  const spent = spentThisMonth(data, today)
  const ok = fc.margin >= 0
  const end = formatDateJa(data.plan.endDate)

  return (
    <div className="space-y-4">
      {/* いちばん大事な数字 */}
      <section className="rounded-3xl bg-gradient-to-br from-navy-800 to-navy-900 p-5 text-white shadow-lg sm:p-7 dark:from-navy-700 dark:to-navy-950">
        <div className="text-sm text-navy-100">{end}まで、目標を残して自由に使えるお金</div>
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
            <div className="text-[11px] text-navy-100">{end}の予測残高</div>
            <div className="num text-lg font-semibold">{yen(fc.final)}</div>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <div className="text-[11px] text-navy-100">目標</div>
            <div className="num text-lg font-semibold">{yen(data.plan.target)}</div>
          </div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に残高が {yen(fc.lowest.balance)} になる見込みです。支払いの時期か金額を見直してください。
        </Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="いまの残高"
          icon={<Landmark size={15} />}
          action={
            <Button size="sm" onClick={() => setBalanceOpen(true)}>
              <RefreshCw size={13} />
              残高を合わせる
            </Button>
          }
        >
          <div className="num text-3xl font-bold">{yen(fc.balanceAt(today))}</div>
          <div className="mt-1 text-xs text-slate-500">
            {formatDateJa(data.balance.date)}に合わせた残高
            {data.balance.cardUnpaid > 0 && `（銀行 ${yen(data.balance.bank)} − カード未払い ${yen(data.balance.cardUnpaid)}）`}
            から計算
          </div>
        </Card>

        <Card title={`${formatMonthJa(cur.month)}の収支`}>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <Row label="固定の収入" v={cur.fixedIncome} plus />
            <Row label="固定の支出" v={cur.fixedExpense} />
            <Row label="変動の収入" v={cur.variableIncome} plus />
            <Row label="変動の支出" v={cur.variableExpense} />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm dark:border-white/5">
            <span className="text-slate-500">今月使ったお金（変動の支出・済み）</span>
            <span className="num font-semibold">{yen(spent)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-sm">
            <span className="text-slate-500">月末の予測残高</span>
            <span className="num font-semibold">{yen(cur.end)}</span>
          </div>
        </Card>
      </div>

      <Card title="残高の見通し" action={<StatusBadge level={!ok ? 'bad' : fc.margin < 10000 ? 'warn' : 'good'}>{!ok ? '目標未達' : fc.margin < 10000 ? 'ぎりぎり達成' : '目標達成見込み'}</StatusBadge>}>
        <BalanceChart fc={fc} target={data.plan.target} />
      </Card>

      <Modal open={balanceOpen} onClose={() => setBalanceOpen(false)} title="残高を合わせる">
        <BalanceForm onDone={() => setBalanceOpen(false)} />
      </Modal>
    </div>
  )
}

function Row({ label, v, plus }: { label: string; v: number; plus?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={cx('num font-medium', v === 0 && 'text-slate-300 dark:text-slate-600')}>
        {v === 0 ? '—' : `${plus ? '+' : '−'}${yen(v)}`}
      </span>
    </div>
  )
}
