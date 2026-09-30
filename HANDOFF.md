# Pawket — context handoff (as of 2026-09-30, after habit-loop step 6)

Paste this into a new chat to continue. The project lives at `/Users/brianhuang/VibeCode-App-1` (a git repo).

## 1. The goal

Build **Pawket**, an English personal-budgeting app for **iPhone and Android**, modelled on the Chinese app **喵喵记账 (Meow Meow Ledger)** (App Store id 1483024444). The difference is that the cute characters are collectible **dogs** instead of cats.

- **The loop:** log expenses and income, and dogs visit your yard (up to 3 per day, one per new expense category). You earn Biscuits (the in-app currency) and can dress dogs up (Pup Closet) or buy yard backdrops (Yard Shop).
- **Scope:** the user wants **all** of the original app's features eventually.
- **How we work:**
  1. A web mockup came first, as the design reference.
  2. The real app is built in phases.
  3. The user reviews each phase and says "go" before the next one starts.
- **About the user:**
  - They're new to git, so explain git steps plainly.
  - They sign in to GitHub and external services themselves; never enter their credentials.
  - Their speech-to-text writes "Higgsfield" as "Hexfill".

## 2. Key decisions (and why)

| Decision | Why |
| --- | --- |
| Name **Pawket**; dogs, not cats | The user chose it from a list of suggestions. |
| **Hand-drawn colored-pencil doodle** art for everything; **3D rejected** | The user said the 3D pups were "not what I'm looking for". The doodle look is the brand. |
| All image/video generation through the **Higgsfield MCP** (nano_banana_2, 2k) | User requirement. |
| **Sticker (static) dogs are the default**; "Animated" is a toggle, with a loading screen when switching | The user asked for the old sticker look to be the default. |
| Real app stack: **Expo (React Native) + Supabase**, one codebase for iOS and Android | The user wants React and Supabase and both platforms. They considered Swift but chose Expo. |
| **Widgets later**, so from day 1 we use Expo dev builds (not Expo Go) and an iOS App Group `group.com.briamh.pawket` | iPhone widgets must be written in Swift and share data through the App Group, and Android widgets can be JSX. Having this in place early avoids a rewrite. |
| **Guest (anonymous) sign-in first**; link Apple, Google or email later | Nobody is forced to sign up before logging their first expense. |
| **Offline-first:** a SQLite copy on the phone plus a **custom sync engine**, not PowerSync | PowerSync would need an extra vendor account and a reset of the database password. The custom engine is one file (`app/src/db/sync.tsx`), and the data model can still move to PowerSync later. |
| Money stored as **whole cents** (bigint/integer) | Totals never drift. |
| **Soft deletes** (`deleted_at`); the **server stamps `updated_at`** on insert and update | Deletions sync to every device, and "changed since" pulls don't depend on phone clocks. |
| Repeating entries generated **on the phone after each pull**, with **deterministic IDs** (SHA-1 of rule + date) | Two devices never double-post, and entries you deleted aren't re-created. |
| Row-level security on every table; only the **publishable** key in the app | Security. `.env` is gitignored. |
| Project folder **renamed** from "VibeCode App 1" to **"VibeCode-App-1"**; the old name is a symlink | CocoaPods and Expo iOS build scripts break on paths with spaces. |
| Bundle id / Android package **`com.briamh.pawket`**; URL scheme **`pawket://`** | Chosen default; it can be changed before store submission. |
| Budgets are **monthly** (one overall plus optional per-category limits); warning at 80%, red when over | Matches the original app. |
| A custom doodle **date picker** instead of a native module | Works on iOS, Android and web, and matches the art. |
| The keypad keeps normal `onPress` (no touch-down hack) | Rapid-tap drops seen during testing were caused by the simulator tap tool, not the app. Taps spaced ~1–2 s apart all registered. |
| **Habit loop** (design: `/Users/brianhuang/.claude/plans/don-t-build-right-now-wondrous-swan.md`): streaks, treats, friendship, milestone pups, budget mood | The user wants the app fun *and* useful. Tracking money **well** (not just often) is how you collect pups and outfits, Duolingo-style but warm. |
| Notifications **always gentle**: at most 1 a day, only if today hasn't counted, pause after 7 quiet days | The user's choice. |
| Neglect: hearts **fade slowly**, never below the level reached | The user's choice. Unlocks are never taken away. |
| Treats come from daily logging, the Biscuit shop, the check-in calendar, and special treats (not built) | The user's choice. |
| No-spend days count for the streak, **max 2 per rolling 7 days** | The user said more is "not realistic". |
| Rewards are paid **per day, never per entry** | So logging junk entries earns nothing. |
| **Currencies are server-owned** (Biscuits, treats = `wallets.kibble`, dog sitters) and change only in SECURITY DEFINER functions | Balances can't be edited from a phone. |
| The app picks which pups visit (`dogsForDay`, seeded by user and day); the server records it | No server-side shuffle needed. Tampering only changes the user's own collection. |
| A milestone pup earned today joins visits **tomorrow** (`unlockedBefore`) | Unlocking mid-day would reshuffle today's visitors. |
| The new breeds are **sticker-only**: `drawStyle()` draws them as stickers in Animated mode | Animated sprite sheets aren't made yet. |
| The yard chip shows **money left** ("$15.82 left" / "$X over budget") | "Budget 84%" confused the user. It now matches the Ledger. |
| The user works in **ponytail** mode (shortest working solution, minimal prose) and approves each step with "go" | User preference. |

