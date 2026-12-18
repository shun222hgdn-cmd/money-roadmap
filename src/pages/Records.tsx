import { ArrowDownLeft, ArrowUpRight, CreditCard, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ItemForm, type FormTarget } from '../components/ItemForm'
import { Button, Empty, Group, ListRow, Modal, PageHeader, Segmented, type Tone } from '../components/ui'
import { addMonths, formatMonthJa, monthOf } from '../domain/dates'
import { yen } from '../domain/money'
import type { FixedItem, Kind, Payment, VariableItem } from '../domain/types'
import { useApp } from '../state/store'

/**
 * 収支 = 登録したものの一覧（台帳）。
 * 変動: 月ごとにまとめた記録と、これからの予定
 * 固定: 毎月くり返すもの。支出・収入それぞれ「毎月いくら」かを見出しに出す
 */
export function Records() {
  const { data, today } = useApp()
  const [tab, setTab] = useState<'variable' | 'fixed'>('variable')
  const [form, setForm] = useState<FormTarget | null>(null)

  return (
    <div className="space-y-5">
      <PageHeader
        title="収支"
        sub={tab === 'variable' ? '1回だけの出入り。タップで編集' : '毎月くり返す出入り。タップで編集'}
        action={
          <Button variant="primary" size="sm" onClick={() => setForm({ type: tab })}>
            <Plus size={15} />
            追加
          </Button>
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'variable', label: `変動 ${data.variable.length}` },
          { value: 'fixed', label: `固定 ${data.fixed.length}` },
        ]}
      />

      {tab === 'variable' ? (
        <VariableLedger items={data.variable} today={today} onEdit={(item) => setForm({ type: 'variable', item })} />
      ) : (
        <FixedLedger items={data.fixed} today={today} onEdit={(item) => setForm({ type: 'fixed', item })} />
      )}

      <Modal open={form !== null} onClose={() => setForm(null)} title={form?.item ? '編集' : '収支を追加'}>
        {form && <ItemForm target={form} onDone={() => setForm(null)} />}
      </Modal>
    </div>
  )
}

/** 入金=緑、銀行からすぐ出る=オレンジ、カード=むらさき */
function look(kind: Kind, payment?: Payment): { tone: Tone; icon: ReactNode } {
  if (kind === 'income') return { tone: 'emerald', icon: <ArrowDownLeft size={16} /> }
  if (payment === 'card') return { tone: 'violet', icon: <CreditCard size={16} /> }
  return { tone: 'orange', icon: <ArrowUpRight size={16} /> }
}

const amountText = (kind: Kind, amount: number) => `${kind === 'income' ? '+' : '−'}${yen(amount)}`
const amountClass = (kind: Kind) => (kind === 'income' ? 'text-emerald-600 dark:text-emerald-400' : '')
/** 今年なら 7/1、ちがう年なら 2027/7/1 */
const md = (date: string, today: string) => `${date.slice(0, 4) === today.slice(0, 4) ? '' : `${date.slice(0, 4)}/`}${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
const leaves = (kind: Kind, payment: Payment | undefined, date?: string) =>
  kind === 'income' ? '入金' : payment === 'card' ? `カード→${date ? `${Number(addMonths(monthOf(date), 1).slice(5))}月末` : '翌月末'}` : '銀行'

function VariableLedger({ items, today, onEdit }: { items: VariableItem[]; today: string; onEdit: (i: VariableItem) => void }) {
  if (items.length === 0) return <Empty>まだありません。右上の「追加」か、下の＋から入れます。</Empty>
  const planned = items.filter((v) => v.date > today).sort((a, b) => (a.date < b.date ? -1 : 1))
  const past = items
    .filter((v) => v.date <= today)
    .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : a.createdAt > b.createdAt ? -1 : 1))
  const months = [...new Set(past.map((v) => monthOf(v.date)))]
  const net = (list: VariableItem[]) => list.reduce((s, v) => s + (v.kind === 'income' ? v.amount : -v.amount), 0)
  const row = (v: VariableItem) => {
    const l = look(v.kind, v.payment)
    return (
      <ListRow
        key={v.id}
        icon={l.icon}
        tone={l.tone}
        label={v.name}
        sub={`${md(v.date, today)}・${leaves(v.kind, v.payment, v.date)}${v.memo ? `・${v.memo}` : ''}`}
        value={amountText(v.kind, v.amount)}
        valueClass={amountClass(v.kind)}
        onClick={() => onEdit(v)}
      />
    )
  }
  return (
    <div className="space-y-5">
      {planned.length > 0 && <Group title="これからの予定">{planned.map(row)}</Group>}
      {months.map((m) => {
        const list = past.filter((v) => monthOf(v.date) === m)
        const n = net(list)
        return (
          <Group key={m} title={formatMonthJa(m)} aside={`${n >= 0 ? '+' : '−'}${yen(Math.abs(n))}`}>
            {list.slice(0, 60).map(row)}
          </Group>
        )
      })}
    </div>
  )
}

function FixedLedger({ items, today, onEdit }: { items: FixedItem[]; today: string; onEdit: (i: FixedItem) => void }) {
  if (items.length === 0) return <Empty>まだありません。バイト代やサブスクなど、毎月くり返すものを入れます。</Empty>
  const now = monthOf(today)
  const active = items.filter((f) => !f.endMonth || f.endMonth >= now)
  const ended = items.filter((f) => f.endMonth && f.endMonth < now)
  const ym = (m: string) => `${m.slice(0, 4)}/${Number(m.slice(5))}`
  const period = (f: FixedItem) => `${ym(f.startMonth)}〜${f.endMonth ? ym(f.endMonth) : ''}`
  const when = (f: FixedItem) => (f.kind === 'expense' && f.payment === 'card' ? 'カード' : `毎月${f.day >= 31 ? '末' : `${f.day}日`}`)
  const row = (f: FixedItem) => {
    const l = look(f.kind, f.payment)
    return <ListRow key={f.id} icon={l.icon} tone={l.tone} label={f.name} sub={`${when(f)}・${period(f)}`} value={amountText(f.kind, f.amount)} valueClass={amountClass(f.kind)} onClick={() => onEdit(f)} />
  }
  // 見出しの金額: 今月（まだ始まっていなければ、始まる月）に入っているものの合計
  const live = (f: FixedItem, m: string) => f.startMonth <= m && (!f.endMonth || f.endMonth >= m)
  const headline = (kind: Kind) => {
    const list = active.filter((f) => f.kind === kind)
    const m = list.some((f) => live(f, now)) ? now : list.map((f) => f.startMonth).sort()[0]
    const total = list.filter((f) => live(f, m)).reduce((s, f) => s + f.amount, 0)
    return `${Number(m.slice(5))}月 ${amountText(kind, total)}`
  }
  return (
    <div className="space-y-5">
      {(['expense', 'income'] as Kind[]).map((kind) => {
        const list = active.filter((f) => f.kind === kind).sort((a, b) => b.amount - a.amount)
        if (list.length === 0) return null
        return (
          <Group key={kind} title={kind === 'expense' ? '毎月の支出' : '毎月の収入'} aside={headline(kind)}>
            {list.map(row)}
          </Group>
        )
      })}
      {ended.length > 0 && (
        <Group title="終わったもの">
          {ended.map((f) => (
            <div key={f.id} className="opacity-50">
              {row(f)}
            </div>
          ))}
        </Group>
      )}
    </div>
  )
}
