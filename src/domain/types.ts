import type { ISODate, YearMonth } from './dates'

/**
 * データは「固定」と「変動」の2種類だけ。
 * - 固定: 毎月くり返す収入・支出（バイト代、サブスクなど）。月ごとに金額変更・スキップできる
 * - 変動: 1回だけの収入・支出（日々の出費、臨時収入、返済、旅行など）。予定も記録できる
 */

export const SCHEMA_VERSION = 2

export type Kind = 'income' | 'expense'

export interface FixedItem {
  id: string
  name: string
  kind: Kind
  /** 正の整数円 */
  amount: number
  /** 毎月の日付（31=月末） */
  day: number
  startMonth: YearMonth
  /** この月まで（含む）。なしなら計画の最後まで */
  endMonth?: YearMonth
  /** 月ごとの例外。数値=その月だけ金額変更、null=その月はなし */
  overrides: Record<YearMonth, number | null>
}

export interface VariableItem {
  id: string
  name: string
  kind: Kind
  amount: number
  date: ISODate
  /** false=予定、true=済み（記録） */
  done: boolean
  memo?: string
  createdAt: string
}

/** いまの残高。ここから先の収支だけを足し引きして将来を予測する */
export interface BalancePoint {
  date: ISODate
  bank: number
  /** 未払いのカード請求（銀行からまだ引かれていない分） */
  cardUnpaid: number
  /** 設定した時刻（同じ日の記録が残高に含まれるかの判定に使う） */
  setAt: string
}

export interface Plan {
  endDate: ISODate
  target: number
}

export interface AppData {
  schemaVersion: number
  name: string
  balance: BalancePoint
  plan: Plan
  fixed: FixedItem[]
  variable: VariableItem[]
  theme: 'system' | 'light' | 'dark'
  updatedAt: string
}
