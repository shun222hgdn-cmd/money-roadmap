import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ItemForm, type FormTarget } from '../components/ItemForm'
import { Button, Card, Empty, LeavesPill, Modal, PageHeader, Segmented, cx } from '../components/ui'
import { formatDateJa, formatMonthJa } from '../domain/dates'
import { yen } from '../domain/money'
import type { FixedItem, Kind, VariableItem } from '../domain/types'
import { useApp } from '../state/store'

export function Records() {
  const { data, today } = useApp()
  const [tab, setTab] = useState<'variable' | 'fixed'>('variable')
  const [form, setForm] = useState<FormTarget | null>(null)

  return (
    <div className="space-y-4">
      <PageHeader
        title="収支"
        sub="固定＝毎月くり返すもの、変動＝1回だけのもの（予定も記録できます）"
        action={
          <Button variant="primary" size="sm" onClick={() => setForm({ type: tab })}>
            <Plus size={14} />
            追加
          </Button>
        }
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'variable', label: `変動（${data.variable.length}）` },
          { value: 'fixed', label: `固定（${data.fixed.length}）` },
        ]}
      />

      <div className="grid gap-4">
        {(['expense', 'income'] as Kind[]).map((kind) =>
          tab === 'fixed' ? (
            <FixedList key={kind} kind={kind} items={data.fixed.filter((f) => f.kind === kind)} onEdit={(item) => setForm({ type: 'fixed', item })} onAdd={() => setForm({ type: 'fixed', kind })} />
          ) : (
            <VariableList key={kind} kind={kind} today={today} items={data.variable.filter((v) => v.kind === kind)} onEdit={(item) => setForm({ type: 'variable', item })} onAdd={() => setForm({ type: 'variable', kind })} />
          ),
        )}
      </div>

      <Modal open={form !== null} onClose={() => setForm(null)} title={form?.item ? '編集' : '収支を追加'}>
        {form && <ItemForm target={form} onDone={() => setForm(null)} />}
      </Modal>
    </div>
  )
}

const title = (type: string, kind: Kind) => `${type}の${kind === 'income' ? '収入' : '支出'}`

function FixedList({ kind, items, onEdit, onAdd }: { kind: Kind; items: FixedItem[]; onEdit: (i: FixedItem) => void; onAdd: () => void }) {
  const total = items.length
  return (
    <Card title={title('固定', kind)} action={<Button size="sm" variant="ghost" onClick={onAdd}><Plus size={14} /></Button>}>
      {total === 0 ? (
        <Empty>まだありません</Empty>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-white/5">
          {items.map((f) => (
            <li key={f.id}>
              <button onClick={() => onEdit(f)} className="flex w-full items-center gap-3 py-2.5 text-left">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
                    {f.name}
                    {kind === 'expense' && <LeavesPill card={f.payment === 'card'} />}
                  </div>
                  <div className="text-xs text-slate-500">
                    {f.payment === 'card' ? 'カード' : `毎月${f.day >= 31 ? '末' : `${f.day}日`}`}・{formatMonthJa(f.startMonth)}〜{f.endMonth ? formatMonthJa(f.endMonth) : 'ずっと'}
                  </div>
                </div>
                <span className={cx('num font-semibold', kind === 'income' && 'text-emerald-600 dark:text-emerald-400')}>
                  {kind === 'income' ? '+' : '−'}
                  {yen(f.amount)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function VariableList({ kind, items, today, onEdit, onAdd }: { kind: Kind; items: VariableItem[]; today: string; onEdit: (i: VariableItem) => void; onAdd: () => void }) {
  const planned = items.filter((v) => v.date > today).sort((a, b) => (a.date < b.date ? -1 : 1))
  const done = items.filter((v) => v.date <= today).sort((a, b) => (a.date > b.date ? -1 : 1))
  const row = (v: VariableItem) => (
    <li key={v.id}>
      <button onClick={() => onEdit(v)} className="flex w-full items-center gap-3 py-2.5 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
            {v.name}
            {kind === 'expense' && <LeavesPill card={v.payment === 'card'} date={v.date} />}
          </div>
          <div className="truncate text-xs text-slate-500">
            {formatDateJa(v.date)}
            {v.memo && `・${v.memo}`}
          </div>
        </div>
        <span className={cx('num font-semibold', kind === 'income' && 'text-emerald-600 dark:text-emerald-400')}>
          {kind === 'income' ? '+' : '−'}
          {yen(v.amount)}
        </span>
      </button>
    </li>
  )
  return (
    <Card title={title('変動', kind)} action={<Button size="sm" variant="ghost" onClick={onAdd}><Plus size={14} /></Button>}>
      {items.length === 0 && <Empty>まだありません</Empty>}
      {planned.length > 0 && (
        <>
          <div className="text-xs font-semibold text-slate-500">これからの予定</div>
          <ul className="mb-3 divide-y divide-slate-100 dark:divide-white/5">{planned.map(row)}</ul>
        </>
      )}
      {done.length > 0 && (
        <>
          <div className="text-xs font-semibold text-slate-500">記録</div>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">{done.slice(0, 50).map(row)}</ul>
        </>
      )}
    </Card>
  )
}
