# Pawket — context handoff (as of 2026-11-16, in the middle of building onboarding)

Paste this into a new chat to continue. The project lives at `/Users/brianhuang/VibeCode-App-1` (a git repo, branch **`phase-1-app-foundation`**).

**Read first, in this order:**
1. This file.
2. The onboarding plan: `docs/superpowers/plans/2026-11-13-onboarding.md`. Its "What the player sees" section is the approved design.
3. The progress log for that plan: `.superpowers/sdd/2026-11-13-onboarding/progress.md`. It's git-ignored and only exists on this Mac. It lists each finished task and every judgement call made along the way.
4. `app/AGENTS.md` before touching any Expo API.

## 0. Where things stand right now

- **Onboarding is built but not finished** (the user said "go" on 2026-11-13). A new player sees three screens: **Welcome → Pick your favourite and name it → Log my first expense**. After the first log, the existing cheer, +5 Biscuits, Day 1 card and reminders question follow.
  - Tasks 1–3 are committed (`b8f91db`, `4129c1d`, `b8d7b5c`); the plan is `a0772dd`. Checks are clean and `npm test` passes **48/48**.
  - **Not pushed:** the branch is **5 commits ahead of origin**.
  - **Blocker — the SQL isn't applied yet.** `supabase/migrations/20261113120000_pup_names.sql` adds `profiles.pup_names`. Until the user pastes it into the Supabase SQL Editor, the app's profile load fails (it selects `pup_names`), so this build can't load the yard from the server. Checked on 2026-11-16: the column doesn't exist yet.
  - **Task 4 (verification) is not started.** Pawket is freshly installed on a second simulator (iPhone 17, UDID `03D19E2A-C586-4323-B1E5-75A857A07B7C`) so the level-7 test player on the iPhone 18 Pro stays untouched. Its first bundle never finished loading.
  - Then: the final review (`superpowers:executing-plans`), fix Critical/Important findings with a failing test first, push, and delete the progress log.
