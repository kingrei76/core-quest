# Household board: implementation notes

**Status:** Built, not done. Now called Team MLP, in mint green. The four tabs are live as a demo, the database tables are in, and the bank function is switched on. Its own address is live at `team-mlp.vercel.app`. The Plaid keys are in and Google sign-in is switched on (Dec 30). One bank is connected with six months of history. The new night "briefing" look is live. Still needed: Matt to look at it on his phone, reimbursement tracking for business expenses, and Mookie's first sign-in.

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

## Google sign-in (added Dec 30)

Matt asked for Google sign-in so Mookie never needs a password.

Finish line:

1. Matt taps Continue with Google and lands on his existing board. *Not checked. Needs Matt.*
2. Mookie does the same with her Gmail and lands on the same board, no password. *Not checked. Needs Mookie.*
3. A Google account that isn't on the list gets in nowhere and sees no data. *Passed in the database with test accounts that were then erased. Not tried with a real third Google account.*
4. It works from the home-screen icon on an iPhone. *Not checked. Needs a phone.*
5. Core Quest's own sign-in is unchanged. *Passed: only household files changed, and Core Quest still loads.*

What was set up:

- A Google sign-in app named Team MLP, under Matt's personal Gmail (Google Cloud project `team-mlp`). It is in Google's "Testing" mode with two allowed people, Matt and Mookie, so Google itself turns everyone else away.
- Google switched on in the Core Quest database's sign-in settings. Matt pasted the secret himself.
- `team-mlp.vercel.app` added to the database's allowed return addresses.
- A Continue with Google button on the Team MLP sign-in screen. Email and password stay underneath as the backup.
- An invited list (`hh_invites`) with Mookie's email. Her first Google sign-in becomes a membership through `hh_claim_membership()`.

Decisions:

- **Testing mode with two named people, not open to everyone.** It is an extra lock. The cost is a one-time Google screen saying the app isn't verified, where you tap Continue. To invite someone else later, they must be added in two places: Google's allowed people and the invited list.
- **An invite only works for a Google-only account.** If someone made an account with an invited email and a password, it can never become a member. This closes a way in that would otherwise depend on a database setting staying on.
- Google's screen says "continue to yatgxollnwplztbnrfjx.supabase.co". Hiding that needs a paid add-on; left as is.

## Bank connection: first error (Dec 30)

Matt's first try on his phone failed. The function's log showed Plaid rejecting the Client ID as badly formed: it had been saved run together with the secret. Matt re-saved it on its own, and the saved value now checks out as a clean 24-character ID. Not yet retried with a real bank.

## First pass over real bank data (Dec 30)

One bank is connected (three accounts, 194 transactions, the newest 30 days only). Running the app's own logic over it showed:

- A $6,000 transfer in from Matt's business had been tagged by the bank as a phone bill. The app read it as a $6,000 refund, which cut December spending by $6,000 and left it out of income.
- Two small refunds on the credit card were ignored because the stores have no category.
- No regular payments were found, because 30 days never shows a bill twice.
- Payments to two cards at other banks count as nothing, because those cards are not connected. Not fixed; Matt decides whether to connect them.

Changed:

- Money transferred in by a business counts as income, whatever the bank labelled it. Moving money between your own accounts still does not.
- Money back on a credit card comes off spending even when the store has no category.
- A business that sends fixed amounts by hand (one large monthly amount, a smaller one twice a month) is listed as separate regular income items, and the day is allowed to move.
- The board now asks the bank for anything new when it opens (at most every 15 minutes). Before, only the Refresh button did. This is what brings in the older months.

Checks:

1. December income on the real data rises by exactly $6,000 (to $17,774.22). *Passed.*
2. December spending on the real data becomes $14,132.56 (the $6,000 back in, two refunds off). *Passed.*
3. The regular income items appear on the Recurring tab. *Not checked on real data: needs the older months. Passed on test data shaped like the real lines.*
4. Subscriptions and the mortgage appear as regular payments. *Not checked: needs the older months.*

