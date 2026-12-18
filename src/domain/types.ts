import type { ISODate, YearMonth } from './dates'

/**
 * データは「固定」と「変動」の2種類だけ。
 * - 固定: 毎月くり返す収入・支出（バイト代、サブスクなど）。月ごとに金額変更・スキップできる
 * - 変動: 1回だけの収入・支出（日々の出費、臨時収入、返済、旅行など）。予定も記録できる
 */

export const SCHEMA_VERSION = 5

export type Kind = 'income' | 'expense'

/**
 * 支出の払い方。
 * - bank: 現金・銀行（PayPay など即時出金を含む）。その日に銀行残高から引く
 * - card: クレジットカード。1日〜末日の利用分を翌月末に銀行から引く（利用日には引かない）
 */
export type Payment = 'bank' | 'card'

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
  /** 月ごとの日付の例外（その月だけ別の日にする） */
  dayOverrides?: Record<YearMonth, number>
  /** 支出の払い方（なし=現金・銀行） */
  payment?: Payment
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
  /** 支出の払い方（なし=現金・銀行） */
  payment?: Payment
  /** 固定をその月だけ解除して作ったもの（"固定のid@月"）。戻すときに消す */
  fromFixed?: string
  createdAt: string
}

/** いまの残高。ここから先の収支だけを足し引きして将来を予測する */
export interface BalancePoint {
  date: ISODate
  bank: number
  /** 旧形式の名残（カード未払い）。いまはカードの引き落としを月ごとに計算するので 0 */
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
  /**
   * カード明細の「登録していない分」（キー=利用月）。
   * 翌月末の引き落とし額 = その月に登録したカード利用の合計 + この額。
   * カード利用を足していくと引き落とし額も増える
   */
  cardExtra: Record<YearMonth, number>
  theme: 'system' | 'light' | 'dark'
  /** 自由メモ（ホーム右上）。同期・バックアップに含まれる */
  memo?: string
  updatedAt: string
}
