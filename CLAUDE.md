# CORE Quest

RPG-themed task PWA. React 19 + Vite + Supabase (Postgres + Auth + Realtime + Edge Functions) + vite-plugin-pwa, deployed on Vercel.

## When to update this file

Add an entry whenever you discover a non-obvious convention, gotcha, or invariant that future Claude (or future-you in a new session) would benefit from knowing on session start. Don't pad it with stuff a smart reader can figure out from the code.

## Conventions

- **Branch**: develop on whatever branch the current task description specifies (most recent: `claude/continue-work-ndzl4`).
- **Deploy-as-test workflow**: this is a personal app — the user is the only user. The user does NOT routinely run `npm run dev` locally; instead, the testing surface IS the deployed Vercel app at `core-quest.vercel.app`. When a feature branch is ready to verify, **merge it into `main` and push** — Vercel auto-deploys main and the user reviews on the live URL. Don't insist on local-server testing; don't ask the user to run terminal commands when a merge-to-main accomplishes the same thing. Direct pushes to `main` are explicitly OK for this project, including for prototype / spike work, because there are no external users to break.
- **Realtime channels**: every list hook (`useQuests`, `useNotes`, etc.) must use `useId()` to namespace its Supabase channel name, otherwise multiple components mounting the same hook collide on `postgres_changes`. See `1f49491` for the original fix.
- **Auth**: email + password is primary; OTP code is fallback. Never re-add `emailRedirectTo` to `signInWithOtp` — that breaks iOS PWA login (link opens in Safari, not the home-screen app).
- **Reminders**: timestamps written by the frontend must use `new Date('YYYY-MM-DDTHH:mm').toISOString()` so they include the user's UTC offset. The Edge Function compares against `now()` in UTC.
- **Categories**: built-in categories live in `src/config/constants.js` `CATEGORIES`; custom user categories live in `user_categories`. Read the merged list via `useCategories().visible`. Don't lookup `CATEGORIES[quest.category]` directly — use `useCategories().lookup[quest.category]` so user-defined keys resolve.
- **Difficulty rank** for sort: `{ trivial: 0, easy: 1, medium: 2, hard: 3, epic: 4, legendary: 5 }`. Defined in `src/utils/challenges.js`; if you need it elsewhere, inline the constant rather than restructuring that file.

## Working style — how to approach non-trivial work

Meta-principles behind the `.claude/` skills. These apply **even when no skill fires** — they're the durable working method, captured in prose (not pinned to any model) so they survive a model swap.

- **Explore cheaply and in parallel before committing.** On unfamiliar work, do a blindspot pass first (`.claude/agents/blindspot-pass.md`); generate several *divergent* directions (`brainstorm`) and throwaway HTML mocks (`prototype`, in `public/prototypes/`) before wiring anything real. Diverge before you converge.
- **Reference source, not memory.** Point at the file / line / commit / doc that is the real source of truth (e.g. cite `1f49491` for the realtime fix, the migration file for a schema fact). If you can't cite it, flag it as an assumption to verify.
- **Deviate conservatively, and log it.** When reality contradicts the plan, pick the smallest-blast-radius reversible option, record it under "Deviations" in the feature's `docs/design/<feature>-implementation-notes.md`, and keep going. Escalate (`interview`, one question at a time) only when the conservative choice is itself architecture-changing.
- **Verify before merge.** A green automated check is not proof — see the checker's known UTC/env blind spot (`automation/charters/work-checker.md`). End substantial sessions with a what-changed report + quiz the user passes before merge (`quiz`).
- **Mechanism:** these live as skills/subagents under `.claude/`. Prefer invoking them — `deliberate-build` orchestrates the whole chain and says which stages to skip for small tasks — over improvising a workflow.

## Server-change handoff (LOCAL CLAUDE)

This project's backend lives in Supabase (database + Edge Functions). The **local** Claude Code on the user's Mac has a fully linked Supabase CLI (`supabase projects list` shows Core Quest linked). Schema migrations now live in `supabase/migrations/<timestamp>_<name>.sql` and apply via `supabase db push --linked` — no more dashboard copy-paste.