## Updates on the phone (Dec 30)

Matt's phone kept showing an old version: the app only switched to a new release once every tab was fully closed. Now a bar saying "A new version is ready" with an Update now button appears when a release has downloaded, and settings show which build is running plus a Check for updates button. A page too old to show the bar is updated automatically.

- Update now switches versions. *Passed in a real browser against two local builds.*
- An old page with no bar gets updated by itself. *Passed the same way.*
- It arrives on a real iPhone home-screen app. *Not checked. The next release is the test.*

## Regular payments against six months of real data (Dec 30)

The older months arrived (1,270 transactions back to July 3). The first run showed the regular income wildly overstated and the mortgage missing. Causes and fixes:

- Every bank-to-bank line starts with the same words, so a mortgage, a loan and a paycheck were treated as one merchant. They are now named and grouped by their company.
- The mortgage changed servicer in December. A bill that reappears next month for the same amount to the cent under another name now carries on as the same bill.
- A fixed monthly plan was hidden when the same company also charged odd amounts. It is now found.
- Pay from a job that ended in September was still expected. It is dropped after 45 days.
- A 7-cent dividend, a 32-cent charge and one store spelled two ways were listed. Gone.
- A transfer made by hand counts as received whichever day of the month it lands.

Result on the real data: 20 regular items, including the mortgage, the loan, utilities and both regular transfers from Matt's business. *Passed by reading the list against the raw transactions.*

Not fixed, for Matt to decide:

- Only one of the two $500 payments Matt described shows in this bank's feed.
- An insurance bill that lands on very different days each month is not found automatically; it can be added by hand.
- A few medical charges that happened to repeat are listed as bills; they can be marked stopped.
- Card payments to two cards at other banks still count as nothing.

## Layout cleanup (proposed, Dec 30)

Matt said the live screens look blocky and messy. An audit on real data led to a mockup: one white page with thin lines, the answer first on each screen, paid bills folded away, one line of small choices per purchase, whole dollars. Saved at `public/prototypes/team-mlp-cleaner.html` (fake data). Nothing in the live layout has changed yet.

## The new look and the first-page numbers (built Dec 30)

Matt looked at five mockups and chose "the briefing" in night mode: the app speaks in plain sentences, a row of dots shows the month, and one line shows the money. He asked for a spending target, projected spend, expected income and an ahead-or-behind result on the first page, a way to look into or remove recurring items, business expenses as a category, and more color.

Finish line:

1. Setting a target saves it, and the mark on the line and the sentence move to match. *Passed in the running app on demo data: the mark moved from 66% to 53% and the sentence changed to "$969 over".*
2. Ahead or behind equals expected income less projected spend, and turns red when negative. *Passed: automated test, and $9,400 less $5,969 shows as $3,431 ahead.*
3. Tapping a recurring item shows its past charges, matching the bank's records. *Passed: automated test and seen in the running app.*
4. Removing a recurring item takes it off the list and out of the total, and it can be put back. *Passed in the running app: going out fell by exactly the item's $18, and Put back restored the original sentence.*
5. Marking a purchase as a business expense lowers spending by that amount and raises the business total by the same. *Passed in the running app: spending $3,940 to $3,902, business $0 to $38.*
6. Every screen matches the chosen mockup at phone width. *Passed by eye on Overview, Recurring, Categorize, Long view, settings and sign-in, on demo data and on the real data. Not seen on a real phone.*

Decisions and deviations:

- **Night mode only**, not following the phone's light or dark setting. Matt approved the night version; following the setting would mean every screen is designed twice.
- **Business expense is the second-to-last answer**, after the app's guesses, not first as in the mockup. Most purchases are household ones, so the likeliest answers stay on top.
- **Marking a business expense from the question does not remember the store.** One work purchase at a shop shouldn't turn every purchase there into a work one. The recurring sheet's "This is a business expense" does remember, since that is about one company's repeating charge.
- **"Owed back" is this month's business purchases only.** Marking money as paid back is not built yet; it waits on how reimbursements reach Matt.
- **Recurring lists show the five biggest** with "more" to open the rest. The mockup showed four.
- **"Income expected"** is what has landed this month plus regular pay still due. A one-off deposit counts once it lands.
- The status bar and install colors were changed to the dark green so the top of the phone matches.

