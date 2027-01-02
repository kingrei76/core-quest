// Household board: a private money page for the people in one household.
// Standalone: it has its own frame, its own look, and none of the rest of the app's screens.
//
// ?sample=1 shows made-up data and needs no sign-in (the demo). Without it, a person signs in
// and must be on the household's member list; the database enforces that too.

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../config/supabase'
import {
  byCategory, billsStatus, detectRecurringBills, detectRecurringIncome, goalStatus, incomeStatus, kindOf,
  mergeRecurring, monthKey, monthSummary, toSort, trend,
  monthVerdict, categoryList, categoryLabel, bucketTotals, peopleOf, monthBar, tithing, monthTimeline, businessExpenses, cardsSeen, guessStoreCards,
} from './logic/money'
import { useHousehold } from './useHousehold'
import { Categorize, LongView, Overview, Recurring } from './tabs'
import { Field, Icon, Sheet, Tag } from './ui'
import { money, monthName, shortDate } from './format'
import { checkForUpdate } from '../updates'
import './household.css'

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'overview' },
  { id: 'recurring', label: 'Recurring', icon: 'recurring' },
  { id: 'categorize', label: 'Categorize', icon: 'categorize' },
  { id: 'goals', label: 'Goals', icon: 'goals' },
]

const isSample = () => {
  try { return new URLSearchParams(window.location.search).get('sample') === '1' } catch { return false }
}

/** ?tab=recurring opens straight on that tab (handy for a bookmark). */
const initialTab = () => {
  try {
    const t = new URLSearchParams(window.location.search).get('tab')
    return TABS.some((x) => x.id === t) ? t : 'overview'
  } catch { return 'overview' }
}

function buildView(data, today) {
  const { txns, rules, overrides, settings, accounts } = data
  const found = [...detectRecurringIncome(txns, today, rules), ...detectRecurringBills(txns, today, rules)]
  const recurring = mergeRecurring(found, overrides)
  const key = monthKey(today)
  const summary = monthSummary(txns, recurring, settings.monthly_target, today, rules)
  const income = incomeStatus(recurring, txns, today, rules)
  const bills = billsStatus(recurring, txns, today, rules)
  const verdict = monthVerdict(summary, income)
  const custom = settings.categories || {}
  // Things the bank still shows repeating that a person removed: listed so they can be put back.
  const gone = new Set(overrides.filter((o) => !o.manual && o.status === 'stopped').map((o) => o.key))
  return {
    today, rules, accounts, recurring, txns, summary, income, bills,
    cardOwners: settings.card_owners || {},
    cardHints: { stores: settings.store_cards || {}, guesses: guessStoreCards(txns) },
    cards: cardsSeen(txns, accounts),
    removed: found.filter((r) => gone.has(r.key)),
    verdict,
    bar: monthBar(summary, verdict),
    tithe: tithing(txns, today, rules),
    timeline: monthTimeline(summary.month, income.rows, bills.rows),
    business: businessExpenses(txns, key, rules),
    sortList: toSort(txns, rules, today),
    cats: byCategory(txns, key, rules),
    monthTxns: txns.filter((t) => monthKey(t.date) === key && t.amount > 0 && kindOf(t, rules) !== 'transfer').sort((a, b) => (a.date < b.date ? 1 : -1)),
    trend: trend(txns, today, rules),
    goals: data.goals.map((goal) => ({ goal, status: goalStatus(goal, accounts, today, txns) })),
    // Categories a person added or renamed: `lab` turns a stored category into the name to show.
    custom,
    catList: categoryList(custom),
    lab: (c) => categoryLabel(c, custom),
    buckets: bucketTotals(data.buckets || [], txns, rules),
    people: peopleOf(accounts, settings.card_owners || {}, data.members || []),
  }
}

