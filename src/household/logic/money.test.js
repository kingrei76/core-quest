import { describe, it, expect } from 'vitest'
import {
  monthSummary, monthSpend, monthIncome, byCategory, toSort, suggestionsFor, categoryOf, kindOf, merchantKey,
  detectRecurringBills, detectRecurringIncome, mergeRecurring, billsStatus, incomeStatus, occurrencesInMonth,
  monthlyAmount, trend, goalStatus, payerOf, labelOf, achCompany, monthVerdict, monthTimeline, chargesFor, businessExpenses, cardOf, sourceOf, cardsSeen, monthDetail, monthBar, tithing, categoryList, categoryLabel, categoryNameProblem, addCategory, renameCategory, bucketTotals, personOf, peopleOf, SHARED, CATEGORIES, usualPace, guessCategory, TITHING, INCOME, guessStoreCards, whoseCard, storeCardKey, NO_CARD, bankLabel, memoOf, BUSINESS, NOT_SPENDING, UNSORTED,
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

  it('heading-for = spent + bills to come + everyday spending per day × days left', () => {
    const s = monthSummary(txns, recurring, 6200, today)
    const paidBills = 1850 + 190 + 121.6 + 118.4 + 17
    const everyday = 3940.47 - paidBills
    expect(s.everyday).toBeCloseTo(everyday, 2)
    // The per-day figure leans on this month by how far in it is (day 17 of 31), and on the usual pace for the rest.
    expect(s.usualPace).toBe(usualPace(txns, recurring, today))
    expect(s.usualPace).toBeGreaterThan(0)
    expect(s.perDay).toBeCloseTo((17 / 31) * s.pace + (14 / 31) * s.usualPace, 2)
    expect(s.projection).toBeCloseTo(3940.47 + 674.97 + s.perDay * 14, 2)
    expect(s.projection).toBeCloseTo(5789.34, 2)
    expect(s.onTrack).toBe(true)
    expect(s.diff).toBeGreaterThan(0)
    expect(monthSummary(txns, recurring, 5000, today).onTrack).toBe(false)
  })

  it('on the 1st, with nothing spent yet, the projection is not just the bills', () => {
    const s = monthSummary(txns, recurring, null, '2027-01-01')
    expect(s.spent).toBe(0)
    expect(s.pace).toBe(0)
    expect(s.usualPace).toBeGreaterThan(20)
    expect(s.projection).toBeCloseTo(s.billsToCome + s.perDay * 30, 2)
    expect(s.projection).toBeGreaterThan(s.billsToCome + 20 * 30 * (30 / 31))
  })

  it('with no earlier month to go on, this month\'s own pace is all there is', () => {
    const onlyDec = txns.filter((t) => t.date.startsWith('2026-12'))
    const s = monthSummary(onlyDec, recurring, null, today)
    expect(s.usualPace).toBe(null)
    expect(s.perDay).toBe(s.pace)
    expect(s.projection).toBeCloseTo(s.spent + s.billsToCome + s.pace * 14, 2)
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

    // Sent by hand on the 3rd one month and the 28th another: anything that month counts as received.
    const late = [pay('c1', '2026-08-31', 6000), pay('c2', '2026-09-28', 6000), pay('c3', '2026-11-03', 6000), pay('c4', '2026-12-03', 6000)]
    const [monthly] = detectRecurringIncome(late, '2026-12-17')
    expect(monthly).toMatchObject({ cadence: 'monthly', anyDay: true })
    expect(incomeStatus([monthly], late, '2026-12-17').rows[0].done).toBe(true)
  })

  it('money back on a credit card is a refund even when the store has no category', () => {
    const back = { id: 'r1', date: '2026-12-09', amount: -48.27, merchant: 'Costco', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_SUPERSTORES' }
    expect(kindOf({ ...back, account_type: 'credit' })).toBe('refund')
    expect(kindOf({ ...back, account_type: 'depository' })).toBe('transfer')
  })
})

