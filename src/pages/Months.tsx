import { ChevronDown, CreditCard, Pencil, Plus, RotateCcw, Unlink } from 'lucide-react'
import { useState } from 'react'
import { ItemForm, type FormTarget } from '../components/ItemForm'
import { Button, Card, LeavesPill, Modal, MoneyInput, PageHeader, Pill, cx } from '../components/ui'
import { dateInMonth, endOfMonth, formatDateShort, formatMonthJa, monthOf } from '../domain/dates'
import { uid, type Entry, type MonthSummary } from '../domain/engine'
import type { VariableItem } from '../domain/types'
import { yen } from '../domain/money'
import { useApp } from '../state/store'

/**
 * 固定の収支を「その月だけ」解除して、1回だけの収支（変動）にする。
 * 固定の方はその月だけ「なし」にするので、ほかの月には影響しない。
 */
function useDetach() {
  const { data, update, today } = useApp()
  const detach = (e: Entry): VariableItem | null => {
    const f = data.fixed.find((x) => x.id === e.itemId)
    if (!f) return null
    const month = monthOf(e.date)
    const item: VariableItem = {
      id: uid(), name: f.name, kind: f.kind, amount: Math.abs(e.signed), date: e.date, done: e.date <= today,
      payment: f.payment, fromFixed: `${f.id}@${month}`, createdAt: new Date().toISOString(),
    }
    update((d) => ({
      ...d,
      fixed: d.fixed.map((x) => (x.id === f.id ? { ...x, overrides: { ...x.overrides, [month]: null } } : x)),
      variable: [...d.variable, item],
    }), `${monthOf(e.date).slice(5).replace(/^0/, '')}月の「${f.name}」を固定から外しました`)
    return item
  }
  /** 解除を戻す: 固定に戻し、解除で作った分は消す */
  const restore = (fixedId: string, month: string) =>
    update((d) => ({
      ...d,
      fixed: d.fixed.map((x) => {
        if (x.id !== fixedId) return x
        const overrides = { ...x.overrides }
        delete overrides[month]
        return { ...x, overrides }
      }),
      variable: d.variable.filter((v) => v.fromFixed !== `${fixedId}@${month}`),
    }), '固定に戻しました')
  return { detach, restore }
}

export function Months() {
  const { fc, today } = useApp()
  const [open, setOpen] = useState<string | null>(monthOf(today))
  const [form, setForm] = useState<FormTarget | null>(null)

  const max = Math.max(1, ...fc.months.map((m) => m.end))
  return (
    <div className="space-y-2.5">
      <PageHeader title="月ごと" sub="タップで中身をひらく" />
      {fc.months.map((m, i) => (
        <div key={m.month}>
          {(i === 0 || m.month.endsWith('-01')) && (
            <div className="num mt-4 mb-2 px-1 text-xs font-semibold tracking-[0.2em] text-slate-400 first:mt-0">{m.month.slice(0, 4)}</div>
          )}
          <MonthCard m={m} max={max} open={open === m.month} onToggle={() => setOpen(open === m.month ? null : m.month)} onForm={setForm} current={m.month === monthOf(today)} />
        </div>
      ))}
      <Modal open={form !== null} onClose={() => setForm(null)} title={form?.item ? '編集' : '収支を追加'}>
        {form && <ItemForm target={form} onDone={() => setForm(null)} />}
      </Modal>
    </div>
  )
}

