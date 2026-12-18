import { AlertTriangle, CheckCircle2, ChevronRight, Info, X, XCircle } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { addMonths, monthOf } from '../domain/dates'
import { parseYen, yen } from '../domain/money'
export type Level = 'good' | 'warn' | 'bad' | 'done'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Card({ children, className, title, action, icon }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <section className={cx('card p-5', className)}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] text-slate-500 dark:text-slate-400">
            {icon}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function PageHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-navy-900 dark:text-white">{title}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function Money({ value, className, signed = false }: { value: number; className?: string; signed?: boolean }) {
  return <span className={cx('num', className)}>{signed && value > 0 ? '+' : ''}{yen(value)}</span>
}

export function Stat({ label, value, sub, tone, signed }: { label: ReactNode; value: number; sub?: ReactNode; tone?: Level | 'neutral'; signed?: boolean }) {
  const color =
    tone === 'good' ? 'text-emerald-600 dark:text-emerald-400' : tone === 'warn' ? 'text-amber-600 dark:text-amber-400' : tone === 'bad' ? 'text-rose-600 dark:text-rose-400' : 'text-navy-900 dark:text-white'
  return (
    <div className="min-w-0">
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div className={cx('mt-1 truncate text-lg font-semibold', color)}>
        <Money value={value} signed={signed} />
      </div>
      {sub && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
    </div>
  )
}

const LEVEL_STYLE: Record<Level | 'info', { cls: string; icon: ReactNode; text: string }> = {
  good: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20', icon: <CheckCircle2 size={14} />, text: '余裕あり' },
  done: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20', icon: <CheckCircle2 size={14} />, text: '完了' },
  warn: { cls: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20', icon: <AlertTriangle size={14} />, text: '注意' },
  bad: { cls: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/20', icon: <XCircle size={14} />, text: '不足' },
  info: { cls: 'bg-navy-50 text-navy-700 ring-navy-600/20 dark:bg-navy-400/10 dark:text-navy-200 dark:ring-navy-300/20', icon: <Info size={14} />, text: '情報' },
}

/** 状態は色だけでなくアイコンと文字でも示す */
export function StatusBadge({ level, children }: { level: Level | 'info'; children?: ReactNode }) {
  const s = LEVEL_STYLE[level]
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', s.cls)}>
      {s.icon}
      {children ?? s.text}
    </span>
  )
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300', className)}>{children}</span>
}

/**
 * 支出が銀行から「いつ」へるかの色分け。
 * 銀行・現金 = その月にへる（オレンジ）／ カード = 翌月末にへる（むらさき）
 */
export function LeavesPill({ card, date }: { card: boolean; date?: string }) {
  const m = date ? Number(monthOf(date).slice(5)) : null
  const next = date ? Number(addMonths(monthOf(date), 1).slice(5)) : null
  return card ? (
    <Pill className="!bg-violet-100 !text-violet-700 dark:!bg-violet-400/15 dark:!text-violet-300">{next ? `${next}月末にへる` : 'カード・翌月末にへる'}</Pill>
  ) : (
    <Pill className="!bg-orange-100 !text-orange-700 dark:!bg-orange-400/15 dark:!text-orange-300">{m ? `${m}月にへる` : 'その月にへる'}</Pill>
  )
}

export function Progress({ value, max, level = 'good', label }: { value: number; max: number; level?: Level; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  const color = level === 'bad' ? 'bg-rose-500' : level === 'warn' ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
      <div className={cx('h-full rounded-full transition-all duration-500', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'green'
export function Button({
  children,
  variant = 'secondary',
  className,
  size = 'md',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-gradient-to-b from-navy-600 to-navy-800 text-white shadow-[0_6px_16px_-6px_rgba(19,40,73,0.6)] hover:from-navy-500 hover:to-navy-700 dark:from-navy-400 dark:to-navy-600',
    green: 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_6px_16px_-6px_rgba(5,150,105,0.6)] hover:from-emerald-400 hover:to-emerald-500',
    secondary: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 dark:bg-white/5 dark:text-slate-200 dark:ring-white/15 dark:hover:bg-white/10',
    ghost: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
    danger: 'bg-rose-600 text-white hover:bg-rose-500',
  }
  const s = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3.5 py-2 text-sm', lg: 'px-5 py-3.5 text-base' }[size]
  return (
    <button
      type="button"
      className={cx('inline-flex items-center justify-center gap-1.5 rounded-2xl font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40', v[variant], s, className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Field({ label, error, hint, children, className }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
          <XCircle size={12} />
          {error}
        </span>
      )}
    </label>
  )
}

/** 金額入力（3桁区切り表示・整数円のみ） */
export function MoneyInput({
  value,
  onChange,
  className,
  autoFocus,
  placeholder,
  allowNegative = false,
  id,
}: {
  value: number | null
  onChange: (v: number | null) => void
  className?: string
  autoFocus?: boolean
  placeholder?: string
  allowNegative?: boolean
  id?: string
}) {
  const [text, setText] = useState(value === null ? '' : value.toLocaleString('ja-JP'))
  useEffect(() => {
    const parsed = parseYen(text)
    if (parsed !== value) setText(value === null ? '' : value.toLocaleString('ja-JP'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <div className={cx('relative', className)}>
      <input
        id={id}
        inputMode={allowNegative ? 'text' : 'numeric'}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        className="field num pr-9 text-right"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const v = parseYen(e.target.value)
          onChange(v === null || (!allowNegative && v < 0) ? null : v)
        }}
        onBlur={() => {
          const v = parseYen(text)
          if (v !== null) setText(v.toLocaleString('ja-JP'))
        }}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-slate-400">円</span>
    </div>
  )
}

export function Select<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <select className={cx('field', className)} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex w-full rounded-2xl bg-slate-100 p-1 dark:bg-white/[0.04] dark:ring-1 dark:ring-inset dark:ring-white/[0.06]" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-xl font-semibold transition',
            size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm',
            value === o.value ? 'bg-white text-navy-900 shadow-sm dark:bg-navy-500/80 dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** モバイルでは下から出るシート、PCでは中央のダイアログ */
export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  // body 直下に出す。ぼかし（backdrop-filter）のある親の中に置くと、その枠の中に閉じ込められてしまうため
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className={cx('relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] border-t border-white/60 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0f1828]', 'max-w-md')}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
        <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
          <h2 id={id} className="text-lg font-bold text-navy-900 dark:text-white">
            {title}
          </h2>
          <button onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="閉じる">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <footer className="safe-bottom flex gap-2 border-t border-slate-100 px-5 py-3 dark:border-white/10">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function Notice({ tone = 'info', children, icon }: { tone?: 'info' | 'warn' | 'bad' | 'good'; children: ReactNode; icon?: ReactNode }) {
  const map = {
    info: 'bg-navy-50 text-navy-800 dark:bg-navy-400/10 dark:text-navy-100',
    warn: 'bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-100',
    bad: 'bg-rose-50 text-rose-900 dark:bg-rose-400/10 dark:text-rose-100',
    good: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-100',
  }
  const ic = { info: <Info size={16} />, warn: <AlertTriangle size={16} />, bad: <XCircle size={16} />, good: <CheckCircle2 size={16} /> }
  return (
    <div className={cx('flex gap-2.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed', map[tone])}>
      <span className="mt-0.5 shrink-0">{icon ?? ic[tone]}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/15">{children}</div>
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
      <span className="text-sm">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/20')}
      >
        <span className={cx('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked && 'translate-x-5')} />
      </button>
    </label>
  )
}

/** 見出しつきのまとまり（設定や一覧で使う）。中の行は区切り線で並ぶ */
export function Group({ title, aside, children, footer }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <section>
      {(title || aside) && (
        <div className="mb-1.5 flex items-baseline justify-between px-1.5">
          <h2 className="text-[12px] font-semibold tracking-[0.06em] text-slate-500 dark:text-slate-400">{title}</h2>
          {aside && <span className="num text-[12px] font-semibold text-slate-500 dark:text-slate-400">{aside}</span>}
        </div>
      )}
      <div className="card divide-y divide-slate-100 overflow-hidden !p-0 dark:divide-white/[0.06]">{children}</div>
      {footer && <p className="mt-1.5 px-1.5 text-[11px] leading-relaxed text-slate-400">{footer}</p>}
    </section>
  )
}

const TONE: Record<'navy' | 'emerald' | 'orange' | 'violet' | 'rose' | 'slate', string> = {
  navy: 'bg-navy-100 text-navy-700 dark:bg-navy-400/15 dark:text-navy-200',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
}
export type Tone = keyof typeof TONE

export function IconDot({ tone, children, size = 'md' }: { tone: Tone; children: ReactNode; size?: 'sm' | 'md' }) {
  return <span className={cx('flex shrink-0 items-center justify-center rounded-2xl', size === 'md' ? 'h-10 w-10' : 'h-8 w-8 rounded-xl', TONE[tone])}>{children}</span>
}

/** 1行の項目（タップできる）。左にアイコン、右に値 */
export function ListRow({
  icon,
  tone = 'slate',
  label,
  sub,
  value,
  valueClass,
  onClick,
  muted,
  danger,
}: {
  icon?: ReactNode
  tone?: Tone
  label: ReactNode
  sub?: ReactNode
  value?: ReactNode
  valueClass?: string
  onClick?: () => void
  muted?: boolean
  danger?: boolean
}) {
  const inner = (
    <>
      {icon && <IconDot tone={danger ? 'rose' : tone} size="sm">{icon}</IconDot>}
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate text-[15px] font-medium', danger && 'text-rose-600 dark:text-rose-400')}>{label}</span>
        {sub && <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">{sub}</span>}
      </span>
      {value !== undefined && <span className={cx('num shrink-0 text-right text-[15px] font-semibold', valueClass)}>{value}</span>}
      {onClick && <ChevronRight size={16} className="shrink-0 text-slate-300 dark:text-slate-600" />}
    </>
  )
  const cls = cx('flex w-full items-center gap-3 px-4 py-3 text-left', muted && 'opacity-50')
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(cls, 'transition hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-white/[0.03] dark:active:bg-white/[0.06]')}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}
