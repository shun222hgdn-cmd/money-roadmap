import { describe, expect, it } from 'vitest'
import { exportBackup, importJson } from '../src/domain/backup'
import { forecast, spentThisMonth, validateItem } from '../src/domain/engine'
import { parseYen, yen } from '../src/domain/money'
import type { AppData, VariableItem } from '../src/domain/types'

/** 架空のデータ（丸い数字） */
function sample(): AppData {
  return {
    schemaVersion: 3,
    cardBills: {},
    name: 'テスト',
    balance: { date: '2027-01-10', bank: 100000, cardUnpaid: 10000, setAt: '2027-01-10T03:00:00.000Z' },
    plan: { endDate: '2027-06-30', target: 50000 },
    fixed: [
      { id: 'job', name: 'バイト', kind: 'income', amount: 50000, day: 25, startMonth: '2027-01', overrides: {} },
      { id: 'sub', name: 'サブスク', kind: 'expense', amount: 2000, day: 31, startMonth: '2027-02', endMonth: '2027-04', overrides: {} },
    ],
    variable: [],
    theme: 'system',
    updatedAt: '',
  }
}
const v = (p: Partial<VariableItem>): VariableItem => ({
  id: Math.random().toString(36),
  name: 'x',
  kind: 'expense',
  amount: 1000,
  date: '2027-02-01',
  done: true,
  createdAt: '2027-01-10T05:00:00.000Z',
  ...p,
})
const T = '2027-01-10'

describe('予測の基本', () => {
  it('残高 = 銀行 − カード未払い ＋ これからの固定収支', () => {
    const f = forecast(sample(), T)
    expect(f.startBalance).toBe(90000)
    // バイト 1〜6月 6回、サブスク 2〜4月 3回
    expect(f.final).toBe(90000 + 6 * 50000 - 3 * 2000)
    expect(f.margin).toBe(f.final - 50000)
  })
  it('月ごとの集計は固定と変動に分かれる', () => {
    const d = sample()
    d.variable.push(v({ name: '臨時', kind: 'income', amount: 7000, date: '2027-02-05' }), v({ amount: 3000, date: '2027-02-06' }))
    const feb = forecast(d, T).months.find((m) => m.month === '2027-02')!
    expect(feb).toMatchObject({ fixedIncome: 50000, fixedExpense: 2000, variableIncome: 7000, variableExpense: 3000, net: 52000 })
    expect(feb.end - feb.start).toBe(feb.net)
  })
  it('変動の予定も記録も同じように残高に効く', () => {
    const d = sample()
    d.variable.push(v({ amount: 20000, date: '2027-05-01', done: false }))
    expect(forecast(d, T).final).toBe(forecast(sample(), T).final - 20000)
  })
})

describe('残高を合わせた日の扱い', () => {
  it('合わせた日より前の記録は残高に含まれているので足さない', () => {
    const d = sample()
    d.variable.push(v({ date: '2027-01-05', amount: 5000 }))
    expect(forecast(d, T).final).toBe(forecast(sample(), T).final)
  })
  it('同じ日でも、合わせた後に記録したものは足す', () => {
    const before = sample()
    before.variable.push(v({ date: T, amount: 5000, createdAt: '2027-01-10T01:00:00.000Z' }))
    const after = sample()
    after.variable.push(v({ date: T, amount: 5000, createdAt: '2027-01-10T05:00:00.000Z' }))
    expect(forecast(before, T).final).toBe(forecast(sample(), T).final)
    expect(forecast(after, T).final).toBe(forecast(sample(), T).final - 5000)
  })
  it('残高を合わせ直すと、その日までの固定収支は数えない', () => {
    const d = sample()
    d.balance = { date: '2027-03-01', bank: 200000, cardUnpaid: 0, setAt: '2027-03-01T03:00:00.000Z' }
    // 3〜6月のバイト4回、3〜4月のサブスク2回
    expect(forecast(d, '2027-03-01').final).toBe(200000 + 4 * 50000 - 2 * 2000)
  })
})

describe('月ごとの変更（柔軟な設定し直し）', () => {
  it('その月だけ金額を変える・なしにする', () => {
    const d = sample()
    d.fixed[0].overrides['2027-03'] = 55000
    d.fixed[0].overrides['2027-04'] = null
    expect(forecast(d, T).final).toBe(forecast(sample(), T).final + 5000 - 50000)
  })
})

describe('自由に使える目安', () => {
  it('目標を残して均等に使える額（月あたり）', () => {
    const f = forecast(sample(), T)
    expect(f.monthsLeft).toBe(6)
    expect(f.perMonth).toBe(Math.floor(f.margin / 6))
  })
  it('途中で残高がマイナスにならない範囲に抑える', () => {
    const d = sample()
    d.plan.target = 0
    d.variable.push(v({ amount: 150000, date: '2027-02-28', done: false }))
    const f = forecast(d, T)
    // 2月末: 90,000 + 50,000×2 − 2,000 − 150,000 = 38,000 を2か月で → 19,000
    expect(f.perMonth).toBe(19000)
    expect(f.perMonth).toBeLessThan(Math.floor(f.margin / 6))
  })
  it('目標に届かないときは負（不足）になる', () => {
    const d = sample()
    d.plan.target = 10_000_000
    expect(forecast(d, T).perMonth).toBeLessThan(0)
  })
  it('今月の変動支出の合計', () => {
    const d = sample()
    d.variable.push(v({ date: '2027-01-11', amount: 1200 }), v({ date: '2027-01-12', amount: 800, done: false }))
    expect(spentThisMonth(d, '2027-01-12')).toBe(1200)
  })
})

describe('入力・保存', () => {
  it('金額と名前のチェック', () => {
    expect(validateItem({ name: '', amount: 100 }).name).toBeDefined()
    expect(validateItem({ name: 'a', amount: 0 }).amount).toBeDefined()
    expect(validateItem({ name: 'a', amount: 1.5 }).amount).toBeDefined()
    expect(Object.keys(validateItem({ name: 'a', amount: 100 }))).toHaveLength(0)
  })
  it('金額の入力・表示', () => {
    expect(parseYen('１２,３４５円')).toBe(12345)
    expect(yen(100000)).toBe('100,000円')
  })
  it('バックアップの往復', () => {
    const r = importJson(exportBackup(sample()))
    expect(r.ok && r.data).toEqual(sample())
    expect(importJson('{"a":1}').ok).toBe(false)
  })
})

