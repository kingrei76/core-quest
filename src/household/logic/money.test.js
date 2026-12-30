import { describe, it, expect } from 'vitest'
import {
  monthSummary, monthSpend, monthIncome, byCategory, toSort, suggestionsFor, categoryOf, kindOf, merchantKey,
  detectRecurringBills, detectRecurringIncome, mergeRecurring, billsStatus, incomeStatus, occurrencesInMonth,
  monthlyAmount, trend, goalStatus, payerOf, labelOf, NOT_SPENDING, UNSORTED,
} from './money'
import { SAMPLE_TODAY as today, sampleTransactions as txns, sampleAccounts, sampleGoals } from '../sampleData'

const recurringFor = (list, rules = {}, overrides = []) =>
  mergeRecurring([...detectRecurringIncome(list, today, rules), ...detectRecurringBills(list, today, rules)], overrides)

describe('December adds up from the purchase list', () => {
  const recurring = recurringFor(txns)

  it('spent so far is every December purchase, with transfers left out', () => {
    const byHand = txns
      .filter((t) => t.date.startsWith('2026-12') && t.amount > 0 && t.merchant !== 'Transfer to savings')
      .reduce((a, t) => a + t.amount, 0)
    expect(monthSpend(txns, '2026-12')).toBeCloseTo(byHand, 2)
    expect(monthSpend(txns, '2026-12')).toBeCloseTo(3940.47, 2)
  })

  it('the category rows add back up to the total', () => {
    const rows = byCategory(txns, '2026-12')
    expect(rows.reduce((a, r) => a + r.total, 0)).toBeCloseTo(3940.47, 2)
    const get = (c) => rows.find((r) => r.category === c)?.total
    expect(get('Home')).toBeCloseTo(2090, 2)
    expect(get('Groceries')).toBeCloseTo(400, 2)
    expect(get('Eating out')).toBeCloseTo(328, 2)
    expect(get(UNSORTED)).toBeCloseTo(310.47, 2)
  })

  it('income: two of Matt’s and one of Mookie’s are in, one is still expected', () => {
    const inc = incomeStatus(recurring, txns, today)
    expect(inc.expected).toBe(9400)
    expect(inc.received).toBe(7300)
    expect(monthIncome(txns, '2026-12')).toBe(7300)
    expect(inc.rows.filter((r) => r.done)).toHaveLength(3)
    expect(inc.rows.find((r) => !r.done)).toMatchObject({ name: "Mookie's paycheck", date: '2026-12-18', planned: 2100 })
  })

  it('bills still to come are the unpaid repeating charges', () => {
    const bills = billsStatus(recurring, txns, today)
    expect(bills.toCome).toBeCloseTo(410 + 140 + 80 + 17.99 + 16.99 + 9.99, 2)
    expect(bills.rows[0]).toMatchObject({ name: 'Netflix', done: false, date: '2026-12-20' })
    expect(bills.rows.find((r) => r.name === 'Mortgage')).toMatchObject({ done: true, actual: 1850 })
  })

  it('heading-for = spent + bills to come + everyday pace × days left', () => {
    const s = monthSummary(txns, recurring, 6200, today)
    const paidBills = 1850 + 190 + 121.6 + 118.4 + 17
    const everyday = 3940.47 - paidBills
    expect(s.everyday).toBeCloseTo(everyday, 2)
    expect(s.projection).toBeCloseTo(3940.47 + 674.97 + (Math.round((everyday / 17) * 100) / 100) * 14, 1)
    expect(s.onTrack).toBe(true)
    expect(s.diff).toBeGreaterThan(0)
    expect(monthSummary(txns, recurring, 5000, today).onTrack).toBe(false)
  })
})

