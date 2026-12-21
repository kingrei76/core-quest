import { useEffect, useMemo, useRef, useState } from 'react'
import { useBookClub } from '../../hooks/useBookClub'
import './ReadThroughPage.css'
import { clubText } from './clubConfig'

// Public book-club read-through page. First series: Cradle at /cradle. Approved
// design lives in public/prototypes/cradle-club.html. A book's level is hidden by
// the database until every member has finished that book (see useBookClub).

const tabsFor = (t) => [
  ['climb', 'The Climb'],
  ['notes', 'Reading notes'],
  ['finished', `Just finished a ${t.unit}`],
  ['past', `Past ${t.units}`],
  ['quotes', 'Quotes'],
  ['club', 'Club night'],
  ['me', 'My profile'],
]

function lsGet(k) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function lsSet(k, v) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* private mode: identity just won't persist */
  }
}

const bookColor = (b) => (b?.colors?.length ? b.colors[b.colors.length - 1] : '#5d6580')
const bookBar = (b) =>
  b?.colors?.length > 1 ? `linear-gradient(${b.colors.join(',')})` : b?.colors?.[0] || '#2a3044'

function Avatar({ m, size }) {
  const s = size ? { width: size, height: size } : {}
  return (
    <span className="av" style={{ background: m.color, '--glow': m.color, ...s }}>
      {(m.name || '?')[0].toUpperCase()}
    </span>
  )
}

const LockIcon = () => (
  <svg className="lock" viewBox="0 0 12 12" aria-hidden="true">
    <rect x="2" y="5" width="8" height="6" rx="1.5" fill="#5d6580" />
    <path d="M4 5V3.6a2 2 0 0 1 4 0V5" stroke="#5d6580" strokeWidth="1.5" fill="none" />
  </svg>
)
const MicIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
)

/* ---------- dictation-enabled text box ---------- */
function DictateArea({ id, label, placeholder, value, onChange }) {
  const [hint, setHint] = useState('')
  const [on, setOn] = useState(false)
  const recRef = useRef(null)
  const valRef = useRef(value)
  useEffect(() => {
    valRef.current = value
  }, [value])

  useEffect(() => () => recRef.current?.stop(), [])

  const toggle = () => {
    if (recRef.current) {
      recRef.current.stop()
      return
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setHint('Dictation isn’t available in this browser. Tap the mic on your phone’s keyboard instead.')
      return
    }
    let rec
    try {
      rec = new SR()
    } catch {
      setHint('Couldn’t start dictation here. Use your keyboard’s mic.')
      return
    }
    rec.continuous = true
    rec.interimResults = false
    rec.lang = 'en-US'
    const base = valRef.current ? valRef.current.trimEnd() + ' ' : ''
    let said = ''
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) said += ev.results[i][0].transcript + ' '
      }
      onChange(base + said.trim())
    }
    rec.onerror = (ev) =>
      setHint(
        ev.error === 'not-allowed'
          ? 'Microphone blocked. Allow it in settings, or use your keyboard’s mic.'
          : 'Dictation stopped. Try again or use your keyboard’s mic.'
      )
    rec.onend = () => {
      recRef.current = null
      setOn(false)
      if (said) setHint('Got it. Fix anything that came out wrong.')
    }
    recRef.current = rec
    setOn(true)
    setHint('Listening… tap the mic again to stop.')
    rec.start()
  }

  return (
    <>
      <label htmlFor={id}>
        {label} <i>· type or tap the mic</i>
      </label>
      <div className="field">
        <textarea id={id} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className={`mic ${on ? 'rec' : ''}`} onClick={toggle} aria-label={`Dictate: ${label}`}>
          <MicIcon />
        </button>
      </div>
      <div className="hint">{hint}</div>
    </>
  )
}

function Stars({ value, onChange }) {
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map((k) => (
        <button
          key={k}
          type="button"
          className={k <= value ? 'on' : ''}
          aria-label={`${k} star${k > 1 ? 's' : ''}`}
          onClick={() => onChange(k === value ? 0 : k)}
        >
          ★
        </button>
      ))}
    </div>
  )
}