## 3. Current state

### Done (committed and pushed)

**Web mockup** (`mockup/`, Vite + React; tag **`v2`** = commit 23bd231, also on `origin/main`):
- Home yard: a wide scrollable garden with sun, clouds and parallax.
- Dogs in sticker and animated modes, with a sticker/animated toggle, a switch loader and a launch splash.
- Pup Closet with outfits, and the Yard Shop (backdrops garden / beach 150 / sakura 300 / snow 450).
- Dog-ex, daily check-in, receipt pull-down, and the Ledger / Bills / Savings / Me screens.
- Receipt photos on entries (commit c31d54d, branch `feature/dog-styles-wardrobe`).
- Seven dogs: Mochi (samoyed), Bean (pug), Biscuit (shiba), Waffles (corgi), Pudding (pomeranian), Noodle (dachshund) and Sesame (husky, Rare). Five are still locked: Golden, Frenchie, Beagle, Poodle and Bernese.

**Real app** (`app/`, branch **`phase-1-app-foundation`**, latest commit **627962c**):
- **Phase 1** (968596f, de78dad):
  - Expo SDK 57 app shell: Expo Router tabs with a custom paper tab bar (Ledger · Bills · + · Savings · Me). The yard is the home route.
  - Theme, Fredoka/Nunito/Gaegu fonts and doodle art.
  - Guest sign-in and Supabase connected.
  - Runs in the iOS 27 simulator.
- **Ledger step** (0d66f28):
  - Add/edit/delete entries: keypad with +/− math, note, account chip, date picker.
  - Custom categories: add, rename, recolor, icon, reorder, hide.
  - Month view: summary card and records grouped by day.
  - Offline SQLite plus two-way sync, with a sync status cloud.
- **Money features** (627962c):
  - Budgets, and repeating entries (weekly/monthly/yearly, end date, pause).
  - Account balances, net worth, add/edit/archive accounts, transfers and per-account activity.
  - Ledger Stats: donut, daily bars, top categories, change vs last month.
  - Bills tab: year balance, "Coming up" and a monthly table.
  - Savings: Free / 52-Week / 365-Day / Monthly plans with tick-off grids, deposits and withdrawals, and history.
  - Me: shortcuts to Budgets, Repeating and Categories.
