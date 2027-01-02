// The four tabs. Each gets `view` (everything worked out from the data) and `actions`.
// Look: "the briefing". Each tab opens with a plain sentence that gives the answer, then the detail.

import { useState } from 'react'
import { BUSINESS, CATEGORIES, INCOME, TITHING, NOT_SPENDING, NO_CARD, UNSORTED, monthDetail, monthlyAmount, suggestionsFor, categoryOf, monthKey, labelOf, chargesFor, sourceOf, whoseCard, storeCardKey, bankLabel, memoOf } from './logic/money'
import { Bar, Field, Sheet, Tag } from './ui'
import { cents, compact, dayDate, money, monthName, monthShort, monthYear, ordinal, shortDate } from './format'

const MINT = '#6ee7b7'
const SKY = '#7dd3fc'
const VIOLET = '#b5b3fd'
const AMBER = '#fbbf24'
const CORAL = '#fb8a7a'
const CAT_COLOR = {
  Home: '#7dd3fc', Groceries: '#fbbf24', 'Eating out': '#fdba74', 'Gas and car': '#f9a8d4', Shopping: '#c4b5fd', Insurance: '#93c5fd',
  Subscriptions: '#b5b3fd', Gifts: '#fda4af', [TITHING]: '#fde68a', 'Fun and travel': '#5eead4', Health: '#86efac', 'Everything else': '#cbd5e1',
  [UNSORTED]: '#fcd34d', [NOT_SPENDING]: '#9db5ad',
}
const catColor = (c) => CAT_COLOR[c] || '#cbd5e1'
const Dot = ({ color, hollow }) => (
  <span className="hh-dot" style={hollow ? { background: 'transparent', boxShadow: 'inset 0 0 0 2px #9db5ad', width: 10, height: 10 } : { background: color }} />
)
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// ── 1. Overview ──────────────────────────────────────────────────────────────