describe('recurring', () => {
  it('finds the bills and subscriptions, not the everyday shops', () => {
    const names = detectRecurringBills(txns, today).map((r) => r.name)
    for (const n of ['Mortgage', 'Car payment', 'Car and home insurance', 'Phones', 'Internet', 'Netflix', 'Spotify', 'iCloud storage', 'News subscription', 'Rocky Mountain Power', 'Dominion Energy'])
      expect(names).toContain(n)
    for (const n of ["Smith's", 'Chevron', 'Target', 'Costco', 'Cafe Rio', 'Home Depot']) expect(names).not.toContain(n)
  })

  it('flags a price change and a brand-new charge', () => {
    const found = detectRecurringBills(txns, today)
    expect(found.find((r) => r.name === 'Spotify')).toMatchObject({ amount: 16.99, changedBy: 2, kind: 'subscription' })
    expect(found.find((r) => r.name === 'News subscription')).toMatchObject({ isNew: true })
    expect(found.find((r) => r.name === 'Netflix')).toMatchObject({ isNew: false, changedBy: 0 })
    expect(found.find((r) => r.name === 'Rocky Mountain Power')).toMatchObject({ varies: true, kind: 'bill' })
  })

  it('finds pay and how often it lands', () => {
    const inc = detectRecurringIncome(txns, today)
    expect(inc.find((r) => r.name === "Matt's pay")).toMatchObject({ cadence: 'semimonthly', days: [1, 15], amount: 2600 })
    expect(inc.find((r) => r.name === "Mookie's paycheck")).toMatchObject({ cadence: 'biweekly', amount: 2100 })
    expect(inc.reduce((a, r) => a + monthlyAmount(r), 0)).toBe(9400)
  })

  it('a person can stop one, rename one, and add one by hand', () => {
    const merged = recurringFor(txns, {}, [
      { key: 'netflix', status: 'stopped' },
      { key: 'phones', name: 'Phones (2 lines)' },
      { key: 'manual:1', manual: true, name: 'Gym', kind: 'subscription', amount: 25, day: 3 },
    ])
    expect(merged.find((r) => r.key === 'netflix')).toBeUndefined()
    expect(merged.find((r) => r.key === 'phones').name).toBe('Phones (2 lines)')
    const bills = billsStatus(merged, txns, today)
    expect(bills.rows.find((r) => r.name === 'Gym')).toMatchObject({ done: true, actual: 25 }) // its day has passed
  })

  it('every-other-Friday pay lands on the right dates', () => {
    expect(occurrencesInMonth({ cadence: 'biweekly', anchor: '2026-12-04' }, '2026-12')).toEqual(['2026-12-04', '2026-12-18'])
    expect(occurrencesInMonth({ cadence: 'biweekly', anchor: '2026-12-04' }, '2027-01')).toEqual(['2027-01-01', '2027-01-15', '2027-01-29'])
    expect(occurrencesInMonth({ cadence: 'monthly', day: 31 }, '2027-02')).toEqual(['2027-02-28'])
  })
})