**When you make a schema change locally, do this end-to-end yourself:**

1. Create a migration: `supabase/migrations/$(date +%Y%m%d%H%M%S)_<short_name>.sql` with the SQL (use `IF NOT EXISTS` / `DROP POLICY IF EXISTS` for idempotency where possible).
2. Apply: `supabase db push --linked`. If it complains about phantom remote entries, run `supabase migration repair --linked --status reverted <ids>` first.
3. Verify: `supabase db dump --linked --schema public --data-only=false | grep <new_column_or_table>`.
4. Commit the migration file along with the code changes that depend on it.

For **Edge Function** changes: `supabase functions deploy <name> --linked`.
For **secrets** changes: never paste secret values into chat or commits; instruct the user to set them via `supabase secrets set <NAME>=<value>` themselves.

**Web Claude (chat.anthropic.com, claude.ai/code) is the exception** — that environment can't reach Supabase. If a web session needs to deliver a schema change, it should write the migration file, commit + push, then end its message with a "Local CLI handoff" block telling the user to pull and run `supabase db push --linked` from their Mac.

## Schema history note

Pre-2026-05-10 schema lives in `supabase-schema.sql` — an append-only reference file that the user used to copy into the Supabase dashboard manually. As of `20260510175653_phase_6_4_combat_mvp.sql`, all new schema changes go in `supabase/migrations/`. `supabase-schema.sql` is preserved as a historical record of state-before-migrations; new sections should not be appended unless you specifically want a human-readable snapshot of recent changes alongside the proper migration.

## Critical files

- `src/config/constants.js` — `DIFFICULTIES`, `CATEGORIES`, `RECURRENCES`, `STREAK_BONUSES`, `TITLES`, `STATS`
- `src/utils/rpg.js` — `xpForLevel`, `calculateLevel`, `levelProgress`, `getQuestXP`, `maxHP`/`maxMP`, `getStreakBonus`, `getCategoryStat`
- `src/utils/recurrence.js` — `isRecurring`, `nextDueDate`, `nextReminderAt`, `recurrenceOptions`
- `src/utils/challenges.js` — `DIFFICULTY_RANK`, period helpers, `questMatchesChallenge`
- `src/utils/streak.js` — `calculateStreak`
- `src/utils/push.js` — Web Push subscribe/unsubscribe helpers
- `src/contexts/CharacterContext.jsx` — `useCharacter` exposes profile, stats, level, currentHp/Mp + hpMax/mpMax
- `src/hooks/*` — one hook per concept; all use `useId()` for realtime channels
- `src/sw.js` — custom service worker (push handler + workbox precache); registered via `injectManifest` in `vite.config.js`
- `supabase-schema.sql` — append-only schema reference, sectioned by phase
- `supabase/functions/dispatch-reminders/` — cron-triggered Web Push dispatcher
- `supabase/functions/import-from-device/` — token-auth endpoint for iPhone Shortcut imports

## Known gotchas

- **iOS Web Push only works for installed PWAs** in standalone mode (iOS 16.4+). If a user's notifications aren't arriving, first check that they re-installed via Safari → Add to Home Screen *after* the most recent service-worker change.
- **VAPID public key lives in three places** and must match in all of them: `.env` (local), Vercel env vars (deployed frontend), Supabase secrets (Edge Function). Mismatch is silent — pushes succeed but never deliver.
- **`emailRedirectTo` on Supabase OTP signin breaks iOS PWA auth.** Do not re-add.
- **Releases reach phones through an Update now bar** (`src/updates.js`, `src/UpdatePrompt.jsx`, mounted in `src/main.jsx` for every route). A newly downloaded service worker asks open pages `CAN_PROMPT`; if a page answers it waits for the tap (`SKIP_WAITING`), and if none can (a page from an older release) it calls `skipWaiting()` itself. The page reloads once on `controllerchange`. Before Dec 30, 2026 nothing ever sent `SKIP_WAITING`, so phones stayed on the previous release until every tab was closed. Keep all three parts. The board's settings show the build time (`__BUILD_TIME__` from `vite.config.js`) and a Check for updates button.
- **`vite-plugin-pwa` strategy is `injectManifest`** (not `generateSW`). The custom service worker at `src/sw.js` must reference the manifest as `self.__WB_MANIFEST` exactly — it's a literal string replacement.
- **Quest category CHECK constraint was dropped in Phase 5.3** so user-defined categories work. Do not re-add it.
- **Stats charts** use `recharts`, which depends on `react-is`. Both are pinned. Don't accidentally remove either.