describe('names the bank writes badly', () => {
  const ach = (id, date, amount, company, entry = 'PAYMENT JANE DOE') => ({
    id, date, amount, account_id: 'acc-joint', account_type: 'depository', merchant: null,
    name: `ACH ${amount < 0 ? 'Deposit' : 'Withdrawal'} COMPANY: ${company} ENTRY: ${entry}`,
    pfc_primary: amount < 0 ? 'INCOME' : 'LOAN_PAYMENTS', pfc_detailed: amount < 0 ? 'INCOME_SALARY' : 'LOAN_PAYMENTS_MORTGAGE_PAYMENT',
  })

  it('a bank-to-bank line is named and grouped by its company', () => {
    const t = ach('m1', '2026-12-07', 1432.34, 'SERVICEMAC LLC')
    expect(achCompany(t)).toBe('Servicemac LLC')
    expect(labelOf(t)).toBe('Servicemac LLC')
    expect(merchantKey(t)).toBe('servicemac llc')
    expect(merchantKey(ach('x', '2026-12-11', 476.33, 'CREDIT HUMAN'))).toBe('credit human')
  })

  it('a mortgage and a paycheck that share the words "ACH ... COMPANY" are found separately', () => {
    const list = [
      ...['2026-09-07', '2026-10-07', '2026-11-06', '2026-12-07'].map((d, i) => ach(`m${i}`, d, 1432.34, 'SERVICEMAC LLC')),
      ...['2026-10-02', '2026-10-16', '2026-10-30', '2026-11-13', '2026-11-27', '2026-12-11'].map((d, i) => ach(`p${i}`, d, -2000, 'ACME PAYROLL', 'PAYROLL')),
      ...['2026-09-30', '2026-10-31', '2026-11-30'].map((d, i) => ({ id: `d${i}`, date: d, amount: -0.07, account_type: 'depository', name: 'Dividend Deposit', pfc_primary: 'INCOME' })),
    ]
    const bills = detectRecurringBills(list, '2026-12-17')
    expect(bills).toHaveLength(1)
    expect(bills[0]).toMatchObject({ name: 'Servicemac LLC', amount: 1432.34, cadence: 'monthly', day: 7 })
    const income = detectRecurringIncome(list, '2026-12-17')
    expect(income).toHaveLength(1) // the 7-cent dividend is not listed
    expect(income[0]).toMatchObject({ name: 'Acme Payroll', amount: 2000, cadence: 'biweekly' })
  })

  it('a mortgage sold to a new servicer carries on as the same bill', () => {
    const list = [
      ...['2026-08-03', '2026-09-01', '2026-10-06', '2026-11-02'].map((d, i) => ({ id: `r${i}`, date: d, amount: 1432.34, merchant: null, name: 'ACH Withdrawal COMPANY: ROSEGATE PMT ENTRY: MORTGAGE', pfc_primary: 'LOAN_PAYMENTS', pfc_detailed: 'LOAN_PAYMENTS_MORTGAGE_PAYMENT' })),
      ach('s1', '2026-12-07', 1432.34, 'SERVICEMAC LLC'),
    ]
    const found = detectRecurringBills(list, '2026-12-30')
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ name: 'Servicemac LLC', key: 'servicemac llc', amount: 1432.34, cadence: 'monthly', isNew: false })
    expect(billsStatus(found, list, '2026-12-30').rows[0].done).toBe(true)
    // Without the new name appearing, the old one has simply stopped.
    expect(detectRecurringBills(list.slice(0, 4), '2026-12-30')).toHaveLength(0)
  })

  it('a fixed plan is found even when the same company also charges odd amounts', () => {
    const buy = (id, date, amount) => ({ id, date, amount, merchant: 'Acme Cloud', account_type: 'credit', pfc_primary: 'GENERAL_SERVICES', pfc_detailed: 'GENERAL_SERVICES_OTHER_GENERAL_SERVICES' })
    const list = [buy('a', '2026-09-07', 214.6), buy('b', '2026-10-07', 214.6), buy('c', '2026-11-07', 214.6), buy('d', '2026-12-07', 214.6), buy('e', '2026-10-19', 21.4), buy('f', '2026-12-02', 53.5)]
    const found = detectRecurringBills(list, '2026-12-30')
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ key: 'acme cloud 215', amount: 214.6, day: 7 })
    expect(billsStatus(found, list, '2026-12-30').rows[0]).toMatchObject({ done: true, actual: 214.6 })
  })

  it('pay from a job that ended is no longer expected', () => {
    const list = ['2026-07-17', '2026-07-31', '2026-08-14', '2026-08-28', '2026-09-11'].map((d, i) => ach(`k${i}`, d, -700, 'OLD JOB PAYROLL', 'PAYROLL'))
    expect(detectRecurringIncome(list, '2026-09-20')).toHaveLength(1)
    expect(detectRecurringIncome(list, '2026-12-30')).toHaveLength(0)
  })

  it('one store spelled two ways is one regular payment', () => {
    const buy = (id, date, merchant) => ({ id, date, amount: 35.08, merchant, account_type: 'credit', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_OTHER_GENERAL_MERCHANDISE' })
    const list = [buy('c1', '2026-09-15', 'Crunchlabs'), buy('c2', '2026-10-15', 'Crunch Labs'), buy('c3', '2026-11-15', 'Crunchlabs'), buy('c4', '2026-12-15', 'Crunch Labs')]
    const found = detectRecurringBills(list, '2026-12-17')
    expect(found).toHaveLength(1)
    expect(billsStatus(found, list, '2026-12-17').rows.filter((r) => r.done)).toHaveLength(1)
  })
})