## Purchase details and "paid with" (Dec 30)

Matt asked to open any expense and understand what it was, and to see where it came from: Amex, Chase, his card or Mookie's card.

Found: Matt and Mookie each carry a card on the same credit union account. The bank's full line names the card ("CC ************1234: Credit Card purch ..."), but Plaid tidies the name down to the store, so only about a third of purchases still showed which card. The app now asks Plaid for the bank's own full line on every purchase and keeps it.

Built:

- Tap any purchase to see when, what it was paid with, the bank's full wording, the bank's own guess, and what it is counted as.
- Every purchase line says where it came from: whose card when that is known, else the card's last four, else the card company, else the account.
- Tap a category on the Categorize tab to see the purchases inside it.
- Settings has "Whose card is whose", listing each card seen with a way to name its owner.

Checks:

1. A purchase's details show the bank's full wording. *Passed on demo data. On real data it needs the next pull from the bank, which happens when Matt opens the app.*
2. A purchase on a named card says whose card. *Passed: automated test. Not yet seen on real data; the cards are not named yet.*
3. Amex and Chase purchases say Amex and Chase. *Passed: automated test.*

Follow-up (Dec 30 to 31): the full wording arrived for all purchases. A memo line was added for bank transfers. Matt named the cards: 8264 is Matt, 3453 is Mookie. The bank still names the card on only about a third of the credit union card's purchases; see the next section.

## Whose card: a guess from the store (Dec 31)

Matt said yes to guessing whose card a purchase was on, for the purchases where the bank leaves the card off.

How it works:

- Where at least two purchases at a store name the card, and all of them name the same card, the store's other purchases read "Probably Matt's card" or "Probably Mookie's card".
- A store both people use, a store named only once, and a store never named get no guess.
- Open a purchase to set the store's card by hand (or "Not sure", which switches the guess off). A hand setting covers every purchase at that store and is not called a guess. Tapping it again undoes it.
- The bank's own line always wins over a guess or a hand setting.

Checks:

1. A purchase the bank names still shows that card, never a guess. *Passed: automated test, and 0 of 371 mislabelled on the real purchases.*
2. Unnamed purchases at a one-card store read "Probably ...". *Passed: automated test, the demo on screen, and 101 real purchases now read that way.*
3. A store both use, or one never named, shows no guess. *Passed: automated test. On real data Walmart, Costco, Apple, McDonald's and Chick-fil-A (both use) and Meta, Maverik and Pollo Azteca (never named) stay unlabelled.*
4. A store set by hand applies to every purchase there and beats the guess. *Passed: automated test, and clicked through in the demo. Not yet done by Matt on real data.*
5. How often the guess is right. *Measured: hiding each named purchase in turn and guessing it from the rest, 102 right and 9 wrong, so about 9 in 10.*

What it covers on the real data (credit union card, Jul to Dec): 371 named by the bank, 101 guessed, 604 still unlabelled.

Found along the way:

