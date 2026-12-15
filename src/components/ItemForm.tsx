import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { monthOf } from '../domain/dates'
import { forecast, uid, validateItem } from '../domain/engine'
import { signedYen, yen } from '../domain/money'
import type { FixedItem, Kind, VariableItem } from '../domain/types'
import { useApp } from '../state/store'
import { Button, Field, MoneyInput, Segmented, Toggle, cx } from './ui'

export type FormTarget =
  | { type: 'fixed'; item?: FixedItem; kind?: Kind }
  | { type: 'variable'; item?: VariableItem; kind?: Kind; date?: string }

const SUGGEST: Record<'fixed' | 'variable', Record<Kind, string[]>> = {
  variable: { expense: ['食費', 'カフェ', '交通費', '遊び', '買い物', 'プレゼント', '就活'], income: ['臨時収入', '親から', '立替の精算'] },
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
  const [memo, setMemo] = useState(vi?.memo ?? '')
  // 済み/予定: 触っていなければ日付で自動（今日以前=済み）
  const [doneTouched, setDoneTouched] = useState<boolean | null>(vi ? vi.done : null)
  const done = doneTouched ?? date <= today
  // 固定
  const fi = target.type === 'fixed' ? target.item : undefined
  const [day, setDay] = useState(fi?.day ?? 1)
  const [start, setStart] = useState(fi?.startMonth ?? monthOf(today))
  const [end, setEnd] = useState(fi?.endMonth ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const build = (): { fixed?: FixedItem; variable?: VariableItem } | null => {
    if (amount === null || amount <= 0 || !name.trim()) return null
    if (type === 'fixed')
      return {
        fixed: {
          id: fi?.id ?? uid(),
          name: name.trim(),
          kind,
          amount,
          day: Math.min(31, Math.max(1, day || 1)),
          startMonth: start,
          endMonth: end || undefined,
          overrides: fi?.overrides ?? {},
        },
      }
    return {
      variable: {
        id: vi?.id ?? uid(),
        name: name.trim(),
        kind,
        amount,
        date,
        done,
        memo: memo.trim() || undefined,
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
    const e = validateItem({ name, amount })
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

  return (
    <div className="space-y-4">
      {!editing && (
        <Segmented
          value={type}
          onChange={setType}
          options={[
            { value: 'variable', label: '変動（1回だけ）' },
            { value: 'fixed', label: '固定（毎月）' },
          ]}
        />
      )}
      <Segmented
        value={kind}
        onChange={setKind}
        size="sm"
        options={[
          { value: 'expense', label: '支出' },
          { value: 'income', label: '収入' },
        ]}
      />

      <Field label="金額" error={errors.amount}>
        <MoneyInput value={amount} onChange={setAmount} autoFocus={!editing} className="[&_input]:py-3.5 [&_input]:text-2xl [&_input]:font-bold" />
      </Field>

      <Field label="名前" error={errors.name}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGEST[type][kind].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setName(s)}
              className={cx(
                'rounded-full px-3 py-1 text-sm ring-1 ring-inset',
                name === s ? 'bg-navy-800 text-white ring-navy-800 dark:bg-navy-500' : 'text-slate-600 ring-slate-200 dark:text-slate-300 dark:ring-white/10',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </Field>

      {type === 'variable' ? (
        <>
          <div className="grid grid-cols-2 items-end gap-3">
            <Field label="日付">
              <input type="date" className="field" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </Field>
            <div className="pb-1.5">
              <Toggle checked={done} onChange={setDoneTouched} label={done ? '済み' : '予定'} />
            </div>
          </div>
          <Field label="メモ（任意）">
            <input className="field" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={100} />
          </Field>
        </>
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

      {after && delta !== 0 && (
        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-white/5">
          保存すると、最終日の残高は <b className="num">{yen(after.final)}</b>
          <span className={cx('num ml-1 font-semibold', delta < 0 ? 'text-rose-600' : 'text-emerald-600')}>（{signedYen(delta)}）</span>
          <div className={cx('mt-0.5 text-xs font-semibold', after.margin < 0 ? 'text-rose-600' : 'text-emerald-600')}>
            {after.margin >= 0 ? `目標まで ${yen(after.margin)} の余裕` : `目標に ${yen(-after.margin)} 足りなくなります`}
          </div>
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