## Phases shipped

- 2.1 Recurring quests · 2.2 Quest edit/delete · 2.3 Failed/abandoned + swipe · 2.4 History timeline
- 3.1 Push subscription infra · 3.2 Reminder dispatcher Edge Function · 3.3 Notifications toggle UI
- 4.1 HP/MP combat loop · 4.2 Boss + sub-quests · 4.3 Daily/weekly challenges · 4.4 Achievements
- 5.1 Onboarding · 5.2 Note tags + quest links · 5.3 Custom categories · 5.4 Stats charts
- iPhone reminder auto-import
- **Task-management hub (most recent)** — Claude gathers/proposes/approves/reminds on tasks via an MCP server (`mcp-server/`). See `docs/design/claude-task-management.md`.

## Task-management track (game-parked)

A standalone task-manager built on the existing quest infra, kept separate from the game layer:

- **`quests.approval_status`** (`proposed`|`approved`|`rejected`, default `approved`): Claude-created tasks start `proposed` and are hidden from the board (shown in a "Pending approval" section) until Matt approves; **only `approved` tasks fire reminders**. Don't surface `proposed`/`rejected` in normal quest views.
- **`mcp-server/`** is a single-tenant MCP server (Node, stateless Streamable-HTTP) deployed on **Vercel** as serverless functions (`mcp-server/api/`), pinned to Matt's uid. Hosted on Vercel — **not Render** — to stay on the two platforms this project already uses (Vercel + Supabase); the endpoint is stateless (fresh server+transport per request) so it needs no persistent process. `src/index.js` (Express `app.listen`) is local-dev only; prod requests go `api/mcp.js` → `src/handler.js`. It has **no game logic** — completing a task there awards no XP. The game (XP/AP/combat) is **parked** until task management is proven; don't wire game side-effects into this track.
- **Connector auth = OAuth.** Claude's custom-connector UI **requires OAuth** (it can't send a header or path secret — those fail with "Couldn't register with the sign-in service"). The server implements a minimal stateless OAuth 2.1 layer (`src/oauth.js` + `api/oauth.js` + `.well-known` rewrites in `vercel.json`): 401-with-`WWW-Authenticate` → protected-resource/auth-server metadata → DCR `/register` → `/authorize` (a **password gate where the password == `MCP_SHARED_SECRET`**) → `/token` (PKCE S256). Codes/tokens are HMAC-signed blobs keyed by `MCP_SHARED_SECRET` (no store). Connector URL is the **plain** `https://<host>/mcp` (not `/mcp/<secret>`). The path-secret/`x-mcp-key`/`?key=` forms still work for curl + Claude Code CLI. The earlier path-secret-only approach did **not** work — the app demands OAuth regardless of URL form.
- **`dispatch-reminders` previously errored** — it referenced `quests.last_reminded_at`, which didn't exist until the `20260601000000` migration added it. The dispatcher now also filters `approval_status='approved'`.
- Provenance: Claude-written tasks stamp `external_source` + `metadata.created_by='claude'`; actions are logged to `public.claude_actions`.
- **Slack interactive approvals**: when `SLACK_BOT_TOKEN` + `SLACK_APPROVAL_CHANNEL` are set on the mcp-server, `propose_task` also posts an Approve/Reject Block Kit card; tapping a button hits `POST /slack/interactivity` (`mcp-server/api/slack-interactivity.js`), verified via `SLACK_SIGNING_SECRET`, which flips `approval_status` through the same `updateTask` path the app uses (`payload.via='slack'` in `claude_actions`). The webhook **must** read the raw body (`bodyParser:false` + manual stream buffer) — Slack signature verification needs exact bytes, so don't let Vercel pre-parse it. All three Slack env vars absent ⇒ feature is a no-op and `propose_task` still works. Setup steps in `mcp-server/README.md`.

