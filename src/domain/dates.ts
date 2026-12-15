/**
 * 日付ユーティリティ。
 * すべての日付は日本時間(Asia/Tokyo)の暦日を 'YYYY-MM-DD'、月を 'YYYY-MM' の文字列で扱う。
 * Date オブジェクトのタイムゾーン依存を避けるため、計算は文字列と整数のみで行う。
 */

export type ISODate = string // 'YYYY-MM-DD'
export type YearMonth = string // 'YYYY-MM'

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** 日本時間の今日 */
export function todayJST(now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}

export function isValidMonth(s: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(s)) return false
  const m = Number(s.slice(5, 7))
  return m >= 1 && m <= 12
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function monthOf(date: ISODate): YearMonth {
  return date.slice(0, 7)
}

export function parseMonth(ym: YearMonth): { y: number; m: number } {
  return { y: Number(ym.slice(0, 4)), m: Number(ym.slice(5, 7)) }
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const { y, m } = parseMonth(ym)
  const idx = y * 12 + (m - 1) + n
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`
}

/** a - b を月数で返す */
export function monthDiff(a: YearMonth, b: YearMonth): number {
  const pa = parseMonth(a)
  const pb = parseMonth(b)
  return pa.y * 12 + pa.m - (pb.y * 12 + pb.m)
}

/** day に 31 以上を指定すると月末 */
export function dateInMonth(ym: YearMonth, day: number): ISODate {
  const { y, m } = parseMonth(ym)
  const d = Math.min(Math.max(1, day), daysInMonth(y, m))
  return `${ym}-${pad(d)}`
}

export function endOfMonth(ym: YearMonth): ISODate {
  return dateInMonth(ym, 31)
}

export function monthRange(from: YearMonth, to: YearMonth): YearMonth[] {
  const out: YearMonth[] = []
  for (let cur = from; cur <= to; cur = addMonths(cur, 1)) out.push(cur)
  return out
}

export function dayOf(date: ISODate): number {
  return Number(date.slice(8, 10))
}

export function formatMonthJa(ym: YearMonth): string {
  const { y, m } = parseMonth(ym)
  return `${y}年${m}月`
}

export function formatMonthShort(ym: YearMonth): string {
  const { y, m } = parseMonth(ym)
  return `${String(y).slice(2)}/${m}`
}

export function formatDateJa(date: ISODate): string {
  return `${Number(date.slice(0, 4))}年${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`
}

export function formatDateShort(date: ISODate): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
}

export function addDays(date: ISODate, n: number): ISODate {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}