- **Yard step** (2026-09-29):
  - Pups visit for the first 3 expense categories logged each day. Which pup comes is a shuffle seeded by user + day (`dogsForDay`), so every device agrees without storing it.
  - "A pup is visiting!" welcome after logging; the add sheet jumps to the yard when a new pup is on its way. Welcomes seen are kept per day in the local `meta` table.
  - Biscuits: server function `claim_visits(tz)` pays 5 per visit (max 3/day, safe to repeat), called after every sync. `buy_item(id)` spends them. The wallet stays read-only to the app.
  - Living pups: wander, look around, scratch, sit, nap (Zzz), tap for a trick + speech bubble, double-tap for the Closet, drag to move. Sticker (default) and Animated styles with a short loader when switching.
  - Pup Closet (outfits drawn from anchors), Yard Shop (4 backdrops, snow/petal weather), Dog-ex.
  - Server tables: `shop_items` (prices), `owned_items`, `pup_visits`; `profiles.backdrop`/`outfits`/`pup_style`. The app only draws items the user owns.
- **Animated sky** (ba07d4f): parallax, drifting clouds, a swaying sun you can tap to spin (`components/sky.tsx`). Scroll position lives on the UI thread (`useAnimatedScrollHandler`).
- **Habit loop step 1: Paw Streak** (2026-09-29). Full design: `/Users/brianhuang/.claude/plans/don-t-build-right-now-wondrous-swan.md`.
  - A day counts if anything is logged, or via No-spend (max 2 per rolling 7 days).
  - Counted days pay the 7-day check-in reward (treats = wallet `kibble`, plus Biscuits); 3/7/14/30… days pay a bonus and a dog sitter.
  - Dog sitters (max 2; earned, or 60 Biscuits) cover missed days automatically.
  - Server: `day_marks` table, `claim_day(tz)` (called after every sync, after `claim_visits`), `mark_no_spend(tz)`, and `buy_item('sitter')`.
  - App: treats pill and Streak button on the yard HUD, `app/checkin.tsx` (Paw Streak screen), "Day N check-in" celebration, `components/streak-week.tsx` (week grid; rewards must match `_count_day`).
- **Habit loop step 2: Friendship** (2026-09-29).
  - Tap a pup → a card with its friendship level, hearts and "Give a treat" (it offers to buy one for 15 Biscuits when out).
  - Feeding: +1 heart, +2 Biscuits, once per pup per day. Levels at 3/8/15/25/40 hearts; a level-up pays level × 25 Biscuits + 1 treat.
  - Hearts fade 1 per 3 days away (applied on return, in `_count_day`), never below the current level.
  - The Dog-ex shows met pups (from `pup_visits.dog`) with level and hearts, and the rest as silhouettes.
  - Server: `friendships` table, `feed_pup(dog, tz)`, `claim_visits(tz, dogs)` (records which pup came; the app passes `dogsForDay`), `buy_item('treat')`. `FRIEND_LEVELS` in `pups.ts` must match `_level`.
  - Not built yet from the design: Lv1 lines, Lv3 signature outfits (need art), Lv4 resident pups, Lv5 gold frame.
- **Habit loop step 3: Milestone pups** (2026-09-29).
  - 5 new breeds (Higgsfield stickers; raw art in `art/dogs/raw`, cut out by `cut_background` in `scripts/export_assets.py`), with outfit anchors in `mockup/src/anchors.json`:
    - Honey (Golden): 7-day streak
    - Scout (Beagle): 50 entries
    - Baguette (Frenchie): a month under budget
    - Bonbon (Poodle): 3 pups at friendship Lv3
    - Maple (Bernese, Legendary): 30-day streak
  - Server: `unlocks` table; `_check_unlocks` runs in `claim_day` and `feed_pup`, which return `unlocked`.
  - App: "New pup unlocked!" pop-up; the Dog-ex shows 🔒 goals.
  - A pup earned today joins the visit pool tomorrow (`unlockedBefore`), and comes first until met, so today's visitors never reshuffle.
  - The new breeds have no animated poses yet: `drawStyle()` in `components/pup.tsx` draws them as stickers in Animated mode.
