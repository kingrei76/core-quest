// The four tabs. Each gets `view` (everything worked out from the data) and `actions`.

import { useState } from 'react'
import { CATEGORIES, NOT_SPENDING, UNSORTED, monthlyAmount, suggestionsFor, categoryOf, monthKey } from './logic/money'
import { Bar, Field, Sheet, Tag } from './ui'
import { cents, dayDate, money, monthName, monthShort, monthYear, ordinal, shortDate } from './format'

// ── 1. Overview ──────────────────────────────────────────────────────────────

export function Overview({ view, go, openTarget }) {
  const { summary: s, income, bills, sortList, today } = view
  const tomorrow = (d) => {
    const n = Math.round((new Date(`${d}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000)
    return n === 0 ? 'Expected today' : n === 1 ? 'Expected tomorrow' : n < 0 ? 'Not seen yet' : 'Expected'
  }
  return (
    <>
      <div className="hh-hero">
        <div className="hh-between">
          {s.target == null ? <Tag>No target yet</Tag> : s.onTrack ? <Tag tone="green">On track</Tag> : <Tag tone="red">Over</Tag>}
          <button type="button" className="hh-label" style={{ border: 0, background: 'none', padding: 0, minHeight: 28 }} onClick={openTarget}>
            {s.target == null ? 'Set a target ›' : `Target ${money(s.target)} ›`}
          </button>
        </div>
        <div className="hh-col">
          <span className="hh-label">Spent so far</span>
          <span className="hh-big">{money(s.spent)}</span>
        </div>
        {s.target != null && (
          <div className="hh-pace">
            <Bar pct={s.pctSpent} className={s.spent > s.target ? 'over' : ''} />
            <div className="tick" style={{ left: `${s.pctMonth}%` }} />
            <span className="ticklabel" style={{ left: `${s.pctMonth}%` }}>today</span>
          </div>
        )}
        <div className="hh-rule" />
        <div className="hh-col" style={{ gap: 2 }}>
          <span style={{ fontSize: 17, fontWeight: 700 }}>
            Heading for about {money(s.projection)} by {shortDate(`${s.month.key}-${String(s.month.daysInMonth).padStart(2, '0')}`)}
          </span>
          {s.target != null && (
            <span style={{ fontSize: 14, fontWeight: 600, color: s.onTrack ? 'var(--greenText)' : 'var(--red)' }}>
              {money(Math.abs(s.diff))} {s.onTrack ? 'under' : 'over'} your target
            </span>
          )}
        </div>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          What you have spent, plus {money(s.billsToCome)} in bills still coming, plus everyday spending at today's pace ({money(s.pace)} a day).
        </span>
      </div>

      <h2 className="hh-h2">Expected income · {money(income.received)} of {money(income.expected)} in</h2>
      {income.rows.length === 0 ? (
        <p className="hh-note" style={{ paddingTop: 0 }}>No regular pay found yet. It shows up after a few paychecks, or add it on the Recurring tab.</p>
      ) : (
        <div className="hh-card">
          <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--soft)' }}>
            <Bar pct={income.expected ? (income.received / income.expected) * 100 : 0} />
          </div>
          {income.rows.map((r, i) => (
            <div className="hh-row" key={`${r.key}${i}`}>
              <span className="main">
                <span className="name">{r.name}</span>
                <span className="meta">{dayDate(r.date)}</span>
                {r.done ? <Tag tone="green">In</Tag> : <Tag tone="blue">{tomorrow(r.date)}</Tag>}
              </span>
              <span className="amt">{money(r.done ? r.actual : r.planned)}</span>
            </div>
          ))}
        </div>
      )}

      <h2 className="hh-h2">Bills this month · {money(bills.toCome)} still to come</h2>
      <div className="hh-card">
        {bills.rows.map((r, i) => (
          <div className={`hh-row ${r.done ? 'done' : ''}`} key={`${r.key}${i}`}>
            <span className="main">
              <span className="name">{r.name}</span>
              <span className="meta">{r.done ? `Paid ${shortDate(r.date)}` : dayDate(r.date)}</span>
            </span>
            <span className="amt">{r.done ? cents(r.actual).replace(/\.00$/, '') : cents(r.planned).replace(/\.00$/, '')}</span>
          </div>
        ))}
        {bills.rows.length === 0 && <div className="hh-row"><span className="meta">No repeating bills found yet.</span></div>}
        <button type="button" className="hh-link" onClick={() => go('recurring')}>See everything that repeats ›</button>
      </div>

      {sortList.length > 0 && (
        <button type="button" className="hh-nudge" onClick={() => go('categorize')}>
          <span style={{ flex: 1 }}>
            <b>{sortList.length} purchase{sortList.length === 1 ? '' : 's'} need{sortList.length === 1 ? 's' : ''} a category.</b> Takes about a minute.
          </span>
          <span className="go">Sort ›</span>
        </button>
      )}
    </>
  )
}

// ── 2. Recurring ─────────────────────────────────────────────────────────────

const cadenceText = (r) =>
  r.cadence === 'biweekly' ? 'Every other week' : r.cadence === 'semimonthly' ? (r.days || []).map(ordinal).join(' and ') : ordinal(r.day || 1)

function RecurringSheet({ item, onSave, onClose }) {
  const adding = !item.key
  const [name, setName] = useState(item.name || '')
  const [kind, setKind] = useState(item.kind || 'bill')
  const [amount, setAmount] = useState(item.amount ?? '')
  const [day, setDay] = useState(item.day ?? 1)
  const typed = adding || item.source === 'typed'
  const ok = name.trim() && Number(amount) > 0
  const base = adding ? { manual: true } : { key: item.key, manual: item.source === 'typed' }
  return (
    <Sheet title={adding ? 'Add one by hand' : item.name} onClose={onClose}>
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
      {!typed && <p style={{ fontSize: 13, color: 'var(--muted)' }}>The amount and day come from the bank, so they update themselves.</p>}
      <button
        type="button" className="hh-btn primary" disabled={!ok}
        onClick={() => {
          const row = { ...base, name: name.trim(), kind, status: 'active' }
          if (typed) Object.assign(row, { amount: Number(amount), day: Math.max(1, Math.min(31, Number(day) || 1)) })
          onSave(row); onClose()
        }}
      >
        Save
      </button>
      {!adding && (
        <button type="button" className="hh-btn danger" onClick={() => { onSave({ ...base, status: 'stopped' }); onClose() }}>
          {kind === 'income' ? 'This has stopped' : "This has stopped, or it isn't a repeating charge"}
        </button>
      )}
    </Sheet>
  )
}

export function Recurring({ view, actions }) {
  const [sheet, setSheet] = useState(null)
  const { recurring } = view
  const groups = [
    ['income', 'Coming in'],
    ['bill', 'Bills'],
    ['subscription', 'Subscriptions'],
  ].map(([kind, title]) => {
    const rows = recurring.filter((r) => r.kind === kind)
    return { kind, title, rows, total: rows.reduce((a, r) => a + monthlyAmount(r), 0) }
  })
  const inTotal = groups[0].total
  const outTotal = groups[1].total + groups[2].total
  return (
    <>
      <div className="hh-dark">
        <div className="line"><span>Coming in each month</span><span>{money(inTotal)}</span></div>
        <div className="line"><span>Going out on repeat</span><span>− {money(outTotal)}</span></div>
        <div className="rule" />
        <div className="total"><span>Left for everything else</span><b>{money(inTotal - outTotal)}</b></div>
        <span className="foot">The repeating bills add up to {money(outTotal * 12)} a year.</span>
      </div>
      {groups.map((g) => (
        <div key={g.kind}>
          <h2 className="hh-h2">{g.title} · {money(g.total)}</h2>
          <div className="hh-card">
            {g.rows.map((r) => (
              <button type="button" className="hh-row" key={r.key} onClick={() => setSheet(r)}>
                <span className="main">
                  <span className="name">{r.name}</span>
                  <span className="meta">
                    {cadenceText(r)} · {r.source === 'typed' ? 'you typed this in' : 'found from the bank'}{r.varies ? ' · amount varies' : ''}
                  </span>
                  {r.changedBy !== 0 && r.changedBy != null && (
                    <Tag tone="amber">{r.changedBy > 0 ? 'Up' : 'Down'} {cents(Math.abs(r.changedBy)).replace(/\.00$/, '')} since {monthName(monthKey(r.changedSince))}</Tag>
                  )}
                  {r.isNew && <Tag tone="amber">New</Tag>}
                </span>
                <span className="amt">{r.varies ? `about ${money(r.amount)}` : cents(monthlyAmount(r)).replace(/\.00$/, '')}</span>
              </button>
            ))}
            {g.rows.length === 0 && <div className="hh-row"><span className="meta">Nothing here yet.</span></div>}
          </div>
        </div>
      ))}
      <p className="hh-note">Found automatically from charges that repeat. Tap one to rename it, or to say it has stopped.</p>
      <div className="hh-btnwrap"><button type="button" className="hh-btn outline" onClick={() => setSheet({})}>Add one by hand</button></div>
      {sheet && <RecurringSheet item={sheet} onSave={actions.saveRecurring} onClose={() => setSheet(null)} />}
    </>
  )
}

// ── 3. Categorize ────────────────────────────────────────────────────────────

function CategorySheet({ txn, current, onPick, onClose }) {
  const [remember, setRemember] = useState(true)
  return (
    <Sheet title={`${txn.merchant || txn.name} · ${cents(txn.amount)}`} onClose={onClose}>
      <span className="hh-label">What was it?</span>
      <div className="hh-pills">
        {[...CATEGORIES, NOT_SPENDING].map((c) => (
          <button type="button" key={c} className={`hh-pill ${current === c ? 'on' : ''}`} aria-pressed={current === c} onClick={() => { onPick(txn, c, remember && c !== NOT_SPENDING); onClose() }}>
            {c}
          </button>
        ))}
      </div>
      <label className="hh-check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Always use this for {txn.merchant || txn.name}
      </label>
      <p style={{ fontSize: 13, color: 'var(--muted)' }}>"Not spending" is for moving money between your own accounts. It is left out of every total.</p>
    </Sheet>
  )
}

export function Categorize({ view, actions }) {
  const { sortList, cats, monthTxns, rules, summary, accounts } = view
  const [sheet, setSheet] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const top = cats[0]?.total || 1
  const acct = (id) => {
    const a = accounts.find((x) => x.id === id)
    return a ? `${a.name}${a.mask ? ` ending ${a.mask}` : ''}` : ''
  }
  return (
    <>
      <h2 className="hh-h2">To sort · {sortList.length}</h2>
      {sortList.length === 0 ? (
        <div className="hh-info" style={{ marginTop: 0 }}><b>All sorted.</b> New purchases the bank can't label will show up here.</div>
      ) : (
        <div className="hh-card">
          {sortList.map((t) => (
            <div className="hh-sortrow" key={t.id}>
              <div className="hh-between">
                <span className="hh-col" style={{ gap: 2 }}>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{t.merchant || t.name}</span>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{[shortDate(t.date), acct(t.account_id)].filter(Boolean).join(' · ')}</span>
                </span>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{cents(t.amount)}</span>
              </div>
              <div className="hh-pills">
                {suggestionsFor(t).map((c) => (
                  <button type="button" key={c} className="hh-pill" onClick={() => actions.setCategory(t, c, c !== NOT_SPENDING)}>{c}</button>
                ))}
                <button type="button" className="hh-pill" onClick={() => setSheet(t)}>More</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="hh-note">Pick once and it remembers that store next time. The first guesses come from the bank.</p>

      <h2 className="hh-h2">{monthName(summary.month.key)} by category · {money(summary.spent)}</h2>
      <div className="hh-card">
        {cats.map((c) => (
          <div className={`hh-catrow ${c.category === UNSORTED ? 'unsorted' : ''}`} key={c.category}>
            <span className="cname">{c.category}</span>
            <Bar pct={(c.total / top) * 100} className="thin" />
            <span className="camt">{money(c.total)}</span>
          </div>
        ))}
        {cats.length === 0 && <div className="hh-row"><span className="meta">Nothing spent yet this month.</span></div>}
      </div>

      <div className="hh-btnwrap">
        <button type="button" className="hh-btn quiet" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Hide the list' : `See all ${monthTxns.length} purchases`}
        </button>
      </div>
      {showAll && (
        <div className="hh-card" style={{ marginTop: 12 }}>
          {monthTxns.map((t) => (
            <button type="button" className="hh-row" key={t.id} onClick={() => setSheet(t)}>
              <span className="main">
                <span className="name">{t.merchant || t.name}</span>
                <span className="meta">{shortDate(t.date)} · {categoryOf(t, rules) || 'Needs a category'}</span>
              </span>
              <span className="amt">{cents(t.amount)}</span>
            </button>
          ))}
        </div>
      )}
      {sheet && <CategorySheet txn={sheet} current={categoryOf(sheet, rules)} onPick={actions.setCategory} onClose={() => setSheet(null)} />}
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

export function LongView({ view, actions }) {
  const { trend: t, goals, accounts } = view
  const [sheet, setSheet] = useState(null)
  const max = Math.max(1, ...t.months.flatMap((m) => [m.in, m.out]))
  const h = (v) => `${Math.round((v / max) * 120)}px`
  const partial = t.months.find((m) => m.partial)
  return (
    <>
      <div className="hh-card pad" style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="hh-between">
          <span style={{ fontSize: 15, fontWeight: 700 }}>In and out by month</span>
          <span className="hh-legend"><span><i className="in" style={{ background: 'var(--teal2)' }} />In</span><span><i style={{ background: 'var(--teal7)' }} />Out</span></span>
        </div>
        <div className="hh-chart" role="img" aria-label={t.months.map((m) => `${monthShort(m.key)}: in ${money(m.in)}, out ${money(m.out)}`).join('. ')}>
          {t.months.map((m) => (
            <div className="m" key={m.key}>
              <div className="bars"><i className="in" style={{ height: h(m.in) }} /><i className="out" style={{ height: h(m.out) }} /></div>
              <span className="mlabel">{monthShort(m.key)}</span>
            </div>
          ))}
        </div>
        {partial && <span style={{ fontSize: 12, color: 'var(--muted)' }}>{monthName(partial.key)} is only part way through.</span>}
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
    </>
  )
}
