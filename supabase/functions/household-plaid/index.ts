// Supabase Edge Function: household-plaid
// The only place that talks to Plaid for the household board (/household), and the only code
// that can read a bank login's access token.
//
// Read-only: nothing here can move money. It asks Plaid for accounts, balances and transactions.
//
// Caller: a signed-in household member (their Supabase session JWT). Anyone else gets 403.
// Body: { action, ... }
//   link_token   { item_id? }                 -> { link_token }   item_id = "sign in again" for that login
//   exchange     { public_token, institution } -> { ok }           stores the new login, then syncs it
//   reconnected  { item_id }                  -> { ok }           marks a login healthy again, then syncs
//   sync         {}                           -> { ok, synced }   pulls new/changed/removed transactions
//
// Secrets (set with `supabase secrets set`, never in code or chat):
//   PLAID_CLIENT_ID, PLAID_SECRET
//   PLAID_ENV            'sandbox' | 'production' (default sandbox)
//   HH_TOKEN_KEY         any long random string; encrypts access tokens at rest
//   PLAID_REDIRECT_URI   optional; needed for banks that sign in on their own site
//   HH_CLIENT_NAME       optional; the app name shown in Plaid's window (default "Household")

import { createClient } from 'jsr:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })

const PLAID_HOSTS: Record<string, string> = {
  sandbox: 'https://sandbox.plaid.com',
  production: 'https://production.plaid.com',
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } })

class PlaidError extends Error {
  constructor(message: string, public code: string | null) {
    super(message)
  }
}

