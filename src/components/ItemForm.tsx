import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { addDays, monthOf } from '../domain/dates'
import { forecast, uid, validateItem } from '../domain/engine'
import { signedYen, yen } from '../domain/money'
import type { FixedItem, Kind, Payment, VariableItem } from '../domain/types'
import { useApp } from '../state/store'
import { Button, Field, MoneyInput, Segmented, Toggle, cx } from './ui'

export type FormTarget =
  | { type: 'fixed'; item?: FixedItem; kind?: Kind }
  | { type: 'variable'; item?: VariableItem; kind?: Kind; date?: string }

const SUGGEST: Record<'fixed' | 'variable', Record<Kind, string[]>> = {
  variable: { expense: ['食費', 'カフェ', '交通費', '遊び', '買い物', 'プレゼント', '就活'], income: ['現金を入金', '臨時収入', '親から'] },
  fixed: { expense: ['サブスク', 'ジム', 'スマホ代', '積立NISA'], income: ['アルバイト代', 'お小遣い'] },
}

/** 固定・変動の収支の追加／編集。保存前に「2月末の残高がどう変わるか」を表示 */
export function ItemForm({ target, onDone }: { target: FormTarget; onDone: () => void }) {
  const { data, today, update, fc } = useApp()
  const editing = Boolean(target.item)
  const [type, setType] = useState<'fixed' | 'variable'>(target.type)
  const [kind, setKind] = useState<Kind>(target.item?.kind ?? target.kind ?? 'expense')
  const [name, setName] = useState(target.item?.name ?? '')
  const [amount, setAmount] = useState<number | null>(target.item?.amount ?? null)
  // 変動
  const vi = target.type === 'variable' ? target.item : undefined
  const [date, setDate] = useState(vi?.date ?? (target.type === 'variable' ? target.date : undefined) ?? today)
  const [payment, setPayment] = useState<Payment>(target.item?.payment ?? 'bank')
  // 今日以前の日付=実際の記録、未来=予定（計算はどちらも同じ）
  const done = date <= today
  // 固定
  const fi = target.type === 'fixed' ? target.item : undefined
  const [day, setDay] = useState(fi?.day ?? 1)
  const [start, setStart] = useState(fi?.startMonth ?? monthOf(today))
  const [end, setEnd] = useState(fi?.endMonth ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  // 変動はメモが空でもよい（一覧では「支出」「収入」と表示）
  const label = name.trim() || (type === 'variable' ? (kind === 'expense' ? '支出' : '収入') : '')
  const pay = kind === 'expense' && payment === 'card' ? ('card' as const) : undefined
  const build = (): { fixed?: FixedItem; variable?: VariableItem } | null => {
    if (amount === null || amount <= 0 || !label) return null
    if (type === 'fixed')
      return {
        fixed: {
          id: fi?.id ?? uid(),
          name: label,
          kind,
          amount,
          payment: pay,
          day: Math.min(31, Math.max(1, day || 1)),
          startMonth: start,
          endMonth: end || undefined,
          overrides: fi?.overrides ?? {},
          ...(fi?.dayOverrides ? { dayOverrides: fi.dayOverrides } : {}),
        },
      }
    return {
      variable: {
        id: vi?.id ?? uid(),
        name: label,
        kind,
        amount,
        date,
        done,
        memo: vi?.memo,
        payment: pay,
        ...(vi?.fromFixed ? { fromFixed: vi.fromFixed } : {}),
        createdAt: vi?.createdAt ?? new Date().toISOString(),
      },
    }
  }

  const apply = (d: typeof data, b: NonNullable<ReturnType<typeof build>>) => {
    const removeId = target.item?.id
    const fixed = d.fixed.filter((x) => x.id !== removeId)
    const variable = d.variable.filter((x) => x.id !== removeId)
    return { ...d, fixed: b.fixed ? [...fixed, b.fixed] : fixed, variable: b.variable ? [...variable, b.variable] : variable }
  }

  const built = build()
  const after = built ? forecast(apply(data, built), today) : null
  const delta = after ? after.final - fc.final : 0

  const save = () => {
    const e = validateItem({ name: label, amount })
    if (type === 'fixed' && end && end < start) e.end = '終わりの月は始まりの月以降にしてください'
    setErrors(e)
    if (Object.keys(e).length || !built) return
    update((d) => apply(d, built), editing ? '更新しました' : '追加しました')
    onDone()
  }

  const remove = () => {
    if (!target.item || !confirm(`「${target.item.name}」を削除しますか？`)) return
    update((d) => ({ ...d, fixed: d.fixed.filter((x) => x.id !== target.item!.id), variable: d.variable.filter((x) => x.id !== target.item!.id) }), '削除しました')
    onDone()
  }

  const chip = (active: boolean) =>
    cx(
      'rounded-full px-3 py-1.5 text-[13px] font-medium ring-1 ring-inset transition active:scale-95',
      active ? 'bg-navy-800 text-white ring-navy-800 dark:bg-navy-500 dark:ring-navy-500' : 'text-slate-600 ring-slate-200 hover:bg-slate-50 dark:text-slate-300 dark:ring-white/10 dark:hover:bg-white/5',
    )
  const yesterday = addDays(today, -1)

  return (
    <div className="space-y-5">
      {/* 1. 出る or 入る */}
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: '支出' },
          { value: 'income', label: '収入' },
        ]}
      />

      {/* 2. いくら */}
      <Field label="金額" error={errors.amount}>
        <MoneyInput value={amount} onChange={setAmount} autoFocus={!editing} className="[&_input]:py-4 [&_input]:text-3xl [&_input]:font-bold" />
      </Field>

      {/* 3. なにに */}
      <Field label={type === 'variable' ? 'なにに（なくてもOK）' : '名前'} error={errors.name}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={type === 'variable' ? (kind === 'expense' ? '例：ランチ' : '例：臨時収入') : '例：サブスク'} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGEST[type][kind].map((s) => (
            <button key={s} type="button" onClick={() => setName(name === s ? '' : s)} className={chip(name === s)}>
              {s}
            </button>
          ))}
        </div>
      </Field>

      {/* 4. どう払う（支出だけ） */}
      {kind === 'expense' && (
        <Field label="払い方" hint={payment === 'card' ? '使った月の分を、翌月末にまとめて銀行から引きます' : 'その日に銀行残高から引きます（現金・PayPayなども）'}>
          <Segmented
            value={payment}
            onChange={setPayment}
            size="sm"
            options={[
              { value: 'bank', label: '現金・銀行' },
              { value: 'card', label: 'クレジットカード' },
            ]}
          />
        </Field>
      )}

      {/* 5. いつ */}
      {!editing && (
        <div className="rounded-2xl bg-slate-50 px-4 py-2.5 dark:bg-white/[0.04]">
          <Toggle checked={type === 'fixed'} onChange={(v) => setType(v ? 'fixed' : 'variable')} label={<span className="font-medium">毎月くり返す<span className="ml-1.5 text-xs font-normal text-slate-500">（固定）</span></span>} />
        </div>
      )}
      {type === 'variable' ? (
        <Field label="日付">
          <div className="mb-2 flex gap-1.5">
            <button type="button" className={chip(date === today)} onClick={() => setDate(today)}>今日</button>
            <button type="button" className={chip(date === yesterday)} onClick={() => setDate(yesterday)}>昨日</button>
          </div>
          <input type="date" className="field" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          {date > data.plan.endDate ? (
            <div className="mt-1 text-xs font-semibold text-amber-600">計画の最終日（{data.plan.endDate.replaceAll('-', '/')}）より後なので、計算には入りません</div>
          ) : date < data.balance.date ? (
            <div className="mt-1 text-xs text-slate-500">{payment === 'card' && kind === 'expense' ? 'カードの分は引き落としの日に計算に入ります' : '残高を合わせた日より前なので、もう残高に入っている分として扱います'}</div>
          ) : (
            date > today && <div className="mt-1 text-xs text-slate-500">未来の日付は「予定」として入ります</div>
          )}
        </Field>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <Field label="毎月の日" hint="31=月末">
            <input type="number" min={1} max={31} className="field" value={day} onChange={(e) => setDay(Number(e.target.value))} />
          </Field>
          <Field label="いつから">
            <input type="month" className="field" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </Field>
          <Field label="いつまで" error={errors.end} hint="空欄=ずっと">
            <input type="month" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
      )}

      {/* 保存したらどうなるか */}
      {after && delta !== 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-white/[0.04]">
          <span className="text-slate-500 dark:text-slate-400">自由に使えるお金</span>
          <span className="text-right">
            <b className={cx('num', after.margin < 0 && 'text-rose-600')}>{after.margin < 0 ? '−' : ''}{yen(Math.abs(after.margin))}</b>
            <span className={cx('num ml-1.5 text-xs font-semibold', delta < 0 ? 'text-rose-600' : 'text-emerald-600')}>{signedYen(delta)}</span>
          </span>
        </div>
      )}

      <div className="flex gap-2">
        {editing && (
          <Button variant="ghost" className="text-rose-600" onClick={remove}>
            <Trash2 size={16} />
            削除
          </Button>
        )}
        <Button variant="primary" size="lg" className="flex-1" onClick={save}>
          {editing ? '更新する' : '追加する'}
        </Button>
      </div>
    </div>
  )
}