export function Overview({ view, go, openTarget }) {
  const { summary: s, income, bills, sortList, verdict: v, timeline, bar, tithe } = view
  const [open, setOpen] = useState(null)
  const [titheOpen, setTitheOpen] = useState(false)
  const lastYear = tithe.years.find((y) => Number(y.year) === Number(tithe.year.year) - 1)
  const mi = s.month
  const month = monthName(mi.key)
  const toCome = bills.rows.filter((r) => !r.done)
  const paid = bills.rows.filter((r) => r.done)
  const todayIso = `${mi.key}-${String(mi.day).padStart(2, '0')}`
  const nowLeft = Math.max(14, Math.min(86, ((mi.day - 0.5) / mi.daysInMonth) * 100))
  const toggle = (which) => setOpen((o) => (o === which ? null : which))
  return (
    <>
      <p className="hh-say xl">
        {v.incomeExpected > 0 ? (
          <>You're on pace to finish {month} <span className={`hh-hl ${v.ahead ? '' : 'red'}`}>{money(Math.abs(v.leftOver))} {v.ahead ? 'ahead' : 'behind'}</span>.</>
        ) : (
          <>You've spent <span className="hh-hl">{money(s.spent)}</span> so far in {month}.</>
        )}
      </p>
      <p className="hh-p">
        {v.incomeExpected > 0 ? (
          <>That's <b>{money(v.incomeExpected)}</b> coming in, less the <b>{money(s.projection)}</b> you're on track to spend.</>
        ) : (
          <>At this pace you're heading for about <b>{money(s.projection)}</b>. No income has been found for this month yet.</>
        )}
      </p>

      <div className="hh-month">
        <div
          className="hh-tl" style={{ gridTemplateColumns: `repeat(${timeline.length}, minmax(0, 1fr))` }} role="img"
          aria-label={`Day ${mi.day} of ${mi.daysInMonth}. ${plural(toCome.length, 'bill')} still to come.`}
        >
          {timeline.map((d) => (
            <div
              key={d.day}
              className={['d', d.past && 'past', d.today && 'today', d.in && 'in', d.in === 'done' && 'indone', d.bill && 'bill', d.bill === 'done' && 'billdone'].filter(Boolean).join(' ')}
            >
              <i />
            </div>
          ))}
        </div>
        <div className="hh-tl-lab">
          {mi.day > 6 && <span style={{ left: 0 }}>1</span>}
          <span className="now" style={{ left: `${nowLeft}%` }}>Today, {dayDate(todayIso).split(',')[0]} {mi.day}</span>
          {mi.daysInMonth - mi.day > 5 && <span style={{ right: 0 }}>{mi.daysInMonth}</span>}
        </div>
        <div className="hh-legend2">
          <span><Dot color={MINT} />Money in</span>
          <span><Dot color={SKY} />Bill due</span>
          <span>Paler means already done</span>
        </div>
      </div>

      <p className="hh-p" style={{ marginTop: 18 }}>
        {s.target == null ? (
          <>You haven't said what you're hoping to spend yet. <button type="button" className="hh-textbtn" onClick={openTarget}>Set a target</button></>
        ) : (
          <>Your target is to spend <b>{money(s.target)}</b> or less. You're on pace to land <b>{money(Math.abs(s.diff))} {s.onTrack ? 'under' : 'over'}</b> it.</>
        )}
      </p>

      <div className="hh-sec">
        <div className="hh-sec-h"><span className="t">The numbers</span></div>
        <div className="hh-mbar-top">
          <div><span className="c">Spent so far</span><span className="big" style={{ color: MINT }}>{money(s.spent)}</span></div>
          <div><span className="c">Income expected</span><span className="big">{money(v.incomeExpected)}</span></div>
        </div>
        <div className="hh-mbar" aria-hidden="true">
          <i className={`fill proj ${bar.overTarget ? 'over' : ''}`} style={{ width: `${bar.projection}%` }} />
          <i className="fill spent" style={{ width: `${bar.spent}%`, minWidth: s.spent > 0 ? 7 : 0 }} />
          {bar.income != null && <i className="past" style={{ left: `${bar.income}%` }} />}
          {bar.income != null && <span className="itick" style={{ left: `${bar.income}%` }} />}
          {bar.target != null && <span className="tick" style={{ left: `clamp(1.5px, ${bar.target}%, calc(100% - 1.5px))` }} />}
        </div>
        <div className="hh-mbar-flags">
          {bar.target == null ? (
            <button type="button" className="hh-textbtn" onClick={openTarget}>Set a target</button>
          ) : (
            <button
              type="button"
              className="flag"
              onClick={openTarget}
              style={bar.target > 72 ? { right: 0, textAlign: 'right' } : bar.target < 28 ? { left: 0 } : { left: `${bar.target}%`, transform: 'translateX(-50%)', textAlign: 'center' }}
            >
              <span className="c">Target <span className="chg">Change</span></span>
              <span className="n">{money(s.target)}</span>
              {bar.targetPastIncome > 0 && <span className="s" style={{ color: CORAL }}> {money(bar.targetPastIncome)} past income</span>}
            </button>
          )}
        </div>
        <div className="hh-mbar-foot">
          <div>
            <span className="c">On pace to spend</span>
            <span className="n">{money(s.projection)}</span>
            {s.target != null && <span className="s" style={{ color: s.onTrack ? MINT : CORAL }}> {money(Math.abs(s.diff))} {s.onTrack ? 'under' : 'over'}</span>}
          </div>
          <div>
            <span className="c">{v.ahead ? 'Left over' : 'Short by'}</span>
            <span className="n" style={{ color: v.ahead ? MINT : CORAL }}>{money(Math.abs(v.leftOver))}</span>
          </div>
        </div>
        {bar.income != null && (
          <p className="hh-note" style={{ padding: '10px 0 0' }}>
            The dashed blue line is where your income ends. The striped part is {bar.spendPastIncome > 0 ? 'spending' : 'target'} you don't have income for.
          </p>
        )}
      </div>

      <div className="hh-sec" style={{ marginTop: 22 }}>
        <button type="button" className="hh-line prose" aria-expanded={open === 'income'} onClick={() => toggle('income')}>
          <span><b>Income.</b> {money(income.received)} is in{v.stillDue > 0 ? ` and ${money(v.stillDue)} is still expected` : ''}.</span>
          <span className="hh-chev">{open === 'income' ? '⌄' : '›'}</span>
        </button>
        {open === 'income' && income.rows.length === 0 && (
          <div className="hh-line small"><span className="m">No regular pay found yet. It shows up after a few paychecks, or add it on the Recurring tab.</span></div>
        )}
        {open === 'income' && income.rows.map((r, i) => (
          <div className="hh-line small" key={`${r.key}${i}`}>
            <span className="l"><Dot color={MINT} /><span className="n">{r.name}</span><span className="m">{r.done ? `In ${shortDate(r.date)}` : `Expected ${shortDate(r.date)}`}</span></span>
            <span className="a">{money(r.done ? r.actual : r.planned)}</span>
          </div>
        ))}
        <button type="button" className="hh-line prose" aria-expanded={open === 'bills'} onClick={() => toggle('bills')}>
          <span><b>Bills.</b> {bills.rows.length === 0 ? 'No repeating bills found yet.' : `${paid.length} of ${bills.rows.length} are paid${bills.toCome > 0 ? `, with ${money(bills.toCome)} still to come` : ''}.`}</span>
          <span className="hh-chev">{open === 'bills' ? '⌄' : '›'}</span>
        </button>
        {open === 'bills' && paid.map((r, i) => (
          <div className="hh-line small" key={`${r.key}${i}`}>
            <span className="l"><Dot color={SKY} /><span className="n">{r.name}</span><span className="m">Paid {shortDate(r.date)}</span></span>
            <span className="a">{money(r.actual)}</span>
          </div>
        ))}
      </div>

      <div className="hh-sec">
        <div className="hh-sec-h"><span className="t">Tithing</span><span className="n">A tenth of {tithe.year.year} income</span></div>
        <div className="hh-three">
          <div><span className="c">Owed</span><span className="n">{money(tithe.year.owed)}</span></div>
          <div><span className="c">Paid</span><span className="n" style={{ color: MINT }}>{money(tithe.year.paid)}</span></div>
          <div><span className="c">{tithe.year.left >= 0 ? 'Still to give' : 'Ahead by'}</span><span className="n" style={{ color: tithe.year.left > 0 ? AMBER : MINT }}>{money(Math.abs(tithe.year.left))}</span></div>
        </div>
        {lastYear && (lastYear.owed > 0 || lastYear.paid > 0) && (
          <div className="hh-line small"><span className="l"><span className="nm"><span className="n">{lastYear.year}</span><span className="m">{money(lastYear.owed)} owed · {money(lastYear.paid)} paid</span></span></span><span className="a" style={{ color: lastYear.left > 0 ? AMBER : MINT }}>{lastYear.left > 0 ? `${money(lastYear.left)} to give` : lastYear.left < 0 ? `${money(-lastYear.left)} ahead` : 'Even'}</span></div>
        )}
        <button type="button" className="hh-quiet" onClick={() => setTitheOpen(true)}>See it month by month ›</button>
      </div>

      <div className="hh-sec">
        <div className="hh-sec-h"><span className="t">Still to come</span><span className="n">{money(bills.toCome)}</span></div>
        {toCome.length === 0 && <div className="hh-line"><span className="m">Nothing else is due this month.</span></div>}
        {toCome.map((r, i) => (
          <div className="hh-line" key={`${r.key}${i}`}>
            <span className="l"><Dot color={SKY} /><span className="nm"><span className="n">{r.name}</span><span className="m">{dayDate(r.date)}</span></span></span>
            <span className="a">{money(r.planned)}</span>
          </div>
        ))}
        <button type="button" className="hh-quiet" onClick={() => go('recurring')}>See everything that repeats ›</button>
      </div>

      {sortList.length > 0 && (
        <div className="hh-sec" style={{ marginTop: 14 }}>
          <button type="button" className="hh-line" onClick={() => go('categorize')}>
            <span className="l"><Dot color={AMBER} /><span>{plural(sortList.length, 'purchase')} need{sortList.length === 1 ? 's' : ''} a category</span></span>
            <span style={{ color: MINT, fontWeight: 600 }}>Sort ›</span>
          </button>
        </div>
      )}
      {titheOpen && <TithingSheet tithe={tithe} onClose={() => setTitheOpen(false)} />}
    </>
  )
}

