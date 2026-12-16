import { ChevronDown, Pencil, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { ItemForm, type FormTarget } from '../components/ItemForm'
import { Button, Card, Modal, MoneyInput, PageHeader, Pill, cx } from '../components/ui'
import { dateInMonth, formatDateShort, formatMonthJa, monthOf } from '../domain/dates'
import type { Entry, MonthSummary } from '../domain/engine'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

export function Months() {
  const { fc, today } = useApp()
  const [open, setOpen] = useState<string | null>(monthOf(today))
  const [form, setForm] = useState<FormTarget | null>(null)

  return (
    <div className="space-y-3">
      <PageHeader title="月ごとの計画" sub="月をタップすると中身を確認・変更できます。固定の収支もその月だけ金額を変えたり、なしにできます。" />
      {fc.months.map((m) => (
        <MonthCard key={m.month} m={m} open={open === m.month} onToggle={() => setOpen(open === m.month ? null : m.month)} onForm={setForm} current={m.month === monthOf(today)} />
      ))}
      <Modal open={form !== null} onClose={() => setForm(null)} title={form?.item ? '編集' : '収支を追加'}>
        {form && <ItemForm target={form} onDone={() => setForm(null)} />}
      </Modal>
    </div>
  )
}

function MonthCard({ m, open, onToggle, onForm, current }: { m: MonthSummary; open: boolean; onToggle: () => void; onForm: (f: FormTarget) => void; current: boolean }) {
  const { data, update, today } = useApp()
  const [edit, setEdit] = useState<{ key: string; amount: number | null } | null>(null)
  const below = m.end < data.plan.target

  // カード引き落とし額の手入力（キー=利用月）。undefined で自動計算に戻す
  const setBill = (usageMonth: string, value: number | null | undefined) =>
    update((d) => {
      const cardBills = { ...d.cardBills }
      if (value === undefined || value === null) delete cardBills[usageMonth]
      else cardBills[usageMonth] = value
      return { ...d, cardBills }
    }, value === undefined ? '自動計算に戻しました' : '引き落とし額を変更しました')

  const setOverride = (itemId: string, value: number | null | undefined) =>
    update((d) => ({
      ...d,
      fixed: d.fixed.map((f) => {
        if (f.id !== itemId) return f
        const overrides = { ...f.overrides }
        if (value === undefined) delete overrides[m.month]
        else overrides[m.month] = value
        return { ...f, overrides }
      }),
    }), value === undefined ? '元に戻しました' : value === null ? 'この月はなしにしました' : 'この月の金額を変えました')

  const skipped = data.fixed.filter((f) => f.overrides[m.month] === null)

  return (
    <Card className={cx('!p-0', current && 'ring-2 ring-emerald-500/40')}>
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-semibold">
            {formatMonthJa(m.month)}
            {current && <Pill className="!bg-emerald-100 !text-emerald-700 dark:!bg-emerald-400/15 dark:!text-emerald-300">今月</Pill>}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
            <span>固定 +{m.fixedIncome.toLocaleString()} / −{m.fixedExpense.toLocaleString()}</span>
            <span>変動 +{m.variableIncome.toLocaleString()} / −{m.variableExpense.toLocaleString()}</span>
            {(m.cardBill > 0 || m.cardUse > 0) && <span>カード 引落 −{m.cardBill.toLocaleString()}（利用 {m.cardUse.toLocaleString()}）</span>}
          </div>
        </div>
        <div className="text-right">
          <div className={cx('num font-bold', m.end < 0 && 'text-rose-600')}>{yen(m.end)}</div>
          <div className={cx('num text-xs', m.net < 0 ? 'text-rose-600' : 'text-emerald-600')}>
            {m.net >= 0 ? '+' : ''}
            {yen(m.net)}
          </div>
        </div>
        <ChevronDown size={16} className={cx('text-slate-400 transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-slate-100 px-4 pt-2 pb-4 dark:border-white/5">
          <div className="mb-2 flex justify-between text-xs text-slate-500">
            <span>月初 {yen(m.start)}</span>
            <span className={below ? 'text-amber-600' : ''}>月末 {yen(m.end)}{below && '（目標より少ない）'}</span>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {m.entries.map((e: Entry) => (
              <li key={e.key} className={cx('py-2 text-sm', (!e.counted || e.card) && 'opacity-60')}>
                <div className="flex items-center gap-2">
                  <span className="num w-10 shrink-0 text-xs text-slate-500">{formatDateShort(e.date)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1 truncate">
                      {e.name}
                      {e.type !== 'bill' && <Pill>{e.type === 'fixed' ? '固定' : '変動'}</Pill>}
                      {e.card && <Pill>カード・翌月末に引落</Pill>}
                      {e.type === 'variable' && e.date > today && <Pill>予定</Pill>}
                      {e.changed && <Pill className="!bg-amber-100 !text-amber-800">{e.type === 'bill' ? '手入力' : 'この月だけ変更'}</Pill>}
                    </div>
                    {!e.counted && !e.card && <div className="text-[11px] text-slate-400">残高に含まれている分</div>}
                  </div>
                  <span className={cx('num font-semibold', e.signed > 0 && 'text-emerald-600 dark:text-emerald-400')}>
                    {e.signed > 0 ? '+' : '−'}
                    {yen(Math.abs(e.signed))}
                  </span>
                  {e.type === 'bill' ? (
                    <Button size="sm" variant="ghost" aria-label="引き落とし額を変える" onClick={() => setEdit({ key: e.key, amount: Math.abs(e.signed) })}>
                      <Pencil size={13} />
                    </Button>
                  ) : e.type === 'variable' ? (
                    <Button size="sm" variant="ghost" aria-label="編集" onClick={() => onForm({ type: 'variable', item: data.variable.find((v) => v.id === e.itemId) })}>
                      <Pencil size={13} />
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" aria-label="この月の金額を変える" onClick={() => setEdit({ key: e.key, amount: Math.abs(e.signed) })}>
                      <Pencil size={13} />
                    </Button>
                  )}
                </div>
                {edit?.key === e.key && e.type === 'bill' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
                    <MoneyInput className="w-36" value={edit.amount} onChange={(v) => setEdit({ key: e.key, amount: v })} />
                    <Button size="sm" variant="primary" disabled={edit.amount === null} onClick={() => { setBill(e.itemId, edit.amount); setEdit(null) }}>
                      この額にする
                    </Button>
                    {e.changed && (
                      <Button size="sm" variant="ghost" onClick={() => { setBill(e.itemId, undefined); setEdit(null) }}>
                        <RotateCcw size={13} />
                        自動計算に戻す
                      </Button>
                    )}
                  </div>
                )}
                {edit?.key === e.key && e.type !== 'bill' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
                    <MoneyInput className="w-36" value={edit.amount} onChange={(v) => setEdit({ key: e.key, amount: v })} />
                    <Button size="sm" variant="primary" disabled={!edit.amount} onClick={() => { setOverride(e.itemId, edit.amount); setEdit(null) }}>
                      この月だけ変更
                    </Button>
                    <Button size="sm" onClick={() => { setOverride(e.itemId, null); setEdit(null) }}>
                      この月はなし
                    </Button>
                    {e.changed && (
                      <Button size="sm" variant="ghost" onClick={() => { setOverride(e.itemId, undefined); setEdit(null) }}>
                        <RotateCcw size={13} />
                        元に戻す
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
            {skipped.map((f) => (
              <li key={f.id} className="flex items-center gap-2 py-2 text-sm text-slate-400">
                <span className="flex-1 line-through">{f.name}（{yen(f.amount)}）</span>
                <Button size="sm" variant="ghost" onClick={() => setOverride(f.id, undefined)}>
                  <RotateCcw size={13} />
                  戻す
                </Button>
              </li>
            ))}
            {m.entries.length === 0 && skipped.length === 0 && <li className="py-4 text-center text-sm text-slate-400">この月の収支はありません</li>}
          </ul>
          <Button size="sm" className="mt-2" onClick={() => onForm({ type: 'variable', date: current ? today : dateInMonth(m.month, 15) })}>
            この月に変動の収支を追加
          </Button>
        </div>
      )}
    </Card>
  )
}
