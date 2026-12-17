import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthJa, formatMonthShort } from '../domain/dates'
import type { Forecast } from '../domain/engine'
import { yen, yenShort } from '../domain/money'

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

/** 月末残高の推移と目標ライン */
export function BalanceChart({ fc, target, height = 220 }: { fc: Forecast; target: number; height?: number }) {
  const dark = useDark()
  const c = dark
    ? { line: '#338ced', goal: '#9887ef', grid: 'rgba(255,255,255,0.07)', axis: '#8b97ab', surface: '#101a2c' }
    : { line: '#257de0', goal: '#6a4ce2', grid: '#e9edf3', axis: '#8792a2', surface: '#ffffff' }
  const rows = fc.months.map((m) => ({ label: formatMonthShort(m.month), month: m.month, end: m.end }))
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke={c.line} strokeWidth="2" /></svg>
          月末の残高（予測）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke={c.goal} strokeWidth="2" strokeDasharray="4 3" /></svg>
          目標 {yenShort(target)}円
        </span>
      </div>
      <div style={{ height }} role="img" aria-label="月末残高の推移">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c.line} stopOpacity={dark ? 0.35 : 0.22} />
                <stop offset="100%" stopColor={c.line} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="label" tick={{ fill: c.axis, fontSize: 11 }} tickLine={false} axisLine={{ stroke: c.grid }} minTickGap={14} />
            <YAxis tickFormatter={(v) => yenShort(v)} tick={{ fill: c.axis, fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
            <ReferenceLine y={target} stroke={c.goal} strokeDasharray="5 4" strokeWidth={1.5} />
            <ReferenceLine y={0} stroke={c.axis} />
            <Tooltip
              cursor={{ stroke: c.axis, strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const r = payload[0].payload as { month: string; end: number }
                return (
                  <div className="rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-white/10 dark:bg-[#0f1828]/95">
                    <div className="font-semibold">{formatMonthJa(r.month)}末</div>
                    <div className="num mt-0.5">{yen(r.end)}</div>
                  </div>
                )
              }}
            />
            <Area type="linear" dataKey="end" stroke={c.line} strokeWidth={2.5} fill="url(#balanceFill)" dot={{ r: 3, fill: c.line, stroke: c.surface, strokeWidth: 1.5 }} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