/** The tithing counter: a tenth of the income counted, what has been given, and what is left, by year and by month. */
function TithingSheet({ tithe, onClose }) {
  const left = (n) => (n > 0 ? `${money(n)} to give` : n < 0 ? `${money(-n)} ahead` : 'Even')
  const span = (y) => (y.from === y.to ? monthShort(y.from) : `${monthShort(y.from)} to ${monthShort(y.to)}`)
  return (
    <Sheet title="Tithing" onClose={onClose}>
      <p className="hh-p" style={{ margin: 0, padding: 0 }}>
        A tenth of everything counted as income, against what you've paid. Since {monthYear(tithe.months[tithe.months.length - 1].key)} that's <b>{money(tithe.all.owed)}</b> owed and <b>{money(tithe.all.paid)}</b> paid
        {tithe.all.left === 0 ? '.' : <>, so you're <b style={{ color: tithe.all.left > 0 ? AMBER : MINT }}>{tithe.all.left > 0 ? `${money(tithe.all.left)} short` : `${money(-tithe.all.left)} ahead`}</b>.</>}
      </p>

      <div>
        <div className="hh-sec-h"><span className="t">By year</span></div>
        {tithe.years.map((y) => (
          <div className="hh-line small" key={y.year}>
            <span className="l"><Dot color={catColor(TITHING)} /><span className="nm"><span className="n">{y.year}</span><span className="m">{span(y)} · {money(y.income)} income · {money(y.owed)} owed · {money(y.paid)} paid</span></span></span>
            <span className="a" style={{ color: y.left > 0 ? AMBER : MINT }}>{left(y.left)}</span>
          </div>
        ))}
      </div>

      <div>
        <div className="hh-sec-h"><span className="t">By month</span></div>
        {tithe.months.map((m) => (
          <div className="hh-line small" key={m.key}>
            <span className="l"><span className="nm"><span className="n">{monthYear(m.key)}</span><span className="m">{money(m.income)} income · {money(m.owed)} owed · {money(m.paid)} paid</span></span></span>
            <span className="a" style={{ color: m.left > 0 ? AMBER : MINT }}>{left(m.left)}</span>
          </div>
        ))}
      </div>

      <div>
        <div className="hh-sec-h"><span className="t">What you've paid</span><span className="n">{money(tithe.all.paid)}</span></div>
        {tithe.gifts.length === 0 && <div className="hh-line small"><span className="l">Nothing is filed under Tithing yet.</span></div>}
        {tithe.gifts.map((t) => (
          <div className="hh-line small" key={t.id}>
            <span className="l"><Dot color={catColor(TITHING)} /><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)}</span></span></span>
            <span className="a">{money(t.amount)}</span>
          </div>
        ))}
        <p className="hh-note" style={{ margin: 0, padding: '10px 0 0' }}>Donations to a church are filed here automatically. To add or remove one, open the purchase on the Categorize tab and change its category to or from Tithing. A deposit only counts once it's counted as income.</p>
      </div>
    </Sheet>
  )
}

// ── 2. Recurring ─────────────────────────────────────────────────────────────

const KINDS = [
  { kind: 'income', title: 'Income', color: MINT },
  { kind: 'bill', title: 'Bills', color: SKY },
  { kind: 'subscription', title: 'Subscriptions', color: VIOLET },
]
const cadenceText = (r) =>
  r.cadence === 'biweekly' ? 'Every other week' : r.cadence === 'semimonthly' ? (r.days || []).map(ordinal).join(' and ') : ordinal(r.day || 1)
const cadenceLong = (r) =>
  r.cadence === 'biweekly' ? 'every other week' : r.cadence === 'semimonthly' ? `on the ${(r.days || []).map(ordinal).join(' and ')}` : `around the ${ordinal(r.day || 1)}`

