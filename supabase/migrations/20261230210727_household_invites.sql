-- Household board: invite a person by email so their first Google sign-in is recognised.
--
-- hh_members is keyed by user id, and a person has no user id until they first sign in.
-- An invite holds their email until then. hh_claim_membership() turns it into a member row.
--
-- The claim is deliberately narrow. It only succeeds when ALL of these are true:
--   * the caller signed in with Google, and Google says that email is verified
--   * that Google email matches an invite
--   * the account has no password (so an account someone pre-made with the invited email
--     and a password can never be turned into a member, even after Google is linked to it)
-- Anything else returns false and the person sees "not part of this household".

create table if not exists public.hh_invites (
  email text primary key check (email = lower(email)),
  display_name text not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);

-- RLS on with no policies, like hh_items: only the function below reads it.
alter table public.hh_invites enable row level security;
revoke all on public.hh_invites from anon, authenticated;

create or replace function public.hh_claim_membership()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  g_email text;
  inv public.hh_invites%rowtype;
begin
  if uid is null then return false; end if;
  if exists (select 1 from public.hh_members where user_id = uid) then return true; end if;

  select lower(i.identity_data->>'email') into g_email
  from auth.identities i
  join auth.users u on u.id = i.user_id
  where i.user_id = uid
    and i.provider = 'google'
    and coalesce((i.identity_data->>'email_verified')::boolean, false)
    and coalesce(u.encrypted_password, '') = ''
  limit 1;
  if g_email is null then return false; end if;

  select * into inv from public.hh_invites where email = g_email;
  if not found then return false; end if;

  insert into public.hh_members (user_id, display_name) values (uid, inv.display_name)
  on conflict (user_id) do nothing;
  update public.hh_invites set claimed_at = now() where email = g_email;
  return true;
end
$$;

revoke all on function public.hh_claim_membership() from public, anon;
grant execute on function public.hh_claim_membership() to authenticated;
