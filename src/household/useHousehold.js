// One hook that hands the screens their data and the actions that change it.
// Two sources: made-up sample data (the demo), or the real household tables in Supabase.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../config/supabase'
import { merchantKey } from './logic/money'
import {
  SAMPLE_TODAY, sampleAccounts, sampleTransactions, sampleRules, sampleOverrides, sampleSettings, sampleGoals, sampleMembers, sampleBuckets,
} from './sampleData'

const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const uid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`)

const EMPTY = { txns: [], accounts: [], rules: {}, overrides: [], settings: { monthly_target: null }, goals: [], members: [], buckets: [] }

// ── real data ────────────────────────────────────────────────────────────────

const PLAID_SCRIPT = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js'
function loadPlaid() {
  if (window.Plaid) return Promise.resolve(window.Plaid)
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = PLAID_SCRIPT
    s.onload = () => resolve(window.Plaid)
    s.onerror = () => reject(new Error("Couldn't load the bank connection window. Check your connection and try again."))
    document.head.appendChild(s)
  })
}

async function callServer(action, body = {}) {
  const { data, error } = await supabase.functions.invoke('household-plaid', { body: { action, ...body } })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).error || msg } catch { /* keep the generic message */ }
    throw new Error(msg)
  }
  return data
}

async function loadReal() {
  const since = new Date()
  since.setMonth(since.getMonth() - 7)
  const from = since.toISOString().slice(0, 10)
  const need = async (q) => {
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return data
  }
  const [txns, accounts, rules, overrides, settings, goals, members, buckets] = await Promise.all([
    need(supabase.from('hh_transactions').select('*').gte('posted_date', from).is('removed_at', null).order('posted_date', { ascending: false }).limit(5000)),
    need(supabase.from('hh_accounts').select('*').order('created_at')),
    need(supabase.from('hh_category_rules').select('*')),
    need(supabase.from('hh_recurring_overrides').select('*')),
    need(supabase.from('hh_settings').select('*').limit(1)),
    need(supabase.from('hh_goals').select('*').order('created_at')),
    need(supabase.from('hh_members').select('user_id, display_name')),
    need(supabase.from('hh_buckets').select('*').order('created_at')),
  ])
  const typeOf = Object.fromEntries(accounts.map((a) => [a.account_id, a.type]))
  return {
    txns: txns.map((t) => ({
      id: t.transaction_id, date: t.posted_date, amount: Number(t.amount), merchant: t.merchant_name, name: t.name, raw: t.original_description,
      pfc_primary: t.pfc_primary, pfc_detailed: t.pfc_detailed, account_id: t.account_id, account_type: typeOf[t.account_id], pending: t.pending, category: t.category,
      bucket_id: t.bucket_id, goal_id: t.goal_id, person: t.person,
    })),
    accounts: accounts.map((a) => ({
      id: a.account_id, name: a.name, mask: a.mask, institution: a.institution_name, type: a.type,
      balance: Number(a.current_balance ?? 0), owner: a.owner, needsReconnect: a.item_status === 'needs_reconnect',
      stoppedOn: a.last_synced_at?.slice(0, 10), item_id: a.item_pk, lastSynced: a.last_synced_at,
    })),
    rules: Object.fromEntries(rules.map((r) => [r.merchant_key, r.category])),
    overrides: overrides.map((o) => ({ ...o, amount: o.amount == null ? null : Number(o.amount) })),
    settings: settings[0]
      ? { monthly_target: settings[0].monthly_target == null ? null : Number(settings[0].monthly_target), card_owners: settings[0].card_owners || {}, store_cards: settings[0].store_cards || {}, categories: settings[0].categories || {} }
      : { monthly_target: null, card_owners: {}, store_cards: {}, categories: {} },
    goals: goals.map((g) => ({ ...g, target: Number(g.target), current: g.current == null ? null : Number(g.current), monthly: g.monthly == null ? null : Number(g.monthly) })),
    members: members.map((m) => ({ id: m.user_id, name: m.display_name })),
    buckets: buckets.map((b) => ({ ...b, budget: b.budget == null ? null : Number(b.budget) })),
  }
}

// ── the hook ─────────────────────────────────────────────────────────────────

export function useHousehold({ sample }) {
  const [data, setData] = useState(() =>
    sample
      ? { txns: sampleTransactions, accounts: sampleAccounts, rules: sampleRules, overrides: sampleOverrides, settings: sampleSettings, goals: sampleGoals, members: sampleMembers, buckets: sampleBuckets }
      : EMPTY,
  )
  const [loading, setLoading] = useState(!sample)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const today = sample ? SAMPLE_TODAY : localToday()

  const reload = useCallback(async () => {
    if (sample) return null
    try {
      const fresh = await loadReal()
      setData(fresh)
      setError(null)
      return fresh
    } catch (e) {
      setError(e.message)
      return null
    } finally {
      setLoading(false)
    }
  }, [sample])

  // Opening the board shows what is saved straight away, then quietly asks the bank for anything new
  // (at most once every 15 minutes). This is also what brings in older months after a bank is first
  // connected: the bank sends the newest month first and the rest a little later.
  useEffect(() => {
    let live = true
    const open = async () => {
      const fresh = await reload()
      if (!live || !fresh || fresh.accounts.length === 0) return
      const newest = Math.max(...fresh.accounts.map((a) => (a.lastSynced ? Date.parse(a.lastSynced) : 0)))
      if (Date.now() - newest < 15 * 60 * 1000) return
      try {
        await callServer('sync')
        if (live) await reload()
      } catch { /* the saved data is still on screen; Refresh shows the reason if it keeps failing */ }
    }
    void open()
    return () => { live = false }
  }, [reload])

  const patch = (fn) => setData((d) => ({ ...d, ...fn(d) }))
  /** Change the screen first, then save; if saving fails, say so and reload the truth. */
  const save = useCallback(async (optimistic, write) => {
    patch(optimistic)
    if (sample) return
    try {
      const { error: e } = await write()
      if (e) throw new Error(e.message)
    } catch (e) {
      setError(`That didn't save: ${e.message}`)
      void reload()
    }
  }, [sample, reload])

  const actions = useMemo(() => ({
    reload,
    clearError: () => setError(null),

    /** Sort a purchase. remember = use the same answer for this store from now on. */
    setCategory: (txn, category, remember) => {
      const key = merchantKey(txn)
      return save(
        (d) => ({
          txns: d.txns.map((t) => (t.id === txn.id ? { ...t, category } : t)),
          rules: remember && key ? { ...d.rules, [key]: category } : d.rules,
        }),
        async () => {
          const a = await supabase.from('hh_transactions').update({ category }).eq('transaction_id', txn.id)
          if (a.error || !remember || !key) return a
          return supabase.from('hh_category_rules').upsert({ merchant_key: key, category })
        },
      )
    },

    /** Say whose card is whose: { [last four digits]: person's name }. */
    setCardOwners: (card_owners) =>
      save(
        (d) => ({ settings: { ...d.settings, card_owners } }),
        () => supabase.from('hh_settings').upsert({ id: 1, card_owners }),
      ),

    /** Say which card a store's purchases go on, for the ones the bank doesn't name: { [account|store]: last four or '?' }. */
    setStoreCards: (store_cards) =>
      save(
        (d) => ({ settings: { ...d.settings, store_cards } }),
        () => supabase.from('hh_settings').upsert({ id: 1, store_cards }),
      ),

    /** Remember a category for a whole store, without changing any one purchase (used by "this is a business expense"). */
    setMerchantRule: (key, category) =>
      save(
        (d) => ({ rules: { ...d.rules, [key]: category } }),
        () => supabase.from('hh_category_rules').upsert({ merchant_key: key, category }),
      ),

    setTarget: (monthly_target) =>
      save(
        (d) => ({ settings: { ...d.settings, monthly_target } }),
        () => supabase.from('hh_settings').upsert({ id: 1, monthly_target }),
      ),

    /** Rename, re-type or stop a repeating item, or add one by hand (manual: true). */
    saveRecurring: (o) => {
      const row = o.key ? o : { ...o, key: `manual:${uid()}`, manual: true }
      return save(
        (d) => ({ overrides: [...d.overrides.filter((x) => x.key !== row.key), { ...d.overrides.find((x) => x.key === row.key), ...row }] }),
        () => supabase.from('hh_recurring_overrides').upsert(row),
      )
    },

    saveGoal: (g) => {
      const row = g.id ? g : { ...g, id: uid() }
      return save(
        (d) => ({ goals: d.goals.some((x) => x.id === row.id) ? d.goals.map((x) => (x.id === row.id ? row : x)) : [...d.goals, row] }),
        () => supabase.from('hh_goals').upsert(row),
      )
    },
    deleteGoal: (id) => save((d) => ({ goals: d.goals.filter((g) => g.id !== id) }), () => supabase.from('hh_goals').delete().eq('id', id)),

    /** A purchase's bucket, goal, or a person's own answer for who spent it. Only those three can be set here. */
    tagTxn: (txn, fields) => {
      const row = Object.fromEntries(Object.entries(fields).filter(([k]) => ['bucket_id', 'goal_id', 'person'].includes(k)))
      return save(
        (d) => ({ txns: d.txns.map((t) => (t.id === txn.id ? { ...t, ...row } : t)) }),
        () => supabase.from('hh_transactions').update(row).eq('transaction_id', txn.id),
      )
    },

    /** Resolves to the saved bucket once it is in the database, so a purchase can be put in it straight after. */
    saveBucket: async (b) => {
      const row = { id: b.id || uid(), name: b.name.trim(), budget: b.budget === '' || b.budget == null ? null : Number(b.budget) }
      await save(
        (d) => ({ buckets: d.buckets.some((x) => x.id === row.id) ? d.buckets.map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [...d.buckets, row] }),
        () => supabase.from('hh_buckets').upsert(row),
      )
      return row
    },
    /** Removing a bucket only removes the label; its purchases stay where they are. */
    deleteBucket: (id) =>
      save(
        (d) => ({ buckets: d.buckets.filter((b) => b.id !== id), txns: d.txns.map((t) => (t.bucket_id === id ? { ...t, bucket_id: null } : t)) }),
        () => supabase.from('hh_buckets').delete().eq('id', id),
      ),

    /** Categories a person added or renamed: { added: [...], renamed: { key: label } }. */
    setCategories: (categories) =>
      save(
        (d) => ({ settings: { ...d.settings, categories } }),
        () => supabase.from('hh_settings').upsert({ id: 1, categories }),
      ),

    setAccountOwner: (id, owner) =>
      save(
        (d) => ({ accounts: d.accounts.map((a) => (a.id === id ? { ...a, owner } : a)) }),
        () => supabase.from('hh_accounts').update({ owner }).eq('account_id', id),
      ),

    /** Open the bank's own sign-in window (through Plaid), then pull in the accounts. */
    connectBank: async (itemId) => {
      if (sample) throw new Error('This is the demo. Connecting a real bank is switched off here.')
      setBusy(true)
      try {
        const [{ link_token }, Plaid] = await Promise.all([callServer('link_token', itemId ? { item_id: itemId } : {}), loadPlaid()])
        await new Promise((resolve, reject) => {
          Plaid.create({
            token: link_token,
            onSuccess: (public_token, meta) => {
              const done = itemId
                ? callServer('reconnected', { item_id: itemId })
                : callServer('exchange', { public_token, institution: meta?.institution ?? null })
              done.then(resolve, reject)
            },
            onExit: (err) => (err ? reject(new Error(err.display_message || err.error_message || 'The bank window closed before finishing.')) : resolve()),
          }).open()
        })
        await reload()
      } finally {
        setBusy(false)
      }
    },

    refresh: async () => {
      if (sample) return
      setBusy(true)
      try {
        await callServer('sync')
        await reload()
      } catch (e) {
        setError(e.message)
      } finally {
        setBusy(false)
      }
    },
  }), [reload, save, sample])

  return { data, today, loading, error, busy, sample, actions }
}