describe('categorize', () => {
  it('three purchases need sorting, newest first', () => {
    expect(toSort(txns, {}, today).map((t) => t.merchant)).toEqual(['Amazon', 'Venmo payment', 'Costco'])
    expect(suggestionsFor(txns.find((t) => t.id === 'sort-costco'))[0]).toBe('Groceries')
  })

  it('sorting one removes it, moves the totals, and can remember the store', () => {
    const before = byCategory(txns, '2026-12')
    const sorted = txns.map((t) => (t.id === 'sort-costco' ? { ...t, category: 'Groceries' } : t))
    const rules = { [merchantKey({ merchant: 'Costco' })]: 'Groceries' }
    expect(toSort(sorted, rules, today).map((t) => t.merchant)).toEqual(['Amazon', 'Venmo payment'])
    const after = byCategory(sorted, '2026-12', rules)
    const get = (rows, c) => rows.find((r) => r.category === c).total
    expect(get(after, 'Groceries')).toBeCloseTo(get(before, 'Groceries') + 212.48, 2)
    expect(get(after, UNSORTED)).toBeCloseTo(get(before, UNSORTED) - 212.48, 2)
    // the next Costco trip is sorted without asking
    const next = { id: 'x', date: '2026-12-20', amount: 90, merchant: 'COSTCO WHSE #0412', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_SUPERSTORES' }
    expect(categoryOf(next, rules)).toBe('Groceries')
    expect(categoryOf(next, {})).toBeNull()
  })

  it('"Not spending" takes a purchase out of every total', () => {
    const marked = txns.map((t) => (t.id === 'sort-venmo' ? { ...t, category: NOT_SPENDING } : t))
    expect(monthSpend(marked, '2026-12')).toBeCloseTo(3940.47 - 60, 2)
    expect(kindOf({ amount: 500, pfc_primary: 'TRANSFER_OUT', pfc_detailed: 'TRANSFER_OUT_SAVINGS' })).toBe('transfer')
    expect(kindOf({ amount: 300, pfc_primary: 'LOAN_PAYMENTS', pfc_detailed: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' })).toBe('transfer')
  })

  it('a refund comes off spending and an unexplained deposit is not pay', () => {
    const refund = { id: 'r', date: '2026-12-10', amount: -20, merchant: 'Target', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_DEPARTMENT_STORES' }
    expect(monthSpend([...txns, refund], '2026-12')).toBeCloseTo(3920.47, 2)
    const deposit = { id: 'd', date: '2026-12-10', amount: -75, merchant: 'Venmo cashout' }
    expect(monthIncome([...txns, deposit], '2026-12')).toBe(7300)
  })
})

describe('pay sent in by a business, and card refunds', () => {
  // Shaped like a real bank line: the bank tagged a $6,000 transfer from a business as a phone bill.
  const pay = (id, date, amount, note = '') => ({
    id, date, amount: -amount, account_id: 'acc-joint', account_type: 'depository',
    merchant: amount === 6000 ? 'AT&T' : null,
    name: `Home banking Deposit Transfer from Acme Ventures Llc ******7705 S0050${note}`,
    pfc_primary: amount === 6000 ? 'RENT_AND_UTILITIES' : 'INCOME',
    pfc_detailed: amount === 6000 ? 'RENT_AND_UTILITIES_TELEPHONE' : 'INCOME_CONTRACTOR',
  })

  it('a transfer in from a business is income, whatever the bank labelled it', () => {
    const t = pay('p1', '2026-12-03', 6000, ' - Owner Payment')
    expect(payerOf(t)).toBe('Acme Ventures Llc')
    expect(labelOf(t)).toBe('Acme Ventures Llc')
    expect(merchantKey(t)).toBe('acme ventures llc')
    expect(kindOf(t)).toBe('income')
    expect(monthIncome([t], '2026-12')).toBe(6000)
    expect(monthSpend([t], '2026-12')).toBe(0) // it used to come off spending as a $6,000 "refund"
  })

  it('moving money between your own accounts is not pay', () => {
    const own = { id: 'o', date: '2026-12-05', amount: -400, account_type: 'depository', name: 'Home banking Deposit Transfer from S0001', pfc_primary: 'TRANSFER_IN' }
    expect(payerOf(own)).toBe(null)
    expect(kindOf(own)).toBe('transfer')
    expect(payerOf({ amount: 6000, name: 'Withdrawal Transfer from Acme Ventures Llc' })).toBe(null) // money out is never a payer
  })

  it('one business, two arrangements: $6,000 once a month and $500 twice, on days that move', () => {
    const list = [
      pay('a1', '2026-09-03', 6000), pay('a2', '2026-10-02', 6000), pay('a3', '2026-11-05', 6000), pay('a4', '2026-12-03', 6000),
      pay('b1', '2026-09-09', 500), pay('b2', '2026-09-24', 500), pay('b3', '2026-10-08', 500), pay('b4', '2026-10-22', 500),
      pay('b5', '2026-11-10', 500), pay('b6', '2026-11-25', 500), pay('b7', '2026-12-09', 500),
    ]
    const found = detectRecurringIncome(list, '2026-12-17')
    expect(found).toHaveLength(2)
    const [big, small] = found
    expect(big).toMatchObject({ key: 'acme ventures llc', name: 'Acme Ventures Llc', amount: 6000, cadence: 'monthly', day: 3 })
    expect(small).toMatchObject({ key: 'acme ventures llc 500', amount: 500, cadence: 'semimonthly', days: [9, 24] })
    expect(monthlyAmount(big) + monthlyAmount(small)).toBe(7000)

    const status = incomeStatus(found, list, '2026-12-17')
    expect(status.expected).toBe(7000)
    expect(status.received).toBe(6500)
    expect(status.rows.filter((r) => r.done)).toHaveLength(2) // the $6,000 and the first $500
    expect(status.rows.filter((r) => !r.done)).toHaveLength(1) // the second $500 is still to come
  })

  it('money back on a credit card is a refund even when the store has no category', () => {
    const back = { id: 'r1', date: '2026-12-09', amount: -48.27, merchant: 'Costco', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_SUPERSTORES' }
    expect(kindOf({ ...back, account_type: 'credit' })).toBe('refund')
    expect(kindOf({ ...back, account_type: 'depository' })).toBe('transfer')
  })
})

describe('long view and goals', () => {
  it('six months, the current one marked part-way', () => {
    const t = trend(txns, today)
    expect(t.months.map((m) => m.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
    expect(t.months[5]).toMatchObject({ partial: true, in: 7300 })
    expect(t.months[0].in).toBe(2600 * 2 + 2100 * 3) // three Fridays in July
    const full = t.months.slice(0, 5)
    expect(t.avgOut).toBeCloseTo(full.reduce((a, m) => a + m.out, 0) / 5, 1)
    expect(t.biggest.out).toBe(Math.max(...full.map((m) => m.out)))
  })

  it('goals: follows an account, behind a deadline, and a payoff date', () => {
    const [fund, trip, car] = sampleGoals.map((g) => goalStatus(g, sampleAccounts, today))
    expect(fund).toMatchObject({ current: 21650, remaining: 3350, followsAccount: true, onTrack: true, doneBy: '2027-04' })
    expect(trip.onTrack).toBe(false)
    expect(trip.need).toBeGreaterThan(300)
    expect(car).toMatchObject({ remaining: 6150, doneBy: '2028-03', onTrack: true })
  })
})