describe('the first page and business expenses', () => {
  const rec = recurringFor(txns)
  const summary = monthSummary(txns, rec, 6200, today)
  const income = incomeStatus(rec, txns, today)

  it('ahead or behind is expected income less where spending is heading', () => {
    const v = monthVerdict(summary, income)
    expect(v.incomeExpected).toBe(9400) // 7,300 in + 2,100 still due
    expect(v.leftOver).toBeCloseTo(9400 - 5789.34, 2)
    expect(v.ahead).toBe(true)
    expect(v.scale).toBe(9400)
    const lean = monthVerdict({ ...summary, projection: 9900 }, income)
    expect(lean).toMatchObject({ ahead: false, leftOver: -500, scale: 9900 })
  })

  it('the month in dots: one per day, with pay and bills on their days', () => {
    const bills = billsStatus(rec, txns, today)
    const tl = monthTimeline(summary.month, income.rows, bills.rows)
    expect(tl).toHaveLength(31)
    expect(tl.filter((d) => d.today).map((d) => d.day)).toEqual([17])
    expect(tl.filter((d) => d.past)).toHaveLength(16)
    expect(tl.filter((d) => d.in === 'due').length).toBeGreaterThan(0)
    expect(tl.filter((d) => d.bill === 'due').map((d) => d.day)).toEqual(bills.rows.filter((r) => !r.done).map((r) => Number(r.date.slice(8))).sort((a, b) => a - b))
    expect(tl.filter((d) => d.bill === 'done').length).toBeGreaterThan(0)
  })

  it('a business expense leaves spending and is counted on its own', () => {
    const before = monthSpend(txns, '2026-12')
    const pick = txns.find((t) => t.date.startsWith('2026-12') && kindOf(t) === 'spend' && t.amount > 100)
    const marked = txns.map((t) => (t.id === pick.id ? { ...t, category: BUSINESS } : t))
    expect(kindOf({ ...pick, category: BUSINESS })).toBe('business')
    expect(monthSpend(marked, '2026-12')).toBeCloseTo(before - pick.amount, 2)
    expect(businessExpenses(marked, '2026-12')).toMatchObject({ count: 1, total: pick.amount })
    expect(byCategory(marked, '2026-12').some((c) => c.category === BUSINESS)).toBe(false)
    // A store remembered as business keeps its later charges out of spending and out of the bills list.
    const rule = { [merchantKey(pick)]: BUSINESS }
    expect(monthSpend(txns, '2026-12', rule)).toBeLessThan(before)
    expect(detectRecurringBills(txns, today, rule).some((b) => b.key === merchantKey(pick))).toBe(false)
  })

  it('looking into a recurring item lists the charges behind it, newest first', () => {
    const bill = rec.find((r) => r.kind !== 'income')
    const list = chargesFor(bill, txns)
    expect(list.length).toBeGreaterThanOrEqual(2)
    expect(list.every((t) => t.amount > 0 && merchantKey(t) === bill.key)).toBe(true)
    expect(list[0].date >= list[1].date).toBe(true)
    const pay = rec.find((r) => r.kind === 'income')
    expect(chargesFor(pay, txns).every((t) => t.amount < 0)).toBe(true)
  })
})