- **The gap is mostly older history.** In December the bank named the card on 128 of 150 purchases; in July to November on about a quarter. New purchases should mostly name the card on their own, and each one makes the store guesses better.
- **A fee line was being read as a third card** ("Card ending 9001", a store's own masked number). The card pattern now needs the colon that real card lines have.

Deviations:

- **Two named purchases are needed before guessing, not one.** With one, the guess covered 204 purchases but was right 85% of the time; with two it covers 101 and is right 92% of the time. Chose the more accurate one, since a wrong "whose card" is worse than none.
- **No per-purchase override.** The hand setting is per store. For a store both people use, a single purchase can't be marked yet.
- The demo's shared card now has named and unnamed purchases so the guess can be tried at `?sample=1`.

Stored in `hh_settings.store_cards` (migration `20261231181648_household_store_cards.sql`, applied Dec 31 through the Supabase connector).

## Jan 1: phone top, tappable months, one-off income

Matt reported three things from his phone and asked for more (listed under "Asked for, not built yet").

Built:

- **The strip behind the phone's clock was CORE Quest navy.** The page and its theme color are now the board's green on the Team MLP address and on `/household` (`html.hh-site` in `index.html`, also set when the board mounts). Not seen on a real phone yet; if a home-screen icon still shows navy it may need removing and adding again.
- **Long view: each month is tappable and shows its in and out figures.** The month sheet lists the income counted, where the money went by category, the biggest purchases, and "Deposits not counted".
- **One-off income.** A deposit the app can't explain is never assumed to be pay. The month sheet lists those and a person can tap "Count as income" (saved as `category = 'Income'` on that transaction), or "Don't count" to undo.

Found in the real numbers:

- **Two checks are why Aug to Nov look wrong:** $45,000 deposited Aug 28 and $30,000 on Oct 20 are not counted as income. "Usually keep" reads about $10,000 a month short because of them. Matt decides whether they are income.
- **October's $44,456 out is mostly real:** two state tax payments ($8,463 and $4,780), a legal bill ($4,493), $5,508 to the church, a car repair.
- **January's projected spend is too low early in the month.** On day 1 it is only the bills still due ($4,199) plus what has been spent; everyday spending is projected from the month's own pace, which is zero on day 1. Recent months ran $16,000 to $19,000. Needs a fix (use recent months' everyday spending while the month is young).
- **The live bar breaks when the target is above expected income** (January: target $7,500, income $6,743): income is not drawn and nothing says what is left over.
- **Tithing payments are findable:** The Church of Jesus Christ, Jul 15 $660, Oct 20 $2,508, Oct 22 $3,000, Dec 10 $630.

Checks:

1. Tapping a month opens its details, and its in and out match the bars. *Passed: automated test and clicked in the demo; real months listed from the export.*
2. A one-off deposit is listed apart from income; moves between own accounts and card payments are not. *Passed: automated test; on real data the two checks are listed and the card payments are not.*
3. "Count as income" raises that month's in by the deposit, and can be undone. *Passed: automated test and clicked in the demo ($7,300 to $8,500). Not done by Matt on real data yet.*
4. The strip behind the clock is green. *Not checked: needs a real phone.*

Bar designs for Matt to choose from: `public/prototypes/team-mlp-bar-options.html` (three options, each in a normal and a tight month, plus a tithing line).

Asked for, not built yet (waiting on the plan being approved): a new first-page bar; add and edit categories; named buckets; purchases counting toward a goal; who spent what from the card (Amex is Matt's, Chase is Mookie's, no dashboard); tithing at 10% of income; the projection fix above.

## Jan 1 (later): the Option A bar, the projection fix, tithing

Matt picked Option A for the first page's bar, and said tithing should "track from income" with "a counter for how much we owe and how much we've paid".

**Built**
- The bar (`monthBar`): income is the bar, spent and projected fill it, a white line marks the target (tap it to change), and the foot shows on pace to spend and left over. When the target or the projection is past income the bar stretches, a dashed blue line marks where income ends, and the part beyond is striped.
- The projection (`usualPace`, `monthSummary`): the rest of the month is now estimated from a blend of this month's pace and the usual pace of the last three months (the middle month, so one tax bill doesn't set it). On Matt's real data Jan 1 moved from $4,303 to $17,125, in line with Nov ($16,083) and Dec ($16,452).
- Tithing (`tithing`, `TithingSheet`): a new Tithing category; owed is a tenth of counted income, paid is what is filed under Tithing. First page shows owed, paid and still to give for the year; a sheet shows it by year, by month, and each payment.

**Checked**
- 176 tests pass (11 new), lint clean, build passes.
- Real data: 2026 (Jul to Dec) is $5,637 owed on $56,367 of income and $6,798 paid, so $1,161 ahead. The four church payments were picked up without anyone filing them; the $108 church store purchase was correctly left out.
- Demo at phone width: bar, flag, foot and the tithing sheet, by eye. Tight cases drawn from the real Jan 1 numbers.

**Deviations**
- The tithing counter resets each January and shows last year's balance on one line, because tithing is usually settled by calendar year. Matt did not say which; a running total since the start is in the sheet.
- The counter says Owed and Paid (Matt's words) where the mockup said "a tenth of income" and "given".
- The demo has no tithing payment in it, so the demo reads $0 paid. Adding one would have moved the numbers the other tests check.
- Not checked: on a real phone; signed in against the live database.

## Jan 1 (evening): the monthly P&L, categories, buckets, goals, who spent it

Matt approved the finish line ("Yes build it all together").

**Built**
- **Monthly P&L.** Tapping a month on the last tab opens a statement: income, deposits not counted, expenses by category, kept, and business expenses left out. A category opens to its purchases; a purchase opens its details, where everything about it can be changed. Income has "Don't count" on every line.
- **Categories.** Add one (from any purchase, or "Add or rename categories" on the Categorize tab) and rename any of them. A rename changes only the label.
- **Buckets.** A new section on the last tab. A bucket has a name and an optional budget; any purchase can be put in one from its details.
- **Toward a goal.** Any purchase can be counted toward a goal. It adds to a hand-kept goal; a goal that follows an account lists it without adding it twice.
- **Who spent it.** Every purchase carries a person worked out from the card, changeable per purchase. Amex = Matt and Chase = Mookie are saved on the accounts.
- Database: migration `20270102063218_household_buckets_people_categories.sql` (adds only).

**Finish line**
1. Statement opens with income, expenses by category and kept: passed (demo on screen; real Oct and Dec add up).
2. A category shows its purchases: passed.
3. Move a purchase, mark it business, count or un-count income: passed in tests and clicked in the demo.
4. Totals follow straight away: passed (Groceries $400 to $252 and Kids $0 to $148 with expenses still $3,940).
5. Add and rename a category; a rename keeps purchases and totals: passed (Eating out to Restaurants stayed $328).
6. A purchase in a bucket raises it by that amount and leaves the month alone: passed (Christmas $109 to $257, month $3,940 both times).
7. A purchase counts toward a goal: passed (Summer trip $1,800 to $1,948).
8. Every purchase carries a person from its card, changeable on one purchase: passed in tests; on real data 639 of 1,331 purchases get a person.
- Permissions on the live database, run as a member and as a stranger inside a transaction that was rolled back: a member can make a bucket, tag a purchase and save categories, cannot change an amount; a stranger sees and adds nothing.
- 193 tests pass, lint clean, build passes.
- **Not checked:** on a real phone, signed in as Matt (a real save from the app).

**Deviations**
- The statement's lines did not add up in October 2026 on the real data ($776 out): a hotel refund was bigger than that month's travel spending and the category was being dropped. The statement now lists such a category as money back, so the lines always equal the total.
- A change made from the statement or from a bucket applies to that one purchase. On the Categorize tab the store is still remembered by default. Found in the demo: moving one grocery run moved all three from that store.
- Categories can be added and renamed but not deleted; nobody asked for delete and it needs a rule for the purchases inside.
- A purchase sits in one bucket and one goal at a time.
- "Don't count" on pay the app found marks it "Not spending"; it then shows under "Deposits not counted" where it can be counted again.
- Who spent it: 692 of 1,331 real purchases have no person. They are on the shared checking account, or on the credit union card where the bank named no card and no store guess applies.

**Asked for, not built yet**
- Reimbursement tracking for business expenses.
- A who-spent-what view (Matt said no dashboard for now).

