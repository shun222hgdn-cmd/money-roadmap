import { describe, expect, it } from 'vitest'
import { migrate } from '../src/domain/backup'
import { forecast } from '../src/domain/engine'
import type { AppData, FixedItem, VariableItem } from '../src/domain/types'

// 仕様と同じ形の架空データ（12月末に残高を合わせ、2027/1〜2028/2。金額は実データではない）
function spec(): AppData {
  const f = (id: string, name: string, kind: 'income' | 'expense', amount: number, day: number, startMonth: string, endMonth?: string, payment?: 'card'): FixedItem => ({
    id, name, kind, amount, day, startMonth, endMonth, overrides: {}, payment,
  })
  const v = (id: string, name: string, kind: 'income' | 'expense', amount: number, date: string): VariableItem => ({
    id, name, kind, amount, date, done: false, createdAt: '2026-12-01T00:00:00.000Z',
  })
  return {
    schemaVersion: 5,
    name: '',
    balance: { date: '2026-12-31', bank: 120000, cardUnpaid: 0, setAt: '2026-12-31T00:00:00.000Z' },
    plan: { endDate: '2028-02-29', target: 100000 },
    fixed: [
      f('job1', 'バイト代', 'income', 30000, 15, '2027-01', '2027-07'),
      f('job2', 'バイト代', 'income', 60000, 15, '2027-08', '2028-02'),
      f('allow', 'お小遣い', 'income', 5000, 1, '2027-01'),
      f('gymaid', '補助', 'income', 8000, 1, '2027-01', '2027-03'),
      f('sub1', 'サブスクA', 'expense', 1000, 1, '2027-01', undefined, 'card'),
      f('sub2', 'サブスクB', 'expense', 1000, 1, '2027-01', undefined, 'card'),
      f('nisa', '積立', 'expense', 10000, 1, '2027-01', undefined, 'card'),
      f('gym', 'ジム', 'expense', 5000, 31, '2027-01', '2027-02'),
    ],
    variable: [v('support', '臨時収入', 'income', 50000, '2027-07-05'), v('repay', '返済', 'expense', 200000, '2027-12-31')],
    cardExtra: {},
    theme: 'system',
    updatedAt: '2026-12-17T00:00:00.000Z',
  }
}
const TODAY = '2026-12-17'
const add = (d: AppData, v: Partial<VariableItem>): AppData => ({
  ...d,
  variable: [...d.variable, { id: Math.random().toString(36), name: '', kind: 'expense', amount: 0, date: '2027-01-01', done: true, createdAt: '2026-12-17T00:00:00.000Z', ...v } as VariableItem],
})