/* ---------- shared survey form ---------- */
function Survey({ t, initial, submitLabel, onSubmit, children }) {
  const [rating, setRating] = useState(initial?.rating || 0)
  const [liked, setLiked] = useState(initial?.liked || '')
  const [disliked, setDisliked] = useState(initial?.disliked || '')
  const [quotes, setQuotes] = useState('')
  const [mvp, setMvp] = useState(initial?.mvp || '')
  const [habit, setHabit] = useState(initial?.habit || '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setMsg(null)
    const res = await onSubmit({ rating, liked: liked.trim(), disliked: disliked.trim(), mvp: mvp.trim(), habit: habit.trim(), quotes: quotes.split('\n') })
    setBusy(false)
    if (res?.error) setMsg({ err: true, text: 'Couldn’t save. Check your connection and try again.' })
    else {
      setQuotes('')
      setMsg({ err: false, text: 'Saved.' })
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      {children}
      <label>Your rating</label>
      <Stars value={rating} onChange={setRating} />
      <DictateArea id="liked" label="Parts you liked" placeholder={t.likedHint} value={liked} onChange={setLiked} />
      <DictateArea id="disliked" label="Parts you didn’t like" placeholder={t.dislikedHint} value={disliked} onChange={setDisliked} />
      <DictateArea id="quotes" label="Quotes you really liked" placeholder="One per line; each becomes its own quote card" value={quotes} onChange={setQuotes} />
      <label htmlFor="mvp">{t.mvpLabel}</label>
      <input type="text" id="mvp" value={mvp} onChange={(e) => setMvp(e.target.value)} placeholder={t.mvpHint} />
      {t.habit && (
        <>
          <label htmlFor="habit">{t.habitLabel}</label>
          <input type="text" id="habit" value={habit} onChange={(e) => setHabit(e.target.value)} placeholder={t.habitHint} />
          <p className="hint">Stays sealed until everyone finishes this {t.unit}, then shows on Club night.</p>
        </>
      )}
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        {msg && <span className={msg.err ? 'err' : 'ok'}>{msg.text}</span>}
      </div>
    </form>
  )
}

export default function ReadThroughPage({ seriesId = 'cradle' }) {
  const club = useBookClub(seriesId)
  const t = clubText(seriesId)
  const TABS = tabsFor(t)
  const rootClass = `club ${t.theme}`.trim()
  const { series, books, members, entries, quotes, notes, loading } = club
  const meKey = `club-me-${seriesId}`
  const seenKey = `club-seen-${seriesId}`
  const [meId, setMeId] = useState(() => lsGet(meKey))
  const [tab, setTab] = useState(() => {
    const h = (typeof location !== 'undefined' && location.hash.slice(1)) || 'climb'
    return TABS.some(([t]) => t === h) ? h : 'climb'
  })
  const [whoAsked, setWhoAsked] = useState(false)
  const [whoDismissed, setWhoDismissed] = useState(false)
  const [seenTick, setSeenTick] = useState(0)
  const [flare, setFlare] = useState(null)
  const [pastTarget, setPastTarget] = useState(null)
  const [notesTarget, setNotesTarget] = useState(null)

  const me = members.find((m) => m.id === meId) || null
  const total = books.length
  const finished = (m, idx) => m && m.current_idx > idx
  const doneCount = (idx) => members.filter((m) => m.current_idx > idx).length

  useEffect(() => {
    document.title = series ? `${series.name} ${series.subtitle || ''}`.trim() : 'Read-Through'
  }, [series])

  // First visit (or a forgotten/removed member): ask who they are.
  const whoOpen = whoAsked || (!loading && !me && !whoDismissed)
  const setWhoOpen = (v) => {
    setWhoAsked(v)
    if (!v) setWhoDismissed(true)
  }

  // Reveal pop-up: the newest unsealed book this device hasn't celebrated yet.
  // On a device's first ever visit everything already open counts as seen.
  const openIdx = useMemo(() => books.filter((b) => b.revealed).map((b) => b.idx), [books])
  useEffect(() => {
    if (!loading && openIdx.length && lsGet(seenKey) === null) lsSet(seenKey, JSON.stringify(openIdx))
  }, [loading, openIdx, seenKey])
  const reveal = useMemo(() => {
    void seenTick
    if (loading) return null
    const raw = lsGet(seenKey)
    if (raw === null) return null
    let seen = []
    try {
      seen = JSON.parse(raw) || []
    } catch {
      seen = []
    }
    const fresh = openIdx.filter((i) => !seen.includes(i))
    return fresh.length ? Math.max(...fresh) : null
  }, [loading, openIdx, seenKey, seenTick])
  const ackReveal = () => {
    let seen = []
    try {
      seen = JSON.parse(lsGet(seenKey) || '[]') || []
    } catch {
      seen = []
    }
    lsSet(seenKey, JSON.stringify([...new Set([...seen, ...openIdx])]))
    setSeenTick((t) => t + 1)
  }

  const go = (t) => {
    setTab(t)
    try {
      history.replaceState(null, '', '#' + t)
    } catch {
      /* ignore */
    }
  }

  const pickMe = (id) => {
    lsSet(meKey, id)
    setMeId(id)
    setWhoAsked(false)
    setWhoDismissed(true)
  }

  if (loading) {
    return (
      <div className={rootClass}>
        <div className="pad wrap" style={{ paddingTop: 40 }}>
          <h1>{t.name}</h1>
          <p className="sub">Loading the climb…</p>
        </div>
      </div>
    )
  }

  if (!series || !books.length) {
    return (
      <div className={rootClass}>
        <div className="pad wrap" style={{ paddingTop: 40 }}>
          <h1>Read-Through</h1>
          <p className="sub">{club.error ? 'Couldn’t load this read-through. Check your connection and refresh.' : 'This read-through doesn’t exist yet.'}</p>
        </div>
      </div>
    )
  }

  // Others' answers for a book stay hidden until you've written your own (a
  // survey or a quote for that book), so nobody gets swayed before club night.
  const wrote = (idx) =>
    !!me &&
    (entries.some((e) => e.member_id === me.id && e.book_idx === idx) ||
      quotes.some((q) => q.member_id === me.id && q.book_idx === idx))
  const goPast = (idx) => {
    setPastTarget(idx)
    go('past')
  }
  const goNotes = (idx) => {
    setNotesTarget(idx)
    go('notes')
  }
  const shared = { t, club, books, members, entries, quotes, notes, me, total, finished, doneCount, go, wrote, goPast, goNotes }

  return (
    <div className={rootClass}>
      <header className="pad">
        <div className="wrap">
          <div className="top">
            <div>
              <h1>{series.name}</h1>
              {series.subtitle && <div className="series">{series.subtitle}</div>}
              <p className="sub">{t.tagline}</p>
            </div>
            <button className="me-chip" type="button" onClick={() => setWhoOpen(true)}>
              {me ? (
                <>
                  <Avatar m={me} />
                  <span>Reading as {me.name}</span>
                </>
              ) : (
                <>
                  <span className="av" style={{ background: '#555' }}>?</span>
                  <span>Who are you?</span>
                </>
              )}
            </button>
          </div>
          <nav aria-label="Sections">
            {TABS.map(([t, label]) => (
              <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => go(t)}>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="pad">
        <div className="wrap">
          {tab === 'climb' && <Climb {...shared} flare={flare} clearFlare={() => setFlare(null)} />}
          {tab === 'notes' && <ReadingNotes key={notesTarget ?? 'current'} {...shared} initialIdx={notesTarget} />}
          {tab === 'finished' && <JustFinished {...shared} />}
          {tab === 'past' && <PastBooks key={pastTarget ?? 'latest'} {...shared} initialIdx={pastTarget} />}
          {tab === 'quotes' && <Quotes {...shared} />}
          {tab === 'club' && <ClubNight {...shared} />}
          {tab === 'me' && <Profile {...shared} onSwitch={() => setWhoOpen(true)} />}
          {!me && tab !== 'climb' && <p className="sub" style={{ marginTop: 12 }}>Pick who you are (top right) to add your thoughts.</p>}
        </div>
      </main>

      {whoOpen && (
        <WhoSheet
          t={t}
          books={books}
          members={members}
          canClose={!!me}
          onPick={pickMe}
          onClose={() => setWhoOpen(false)}
          onAdd={async (row) => {
            const { data, error } = await club.addMember(row)
            if (!error && data) pickMe(data.id)
            return { error }
          }}
        />
      )}

      {reveal != null && books[reveal] && (
        <div className="sheet" role="dialog" aria-modal="true">
          <div className="card reveal-card" style={{ '--c1': bookColor(books[reveal]) }}>
            <p className="sub">
              Everyone has finished {t.Unit} {reveal + 1} · {books[reveal].title}
            </p>
            <div className="lvl">{books[reveal].level}</div>
            <p className="sub">{t.revealLine}</p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setFlare(reveal)
                  ackReveal()
                  go('climb')
                }}
              >
                See the Climb
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- The Climb ---------- */
function Climb({ t, books, members, me, total, doneCount, go, wrote, goPast, goNotes, flare, clearFlare }) {
  const [lit, setLit] = useState(false)
  const flareRef = useRef(null)
  useEffect(() => {
    const t = setTimeout(() => setLit(true), 60)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (flare == null || !flareRef.current) return
    flareRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const t = setTimeout(clearFlare, 2000)
    return () => clearTimeout(t)
  }, [flare, clearFlare])

  const atTop = members.filter((m) => m.current_idx >= total)
  return (
    <div className="card">
      <div className="row between">
        <h2>The Climb</h2>
        <div className="row">
          {me && me.current_idx < total && (
            <button className="btn" type="button" onClick={() => go('finished')}>
              I just finished {books[me.current_idx].title}
            </button>
          )}
          {me && me.current_idx < total && (
            <button className="btn ghost" type="button" onClick={() => goNotes(null)}>
              Add a reading note
            </button>
          )}
          {me && me.current_idx > 0 && (
            <button className="btn ghost" type="button" onClick={() => goPast(null)}>
              Add thoughts on a past {t.unit}
            </button>
          )}
        </div>
      </div>
      <p className="sub">{t.climbIntro}</p>
      {atTop.length > 0 && <p className="sub">Finished the {t.whole}: {atTop.map((m) => m.name).join(', ')}</p>}
      {members.length === 0 && <p className="sub">Nobody has joined yet. Tap “Who are you?” to add yourself.</p>}
      <div className="climb">
        {[...books].reverse().map((b, i) => {
          const here = members.filter((m) => m.current_idx === b.idx)
          const n = doneCount(b.idx)
          return (
            <div
              key={b.idx}
              ref={flare === b.idx ? flareRef : null}
              className={`rung ${b.revealed ? 'open' : 'sealed'} ${lit && b.revealed ? 'lit' : ''} ${flare === b.idx ? 'flare' : ''}`}
              style={{ '--c': bookBar(b), '--c1': bookColor(b), transitionDelay: `${(books.length - i) * 60}ms` }}
            >
              <div className="bar" />
              <div>
                <div className="lvl">
                  {b.revealed ? (
                    b.level
                  ) : (
                    <>
                      <LockIcon />? ? ?
                    </>
                  )}
                </div>
                <div className="bk">
                  {t.Unit} {b.idx + 1} · {b.title}
                </div>
                {!b.revealed && members.length > 0 && (
                  <div className="pips" title={`${n} of ${members.length} finished`}>
                    {members.map((m, k) => (
                      <i key={m.id} className={k < n ? 'on' : ''} />
                    ))}
                  </div>
                )}
              </div>
              <div className="who">
                {here.map((m) => (
                  <span key={m.id} title={m.name}>
                    <Avatar m={m} />
                  </span>
                ))}
                {me && me.current_idx === b.idx && (
                  <button type="button" className="thoughts" onClick={() => goNotes(b.idx)} aria-label={`Add a reading note on ${b.title}`}>
                    + Note
                  </button>
                )}
                {me && me.current_idx > b.idx && (
                  <button
                    type="button"
                    className={`thoughts ${wrote(b.idx) ? 'done' : ''}`}
                    onClick={() => goPast(b.idx)}
                    aria-label={`${wrote(b.idx) ? 'Edit' : 'Add'} my thoughts on ${b.title}`}
                  >
                    {wrote(b.idx) ? '✓ Edit' : '+ Thoughts'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

async function saveSurvey(club, me, idx, v) {
  const r1 = await club.saveEntry({ member_id: me.id, book_idx: idx, rating: v.rating, liked: v.liked, disliked: v.disliked, mvp: v.mvp, habit: v.habit })
  if (r1.error) return r1
  const r2 = await club.addQuotes(me.id, idx, v.quotes)
  return r2
}

/* ---------- Reading notes ---------- */
const fmtDay = (iso) => {
  const d = new Date(iso)
  return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function MyNotes({ notes, title, onDelete }) {
  if (!notes.length) return null
  return (
    <div style={{ marginTop: 16 }}>
      <h3>{title}</h3>
      <div className="list">
        {[...notes].reverse().map((n) => (
          <div className="quote note" key={n.id} style={{ '--c': 'var(--gold)' }}>
            <div>
              <small>
                {n.place ? `${n.place} · ` : ''}
                {fmtDay(n.created_at)}
              </small>
              <div className="nbody">{n.body}</div>
            </div>
            {onDelete && (
              <button className="x" type="button" aria-label="Delete note" onClick={() => onDelete(n.id)}>
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function ReadingNotes({ t, club, books, notes, me, total, initialIdx }) {
  const avail = me ? books.filter((b) => me.current_idx >= b.idx).map((b) => b.idx) : []
  const fallback = me ? Math.min(me.current_idx, total - 1) : 0
  const [sel, setSel] = useState(initialIdx ?? fallback)
  const [place, setPlace] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  if (!me) return null
  const idx = avail.includes(sel) ? sel : fallback
  const mine = notes.filter((n) => n.member_id === me.id && n.book_idx === idx)

  const save = async (e) => {
    e.preventDefault()
    if (!body.trim() || busy) return
    setBusy(true)
    setMsg(null)
    const { error } = await club.addNote({ member_id: me.id, book_idx: idx, place, body })
    setBusy(false)
    if (error) setMsg({ err: true, text: 'Couldn’t save. Check your connection and try again.' })
    else {
      setBody('')
      setMsg({ err: false, text: `Note saved. You’re still on this ${t.unit}.` })
    }
  }

  return (
    <form className="card" onSubmit={save}>
      <h2>Reading notes</h2>
      <p className="sub">
        Jot thoughts while you read. This doesn’t finish the {t.unit} or move you up. Your notes show on your Club night card once everyone has finished the {t.unit}, and they’ll be here to look back on when you write your final thoughts.
      </p>
      <label htmlFor="nbk">{t.Unit}</label>
      <select id="nbk" value={idx} onChange={(e) => setSel(+e.target.value)}>
        {avail.map((x) => (
          <option key={x} value={x}>
            {t.Unit} {x + 1} · {books[x].title}
            {x === me.current_idx ? ' (reading now)' : ''}
          </option>
        ))}
      </select>
      <label htmlFor="nplace">
        Where you are <i>· optional</i>
      </label>
      <input type="text" id="nplace" maxLength={60} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Chapter 12, or about halfway" />
      <DictateArea id="nbody" label="Your note" placeholder={t.noteHint} value={body} onChange={setBody} />
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn" type="submit" disabled={busy || !body.trim()}>
          {busy ? 'Saving…' : 'Save note'}
        </button>
        {msg && <span className={msg.err ? 'err' : 'ok'}>{msg.text}</span>}
      </div>
      <MyNotes notes={mine} title={`My notes on ${books[idx].title}`} onDelete={(id) => club.deleteNote(id)} />
    </form>
  )
}

/* ---------- Just finished ---------- */
function JustFinished({ t, club, books, members, notes, me, total, doneCount, go }) {
  if (!me) return null
  if (me.current_idx >= total) {
    return (
      <div className="card">
        <h2>You’ve finished the {t.whole}</h2>
        <p className="sub">Use Past {t.units} to add thoughts on anything you haven’t written up yet.</p>
      </div>
    )
  }
  const idx = me.current_idx
  const b = books[idx]
  const last = doneCount(idx) === members.length - 1
  return (
    <Survey
      t={t}
      key={`fin-${idx}`}
      submitLabel="Seal it and climb"
      onSubmit={async (v) => {
        const r = await saveSurvey(club, me, idx, v)
        if (r.error) return r
        const r2 = await club.updateMember(me.id, { current_idx: idx + 1 })
        if (!r2.error) go('climb')
        return r2
      }}
    >
      <h2>Finished {b.title}?</h2>
      <p className="sub">
        {t.Unit} {idx + 1}. Everything is optional. Sealing it moves you up a rung
        {last && members.length > 1 ? `, and you’re the last one, so this ${t.lastOneUnseals}` : ''}.
      </p>
      <MyNotes notes={notes.filter((n) => n.member_id === me.id && n.book_idx === idx)} title="Your notes from this read" />
    </Survey>
  )
}

/* ---------- Past books ---------- */
function PastBooks({ t, club, books, entries, me, initialIdx }) {
  const avail = me ? books.filter((b) => me.current_idx > b.idx).map((b) => b.idx) : []
  const [sel, setSel] = useState(initialIdx ?? (avail.length ? avail[avail.length - 1] : 0))
  if (!me) return null
  if (!avail.length) {
    return (
      <div className="card">
        <h2>Past {t.units}</h2>
        <p className="sub">Nothing finished yet. Once you finish a {t.unit} it shows up here.</p>
      </div>
    )
  }
  const idx = avail.includes(sel) ? sel : avail[avail.length - 1]
  const ex = entries.find((e) => e.member_id === me.id && e.book_idx === idx)
  return (
    <Survey t={t} key={`past-${idx}`} initial={ex} submitLabel={ex ? 'Update' : 'Save'} onSubmit={async (v) => {
      const r = await saveSurvey(club, me, idx, v)
      if (!r.error) await club.refresh()
      return r
    }}>
      <h2>Thoughts on past {t.units}</h2>
      <p className="sub">Catch up on {t.units} you finished before this existed, or change what you wrote.</p>
      <label htmlFor="pb">Which {t.unit}</label>
      <select id="pb" value={idx} onChange={(e) => setSel(+e.target.value)}>
        {avail.map((x) => (
          <option key={x} value={x}>
            {t.Unit} {x + 1} · {books[x].title}
            {entries.some((e) => e.member_id === me.id && e.book_idx === x) ? ' ✓' : ''}
          </option>
        ))}
      </select>
    </Survey>
  )
}

/* ---------- Quotes ---------- */
function Quotes({ t, club, books, members, quotes, me, finished, wrote, goPast }) {
  const [text, setText] = useState('')
  const mine = me ? books.filter((b) => finished(me, b.idx)).map((b) => b.idx).reverse() : []
  const [qb, setQb] = useState(mine[0] ?? 0)
  const name = (id) => members.find((m) => m.id === id) || { name: 'Someone', color: '#666' }
  const groups = mine.map((idx) => ({ idx, q: quotes.filter((x) => x.book_idx === idx) })).filter((g) => g.q.length)
  const hidden = me ? quotes.filter((x) => !finished(me, x.book_idx)).length : quotes.length

  const add = async (e) => {
    e.preventDefault()
    if (!text.trim() || !me) return
    const { error } = await club.addQuotes(me.id, mine.includes(qb) ? qb : mine[0], [text])
    if (!error) {
      setText('')
      club.refresh()
    }
  }

  return (
    <div className="card">
      <h2>Quotes we liked</h2>
      <p className="sub">
        Everyone’s favorite lines, for {t.units} you’ve finished.{hidden ? ` ${hidden} more stay hidden until you catch up.` : ''}
      </p>
      {me && mine.length > 0 && (
        <form className="row" onSubmit={add} style={{ marginTop: 14, alignItems: 'stretch' }}>
          <select value={mine.includes(qb) ? qb : mine[0]} onChange={(e) => setQb(+e.target.value)} style={{ flex: '1 1 160px' }} aria-label={t.Unit}>
            {mine.map((idx) => (
              <option key={idx} value={idx}>
                {t.Unit} {idx + 1} · {books[idx].title}
              </option>
            ))}
          </select>
          <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a quote" style={{ flex: '3 1 220px' }} aria-label="Quote" />
          <button className="btn" type="submit">Add</button>
        </form>
      )}
      {groups.length ? (
        groups.map((g) => (
          <div className="grp" key={g.idx}>
            <h3>
              {books[g.idx].title}
              <span>{t.Unit} {g.idx + 1}</span>
            </h3>
            {!wrote(g.idx) ? (
              <div className="row between" style={{ marginTop: 10 }}>
                <p className="sub" style={{ margin: 0 }}>
                  {g.q.length} quote{g.q.length > 1 ? 's' : ''} from the group, hidden until you add your own thoughts or a quote for {books[g.idx].title}.
                </p>
                <button className="btn ghost" type="button" onClick={() => goPast(g.idx)}>
                  Write mine
                </button>
              </div>
            ) : (
            <div className="list">
              {g.q.map((x) => {
                const p = name(x.member_id)
                return (
                  <div className="quote" key={x.id} style={{ '--c': p.color }}>
                    <div>
                      <p>{x.body}</p>
                      <small>{p.name}</small>
                    </div>
                    {me && x.member_id === me.id && (
                      <button className="x" type="button" aria-label="Delete quote" onClick={() => club.deleteQuote(x.id)}>
                        ×
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            )}
          </div>
        ))
      ) : (
        <p className="empty" style={{ marginTop: 16 }}>No quotes yet.</p>
      )}
    </div>
  )
}

/* ---------- Club night ---------- */
function ClubNight({ t, books, members, entries, quotes, notes, me, finished, wrote, goPast }) {
  // Books the whole group has finished (sealed reveal) and this viewer has too.
  const open = books.filter((b) => b.revealed && (!me || finished(me, b.idx))).map((b) => b.idx)
  const [sel, setSel] = useState(open[open.length - 1])
  if (!open.length) {
    return (
      <div className="card">
        <h2>Club night</h2>
        <p className="sub">Once everyone finishes a {t.unit}, it shows up here for discussion.</p>
      </div>
    )
  }
  const idx = open.includes(sel) ? sel : open[open.length - 1]
  const b = books[idx]
  const es = entries.filter((e) => e.book_idx === idx)
  const rated = es.filter((e) => e.rating)
  const unlocked = !me || wrote(idx)
  const avg = !unlocked ? '?' : rated.length ? (rated.reduce((a, e) => a + e.rating, 0) / rated.length).toFixed(1) : '–'
  const wroteIn = (pid) => es.some((x) => x.member_id === pid) || quotes.some((x) => x.book_idx === idx && x.member_id === pid)
  return (
    <div className="card">
      <div className="row between">
        <h2>Club night</h2>
        <select value={idx} onChange={(e) => setSel(+e.target.value)} style={{ width: 'auto' }} aria-label={t.Unit}>
          {open.map((x) => (
            <option key={x} value={x}>
              {t.Unit} {x + 1} · {books[x].title}
            </option>
          ))}
        </select>
      </div>
      {unlocked ? (
        <p className="sub">Everyone’s answers side by side.</p>
      ) : (
        <div className="row between" style={{ marginTop: 10 }}>
          <p className="sub" style={{ margin: 0 }}>
            Write yours first. Everyone’s answers for {b.title} unlock once you’ve added your own, so nobody gets swayed.
          </p>
          <button className="btn" type="button" onClick={() => goPast(idx)}>
            Write mine
          </button>
        </div>
      )}
      <div className="bigreveal" style={{ '--c1': bookColor(b) }}>
        <div>
          <div className="bk">
            {t.Unit} {idx + 1} · {b.title} · {t.clubNightLevel}
          </div>
          <div className="lvl">{b.level}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="lvl" style={{ fontSize: 32, color: 'var(--gold)' }}>
            {avg}
            <span style={{ fontSize: 18, color: 'var(--dim)' }}> / 5</span>
          </div>
          <div className="bk">
            {members.filter((m) => wroteIn(m.id)).length} of {members.length} wrote in
          </div>
        </div>
      </div>
      <div className="people">
        {members.map((p) => {
          const e = es.find((x) => x.member_id === p.id)
          const q = quotes.filter((x) => x.book_idx === idx && x.member_id === p.id)
          const pn = notes.filter((x) => x.book_idx === idx && x.member_id === p.id)
          const has = (e && (e.liked || e.disliked || e.mvp || e.habit || e.rating)) || pn.length
          return (
            <div className="pcard" key={p.id} style={{ '--c': p.color }}>
              <h4>
                <span className="row" style={{ gap: 8 }}>
                  <Avatar m={p} size={26} />
                  {p.name}
                </span>
                <span className="st">{unlocked && e?.rating ? '★'.repeat(e.rating) : ''}</span>
              </h4>
              {!unlocked ? (
                <p className="empty">{me && p.id === me.id ? 'You haven’t written yours yet.' : wroteIn(p.id) ? '✓ Wrote in. Hidden until you write yours.' : 'Hasn’t written anything yet.'}</p>
              ) : has || q.length ? (
                <dl style={{ margin: 0 }}>
                  {e?.liked && (<><dt>Liked</dt><dd>{e.liked}</dd></>)}
                  {e?.disliked && (<><dt>Didn’t like</dt><dd>{e.disliked}</dd></>)}
                  {e?.mvp && (<><dt>{t.mvpLabel}</dt><dd>{e.mvp}</dd></>)}
                  {e?.habit && (<><dt>{t.habitLabel}</dt><dd>{e.habit}</dd></>)}
                  {q.length > 0 && (
                    <>
                      <dt>Quotes</dt>
                      {q.map((x) => (
                        <dd key={x.id}>“{x.body}”</dd>
                      ))}
                    </>
                  )}
                  {pn.length > 0 && (
                    <>
                      <dt>Notes while reading</dt>
                      {pn.map((x) => (
                        <dd key={x.id}>
                          {x.place ? <b>{x.place}: </b> : null}
                          {x.body}
                        </dd>
                      ))}
                    </>
                  )}
                </dl>
              ) : (
                <p className="empty">Hasn’t written anything yet.</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- My profile ---------- */
function Profile({ t, club, books, entries, me, total, onSwitch }) {
  if (!me) return null
  const mine = entries.filter((e) => e.member_id === me.id).sort((a, b) => b.book_idx - a.book_idx)
  return (
    <div className="card">
      <div className="row">
        <Avatar m={me} size={48} />
        <h2 style={{ flex: 1 }}>{me.name}</h2>
        <button className="btn ghost" type="button" onClick={onSwitch}>
          Not {me.name}?
        </button>
      </div>
      <label htmlFor="cur">{t.Unit} I’m reading now</label>
      <select id="cur" value={Math.min(me.current_idx, total)} onChange={(e) => club.updateMember(me.id, { current_idx: +e.target.value })}>
        {books.map((b) => (
          <option key={b.idx} value={b.idx}>
            {t.Unit} {b.idx + 1} · {b.title}
          </option>
        ))}
        <option value={total}>Finished the {t.whole}</option>
      </select>
      <p className="hint">Use this to fix your spot. Normally you move up with “Just finished a {t.unit}.”</p>
      <label>My color</label>
      <div className="swatches">
        {t.colors.map((c) => (
          <button key={c} type="button" style={{ background: c }} aria-pressed={c === me.color} aria-label={`Color ${c}`} onClick={() => club.updateMember(me.id, { color: c })} />
        ))}
      </div>
      <h3 style={{ marginTop: 24 }}>What I’ve written</h3>
      {mine.length ? (
        <div className="list">
          {mine.map((e) => (
            <div className="quote" key={e.id} style={{ '--c': bookColor(books[e.book_idx]) }}>
              <div>
                <small>
                  {t.Unit} {e.book_idx + 1} · {books[e.book_idx]?.title} {e.rating ? '· ' + '★'.repeat(e.rating) : ''}
                </small>
                <div>{e.habit || e.liked || e.disliked || e.mvp || 'Rating only'}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">Nothing yet.</p>
      )}
    </div>
  )
}

/* ---------- Who are you? ---------- */
function WhoSheet({ t, books, members, canClose, onPick, onClose, onAdd }) {
  const free = useMemo(() => t.colors.find((c) => !members.some((m) => m.color === c)) || t.colors[0], [members, t])
  const [name, setName] = useState('')
  const [cur, setCur] = useState(Math.min(t.defaultStart, books.length - 1))
  const [color, setColor] = useState(free)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const total = books.length
  const label = (i) => (i >= total ? `Finished the ${t.whole}` : `${t.Unit} ${i + 1} · ${books[i].title}`)

  const add = async (e) => {
    e.preventDefault()
    const n = name.trim()
    if (!n || busy) return
    if (members.some((m) => m.name.toLowerCase() === n.toLowerCase())) {
      setErr(`${n} is already here. Tap your name above.`)
      return
    }
    setBusy(true)
    setErr('')
    const { error } = await onAdd({ name: n, color, current_idx: cur })
    setBusy(false)
    if (error) setErr('Couldn’t add you. Check your connection and try again.')
  }

  return (
    <div className="sheet" role="dialog" aria-modal="true">
      <div className="card">
        <h2>Who are you?</h2>
        <p className="sub">Pick yourself. This phone remembers you after that.</p>
        {members.length > 0 && (
          <div className="pick">
            {members.map((m) => (
              <button key={m.id} type="button" onClick={() => onPick(m.id)}>
                <Avatar m={m} />
                <span>
                  {m.name}
                  <small>{label(m.current_idx)}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={add} style={{ marginTop: 20, borderTop: members.length ? '1px solid var(--edge)' : 0, paddingTop: 6 }}>
          <h3 style={{ marginTop: 12 }}>Add yourself</h3>
          <label htmlFor="nn">Name</label>
          <input type="text" id="nn" required maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" />
          <label htmlFor="nb">{t.Unit} you’re reading now</label>
          <select id="nb" value={cur} onChange={(e) => setCur(+e.target.value)}>
            {books.map((b) => (
              <option key={b.idx} value={b.idx}>
                {t.Unit} {b.idx + 1} · {b.title}
              </option>
            ))}
            <option value={total}>Finished the {t.whole}</option>
          </select>
          <label>Color</label>
          <div className="swatches">
            {t.colors.map((c) => (
              <button key={c} type="button" style={{ background: c }} aria-pressed={c === color} aria-label={`Color ${c}`} onClick={() => setColor(c)} />
            ))}
          </div>
          {err && <p className="err">{err}</p>}
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Joining…' : 'Join the climb'}
            </button>
            <button className="btn ghost" type="button" onClick={onClose}>
              {canClose ? 'Cancel' : 'Just looking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
