/** 金額は常に整数の円で扱う */

export const yen = (n: number) => `${n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`

/** 符号付き表示 (+1,000円 / -1,000円) */
export const signedYen = (n: number) => (n > 0 ? `+${yen(n)}` : yen(n))

export const yenShort = (n: number) => {
  const a = Math.abs(n)
  const s = n < 0 ? '-' : ''
  if (a >= 10000) {
    const man = a / 10000
    return `${s}${man >= 100 ? Math.round(man) : Math.round(man * 10) / 10}万`
  }
  return `${s}${a.toLocaleString('ja-JP')}`
}

/**
 * 入力文字列を整数円に変換する。カンマ・全角数字・円記号を許容し、小数は拒否。
 * 失敗時は null。
 */
export function parseYen(input: string): number | null {
  const s = input
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，、\s円¥￥]/g, '')
    .replace(/^[－−]/, '-')
  if (!/^-?\d+$/.test(s)) return null
  const n = Number(s)
  if (!Number.isSafeInteger(n)) return null
  return n
}

export const isYen = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)

/** 合計を均等割りし、余りは先頭から1円ずつ配る（合計が必ず一致する） */
export function splitEvenly(total: number, parts: number): number[] {
  if (parts <= 0) return []
  const sign = total < 0 ? -1 : 1
  const abs = Math.abs(total)
  const base = Math.floor(abs / parts)
  const rem = abs - base * parts
  return Array.from({ length: parts }, (_, i) => sign * (base + (i < rem ? 1 : 0)))
}
