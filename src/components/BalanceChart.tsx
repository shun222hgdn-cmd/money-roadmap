import { TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthJa, formatMonthShort, monthOf } from '../domain/dates'
import type { Forecast } from '../domain/engine'
import { yenShort } from '../domain/money'
import { cx } from './ui'

function useDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const read = () => setDark(document.documentElement.classList.contains('dark'))
    read() // 初回表示のあとにテーマが付いた場合も拾う
    const ob = new MutationObserver(read)
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => ob.disconnect()
  }, [])
  return dark
}

type Row = { label: string; month: string; end: number }

/**
 * 月末残高の推移。
 * 上の大きな数字は、指でなぞった（マウスを乗せた）月の月末残高。離すと今月に戻る。
 */
export function BalanceChart({ fc, height = 200 }: { fc: Forecast; height?: number }) {
  const dark = useDark()
  const uid = useId().replace(/:/g, '')
  const c = dark
    ? { line: '#4f9cf5', lineFrom: '#2f6fc4', bad: '#fb7185', grid: 'rgba(255,255,255,0.06)', axis: '#7d8aa0', surface: '#101a2c', glow: 0.45 }
    : { line: '#2577dc', lineFrom: '#7fb2ef', bad: '#e11d48', grid: '#e9edf3', axis: '#8792a2', surface: '#ffffff', glow: 0.25 }

  const rows: Row[] = useMemo(() => fc.months.map((m) => ({ label: formatMonthShort(m.month), month: m.month, end: m.end })), [fc.months])
  const nowIdx = Math.max(0, rows.findIndex((r) => r.month === monthOf(fc.today)))
  const [active, setActive] = useState<number | null>(null)
  const idx = active ?? nowIdx
  const cur = rows[idx]
  const prev = idx > 0 ? rows[idx - 1] : null
  const diff = cur && prev ? cur.end - prev.end : null

  const max = Math.max(0, ...rows.map((r) => r.end))
  const min = Math.min(0, ...rows.map((r) => r.end))
  const peak = rows.reduce((a, r) => (r.end > a.end ? r : a), rows[0])
  const low = rows.reduce((a, r) => (r.end < a.end ? r : a), rows[0])
  // 0円のところで色を切り替える（プラスは青、マイナスは赤）
  const zero = max === min ? 1 : max / (max - min)

  if (!cur) return null

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-slate-500 dark:text-slate-400">月末の銀行残高</div>
          <div className={cx('num mt-1 flex items-baseline gap-1 font-bold tracking-tight', cur.end < 0 && 'text-rose-600 dark:text-rose-400')}>
            <span className="text-[28px] leading-none">{cur.end < 0 ? '−' : ''}{Math.abs(Math.round(cur.end)).toLocaleString('ja-JP')}</span>
            <span className="text-sm font-semibold text-slate-400">円</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
            <span>
              {formatMonthJa(cur.month)}末{idx === nowIdx && active === null ? '（今月）' : ''}
            </span>
            {diff !== null && diff !== 0 && (
              <span
                className={cx(
                  'num inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
                  diff > 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300',
                )}
              >
                {diff > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {diff > 0 ? '+' : '−'}
                {Math.abs(Math.round(diff)).toLocaleString('ja-JP')}
              </span>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right text-[11px] leading-relaxed text-slate-400">
          <div>
            いちばん多い <b className="num font-semibold text-slate-600 dark:text-slate-300">{yenShort(peak.end)}</b>
          </div>
          <div>
            いちばん少ない <b className={cx('num font-semibold', low.end < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300')}>{yenShort(low.end)}</b>
          </div>
        </div>
      </div>

      <div className="-mx-1 mt-3 touch-pan-y select-none" style={{ height }} role="img" aria-label="月末残高の推移">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={rows}
            margin={{ top: 14, right: 10, bottom: 0, left: 0 }}
            onMouseMove={(s) => {
              const i = Number(s?.activeTooltipIndex)
              setActive(Number.isFinite(i) && s?.isTooltipActive ? i : null)
            }}
            onMouseLeave={() => setActive(null)}
          >
            <defs>
              {/* 線：0円より上は青、下は赤 */}
              <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset={zero} stopColor={c.line} />
                <stop offset={zero} stopColor={c.bad} />
              </linearGradient>
              <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c.line} stopOpacity={c.glow} />
                <stop offset={`${Math.max(0, zero * 100 - 1)}%`} stopColor={c.line} stopOpacity={0.02} />
                <stop offset={`${zero * 100}%`} stopColor={c.bad} stopOpacity={0.02} />
                <stop offset="100%" stopColor={c.bad} stopOpacity={c.glow} />
              </linearGradient>
              <filter id={`g${uid}`} x="-10%" y="-30%" width="120%" height="160%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <CartesianGrid vertical={false} stroke={c.grid} strokeDasharray="2 4" />
            <XAxis dataKey="label" tick={{ fill: c.axis, fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={20} dy={6} />
            <YAxis tickFormatter={(v) => yenShort(v)} tick={{ fill: c.axis, fontSize: 10 }} tickLine={false} axisLine={false} width={40} tickCount={4} />
            {min < 0 && <ReferenceLine y={0} stroke={c.bad} strokeOpacity={0.5} />}
            <Tooltip content={() => null} cursor={{ stroke: c.axis, strokeOpacity: 0.5, strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="end"
              stroke={`url(#s${uid})`}
              strokeWidth={2.5}
              strokeLinecap="round"
              fill={`url(#f${uid})`}
              style={{ filter: dark ? `url(#g${uid})` : undefined }}
              dot={false}
              activeDot={{ r: 5.5, fill: cur.end < 0 ? c.bad : c.line, stroke: c.surface, strokeWidth: 2.5 }}
              isAnimationActive
              animationDuration={700}
            />
            {/* 今月の位置 */}
            {active === null && <ReferenceDot x={rows[nowIdx].label} y={rows[nowIdx].end} r={5} fill={rows[nowIdx].end < 0 ? c.bad : c.line} stroke={c.surface} strokeWidth={2.5} ifOverflow="visible" />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 text-center text-[11px] text-slate-400">グラフをなぞると、その月の残高が見られます</p>
    </div>
  )
}