function MonthCard({ m, max, open, onToggle, onForm, current }: { m: MonthSummary; max: number; open: boolean; onToggle: () => void; onForm: (f: FormTarget) => void; current: boolean }) {
  const { data, update, today } = useApp()
  const [edit, setEdit] = useState<{ key: string; amount: number | null } | null>(null)
  const { detach, restore } = useDetach()
  const below = m.end < data.plan.target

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
    <Card className={cx('!p-0 overflow-hidden', current && 'ring-1 ring-emerald-500/40')}>
      <button onClick={onToggle} className="w-full px-4 pt-3.5 pb-3 text-left" aria-expanded={open}>
        <div className="flex items-center gap-3">
          <div className="num flex w-14 shrink-0 items-baseline">
            <span className="text-[28px] leading-none font-bold tracking-tight">{Number(m.month.slice(5))}</span>
            <span className="ml-0.5 text-xs font-semibold text-slate-400">月</span>
          </div>
          {current && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-600 dark:text-emerald-300">今月</span>}
          <div className="ml-auto text-right">
            <div className={cx('num text-lg leading-tight font-bold', m.end < 0 && 'text-rose-500')}>{yen(m.end)}</div>
            <div className={cx('num text-[11px] font-semibold', m.net < 0 ? 'text-rose-500' : 'text-emerald-500')}>
              {m.net >= 0 ? '+' : '−'}
              {yen(Math.abs(m.net))}
            </div>
          </div>
          <ChevronDown size={16} className={cx('shrink-0 text-slate-400 transition', open && 'rotate-180')} />
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/5">
          <div
            className={cx('h-full rounded-full bg-gradient-to-r', below ? 'from-amber-400 to-amber-500' : 'from-emerald-400 to-emerald-500')}
            style={{ width: `${Math.max(2, Math.min(100, (m.end / max) * 100))}%` }}
          />
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-4 pt-2 pb-4 dark:border-white/5">
          <div className="mb-2 flex justify-between text-xs text-slate-500">
            <span>月初 {yen(m.start)}</span>
            <span className={below ? 'text-amber-600' : ''}>月末 {yen(m.end)}{below && '（目標より少ない）'}</span>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {m.entries.filter((e) => !e.card).map((e: Entry) => e.type === 'bill' ? (
              <CardBox key={e.key} e={e} onForm={onForm} />
            ) : (
              <li key={e.key} className={cx('py-2 text-sm', (!e.counted || e.card) && 'opacity-60')}>
                <div className="flex items-center gap-2">
                  <span className="num w-10 shrink-0 text-xs text-slate-500">{formatDateShort(e.date)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1 truncate">
                      {e.name}
                      <Pill>{e.type === 'fixed' ? '固定' : data.variable.find((v) => v.id === e.itemId)?.fromFixed ? '固定を解除' : '変動'}</Pill>
                      {e.kind === 'expense' && <LeavesPill card={e.card} date={e.date} />}
                      {e.type === 'variable' && e.date > today && <Pill>予定</Pill>}
                      {e.changed && <Pill className="!bg-amber-100 !text-amber-800">この月だけ変更</Pill>}
                    </div>
                    {!e.counted && !e.card && <div className="text-[11px] text-slate-400">残高に含まれている分</div>}
                  </div>
                  <span className={cx('num font-semibold', e.signed > 0 && 'text-emerald-600 dark:text-emerald-400')}>
                    {e.signed > 0 ? '+' : '−'}
                    {yen(Math.abs(e.signed))}
                  </span>
                  {e.type === 'variable' ? (
                    <Button size="sm" variant="ghost" aria-label="編集" onClick={() => onForm({ type: 'variable', item: data.variable.find((v) => v.id === e.itemId) })}>
                      <Pencil size={13} />
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" aria-label="この月の金額を変える" onClick={() => setEdit({ key: e.key, amount: Math.abs(e.signed) })}>
                      <Pencil size={13} />
                    </Button>
                  )}
                </div>
                {edit?.key === e.key && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
                    <MoneyInput className="w-36" value={edit.amount} onChange={(v) => setEdit({ key: e.key, amount: v })} />
                    <Button size="sm" variant="primary" disabled={!edit.amount} onClick={() => { setOverride(e.itemId, edit.amount); setEdit(null) }}>
                      この月だけ変更
                    </Button>
                    <Button size="sm" onClick={() => { setOverride(e.itemId, null); setEdit(null) }}>
                      この月はなし
                    </Button>
                    <Button size="sm" onClick={() => { const item = detach(e); setEdit(null); if (item) onForm({ type: 'variable', item }) }}>
                      <Unlink size={13} />
                      この月だけ固定を解除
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
            {skipped.map((f) => {
              const detached = data.variable.some((v) => v.fromFixed === `${f.id}@${m.month}`)
              return (
                <li key={f.id} className="flex items-center gap-2 py-2 text-sm text-slate-400">
                  <span className="flex-1">
                    <span className="line-through">{f.name}（{yen(f.amount)}）</span>
                    {detached && <span className="ml-1 text-[11px]">この月は固定を解除中</span>}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => (detached ? restore(f.id, m.month) : setOverride(f.id, undefined))}>
                    <RotateCcw size={13} />
                    固定に戻す
                  </Button>
                </li>
              )
            })}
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

/**
 * カード引き落としの「箱」。タップで開くと、その月に使ったカードの支出が並ぶ。
 * ここに支出を入れていくと、翌月末の引き落とし額にそのまま足される。
 */
function CardBox({ e, onForm }: { e: Entry; onForm: (f: FormTarget) => void }) {
  const { data, fc, update, today } = useApp()
  const usage = e.itemId
  const b = fc.bill(usage)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const defaultDate = monthOf(today) === usage ? today : today > endOfMonth(usage) ? endOfMonth(usage) : dateInMonth(usage, 1)
  const [date, setDate] = useState(defaultDate)
  const [fix, setFix] = useState<number | null>(null)
  const [openFixed, setOpenFixed] = useState(false)
  const [fName, setFName] = useState('')
  const [fAmount, setFAmount] = useState<number | null>(null)
  const addFixed = () => {
    if (!fAmount || fAmount <= 0 || !fName.trim()) return
    update((d) => ({
      ...d,
      fixed: [...d.fixed, { id: uid(), name: fName.trim(), kind: 'expense', amount: fAmount, day: 1, startMonth: usage, overrides: {}, payment: 'card' }],
    }), `固定のカードに「${fName.trim()}」を追加しました（${formatMonthJa(usage)}から毎月）`)
    setFName('')
    setFAmount(null)
  }
  const all = fc.entries.filter((x) => x.card && monthOf(x.date) === usage)
  const fixedUses = all.filter((x) => x.type === 'fixed')
  const uses = all.filter((x) => x.type !== 'fixed')
  const fixedSum = fixedUses.reduce((t, x) => t + Math.abs(x.signed), 0)
  const boxSum = b.amount - fixedSum
  const edit = (x: Entry) => onForm(x.type === 'fixed' ? { type: 'fixed', item: data.fixed.find((f) => f.id === x.itemId) } : { type: 'variable', item: data.variable.find((v) => v.id === x.itemId) })
  const { detach } = useDetach()
  const itemRow = (x: Entry) => (
    <li key={x.key} className="flex items-center gap-1">
      <button className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 text-left hover:bg-white/60 dark:hover:bg-white/5" onClick={() => edit(x)}>
        <span className="num w-9 shrink-0 text-xs text-slate-500">{formatDateShort(x.date)}</span>
        <span className="min-w-0 flex-1 truncate">{x.name}</span>
        <span className="num">{yen(Math.abs(x.signed))}</span>
      </button>
      {x.type === 'fixed' && (
        <button
          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/60 hover:text-violet-600 dark:hover:bg-white/5"
          aria-label={`${x.name}をこの月だけ固定から外す`}
          title="この月だけ固定を解除"
          onClick={() => { const item = detach(x); if (item) onForm({ type: 'variable', item }) }}
        >
          <Unlink size={13} />
        </button>
      )}
    </li>
  )

  const add = () => {
    if (!amount || amount <= 0) return
    const d0 = date.slice(0, 7) === usage ? date : defaultDate
    update((d) => ({
      ...d,
      variable: [
        ...d.variable,
        { id: uid(), name: name.trim() || 'カード', kind: 'expense', amount, date: d0, done: d0 <= today, payment: 'card', createdAt: new Date().toISOString() },
      ],
    }), `カードに ${yen(amount)} を追加しました`)
    setName('')
    setAmount(null)
  }
  const setExtra = (v: number | undefined) =>
    update((d) => {
      const cardExtra = { ...d.cardExtra }
      if (v === undefined || v === 0) delete cardExtra[usage]
      else cardExtra[usage] = v
      return { ...d, cardExtra }
    }, v === undefined ? '明細との差を消しました' : '明細の額に合わせました')

  return (
    <>
    {/* 残高を合わせた月より前の利用分は固定を数えないので出さない */}
    {usage >= monthOf(data.balance.date) && (
      <li className="py-2 text-sm">
        <button onClick={() => setOpenFixed(!openFixed)} className="flex w-full items-center gap-2 text-left" aria-expanded={openFixed}>
          <span className="num w-10 shrink-0 text-xs text-slate-500">{formatDateShort(e.date)}</span>
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <CreditCard size={14} className="shrink-0 text-violet-500" />
            <span className="truncate">カードの固定の引き落とし</span>
            <span className="shrink-0 text-[11px] text-slate-400">{Number(usage.slice(5))}月分</span>
          </span>
          <span className="num font-semibold">−{yen(fixedSum)}</span>
          <ChevronDown size={15} className={cx('text-slate-400 transition', openFixed && 'rotate-180')} />
        </button>
        {openFixed && (
          <div className="mt-2 ml-12 space-y-2 rounded-2xl bg-violet-50/70 p-3 ring-1 ring-inset ring-violet-200/60 dark:bg-violet-400/5 dark:ring-violet-300/15">
            <ul className="space-y-1">
              {fixedUses.map(itemRow)}
              {fixedUses.length === 0 && <li className="px-1 py-1 text-xs text-slate-400">まだ入っていません</li>}
            </ul>
            <div className="flex justify-between border-t border-violet-200/60 px-1 pt-2 font-semibold dark:border-white/10">
              <span>合計（{formatDateShort(b.date)}に引き落とし）</span>
              <span className="num">{yen(fixedSum)}</span>
            </div>
            <div className="space-y-2 border-t border-violet-200/60 pt-2 dark:border-white/10">
              <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">固定のカード支出を入れる（{formatMonthJa(usage)}から毎月）</div>
              <input className="field w-full" placeholder="なに？（例：サブスク）" value={fName} onChange={(ev) => setFName(ev.target.value)} />
              <MoneyInput value={fAmount} onChange={setFAmount} />
              <Button variant="primary" className="w-full" disabled={!fAmount || !fName.trim()} onClick={addFixed}>
                <Plus size={15} />
                箱に入れる
              </Button>
            </div>
            <p className="px-1 text-[11px] text-slate-500">毎月自動で入ります。項目をタップ＝全部の月を変更。<Unlink size={11} className="mx-0.5 inline" />＝この月だけ固定を外して自由に変更・削除。</p>
          </div>
        )}
      </li>
    )}
    <li className="py-2 text-sm">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 text-left" aria-expanded={open}>
        <span className="num w-10 shrink-0 text-xs text-slate-500">{formatDateShort(e.date)}</span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <CreditCard size={14} className="shrink-0 text-violet-500" />
          <span className="truncate">カードの固定以外の引き落とし</span>
          <span className="shrink-0 text-[11px] text-slate-400">{Number(usage.slice(5))}月分</span>
        </span>
        <span className="num font-semibold">−{yen(boxSum)}</span>
        <ChevronDown size={15} className={cx('text-slate-400 transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="mt-2 ml-12 space-y-2 rounded-2xl bg-violet-50/70 p-3 ring-1 ring-inset ring-violet-200/60 dark:bg-violet-400/5 dark:ring-violet-300/15">
          <ul className="space-y-1">
            {uses.map(itemRow)}
            {b.extra !== 0 && (
              <li className="flex items-center gap-2 px-1 py-1 text-slate-500">
                <span className="w-9 shrink-0" />
                <span className="flex-1">明細との差（手入力）</span>
                <span className="num">{b.extra < 0 ? '−' : ''}{yen(Math.abs(b.extra))}</span>
                <button className="text-xs text-slate-400 underline" onClick={() => setExtra(undefined)}>消す</button>
              </li>
            )}
            {uses.length === 0 && b.extra === 0 && <li className="px-1 py-1 text-xs text-slate-400">まだ入っていません</li>}
          </ul>
          <div className="flex justify-between border-t border-violet-200/60 px-1 pt-2 font-semibold dark:border-white/10">
            <span>合計（{formatDateShort(b.date)}に引き落とし）</span>
            <span className="num">{yen(boxSum)}</span>
          </div>

          <div className="space-y-2 border-t border-violet-200/60 pt-2 dark:border-white/10">
            <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">カードの支出を入れる</div>
            <input className="field w-full" placeholder="なにに使った？（なくてもOK）" value={name} onChange={(ev) => setName(ev.target.value)} />
            <div className="flex gap-2">
              <MoneyInput className="min-w-0 flex-1" value={amount} onChange={setAmount} />
              <input type="date" className="field w-36" value={date} min={dateInMonth(usage, 1)} max={endOfMonth(usage)} onChange={(ev) => setDate(ev.target.value || defaultDate)} />
            </div>
            <Button variant="primary" className="w-full" disabled={!amount} onClick={add}>
              <Plus size={15} />
              箱に入れる
            </Button>
          </div>

          <details className="pt-1 text-xs text-slate-500">
            <summary className="cursor-pointer">カード明細の金額に合わせる</summary>
            <p className="mt-1">明細の合計（固定の分{fixedSum > 0 ? ` ${yen(fixedSum)}` : ''}もふくむ）を入れると、登録していない分を差としておぎないます。あとで支出を入れると、そのぶん増えます。</p>
            <div className="mt-2 flex gap-2">
              <MoneyInput className="min-w-0 flex-1" value={fix} onChange={setFix} />
              <Button size="sm" disabled={fix === null} onClick={() => { if (fix !== null) { setExtra(fix - b.used); setFix(null) } }}>
                この額にする
              </Button>
            </div>
          </details>
        </div>
      )}
    </li>
    </>
  )
}
