// Household money maths. Pure functions only: no network, no clock, no storage.
//
// Conventions
// - Dates are 'YYYY-MM-DD' strings. "today" is always passed in.
// - Amounts follow the bank feed's sign: positive = money LEFT an account, negative = money came IN.
// - A purchase's category is, in order: what a person picked, a remembered store rule, then a first
//   guess from the bank's own label. No answer from all three means it lands in "To sort".

export const CATEGORIES = [
  'Home', 'Groceries', 'Eating out', 'Gas and car', 'Shopping', 'Insurance',
  'Subscriptions', 'Gifts', 'Tithing', 'Fun and travel', 'Health', 'Everything else',
]
export const NOT_SPENDING = 'Not spending'
/** Bought for work and paid back later: never part of the household's spending. */
export const BUSINESS = 'Business expenses'
export const INCOME = 'Income'
/** Given to the church. It is spending, and it is also counted against a tenth of income (see `tithing`). */
export const TITHING = 'Tithing'
export const TITHE_RATE = 0.1
export const UNSORTED = 'Not sorted yet'
export const SHARED = 'Shared'

/**
 * Categories a person added or renamed, kept in hh_settings.categories as
 *   { added: ['Kids'], renamed: { 'Eating out': 'Restaurants' } }
 * A purchase always stores the category's original name (its key). A rename only changes the label
 * shown, so a renamed category keeps every purchase, store rule and total without touching a row.
 */
const SPECIAL = [NOT_SPENDING, BUSINESS, INCOME, UNSORTED]
export function categoryList(custom = {}) {
  const added = (custom.added || []).filter((c) => !CATEGORIES.includes(c))
  return [...CATEGORIES.slice(0, -1), ...added, CATEGORIES[CATEGORIES.length - 1]]
}
export const categoryLabel = (key, custom = {}) => (key && custom.renamed?.[key]) || key
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Why a name can't be used for a category, or null when it can. `except` is the key being renamed. */
export function categoryNameProblem(name, custom = {}, except = null) {
  const n = (name || '').trim()
  if (!n) return 'Give it a name.'
  if (n.length > 30) return 'Keep it under 30 letters.'
  if (SPECIAL.some((c) => sameName(c, n))) return `"${n}" is already used by the app.`
  for (const key of categoryList(custom)) {
    if (key === except) continue
    if (sameName(key, n) || sameName(categoryLabel(key, custom), n)) return `There is already a category called ${categoryLabel(key, custom)}.`
  }
  return null
}
export function addCategory(custom = {}, name) {
  if (categoryNameProblem(name, custom)) return custom
  return { ...custom, added: [...(custom.added || []), name.trim()] }
}
export function renameCategory(custom = {}, key, name) {
  if (categoryNameProblem(name, custom, key)) return custom
  const renamed = { ...(custom.renamed || {}) }
  if (name.trim() === key) delete renamed[key]
  else renamed[key] = name.trim()
  return { ...custom, renamed }
}

// ── dates ────────────────────────────────────────────────────────────────────
const toDate = (s) => new Date(`${s}T00:00:00Z`)
const toIso = (dt) => dt.toISOString().slice(0, 10)
export const monthKey = (s) => s.slice(0, 7)
export const addDays = (s, n) => toIso(new Date(toDate(s).getTime() + n * 86400000))
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000)
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()

export function monthInfo(today) {
  const [y, m, day] = today.split('-').map(Number)
  const daysInMonth = daysIn(y, m)
  return { key: monthKey(today), y, m, day, daysInMonth, daysLeft: daysInMonth - day }
}

/** 'YYYY-MM' shifted by n months. */
export function shiftMonth(key, n) {
  const [y, m] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
}

const dayInMonth = (key, day) => {
  const [y, m] = key.split('-').map(Number)
  return `${key}-${String(Math.min(day, daysIn(y, m))).padStart(2, '0')}`
}

const round2 = (n) => Math.round(n * 100) / 100
const sum = (xs) => round2(xs.reduce((a, b) => a + b, 0))
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

// ── categories ───────────────────────────────────────────────────────────────

const COMPANY_WORD = /\b(llc|inc|corp|corporation|company|co|ltd|pllc|lp)\b/i

/**
 * Who sent the money, when a business transferred it in:
 *   "Home banking Deposit Transfer from Acme Llc ******1234 S0050 - Pay"  ->  "Acme Llc"
 * That is pay, whatever label the bank guessed (one real case came through tagged as a phone bill).
 * Transfers between your own accounts name an account code, not a business, so they don't match.
 */
export function payerOf(t) {
  if (!(t.amount < 0)) return null
  const m = /\btransfer from\s+(.+?)(?=\s+\*{2,}|\s+[SL]\d{3,}\b|\s+-\s|$)/i.exec(t.name || '')
  return m && COMPANY_WORD.test(m[1]) ? m[1].trim() : null
}

/**
 * The company on a bank-to-bank line, which arrives as
 *   "ACH Withdrawal COMPANY: SERVICEMAC LLC ENTRY: PAYMENT JANE DOE"  ->  "Servicemac LLC"
 * Without this every such line shares the words "ACH Withdrawal Company", so a mortgage, a loan and
 * a paycheck all looked like one merchant and none of them was found as a regular payment.
 */
export function achCompany(t) {
  const m = /\bcompany:\s*(.+?)\s+entry:/i.exec(t.name || '')
  if (!m) return null
  return m[1].toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Llc|Inc|Hr|Usa)\b/g, (w) => w.toUpperCase())
}

/**
 * The note typed on a bank transfer, which the bank puts after a dash:
 *   "Home banking Deposit Transfer from Acme Llc ******1234 S0050 - Owner Payment"  ->  "Owner Payment"
 * Only transfers have one; the dash in a card purchase's store name is not a memo.
 */