/** Look into one recurring item (its past charges), fix it, or remove it. Also the "add one by hand" form. */
function RecurringSheet({ item, txns, onSave, onBusiness, onClose }) {
  const adding = !item.key
  const typed = adding || item.source === 'typed'
  const [name, setName] = useState(item.name || '')
  const [kind, setKind] = useState(item.kind || 'bill')
  const [amount, setAmount] = useState(item.amount ?? '')
  const [day, setDay] = useState(item.day ?? 1)
  const [all, setAll] = useState(false)
  const base = adding ? { manual: true } : { key: item.key, manual: item.source === 'typed' }
  const ok = name.trim() && (!typed || Number(amount) > 0)
  const changed = adding || name.trim() !== (item.name || '') || kind !== item.kind || (typed && (Number(amount) !== Number(item.amount) || Number(day) !== Number(item.day)))
  const charges = typed ? [] : chargesFor(item, txns)
  const recent = charges.slice(0, 6).reverse()
  const top = Math.max(1, ...recent.map((t) => Math.abs(t.amount)))
  const word = item.kind === 'income' ? 'deposit' : 'charge'
  const save = () => {
    const row = { ...base, name: name.trim(), kind, status: 'active' }
    if (typed) Object.assign(row, { amount: Number(amount), day: Math.max(1, Math.min(31, Number(day) || 1)) })
    onSave(row)
    onClose()
  }
  return (
    <Sheet title={adding ? 'Add one by hand' : item.name} onClose={onClose}>
      {!adding && (
        <p style={{ color: 'var(--body)' }}>
          {item.varies ? 'About ' : ''}{money(item.amount)} {cadenceLong(item)}, which is {money(monthlyAmount(item) * 12)} a year.
        </p>
      )}
      {recent.length > 1 && (
        <div>
          <div className="hh-spark" role="img" aria-label={recent.map((t) => `${shortDate(t.date)} ${money(Math.abs(t.amount))}`).join(', ')}>
            {recent.map((t, i) => (
              <div key={t.id} className={i === recent.length - 1 ? 'last' : ''} style={{ height: `${Math.max(8, (Math.abs(t.amount) / top) * 100)}%` }}>
                <span>{money(Math.abs(t.amount))}</span>
              </div>
            ))}
          </div>
          <div className="hh-sparklab">{recent.map((t) => <span key={t.id}>{monthShort(monthKey(t.date))}</span>)}</div>
        </div>
      )}
      {charges.length > 0 && (
        <div>
          <button type="button" className="hh-act" aria-expanded={all} onClick={() => setAll((x) => !x)}>
            <span>{all ? `Hide the ${word}s` : `See all ${plural(charges.length, word)}`}</span><span className="hh-chev">{all ? '⌄' : '›'}</span>
          </button>
          {all && charges.map((t) => (
            <div className="hh-line small" key={t.id}>
              <span className="l"><span className="n">{shortDate(t.date)}</span><span className="m">{memoOf(t) || labelOf(t)}</span></span>
              <span className="a">{cents(Math.abs(t.amount))}</span>
            </div>
          ))}
        </div>
      )}
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="hh-pills" role="group" aria-label="What kind is it">
        {[['bill', 'Bill'], ['subscription', 'Subscription'], ['income', 'Money coming in']].map(([id, label]) => (
          <button type="button" key={id} className={`hh-pill ${kind === id ? 'on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
        ))}
      </div>
      {typed && (
        <div className="hh-two">
          <Field label="Amount each month"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Day of the month"><input inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        </div>
      )}
      <button type="button" className="hh-btn primary" disabled={!ok || !changed} onClick={save}>{adding ? 'Add it' : 'Save changes'}</button>
      {!adding && (
        <div>
          {item.kind !== 'income' && item.source === 'bank' && (
            <button type="button" className="hh-act violet" onClick={() => { onBusiness(item); onClose() }}>
              <span>This is a business expense</span><span className="hh-chev">›</span>
            </button>
          )}
          <button type="button" className="hh-act red" onClick={() => { onSave({ ...base, status: 'stopped' }); onClose() }}>
            <span>{item.kind === 'income' ? 'Remove: this has stopped' : "Remove: this isn't a regular payment"}</span><span className="hh-chev">›</span>
          </button>
        </div>
      )}
    </Sheet>
  )
}

export function Recurring({ view, actions }) {
  const [sheet, setSheet] = useState(null)
  const [more, setMore] = useState({})
  const { recurring, removed, txns } = view
  const groups = KINDS.map((k) => {
    const rows = recurring.filter((r) => r.kind === k.kind).sort((a, b) => monthlyAmount(b) - monthlyAmount(a))
    return { ...k, rows, total: rows.reduce((a, r) => a + monthlyAmount(r), 0) }
  })
  const inTotal = groups[0].total
  const outTotal = groups[1].total + groups[2].total
  const left = inTotal - outTotal
  return (
    <>
      <p className="hh-say lg">
        Every month <span className="hh-hl">{money(inTotal)}</span> comes in and <span className="hh-hl blue">{money(outTotal)}</span> is already spoken for, leaving{' '}
        <span className={`hh-hl ${left < 0 ? 'red' : ''}`}>{money(left)}</span>.
      </p>
      <p className="hh-hint">Tap any line to look into it or remove it.</p>
      {groups.map((g) => {
        const shown = more[g.kind] ? g.rows : g.rows.slice(0, 5)
        return (
          <div className="hh-sec" key={g.kind}>
            <div className="hh-sec-h"><span className="t">{g.title}</span><span className="n">{money(g.total)}</span></div>
            {shown.map((r) => (
              <button type="button" className="hh-line" key={r.key} onClick={() => setSheet(r)}>
                <span className="l">
                  <Dot color={g.color} />
                  <span className="nm">
                    <span className="n">{r.name}</span>
                    <span className="m">
                      {cadenceText(r)}{r.varies ? ' · varies' : ''}{r.source === 'typed' ? ' · added by hand' : ''}
                      {r.changedBy !== 0 && r.changedBy != null && (
                        <> · <span className="hh-up">{r.changedBy > 0 ? 'up' : 'down'} {money(Math.abs(r.changedBy))} since {monthName(monthKey(r.changedSince))}</span></>
                      )}
                      {r.isNew && <> · <span className="hh-up">new</span></>}
                    </span>
                  </span>
                </span>
                <span className="a">{r.varies && <small>about</small>}{money(monthlyAmount(r))}</span>
                <span className="hh-more" aria-hidden="true">…</span>
              </button>
            ))}
            {g.rows.length === 0 && <div className="hh-line"><span className="m">Nothing here yet.</span></div>}
            {g.rows.length > 5 && (
              <button type="button" className="hh-quiet" onClick={() => setMore((m) => ({ ...m, [g.kind]: !m[g.kind] }))}>
                {more[g.kind] ? 'Show fewer' : `${g.rows.length - 5} more ›`}
              </button>
            )}
          </div>
        )
      })}
      <div className="hh-btnwrap" style={{ marginTop: 14 }}><button type="button" className="hh-btn outline" onClick={() => setSheet({})}>Add one by hand</button></div>
      {removed.length > 0 && (
        <div className="hh-sec">
          <div className="hh-sec-h"><span className="t">Removed</span><span className="n">{removed.length}</span></div>
          {removed.map((r) => (
            <div className="hh-line done" key={r.key}>
              <span className="l"><span className="nm"><span className="n">{r.name}</span><span className="m">{money(monthlyAmount(r))} · {cadenceText(r)}</span></span></span>
              <button type="button" className="hh-textbtn" onClick={() => actions.saveRecurring({ key: r.key, manual: false, status: 'active' })}>Put back</button>
            </div>
          ))}
        </div>
      )}
      {sheet && (
        <RecurringSheet
          item={sheet} txns={txns} onSave={actions.saveRecurring}
          onBusiness={(r) => actions.setMerchantRule(r.mkey || r.key, BUSINESS)} onClose={() => setSheet(null)}
        />
      )}
    </>
  )
}

// ── 3. Categorize ────────────────────────────────────────────────────────────

/** Everything known about one purchase, and the place to say what it was. */
function CategorySheet({ txn, current, accounts, cardOwners, cardHints, cards, onPick, onStoreCard, onClose }) {
  const [remember, setRemember] = useState(true)
  const account = accounts.find((a) => a.id === txn.account_id)
  const source = sourceOf(txn, accounts, cardOwners, cardHints)
  // Two people on one account: where the bank leaves the card off, say how we know and let a person set it.
  const mine = cards.filter((c) => c.account_id === txn.account_id)
  const whose = whoseCard(txn, cardHints)
  const askCard = mine.length > 1 && whose.how !== 'bank'
  const cardName = (c) => (cardOwners[c] ? `${cardOwners[c]}'s` : `Ending ${c}`)
  const store = labelOf(txn)
  const why = whose.how === 'guess' ? `A guess: the ${whose.seen} purchases at ${store} where the bank names the card were all on this one. Pick one to set it yourself.`
    : whose.how === 'you' && whose.card ? `You set this for every purchase at ${store}. Tap it again to undo.`
      : whose.how === 'you' ? `You said not to guess for ${store}. Tap it again to undo.`
        : `The bank didn't say which card. Pick one to use for every purchase at ${store}.`
  const whole = [account?.institution, account?.name].filter(Boolean).join(' · ')
  const words = txn.raw || txn.name
  const guess = bankLabel(txn)
  return (
    <Sheet title={`${labelOf(txn)}, ${cents(txn.amount)}`} onClose={onClose}>
      <dl className="hh-detail">
        <div><dt>When</dt><dd>{dayDate(txn.date)}{txn.pending ? ' · still pending at the bank' : ''}</dd></div>
        <div>
          <dt>Paid with</dt>
          <dd>{source}{whole && whole !== source ? <span className="sub">{whole}</span> : null}{askCard ? <span className="sub">{why}</span> : null}</dd>
          {askCard && (
            <div className="hh-pills hh-whose" role="group" aria-label={`Whose card at ${labelOf(txn)}`}>
              {mine.map((c) => (
                <button
                  type="button" key={c.card} className={`hh-pill ${whose.how === 'you' && whose.card === c.card ? 'on' : ''}`}
                  aria-pressed={whose.how === 'you' && whose.card === c.card} onClick={() => onStoreCard(txn, c.card)}
                >
                  {cardName(c.card)}
                </button>
              ))}
              <button
                type="button" className={`hh-pill ${whose.how === 'you' && !whose.card ? 'on' : ''}`}
                aria-pressed={whose.how === 'you' && !whose.card} onClick={() => onStoreCard(txn, NO_CARD)}
              >
                Not sure
              </button>
            </div>
          )}
        </div>
        {memoOf(txn) && <div><dt>Memo</dt><dd>{memoOf(txn)}</dd></div>}
        {words && <div><dt>What the bank wrote</dt><dd className="mono">{words}</dd></div>}
        {guess && <div><dt>The bank's guess</dt><dd>{guess}</dd></div>}
        <div><dt>Counted as</dt><dd>{current || 'Not sorted yet'}</dd></div>
      </dl>
      <span className="hh-label">What was it?</span>
      <div className="hh-pills">
        {[...CATEGORIES, BUSINESS, NOT_SPENDING].map((c) => (
          <button
            type="button" key={c} className={`hh-pill ${current === c ? 'on' : c === BUSINESS ? 'biz' : ''}`} aria-pressed={current === c}
            onClick={() => { onPick(txn, c, remember && c !== NOT_SPENDING); onClose() }}
          >
            {c}
          </button>
        ))}
      </div>
      <label className="hh-check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Always use this for {labelOf(txn)}
      </label>
      <p style={{ fontSize: 13, color: 'var(--muted)' }}>
        "Business expenses" are bought for work and paid back; "Not spending" is moving money between your own accounts. Both are left out of your spending.
      </p>
    </Sheet>
  )
}

export function Categorize({ view, actions }) {
  const { sortList, cats, monthTxns, rules, summary, business, accounts, cardOwners, cardHints, cards } = view
  const from = (t) => [sourceOf(t, accounts, cardOwners, cardHints), memoOf(t)].filter(Boolean).join(' · ')
  // Tapping the answer already chosen takes it back, so the store returns to the app's own guess.
  const setStoreCard = (t, card) => {
    const next = { ...cardHints.stores }
    const k = storeCardKey(t)
    if (next[k] === card) delete next[k]
    else next[k] = card
    actions.setStoreCards(next)
  }
  const [openCat, setOpenCat] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [skip, setSkip] = useState(0)
  const [showCats, setShowCats] = useState(false)
  const [showBiz, setShowBiz] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const n = sortList.length
  const at = n ? skip % n : 0
  const cur = sortList[at]
  const next = [1, 2, 3].filter((i) => i < n).map((i) => sortList[(at + i) % n])
  const top = cats[0]?.total || 1
  const shownCats = showCats ? cats : cats.slice(0, 4)
  // One tap sorts it. A store is remembered for household categories, never for business from here:
  // one work purchase at a shop doesn't make every purchase there a work one.
  const pick = (c) => actions.setCategory(cur, c, c !== NOT_SPENDING && c !== BUSINESS)
  return (
    <>
      {n === 0 ? (
        <>
          <p className="hh-say lg">Everything is <span className="hh-hl">sorted</span>.</p>
          <p className="hh-p">New purchases the bank can't label will show up here.</p>
        </>
      ) : (
        <>
          <div className="hh-steps" aria-hidden="true">
            {Array.from({ length: Math.min(n, 4) }, (_, i) => <i key={i} className={i === 0 ? 'on' : ''} />)}
            <span>{at + 1} of {n}</span>
          </div>
          <p className="hh-say lg">
            {labelOf(cur)}, <span className="hh-hl">{money(cur.amount)}</span> on {shortDate(cur.date)}.
            <span className="ask">What was it?</span>
          </p>
          <p className="hh-p">
            Paid with <b>{from(cur)}</b>. <button type="button" className="hh-textbtn" onClick={() => setSheet(cur)}>See the details</button>
          </p>
          <div className="hh-answers">
            {suggestionsFor(cur).map((c) => (
              <button type="button" className="hh-ans" key={c} onClick={() => pick(c)}>
                <Dot color={catColor(c)} />
                <span className="tx"><span className="t">{c}</span>{c === NOT_SPENDING && <span className="s">Moving your own money</span>}</span>
                <span className="hh-chev">›</span>
              </button>
            ))}
            <button type="button" className="hh-ans biz" onClick={() => pick(BUSINESS)}>
              <Dot color={VIOLET} />
              <span className="tx"><span className="t">Business expense</span><span className="s">Not your spending · to be paid back</span></span>
              <span className="hh-chev">›</span>
            </button>
            <button type="button" className="hh-ans" onClick={() => setSheet(cur)}>
              <Dot hollow />
              <span className="tx"><span className="t">Other</span><span className="s">Pick from all categories</span></span>
              <span className="hh-chev">›</span>
            </button>
            {n > 1 && <button type="button" className="hh-skip" onClick={() => setSkip(at + 1)}>Skip for now</button>}
          </div>
          {next.length > 0 && (
            <div className="hh-sec" style={{ marginTop: 20 }}>
              <div className="hh-cap">Up next</div>
              {next.map((t) => (
                <button type="button" className="hh-line small" key={t.id} onClick={() => setSkip(sortList.indexOf(t))}>
                  <span className="l"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)}</span></span>
                  <span className="a">{money(t.amount)}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <div className="hh-sec">
        <div className="hh-sec-h"><span className="t">{monthName(summary.month.key)} so far</span><span className="n">{money(summary.spent)}</span></div>
        {shownCats.map((c) => (
          <div key={c.category}>
            <button
              type="button" className="hh-cat" aria-expanded={openCat === c.category}
              style={{ '--w': `${Math.max(2, (c.total / top) * 100)}%`, '--c': catColor(c.category) }}
              onClick={() => setOpenCat((o) => (o === c.category ? null : c.category))}
            >
              <span className="l"><Dot color={catColor(c.category)} />{c.category}</span>
              <span className="a">{money(c.total)}<span className="hh-chev" style={{ marginLeft: 8 }}>{openCat === c.category ? '⌄' : '›'}</span></span>
            </button>
            {openCat === c.category && monthTxns.filter((t) => (categoryOf(t, rules) || UNSORTED) === c.category).map((t) => (
              <button type="button" className="hh-line small" key={t.id} onClick={() => setSheet(t)}>
                <span className="l"><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)}</span></span></span>
                <span className="a">{money(t.amount)}</span>
              </button>
            ))}
          </div>
        ))}
        {cats.length === 0 && <div className="hh-line"><span className="m">Nothing spent yet this month.</span></div>}
        {cats.length > 4 && (
          <button type="button" className="hh-quiet" style={{ borderTop: 0 }} onClick={() => setShowCats((x) => !x)}>{showCats ? 'Show fewer' : `${cats.length - 4} more ›`}</button>
        )}
      </div>

      <div className="hh-sec">
        <div className="hh-sec-h"><span className="t">Not your spending</span></div>
        <button type="button" className="hh-line" aria-expanded={showBiz} onClick={() => setShowBiz((x) => !x)}>
          <span className="l">
            <Dot color={VIOLET} />
            <span className="nm">
              <span className="n">Business expenses</span>
              <span className="m">{business.count === 0 ? 'None marked this month' : `${plural(business.count, 'purchase')} this month · to be paid back`}</span>
            </span>
          </span>
          <span className="a" style={{ color: '#c7c5ff' }}>{money(business.total)}</span>
          <span className="hh-chev">{showBiz ? '⌄' : '›'}</span>
        </button>
        {showBiz && business.items.map((t) => (
          <button type="button" className="hh-line small" key={t.id} onClick={() => setSheet(t)}>
            <span className="l"><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)}</span></span></span>
            <span className="a">{money(t.amount)}</span>
          </button>
        ))}
      </div>

      <div className="hh-btnwrap" style={{ marginTop: 20 }}>
        <button type="button" className="hh-btn quiet" onClick={() => setShowAll((x) => !x)}>{showAll ? 'Hide the list' : `See all ${plural(monthTxns.length, 'purchase')}`}</button>
      </div>
      {showAll && (
        <div className="hh-sec" style={{ marginTop: 12 }}>
          {monthTxns.map((t) => (
            <button type="button" className="hh-line" key={t.id} onClick={() => setSheet(t)}>
              <span className="l"><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)} · {categoryOf(t, rules) || 'needs a category'}</span></span></span>
              <span className="a">{money(t.amount)}</span>
            </button>
          ))}
        </div>
      )}
      {sheet && (
        <CategorySheet
          txn={sheet} current={categoryOf(sheet, rules)} accounts={accounts} cardOwners={cardOwners} cardHints={cardHints} cards={cards}
          onPick={actions.setCategory} onStoreCard={setStoreCard} onClose={() => setSheet(null)}
        />
      )}
    </>
  )
}

// ── 4. Long view and goals ───────────────────────────────────────────────────

function GoalSheet({ goal, accounts, onSave, onDelete, onClose }) {
  const adding = !goal.id
  const [f, setF] = useState({ name: '', kind: 'save', target: '', current: '', monthly: '', target_date: '', account_id: '', ...goal })
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const ok = f.name.trim() && Number(f.target) > 0
  return (
    <Sheet title={adding ? 'Add a goal' : goal.name} onClose={onClose}>
      <Field label="What is it for?"><input value={f.name} onChange={set('name')} placeholder="Emergency fund" /></Field>
      <div className="hh-pills" role="group" aria-label="Kind of goal">
        {[['save', 'Saving up'], ['payoff', 'Paying something off']].map(([id, label]) => (
          <button type="button" key={id} className={`hh-pill ${f.kind === id ? 'on' : ''}`} aria-pressed={f.kind === id} onClick={() => setF((x) => ({ ...x, kind: id }))}>{label}</button>
        ))}
      </div>
      <div className="hh-two">
        <Field label={f.kind === 'payoff' ? 'Total owed at the start' : 'Target'}><input inputMode="decimal" value={f.target} onChange={set('target')} /></Field>
        <Field label="Adding each month"><input inputMode="decimal" value={f.monthly ?? ''} onChange={set('monthly')} /></Field>
      </div>
      <Field label="Follow an account's balance (optional)">
        <select value={f.account_id || ''} onChange={set('account_id')}>
          <option value="">No, I'll update it by hand</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.mask ? ` ending ${a.mask}` : ''}</option>)}
        </select>
      </Field>
      {!f.account_id && (
        <Field label={f.kind === 'payoff' ? 'Paid off so far' : 'Saved so far'}><input inputMode="decimal" value={f.current ?? ''} onChange={set('current')} /></Field>
      )}
      <Field label="By when (optional)"><input type="date" value={f.target_date || ''} onChange={set('target_date')} /></Field>
      <button
        type="button" className="hh-btn primary" disabled={!ok}
        onClick={() => {
          onSave({
            ...(goal.id ? { id: goal.id } : {}), name: f.name.trim(), kind: f.kind, target: Number(f.target),
            current: f.account_id ? null : Number(f.current) || 0, monthly: f.monthly === '' || f.monthly == null ? null : Number(f.monthly),
            target_date: f.target_date || null, account_id: f.account_id || null,
          })
          onClose()
        }}
      >
        Save
      </button>
      {!adding && <button type="button" className="hh-btn danger" onClick={() => { onDelete(goal.id); onClose() }}>Remove this goal</button>}
    </Sheet>
  )
}

/** What is behind one month's two bars, and the place to count a one-off deposit as income. */
function MonthSheet({ monthKeyOf, view, actions, onClose }) {
  const { txns, rules, accounts, cardOwners, cardHints } = view
  const d = monthDetail(txns, monthKeyOf, rules)
  const [allCats, setAllCats] = useState(false)
  const kept = d.in - d.out
  const from = (t) => sourceOf(t, accounts, cardOwners, cardHints)
  const cats = allCats ? d.cats : d.cats.slice(0, 6)
  return (
    <Sheet title={monthYear(monthKeyOf)} onClose={onClose}>
      <p className="hh-p" style={{ margin: 0, padding: 0 }}>
        <b>{money(d.in)}</b> came in and <b>{money(d.out)}</b> went out, so you {kept >= 0 ? 'kept' : 'were short'} <b style={{ color: kept >= 0 ? MINT : 'var(--coral)' }}>{money(Math.abs(kept))}</b>.
      </p>

      <div>
        <div className="hh-sec-h"><span className="t">Money in</span><span className="n">{money(d.in)}</span></div>
        {d.income.length === 0 && <div className="hh-line small"><span className="l">Nothing counted as income this month.</span></div>}
        {d.income.map((t) => (
          <div className="hh-line small" key={t.id}>
            <span className="l"><Dot color={MINT} /><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)}{memoOf(t) ? ` · ${memoOf(t)}` : ''}</span></span></span>
            <span className="a">
              {money(-t.amount)}
              {t.category === INCOME && <button type="button" className="hh-textbtn" style={{ display: 'block', fontSize: 12, marginLeft: 'auto' }} onClick={() => actions.setCategory(t, null, false)}>Don't count</button>}
            </span>
          </div>
        ))}
      </div>

      {d.uncounted.length > 0 && (
        <div>
          <div className="hh-sec-h"><span className="t" style={{ color: 'var(--amber)' }}>Deposits not counted</span><span className="n">{money(d.uncountedTotal)}</span></div>
          <p className="hh-note" style={{ margin: '0 0 4px', padding: 0 }}>These arrived in your bank but aren't in "Money in", because the app can't tell what they were. If one was income, count it.</p>
          {d.uncounted.map((t) => (
            <div className="hh-line small" key={t.id}>
              <span className="l"><Dot color={AMBER} /><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)}</span></span></span>
              <span className="a">
                {money(-t.amount)}
                <button type="button" className="hh-textbtn" style={{ display: 'block', fontSize: 12, marginLeft: 'auto' }} onClick={() => actions.setCategory(t, INCOME, false)}>Count as income</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="hh-sec-h"><span className="t">Where it went</span><span className="n">{money(d.out)}</span></div>
        {cats.map((c) => (
          <div className="hh-line small" key={c.category}><span className="l"><Dot color={c.category === UNSORTED ? AMBER : SKY} />{c.category}</span><span className="a">{money(c.total)}</span></div>
        ))}
        {d.cats.length > 6 && !allCats && <button type="button" className="hh-skip" onClick={() => setAllCats(true)}>{d.cats.length - 6} more categories</button>}
        {d.refunds > 0 && <p className="hh-note" style={{ margin: '6px 0 0', padding: 0 }}>{money(d.refunds)} of refunds has already been taken off.</p>}
      </div>

      <div>
        <div className="hh-sec-h"><span className="t">Biggest purchases</span><span className="n">of {d.purchases}</span></div>
        {d.biggest.map((t) => (
          <div className="hh-line small" key={t.id}>
            <span className="l"><span className="nm"><span className="n">{labelOf(t)}</span><span className="m">{shortDate(t.date)} · {from(t)} · {categoryOf(t, rules) || 'needs a category'}</span></span></span>
            <span className="a">{money(t.amount)}</span>
          </div>
        ))}
      </div>
      <p className="hh-note" style={{ margin: 0, padding: 0 }}>Card payments and moves between your own accounts are left out of both totals.</p>
    </Sheet>
  )
}

export function LongView({ view, actions }) {
  const { trend: t, goals, accounts } = view
  const [sheet, setSheet] = useState(null)
  const [month, setMonth] = useState(null)
  const max = Math.max(1, ...t.months.flatMap((m) => [m.in, m.out]))
  const h = (v) => `${Math.round((v / max) * 120)}px`
  const partial = t.months.find((m) => m.partial)
  return (
    <>
      <div className="hh-card pad" style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="hh-between">
          <span style={{ fontSize: 15, fontWeight: 700 }}>In and out by month</span>
          <span className="hh-legend"><span><i style={{ background: 'rgba(110, 231, 183, 0.38)' }} />In</span><span><i style={{ background: 'var(--sky)' }} />Out</span></span>
        </div>
        <div className="hh-chart">
          {t.months.map((m) => (
            <button type="button" className="m" key={m.key} onClick={() => setMonth(m.key)} aria-label={`${monthName(m.key)}: in ${money(m.in)}, out ${money(m.out)}. See the details`}>
              <div className="bars"><i className="in" style={{ height: h(m.in) }} /><i className="out" style={{ height: h(m.out) }} /></div>
              <span className="mlabel">{monthShort(m.key)}</span>
              <span className="fig fin">{compact(m.in)}</span>
              <span className="fig fout">{compact(m.out)}</span>
            </button>
          ))}
        </div>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Tap a month to see what's in it.{partial ? ` ${monthName(partial.key)} is only part way through.` : ''}</span>
        <div className="hh-col">
          <div className="hh-stat"><span>Usually spend</span><b>{t.avgOut == null ? 'Not enough history yet' : `${money(t.avgOut)} a month`}</b></div>
          <div className="hh-stat"><span>Usually keep</span><b>{t.avgKeep == null ? '—' : `${money(t.avgKeep)} a month`}</b></div>
          <div className="hh-stat"><span>Biggest month</span><b>{t.biggest ? `${monthName(t.biggest.key)} · ${money(t.biggest.out)}` : '—'}</b></div>
        </div>
      </div>

      <h2 className="hh-h2">Goals</h2>
      {goals.length === 0 ? (
        <div className="hh-info" style={{ marginTop: 0 }}>No goals yet. Add one and it tracks how close you are and whether you're on pace.</div>
      ) : (
        <div className="hh-card">
          {goals.map(({ goal: g, status: s }) => (
            <button type="button" className="hh-goal" key={g.id} onClick={() => setSheet(g)}>
              <div className="hh-between">
                <span className="gname">{g.name}</span>
                {s.onTrack == null ? <Tag>No pace set</Tag> : s.onTrack ? <Tag tone="green">{s.remaining <= 0 ? 'Done' : 'On track'}</Tag> : <Tag tone="amber">Behind</Tag>}
              </div>
              <span className="gline">
                {money(s.current)} {g.kind === 'payoff' ? 'paid of' : 'of'} {money(g.target)}{g.target_date ? ` by ${shortDate(g.target_date)}` : ''}
              </span>
              <Bar pct={s.pct} />
              <span className="gfoot">
                {s.remaining <= 0 ? 'Reached.' : [
                  s.followsAccount ? 'Follows the account balance.' : null,
                  s.need != null ? `Needs ${money(s.need)} a month from here.` : `${money(s.remaining)} to go.`,
                  s.monthly ? `Adding ${money(s.monthly)} a month${s.doneBy && (s.onTrack || !g.target_date) ? `, done around ${monthYear(s.doneBy)}` : ''}.` : null,
                ].filter(Boolean).join(' ')}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="hh-btnwrap"><button type="button" className="hh-btn outline" onClick={() => setSheet({})}>Add a goal</button></div>
      <p className="hh-note">A goal can follow an account's balance by itself, or you update it by hand.</p>
      {sheet && <GoalSheet goal={sheet} accounts={accounts} onSave={actions.saveGoal} onDelete={actions.deleteGoal} onClose={() => setSheet(null)} />}
      {month && <MonthSheet monthKeyOf={month} view={view} actions={actions} onClose={() => setMonth(null)} />}
    </>
  )
}