## Book-club read-throughs (`/cradle`)

Public, no-login page (like `/bark-to-boat`) for Matt's book club. Series-aware: `club_series` → `club_books` / `club_members` / `club_entries` / `club_quotes` (migration `20261202014546_club_read_through.sql`). Cradle is the first series; a new series = new `club_series` row + its books + a route passing `seriesId`.

- **Book levels are a secret.** `club_books` has RLS with **no anon policy** on purpose; the page reads it only via the `club_books_view()` RPC, which blanks `level` + `colors` until `revealed_at` is set. Never add an anon SELECT policy on `club_books` or return `level` elsewhere.
- **Reveals are sticky and server-side**: a trigger on `club_members` sets `revealed_at` once every member's `current_idx` is past that book. `current_idx` = book being read; = book count when the series is done.
- **Write-yours-first rule** (Matt's choice): others' survey answers, ratings and quotes for a book are hidden in Quotes + Club night until the viewer has written their own entry or quote for that book (`wrote()` in ReadThroughPage). Client-side only; it prevents swaying opinions, it isn't a secret like the levels.
- **Reading notes** (`club_notes`, migration `20261202032143`): many per member per book, written mid-read without advancing `current_idx`. Shown to the writer on the Reading notes tab + while filling the finish survey; shown to others only on Club night (revealed books, same write-yours-first gate).
- Identity is "pick your name" stored in localStorage (`club-me-<series>`); reveal pop-ups track seen books per device (`club-seen-<series>`).
- **Second club: Atomic Habits at `/atomic-habits`** (migration `20261221200000`): one book split into six sections (rows in `club_books`), its own members. Per-club wording, colors and theme live in `src/components/club/clubConfig.js`; Cradle's text there must stay unchanged. Its extra survey answer `club_entries.habit` ("the habit I'm going to try") is shown to others only on Club night, which only lists sections the whole group has finished, so habits stay sealed until everyone finishes. Atomic Habits uses the `.club.light` theme.
- That migration was applied with `supabase db query --linked -f` (plus a row in `supabase_migrations.schema_migrations`) because `db push` refused over 14 remote-only migration entries. We did NOT mark those `reverted`, since that could make a later push re-run them.
- Approved design: `public/prototypes/cradle-club.html`. Page: `src/components/club/ReadThroughPage.jsx` (CSS scoped under `.club`), hook `src/hooks/useBookClub.js`.

## Household board (`/household`)

Private money page for Matt and Mookie: four tabs (Overview, Recurring, Categorize, Long view and goals). Self-contained in `src/household/`, CSS scoped under `.hh`, its own sign-in gate; it shares nothing with the game or quests. Notes: `docs/design/household-implementation-notes.md`.

- **`?sample=1` is the demo**: made-up data from `src/household/sampleData.js`, no sign-in, nothing saved. The tests use the same data, so changing it changes test numbers.
- **All the maths is in `src/household/logic/money.js`** (pure functions, "today" always passed in). Amounts follow Plaid's sign: positive = money out.
- **Money in from a business is income** (`payerOf` in `money.js`), whatever Plaid labelled it: a real $6,000 owner payment arrived tagged as a phone bill. `kindOf` also needs `account_type` on each transaction (added when data loads) so card refunds count.
- **A purchase's category** = a person's pick (`hh_transactions.category`), else a remembered store rule, else a guess from Plaid's label. Never write a guess into `category`; that column means "a person chose this".
- **`hh_items` holds bank access tokens (encrypted) and has RLS on with no policies on purpose.** Only the `household-plaid` Edge Function reads it. Never add a policy or a view that exposes it.
- **Membership is `hh_members`.** Every other `hh_` policy goes through `hh_is_member()`. A new person is added by putting their email in `hh_invites` (SQL only, RLS on with no policies); their first **Google** sign-in then calls `hh_claim_membership()`, which only succeeds for a Google-verified email on an account with no password. Don't loosen those two checks: they are what stops someone pre-making an account with an invited email.
- **Google sign-in is for the household board only** (button in `src/household/HouseholdApp.jsx`). The Google app is project `team-mlp` in Matt's personal Google Cloud, in Testing mode with named test users, so a new person must be added both there and in `hh_invites`.
- **Look: "the briefing, night mode"** (chosen by Matt Dec 30, 2026 from five mockups in `public/prototypes/team-mlp-*.html`; `team-mlp-direction-e.html` is the reference). Deep green page, each tab opens with a plain serif sentence with the key figures highlighted, thin lines instead of boxes, whole dollars. Color carries meaning: mint = money in or good, sky = bills, violet = business, amber = needs a look, coral = behind. Don't reintroduce bordered cards or cents on the main screens.
- **Whose card:** two people carry cards on one credit-union account. `hh_transactions.original_description` (the bank's full line, requested with `include_original_description`) carries the card's last four; Plaid's tidy `name` usually drops it. `cardOf`/`sourceOf` in `money.js` turn that into "Matt's card", using `hh_settings.card_owners` (set in the board's settings). To re-pull everything from Plaid, set `hh_items.sync_cursor` to null; a person's `category` survives because the function never writes that column. The bank names the card on only some purchases (about a third of Jul to Nov 2026, most of Dec), so `guessStoreCards` fills in "Probably Matt's card" where two or more named purchases at a store all agree (right about 9 in 10 on real data; don't drop the "Probably" or loosen it to one purchase, which fell to 85%). A person can set a store by hand in a purchase's details (`hh_settings.store_cards`, keyed `account_id|merchant key`, `?` = don't guess). Order of trust in `whoseCard`: the bank's line, then the hand setting, then the guess.
- **An unexplained deposit is never assumed to be income** (`kindOf`). The Long view's month sheet (`monthDetail`) lists such deposits and a person can count one as income, which saves `category = 'Income'` on it. Card payments and moves between the household's own accounts are left out of both in and out.
- **The status-bar strip:** `html.hh-site` (set in `index.html` for the team-mlp address and when the board mounts) makes the page background and theme color the board's green; without it the strip behind the phone's clock shows CORE Quest navy.
- **Business expenses** (`BUSINESS` in `money.js`) are a category that `kindOf` returns as `'business'`, so they never count as spending. Marking one from the Categorize question does not remember the store; the recurring sheet's "This is a business expense" does (`setMerchantRule`). Reimbursements are not tracked yet.
- **The first page's bar is "Option A"** (Matt's pick Jan 1, 2027; `public/prototypes/team-mlp-bar-options.html`): the bar is the month's income, spending fills it, a white line is the target. `monthBar` in `money.js` gives every position; when the target or the projection runs past income the bar stretches and the part past income is striped. Don't go back to a bar scaled to the target.
- **The projection blends this month's pace with the usual pace** (`usualPace`: the middle of the last three months' non-bill spending per day). It leans on this month by day ÷ days in month. Used alone, this month's pace made the 1st of the month read "bills only".
- **Tithing** (`tithing` in `money.js`): owed = a tenth of the income counted in each month; paid = purchases in the `Tithing` category, which is still spending. A church donation is guessed as Tithing only when the bank labels it a donation. The counter on the first page is per calendar year, with last year's balance on a line under it.
- **Categories can be added and renamed** (`hh_settings.categories` = `{ added, renamed }`). A purchase always stores the category's original name; a rename only changes the label. Show a category with `view.lab(key)` and list them with `view.catList`, never the raw key or `CATEGORIES` directly.
- **Buckets, goals and a person are tags on a purchase** (`hh_transactions.bucket_id`, `goal_id`, `person`; table `hh_buckets`). Like `category` they are only written by a person (`actions.tagTxn`), and a tag never changes what the month counts. `personOf` works out who spent it: the person's own answer, then the card (`card_owners`), then the store guess, then `hh_accounts.owner` (Amex = Matt, Chase = Mookie). There is no who-spent-what screen on purpose.
- **A month opens as a statement** (`MonthSheet` + `monthDetail`): income, expenses by category, kept. Its lines must always add up to the month's "out", so it builds its own category list (a category whose refunds outweigh its spending shows as money back; `byCategory` drops those). A change made from the statement or a bucket applies to that one purchase unless the box is ticked (`oneOnly`).
- Shown to people as **Team MLP** (mint green on a dark green page). The code and tables still say "household"/`hh_`; don't rename them.
- **Two sites from one build:** `index.html` sets `window.__HOUSEHOLD__` when the address starts with `team-mlp`, and `src/main.jsx` then routes every path to the board and swaps the name, icon and manifest (`public/household/`). `VITE_APP=household` does the same at build time.
- Migration `20261230065731_household_board.sql` was applied and the `household-plaid` function deployed on Dec 30, 2026, both through the Supabase connector (the CLI wasn't on the path). Plaid secrets were set the same day (`PLAID_ENV=production`). `HH_TOKEN_KEY` must never be re-generated: it unlocks the stored bank tokens, and a new one forces every bank to be reconnected. The board's own address is `team-mlp.vercel.app`, a second domain on the `core-quest` Vercel project.

## Game design direction

CORE Quest is becoming a **modern-day portal RPG** where a team of specialists tackles real-life goals as monster-world dungeons. The full brief lives in `vision.md`. Key invariants for any session that touches gameplay-adjacent code:

- **Art direction:** modern HD-2D pixel art (Octopath Traveler / Sea of Stars references). Decided May 4, 2026.
- **Setting:** modern-day team at a home base; portals open into themed monster worlds.
- **Team model:** fixed small roster of 5 archetypes (Warrior / Mage / Rogue / Diplomat / Scholar). Each archetype maps to a quest category cluster.
- **Combat model:** action-point economy. Quests award AP to the matching archetype; user spends AP in on-demand combat from a portal screen. Combat is *manual*, not auto-resolve.
- **Orientation:** TBD (leaning portrait + letterboxed combat). Decided in the encounter spike — see `docs/encounter-spike.md`.
- **Roadmap:** `vision.md` § "Phase 6 — Visual + narrative overhaul" for the gated sequence (6.1 art lock-in → 6.2 spike → 6.3 schema migration → 6.4 combat MVP → ...).
- **Style bible:** `docs/design/style-bible.md` is the durable home for locked reference images, palette, sprite specs, prompt recipes. Populated during Phase 6.1 design sessions.
- **Design factory:** `design-factory/` is the AI-driven asset pipeline (PixelLab + Replicate + Aseprite via `pixel-mcp`). Spec YAMLs in `design-factory/archetypes/` and `design-factory/worlds/`. Pipeline scripts in `design-factory/pipelines/`. Read `design-factory/README.md` before generating new sprites — there's a one-time API-key setup. Plan-of-record: `~/.claude/plans/core-quest-what-we-ve-lexical-ember.md`.
- **Magic system:** `docs/design/magic-system.md` — 3-tier Jungian power set (Persona / Shadow / Integration). Only **Power 1 (Persona) ships in Phase 6.4**. Powers 2 and 3 are designed-on-paper but **deferred to Phase 7+**. Don't implement Shadow or Integration before then. Power 1 mechanics must stay **skin-agnostic** (modern-weapon variants are cosmetic, not code-forks).
- **Higher Being layer:** powers are granted by a bonded entity, not innate. Bond level scales with real-life quest engagement and gates Powers 2/3. Affects home-base art (the Higher Being's "presence" grows with bond). See magic-system doc.
- **Weekly check-in:** `docs/design/weekly-checkin.md` — post-sub-boss frank conversation via Claude API (Edge Function). Tone *ramps with Bond level*. Implementation deferred to Phase 6.7. When implementing, use prompt caching on the system prompt + character context block.

Don't re-litigate these in passing. If something needs to change, update `vision.md` first.