describe('仕様の確認ケース', () => {
  const base = forecast(spec(), TODAY)

  it('1/10 にカードで5,000円 → 利用日は減らず、2月末に5,000円減る', () => {
    const fc = forecast(add(spec(), { kind: 'expense', amount: 5000, date: '2027-01-10', payment: 'card' }), TODAY)
    expect(fc.balanceAt('2027-01-10')).toBe(base.balanceAt('2027-01-10'))
    expect(fc.balanceAt('2027-01-31')).toBe(base.balanceAt('2027-01-31'))
    expect(fc.balanceAt('2027-02-27')).toBe(base.balanceAt('2027-02-27'))
    expect(fc.balanceAt('2027-02-28')).toBe(base.balanceAt('2027-02-28') - 5000)
    expect(fc.bill('2027-01').amount).toBe(12000 + 5000) // 毎月のカード払い 12,000 + 5,000
    expect(fc.final).toBe(base.final - 5000) // 二重に引かれない
  })

  it('1/15 に現金で3,000円 → 1/15 に3,000円減る', () => {
    const fc = forecast(add(spec(), { kind: 'expense', amount: 3000, date: '2027-01-15' }), TODAY)
    expect(fc.balanceAt('2027-01-14')).toBe(base.balanceAt('2027-01-14'))
    expect(fc.balanceAt('2027-01-15')).toBe(base.balanceAt('2027-01-15') - 3000)
    expect(fc.final).toBe(base.final - 3000)
  })

  it('1/20 に現金10,000円を銀行に入金 → 同日に10,000円増える', () => {
    const fc = forecast(add(spec(), { kind: 'income', amount: 10000, date: '2027-01-20', name: '現金を入金' }), TODAY)
    expect(fc.balanceAt('2027-01-19')).toBe(base.balanceAt('2027-01-19'))
    expect(fc.balanceAt('2027-01-20')).toBe(base.balanceAt('2027-01-20') + 10000)
  })

  it('予定の給与を実際の額（5,000円少ない）に変更 → 予測が5,000円減る（二重計上しない）', () => {
    const d = spec()
    d.fixed[0].overrides['2027-01'] = 25000
    const fc = forecast(d, TODAY)
    expect(fc.final).toBe(base.final - 5000)
    expect(fc.months.find((m) => m.month === '2027-01')!.fixedIncome).toBe(25000 + 13000)
  })

  it('2027年12月の返済が反映される', () => {
    const d = spec()
    const without = forecast({ ...d, variable: d.variable.filter((v) => v.id !== 'repay') }, TODAY)
    expect(without.balanceAt('2027-12-31') - base.balanceAt('2027-12-31')).toBe(200000)
    expect(base.balanceAt('2027-12-30') - base.balanceAt('2027-12-31')).toBeGreaterThanOrEqual(200000)
  })

  it('12月のカード利用分を1月末の引き落とし額として設定できる', () => {
    const d = spec()
    d.cardExtra['2026-12'] = 30000
    const fc = forecast(d, TODAY)
    expect(fc.bill('2026-12')).toMatchObject({ date: '2027-01-31', amount: 30000, manual: true })
    expect(fc.balanceAt('2027-01-30')).toBe(base.balanceAt('2027-01-30'))
    expect(fc.balanceAt('2027-01-31')).toBe(base.balanceAt('2027-01-31') - 30000)
  })

  it('カード代はサブスク・NISAが翌月末に引かれ、2月利用分は最終日時点で未払い', () => {
    // 1月末: カード代なし（12月利用0）。2月末: 1月利用分 12,000
    expect(base.months.find((m) => m.month === '2027-01')!.cardBill).toBe(0)
    expect(base.months.find((m) => m.month === '2027-02')!.cardBill).toBe(12000)
    expect(base.unpaidAtEnd).toBe(12000) // 2028年2月利用分は3月末に引かれる
  })

  it('期間全体の数字（手計算と一致）', () => {
    // 収入: バイト 30,000×7 + 60,000×7 = 630,000 / お小遣い 5,000×14 = 70,000 / 補助 24,000 / 臨時 50,000
    // 支出(銀行): ジム 10,000 / 返済 200,000 / カード 12,000×13（1月〜2028年1月利用分）= 156,000
    const expected = 120000 + 630000 + 70000 + 24000 + 50000 - 10000 - 200000 - 156000
    expect(base.final).toBe(expected) // 528,000
    expect(base.margin).toBe(expected - 100000)
    expect(base.lowest.balance).toBeGreaterThanOrEqual(0)
  })

  it('将来マイナスになる日を見つける', () => {
    const fc = forecast(add(spec(), { kind: 'expense', amount: 400000, date: '2027-02-01' }), TODAY)
    expect(fc.lowest.balance).toBeLessThan(0)
  })
})

describe('カードの箱', () => {
  it('明細に合わせたあとでカード支出を入れると、引き落とし額が増える', () => {
    const d = spec()
    d.cardExtra['2026-12'] = 30000
    const fc = forecast(add(d, { kind: 'expense', amount: 5000, date: '2026-12-20', payment: 'card' }), TODAY)
    expect(fc.bill('2026-12')).toMatchObject({ amount: 35000, used: 5000, extra: 30000 })
  })
})

describe('固定のその月だけの日付', () => {
  it('その月だけ日付が変わり、ほかの月は元の日のまま', () => {
    const d = spec()
    const f = d.fixed.find((x) => x.kind === 'income')!
    f.dayOverrides = { '2027-03': 25 }
    const es = forecast(d, TODAY).entries.filter((e) => e.itemId === f.id)
    expect(es.find((e) => e.date.startsWith('2027-03'))).toMatchObject({ date: '2027-03-25', changed: true })
    expect(es.find((e) => e.date.startsWith('2027-04'))!.date).toBe(`2027-04-${String(Math.min(f.day, 30)).padStart(2, '0')}`)
  })
})