- **Supabase paused itself** (free plan, a week without use) and was restored on 2026-11-14. If queries fail with "Database is possibly not accessible", check `get_project`: status `INACTIVE` means paused; `restore_project` brings it back in a few minutes.
- **Resident yard steps 1 and 2 are finished and pushed** (up to `55c9a87`): pups live in the yard, Pawket levels, breed picks at each level-up, and buying yard spots.
- **Step 3 (growing up) is paused by the user** (2026-10-27, "lets just skip this part"). Its plan is committed (`docs/superpowers/plans/2026-10-24-resident-yard-step3.md`, `dbf22d7`), no code is built. Art attempts are in `art/dogs/stages/` (untracked, never committed; don't commit or delete them). The user rejected the colored-pencil Teen/Big dog versions and leaned toward a loose brush-pen doodle look, "cute but still fluffy", in mixed poses. None was approved. **Don't restart step 3 unless the user asks.**

## 1. The goal

Build **Pawket**, an English personal-budgeting app for **iPhone and Android**, modelled on the Chinese app **喵喵记账 (Meow Meow Ledger)** (App Store id 1483024444). The difference is that the cute characters are collectible **dogs** instead of cats.

- **The loop (new):**
  - Log expenses and income every day to earn XP and level up.
  - Each level-up lets you pick a new breed, and some levels add yard spots.
  - Choose up to N pups to be out in the yard.
  - Feed and pat them to grow friendship, which (later) makes them grow up.
  - Logging still pays Biscuits, the in-app currency, which buy outfits (Pup Closet), yard backdrops (Yard Shop), treats, dog sitters and, soon, extra yard spots.
- **Scope:** the user wants **all** of the original app's features eventually.
- **How we work:**
  - Brainstorm, then write a spec, then a plan, then build in steps.
  - The user says **"go"** before each step starts. Don't build ahead of a "go".
  - Big features use the superpowers skills: `brainstorming` → `writing-plans` → `executing-plans`. The user chose **"Native"** execution: build the tasks in this session, then one review at the end.
- **About the user:**
  - They're new to git, so explain git steps plainly.
  - They sign in to GitHub and external services themselves; never enter their credentials.
  - Their speech-to-text writes "Higgsfield" as "Hexfill".
  - They work in **ponytail** mode (shortest working solution, minimal prose).
  - **Phones first:** build and verify new features in the iOS simulator. Web only has to keep loading (guard native-only APIs with `Platform.OS`).
  - **Only update this file when they ask.** They last asked on 2026-11-16.
  - They like seeing art options side by side before anything is built, and will say plainly when a direction is wrong ("completely redo this"). Ask what is wrong (style vs. pose vs. scope) before spending more credits.
  - "Save this version" means: commit, push, and tag the next `vN` (lowercase). The last tag is `v4`, so the next is `v5`.

## 2. Key decisions (and why)

| Decision | Why |
| --- | --- |
| Name **Pawket**; dogs, not cats | The user chose it from a list of suggestions. |
| **Hand-drawn colored-pencil doodle** art for everything; **3D rejected** | The user said the 3D pups were "not what I'm looking for". |
| All image generation through the **Higgsfield MCP** (nano_banana_2, 2k) | User requirement. |
| Sticker pups are the default; "Animated" is a toggle | The user asked for the sticker look as the default. |
| **Expo (React Native) + Supabase**, one codebase for iOS and Android; dev builds (not Expo Go); App Group `group.com.briamh.pawket` for future widgets | The user chose it. Widgets need Swift and the App Group later. |
| Guest (anonymous) sign-in; **sign-in UI is "coming soon"** (`SIGN_IN_LIVE = false` in `components/account-card.tsx`) | The user skipped the Supabase email/Google setup for now. The real flows are in `lib/auth.ts`. |
| Offline-first: SQLite on the phone plus a custom sync engine (`app/src/db/sync.tsx`) | Avoids an extra vendor. |
| Money stored as whole cents; soft deletes; the server stamps `updated_at` | Totals never drift, and deletes sync. |
| **Currencies, XP, levels and owned pups are server-owned** and only change in SECURITY DEFINER functions | They can't be edited from a phone. |
| Rewards are paid **per day, never per entry** | So logging junk entries earns nothing. |
| **Resident yard (2026-10-08):** pups live in the yard; you pick who's out | The user wants the yard to feel like their own collection. |
| **Two kinds of level:** your Pawket level unlocks spots and breeds; each pup's friendship level unlocks its stages | The user's choice. |
| **XP:** +10 for each day that counts; +25/50/100 at 3/7/30-day streaks; +100 for a month under budget | Good habits, not entry counts. |
| **Level curve:** L→L+1 takes 50 × L XP (total for level L is 25·L·(L−1)), so level 5 = 500 XP and level 10 = 2,250 | It must match between `lib/levels.ts` and the server's `_add_xp`. |
| **Each level-up offers 2–3 breeds; you pick 1** (rarer breeds likelier at higher levels; Bernese only from level 8). The 5 milestone goals still unlock their breed too. With every breed owned, a level-up pays level × 20 Biscuits | The user chose picking over surprise pups. |
| **Spots:** 3, +1 at level 5, +1 at level 10, then up to 3 bought spots at 300 / 600 / 1,000 Biscuits (8 at most) | The user's choice. |
| Logging still pays **+5 Biscuits for each of the first 3 expense categories a day**, and the pups **cheer** | Keeps the instant "logging feels good" reward. |
| **Stages:** Pup (today's art) → Teen at friendship Lv 2 → Big dog at Lv 4. You can switch back at any time. **Stickers only** (24 Higgsfield drawings), **Samoyed first** for the user's style approval | The user's choice. Animated grown-up poses can come later. **Paused 2026-10-27** (see section 0). |
| A level-up offer that ends up with only breeds you already own pays **level × 20 Biscuits** instead ("Take 🦴 N instead") | Multi-level jumps make overlapping offers; never leave a dead card. |
| **Buying a spot asks first** ("You'll have N left"), like every other Biscuit spend | Final review of step 2. |
| The yard's pop-ups (Modals) and the level-up queue wait until the yard is focused **and settled (700 ms)** | iOS refuses to present a Modal while a sheet is still sliding away ("already presenting"). |
| **Onboarding (2026-11-13):** Welcome → pick and name your favourite starter → log a first expense; shown only on a phone with no entries; drawn over the app (not a route) | Get new players to the first cheer in ~30 s, the Duolingo/Finch pattern. The user approved the plan. |
| **Pup names** live in `profiles.pup_names` (jsonb), written straight from the app like outfits; `yard.nameOf(id)` everywhere a name shows; `cleanName` trims and caps at 12 characters | Cosmetic, so no server function needed. |
| **Testing before features:** get the app onto 5–10 phones (TestFlight / Play internal testing) soon; bank linking (Plaid-style) waits until after the test; a free Apple Pay + Shortcuts route is the cheap first option | Recommended to the user on 2026-11-13; nothing about testing is set up yet. |
| Yard extras: pull-down receipt, pan arrows and minimap (fade when idle), nearby pups react, +1 Biscuit for the first pat of each pup per day, +2 for logging income once a day, auto-pan when carrying a pup to the edge | Ported from the mockup on 2026-10-05. |
| Notifications are always gentle (at most 1 a day, pause after 7 quiet days); hearts fade slowly but never below the level reached; no-spend days max 2 per 7 | The user's choices. |
| Report card grade = budget (×2) + days logged, A–D, never F | Gentle, Duolingo-style. |

## 3. Current state

### Done and pushed (up to `55c9a87`)

- **Web mockup** (`mockup/`; tag `v2`). Reference only now.
- **Phase 1 and the money features:** ledger, categories, budgets, repeating entries, accounts and transfers, stats, Bills, Savings plans, offline sync.
- **Yard (older work):** living pups and animated sky, Pup Closet, Yard Shop, Dog-ex, Paw Streak and dog sitters, friendship and feeding, 5 milestone pups, budget mood, gentle reminders, receipt photos, check-in celebration, report card, yard extras (pull-down receipt, arrows and minimap, pat and income bonuses).
- **Resident yard step 1 (levels and the resident yard):**
  - `lib/levels.ts` (XP curve, spots, prices), migration `20261008120000_resident_yard.sql` (owned pups, `level_offers`, `_add_xp`, `set_yard`, starters, backfill);
  - `YardProvider` exposes `pups`, `stages`, `yard`, `xp`, `level`, `boughtSpots`, `spots`, `setYard`; note **`owned` still means bought shop items**;
  - the yard draws `yard.yard`; logging a new category makes the pups cheer (`lib/cheer.ts`);
  - `app/yard-picker.tsx` (Who's out today?), `components/level-badge.tsx`, `app/level.tsx`;
  - review fixes: milestone pop-up text (`9decba6`), and `_in_yard` checks the spot count so a tampered `profiles.yard` pays nothing extra (migration `20261008180000_yard_spot_guard.sql`, `303de6c`).
- **Resident yard step 2 (picks and spots):**
  - migration `20261008200000_picks_and_spots.sql`: `pick_pup(p_level, p_dog)` (null = Biscuits when the offer is all owned) and `buy_spot()`; both claim their row in one `update … returning`;
  - `openOffers()` in `lib/levels.ts`, plus a test that the app's breed rarities match the server SQL;
  - provider `offers`, `pickPup`, `buySpot`; `newUnlocks` is now `{ dog, via: 'milestone' | 'pick', inYard? }[]`;
  - `app/level-up.tsx` ("Level N! Choose a new friend"), opened once per offer on a phone (meta `levelup:N`) from the yard's "after any celebration" effect;
  - Buy spot button (asks first) in the picker; "Waiting for you" and "Past picks" on `/level`;
  - `newPups()` stops a milestone pup you already picked from being celebrated twice (`55c9a87`).
- **Plans:** step 3 plan `dbf22d7` (paused), onboarding plan `a0772dd`.
- `main` is still at `3eaff72` (v4, 2026-10-05). The last tag is `v4`.

### Committed but NOT pushed (onboarding, tasks 1–3)

- **`b8f91db` pup names:**
  - `cleanName()` in `lib/pups.ts` (tested);
  - migration `supabase/migrations/20261113120000_pup_names.sql` — **NOT applied yet** (see section 0);
  - provider `names`, `nameOf(dogId)`, `setPupName(dogId, name)` (through the existing `saveProfile`, so it rolls back on error);
  - every on-screen pup name and the reminder text now use `nameOf`.
- **`4129c1d`:** `lib/onboarding.ts`: `needsOnboarding(db)` (false once `meta.onboarded` exists; a phone with any entry is marked onboarded and skipped) and `finishOnboarding(db)`, with tests.
- **`b8d7b5c`:** `components/onboarding.tsx`, rendered after the `<Stack>` inside `YardProvider` in `app/_layout.tsx`.
  - Screens: Welcome (garden + three starters, Skip) → Pick your favourite (three cards, the pup's first line, a name box) → "Hi, I'm {name}!" with **Log my first expense** (pushes `/add`) or **I'll look around first**.
  - "That's my pup!" puts the favourite first in the yard and saves the name, waiting **at most 4 s**, then carries on even if offline.
- **Checks:** `tsc` and `expo lint` are clean, and `npm test` passes **48/48**.

### Simulator test players

- **iPhone 18 Pro** (UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F`), guest `2f3371f9…`: level 7, 730 Biscuits, 1 bought spot, 10 owned pups; the Level 7 offer (Bonbon) is still unpicked. It has entries, so it must **not** see the onboarding.
- **iPhone 17** (UDID `03D19E2A-C586-4323-B1E5-75A857A07B7C`): fresh install for the onboarding check.
- The web guest is `46e14a74…`; the scratch guest for SQL tests is the wallet whose `user_id::text like 'effe0d4d%'`.

## 4. Next steps (in order; each needs the user's "go" unless already given)

1. **Finish onboarding** (the user already said "go"):
   - The user pastes `supabase/migrations/20261113120000_pup_names.sql` into the SQL Editor; confirm the column with a read-only `information_schema.columns` query.
   - Task 4 of the plan on the iPhone 17: walk the flow (pick Bean, name him "Gus", log $5 Food → cheer, +5, Day 1 card, reminders question; "Gus" shows in the pup card and picker); quit on screen 2 and relaunch (back at screen 1); Wi-Fi off on "That's my pup!" (carries on, pup keeps its name); Skip (a later first log still cheers); relaunch after finishing (no onboarding).
   - The iPhone 18 Pro player and web must not see it.
   - Final review, fix Critical/Important findings with a failing test first, push, delete `.superpowers/sdd/2026-11-13-onboarding/`.
2. **Before testers (recommended to the user, not yet approved):**
   - hide the "Coming soon" money packs and the three sign-in buttons (`PACKS_LIVE` / `SIGN_IN_LIVE`), and say guest data lives with this phone's guest account;
   - crash reporting (Sentry) and a few usage counts (day-1 / day-7 return);
   - fix the deferred minors below;
   - "save this version" as **v5** (merge to `main`, tag `v5`).
3. **TestFlight / Play internal testing.** The user must create the Apple Developer account (~$99/year) and the Google Play console (~$25 once) themselves; then EAS builds.
4. **Later / on request:** growing up (step 3, paused); the Apple Pay + Shortcuts auto-log idea; bank linking (Plaid-style, costs per user, weeks of approval; imported transactions would go to a "to review" list so the daily habit survives); habit-loop extras (savings cheer, friendship rewards, breed-attracting treats); receipt totals, Face ID, CSV, multiple books, currencies, widgets; real sign-in and money packs.

**Deferred minors (from the step 1 and step 2 reviews, all unfixed):**
- pups replay the cheer when they remount (style switch, putting a pup out);
- a "+5" toast can show without a payment (sync pulls today's entries, fresh install);
- the feed error still says "Still arriving…" instead of "put them out first";
- "visiting pup" wording in `shop.tsx` and `checkin.tsx`;
- the report card's pup of the month can be a breed you haven't found (`dogsForDay`);
- `owned_pups` order ties on `created_at`; `setYard` can race on a fast double toggle;
- `buy_spot` isn't idempotent if a reply is lost; the level-up sheet re-renders as the next level while closing; pick errors don't refresh offers;
- `levelup:N` and `onboarded` meta keys aren't per user (matters once sign-in ships);
- the rarity test reads one migration file; "Choose a new friend" shows on Biscuits-only offers.

## 5. Specifics relied on

**Links and accounts**
- GitHub: https://github.com/briamh/pawket (private).
  - Branches: `main` (at v4), `phase-1-app-foundation` (all current work), plus the older `feature/*` branches.
  - Tags: `v2`, `v3`, `v4`.
- Supabase project **`pawket`**:
  - ref `zavrojhyxlqpttfppuiz`, us-east-1, free plan, org "briamh's Org" (`gknrxidboxlbsawfazgb`);
  - URL https://zavrojhyxlqpttfppuiz.supabase.co;
  - anonymous sign-ins are on.
  - **Auto mode blocks `apply_migration` (and blocked editing permission settings).** New migrations: put the file on the clipboard (`pbcopy < file`) and have the user paste it into Supabase → SQL Editor → **New query** → Run. Then confirm with a read-only query (`pg_proc` / `information_schema`). Once, the user re-ran an old query instead, so always confirm.
  - Read-only queries and `do $$ … raise exception … $$` rollback tests via `execute_sql` work after the user's OK.
  - **The free plan pauses the project after about a week without use** (status `INACTIVE`, queries fail with "Database is possibly not accessible"). `restore_project` brings it back in a few minutes.
- Migrations in `supabase/migrations/` (all applied **except the last**):
  - `20260927200000_init_ledger.sql`
  - `20260927201000_index_entries_book.sql`
  - `20260928120000_sync_support.sql`
  - `20260928160000_money_features.sql`
  - `20260929120000_yard.sql`
  - `20260929180000_paw_streak.sql`
  - `20260929200000_friendship.sql`
  - `20260929220000_unlocks.sql`
  - `20261005120000_yard_extras.sql`
  - `20261008120000_resident_yard.sql`
  - `20261008180000_yard_spot_guard.sql`
  - `20261008200000_picks_and_spots.sql`
  - `20261113120000_pup_names.sql` — **not applied yet**
- Higgsfield: the user has **Plus**.
  - New icons are drawn as a 2×2 sheet with `art/icons/sheet_ui.png` or `sheet_streak_treats.png` as the style reference (`media_upload`, PUT the bytes with curl, `media_confirm`, then pass the media id).
  - New pups use `art/dogs/samoyed.png` and `shiba.png` as references, on flat `#C9D6E3`.
  - Cut-outs go through `cut_background` in `scripts/export_assets.py` (it takes `holes` to clear enclosed gaps; white fur can turn see-through), then `python3 scripts/export_app_assets.py` regenerates `app/src/lib/art.ts`.

**Key app files** (`app/src/`)
- **Screens (`app/`):**
  - tabs: `(tabs)/index` (yard) and `ledger`, `bills`, `savings`, `me`;
  - sheets: `add`, `categories`, `category`, `budgets`, `budget`, `recurring`, `recurring-rule`, `account`, `account-edit`, `transfer`, `savings-plan`, `plan`, `checkin`, `closet`, `shop`, `dogex`, `report`, `receipt`, `yard-picker`, `level`, **`level-up`**, plus `auth-callback`;
  - every new sheet needs a `<Stack.Screen>` in `app/_layout.tsx`.
- **Data (`db/`):** `schema.ts`, `sync.tsx`, `ledger.ts`, `money.ts`, `recurring.ts`, `write.ts`, `use-live-query.ts`, `events.ts`, `visits.ts` (`todaysVisits` only).
- **`lib/`:**
  - `supabase.ts`, `session.tsx`, `money.ts`, `dates.ts`;
  - `art.ts` (generated);
  - `database.types.ts` (**edited by hand** after each migration);
  - `pups.ts` (dogs, items, backdrops, `dogById`; `dogsForDay` is still used only by the report card's pup of the month);
  - `yard.tsx` (`YardProvider`);
  - `levels.ts` (XP, spots, `openOffers`, `newPups`), `cheer.ts`, `onboarding.ts`, `confirm.ts`, `reminders.ts`, `receipts.ts`, `auth.ts`, `budget-talk.ts`, `report-card.ts`;
  - tests live in `lib/__tests__/`.
- **Yard components:**
  - `components/pup.tsx` (pup plus outfit; `drawStyle`);
  - `components/yard-pup.tsx` (behaviour, gestures, `poke`, edge pan, `cheerAt`, `fedAt`);
  - `sky.tsx`, `weather.tsx`, `day-receipt.tsx`, `day-reward.tsx`, `streak-week.tsx`, `level-badge.tsx`, `bouncy.tsx`, `account-card.tsx`;
  - **`components/onboarding.tsx`** (the welcome, drawn over the whole app from `app/_layout.tsx`).

**Running**
- **Dev server (web plus Metro for the simulator):** `preview_start {name: "pawket-app-web"}`, which runs `cd app && npm run web` on port 8081. It gets stopped between sessions, so restart it first.
- **Simulators:** iPhone 18 Pro, UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F` (the level-7 test player), and iPhone 17, UDID `03D19E2A-C586-4323-B1E5-75A857A07B7C` (fresh install for onboarding). Use `device` on every simulator tool call when both are booted.
  - Built app: `~/Library/Developer/Xcode/DerivedData/Pawket-bskzbflkodmpbeeqeeohqhxmhpcq/Build/Products/Debug-iphonesimulator/Pawket.app`.
  - Install with the simulator tool's `launch` (`app_path`), or `xcrun simctl install`. Then run `xcrun simctl launch <UDID> com.briamh.pawket`, or open `exp+pawket://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`.
- **Deep links:** `pawket://yard-picker`, `pawket://level`, `pawket://add`, `pawket://shop?tab=yard`.
- **iOS rebuild** (only after adding a native module): `cd app && npx expo prebuild --platform ios` if `app.json` or plugins changed, then `LANG=en_US.UTF-8 npx expo run:ios --no-bundler`.
- **Checks:** `cd app && npx tsc --noEmit && npx expo lint && npm test` (and `npx expo-doctor`).

## 6. Gotchas

**Code style and tooling**
- **Never run prettier.** The code is hand-formatted (no semicolons, single quotes, long lines). Prettier's defaults rewrote three files once and they had to be restored from git.
- **React Compiler is on:**
  - use `sharedValue.set()` / `.get()` in components;
  - the `react-hooks/set-state-in-effect` and `react-hooks/refs` lint rules are strict, so use "adjust state during render" or callbacks instead;
  - gesture-handler components opt out of the compiler with `'use no memo'` (see `YardPup`);
  - passing a ref to `Gesture.withRef` needs a scoped `eslint-disable-line react-hooks/refs`.
- **Typed routes:** a new screen gives a TS error on `router.push('/new')` until the dev server regenerates `.expo/types/router.d.ts`. Start the dev server and wait.
- The yard's pull-down gesture needs `simultaneousHandlers` on the yard's ScrollView, or the scroll view swallows the touch.

**iOS and React Native**
- iOS 27 needs the UIScene life cycle (`expo-build-properties` → `ios.enableSceneSupport: true`).
- **Tabs:**
  - native needs `<TabSlot detachInactiveScreens={false}>` plus `zIndex: 10` on the tab bar, and web needs it **on**;
  - tab triggers must be written directly in `(tabs)/_layout.tsx`;
  - the yard stays mounted under other tabs, so it ignores touches while unfocused.
- No tap handlers on SVG shapes (they break on web); use `Pressable` overlays.
- `Bar` uses `flexGrow`, not `flex: 1`.

**Server**
- To test SQL functions, run them inside `do $$ … raise exception … $$` (it rolls back), acting as a user via `set_config('request.jwt.claims', json_build_object('sub', <uuid>, 'role', 'authenticated')::text, true)`.
- These must match between app and server:
  - `WEEK_REWARDS` ↔ `_count_day`
  - `FRIEND_LEVELS` ↔ `_level`
  - prices in `pups.ts` ↔ `shop_items`
  - `lib/levels.ts` ↔ `_add_xp` / `_count_day` XP / `set_yard` spot formula
  - the dog rarities in `pups.ts` ↔ `_offer_options`
- `profiles` is writable from the app, so `profiles.yard` could be tampered with. That's why `_in_yard` checks `owned_pups` **and** the spot count.
- In a single SQL statement, a subquery can't see rows a function inserted in the same statement (snapshot). Read them in a second query.

**Simulator and its tap tool**
- The first tap after a launch or reload is often dropped. Taps can queue and land seconds later, so space them out and re-screenshot.
- If taps stop arriving entirely, `detach` then `attach` the panel.
- `xcrun simctl openurl` often shows an "Open in Pawket?" prompt; tap Cancel or Open.
- Edge-of-screen swipes trigger iOS gestures.
- **The simulator can wedge** ("Data Migration Failed", stuck on the Apple logo, `simctl` hanging). On 2026-10-05 only **erasing** it fixed it, and that wiped the old test guest. Try `xcrun simctl shutdown` + `boot` first, then `killall -9 com.apple.CoreSimulator.CoreSimulatorService`, then erase as a last resort (ask the user first).
- After an erase, Pawket must be reinstalled from the DerivedData path above.
- A cold boot can take a few minutes. Wait with `xcrun simctl bootstatus <UDID>`, or check `xcrun simctl spawn <UDID> launchctl list | grep com.apple.SpringBoard` (`launchctl print system` doesn't list it).
- **macOS has no `timeout` command**; anything written as `timeout 15 …` silently fails.
- When the panel's screenshot errors or looks stale, `xcrun simctl io <UDID> screenshot --type=png x.png` then `sips -Z 700 x.png --out x_s.png` gives the real screen.
- The app's local database is at `$(xcrun simctl get_app_container <UDID> com.briamh.pawket data)/Documents/SQLite/pawket.db`; `sqlite3 -readonly … "select key from meta"` shows which pop-ups and sheets already fired (`levelup:N`, `onboarded`, …).
- After a reboot the dev client can sit on its launcher ("Searching for development servers…"): tap the **Recently opened · localhost:8081** row (the first tap is often dropped).
- Expo's floating dev-tools gear can sit over the left HUD and swallow taps on the level badge; drag it away. Release builds don't have it.
- A tap meant for a sheet button can land on the yard underneath if the sheet has already closed (for example the "pups out" chip opens the picker).
- `open -a Simulator` fails on this Mac; the panel works without it.
- **Long-running checks:** foreground `sleep` is blocked, so use background Bash or Monitor with an `until` loop.

**Other**
- Dev-build gotcha: launching the app **and** opening the dev-client URL at once can crash it ("app context has been lost"). Open the URL alone with the app closed.
- If `expo run:ios` fails at `pod install` after Expo patch updates, run `pod update ExpoModulesWorklets ExpoModulesCore --no-repo-update` in `app/ios`.
- iOS can't present a React Native `Modal` while a sheet is still dismissing ("Attempt to present … which is already presenting"): the Modal silently never shows and stays stuck. Gate Modals on the yard being focused **and settled** (see `settled` in `(tabs)/index.tsx`).
- Higgsfield: don't send other artists' signed work as a generation reference; describe the look in words instead.
- Commits end with the `Co-Authored-By` line the current system reminder gives. Never commit secrets (`app/.env` is git-ignored).
- `art/dogs/stages/` is untracked on purpose (rejected grown-up art); leave it out of commits.

### Supabase auth settings to switch on later (the user does these in the dashboard)

1. Custom SMTP (for example Resend).
2. Email templates with `{{ .Token }}` (for *Magic link* and *Change email address*).
3. "Allow manual linking".
4. Google provider (redirect URI `https://zavrojhyxlqpttfppuiz.supabase.co/auth/v1/callback`).
5. Redirect URLs `pawket://**` and `exp+pawket://**`.

Then set `SIGN_IN_LIVE = true` in `components/account-card.tsx`.

## 7. Exact next steps for a new chat

1. `cd /Users/brianhuang/VibeCode-App-1 && git status -sb && git log --oneline -8`. Expect `phase-1-app-foundation` **6 commits ahead of origin** (the 5 onboarding commits plus this handoff), with `art/dogs/stages/` untracked.
2. Read the onboarding plan and its progress log (listed at the top), and `~/.claude/projects/-Users-brianhuang-VibeCode-App-1/memory/MEMORY.md`.
3. Check Supabase is awake (`get_project` status `ACTIVE_HEALTHY`; if `INACTIVE`, `restore_project`).
4. Check whether `profiles.pup_names` exists. If not, `pbcopy < supabase/migrations/20261113120000_pup_names.sql` and ask the user to paste and run it in the SQL Editor (New query), then confirm.
5. Start the dev server (`preview_start {name: "pawket-app-web"}`), boot the iPhone 17 simulator, open the dev client, and do the plan's Task 4 checks. Then the final review, fixes, and push. The user already said "go" for all of this.
6. Afterwards, offer section 4's step 2 (hide unfinished parts, crash reporting, deferred minors, save as v5) and wait for "go". Update this file and tag a version only when the user asks.
