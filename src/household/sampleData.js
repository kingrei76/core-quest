// Made-up household used for the demo (?sample=1) and for the tests. No real accounts or people's money.
// "Today" is fixed so the screens and the tests always show the same month.

export const SAMPLE_TODAY = '2026-12-17'

export const sampleAccounts = [
  { id: 'acc-joint', name: 'Joint checking', mask: '4821', institution: 'First Valley Credit Union', type: 'depository', balance: 8214, owner: 'shared' },
  { id: 'acc-save', name: 'Savings', mask: '4839', institution: 'First Valley Credit Union', type: 'depository', balance: 21650, owner: 'shared' },
  { id: 'acc-visa', name: 'Visa', mask: '0937', institution: 'Summit Bank', type: 'credit', balance: 645, owner: 'matt' },
  { id: 'acc-card', name: 'Card', mask: '2210', institution: 'Northstar Bank', type: 'credit', balance: 615, owner: 'mookie', needsReconnect: true, stoppedOn: '2026-12-16' },
]

let seq = 0
const tx = (date, amount, merchant, pfc_detailed, account_id = 'acc-joint', extra = {}) => ({
  id: `s${++seq}`,
  date,
  amount,
  merchant,
  name: merchant,
  pfc_primary: PRIMARIES.find((p) => pfc_detailed.startsWith(`${p}_`)),
  pfc_detailed,
  account_id,
  pending: false,
  category: null,
  ...extra,
})

// The bank's top-level labels; each purchase's detailed label starts with one of them.
const PRIMARIES = [
  'INCOME', 'TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS', 'BANK_FEES', 'ENTERTAINMENT', 'FOOD_AND_DRINK',
  'GENERAL_MERCHANDISE', 'HOME_IMPROVEMENT', 'MEDICAL', 'PERSONAL_CARE', 'GENERAL_SERVICES',
  'GOVERNMENT_AND_NON_PROFIT', 'TRANSPORTATION', 'TRAVEL', 'RENT_AND_UTILITIES',
]

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']
const txns = []
const day = (m, d) => `${m}-${String(d).padStart(2, '0')}`

// Mookie is paid every other Friday; Matt on the 1st and 15th.
for (let d = new Date('2026-07-03T00:00:00Z'); d.toISOString().slice(0, 10) <= SAMPLE_TODAY; d = new Date(d.getTime() + 14 * 86400000)) {
  txns.push(tx(d.toISOString().slice(0, 10), -2100, "Mookie's paycheck", 'INCOME_WAGES'))
}