function Head({ kicker, title, onSettings, onBack }) {
  return (
    <div className="hh-head">
      <div className="hh-head-row">
        {onBack ? (
          <button type="button" className="hh-back" onClick={onBack}>‹ Back</button>
        ) : (
          <span className="hh-brand">Team MLP</span>
        )}
        {onSettings && (
          <button type="button" className="hh-iconbtn" aria-label="Accounts and settings" onClick={onSettings}><Icon name="settings" /></button>
        )}
      </div>
      {kicker && <div className="hh-kicker">{kicker}</div>}
      {title && <h1>{title}</h1>}
    </div>
  )
}

function TargetSheet({ value, usual, onSave, onClose }) {
  const [v, setV] = useState(value ?? '')
  return (
    <Sheet title="What are you hoping to spend?" onClose={onClose}>
      <p style={{ fontSize: 14, color: 'var(--body)' }}>
        One number for the whole month, bills included.{usual ? ` Lately you spend about ${money(usual)} a month.` : ''}
      </p>
      <Field label="Target for a month"><input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="6200" /></Field>
      <button type="button" className="hh-btn primary" disabled={!(Number(v) > 0)} onClick={() => { onSave(Number(v)); onClose() }}>Save</button>
    </Sheet>
  )
}

/** Two people can each carry a card on one account. Naming them lets every purchase say whose it was. */
function Cards({ hh, view }) {
  const [edit, setEdit] = useState(null)
  const [name, setName] = useState('')
  const cards = cardsSeen(hh.data.txns, hh.data.accounts)
  const owners = view.cardOwners
  if (cards.length === 0) return null
  const people = [...new Set([...hh.data.members.map((m) => m.name), ...Object.values(owners)])]
  const save = (who) => {
    const next = { ...owners }
    if (who.trim()) next[edit.card] = who.trim()
    else delete next[edit.card]
    hh.actions.setCardOwners(next)
    setEdit(null)
  }
  return (
    <>
      <h2 className="hh-h2">Whose card is whose</h2>
      <div className="hh-card">
        {cards.map((c) => (
          <button type="button" className="hh-row" key={c.card} onClick={() => { setEdit(c); setName(owners[c.card] || '') }}>
            <span className="main">
              <span className="name">{owners[c.card] ? `${owners[c.card]}'s card` : `Card ending ${c.card}`}</span>
              <span className="meta">{owners[c.card] ? `Ending ${c.card} · ` : ''}{c.account} · {c.count} purchases</span>
            </span>
            <span className="amt" style={{ color: 'var(--mint)' }}>{owners[c.card] ? 'Change' : 'Name it'}</span>
          </button>
        ))}
      </div>
      <p className="hh-note">Each purchase then says whose card it was on. Where the bank leaves the card off, the app guesses from other purchases at the same store and says "Probably". Open a purchase to set a store's card yourself.</p>
      {edit && (
        <Sheet title={`Card ending ${edit.card}`} onClose={() => setEdit(null)}>
          <p style={{ fontSize: 14, color: 'var(--body)' }}>{edit.count} purchases on {edit.account}. The last four digits are printed on the card.</p>
          {people.length > 0 && (
            <div className="hh-pills">
              {people.map((p) => <button type="button" key={p} className={`hh-pill ${owners[edit.card] === p ? 'on' : ''}`} onClick={() => save(p)}>{p}'s</button>)}
            </div>
          )}
          <Field label="Or type whose it is"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mookie" /></Field>
          <button type="button" className="hh-btn primary" onClick={() => save(name)}>Save</button>
        </Sheet>
      )}
    </>
  )
}

function Settings({ hh, view, onTarget, onSignOut }) {
  const { data, actions, busy, sample } = hh
  const [err, setErr] = useState(null)
  const connect = (itemId) => actions.connectBank(itemId).catch((e) => setErr(e.message))
  const broken = data.accounts.filter((a) => a.needsReconnect)
  const banks = new Set(data.accounts.map((a) => a.institution)).size
  return (
    <>
      {err && <div className="hh-error">{err}</div>}
      {broken.map((a) => (
        <div className="hh-warn" key={a.id}>
          <b>{a.name}{a.mask ? ` ending ${a.mask}` : ''} stopped updating</b>
          <span>It needs a fresh sign-in at {a.institution}.{a.stoppedOn ? ` Its numbers stop at ${shortDate(a.stoppedOn)}, so this month's total may be low.` : ''}</span>
          <button type="button" className="hh-pill" style={{ alignSelf: 'flex-start', background: 'var(--amber)', color: '#05281f' }} disabled={busy} onClick={() => connect(a.item_id)}>Sign in again</button>
        </div>
      ))}

      <h2 className="hh-h2">Connected · {banks} bank{banks === 1 ? '' : 's'}</h2>
      <div className="hh-card">
        {data.accounts.map((a) => (
          <div className="hh-row" key={a.id}>
            <span className="main">
              <span className="name">{a.name}{a.mask ? ` ending ${a.mask}` : ''}</span>
              <span className="meta">{a.institution}</span>
            </span>
            <span className="amt">{money(a.balance)}{a.type === 'credit' ? ' owed' : ''}</span>
          </div>
        ))}
        {data.accounts.length === 0 && <div className="hh-row"><span className="meta">Nothing connected yet.</span></div>}
      </div>
      <div className="hh-btnwrap"><button type="button" className="hh-btn primary" disabled={busy} onClick={() => connect()}>Add a bank or card</button></div>
      {!sample && data.accounts.length > 0 && (
        <div className="hh-btnwrap"><button type="button" className="hh-btn quiet" disabled={busy} onClick={actions.refresh}>{busy ? 'Working…' : 'Refresh from the banks now'}</button></div>
      )}
      <p className="hh-note">Read-only: it can see balances and purchases and cannot move money. You sign in on the bank's own page; the password never passes through here.</p>

      <Cards hh={hh} view={view} />

      <h2 className="hh-h2">Monthly target</h2>
      <div className="hh-card">
        <button type="button" className="hh-row" onClick={onTarget}>
          <span className="main"><span className="name">{view.summary.target == null ? 'Not set' : `${money(view.summary.target)} a month`}</span><span className="meta">Tap to change</span></span>
          <span className="amt" style={{ color: 'var(--mint)' }}>Change</span>
        </button>
      </div>

      <h2 className="hh-h2">Who can open this</h2>
      <div className="hh-card">
        {data.members.map((m) => (
          <div className="hh-row" key={m.id}>
            <span className="main"><span className="name">{m.name}</span></span>
            {m.invited === false ? <Tag>Not invited yet</Tag> : <Tag tone="green">Has access</Tag>}
          </div>
        ))}
      </div>
      <div className="hh-info"><b>Private to the people listed.</b> Nobody else has a way in.</div>
      <AppVersion />
      {onSignOut && <div className="hh-btnwrap"><button type="button" className="hh-btn quiet" onClick={onSignOut}>Sign out</button></div>}
    </>
  )
}

function FirstRun({ hh }) {
  const [err, setErr] = useState(null)
  return (
    <>
      <div style={{ padding: '20px 24px 4px' }}>
        <h2 style={{ fontSize: 22, fontFamily: 'var(--serif)', fontWeight: 400 }}>Three steps, about five minutes</h2>
        <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 6 }}>You can stop after any step and pick up later.</p>
      </div>
      {err && <div className="hh-error">{err}</div>}
      <div className="hh-step active">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="num">1</span><span style={{ fontSize: 17, fontWeight: 700 }}>Connect a bank or card</span></div>
        <span style={{ fontSize: 14, color: 'var(--body)' }}>Start with the account most of your spending leaves from. It pulls in recent months so the board is useful right away.</span>
        <button type="button" className="hh-btn primary" disabled={hh.busy} onClick={() => hh.actions.connectBank().catch((e) => setErr(e.message))}>{hh.busy ? 'Working…' : 'Connect a bank'}</button>
      </div>
      <div className="hh-step"><span className="num">2</span><span><div className="t">Check your income</div><div className="s">Paychecks are found for you. Add anything irregular by hand.</div></span></div>
      <div className="hh-step"><span className="num">3</span><span><div className="t">Set a monthly target</div><div className="s">Suggested from what you have actually been spending.</div></span></div>
      <div className="hh-info" style={{ display: 'flex', gap: 12 }}>
        <Icon name="lock" />
        <span>Read-only: it can see balances and purchases and cannot move money. Only the people on this household's list can open it.</span>
      </div>
    </>
  )
}

