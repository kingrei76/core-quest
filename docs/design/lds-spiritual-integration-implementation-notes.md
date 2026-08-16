# LDS spiritual integration — implementation notes

Branch: `claude/lds-spiritual-integration-gj1bjt` · Session date: 2026-08-16

Brings Matt's spiritual life to the forefront of CORE Quest: a built-in Faith
category, a covenant-path quest pack, faith challenges, a faith achievement
track, Sabbath mode, and a `sunday_briefing` MCP tool so Claude can act as
ward-clerk / ministering secretary.

## What shipped

| Piece | Where |
| --- | --- |
| `faith` built-in category (→ wisdom stat) | `src/config/constants.js`, `--color-faith` in `src/styles/tokens.css` |
| Discipleship quest pack (8 recurring practices) + one-tap seeder | `src/config/discipleship.js`, `src/components/character/DiscipleshipPack.jsx` (on CharacterPage) |
| Faith challenge templates (`daily-bookends`, `weekly-feast`) | `src/utils/challenges.js` |
| Faith achievement track (Seed of Faith → Press Forward) + per-category streak | `src/config/achievements.js`, `categoryStreak()` in `src/hooks/useAchievements.js` |
| Sabbath mode (Sunday banner + faith/relationships-first ordering) | `src/utils/sabbath.js` (+ test), `src/components/quests/SabbathBanner.jsx`, wired in `QuestsPage.jsx` |
| `sunday_briefing` MCP tool + spiritual digest query | `mcp-server/src/server.js`, `getSpiritualDigest()`/`sundayStr()` in `mcp-server/src/supabase.js` (+ tests) |

No schema changes — everything rides on existing tables (`quests.category` has
no CHECK constraint since Phase 5.3, so `'faith'` needs no migration).
No game/combat side-effects — the MCP track stays XP-free by design.

## Design principles (tonal guardrails)

- **Commemorate, don't compensate.** Sacred quests carry symbolic XP
  (trivial/easy for daily practices); streaks + achievements carry the reward
  weight. Don't raise faith XP values to "help".
- **Claude is a fellow servant, never the divine voice.** The `sunday_briefing`
  tool speaks as a ward clerk. If/when the weekly check-in
  (`docs/design/weekly-checkin.md`) is re-aimed at spiritual content, its voice
  must diverge from the "Higher Being speaks" option — the game's fictional
  entity stays out of real worship content.
- **Invitation, not automation.** `sunday_briefing`'s description tells Claude
  to prefer `auto_approve=false` when proposing spiritual tasks — commitments
  of faith should be consented to through the existing approval flow.
- **Sabbath mode is presentational only.** Nothing is hidden or blocked on
  Sunday; spiritual quests just surface first. Due-date urgency still wins.

## Deviations

1. **Quest pack is a built-in category + seeder card, not the "zero-code via
   live UI" option** from the brainstorm. A web session can't click the
   deployed app, and the challenge templates need a *built-in* key anyway
   (`fillDynamic` only reads built-in `CATEGORIES`). Reversible: the category
   is one line; seeded quests are ordinary rows Matt can edit/delete.
2. **"Iron Rod = 30-day scripture streak" widened to a faith-category streak.**
   There is no per-quest-type tracking; title-matching completions would be
   fragile. Any faith quest keeps the streak alive — doctrinally fine (daily
   devotion, not just reading).
3. **Sabbath "de-emphasize worldly categories" downgraded to ordering + banner.**
   Dimming or folding worldly quests risks Matt missing something genuinely
   due on a Sunday. Smallest-blast-radius version shipped; a quieter Sunday
   palette can layer on later if wanted.
4. **"True Minister" (12 ministering months) achievement dropped** for the same
   no-per-type-data reason. Ministering recency is surfaced in
   `sunday_briefing` instead, via `ilike '%minister%'` title match.
5. **Ministering/temple recency in the digest is title-matched** (`%minister%`,
   `%temple%`). The pack's titles contain those words; if Matt renames them,
   the digest quietly reports "no record". Flagged here rather than adding a
   quest-type column.
6. **Faith streak counts back from today *or yesterday*** (same "streak still
   alive" convention as `calculateStreak` in `src/utils/streak.js`), computed
   from `xp_events.earned_at` in local time.

## Verification

- `npm test` — 130/130 green (includes new `sabbath.test.js` and two
  `sunday_briefing` tests; `supabase.js` mock extended with
  `getSpiritualDigest`/`sundayStr`).
- `npm run lint` — 53 pre-existing problems before and after; no new issues in
  touched files (the `useAchievements.js` flag is the repo-wide
  fetch-in-effect pattern, pre-existing).
- `npm run build` — clean (PWA precache builds).

## Follow-ups (not in this branch)

- CFM study companion notes (`#cfm` tag + `save_note` MCP tool) — layers on
  `sunday_briefing`.
- General Conference season event (biannual challenge window).
- Scripture-journal companion — first in-app Claude API call (new Edge
  Function + `ANTHROPIC_API_KEY` secret via local CLI handoff).
- Sunday check-in re-aim of `weekly-checkin.md` (voice: fellow disciple).