describe('残高を合わせ直したあと', () => {
  it('1月に残高を合わせ直しても、12月に使ったカードの固定費は1/31の引き落としに入る', () => {
    const d = spec()
    d.fixed.push({ id: 'sub', name: 'サブスク', kind: 'expense', amount: 1500, day: 5, startMonth: '2026-12', overrides: {}, payment: 'card' })
    d.balance = { ...d.balance, date: '2027-01-05', setAt: '2027-01-05T00:00:00.000Z' }
    const fc = forecast(d, '2027-01-05')
    expect(fc.bill('2026-12')).toMatchObject({ date: '2027-01-31', used: 1500 })
    // 1/31 に実際に引かれる
    expect(fc.balanceAt('2027-01-30') - fc.balanceAt('2027-01-31')).toBeGreaterThanOrEqual(1500)
  })
  it('銀行払いの固定費は、合わせた日より前の分を二重に引かない', () => {
    const d = spec()
    d.balance = { ...d.balance, date: '2027-01-20', setAt: '2027-01-20T00:00:00.000Z' }
    const fc = forecast(d, '2027-01-20')
    const jan = fc.entries.filter((e) => e.type === 'fixed' && !e.card && e.date.startsWith('2027-01') && e.date < '2027-01-20')
    expect(jan.every((e) => !e.counted)).toBe(true)
  })
})

describe('日付の端', () => {
  const base = forecast(spec(), TODAY)
  it('31日指定は短い月で月末になる（2月=28日）', () => {
    const d = spec()
    const f = d.fixed.find((x) => x.kind === 'income')!
    f.day = 31
    const feb = forecast(d, TODAY).entries.find((e) => e.itemId === f.id && e.date.startsWith('2027-02'))!
    expect(feb.date).toBe('2027-02-28')
  })
  it('その月だけの日付 31 も短い月で月末', () => {
    const d = spec()
    const f = d.fixed.find((x) => x.kind === 'income')!
    f.dayOverrides = { '2027-02': 31 }
    const feb = forecast(d, TODAY).entries.find((e) => e.itemId === f.id && e.date.startsWith('2027-02'))!
    expect(feb.date).toBe('2027-02-28')
  })
  it('この月はなし（null）なら日付の変更があっても出ない', () => {
    const d = spec()
    const f = d.fixed.find((x) => x.kind === 'income')!
    f.overrides = { '2027-03': null }
    f.dayOverrides = { '2027-03': 25 }
    expect(forecast(d, TODAY).entries.some((e) => e.itemId === f.id && e.date.startsWith('2027-03'))).toBe(false)
  })
  it('計画の最終日より後の変動は計算に入らない', () => {
    const d = add(spec(), { kind: 'expense', amount: 99999, date: '2028-03-01' })
    expect(forecast(d, TODAY).final).toBe(base.final)
  })
  it('最終月のカード利用は最終日時点の未払いになり、残高からは引かれない', () => {
    const d = add(spec(), { kind: 'expense', amount: 7000, date: '2028-02-10', payment: 'card' })
    const fc = forecast(d, TODAY)
    expect(fc.final).toBe(base.final)
    expect(fc.unpaidAtEnd).toBe(base.unpaidAtEnd + 7000)
  })
})

describe('カードの固定費', () => {
  it('12月から使うカード固定費は1月末の引き落としに入り、11月分（12月末）には入らない', () => {
    const d = spec()
    d.fixed.push({ id: 'sub', name: 'サブスク', kind: 'expense', amount: 1500, day: 5, startMonth: '2026-12', overrides: {}, payment: 'card' })
    const fc = forecast(d, TODAY)
    expect(fc.bill('2026-12')).toMatchObject({ date: '2027-01-31', used: 1500 })
    expect(fc.bill('2026-11').used).toBe(0)
  })
})

describe('旧形式のデータ', () => {
  it('v2を消さずに今の形式へ移す', () => {
    const old = { ...spec(), schemaVersion: 2 } as Partial<AppData>
    delete old.cardExtra
    const d = migrate(old as AppData)
    expect(d.schemaVersion).toBe(5)
    expect(d.cardExtra).toEqual({})
    expect(d.fixed).toHaveLength(8)
  })

  it('v3の手入力した引き落とし額は、そのままの金額で残る', () => {
    const d0 = spec()
    const before = forecast(d0, TODAY).bill('2027-01')
    const old = { ...d0, schemaVersion: 3, cardBills: { '2026-11': 56250, '2027-01': 20000 } } as unknown as AppData
    delete (old as Partial<AppData>).cardExtra
    const d = migrate(old)
    expect(d.schemaVersion).toBe(5)
    const fc = forecast(d, TODAY)
    expect(fc.bill('2026-11').amount).toBe(56250)
    expect(fc.bill('2027-01')).toMatchObject({ amount: 20000, used: before.used })
    expect('cardBills' in d).toBe(false)
  })
})