// If Google (or the sign-in service) sends the person back with a problem, say so in plain words.
function returnError() {
  const fromUrl = (s) => new URLSearchParams(s).get('error_description')
  const found = fromUrl(window.location.search) || fromUrl(window.location.hash.replace(/^#/, ''))
  return found ? "Google sign-in didn't go through. Try again, or use your email and password." : null
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{ marginRight: 10 }}>
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  )
}

function SignIn() {
  const { signInWithPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState(returnError)
  const [busy, setBusy] = useState(false)
  const google = async () => {
    setBusy(true)
    // Come back to this same board: the Team MLP address is the board at "/", Core Quest keeps it at "/household".
    const redirectTo = window.location.origin + (window.__HOUSEHOLD__ ? '/' : '/household')
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) {
      setBusy(false)
      setErr("Google sign-in couldn't start. Try again, or use your email and password.")
    }
  }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await signInWithPassword(email.trim(), password)
    setBusy(false)
    setErr(error ? "That email and password didn't match." : null)
  }
  return (
    <div className="hh">
      <Head kicker="Private to this household" title="Sign in" />
      <form className="hh-login" onSubmit={submit}>
        {err && <div className="hh-error" style={{ margin: 0 }}>{err}</div>}
        <button type="button" className="hh-btn quiet hh-google" onClick={google} disabled={busy}><GoogleMark />Continue with Google</button>
        <div className="hh-or">or use email</div>
        <Field label="Email"><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <button type="submit" className="hh-btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}

/* global __BUILD_TIME__ */
function AppVersion() {
  const [note, setNote] = useState(null)
  const [busy, setBusy] = useState(false)
  const built = new Date(__BUILD_TIME__)
  const when = `${built.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${built.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  const check = async () => {
    setBusy(true)
    setNote(null)
    const found = await checkForUpdate()
    setBusy(false)
    setNote(found ? 'A new version is downloading. An Update now button will appear in a moment.' : 'You have the newest version.')
  }
  return (
    <>
      <h2 className="hh-h2">App version</h2>
      <div className="hh-card">
        <div className="hh-row"><span className="name">This version</span><span className="meta">{when}</span></div>
        {note && <div className="hh-row"><span className="meta">{note}</span></div>}
      </div>
      <div className="hh-btnwrap"><button type="button" className="hh-btn quiet" disabled={busy} onClick={check}>{busy ? 'Checking…' : 'Check for updates'}</button></div>
    </>
  )
}

function Board({ sample, onSignOut }) {
  const hh = useHousehold({ sample })
  const [tab, setTab] = useState(initialTab)
  const [settings, setSettings] = useState(false)
  const [targetOpen, setTargetOpen] = useState(false)
  const view = useMemo(() => buildView(hh.data, hh.today), [hh.data, hh.today])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, settings])

  if (hh.loading) return <div className="hh"><div className="hh-center">Loading…</div></div>

  const mi = view.summary.month
  const firstRun = !sample && hh.data.accounts.length === 0
  // Tabs that open with their own sentence only need the small line above it.
  const heads = {
    overview: [`${monthName(mi.key)} · day ${mi.day} of ${mi.daysInMonth}`, null],
    recurring: ['Recurring · the same every month', null],
    categorize: [`Categorize · ${view.sortList.length} to sort`, null],
    goals: ['Long view', 'The last six months, and what you are saving toward.'],
  }
  const [kicker, title] = settings ? ['Accounts', 'Banks, your target and who has access.'] : firstRun ? ['Welcome', 'Nothing is connected yet.'] : heads[tab]

  return (
    <div className="hh">
      {sample && <div className="hh-sample">Demo · made-up numbers, nothing is saved</div>}
      <div className="hh-page">
        <Head
          kicker={kicker} title={title}
          onSettings={settings || firstRun ? null : () => setSettings(true)}
          onBack={settings ? () => setSettings(false) : null}
        />
        {hh.error && (
          <div className="hh-error">
            {hh.error} <button type="button" className="hh-textbtn" onClick={() => { hh.actions.clearError(); void hh.actions.reload() }}>Try again</button>
          </div>
        )}
        {settings ? (
          <Settings hh={hh} view={view} onTarget={() => setTargetOpen(true)} onSignOut={onSignOut} />
        ) : firstRun ? (
          <FirstRun hh={hh} />
        ) : tab === 'overview' ? (
          <Overview view={view} go={setTab} openTarget={() => setTargetOpen(true)} />
        ) : tab === 'recurring' ? (
          <Recurring view={view} actions={hh.actions} />
        ) : tab === 'categorize' ? (
          <Categorize view={view} actions={hh.actions} />
        ) : (
          <LongView view={view} actions={hh.actions} />
        )}
      </div>
      {!settings && !firstRun && (
        <nav className="hh-nav" aria-label="Household">
          {TABS.map((t) => (
            <button type="button" key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
      {targetOpen && <TargetSheet value={view.summary.target} usual={view.trend.avgOut} onSave={hh.actions.setTarget} onClose={() => setTargetOpen(false)} />}
    </div>
  )
}

/** Signed in, but is this person in the household? The database decides; this only asks it. */
function MemberGate({ children, onSignOut }) {
  const { user } = useAuth()
  const [state, setState] = useState('checking')
  useEffect(() => {
    let live = true
    const check = async () => {
      const { data, error } = await supabase.from('hh_members').select('user_id').eq('user_id', user.id).maybeSingle()
      if (error) return 'error'
      if (data) return 'member'
      // Not a member yet: an invited person's first Google sign-in turns their invite into membership.
      const claim = await supabase.rpc('hh_claim_membership')
      return claim.error ? 'error' : claim.data === true ? 'member' : 'outsider'
    }
    check().then((next) => { if (live) setState(next) })
    return () => { live = false }
  }, [user.id])
  if (state === 'member') return children
  return (
    <div className="hh">
      <Head kicker="Private to this household" />
      <div className="hh-center" style={{ flexDirection: 'column', gap: 16 }}>
        {state === 'checking' ? 'Checking…' : state === 'error' ? "Couldn't check your access. Try again in a moment." : "This sign-in isn't part of this household."}
        {state !== 'checking' && <button type="button" className="hh-btn quiet" style={{ maxWidth: 240 }} onClick={onSignOut}>Sign out</button>}
      </div>
    </div>
  )
}

export default function HouseholdApp() {
  const [sample] = useState(isSample)
  const { session, loading, signOut } = useAuth()
  useEffect(() => {
    const prev = document.title
    document.title = 'Team MLP'
    // The strip behind the phone's clock takes the page background and the theme color, so both
    // must be the board's green, not CORE Quest's navy (also set early in index.html for team-mlp).
    const root = document.documentElement
    const had = root.classList.contains('hh-site')
    root.classList.add('hh-site')
    const theme = document.querySelector('meta[name="theme-color"]')
    const prevTheme = theme?.getAttribute('content')
    theme?.setAttribute('content', '#05281f')
    return () => {
      document.title = prev
      if (!had) root.classList.remove('hh-site')
      if (theme && prevTheme) theme.setAttribute('content', prevTheme)
    }
  }, [])
  if (sample) return <Board sample />
  if (loading) return <div className="hh"><div className="hh-center">Loading…</div></div>
  if (!session) return <SignIn />
  return <MemberGate onSignOut={signOut}><Board sample={false} onSignOut={signOut} /></MemberGate>
}