- **Habit loop step 4: Budget mood** (2026-09-29).
  - The yard reads this month's budgets (`listBudgetsForMonth`), and `lib/budget-talk.ts` sets the mood from the overall budget, or else the worst category:
    - **happy** below 80%;
    - **worried** from 80% (pups look around, "!");
    - **glum** when over (pups sit and nap, "…", and only perk up when tapped).
  - The visits chip shows what's left of the overall budget ("$15.82 left", or "$X over budget"), the same figure as the Ledger, in the mood colour.
  - Tapped pups talk about the real numbers ("Coffee budget: $12.00 left (30%)"): always when it's tight, otherwise half the time. With no budget set they suggest making one.
  - The habit-loop plan is done (steps 1–6). Still open from the design: month-end report card, savings-step cheer. Also still open: animated sheets for the 5 new breeds, special treats that attract a breed, Lv3 signature outfits.
- **Habit loop step 5: Reminders + receipt photos** (2026-09-29). **Phones only**: the user said web doesn't need these, so both are hidden or skipped on web.
  - New native modules: `expo-notifications`, `expo-image-picker`, `expo-image-manipulator` (plugins and permission text in `app.json`).
  - Reminders (`lib/reminders.ts`, run by `useReminders()` in `_layout.tsx`): local notifications only. On open, on resume, when today counts, or when the setting changes, the app cancels everything and schedules the next 7 days at the chosen time (`reminderTimes` in `lib/dates.ts`, tested), skipping today once it counts. So they stop after 7 days without opening the app.
    - The text names that day's first pup from `dogsForDay`.
    - Permission is asked once, after the first "A pup is visiting!" welcome (`askOnce`).
    - The setting (on/off plus time in 30-min steps, default 8:00 PM) is in Me and stored in the local `meta` table under `reminder`.
  - Receipts (`lib/receipts.ts`): a camera chip on the add sheet opens a menu with Take photo / Choose from Photos / View / Remove.
    - The photo is shrunk to 1600px JPEG and uploaded **as soon as it's picked**, to `receipts/<user_id>/<entry_id>.jpg`. New entries get their id up front (`createEntry(..., id)`). Save waits for the upload. Offline, the upload fails with a clear hint and the entry saves without a photo.
    - `receipt_path` syncs like other entry fields. Removing the receipt or deleting the entry deletes the file (best effort).
    - Ledger rows show a thumbnail (signed URLs, cached by path + `updated_at`); tapping it opens `app/receipt.tsx` (full screen, pinch to zoom).
    - No Biscuit reward for receipts (the user's choice).
- **Yard polish** (2026-09-29):
  - Tap the visits/budget chip above + to fade it into a small paw bubble at bottom-left (tinted when the budget is tight or over); tap the bubble to bring it back. Saved per device in `meta` (`yard:chip`).
  - Check-in celebration (`components/day-reward.tsx`, replaces the old `RewardModal`): flame pops and wiggles over turning doodle sun rays, treats/biscuits/paws burst out, the streak number ticks up, a paw stamp thumps onto today's box (`StreakWeek`'s `stamp` slot), reward pills pop in, and "Woof!" flies them up to the wallet pills. Skipped when the phone's Reduce Motion is on.
  - To preview it, temporarily render `<DayRewardModal reward={{ streak: 7, slot: 7, treats: 3, biscuits: 50, sitter: true }} … />` in the yard.