describe('what is behind one month', () => {
  const bank = (id, date, amount, name, extra = {}) => ({ id, date, amount, name, merchant: null, account_id: 'chk', account_type: 'depository', ...extra })
  const txns = [
    bank('pay', '2026-10-03', -6000, 'ACH Deposit Company: Acme Llc Entry: Payroll', { pfc_primary: 'INCOME', pfc_detailed: 'INCOME_SALARY' }),
    bank('check', '2026-10-20', -30000, 'Check Deposit', { pfc_primary: 'TRANSFER_IN', pfc_detailed: 'TRANSFER_IN_DEPOSIT' }),
    // A move from checking to savings: two halves, neither is income or spending.
    bank('to-sav', '2026-10-02', 3000, 'Withdrawal Transfer to S0001', { pfc_primary: 'TRANSFER_OUT', pfc_detailed: 'TRANSFER_OUT_SAVINGS' }),
    bank('from-chk', '2026-10-02', -3000, 'Deposit Transfer from S0050', { account_id: 'sav', pfc_primary: 'TRANSFER_IN', pfc_detailed: 'TRANSFER_IN_ACCOUNT_TRANSFER' }),
    // Paying the card: money arriving on a credit card is never a deposit to count.
    bank('card-pay', '2026-10-12', -900, 'Credit Card Payment Received', { account_id: 'card', account_type: 'credit', pfc_primary: 'LOAN_PAYMENTS', pfc_detailed: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' }),
    bank('taxes', '2026-10-15', 4780, 'State Tax Commission', { pfc_primary: 'GOVERNMENT_AND_NON_PROFIT', pfc_detailed: 'GOVERNMENT_AND_NON_PROFIT_TAX_PAYMENT' }),
    bank('food', '2026-10-16', 120, 'Grocer', { merchant: 'Grocer', pfc_primary: 'FOOD_AND_DRINK', pfc_detailed: 'FOOD_AND_DRINK_GROCERIES' }),
    bank('nov', '2026-11-03', -45000, 'Check Deposit', { pfc_primary: 'TRANSFER_IN', pfc_detailed: 'TRANSFER_IN_DEPOSIT' }),
  ]

  it('lists an unexplained deposit apart from income, and leaves out moves between own accounts and card payments', () => {
    const d = monthDetail(txns, '2026-10')
    expect(d.in).toBe(6000)
    expect(d.out).toBe(4900)
    expect(d.income.map((t) => t.id)).toEqual(['pay'])
    expect(d.uncounted.map((t) => t.id)).toEqual(['check'])
    expect(d.uncountedTotal).toBe(30000)
    expect(d.biggest.map((t) => t.id)).toEqual(['taxes', 'food'])
    expect(d.purchases).toBe(2)
  })

  it('counts the deposit as income once a person says so, and can be undone', () => {
    const counted = txns.map((t) => (t.id === 'check' ? { ...t, category: INCOME } : t))
    const d = monthDetail(counted, '2026-10')
    expect(d.in).toBe(36000)
    expect(d.uncounted).toEqual([])
    expect(d.income.map((t) => t.id)).toEqual(['check', 'pay'])
    expect(monthDetail(txns, '2026-10').in).toBe(6000)
  })
})

describe('where a purchase came from', () => {
  const accounts = [
    { id: 'cu-card', name: 'Rewards Credit Card', institution: 'Mountain America Credit Union', type: 'credit' },
    { id: 'amex', name: 'Delta SkyMiles Gold Card', institution: 'American Express', type: 'credit' },
    { id: 'chk', name: 'Mystyle Checking', institution: 'Mountain America Credit Union', type: 'depository' },
  ]
  const onCard = (raw, extra = {}) => ({ id: 'x', date: '2026-12-30', amount: 8, account_id: 'cu-card', account_type: 'credit', name: 'Taco Shop', merchant: 'Taco Shop', raw, ...extra })

  it('reads the physical card from the bank\'s full line, even when the tidy name has lost it', () => {
    expect(cardOf(onCard('CC ************8264: Credit Card purch TACO SHOP 5814'))).toBe('8264')
    expect(cardOf(onCard(null, { name: 'CC ************3453: Credit Card purch STORE' }))).toBe('3453')
    expect(cardOf(onCard(null))).toBe(null)
    // A store's own masked number on a fee line is not a card.
    expect(cardOf(onCard('Fee Advance PAYPAL *SHOP.NET *******9001 GB - International Service Fee (ISA)'))).toBe(null)
    // An account number in a bank transfer is not a card.
    expect(cardOf({ account_type: 'depository', name: 'Deposit Transfer from Acme Llc ******7705 S0050' })).toBe(null)
  })

  it('says whose card, or which card company, or which account', () => {
    const owners = { 8264: 'Matt', 3453: 'Mookie' }
    expect(sourceOf(onCard('CC ************8264: Credit Card purch TACO SHOP'), accounts, owners)).toBe("Matt's card")
    expect(sourceOf(onCard('CC ************3453: Credit Card purch TACO SHOP'), accounts, owners)).toBe("Mookie's card")
    expect(sourceOf(onCard('CC ************8264: Credit Card purch TACO SHOP'), accounts, {})).toBe('Card ending 8264')
    expect(sourceOf(onCard(null), accounts, owners)).toBe('Rewards Credit Card')
    expect(sourceOf({ account_id: 'amex', account_type: 'credit', name: 'Airline' }, accounts, owners)).toBe('Amex')
    expect(sourceOf({ account_id: 'chk', account_type: 'depository', name: 'Power bill' }, accounts, owners)).toBe('Mystyle Checking')
  })

  describe('a guess from the store, where the bank leaves the card off', () => {
    const owners = { 8264: 'Matt', 3453: 'Mookie' }
    const named = (card, store, id) => onCard(`CC ************${card}: Credit Card purch ${store.toUpperCase()} 5814`, { id, name: store, merchant: store })
    const bare = (store, extra = {}) => onCard(store, { id: `bare-${store}`, name: store, merchant: store, ...extra })
    const txns = [
      named('8264', 'Taco Shop', 'a'), named('8264', 'Taco Shop', 'b'), named('8264', 'Taco Shop', 'c'),   // only ever Matt's card
      named('3453', 'Dress Shop', 'd'), named('3453', 'Dress Shop', 'e'),                                   // only ever Mookie's
      named('8264', 'Grocer', 'f'), named('3453', 'Grocer', 'g'), named('3453', 'Grocer', 'h'),             // both use it
      named('8264', 'Hardware', 'i'),                                                                       // named once: too thin
    ]
    const hints = { guesses: guessStoreCards(txns), stores: {} }

    it('guesses only where two or more named purchases all agree', () => {
      expect(sourceOf(bare('Taco Shop'), accounts, owners, hints)).toBe("Probably Matt's card")
      expect(sourceOf(bare('Dress Shop'), accounts, owners, hints)).toBe("Probably Mookie's card")
      expect(whoseCard(bare('Taco Shop'), hints)).toEqual({ card: '8264', how: 'guess', seen: 3 })
      expect(sourceOf(bare('Taco Shop'), accounts, {}, hints)).toBe('Probably card ending 8264')
    })

    it('makes no guess for a store both use, one named only once, or one never named', () => {
      for (const store of ['Grocer', 'Hardware', 'Gas Station']) expect(sourceOf(bare(store), accounts, owners, hints)).toBe('Rewards Credit Card')
    })

    it('never overrides the card the bank names', () => {
      const set = { ...hints, stores: { [storeCardKey(bare('Dress Shop'))]: '8264' } }
      expect(sourceOf(named('3453', 'Dress Shop', 'z'), accounts, owners, set)).toBe("Mookie's card")
      expect(sourceOf(named('3453', 'Taco Shop', 'y'), accounts, owners, hints)).toBe("Mookie's card")
    })

    it('lets a person set a store by hand, which beats the guess and is not called a guess', () => {
      const set = { ...hints, stores: { [storeCardKey(bare('Taco Shop'))]: '3453', [storeCardKey(bare('Gas Station'))]: '8264' } }
      expect(sourceOf(bare('Taco Shop'), accounts, owners, set)).toBe("Mookie's card")
      expect(sourceOf(bare('Gas Station'), accounts, owners, set)).toBe("Matt's card")
      expect(whoseCard(bare('Gas Station'), set)).toEqual({ card: '8264', how: 'you' })
    })

    it('lets a person say "not sure", which switches the guess off for that store', () => {
      const set = { ...hints, stores: { [storeCardKey(bare('Taco Shop'))]: NO_CARD } }
      expect(sourceOf(bare('Taco Shop'), accounts, owners, set)).toBe('Rewards Credit Card')
    })

    it('keeps a guess to its own account, and off anything that is not a credit card', () => {
      expect(sourceOf({ id: 'q', date: '2026-12-30', amount: 8, account_id: 'amex', account_type: 'credit', name: 'Taco Shop', merchant: 'Taco Shop' }, accounts, owners, hints)).toBe('Amex')
      expect(sourceOf({ id: 'r', date: '2026-12-30', amount: 8, account_id: 'chk', account_type: 'depository', name: 'Taco Shop', merchant: 'Taco Shop' }, accounts, owners, hints)).toBe('Mystyle Checking')
    })
  })

  it('reads the memo typed on a transfer, and nothing from a card purchase', () => {
    expect(memoOf({ name: 'Home banking Deposit Transfer from Acme Ventures Llc ******7705 S0050 - Owner Payment' })).toBe('Owner Payment')
    expect(memoOf({ name: 'Home banking Withdrawal Transfer to L0074 - Credit Card Payment' })).toBe('Credit Card Payment')
    expect(memoOf({ name: 'Acme', raw: 'Deposit Transfer from Acme Ventures Llc ******7705 S0050 - Expenses' })).toBe('Expenses')
    expect(memoOf({ name: 'Deposit Transfer from Acme Ventures Llc ******7705 S0050' })).toBe(null)
    expect(memoOf({ name: 'CC ************8264: Credit Card purch PAR*TACO SHOP - 24 PRO 5814' })).toBe(null)
  })

  it('lists the cards that are really in use, and words the bank\'s label plainly', () => {
    const list = [
      ...[1, 2, 3, 4].map((i) => onCard('CC ************8264: Credit Card purch A', { id: `a${i}` })),
      ...[1, 2, 3].map((i) => onCard('CC ************3453: Credit Card purch B', { id: `b${i}` })),
      onCard('CC ************9001: Credit Card purch C', { id: 'c1' }),
    ]
    expect(cardsSeen(list, accounts)).toEqual([{ card: '8264', count: 4, account_id: 'cu-card', account: 'Rewards Credit Card' }, { card: '3453', count: 3, account_id: 'cu-card', account: 'Rewards Credit Card' }])
    expect(bankLabel({ pfc_primary: 'FOOD_AND_DRINK', pfc_detailed: 'FOOD_AND_DRINK_RESTAURANT' })).toBe('Food and drink · restaurant')
    expect(bankLabel({})).toBe('')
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

describe('the first page\'s bar', () => {
  const bar = (spent, projection, target, incomeExpected) => monthBar({ spent, projection, target }, { incomeExpected })

  it('in a normal month the bar is the income and the target sits inside it', () => {
    const b = bar(3940, 5970, 6200, 9400)
    expect(b.scale).toBe(9400)
    expect(b.spent).toBeCloseTo(41.91, 2)
    expect(b.projection).toBeCloseTo(63.51, 2)
    expect(b.target).toBeCloseTo(65.96, 2)
    expect(b.income).toBe(null) // income is the whole bar, so there is no line to draw for it
    expect(b).toMatchObject({ targetPastIncome: 0, spendPastIncome: 0, overTarget: false })
  })

  it('a target above income stretches the bar and says by how much', () => {
    const b = bar(100, 4300, 7500, 6700)
    expect(b.scale).toBe(7500)
    expect(b.target).toBe(100)
    expect(b.income).toBeCloseTo(89.33, 2)
    expect(b.targetPastIncome).toBe(800)
    expect(b.spendPastIncome).toBe(0)
  })

  it('spending that is heading past income shows past the income line', () => {
    const b = bar(5000, 9900, 6200, 9400)
    expect(b.scale).toBe(9900)
    expect(b.income).toBeCloseTo(94.95, 2)
    expect(b.projection).toBe(100)
    expect(b).toMatchObject({ spendPastIncome: 500, overTarget: true, targetPastIncome: 0 })
  })

  it('works with no target and with no income found', () => {
    expect(bar(200, 900, null, 3000)).toMatchObject({ target: null, income: null, overTarget: false })
    expect(bar(200, 900, 1000, 0)).toMatchObject({ scale: 1000, income: null, targetPastIncome: 0, spendPastIncome: 0 })
    expect(bar(0, 0, null, 0)).toMatchObject({ spent: 0, projection: 0 })
  })
})

describe('tithing: a tenth of income against what was given', () => {
  const bank = (id, date, amount, name, extra = {}) => ({ id, date, amount, name, merchant: null, account_id: 'chk', account_type: 'depository', ...extra })
  const pay = { pfc_primary: 'INCOME', pfc_detailed: 'INCOME_SALARY' }
  const gift = { pfc_primary: 'GOVERNMENT_AND_NON_PROFIT', pfc_detailed: 'GOVERNMENT_AND_NON_PROFIT_DONATIONS' }
  const list = [
    bank('pay-nov', '2026-11-03', -6000, 'ACH Deposit Company: Acme Llc Entry: Payroll', pay),
    bank('pay-dec', '2026-12-03', -6500, 'ACH Deposit Company: Acme Llc Entry: Payroll', pay),
    bank('check', '2026-12-20', -30000, 'Check Deposit', { pfc_primary: 'TRANSFER_IN', pfc_detailed: 'TRANSFER_IN_DEPOSIT' }),
    bank('tithe-dec', '2026-12-10', 630, 'The Church of Jesus Christ', gift),
    bank('store', '2026-12-11', 108, 'The Church of Jesus Christ', { pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS' }),
    bank('charity', '2026-12-12', 50, 'Red Cross', gift),
    bank('pay-jan', '2027-01-03', -1000, 'ACH Deposit Company: Acme Llc Entry: Payroll', pay),
    bank('later', '2027-02-03', -9999, 'ACH Deposit Company: Acme Llc Entry: Payroll', pay),
  ]

  it('a donation to a church is guessed as tithing; a purchase from its store and other charities are not', () => {
    expect(guessCategory(list.find((t) => t.id === 'tithe-dec'))).toBe(TITHING)
    expect(guessCategory(list.find((t) => t.id === 'store'))).not.toBe(TITHING)
    expect(guessCategory(list.find((t) => t.id === 'charity'))).toBe('Everything else')
  })

  it('owes a tenth of each month\'s income and counts what was given, month by month and year by year', () => {
    const t = tithing(list, '2027-01-15')
    expect(t.months.map((m) => m.key)).toEqual(['2027-01', '2026-12', '2026-11'])
    expect(t.months[1]).toMatchObject({ income: 6500, owed: 650, paid: 630, left: 20 })
    expect(t.months[2]).toMatchObject({ income: 6000, owed: 600, paid: 0, left: 600 })
    expect(t.years.find((y) => y.year === '2026')).toMatchObject({ from: '2026-11', to: '2026-12', income: 12500, owed: 1250, paid: 630, left: 620 })
    expect(t.year).toMatchObject({ year: '2027', income: 1000, owed: 100, paid: 0, left: 100 })
    expect(t.all).toMatchObject({ income: 13500, owed: 1350, paid: 630, left: 720 })
    expect(t.gifts.map((g) => g.id)).toEqual(['tithe-dec'])
  })

  it('a deposit a person counts as income is tithed on, and a purchase a person files under Tithing is counted as given', () => {
    const counted = list.map((x) => (x.id === 'check' ? { ...x, category: INCOME } : x.id === 'charity' ? { ...x, category: TITHING } : x))
    const dec = tithing(counted, '2027-01-15').months[1]
    expect(dec).toMatchObject({ income: 36500, owed: 3650, paid: 680, left: 2970 })
  })

  it('giving more than a tenth shows as ahead (a negative amount left)', () => {
    const t = tithing([...list, bank('big', '2026-11-20', 3000, 'The Church of Jesus Christ', gift)], '2026-12-31')
    expect(t.all).toMatchObject({ owed: 1250, paid: 3630, left: -2380 })
  })

  it('tithing is still spending', () => {
    expect(kindOf(list.find((t) => t.id === 'tithe-dec'))).toBe('spend')
    expect(monthSpend(list, '2026-12')).toBe(630 + 108 + 50)
  })
})

describe('categories a person adds or renames', () => {
  it('a new category joins the list just before Everything else', () => {
    const custom = addCategory({}, '  Kids ')
    const list = categoryList(custom)
    expect(list).toContain('Kids')
    expect(list[list.length - 1]).toBe('Everything else')
    expect(list.length).toBe(CATEGORIES.length + 1)
  })

  it('a renamed category keeps its purchases and its total, because only the label changes', () => {
    const before = byCategory(txns, '2026-12').find((c) => c.category === 'Eating out')
    const custom = renameCategory({}, 'Eating out', 'Restaurants')
    expect(categoryLabel('Eating out', custom)).toBe('Restaurants')
    expect(categoryLabel('Groceries', custom)).toBe('Groceries')
    // Nothing about the purchases changed: same key, same total.
    expect(byCategory(txns, '2026-12').find((c) => c.category === 'Eating out')).toEqual(before)
    expect(categoryList(custom)).toContain('Eating out')
    // Renaming back to the original name drops the rename.
    expect(renameCategory(custom, 'Eating out', 'Eating out').renamed).toEqual({})
  })

  it('refuses an empty name, a name already in use, and the app\'s own names', () => {
    const custom = renameCategory(addCategory({}, 'Kids'), 'Eating out', 'Restaurants')
    expect(categoryNameProblem('', custom)).toBeTruthy()
    expect(categoryNameProblem('kids', custom)).toBeTruthy()
    expect(categoryNameProblem('GROCERIES', custom)).toBeTruthy()
    expect(categoryNameProblem('restaurants', custom)).toBeTruthy()
    expect(categoryNameProblem('Income', custom)).toBeTruthy()
    expect(categoryNameProblem('Restaurants', custom, 'Eating out')).toBe(null) // saving a rename unchanged
    expect(categoryNameProblem('Pets', custom)).toBe(null)
    expect(addCategory(custom, 'kids')).toBe(custom)
  })

  it('a purchase filed under a new category counts as spending under it', () => {
    const one = txns.find((t) => t.date.startsWith('2026-12') && t.merchant === 'Etsy')
    const moved = txns.map((t) => (t === one ? { ...t, category: 'Kids' } : t))
    expect(monthSpend(moved, '2026-12')).toBe(monthSpend(txns, '2026-12'))
    expect(byCategory(moved, '2026-12').find((c) => c.category === 'Kids').total).toBe(one.amount)
  })
})

describe('buckets', () => {
  const dec = txns.filter((t) => t.date.startsWith('2026-12') && t.amount > 0 && kindOf(t) === 'spend')
  const [a, b] = dec
  const bucket = { id: 'b1', name: 'Christmas', budget: 500 }

  it('putting a purchase in a bucket raises its total by that amount and leaves the month alone', () => {
    const none = bucketTotals([bucket], txns)[0]
    const tagged = txns.map((t) => (t === a ? { ...t, bucket_id: 'b1' } : t))
    const one = bucketTotals([bucket], tagged)[0]
    expect(one.total - none.total).toBeCloseTo(a.amount, 2)
    expect(one.count).toBe(none.count + 1)
    expect(monthSpend(tagged, '2026-12')).toBe(monthSpend(txns, '2026-12'))
    expect(byCategory(tagged, '2026-12')).toEqual(byCategory(txns, '2026-12'))
  })

  it('tracks what is left of a budget, and a refund comes off', () => {
    const list = [
      { id: 'x1', date: '2026-12-02', amount: 300, name: 'Toy store', merchant: 'Toy store', account_id: 'card', account_type: 'credit', bucket_id: 'b1', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_TOYS' },
      { id: 'x2', date: '2026-12-09', amount: -40, name: 'Toy store', merchant: 'Toy store', account_id: 'card', account_type: 'credit', bucket_id: 'b1', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_TOYS' },
      { id: 'x3', date: '2026-12-10', amount: 75, name: 'Other', merchant: 'Other', account_id: 'card', account_type: 'credit', bucket_id: 'b2', pfc_primary: 'GENERAL_MERCHANDISE', pfc_detailed: 'GENERAL_MERCHANDISE_TOYS' },
    ]
    const [x] = bucketTotals([bucket], list)
    expect(x).toMatchObject({ total: 260, count: 2, budget: 500, left: 240 })
    expect(x.pct).toBeCloseTo(52, 5)
    expect(bucketTotals([{ id: 'b2', name: 'No budget' }], list)[0]).toMatchObject({ total: 75, left: null, pct: null })
  })

  it('a purchase put toward a hand-kept goal adds to it; a goal that follows an account is not double counted', () => {
    const goal = { id: 'g2', name: 'Summer trip', kind: 'save', target: 4000, current: 1800 }
    const tagged = txns.map((t) => (t === b ? { ...t, goal_id: 'g2' } : t))
    expect(goalStatus(goal, sampleAccounts, today, txns).current).toBe(1800)
    const s = goalStatus(goal, sampleAccounts, today, tagged)
    expect(s.current).toBeCloseTo(1800 + b.amount, 2)
    expect(s.toward.map((t) => t.id)).toEqual([b.id])
    const follows = { id: 'g1', name: 'Emergency fund', kind: 'save', target: 25000, account_id: 'acc-save' }
    const f = goalStatus(follows, sampleAccounts, today, txns.map((t) => (t === b ? { ...t, goal_id: 'g1' } : t)))
    expect(f.current).toBe(21650)
    expect(f.towardTotal).toBeCloseTo(b.amount, 2)
  })
})

describe('who spent it', () => {
  const accounts = [
    { id: 'macu', owner: null }, { id: 'amex', owner: 'Matt' }, { id: 'chase', owner: 'Mookie' }, { id: 'chk', owner: 'shared' },
  ]
  const owners = { 8264: 'Matt', 3453: 'Mookie' }
  const card = (extra) => ({ id: 'p', date: '2026-12-05', amount: 20, name: 'Cafe', merchant: 'Cafe', account_id: 'macu', account_type: 'credit', ...extra })

  it('comes from the card the bank named', () => {
    expect(personOf(card({ raw: 'CC ************8264: Credit Card purch CAFE' }), accounts, owners)).toEqual({ name: 'Matt', how: 'card' })
    expect(personOf(card({ raw: 'CC ************3453: Credit Card purch CAFE' }), accounts, owners)).toEqual({ name: 'Mookie', how: 'card' })
  })

  it('a card with one owner (Amex is Matt, Chase is Mookie) uses the account', () => {
    expect(personOf(card({ account_id: 'amex' }), accounts, owners)).toEqual({ name: 'Matt', how: 'account' })
    expect(personOf(card({ account_id: 'chase' }), accounts, owners)).toEqual({ name: 'Mookie', how: 'account' })
  })

  it('a store guess is marked as a guess, and a shared account with no card has no person', () => {
    const t = card({})
    const hints = { stores: {}, guesses: { [storeCardKey(t)]: { card: '3453', seen: 3 } } }
    expect(personOf(t, accounts, owners, hints)).toEqual({ name: 'Mookie', how: 'guess' })
    expect(personOf(t, accounts, owners)).toEqual({ name: null, how: null })
    expect(personOf(card({ account_id: 'chk', account_type: 'depository' }), accounts, owners)).toEqual({ name: null, how: null })
  })

  it('a person\'s own answer for one purchase beats the card', () => {
    const t = card({ raw: 'CC ************8264: Credit Card purch CAFE', person: 'Mookie' })
    expect(personOf(t, accounts, owners)).toEqual({ name: 'Mookie', how: 'you' })
    expect(personOf({ ...t, person: SHARED }, accounts, owners)).toEqual({ name: SHARED, how: 'you' })
  })

  it('lists the people once each, whatever the spelling', () => {
    expect(peopleOf([...accounts, { id: 'x', owner: 'matt' }], owners, [{ name: 'Matt' }])).toEqual(['Matt', 'Mookie'])
  })
})

describe('the month as a statement', () => {
  it('every category carries its purchases and they add up to its total; kept is in less out', () => {
    const d = monthDetail(txns, '2026-12')
    expect(d.kept).toBeCloseTo(d.in - d.out, 2)
    for (const c of d.cats) expect(c.items.reduce((x, t) => x + t.amount, 0)).toBeCloseTo(c.total, 2)
    expect(d.cats.reduce((x, c) => x + c.total, 0)).toBeCloseTo(d.out, 2)
  })

  it('a month where a refund outweighs the spending still adds up: the category shows as money back', () => {
    const card = (id, date, amount) => ({ id, date, amount, name: 'Hotel', merchant: 'Hotel', account_id: 'card', account_type: 'credit', pfc_primary: 'TRAVEL', pfc_detailed: 'TRAVEL_LODGING' })
    const list = [card('stay', '2026-09-26', 4525), card('back', '2026-10-31', -4525), card('small', '2026-10-03', 200),
      { id: 'food', date: '2026-10-05', amount: 900, name: 'Grocer', merchant: 'Grocer', account_id: 'card', account_type: 'credit', pfc_primary: 'FOOD_AND_DRINK', pfc_detailed: 'FOOD_AND_DRINK_GROCERIES' }]
    const d = monthDetail(list, '2026-10')
    expect(d.out).toBe(900 + 200 - 4525)
    expect(d.cats.map((c) => [c.category, c.total])).toEqual([['Groceries', 900], ['Fun and travel', -4325]])
    expect(d.cats.reduce((x, c) => x + c.total, 0)).toBe(d.out)
  })

  it('moving a purchase moves its amount between two lines and leaves the total alone', () => {
    const before = monthDetail(txns, '2026-12')
    const from = before.cats.find((c) => c.category === 'Groceries')
    const one = from.items[0]
    const after = monthDetail(txns.map((t) => (t === one ? { ...t, category: 'Gifts' } : t)), '2026-12')
    expect(after.out).toBe(before.out)
    expect(after.cats.find((c) => c.category === 'Groceries').total).toBeCloseTo(from.total - one.amount, 2)
    const gifts = (d) => d.cats.find((c) => c.category === 'Gifts')?.total || 0
    expect(gifts(after)).toBeCloseTo(gifts(before) + one.amount, 2)
  })

  it('marking a purchase business takes it out of expenses and into the business line', () => {
    const before = monthDetail(txns, '2026-12')
    const one = before.cats[0].items[0]
    const after = monthDetail(txns.map((t) => (t === one ? { ...t, category: BUSINESS } : t)), '2026-12')
    expect(after.out).toBeCloseTo(before.out - one.amount, 2)
    expect(after.business.total).toBeCloseTo(before.business.total + one.amount, 2)
    expect(after.kept).toBeCloseTo(before.kept + one.amount, 2)
  })

  it('income a person takes out drops from money in and stays listed so it can be put back', () => {
    const pay = { id: 'pay', date: '2026-10-03', amount: -6000, name: 'ACH Deposit Company: Acme Llc Entry: Payroll', merchant: null, account_id: 'chk', account_type: 'depository', pfc_primary: 'INCOME', pfc_detailed: 'INCOME_SALARY' }
    expect(monthDetail([pay], '2026-10')).toMatchObject({ in: 6000 })
    const out = monthDetail([{ ...pay, category: NOT_SPENDING }], '2026-10')
    expect(out.in).toBe(0)
    expect(out.uncounted.map((t) => t.id)).toEqual(['pay'])
  })
})