async function plaid<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const client_id = Deno.env.get('PLAID_CLIENT_ID')
  const secret = Deno.env.get('PLAID_SECRET')
  const host = PLAID_HOSTS[(Deno.env.get('PLAID_ENV') ?? 'sandbox').toLowerCase()]
  if (!client_id || !secret || !host) throw new PlaidError('The bank connection is not set up yet (Plaid keys are missing).', 'NOT_CONFIGURED')
  const res = await fetch(`${host}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id, secret, ...body }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error(`Plaid ${path} failed`, res.status, data?.error_code)
    throw new PlaidError(data?.display_message || data?.error_message || `The bank service returned an error (${res.status}).`, data?.error_code ?? null)
  }
  return data as T
}

// ── token encryption (AES-256-GCM) ───────────────────────────────────────────
async function tokenKey(): Promise<CryptoKey> {
  const secret = Deno.env.get('HH_TOKEN_KEY')
  if (!secret || secret.length < 24) throw new Error('HH_TOKEN_KEY is missing or too short.')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`household-plaid:${secret}`))
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function encrypt(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await tokenKey(), new TextEncoder().encode(plain)))
  return `${b64(iv)}.${b64(cipher)}`
}
async function decrypt(stored: string): Promise<string> {
  const [iv, cipher] = stored.split('.')
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await tokenKey(), unb64(cipher))
  return new TextDecoder().decode(plain)
}

// ── sync ─────────────────────────────────────────────────────────────────────
type Item = { id: number; item_id: string; access_token_enc: string; institution_name: string | null; sync_cursor: string | null }
// deno-lint-ignore no-explicit-any
type PlaidTxn = any

const txnRow = (t: PlaidTxn) => ({
  transaction_id: t.transaction_id,
  account_id: t.account_id,
  posted_date: t.date,
  amount: t.amount,
  name: t.name ?? null,
  merchant_name: t.merchant_name ?? null,
  // The bank's own full line; `name` is tidied down to the store and loses which card was used.
  original_description: t.original_description ?? null,
  account_owner: t.account_owner ?? null,
  pending: Boolean(t.pending),
  pfc_primary: t.personal_finance_category?.primary ?? null,
  pfc_detailed: t.personal_finance_category?.detailed ?? null,
  removed_at: null,
  updated_at: new Date().toISOString(),
})

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data
}

async function syncItem(item: Item): Promise<number> {
  const access_token = await decrypt(item.access_token_enc)
  const now = new Date().toISOString()
  try {
    // deno-lint-ignore no-explicit-any
    const acc = await plaid<{ accounts: any[] }>('/accounts/get', { access_token })
    // `owner` (whose account it is) is a person's label, so it is left out and never overwritten.
    await must(admin.from('hh_accounts').upsert(acc.accounts.map((a) => ({
      account_id: a.account_id,
      item_pk: item.id,
      name: a.name,
      official_name: a.official_name ?? null,
      mask: a.mask ?? null,
      type: a.type ?? null,
      subtype: a.subtype ?? null,
      current_balance: a.balances?.current ?? null,
      available_balance: a.balances?.available ?? null,
      institution_name: item.institution_name,
      item_status: 'active',
      last_synced_at: now,
    }))))

    let cursor = item.sync_cursor
    let changed = 0
    for (let page = 0; page < 60; page++) {
      const r = await plaid<{ added: PlaidTxn[]; modified: PlaidTxn[]; removed: { transaction_id: string }[]; next_cursor: string; has_more: boolean }>(
        '/transactions/sync', { access_token, count: 500, options: { include_original_description: true }, ...(cursor ? { cursor } : {}) })
      const rows = [...r.added, ...r.modified]
      // `category` (a person's pick) is not in txnRow, so an update from the bank never wipes it.
      if (rows.length) await must(admin.from('hh_transactions').upsert(rows.map(txnRow)))
      // A pending purchase becomes a new row when it posts; carry the person's category across.
      for (const t of r.added.filter((x) => x.pending_transaction_id)) {
        const old = await must(admin.from('hh_transactions').select('category').eq('transaction_id', t.pending_transaction_id).maybeSingle())
        if (old?.category) await must(admin.from('hh_transactions').update({ category: old.category }).eq('transaction_id', t.transaction_id).is('category', null))
      }
      if (r.removed.length) {
        await must(admin.from('hh_transactions').update({ removed_at: now }).in('transaction_id', r.removed.map((x) => x.transaction_id)))
      }
      changed += rows.length + r.removed.length
      cursor = r.next_cursor
      if (!r.has_more) break
    }
    await must(admin.from('hh_items').update({ sync_cursor: cursor, last_synced_at: now, status: 'active', last_error: null }).eq('id', item.id))
    return changed
  } catch (e) {
    const code = e instanceof PlaidError ? e.code : null
    const status = code === 'ITEM_LOGIN_REQUIRED' || code === 'PENDING_EXPIRATION' ? 'needs_reconnect' : 'error'
    await admin.from('hh_items').update({ status, last_error: String((e as Error).message).slice(0, 500) }).eq('id', item.id)
    await admin.from('hh_accounts').update({ item_status: status }).eq('item_pk', item.id)
    throw e
  }
}

// ── request handling ─────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (!token) return json({ error: 'Please sign in.' }, 401)
  const { data: who, error: whoErr } = await admin.auth.getUser(token)
  if (whoErr || !who?.user) return json({ error: 'Please sign in again.' }, 401)
  const { data: member } = await admin.from('hh_members').select('user_id').eq('user_id', who.user.id).maybeSingle()
  if (!member) return json({ error: "This sign-in isn't part of this household." }, 403)

  let body: Record<string, unknown> = {}
  try { body = await req.json() } catch { /* empty body is fine for some actions */ }

  try {
    switch (body.action) {
      case 'link_token': {
        const base: Record<string, unknown> = {
          user: { client_user_id: who.user.id },
          client_name: Deno.env.get('HH_CLIENT_NAME') ?? 'Household',
          language: 'en',
          country_codes: ['US'],
        }
        const redirect = Deno.env.get('PLAID_REDIRECT_URI')
        if (redirect) base.redirect_uri = redirect
        if (body.item_id != null) {
          const item = await must(admin.from('hh_items').select('access_token_enc').eq('id', Number(body.item_id)).maybeSingle())
          if (!item) return json({ error: 'That bank login was not found.' }, 404)
          base.access_token = await decrypt(item.access_token_enc)
        } else {
          base.products = ['transactions']
          base.transactions = { days_requested: 180 }
        }
        const r = await plaid<{ link_token: string }>('/link/token/create', base)
        return json({ link_token: r.link_token })
      }

      case 'exchange': {
        if (typeof body.public_token !== 'string') return json({ error: 'public_token is required' }, 400)
        const inst = (body.institution ?? null) as { institution_id?: string; name?: string } | null
        const ex = await plaid<{ access_token: string; item_id: string }>('/item/public_token/exchange', { public_token: body.public_token })
        const item = await must(admin.from('hh_items').upsert({
          item_id: ex.item_id,
          access_token_enc: await encrypt(ex.access_token),
          institution_id: inst?.institution_id ?? null,
          institution_name: inst?.name ?? null,
          status: 'active',
          added_by: who.user.id,
        }, { onConflict: 'item_id' }).select('id, item_id, access_token_enc, institution_name, sync_cursor').single())
        // The first pull can be empty for a minute while the bank prepares history; that's fine.
        await syncItem(item as Item).catch((e) => console.error('first sync failed', (e as Error).message))
        return json({ ok: true })
      }

      case 'reconnected': {
        const item = await must(admin.from('hh_items').select('id, item_id, access_token_enc, institution_name, sync_cursor').eq('id', Number(body.item_id)).maybeSingle())
        if (!item) return json({ error: 'That bank login was not found.' }, 404)
        await syncItem(item as Item)
        return json({ ok: true })
      }

      case 'sync': {
        const items = await must(admin.from('hh_items').select('id, item_id, access_token_enc, institution_name, sync_cursor').in('status', ['active', 'error']))
        let synced = 0
        const problems: string[] = []
        for (const item of (items ?? []) as Item[]) {
          try { synced += await syncItem(item) } catch (e) { problems.push(`${item.institution_name ?? 'A bank'}: ${(e as Error).message}`) }
        }
        return json({ ok: problems.length === 0, synced, problems })
      }

      default:
        return json({ error: 'unknown action' }, 400)
    }
  } catch (e) {
    console.error('household-plaid', body.action, (e as Error).message)
    return json({ error: (e as Error).message }, e instanceof PlaidError ? 502 : 500)
  }
})