- **Habit loop step 6: Sign-in** (2026-09-30), in the Me tab (`components/account-card.tsx`, `lib/auth.ts`).
  - Guest card with two modes: **Save this guest** (links email or Google to the guest, so the user id and all data stay) and **I have an account** (switches this phone to an existing account after a "Switch to your account?" warning; the sync engine clears the guest's local copy and pulls the account's data).
  - Email uses a 6-digit code: `updateUser({ email })` + `verifyOtp(type 'email_change')` to save; `signInWithOtp({ shouldCreateUser: false })` + `verifyOtp(type 'email')` to sign in.
  - Google uses `linkIdentity` / `signInWithOAuth` in a secure browser (`openAuthSessionAsync`) returning to `pawket://auth-callback` (`app/auth-callback.tsx` redirects to Me). The Google button only shows once Google is switched on in Supabase (read from the public `/auth/v1/settings`).
  - Signed in: shows the provider(s) + email and **Sign out** (blocked while changes are waiting to upload). Signing out starts a fresh guest on the phone.
  - Supabase errors are translated to plain words (`friendly()` in `lib/auth.ts`).
  - **Sign in with Apple is not built in**: its capability can't be built without a paid Apple Developer team ("No code signing certificates"). Add it back later with `npx expo install expo-apple-authentication`, `ios.usesAppleSignIn: true`, and `linkIdentity/signInWithIdToken({ provider: 'apple', token, nonce })` (Apple gets the SHA-256 of the nonce). Apple requires it on the App Store if Google sign-in is offered.
  - **Waiting on dashboard settings** (the app works as soon as these are on; see "Supabase auth settings to switch on" below).
- **Verified** in the iPhone 18 Pro simulator (step 5: permission prompt, 6 reminders at 8 PM rescheduled without duplicates, receipt upload / thumbnail / viewer / remove). Earlier steps also on web. Checks pass: `tsc`, `expo lint`, `jest` (24 tests: money math, schedule dates, reminder times, pup shuffle, budget talk). `expo-doctor` 21/21 after the 2026-09-29 Expo patch updates.

### In progress

- Nothing half-built. `HANDOFF.md` itself is not committed yet.

### Still open (not built in the real app)