MONTHS.forEach((m, i) => {
  const now = m === '2026-12'
  const upTo = now ? Number(SAMPLE_TODAY.slice(8)) : 31
  const add = (d, ...rest) => { if (d <= upTo) txns.push(tx(day(m, d), ...rest)) }

  add(1, -2600, "Matt's pay", 'INCOME_WAGES')
  add(15, -2600, "Matt's pay", 'INCOME_WAGES')

  // Bills that repeat
  add(1, 1850, 'Mortgage', 'LOAN_PAYMENTS_MORTGAGE_PAYMENT')
  add(5, 190, 'Car and home insurance', 'GENERAL_SERVICES_INSURANCE')
  add(9, [88, 74, 79, 96, 112, 121.6][i], 'Dominion Energy', 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY')
  add(16, [141, 152, 133, 96, 110, 118.4][i], 'Rocky Mountain Power', 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY')
  add(22, 410, 'Car payment', 'LOAN_PAYMENTS_CAR_PAYMENT', 'acc-joint')
  add(24, 140, 'Phones', 'RENT_AND_UTILITIES_TELEPHONE')
  add(27, 80, 'Internet', 'RENT_AND_UTILITIES_INTERNET_AND_CABLE')
  add(20, 17.99, 'Netflix', 'ENTERTAINMENT_TV_AND_MOVIES', 'acc-visa')
  add(23, i >= 4 ? 16.99 : 14.99, 'Spotify', 'ENTERTAINMENT_MUSIC_AND_AUDIO', 'acc-card') // price went up in November
  add(26, 9.99, 'iCloud storage', 'GENERAL_SERVICES_OTHER_GENERAL_SERVICES', 'acc-visa')
  if (i >= 4) add(12, 17, 'News subscription', 'GENERAL_SERVICES_OTHER_GENERAL_SERVICES', 'acc-card', { category: 'Subscriptions' })

  if (now) return
  // Everyday spending in the earlier months: irregular on purpose, so none of it looks like a bill.
  const k = i + 1
  add(3, 95 + k * 11, "Smith's", 'FOOD_AND_DRINK_GROCERIES')
  add(11, 140 - k * 6, "Smith's", 'FOOD_AND_DRINK_GROCERIES')
  add(18, 88 + k * 9, 'Harmons', 'FOOD_AND_DRINK_GROCERIES')
  add(25, 160 + k * 14, 'Costco', 'GENERAL_MERCHANDISE_SUPERSTORES', 'acc-visa', { category: 'Groceries' })
  add(2 + k * 3, 24 + k * 13, 'Cafe Rio', 'FOOD_AND_DRINK_RESTAURANT', 'acc-visa')
  // Two people carry cards on 'acc-card'. Older lines name the card, the way a bank's full line does;
  // December's don't, so the demo shows the "Probably …" guess and the by-hand choice.
  add(6 + k * 2, 71 + k * 17, 'Date night', 'FOOD_AND_DRINK_RESTAURANT', 'acc-card', { raw: 'CC ************1111: Credit Card purch DATE NIGHT 5812' })
  add(4 + k, 44 + k * 3, 'Chevron', 'TRANSPORTATION_GAS', 'acc-visa')
  add(19 + k, 51 + k * 2, 'Chevron', 'TRANSPORTATION_GAS', 'acc-visa')
  add(7 + k * 3, 60 + k * 45, 'Target', 'GENERAL_MERCHANDISE_DEPARTMENT_STORES', 'acc-card', { raw: 'CC ************2222: Credit Card purch TARGET 5310' })
  add(13 + k, 900 + [0, 620, -380, -90, 410][i], 'Home Depot', 'HOME_IMPROVEMENT_HARDWARE')
  add(8 + k * 2, 30 + k * 28, 'Movies and bowling', 'ENTERTAINMENT_OTHER_ENTERTAINMENT', 'acc-visa')
  add(21, 500, 'Transfer to savings', 'TRANSFER_OUT_SAVINGS')
})

// December so far, purchase by purchase.
const dec = (d, ...rest) => txns.push(tx(day('2026-12', d), ...rest))
dec(2, 84.12, "Smith's", 'FOOD_AND_DRINK_GROCERIES')
dec(6, 96.4, "Smith's", 'FOOD_AND_DRINK_GROCERIES')
dec(10, 71.33, 'Harmons', 'FOOD_AND_DRINK_GROCERIES')
dec(15, 148.15, "Smith's", 'FOOD_AND_DRINK_GROCERIES')
dec(3, 28.45, 'Cafe Rio', 'FOOD_AND_DRINK_RESTAURANT', 'acc-visa')
dec(4, 19.8, 'Chick-fil-A', 'FOOD_AND_DRINK_FAST_FOOD', 'acc-card')
dec(7, 64.2, 'Sushi Burrito', 'FOOD_AND_DRINK_RESTAURANT', 'acc-visa')
dec(8, 31.75, 'Pizza night', 'FOOD_AND_DRINK_RESTAURANT', 'acc-card')
dec(11, 25, 'Coffee shop', 'FOOD_AND_DRINK_COFFEE', 'acc-visa')
dec(12, 98.55, 'Date night', 'FOOD_AND_DRINK_RESTAURANT', 'acc-card')
dec(16, 60.25, 'Lunch with friends', 'FOOD_AND_DRINK_RESTAURANT', 'acc-visa')
dec(2, 46.3, 'Chevron', 'TRANSPORTATION_GAS', 'acc-visa')
dec(9, 52.1, 'Maverik', 'TRANSPORTATION_GAS', 'acc-card')
dec(13, 18, 'Car wash', 'TRANSPORTATION_OTHER_TRANSPORTATION', 'acc-visa')
dec(14, 80, 'Oil change', 'TRANSPORTATION_OTHER_TRANSPORTATION', 'acc-visa')
dec(16, 49.6, 'Chevron', 'TRANSPORTATION_GAS', 'acc-visa')
dec(5, 61.2, 'Target', 'GENERAL_MERCHANDISE_DEPARTMENT_STORES', 'acc-card', { bucket_id: 'b-xmas' })
dec(8, 54.8, 'Old Navy', 'GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES', 'acc-card')
dec(13, 67, 'REI', 'GENERAL_MERCHANDISE_SPORTING_GOODS', 'acc-visa')
// A one-off deposit the app can't explain: left out of income until a person counts it (tap December on the Goals tab).
dec(14, -1200, 'Check Deposit', 'TRANSFER_IN_DEPOSIT')
dec(6, 48, 'Etsy', 'GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES', 'acc-card', { bucket_id: 'b-xmas' })
dec(11, 80, 'Bookshop', 'GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS', 'acc-visa', { category: 'Gifts' })
dec(5, 32, 'Movie tickets', 'ENTERTAINMENT_OTHER_ENTERTAINMENT', 'acc-visa')
dec(12, 16, 'Bowling', 'ENTERTAINMENT_OTHER_ENTERTAINMENT', 'acc-visa')
// The three nobody has sorted yet
dec(14, 212.48, 'Costco', 'GENERAL_MERCHANDISE_SUPERSTORES', 'acc-visa', { category: null, id: 'sort-costco' })
dec(15, 60, 'Venmo payment', 'TRANSFER_OUT_OTHER_TRANSFER_OUT', 'acc-joint', { id: 'sort-venmo' })
dec(17, 37.99, 'Amazon', 'GENERAL_MERCHANDISE_ONLINE_MARKETPLACES', 'acc-card', { id: 'sort-amazon' })
dec(16, 500, 'Transfer to savings', 'TRANSFER_OUT_SAVINGS')

const sampleTypeOf = Object.fromEntries(sampleAccounts.map((a) => [a.id, a.type]))
export const sampleTransactions = txns.map((t) => ({ ...t, account_type: sampleTypeOf[t.account_id] }))

// Costco was sorted by hand each earlier month, so there is deliberately no remembered rule for it.
export const sampleRules = {}
export const sampleOverrides = []
export const sampleSettings = { monthly_target: 6200, card_owners: { 1111: 'Matt', 2222: 'Mookie' }, store_cards: {}, categories: {} }

export const sampleBuckets = [{ id: 'b-xmas', name: 'Christmas', budget: 400 }]

export const sampleGoals = [
  { id: 'g1', name: 'Emergency fund', kind: 'save', target: 25000, account_id: 'acc-save', monthly: 840 },
  { id: 'g2', name: 'Summer trip', kind: 'save', target: 4000, current: 1800, target_date: '2027-06-01', monthly: 300 },
  { id: 'g3', name: 'Pay off the car', kind: 'payoff', target: 18000, current: 11850, monthly: 410 },
]

export const sampleMembers = [
  { id: 'u-matt', name: 'Matt' },
  { id: 'u-mookie', name: 'Mookie', invited: false },
]
