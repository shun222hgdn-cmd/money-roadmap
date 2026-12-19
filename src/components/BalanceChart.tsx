import { useEffect, useId, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthJa, formatMonthShort, monthOf } from '../domain/dates'
import type { Forecast } from '../domain/engine'
import { yen, yenShort } from '../domain/money'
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

/** 月末残高の推移。なぞると、その月の残高が小さく出る */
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

  const max = Math.max(0, ...rows.map((r) => r.end))
  const min = Math.min(0, ...rows.map((r) => r.end))
  // 0円のところで色を切り替える（プラスは青、マイナスは赤）
  const zero = max === min ? 1 : max / (max - min)

  if (!cur) return null

  return (
    <div>
      <div className="-mx-1 touch-pan-y select-none" style={{ height }} role="img" aria-label="月末残高の推移">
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
            <Tooltip
              cursor={{ stroke: c.axis, strokeOpacity: 0.5, strokeWidth: 1 }}
              content={({ active: on, payload }) => {
                if (!on || !payload?.length) return null
                const r = payload[0].payload as Row
                return (
                  <div className="rounded-xl bg-white/95 px-2.5 py-1.5 text-[11px] shadow-lg ring-1 ring-slate-200 backdrop-blur dark:bg-[#0f1828]/95 dark:ring-white/10">
                    <div className="text-slate-500 dark:text-slate-400">{formatMonthJa(r.month)}末</div>
                    <div className={cx('num text-[13px] font-bold', r.end < 0 && 'text-rose-600 dark:text-rose-400')}>{yen(r.end)}</div>
                  </div>
                )
              }}
            />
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
    </div>
  )
}