- **Yard extras not ported yet:** pull-down daily receipt, sky parallax and drifting clouds, pan arrows/minimap, nearby pups reacting to a tap, +1 Biscuit for petting, +2 for income, edge auto-pan while carrying a pup. Closet/shop changes need a connection (they roll back offline).
- **Receipts:** on-device receipt scanning (read the total from the photo).
- **Real sign-in:** Apple / Google / email linked to the guest account. Turn on Supabase "leaked password protection" then.
- **Later:**
  - Daily check-in, streaks, gifts and achievements.
  - Reminders, Face ID lock and CSV export/import.
  - Multiple books (the table exists, but there's no UI yet).
  - Currency choice.
  - Widgets.
  - In-app purchases (RevenueCat), Sentry.
  - EAS builds for real phones, TestFlight, and Play internal testing.
- **Git:** `main` doesn't include the real app yet. Merge `phase-1-app-foundation` into `main` once the user approves. Local `main` is behind `origin/main`.

## 4. Specifics relied on

**Links and accounts**
- GitHub: https://github.com/briamh/pawket (private).
  - Branches: `main`, `feature/home-mockup`, `feature/dog-styles-wardrobe`, `phase-1-app-foundation`. Tag: `v2`.
- Supabase project **`pawket`**:
  - ref `zavrojhyxlqpttfppuiz`, region us-east-1, free plan, org "briamh's Org" (id gknrxidboxlbsawfazgb).
  - URL: https://zavrojhyxlqpttfppuiz.supabase.co
  - Anonymous sign-ins: ON.
- Migrations (all applied), in `supabase/migrations/`:
  - `20260927200000_init_ledger.sql`
  - `20260927201000_index_entries_book.sql`
  - `20260928120000_sync_support.sql`
  - `20260928160000_money_features.sql`
  - `20260929120000_yard.sql`
  - `20260929180000_paw_streak.sql`
  - `20260929200000_friendship.sql`
  - `20260929220000_unlocks.sql`
- Higgsfield: the user has **Plus** (~990 credits left), so art doesn't need rationing.
  - New icons are drawn as a 2×2 sheet with `art/icons/sheet_ui.png` as the style reference; new pups with `art/dogs/samoyed.png` + `shiba.png` as references on a flat `#C9D6E3` background.
  - Cut-outs go through `cut_background` in `scripts/export_assets.py`, then `python3 scripts/export_app_assets.py`.

**Key app files** (`app/src/`)
- `app/`: screens.
  - Tabs: `(tabs)/index|ledger|bills|savings|me`.
  - Sheets: `add`, `categories`, `category`, `budgets`, `budget`, `recurring`, `recurring-rule`, `account`, `account-edit`, `transfer`, `savings-plan`, `plan`.
- `db/`:
  - `schema.ts`: local migrations v1/v2 and the list of synced tables.
  - `sync.tsx`: push/pull engine plus `useSync`.
  - `ledger.ts`, `money.ts`, `recurring.ts`: data functions.
  - `write.ts`: queue/softDelete helpers.
  - `use-live-query.ts`, `events.ts`.
- `lib/`: `supabase.ts`, `session.tsx` (guest sign-in), `money.ts` (cents helpers), `dates.ts` (schedule math), `art.ts` (generated by `scripts/export_app_assets.py`: icons, stickers, `pups` poses, `artSize`), `database.types.ts`, `pups.ts` (dogs, items, backdrops, `dogsForDay`), `yard.tsx` (`YardProvider`/`useYard`: Biscuits, owned items, backdrop, outfits, pup style; cached in `meta`), `pup-anchors.json` + `pup-sprites.json` (outfit anchor points, copied from the mockup).
- Yard: `app/(tabs)/index.tsx` (yard + visit welcome), `app/closet.tsx`, `app/shop.tsx`, `app/dogex.tsx`, `components/pup.tsx` (pup + outfit), `components/yard-pup.tsx` (behaviour, gestures, tricks), `components/weather.tsx`, `db/visits.ts` (today's visits, welcomed list).
- `components/`: `ui.tsx`, `form.tsx`, `form-sheet.tsx`, `charts.tsx`, `date-picker.tsx`, `tab-bar.tsx`, `ledger-stats.tsx`, `ledger-accounts.tsx`.
- Config: `app/app.json` (includes `expo-build-properties` → `ios.enableSceneSupport: true`), `app/metro.config.js` (WASM + COOP/COEP headers), `app/eas.json`, `app/.env` (gitignored; `.env.example` is committed).

**Running**
- Mockup: `npm --prefix mockup run dev -- --host`, then http://localhost:5173. Phones on the same Wi-Fi use http://192.168.0.36:5173. Deep links look like `?view=ledger|bills|closet|shop|loading|…`.
- App (web plus the Metro server for the simulator): `cd app && npm run web` → http://localhost:8081. Launch config name: "pawket-app-web".
- iOS rebuild (only after adding a native module): `cd app && LANG=en_US.UTF-8 npx expo run:ios --no-bundler`.
- Simulator: iPhone 18 Pro, UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F`.
  - Reopen the app with `exp+pawket://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`.
- Checks: `npx tsc --noEmit && npx expo lint && npm test && npx expo-doctor`.
- Test guests in Supabase: web user `57edfb9a…` and simulator user `6cc25b55…`, plus a couple of stray test guests. They hold test data such as Rent, Boba Tea, a 52-Week plan and Japan trip. They can be cleared.

**Gotchas**
- iOS 27 SDK: needs the UIScene life cycle (the setting above).
- Tabs: `<TabSlot detachInactiveScreens={false}>` plus `zIndex: 10` on the tab bar, or tabs won't switch on iOS 27.
- Tab triggers must be written directly in `(tabs)/_layout.tsx`.
- No tap handlers on SVG shapes, because they break on web. Use `Pressable` overlays.
- `Bar` uses `flexGrow`, not `flex: 1`, or it collapses in columns.
- The simulator tap tool drops taps sent less than about 1 s apart.
- A cold simulator boot can show a blank screen for about a minute on first load.
- Typed routes only regenerate while the dev server runs.
- The iOS build must run from the space-free path.
- On web, `TabSlot` must keep `detachInactiveScreens` on: with it off, react-native-screens drops each tab's size and hiding. Native keeps it off (iOS 27 fix above).
- React Compiler is on. Gesture-handler v2 builds gestures during render, so `YardPup` opts out (`'use no memo'` + a scoped eslint-disable). Elsewhere keep renders pure (no refs, `Math.random`, `Date.now`).
- The browser pane's mobile viewport emulation reports a taller window than it shows; test web at the pane's own size.
- The dev server gets stopped between sessions. The simulator then runs a cached bundle and new images show blank, so restart it first: `preview_start {name: "pawket-app-web"}`.
- `app/src/lib/database.types.ts` is edited by hand to match each migration (there's no type-generation step).
- These must match between app and server:
  - `WEEK_REWARDS` (`components/streak-week.tsx`) ↔ `_count_day`
  - `FRIEND_LEVELS` (`lib/pups.ts`) ↔ `_level`
  - Prices in `lib/pups.ts` ↔ `public.shop_items` (treat 15, sitter 60)
- To test SQL functions, run them inside a `do $$ … raise exception … $$` block: it rolls back, and the results come back in the error message. Scratch guest: `effe0d4d…`.
- Simulator has no camera: test receipts with "Choose from Photos". `xcrun simctl addmedia <UDID> file.jpg` adds a photo.
- **After adding a config plugin or changing `app.json` native settings, run `npx expo prebuild --platform ios` before `expo run:ios`.** `ios/` already exists, so `run:ios` alone does not re-apply plugins. Missing this left out the camera permission text in step 5, and "Take photo" crashed the app (iOS kills apps that use the camera without `NSCameraUsageDescription`).
- Dev-build gotcha: launching the app *and* opening the dev-client URL at once can crash it ("app context has been lost"). Open the URL alone with the app closed.
- If `expo run:ios` fails at `pod install` after Expo patch updates, run `pod update ExpoModulesWorklets ExpoModulesCore --no-repo-update` in `app/ios`, then build again.
- The simulator guest (`6cc25b55…`) has a 7-day streak, Golden unlocked, and a $100 budget (pups "worried").
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit secrets.

### Supabase auth settings to switch on (the user does these in the dashboard)

1. **Custom SMTP** (Authentication → Emails → SMTP), e.g. Resend's free plan. The built-in sender only emails the project team, 2 per hour.
2. **Email templates** (Authentication → Emails → Templates): add `{{ .Token }}` to both *Magic link* and *Change email address*, e.g. `<p>Your Pawket code: <b>{{ .Token }}</b></p>`, so people get a 6-digit code.
3. **Manual linking** (Authentication → Sign In / Providers → "Allow manual linking"): needed for "Save this guest" with Google.
4. **Google** (Authentication → Sign In / Providers → Google): turn on with a Google Cloud OAuth client (Web application; redirect URI `https://zavrojhyxlqpttfppuiz.supabase.co/auth/v1/callback`).
5. **Redirect URLs** (Authentication → URL Configuration): add `pawket://**` and `exp+pawket://**`.
6. Leaked-password protection is not needed: Pawket has no passwords (codes and Google only). It also needs the Pro plan.

## 5. Exact next steps

1. `cd /Users/brianhuang/VibeCode-App-1 && git status && git log --oneline -1`. Expect a clean tree on `phase-1-app-foundation`.
2. Start the dev server (`preview_start {name: "pawket-app-web"}`) and reopen the simulator app with the URL above to confirm it loads.
3. Once the user has switched on the Supabase settings above, test email save/sign-in and Google on the simulator. Then offer the open items above and let the user pick.
4. After each step: run the checks, verify in the iOS simulator (the user focuses on mobile now; web just has to keep loading), commit, push, and update this file.

Before using any Expo API, read `app/AGENTS.md` (it says to fetch the Expo v57 docs first).
