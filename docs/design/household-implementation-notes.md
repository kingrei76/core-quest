# Household board: implementation notes

**Status:** Built, not done. Now called Team MLP, in mint green. The four tabs are live as a demo, the database tables are in, and the bank function is switched on. Its own address is live at `team-mlp.vercel.app`. The Plaid keys are in (Dec 30). Still needed: connecting a first real bank, and Mookie's sign-in.

**Try the demo:** open `core-quest.vercel.app/household?sample=1` in your phone's browser.

## What this is

A private money board for Matt and Mookie, saved to each phone as its own app with its own web address. Four tabs: Overview, Recurring, Categorize, Long view and goals. Built inside the Core Quest project so it reuses Core Quest's database, sign-in and hosting.

## Finish line

1. On a phone-sized screen, all four tabs open and match the mockups. *Passed on my side (screenshots of the running app). The live demo address answers, but I have not looked at it on a real phone.*
2. The Overview numbers add up from the purchase list underneath. *Passed: 16 automated checks on the sample month.*
3. Sorting a purchase removes it from "To sort", updates the totals, and remembers the store. *Passed: automated check, and clicked through in the running app (3 to sort became 2, Groceries went from $400 to $612).*
4. Only the people listed get in; anyone else is refused. *Passed at the database: Matt's sign-in sees the data, a second signed-in account sees nothing and cannot add anything, signed-out is blocked, and the bank-login table is closed to everyone in the app. The bank function also refuses callers who are not signed in. Not yet checked by signing in on a phone.*
5. A real bank connects through Plaid at its own web address, saved to a phone. *Not checked. Needs the separate address and the Plaid keys.*

## Decisions

- **Name and colour:** Team MLP, mint green (Matt, Dec 30). Icon is "TEAM MLP" in dark green on mint.
- **Built in Core Quest** (Matt, Dec 29). Code lives in `src/household/`. Its data sits in Core Quest's database in tables that start with `hh_`.
- **Its own web address** comes from a second small site built from the same code that shows only Household. Needs Matt's OK to create.
- **Plaid:** reuse the existing Plaid account (Matt, Dec 29). Matt adds the keys himself; they are never pasted into chat or code.
- **First pass is minimal:** no budget per category, no Matt / Mookie / Shared split, no search, no alerts, no computer layout.
- **How "heading for" is worked out:** spent so far, plus bills still to come, plus everyday spending per day so far times the days left. Recurring bills are kept out of the daily pace so a mortgage on the 1st does not inflate it.
- **How a repeating charge is spotted:** same store, about once a month, around the same day. Two months is enough when the amount barely moves; three months also catches bills that vary, like power.
- **Categories:** what a person picked wins, then a remembered store, then the bank's own first guess. Stores that sell everything (Amazon, Costco) and Venmo-style payments are never guessed; they go to "To sort".

## Deviations from the mockups

- **Sign-in is email and password, not Google.** Core Quest already signs in this way and it is known to work for home-screen apps on iPhone, where Google sign-in tends to bounce out to the browser. Conservative choice; can be revisited.
- **Sample month uses Dec 17 as "today"** and slightly different numbers from the pictures, because the numbers are now worked out from a purchase list instead of typed in.

## Left out for now

- Background refresh. The board refreshes from the bank when opened or when Refresh is tapped.
- Paying or moving money. Everything is read-only.

## What exists now

- Screens and maths: `src/household/` (tests in `src/household/logic/money.test.js`).
- Database tables: applied Dec 30 (`supabase/migrations/20261230065731_household_board.sql`). Matt's Core Quest sign-in is on the member list.
- Bank connection: `household-plaid` function is deployed. Read-only. The five settings it needs were saved Dec 30: Matt entered the Plaid Client ID and secret himself; Claude set production, the Team MLP name and a generated scrambling key. Not yet proven with a real bank.
- The separate address: `team-mlp.vercel.app`, added to the Core Quest site on Dec 30 (Matt signed in to Vercel, Claude added it in his browser). Checked in a real browser: it opens straight to the Team MLP sign-in, with the Team MLP name, mint icon and its own app file, and no Core Quest anywhere on the page.
- Known small gap: before the page finishes loading, its raw file still carries the Core Quest name. A link preview that doesn't run the page (for example when the link is texted) may show "CORE Quest". Not fixed yet.

## Deviation: how the second site is made

My Vercel connection was refused when creating a second project. The conservative alternative is a second web address on the existing project, with the app deciding what to show from the address it was opened at. Same result for Matt (own link, own icon, no Core Quest in sight), one less thing to maintain. Matt approved it and the address was added Dec 30.

## Waiting on Matt

- Connect a first real bank, on the computer, as the final check.
- Mookie's email for her sign-in.