export function memoOf(t) {
  for (const line of [t.raw, t.name]) {
    const m = /\btransfer\s+(?:from|to)\b.*?\s-\s+(.+)$/i.exec(line || '')
    if (m) return m[1].trim()
  }
  return null
}

/** The name to show for a transaction. */
export function labelOf(t) {
  return payerOf(t) || t.merchant || achCompany(t) || t.name || ''
}

/** The same store written two ways ("Crunchlabs", "Crunch Labs") is one store. */
const squash = (key) => key.replace(/\s+/g, '')

/** A stable key for "the same store": lower case, no punctuation, no long numbers, first 3 words. */
export function merchantKey(t) {
  return (payerOf(t) || t.merchant || achCompany(t) || t.name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b\d{3,}\b/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join(' ')
}

const PEER_TO_PEER = /venmo|zelle|cash app|paypal/i

/** First guess from the bank's own label (Plaid's personal_finance_category). null = can't tell. */
export function guessCategory(t) {
  const p = t.pfc_primary || ''
  const d = t.pfc_detailed || ''
  if (p === 'INCOME' || payerOf(t)) return INCOME
  if (PEER_TO_PEER.test(`${t.merchant || ''} ${t.name || ''}`)) return null
  if (d === 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT') return NOT_SPENDING // paying the card isn't a second purchase
  if (p === 'TRANSFER_IN' || p === 'TRANSFER_OUT') return NOT_SPENDING
  if (d === 'LOAN_PAYMENTS_MORTGAGE_PAYMENT') return 'Home'
  if (d === 'LOAN_PAYMENTS_CAR_PAYMENT') return 'Gas and car'
  if (p === 'LOAN_PAYMENTS') return 'Everything else'
  if (d === 'FOOD_AND_DRINK_GROCERIES') return 'Groceries'
  if (p === 'FOOD_AND_DRINK') return 'Eating out'
  if (p === 'TRANSPORTATION') return 'Gas and car'
  if (p === 'RENT_AND_UTILITIES' || p === 'HOME_IMPROVEMENT') return 'Home'
  if (d === 'GENERAL_SERVICES_INSURANCE') return 'Insurance'
  if (d === 'ENTERTAINMENT_TV_AND_MOVIES' || d === 'ENTERTAINMENT_MUSIC_AND_AUDIO') return 'Subscriptions'
  if (p === 'ENTERTAINMENT' || p === 'TRAVEL') return 'Fun and travel'
  if (p === 'MEDICAL') return 'Health'
  if (d === 'GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES') return 'Gifts'
  // Stores that sell everything: the bank can't know what was in the cart.
  if (/ONLINE_MARKETPLACES|SUPERSTORES|DISCOUNT_STORES/.test(d)) return null
  if (p === 'GENERAL_MERCHANDISE' || p === 'PERSONAL_CARE') return 'Shopping'
  // A donation to a church is tithing. A purchase from a church's store is not, so the bank's label has to say donation.
  if (d === 'GOVERNMENT_AND_NON_PROFIT_DONATIONS' && /church|tithing/i.test(`${t.merchant || ''} ${t.name || ''}`)) return TITHING
  if (p === 'GENERAL_SERVICES' || p === 'BANK_FEES' || p === 'GOVERNMENT_AND_NON_PROFIT') return 'Everything else'
  return null
}

/**
 * A remembered store rule. Banks write the same store several ways ("Costco", "COSTCO WHSE #0412"),
 * so a rule also matches when the purchase's name starts with the rule's words.
 */
function ruleFor(t, rules) {
  const key = merchantKey(t)
  if (rules[key]) return rules[key]
  let best = null
  for (const k of Object.keys(rules)) {
    if (k && key.startsWith(`${k} `) && (!best || k.length > best.length)) best = k
  }
  return best ? rules[best] : null
}

/** rules: { [merchantKey]: category } */
export function categoryOf(t, rules = {}) {
  if (t.category) return t.category
  return ruleFor(t, rules) || guessCategory(t)
}

/** 'spend' | 'refund' | 'income' | 'transfer' (transfer = left out of every total). */
export function kindOf(t, rules = {}) {
  const cat = categoryOf(t, rules)
  if (cat === NOT_SPENDING) return 'transfer'
  if (cat === BUSINESS) return 'business' // money out or back, it is the business's, not the household's
  if (t.amount < 0) {
    if (cat === INCOME) return 'income'
    // Money back on a credit card is a refund even when the store sells everything (no category).
    // An unexplained deposit into a bank account is not counted as pay.
    return cat || t.account_type === 'credit' ? 'refund' : 'transfer'
  }
  return cat === INCOME ? 'transfer' : 'spend'
}

const live = (txns) => txns.filter((t) => !t.removed)
const inMonth = (txns, key) => live(txns).filter((t) => monthKey(t.date) === key)
const countsAsSpend = (k) => k === 'spend' || k === 'refund'

/** Net spending in a month (refunds come off). */
export function monthSpend(txns, key, rules = {}) {
  return sum(inMonth(txns, key).filter((t) => countsAsSpend(kindOf(t, rules))).map((t) => t.amount))
}

export function monthIncome(txns, key, rules = {}) {
  return sum(inMonth(txns, key).filter((t) => kindOf(t, rules) === 'income').map((t) => -t.amount))
}

/** [{ category, total }] biggest first; unsorted purchases show as their own row. */
export function byCategory(txns, key, rules = {}) {
  const totals = new Map()
  for (const t of inMonth(txns, key)) {
    if (!countsAsSpend(kindOf(t, rules))) continue
    const cat = categoryOf(t, rules) || UNSORTED
    totals.set(cat, (totals.get(cat) || 0) + t.amount)
  }
  return [...totals]
    .map(([category, total]) => ({ category, total: round2(total) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
}

/** Purchases nobody has a category for yet, newest first. */
export function toSort(txns, rules = {}, today, lookbackDays = 62) {
  const from = addDays(today, -lookbackDays)
  return live(txns)
    .filter((t) => t.amount > 0 && t.date >= from && categoryOf(t, rules) == null)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

/** Up to three one-tap choices for an unsorted purchase. */
export function suggestionsFor(t) {
  const d = t.pfc_detailed || ''
  const text = `${t.merchant || ''} ${t.name || ''}`
  if (PEER_TO_PEER.test(text)) return ['Eating out', 'Gifts', NOT_SPENDING]
  if (/SUPERSTORES|DISCOUNT_STORES/.test(d)) return ['Groceries', 'Home', 'Shopping']
  if (/ONLINE_MARKETPLACES/.test(d)) return ['Shopping', 'Gifts', 'Home']
  return ['Shopping', 'Groceries', 'Everything else']
}

// ── recurring ────────────────────────────────────────────────────────────────

/**
 * Bills and subscriptions spotted from charges that repeat: the same store, about once a month,
 * around the same day. Two months in a row is enough if the amount barely moves; three or more
 * months also catches bills whose amount varies (power, gas).
 */
export function detectRecurringBills(txns, today, rules = {}) {
  const from = `${shiftMonth(monthKey(today), -6)}-01`
  const groups = new Map()
  const spends = []
  for (const t of live(txns)) {
    if (t.date < from || t.date > today || t.amount <= 0 || kindOf(t, rules) !== 'spend') continue
    const key = squash(merchantKey(t))
    if (!key) continue
    spends.push(t)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(t)
  }
  const out = []
  const stopped = []
  const keep = (found) => {
    if (!found) return false
    if (found.stopped) stopped.push(found)
    else out.push(found.item)
    return true
  }
  for (const list of groups.values()) {
    if (keep(asBill(list, today))) continue
    // Several charges a month from one company (a plan plus top-ups): look for the one fixed amount.
    for (const same of sameAmount(list)) if (same.length >= 3) keep(asBill(same, today, false, true))
  }
  // A bill that "stopped" and reappears next month for the same amount to the cent under another
  // name is the same bill (a mortgage sold to a new servicer), so carry it on under the new name.
  for (const { list } of stopped) {
    const last = list[list.length - 1]
    if (last.amount < 100 || daysBetween(last.date, today) > 75) continue
    const next = spends
      .filter((t) => t.date > last.date && Math.abs(t.amount - last.amount) <= 0.01 && squash(merchantKey(t)) !== squash(merchantKey(last)))
      .filter((t) => daysBetween(last.date, t.date) <= 45)
    if (next.length) keep(asBill([...list, ...next], today, true))
  }
  return out.filter((b) => b).sort((a, b) => b.amount - a.amount)
}

function sameAmount(list) {
  const sorted = [...list].sort((a, b) => a.amount - b.amount)
  const out = []
  for (const t of sorted) {
    const c = out[out.length - 1]
    if (c && t.amount - c[0].amount <= c[0].amount * 0.02) c.push(t)
    else out.push([t])
  }
  return out
}

/** One company's charges -> a monthly bill, or { stopped } when it fits but hasn't been seen lately, or null. */
function asBill(input, today, carriedOn = false, onePlanOfSeveral = false) {
  const list = [...input].sort((a, b) => (a.date < b.date ? -1 : 1))
  const months = new Set(list.map((t) => monthKey(t.date)))
  if (months.size < 2 || list.length > months.size) return null // not once a month
  const days = list.map((t) => Number(t.date.slice(8)))
  if (Math.max(...days) - Math.min(...days) > 6) return null
  const amounts = list.map((t) => t.amount)
  const spread = (Math.max(...amounts) - Math.min(...amounts)) / median(amounts)
  if (spread > (months.size >= 3 ? 0.6 : 0.2)) return null
  const last = list[list.length - 1]
  if (daysBetween(last.date, today) > 45) return { stopped: true, list } // it stopped
  const prev = list[list.length - 2]
  const varies = spread > 0.2
  const amount = varies ? round2(sum(amounts.slice(-3)) / Math.min(3, amounts.length)) : last.amount
  if (amount < 1) return null // a few cents is not a bill
  const changedBy = varies ? 0 : round2(last.amount - prev.amount)
  const mkey = merchantKey(last) // the newest spelling names it
  return {
    item: {
      // One plan among a company's other charges gets its own key and only matches its own amount.
      ...(onePlanOfSeveral ? { key: `${mkey} ${Math.round(amount)}`, mkey, exact: true } : { key: mkey }),
      name: labelOf(last),
      kind: amount < 30 ? 'subscription' : 'bill',
      cadence: 'monthly',
      amount,
      day: Math.round(median(days)),
      varies,
      changedBy: Math.abs(changedBy) >= 0.5 ? changedBy : 0,
      changedSince: Math.abs(changedBy) >= 0.5 ? prev.date : null,
      isNew: !carriedOn && months.size === 2 && daysBetween(list[0].date, today) <= 62,
      account_id: last.account_id,
      source: 'bank',
    },
  }
}

/** Pay that repeats: every two weeks, twice a month, or monthly. */
/** Fixed amounts a business sends by hand ($6,000 once a month, $500 twice) are separate arrangements. */
function splitByAmount(list) {
  const sorted = [...list].sort((a, b) => a.amount - b.amount) // most money in first (amounts are negative)
  const out = []
  for (const t of sorted) {
    const c = out[out.length - 1]
    if (c && Math.abs(t.amount - c[0].amount) <= Math.abs(c[0].amount) * 0.1) c.push(t)
    else out.push([t])
  }
  return out
}

/**
 * How often a stream arrives. Payroll lands on fixed days, so the gap between deposits says it.
 * A transfer someone makes by hand moves around, so fall back to counting how many land in a month.
 */
function incomeCadence(list, today, byHand) {
  return byHand ? countCadence(list, today) || gapCadence(list) : gapCadence(list) || countCadence(list, today)
}

function gapCadence(list) {
  const gaps = list.slice(1).map((t, i) => daysBetween(list[i].date, t.date))
  const gap = median(gaps)
  const last = list[list.length - 1]
  const dayset = [...new Set(list.map((t) => Number(t.date.slice(8))))].sort((a, b) => a - b)
  if (gap >= 13 && gap <= 15 && dayset.length > 2) return { cadence: 'biweekly', anchor: last.date }
  if (dayset.length === 2 && gap >= 13 && gap <= 18) return { cadence: 'semimonthly', days: dayset }
  if (gap >= 27 && gap <= 32) return { cadence: 'monthly', day: Math.round(median(dayset)) }
  return null
}

function countCadence(list, today) {
  const byMonth = new Map()
  for (const t of list) {
    const k = monthKey(t.date)
    if (k === monthKey(today)) continue // the month in progress isn't a full count yet
    if (!byMonth.has(k)) byMonth.set(k, [])
    byMonth.get(k).push(Number(t.date.slice(8)))
  }
  const months = [...byMonth.values()]
  if (months.length < 2) return null
  const perMonth = median(months.map((m) => m.length))
  if (perMonth === 1) return { cadence: 'monthly', day: Math.round(median(months.map((m) => m[0]))) }
  if (perMonth === 2) {
    const twos = months.filter((m) => m.length === 2).map((m) => [...m].sort((a, b) => a - b))
    return { cadence: 'semimonthly', days: [Math.round(median(twos.map((m) => m[0]))), Math.round(median(twos.map((m) => m[1])))] }
  }
  return null
}

export function detectRecurringIncome(txns, today, rules = {}) {
  const from = `${shiftMonth(monthKey(today), -4)}-01`
  const groups = new Map()
  for (const t of live(txns)) {
    if (t.date < from || t.date > today || kindOf(t, rules) !== 'income') continue
    const key = merchantKey(t)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(t)
  }
  const out = []
  for (const [mkey, all] of groups) {
    // Only split hand-made business transfers. Payroll varies a little and must stay one stream.
    const byHand = Boolean(payerOf(all[0]))
    const streams = byHand ? splitByAmount(all) : [all]
    let first = true
    for (const list of streams) {
      if (list.length < 3) continue
      list.sort((a, b) => (a.date < b.date ? -1 : 1))
      const when = incomeCadence(list, today, byHand)
      if (!when) continue
      const last = list[list.length - 1]
      const amount = -last.amount
      if (amount < 5) continue // a few cents of interest is not pay worth planning around
      if (daysBetween(last.date, today) > (when.cadence === 'monthly' ? 62 : 45)) continue // that job ended
      // The biggest stream keeps the plain key, so a later, smaller one never renames it.
      const key = first ? mkey : `${mkey} ${Math.round(amount)}`
      first = false
      // The memo tells two arrangements from one business apart ("Owner Payment" next to a plain transfer).
      const memo = [...list].reverse().map(memoOf).find(Boolean)
      out.push({ key, mkey, name: memo ? `${labelOf(last)} · ${memo}` : labelOf(last), kind: 'income', amount, source: 'bank', account_id: last.account_id, ...(streams.length > 1 ? { exact: true } : {}), ...(byHand ? { anyDay: true } : {}), ...when })
    }
  }
  return out
}

/**
 * What the bank shows, adjusted by what a person said.
 * overrides: [{ key, status?: 'active'|'stopped', name?, kind?, amount?, day?, cadence?, days?, anchor?, manual? }]
 * A manual override (typed in by hand) is its own item; any other override edits a detected one.
 */
export function mergeRecurring(detected, overrides = []) {
  const byKey = new Map(overrides.filter((o) => !o.manual).map((o) => [o.key, o]))
  const merged = detected
    .map((r) => {
      const o = byKey.get(r.key)
      if (!o) return r
      const clean = Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))
      return { ...r, ...clean }
    })
    .filter((r) => r.status !== 'stopped')
  const manual = overrides
    .filter((o) => o.manual && o.status !== 'stopped')
    .map((o) => ({ cadence: 'monthly', varies: false, changedBy: 0, isNew: false, ...o, source: 'typed' }))
  return [...merged, ...manual]
}

/** Dates an item falls on inside a month. */
export function occurrencesInMonth(r, key) {
  if (r.cadence === 'semimonthly') return (r.days || []).map((d) => dayInMonth(key, d))
  if (r.cadence === 'biweekly') {
    const [y, m] = key.split('-').map(Number)
    const first = `${key}-01`
    const lastDay = dayInMonth(key, daysIn(y, m))
    let d = r.anchor
    while (d > first) d = addDays(d, -14)
    while (d < first) d = addDays(d, 14)
    const dates = []
    for (; d <= lastDay; d = addDays(d, 14)) dates.push(d)
    return dates
  }
  return [dayInMonth(key, r.day || 1)]
}

/** What a recurring item adds up to in a typical month. */
export function monthlyAmount(r) {
  if (r.cadence === 'semimonthly') return round2(r.amount * 2)
  if (r.cadence === 'biweekly') return round2(r.amount * 2) // two paydays in a normal month
  return r.amount
}

function matchOccurrences(items, txns, key, today, rules, wantIncome) {
  const pool = inMonth(txns, key).filter((t) => (kindOf(t, rules) === 'income') === wantIncome)
  const used = new Set()
  const rows = []
  for (const r of items) {
    for (const date of occurrencesInMonth(r, key)) {
      // A typed-in item has no bank history to match; treat it as done once its day has passed.
      let hit = null
      if (r.source === 'bank') {
        hit = pool
          .filter((t) => !used.has(t.id) && squash(merchantKey(t)) === squash(r.mkey || r.key))
          .filter((t) => !r.exact || Math.abs(Math.abs(t.amount) - r.amount) <= r.amount * 0.1)
          .sort((a, b) => Math.abs(daysBetween(a.date, date)) - Math.abs(daysBetween(b.date, date)))[0]
        // A transfer made by hand lands on whatever day it lands; anything that month counts.
        if (hit && !r.anyDay && Math.abs(daysBetween(hit.date, date)) > 10) hit = null
        if (hit) used.add(hit.id)
      }
      const assumed = !hit && r.source !== 'bank' && date <= today
      rows.push({
        key: r.key,
        name: r.name,
        kind: r.kind,
        planned: r.amount,
        date: hit ? hit.date : date,
        done: Boolean(hit) || assumed,
        actual: hit ? Math.abs(hit.amount) : assumed ? r.amount : null,
      })
    }
  }
  return rows
}

/** This month's bills and subscriptions: unpaid first (soonest first), then paid. */
export function billsStatus(recurring, txns, today, rules = {}) {
  const key = monthKey(today)
  const items = recurring.filter((r) => r.kind !== 'income')
  const rows = matchOccurrences(items, txns, key, today, rules, false)
  rows.sort((a, b) => Number(a.done) - Number(b.done) || (a.date < b.date ? -1 : 1))
  return {
    rows,
    toCome: sum(rows.filter((r) => !r.done).map((r) => r.planned)),
    paid: sum(rows.filter((r) => r.done).map((r) => r.actual)),
  }
}

/** This month's pay: what was expected, what has landed. */
export function incomeStatus(recurring, txns, today, rules = {}) {
  const key = monthKey(today)
  const rows = matchOccurrences(recurring.filter((r) => r.kind === 'income'), txns, key, today, rules, true)
  rows.sort((a, b) => (a.date < b.date ? -1 : 1))
  return {
    rows,
    expected: sum(rows.map((r) => r.planned)),
    received: monthIncome(txns, key, rules),
  }
}

// ── overview ─────────────────────────────────────────────────────────────────

/**
 * Everyday (non-bill) spending per day in the last few full months. The middle month is used, so
 * one month with a tax bill in it doesn't set the pace. Null when there is no earlier month to go on.
 */
export function usualPace(txns, recurring, today, rules = {}, n = 3) {
  const now = monthKey(today)
  const rates = []
  for (let i = 1; i <= 6 && rates.length < n; i++) {
    const key = shiftMonth(now, -i)
    const spent = monthSpend(txns, key, rules)
    if (spent <= 0) continue
    const [y, m] = key.split('-').map(Number)
    const days = daysIn(y, m)
    const bills = billsStatus(recurring, txns, `${key}-${String(days).padStart(2, '0')}`, rules)
    rates.push(Math.max(0, spent - bills.paid) / days)
  }
  return rates.length ? round2(median(rates)) : null
}

/**
 * Where the month is heading:
 *   spent so far + bills still to come + (everyday spending per day × days left)
 * "Everyday" is spending that is not a recurring bill, so a mortgage on the 1st doesn't inflate the pace.
 * The per-day figure blends this month's pace with the usual pace of recent months, leaning on this
 * month more as it goes on. On the 1st this month's own pace is close to nothing, and used alone it
 * made the projection "bills only" (Jan 1, 2027: $4,303 against months that ran $16,000 and up).
 */
export function monthSummary(txns, recurring, target, today, rules = {}) {
  const mi = monthInfo(today)
  const spent = monthSpend(txns, mi.key, rules)
  const bills = billsStatus(recurring, txns, today, rules)
  const everyday = round2(spent - bills.rows.filter((r) => r.done && r.actual != null && r.date <= today).reduce((a, r) => a + r.actual, 0))
  const pace = mi.day ? round2(Math.max(0, everyday) / mi.day) : 0
  const usual = usualPace(txns, recurring, today, rules)
  const lean = usual == null ? 1 : mi.day / mi.daysInMonth
  const perDay = round2(lean * pace + (1 - lean) * (usual ?? pace))
  const projection = round2(spent + bills.toCome + perDay * mi.daysLeft)
  return {
    month: mi,
    spent,
    target,
    billsToCome: bills.toCome,
    everyday,
    pace,
    usualPace: usual,
    perDay,
    projection,
    diff: target != null ? round2(target - projection) : null,
    onTrack: target != null ? projection <= target : null,
    pctSpent: target ? Math.min(100, (spent / target) * 100) : 0,
    pctMonth: (mi.day / mi.daysInMonth) * 100,
  }
}

// ── long view ────────────────────────────────────────────────────────────────

/** Money in and out for the last n months, oldest first; the current month is marked partial. */
export function trend(txns, today, rules = {}, n = 6) {
  const now = monthKey(today)
  const months = []
  for (let i = n - 1; i >= 0; i--) {
    const key = shiftMonth(now, -i)
    months.push({ key, in: monthIncome(txns, key, rules), out: monthSpend(txns, key, rules), partial: key === now })
  }
  const full = months.filter((m) => !m.partial && (m.in > 0 || m.out > 0))
  const avg = (f) => (full.length ? round2(full.reduce((a, m) => a + f(m), 0) / full.length) : null)
  const biggest = full.length ? full.reduce((a, m) => (m.out > a.out ? m : a)) : null
  return { months, avgOut: avg((m) => m.out), avgKeep: avg((m) => m.in - m.out), biggest }
}

/**
 * Everything behind one month's two bars: the pay that made up "in", where "out" went, and the
 * deposits that are NOT in "in". An unexplained deposit into a bank account is never assumed to be
 * pay (see kindOf), so a big one-off (a check, a sale, a gift) stays out until a person counts it.
 * A deposit that is the other half of a move between the household's own accounts is not listed.
 */
export function monthDetail(txns, key, rules = {}) {
  const all = live(txns)
  const rows = all.filter((t) => monthKey(t.date) === key)
  const kind = (t) => kindOf(t, rules)
  const ownMove = (t) => all.some((o) => o.account_id !== t.account_id && Math.abs(o.amount + t.amount) < 0.005 && Math.abs(daysBetween(o.date, t.date)) <= 4)
  const income = rows.filter((t) => kind(t) === 'income').sort((a, b) => a.amount - b.amount)
  const spend = rows.filter((t) => kind(t) === 'spend').sort((a, b) => b.amount - a.amount)
  // A deposit a person took out of income (their pick is "Not spending") stays listed, so it can be put back.
  const uncounted = rows
    .filter((t) => t.amount <= -1 && t.account_type !== 'credit' && (!t.category || t.category === NOT_SPENDING) && kind(t) === 'transfer' && !ownMove(t))
    .sort((a, b) => a.amount - b.amount)
  const inCat = (c) => rows.filter((t) => countsAsSpend(kind(t)) && (categoryOf(t, rules) || UNSORTED) === c).sort((a, b) => b.amount - a.amount)
  // Every category with anything in it, so the lines always add up to "out". A month where a refund
  // is bigger than the spending (a hotel refunded the month after it was charged) shows as money back;
  // `byCategory` drops those, which left October 2026 $776 out on the real data.
  const names = [...new Set(rows.filter((t) => countsAsSpend(kind(t))).map((t) => categoryOf(t, rules) || UNSORTED))]
  const cats = names
    .map((category) => { const items = inCat(category); return { category, items, total: sum(items.map((t) => t.amount)) } })
    .filter((c) => c.total !== 0 || c.items.length > 0)
    .sort((a, b) => b.total - a.total)
  const moneyIn = monthIncome(txns, key, rules)
  const moneyOut = monthSpend(txns, key, rules)
  return {
    key,
    in: moneyIn,
    out: moneyOut,
    kept: round2(moneyIn - moneyOut),
    income,
    uncounted,
    uncountedTotal: round2(sum(uncounted.map((t) => -t.amount))),
    cats,
    business: businessExpenses(txns, key, rules),
    biggest: spend.slice(0, 8),
    purchases: spend.length,
    refunds: round2(sum(rows.filter((t) => kind(t) === 'refund').map((t) => -t.amount))),
  }
}

/**
 * goal: { name, kind: 'save'|'payoff', target, target_date?, monthly?, account_id?, current? }
 * A goal tied to an account follows that account's balance; otherwise `current` is typed in.
 */
export function goalStatus(goal, accounts, today, txns = []) {
  const acct = goal.account_id ? accounts.find((a) => a.id === goal.account_id) : null
  // Purchases a person put toward this goal add to a hand-kept goal. A goal that follows an
  // account already has them in its balance, so there they are listed but not added again.
  const toward = live(txns).filter((t) => t.goal_id === goal.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const towardTotal = sum(toward.map((t) => t.amount))
  let current = Number(goal.current || 0) + towardTotal
  if (acct) current = goal.kind === 'payoff' ? goal.target - Math.abs(acct.balance) : acct.balance
  current = Math.max(0, Math.min(goal.target, current))
  const remaining = round2(goal.target - current)
  const pct = goal.target ? (current / goal.target) * 100 : 0
  const monthly = goal.monthly ? Number(goal.monthly) : null
  let need = null
  let onTrack = null
  let doneBy = null
  if (remaining <= 0) onTrack = true
  else if (goal.target_date) {
    const monthsLeft = Math.max(1, daysBetween(today, goal.target_date) / 30.44)
    need = round2(remaining / monthsLeft)
    if (monthly != null) onTrack = monthly + 0.5 >= need
  }
  if (remaining > 0 && monthly) {
    doneBy = shiftMonth(monthKey(today), Math.ceil(remaining / monthly))
    if (!goal.target_date) onTrack = true
  }
  return { current, remaining, pct, monthly, need, onTrack, doneBy, followsAccount: Boolean(acct), toward, towardTotal }
}

// ── the first page's verdict, the month in dots, and looking into one item ─────

/**
 * Ahead or behind: the income expected this month (what has landed plus regular pay still due)
 * less where spending is heading.
 */
export function monthVerdict(summary, income) {
  const stillDue = sum(income.rows.filter((r) => !r.done).map((r) => r.planned))
  const incomeExpected = round2(income.received + stillDue)
  const leftOver = round2(incomeExpected - summary.projection)
  return { incomeExpected, stillDue, leftOver, ahead: leftOver >= 0, scale: Math.max(incomeExpected, summary.projection, summary.target || 0) }
}

/**
 * The first page's bar (Matt's pick, Jan 1, 2027: "Option A" in public/prototypes/team-mlp-bar-options.html).
 * The bar is the month's income. Spending fills it from the left and a white line marks the target.
 * When the target or the projection runs past income the bar stretches to fit, and `income` says
 * where income ends so the part beyond it can be drawn as money that isn't there.
 * Every position is a percentage of the bar's width.
 */
export function monthBar(summary, verdict) {
  const income = verdict.incomeExpected
  const target = summary.target
  const scale = Math.max(income, summary.projection, summary.spent, target || 0)
  const at = (n) => (scale > 0 ? round2(Math.max(0, Math.min(100, (n / scale) * 100))) : 0)
  return {
    scale,
    spent: at(summary.spent),
    projection: at(Math.max(summary.projection, summary.spent)),
    target: target != null ? at(target) : null,
    income: income > 0 && income < scale ? at(income) : null,
    targetPastIncome: target != null && income > 0 && target > income ? round2(target - income) : 0,
    spendPastIncome: income > 0 && summary.projection > income ? round2(summary.projection - income) : 0,
    overTarget: target != null && summary.projection > target,
  }
}

/**
 * Tithing: a tenth of the income counted in each month, against what was given (purchases in the
 * Tithing category). Income is the same "money in" as everywhere else, so a one-off deposit counts
 * once a person counts it as income. `left` is what is still to give; negative means ahead.
 */
export function tithing(txns, today, rules = {}, rate = TITHE_RATE) {
  const now = monthKey(today)
  const rows = live(txns).filter((t) => monthKey(t.date) <= now)
  const first = rows.reduce((a, t) => (monthKey(t.date) < a ? monthKey(t.date) : a), now)
  const given = rows.filter((t) => countsAsSpend(kindOf(t, rules)) && categoryOf(t, rules) === TITHING)
  const line = (income, paid) => ({ income, owed: round2(income * rate), paid, left: round2(round2(income * rate) - paid) })
  const months = []
  for (let key = now; key >= first; key = shiftMonth(key, -1)) {
    months.push({ key, ...line(monthIncome(txns, key, rules), sum(given.filter((t) => monthKey(t.date) === key).map((t) => t.amount))) })
  }
  const total = (list) => line(sum(list.map((m) => m.income)), sum(list.map((m) => m.paid)))
  const years = [...new Set(months.map((m) => m.key.slice(0, 4)))].map((year) => {
    const mine = months.filter((m) => m.key.startsWith(year))
    return { year, from: mine[mine.length - 1].key, to: mine[0].key, ...total(mine) }
  })
  return {
    rate,
    months,
    years,
    year: years.find((y) => y.year === now.slice(0, 4)),
    all: total(months),
    gifts: [...given].sort((a, b) => (a.date < b.date ? 1 : -1)),
  }
}

/** One entry per day of the month: is it past, is it today, and does pay land or a bill fall on it. */
export function monthTimeline(month, incomeRows, billRows) {
  const mark = (rows) => {
    const by = new Map()
    for (const r of rows) {
      if (monthKey(r.date) !== month.key) continue
      const day = Number(r.date.slice(8))
      by.set(day, by.get(day) === 'due' || !r.done ? 'due' : 'done')
    }
    return by
  }
  const ins = mark(incomeRows)
  const outs = mark(billRows)
  return Array.from({ length: month.daysInMonth }, (_, i) => {
    const day = i + 1
    return { day, past: day < month.day, today: day === month.day, in: ins.get(day) || null, bill: outs.get(day) || null }
  })
}

/** Every charge (or deposit) behind one recurring item, newest first. */
export function chargesFor(r, txns) {
  const want = squash(r.mkey || r.key)
  return live(txns)
    .filter((t) => (r.kind === 'income' ? t.amount < 0 : t.amount > 0) && squash(merchantKey(t)) === want)
    .filter((t) => !r.exact || Math.abs(Math.abs(t.amount) - r.amount) <= r.amount * 0.1)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

/** Purchases marked as business expenses in a month: left out of spending, listed on their own. */
export function businessExpenses(txns, key, rules = {}) {
  const items = inMonth(txns, key).filter((t) => kindOf(t, rules) === 'business').sort((a, b) => (a.date < b.date ? 1 : -1))
  return { items, count: items.filter((t) => t.amount > 0).length, total: sum(items.map((t) => t.amount)) }
}

// ── where a purchase came from ───────────────────────────────────────────────

const CARD_LINE = /\*{4,}\s*(\d{4})\s*:/

/** The last four digits of the physical card used, when the bank's line gives them. Credit cards only. */
export function cardOf(t) {
  if (t.account_type !== 'credit') return null
  // "CC ************8264: Credit Card purch …". The colon matters: a store's own masked phone or
  // account number ("PADDLE.NET *******9001 GB") must not read as a third card.
  const m = CARD_LINE.exec(t.raw || '') || CARD_LINE.exec(t.name || '')
  return m ? m[1] : null
}

/** What a store's card is remembered under. A card belongs to one account, so the account is part of it. */
export const storeCardKey = (t) => `${t.account_id}|${merchantKey(t)}`

/**
 * A guess at whose card, for purchases where the bank leaves the card off. Where at least two
 * purchases at a store name the card and all of them name the same one, the rest are assumed to
 * match. A store both people use gets no guess. Returns { [storeCardKey]: { card, seen } }.
 * Checked against real purchases on Dec 31, 2026: right about 9 times in 10, so it is always
 * shown as "Probably".
 */
export function guessStoreCards(txns) {
  const seen = new Map()
  for (const t of live(txns)) {
    const card = cardOf(t)
    if (!card) continue
    const k = storeCardKey(t)
    const row = seen.get(k) || {}
    row[card] = (row[card] || 0) + 1
    seen.set(k, row)
  }
  const out = {}
  for (const [k, row] of seen) {
    const cards = Object.keys(row)
    if (cards.length === 1 && row[cards[0]] >= 2) out[k] = { card: cards[0], seen: row[cards[0]] }
  }
  return out
}

/** A person's "don't guess for this store" answer, saved in place of a card. */
export const NO_CARD = '?'

/**
 * Which card a purchase was on, and how we know: 'bank' (the bank's own line names it), 'you' (a
 * person set it for the whole store) or 'guess' (other purchases at the store). The bank's line
 * always wins. hints: { stores: { [storeCardKey]: last four | NO_CARD }, guesses: guessStoreCards() }
 */
export function whoseCard(t, hints = {}) {
  const named = cardOf(t)
  if (named) return { card: named, how: 'bank' }
  if (t.account_type !== 'credit') return { card: null, how: null }
  const k = storeCardKey(t)
  const set = hints.stores?.[k]
  if (set === NO_CARD) return { card: null, how: 'you' }
  if (set) return { card: set, how: 'you' }
  const g = hints.guesses?.[k]
  return g ? { card: g.card, how: 'guess', seen: g.seen } : { card: null, how: null }
}

const CARD_BRANDS = [[/american express|amex/i, 'Amex'], [/chase/i, 'Chase'], [/capital one/i, 'Capital One'], [/discover/i, 'Discover'], [/citi/i, 'Citi']]

/**
 * A short "paid with" label: whose card when that is known ("Mookie's card"), "Probably Mookie's
 * card" when it is a guess from the store, else the card's last four, else the card company
 * ("Amex"), else the account's own name ("Mystyle Checking").
 * cardOwners: { [last four digits]: person's name }; hints: see whoseCard.
 */
export function sourceOf(t, accounts = [], cardOwners = {}, hints = {}) {
  const a = accounts.find((x) => x.id === t.account_id)
  if (!a) return ''
  const { card, how } = whoseCard(t, hints)
  if (card) {
    const who = cardOwners[card] ? `${cardOwners[card]}'s card` : `card ending ${card}`
    return how === 'guess' ? `Probably ${who}` : `${who[0].toUpperCase()}${who.slice(1)}`
  }
  if (a.type === 'credit') {
    const brand = CARD_BRANDS.find(([re]) => re.test(a.institution || ''))
    return brand ? brand[1] : a.name
  }
  return a.name
}

/** The physical cards seen on purchases (used at least three times), most used first. */
export function cardsSeen(txns, accounts = []) {
  const seen = new Map()
  for (const t of live(txns)) {
    const card = cardOf(t)
    if (!card) continue
    const row = seen.get(card) || { card, count: 0, account_id: t.account_id, account: accounts.find((x) => x.id === t.account_id)?.name || '' }
    row.count += 1
    seen.set(card, row)
  }
  return [...seen.values()].filter((c) => c.count >= 3).sort((a, b) => b.count - a.count)
}

/** The bank's own label for a purchase, in plain words: "Food and drink · restaurant". */
export function bankLabel(t) {
  const words = (x) => x.toLowerCase().replace(/_/g, ' ')
  const p = t.pfc_primary || ''
  if (!p) return ''
  const d = (t.pfc_detailed || '').startsWith(`${p}_`) ? t.pfc_detailed.slice(p.length + 1) : ''
  const first = words(p)
  return `${first[0].toUpperCase()}${first.slice(1)}${d ? ` · ${words(d)}` : ''}`
}

// ── buckets, and who spent it ────────────────────────────────────────────────

/**
 * A bucket is a name a person makes ("Christmas", "Utah trip") and puts purchases in. It is only a
 * tag: a purchase keeps its category and still counts in the month exactly as before. A refund in a
 * bucket comes off its total; income and moves between own accounts never count.
 */
export function bucketTotals(buckets, txns, rules = {}) {
  return buckets.map((bucket) => {
    const items = live(txns)
      .filter((t) => t.bucket_id === bucket.id && !['income', 'transfer'].includes(kindOf(t, rules)))
      .sort((a, b) => (a.date < b.date ? 1 : -1))
    const total = sum(items.map((t) => t.amount))
    const budget = bucket.budget == null ? null : Number(bucket.budget)
    return { bucket, items, total, count: items.length, budget, left: budget == null ? null : round2(budget - total), pct: budget ? Math.min(100, Math.max(0, (total / budget) * 100)) : null }
  })
}

const properName = (n) => (n ? n.charAt(0).toUpperCase() + n.slice(1) : n)

/**
 * Who spent it. Mostly this comes from the card: a person's own answer for this purchase, then the
 * card the bank named (or the store's hand setting), then the guess from the store, then whose
 * account it is. A shared account with no card named has no person.
 *   how: 'you' | 'card' | 'guess' | 'account' | null
 */
export function personOf(t, accounts = [], cardOwners = {}, hints = {}) {
  if (t.person) return { name: t.person, how: 'you' }
  const w = whoseCard(t, hints)
  if (w.card && cardOwners[w.card]) return { name: cardOwners[w.card], how: w.how === 'guess' ? 'guess' : 'card' }
  const owner = accounts.find((a) => a.id === t.account_id)?.owner
  if (owner && !sameName(owner, SHARED)) return { name: properName(owner), how: 'account' }
  return { name: null, how: null }
}

/** Everyone a purchase could belong to: the people cards and accounts are named for. */
export function peopleOf(accounts = [], cardOwners = {}, members = []) {
  const names = [...members.map((m) => m.name), ...Object.values(cardOwners), ...accounts.map((a) => a.owner).filter((o) => o && !sameName(o, SHARED)).map(properName)]
  const seen = new Map()
  for (const n of names.filter(Boolean)) if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n)
  return [...seen.values()]
}

