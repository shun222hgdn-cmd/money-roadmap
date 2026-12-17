/**
 * 収支の計算（UI非依存の純粋関数）。
 *
 * 残高 = いまの残高（銀行 − カード未払い）
 *      + これから入る収入 − これから出ていく支出（固定・変動の予定と記録）
 *
 * カード払いの支出は利用日には残高を減らさず、その月（1日〜末日）の利用分の合計を
 * 翌月末に「カード引き落とし」として1回だけ引く（二重に数えない）。
 *
 * 「いまの残高」を合わせた日より前の収支は、すでに残高に含まれているので足さない。
 * 終了日の予測残高 − 目標額 が「あと自由に使えるお金」。
 */
import { addMonths, dateInMonth, endOfMonth, monthOf, monthRange, type ISODate, type YearMonth } from './dates'
import type { AppData, FixedItem, Kind, Payment, VariableItem } from './types'

export interface Entry {
  key: string
  date: ISODate
  name: string
  kind: Kind
  /** bill = カード引き落とし（itemId は利用月） */
  type: 'fixed' | 'variable' | 'bill'
  /** 金額（収入+／支出−）。カード利用はこの日には残高に影響しない */
  signed: number
  /** カードで払った支出（翌月末の引き落としで残高に反映） */
  card: boolean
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
  /** この月末に引かれるカード代（前月の利用分） */
  cardBill: number
  /** この月のカード利用（翌月末に引かれる） */
  cardUse: number
  net: number
  entries: Entry[]
}

export interface CardBill {
  /** 利用月 */
  month: YearMonth
  /** 引き落とし日（翌月末） */
  date: ISODate
  amount: number
  /** 登録したカード利用の合計 */
  used: number
  /** 登録していない分（明細に合わせた差） */
  extra: number
  /** 明細に合わせて差を入れたか */
  manual: boolean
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
  /** 利用月ごとのカード引き落とし */
  bill: (usageMonth: YearMonth) => CardBill
  /** 最終日の時点でまだ引き落とされていないカード代 */
  unpaidAtEnd: number
}

const sign = (k: Kind) => (k === 'income' ? 1 : -1)
const isCard = (kind: Kind, p?: Payment) => kind === 'expense' && p === 'card'

export function fixedAmount(item: FixedItem, month: YearMonth): number | null {
  if (month < item.startMonth || (item.endMonth && month > item.endMonth)) return null
  const o = item.overrides[month]
  if (o === null) return null
  return o ?? item.amount
}

/** 前月分: 残高を合わせた月に続いている固定費なら、前月も使っていたものとして数える */
function prevCardAmount(f: FixedItem, prev: YearMonth, start: YearMonth): number | null {
  if (f.startMonth > start || (f.endMonth && f.endMonth < prev)) return null
  const o = f.overrides[prev]
  if (o === null) return null
  return o ?? f.amount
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
  // カード払いの固定費は、残高を合わせた月の前月の利用分（その月末に引かれる）からも数える
  const prev = addMonths(start, -1)
  for (const f of data.fixed) {
    const card = isCard(f.kind, f.payment)
    for (const m of card ? [prev, ...monthRange(start, end)] : monthRange(start, end)) {
      const amt = m === prev ? prevCardAmount(f, prev, start) : fixedAmount(f, m)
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
        card: isCard(f.kind, f.payment),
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
      card: isCard(v.kind, v.payment),
      done: v.done,
      changed: false,
      itemId: v.id,
      counted: counts(data, v.date, v.createdAt),
    })
  }
  // カード引き落とし: 利用月ごとに合計して翌月末に1回
  for (const b of cardBills(data, out)) {
    if (b.date > data.plan.endDate) continue
    out.push({
      key: `bill@${b.month}`,
      date: b.date,
      name: `カード引き落とし（${Number(b.month.slice(5))}月利用分）`,
      kind: 'expense',
      type: 'bill',
      signed: -b.amount,
      card: false,
      done: false,
      changed: b.manual,
      itemId: b.month,
      counted: counts(data, b.date),
    })
  }
  // 同じ日は支出を先に（残高の谷を厳しめに見る）
  return out.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.signed - b.signed))
}

/** 利用月ごとのカード代。残高を合わせた月の前月の利用分から、最終月の利用分まで */
export function cardBills(data: AppData, entries: Entry[]): CardBill[] {
  const from = addMonths(monthOf(data.balance.date), -1)
  const to = monthOf(data.plan.endDate)
  const used = new Map<YearMonth, number>()
  for (const e of entries) if (e.card) used.set(monthOf(e.date), (used.get(monthOf(e.date)) ?? 0) - e.signed)
  // 期間外の変動カード利用（最終日より後）は buildEntries に入らないので数えない
  return monthRange(from, to).map((m) => {
    const u = used.get(m) ?? 0
    const extra = data.cardExtra?.[m] ?? 0
    return { month: m, date: endOfMonth(addMonths(m, 1)), amount: u + extra, used: u, extra, manual: extra !== 0 }
  })
}

export function forecast(data: AppData, today: ISODate): Forecast {
  const startBalance = data.balance.bank - data.balance.cardUnpaid
  const entries = buildEntries(data)
  const counted = entries.filter((e) => e.counted && !e.card)
  const bills = cardBills(data, entries)
  const bill = (m: YearMonth): CardBill => {
    const found = bills.find((b) => b.month === m)
    if (found) return found
    const extra = data.cardExtra?.[m] ?? 0
    return { month: m, date: endOfMonth(addMonths(m, 1)), amount: extra, used: 0, extra, manual: extra !== 0 }
  }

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
      es.filter((e) => e.counted && !e.card && e.type === type && e.kind === kind).reduce((s, e) => s + Math.abs(e.signed), 0)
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
      cardBill: es.filter((e) => e.counted && e.type === 'bill').reduce((s, e) => s - e.signed, 0),
      cardUse: es.filter((e) => e.card).reduce((s, e) => s - e.signed, 0),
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

  const unpaidAtEnd = bills.filter((b) => b.date > data.plan.endDate).reduce((s, b) => s + b.amount, 0)

  return { today, startBalance, entries, months, balanceAt, final, margin, monthsLeft, perMonth, lowest, bill, unpaidAtEnd }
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
