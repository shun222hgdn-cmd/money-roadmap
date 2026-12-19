import { Wallet } from 'lucide-react'
import { useState } from 'react'
import { BalanceChart } from '../components/BalanceChart'
import { Card, Notice, cx } from '../components/ui'
import { formatDateJa } from '../domain/dates'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

// アプリを開いた直後は残高を隠す（開いている間は、表示したらそのまま）
let revealed = false

export function Home() {
  const { data, fc, today } = useApp()
  const [shown, setShown] = useState(revealed)
  const toggle = () => {
    revealed = !shown
    setShown(revealed)
  }
  const ok = fc.margin >= 0
  const now = fc.balanceAt(today)

  return (
    <div className="space-y-4">
      {/* いちばん大事な数字：いまの銀行残高 */}
      <section
        role="button"
        tabIndex={0}
        aria-label={shown ? '残高を隠す' : '残高を表示'}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            toggle()
          }
        }}
        className="relative cursor-pointer select-none overflow-hidden rounded-[28px] outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] bg-gradient-to-br from-navy-600 via-navy-800 to-navy-950 p-6 text-white shadow-[0_20px_40px_-16px_rgba(13,29,54,0.7)] ring-1 ring-inset ring-white/10">
        {/* 光の玉はぼかし(filter)を使わずグラデーションで描く。iPhoneで数字を書き換えたとき、ぼかしのせいで四角い跡が残るため */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(260px 220px at 92% -8%, rgba(125,160,214,0.28), transparent 70%), radial-gradient(260px 220px at 8% 115%, rgba(52,211,153,0.14), transparent 70%)',
          }}
        />
        <div className="relative flex min-h-[112px] flex-col justify-between gap-3">
          <div className="text-[12px] font-medium tracking-wide text-white/55">{formatDateJa(data.balance.date > today ? data.balance.date : today)}の時点</div>
          {/* 表示・非表示で高さが変わらないよう、数字の行は高さを固定。
              iPhoneでは「,」の下の部分が枠の外にはみ出すと、隠したときに消し残りが出るので、
              行の高さに余裕を持たせて文字を枠の中に収め、行ごと独立して描き直させる */}
          <div className={cx('num flex h-[60px] items-end overflow-hidden font-bold text-white [transform:translateZ(0)]', shown && now < 0 && '!text-rose-200')}>
            {shown ? (
              <span className="flex items-baseline gap-1.5">
                <span className="text-[48px] leading-[1.25] tracking-[-0.03em]">{now < 0 ? '−' : ''}{Math.abs(Math.round(now)).toLocaleString('ja-JP')}</span>
                <span className="text-lg font-semibold text-white/60">円</span>
              </span>
            ) : (
              <span className="flex items-center gap-2.5 pb-[18px]">
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className="h-3 w-3 rounded-full bg-white/75" />
                ))}
              </span>
            )}
          </div>
        </div>
      </section>

      {fc.lowest.balance < 0 && (
        <Notice tone="bad">
          {formatDateJa(fc.lowest.date)}に銀行残高が {yen(fc.lowest.balance)} になります。
        </Notice>
      )}

      {/* 自由に使えるお金：大きな数字を主役に、下の段で「1か月あたり」を左右に振り分ける */}
      <Card className="!p-0 overflow-hidden">
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center gap-2">
            <span className={cx('flex h-7 w-7 items-center justify-center rounded-xl', ok ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300')}>
              <Wallet size={15} />
            </span>
            <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">自由に使えるお金</span>
          </div>
          <div className={cx('num mt-3 flex items-baseline font-bold tracking-[-0.03em] text-navy-900 dark:text-white', !ok && '!text-rose-600 dark:!text-rose-400')}>
            {!ok && <span className="mr-0.5 text-[30px] leading-none">−</span>}
            <span className="text-[40px] leading-none">{Math.abs(fc.margin).toLocaleString('ja-JP')}</span>
            <span className="ml-1 text-[17px] font-semibold tracking-normal text-slate-400">円</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
          {ok ? (
            <>
              <span className="text-[12px] text-slate-500 dark:text-slate-400">1か月あたり</span>
              <span className="num flex items-baseline gap-0.5 font-semibold text-slate-800 dark:text-slate-100">
                <span className="text-[17px] tracking-tight">{Math.max(0, fc.perMonth).toLocaleString('ja-JP')}</span>
                <span className="text-[11px] font-medium text-slate-400">円 / 月</span>
              </span>
            </>
          ) : (
            <span className="text-[12px] font-semibold text-rose-600 dark:text-rose-400">目標に足りません</span>
          )}
        </div>
      </Card>

      <Card>
        <BalanceChart fc={fc} />
      </Card>
    </div>
  )
}
