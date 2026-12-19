import { Eye, EyeOff, Landmark, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { BalanceChart } from '../components/BalanceChart'
import { BalanceForm } from '../components/BalanceForm'
import { Card, Modal, Notice, StatusBadge, cx } from '../components/ui'
import { formatDateJa } from '../domain/dates'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

// アプリを開いた直後は残高を隠す（開いている間は、表示したらそのまま）
let revealed = false

export function Home() {
  const { data, fc, today } = useApp()
  const [balanceOpen, setBalanceOpen] = useState(false)
  const [shown, setShown] = useState(revealed)
  const toggle = () => {
    revealed = !shown
    setShown(revealed)
  }
  const ok = fc.margin >= 0
  const end = formatDateJa(data.plan.endDate)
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
          <button
            type="button"
            onClick={toggle}
            aria-label={shown ? '残高を隠す' : '残高を表示'}
            className={cx('num mt-3 flex w-full items-center gap-3 text-left font-bold tracking-tight', shown && now < 0 && 'text-rose-200')}
          >
            {shown ? (
              <span className="flex items-baseline gap-1">
                <span className="text-[52px] leading-none">{now < 0 ? '−' : ''}{Math.abs(Math.round(now)).toLocaleString('ja-JP')}</span>
                <span className="text-xl font-semibold text-white/70">円</span>
              </span>
            ) : (
              <span className="text-[44px] leading-[52px] tracking-[0.15em] text-white/80">••••••</span>
            )}
            <span className="ml-auto rounded-full bg-white/10 p-2 text-white/70 ring-1 ring-inset ring-white/15">
              {shown ? <EyeOff size={16} /> : <Eye size={16} />}
            </span>
          </button>
          <div className="mt-2.5 text-[12px] text-navy-100/80">{formatDateJa(data.balance.date > today ? data.balance.date : today)}の時点</div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に銀行残高が {yen(fc.lowest.balance)} になります。
        </Notice>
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
        <div className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-white/[0.06]">目標：{end}に{yen(data.plan.target)}を残す</div>
      </Card>

      <Card title="月末の銀行残高">
        <BalanceChart fc={fc} target={data.plan.target} />
      </Card>

      <Modal open={balanceOpen} onClose={() => setBalanceOpen(false)} title="残高を合わせる">
        <BalanceForm onDone={() => setBalanceOpen(false)} />
      </Modal>
    </div>
  )
}
