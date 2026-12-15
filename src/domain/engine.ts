/**
 * 収支の計算（UI非依存の純粋関数）。
 *
 * 残高 = いまの残高（銀行 − カード未払い）
 *      + これから入る収入 − これから出ていく支出（固定・変動の予定と記録）
 *
 * 「いまの残高」を合わせた日より前の収支は、すでに残高に含まれているので足さない。
 * 終了日の予測残高 − 目標額 が「あと自由に使えるお金」。
 */
import { addMonths, dateInMonth, endOfMonth, monthOf, monthRange, type ISODate, type YearMonth } from './dates'
import type { AppData, FixedItem, Kind, VariableItem } from './types'

export interface Entry {
  key: string
  date: ISODate
  name: string
  kind: Kind
  type: 'fixed' | 'variable'
  /** 残高への影響（収入+／支出−） */
  signed: number
  /** 変動: 済みか / 固定: 金額を変更した月か */
  done: boolean
  changed: boolean
  itemId: string
  /** 残高を合わせた日より後で、計算に入るか */
  counted: boolean
}

export interface MonthSummary {
  month: YearMonth
  start: number
  end: number
  fixedIncome: number
  fixedExpense: number
  variableIncome: number
  variableExpense: number
  net: number
  entries: Entry[]
}

export interface Forecast {
  today: ISODate
  /** 銀行 − カード未払い（残高を合わせた時点） */
  startBalance: number
  entries: Entry[]
  months: MonthSummary[]
  balanceAt: (date: ISODate) => number
  final: number
  /** 目標との差（+なら余裕） */
  margin: number
  /** 今日から終了月までの月数（今月を含む） */
  monthsLeft: number
  /** 月あたり自由に使える目安（途中で残高が0を割らない範囲） */
  perMonth: number
  /** 予定どおりでも途中でマイナスになる日 */
  lowest: { date: ISODate; balance: number }
}

const sign = (k: Kind) => (k === 'income' ? 1 : -1)

export function fixedAmount(item: FixedItem, month: YearMonth): number | null {
  if (month < item.startMonth || (item.endMonth && month > item.endMonth)) return null
  const o = item.overrides[month]
  if (o === null) return null
  return o ?? item.amount
}

function counts(data: AppData, date: ISODate, createdAt?: string): boolean {
  const b = data.balance.date
  if (date > b) return true
  if (date < b) return false
  // 同じ日: 残高を合わせた後に記録したものだけ数える
  return createdAt !== undefined && createdAt > data.balance.setAt
}

export function buildEntries(data: AppData): Entry[] {
  const out: Entry[] = []
  const start = monthOf(data.balance.date)
  const end = monthOf(data.plan.endDate)
  for (const f of data.fixed) {
    for (const m of monthRange(start, end)) {
      const amt = fixedAmount(f, m)
      if (amt === null || amt === 0) continue
      const date = dateInMonth(m, f.day)
      if (date > data.plan.endDate) continue
      out.push({
        key: `${f.id}@${m}`,
        date,
        name: f.name,
        kind: f.kind,
        type: 'fixed',
        signed: sign(f.kind) * amt,
        done: false,
        changed: f.overrides[m] !== undefined,
        itemId: f.id,
        counted: counts(data, date),
      })
    }
  }
  for (const v of data.variable) {
    if (v.date > data.plan.endDate) continue
    out.push({
      key: v.id,
      date: v.date,
      name: v.name,
      kind: v.kind,
      type: 'variable',
      signed: sign(v.kind) * v.amount,
      done: v.done,
      changed: false,
      itemId: v.id,
      counted: counts(data, v.date, v.createdAt),
    })
  }
  // 同じ日は支出を先に（残高の谷を厳しめに見る）
  return out.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.signed - b.signed))
}

export function forecast(data: AppData, today: ISODate): Forecast {
  const startBalance = data.balance.bank - data.balance.cardUnpaid
  const entries = buildEntries(data)
  const counted = entries.filter((e) => e.counted)

  // 日付ごとの残高
  const points: { date: ISODate; balance: number }[] = []
  let bal = startBalance
  for (const e of counted) {
    bal += e.signed
    points.push({ date: e.date, balance: bal })
  }
  const balanceAt = (date: ISODate) => {
    let b = startBalance
    for (const p of points) {
      if (p.date > date) break
      b = p.balance
    }
    return b
  }

  const startMonth = monthOf(data.balance.date)
  const endMonth = monthOf(data.plan.endDate)
  const months: MonthSummary[] = monthRange(startMonth, endMonth).map((m) => {
    const es = entries.filter((e) => monthOf(e.date) === m)
    const sum = (type: 'fixed' | 'variable', kind: Kind) =>
      es.filter((e) => e.counted && e.type === type && e.kind === kind).reduce((s, e) => s + Math.abs(e.signed), 0)
    const start = m === startMonth ? startBalance : balanceAt(endOfMonth(addMonths(m, -1)))
    const end = balanceAt(m === endMonth ? data.plan.endDate : endOfMonth(m))
    return {
      month: m,
      start,
      end,
      fixedIncome: sum('fixed', 'income'),
      fixedExpense: sum('fixed', 'expense'),
      variableIncome: sum('variable', 'income'),
      variableExpense: sum('variable', 'expense'),
      net: end - start,
      entries: es,
    }
  })

  const final = balanceAt(data.plan.endDate)
  const margin = final - data.plan.target

  // 月あたりの目安: 今月〜終了月で均等に使うとして、
  //  (1) 最後に目標が残る  (2) 途中の各月末で残高がマイナスにならない
  const curMonth = monthOf(today) < startMonth ? startMonth : monthOf(today)
  const left = monthRange(curMonth, endMonth)
  const monthsLeft = left.length
  let perMonth = monthsLeft > 0 ? Math.floor(margin / monthsLeft) : 0
  left.forEach((m, i) => {
    const b = balanceAt(m === endMonth ? data.plan.endDate : endOfMonth(m))
    perMonth = Math.min(perMonth, Math.floor(b / (i + 1)))
  })

  let lowest = { date: data.balance.date, balance: startBalance }
  for (const p of points) if (p.balance < lowest.balance) lowest = p

  return { today, startBalance, entries, months, balanceAt, final, margin, monthsLeft, perMonth, lowest }
}

/** 今月の変動支出（済みの記録）の合計 */
export function spentThisMonth(data: AppData, today: ISODate): number {
  const m = monthOf(today)
  return data.variable.filter((v) => v.kind === 'expense' && v.done && monthOf(v.date) === m).reduce((s, v) => s + v.amount, 0)
}

export function validateItem(x: { name?: string; amount?: number | null }): Record<string, string> {
  const e: Record<string, string> = {}
  if (!x.name?.trim()) e.name = '名前を入力してください'
  if (x.amount === null || x.amount === undefined || !Number.isSafeInteger(x.amount) || x.amount <= 0) e.amount = '金額を入力してください（整数の円）'
  else if (x.amount > 100_000_000) e.amount = '金額が大きすぎます'
  return e
}

export function uid(): string {
  const c = globalThis.crypto
  return c && 'randomUUID' in c ? c.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export type { VariableItem }
