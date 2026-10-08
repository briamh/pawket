# Pawket — context handoff (as of 2026-10-08, in the middle of the "resident yard" redesign)

Paste this into a new chat to continue. The project lives at `/Users/brianhuang/VibeCode-App-1` (a git repo, branch **`phase-1-app-foundation`**).

**Read first, in this order:**
1. This file.
2. The approved spec: `docs/superpowers/specs/2026-10-08-resident-yard-and-growing-up-design.md`.
3. The step 1 build plan: `docs/superpowers/plans/2026-10-08-resident-yard-step1.md`.
4. The progress log for that plan: `.superpowers/sdd/2026-10-08-resident-yard-step1/progress.md`. It's git-ignored and only exists on this Mac. It lists each finished task and every judgement call made along the way.
5. `app/AGENTS.md` before touching any Expo API.

## 0. Where things stand right now

- **The yard is being redesigned.** Pups now **live in the yard** instead of visiting when you log. The user chooses who's out. A Pawket **level** (from XP) unlocks yard spots and new breeds. Pups will later **grow up** (Pup → Teen → Big dog).
- **Step 1 of 4 is built and committed, but not finished:**
  - Tasks 1–6 of the plan are committed: `80202f0` … `8b9e3b3`.
  - **Task 7 (simulator check) is partly done.** The yard, the level badge and the Who's out today? picker render on the iPhone 18 Pro simulator. Toggling a pup was checked on web, and the server saved it.
  - **Still to check on the phone:** toggling pups in the picker, logging a new expense category (pups should cheer, toast "Your pups cheered! 🦴 +5", +5 Biscuits, and no second cheer after relaunching), and the `/level` screen.
  - **Then the final review.** Run one review of everything built in step 1, as the `superpowers:executing-plans` skill describes. Fix Critical/Important findings with a failing test first, then **push**: the branch is **6 commits ahead of origin**.
- **The evolutions (Teen and Big dog) aren't started.** The user asked on 2026-10-08 whether they'd been made: not yet. They're step 3. I offered to make the two Samoyed drawings early so the user can approve the look. Wait for the user's choice.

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
  - **Only update this file when they ask.** They asked on 2026-10-08.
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
| **Stages:** Pup (today's art) → Teen at friendship Lv 2 → Big dog at Lv 4. You can switch back at any time. **Stickers only** (24 Higgsfield drawings), **Samoyed first** for the user's style approval | The user's choice. Animated grown-up poses can come later. |
| Yard extras: pull-down receipt, pan arrows and minimap (fade when idle), nearby pups react, +1 Biscuit for the first pat of each pup per day, +2 for logging income once a day, auto-pan when carrying a pup to the edge | Ported from the mockup on 2026-10-05. |
| Notifications are always gentle (at most 1 a day, pause after 7 quiet days); hearts fade slowly but never below the level reached; no-spend days max 2 per 7 | The user's choices. |
| Report card grade = budget (×2) + days logged, A–D, never F | Gentle, Duolingo-style. |

## 3. Current state

### Done and pushed (up to `b405e0e`)

- **Web mockup** (`mockup/`; tag `v2`). Reference only now.
- **Phase 1 and the money features:**
  - ledger, categories, budgets and repeating entries;
  - accounts and transfers, stats, Bills and Savings plans;
  - offline sync.
- **Yard** (older work):
  - living pups (wander, tricks, drag) and the animated sky;
  - Pup Closet, Yard Shop, Dog-ex;
  - Paw Streak and dog sitters, friendship and feeding, 5 milestone pups;
  - budget mood, gentle reminders, receipt photos;
  - check-in celebration, shop treats tab, month-end report card.
- **`e03c0f7` yard extras:**
  - pull-down café receipt (`components/day-receipt.tsx`);
  - ‹ › arrows and minimap;
  - nearby pups perk up when one is tapped;
  - pat +1 and income +2 Biscuits (server `pet_pup`, `claim_income`, `daily_bonuses` table);
  - edge auto-pan while carrying a pup.
- **`b405e0e` fixes:**
  - the arrows and minimap show while the yard moves or a pup is carried, then fade after 1.5 s (`chrome` shared value in `app/(tabs)/index.tsx`), and hidden arrows don't catch taps;
  - a carried pup can now pan toward both edges (the pan loop's frame handle wasn't being cleared).
- **`6c67026` spec** and **`56eba30` plan** for the resident yard. Both are pushed.
- `main` was fast-forwarded to `3eaff72` (v4) on 2026-10-05. It doesn't have anything after that yet.

### Committed but NOT pushed (resident yard step 1, tasks 1–6)

- **`80202f0`:** `app/src/lib/levels.ts` (`xpForLevel`, `levelFromXp`, `progress`, `dayXp`, `spotCount`, `spotPrice`, `SPOT_LEVELS`, `STARTERS`), with tests.
- **`607e00a`:** migration `supabase/migrations/20261008120000_resident_yard.sql`, **already applied** to Supabase.
  - **New columns:** wallets `xp`, `level`, `bought_spots`; profiles `yard text[]`, defaulting to the 3 starters.
  - **New tables:** `owned_pups(dog, stage, source)` and `level_offers(level, options, picked)`.
  - **New functions:**
    - `_give_starters` (trigger: every new wallet owns samoyed, pug and shiba);
    - `_offer_options` (weighted sample);
    - `_add_xp` (handles multi-level jumps and creates the offers);
    - `set_yard(p_dogs)`;
    - `_in_yard`.
  - **Changed functions:**
    - `_count_day` now adds XP;
    - `_check_unlocks` adds milestone pups to `owned_pups` and pays +100 XP for a month under budget;
    - `feed_pup` / `pet_pup` now require the pup to be owned **and** out (the error text still says "not visiting today" so the app's message mapping keeps working).
  - **Backfill:**
    - owned pups = pups already met + starters + milestone pups;
    - yard = up to 3, met pups first;
    - xp = 10 × days counted.
  - **Tested** with rollback blocks; the details are in the progress log.
- **`1037b8b`:** `lib/yard.tsx` (`YardProvider`):
  - exposes `pups` (owned dog ids), `stages`, `yard`, `xp`, `level`, `boughtSpots`, `spots` and `setYard()`;
  - `loadPups()` / `refreshPups()` reload them after claim_day, no-spend and feeding;
  - removed: `dogsToday`, `met`, `metBefore`, `unlockedBefore` and the welcome flow;
  - Dog-ex uses `pups`, and the reminder text names the first pup that's out.
  - Note: **`owned` still means bought shop items**, which is why owned pups are called `pups`.
- **`bc287a7`:** the yard draws `yard.yard`, and the "A pup is visiting!" pop-up is gone.
  - The cheer: `lib/cheer.ts` (`cheerCount`, tested). `index.tsx` counts today's new categories with React's "adjust state during render" pattern and passes `cheerAt={cheers}` to `YardPup`, which hops and shows hearts.
  - The notification-permission prompt (`askOnce`) now appears on the first cheer.
  - `db/visits.ts` keeps only `todaysVisits`.
- **`1f2fa69`:** `app/yard-picker.tsx`, the **Who's out today?** sheet.
  - It has the owned grid with ✓ toggles, unfound silhouettes ("Find at a level-up", plus the goal for milestone breeds), and the spot rows: locked "Unlocks at Lv 5/10", and the next buyable spot shown with a **disabled** "Coming next update" button.
  - The yard chip reads "N/M pups out": tapping it opens the picker, and a long press tucks it into the paw bubble.
- **`8b9e3b3`:**
  - `components/level-badge.tsx`: "Lv N" plus an XP bar under the treats pill;
  - `app/level.tsx`: the read-only Pawket Level screen (level, XP bar, how to earn XP, the next 5 levels).
- **Checks:** `tsc` and `expo lint` are clean, and `npm test` passes **37/37**.

### Simulator test player (after the iPhone 18 Pro was erased on 2026-10-05)

- Guest `2f3371f9…`: level 1, 10 XP, about 219 Biscuits, 1 treat.
- Owns pug, corgi, dachshund, samoyed and shiba. Its yard is Bean, Waffles and Noodle (pug, corgi, dachshund).
- The web guest is `46e14a74…`, and the scratch guest for SQL tests is the wallet whose `user_id::text like 'effe0d4d%'`.

## 4. Next steps (in order; each step needs the user's "go")

1. **Finish step 1:**
   - Do the rest of the plan's Task 7 checks in the simulator (above).
   - Run the final review of everything built since `56eba30`, using the `superpowers:executing-plans` final-review section. The subagent-driven-development skill has a `review-package` script; its `task-done` script was **blocked by a safety check**, so write progress-log lines by hand.
   - Fix Critical/Important findings with a failing test first.
   - Then **`git push`**, and delete `.superpowers/sdd/2026-10-08-resident-yard-step1/` once the review is clean.
2. **Step 2, picks and spots.** Write its detailed plan first with `superpowers:writing-plans`. It covers:
   - server functions `pick_pup(p_level, p_dog)` (only from that level's offer, once, not already owned; puts the pup out if there's a free spot) and `buy_spot()` (300/600/1,000, at most 3);
   - a **level-up card** queued after `DayRewardModal`, which reads unpicked `level_offers` and shows "Choose a new friend" with 2–3 stickers;
   - enabling the Buy button in the picker;
   - the pending offer and past picks on `/level`.
3. **Step 3, growing up:**
   - **Server:** `set_stage(p_dog, p_stage)`. Stage 2 needs `_level(hearts) >= 2`, stage 3 needs `>= 4`, and stage 1 is always allowed.
   - **`levels.ts`:** add `STAGE_LEVELS = [0, 2, 4]` and `STAGE_SCALE = [1, 1.2, 1.45]`.
   - **Pup card:** a **Grow** row (Pup / Teen / Big dog), with locked stages showing their friendship level.
   - **"Bean can grow up!" card:** Grow now / Later.
   - **Drawing:** `components/pup.tsx` draws `stickers[\`${dog}_${stage}\`]` for stages 2–3, and Animated mode draws grown stages as stickers (as `drawStyle()` does for the milestone breeds). Anchors are keyed by `${dog}_${stage}`.
   - **Art:** Samoyed Teen and Big dog via Higgsfield, then **stop for the user's style approval**.
4. **Step 4, the rest of the art:** Teen and Big dog for the other 11 breeds, plus anchors.
5. **Older open items** (not started):
   - **Habit-loop ideas:** savings cheer; friendship rewards (Lv1 greeting line, Lv3 signature outfits that need art, Lv5 gold Dog-ex frame); special treats that attract a breed; animated sheets for the 5 milestone breeds.
   - **Turning on what's UI-only:** sign-in (the Supabase dashboard steps below, then `SIGN_IN_LIVE = true`; Apple needs a paid developer team) and real-money packs (RevenueCat).
   - **Later:** reading the total from receipt photos, Face ID lock, CSV import/export, multiple books, currency choice, widgets, Sentry, and EAS / TestFlight / Play builds.
   - **Known bug, now gone:** the "welcome only shows after relaunch" bug disappeared with the welcome pop-up. There is a task chip for it that can be dismissed.
   - **Merge to `main`** again when the user asks.

## 5. Specifics relied on

**Links and accounts**
- GitHub: https://github.com/briamh/pawket (private).
  - Branches: `main` (at v4), `phase-1-app-foundation` (all current work), plus the older `feature/*` branches.
  - Tags: `v2`, `v3`, `v4`.
- Supabase project **`pawket`**:
  - ref `zavrojhyxlqpttfppuiz`, us-east-1, free plan, org "briamh's Org" (`gknrxidboxlbsawfazgb`);
  - URL https://zavrojhyxlqpttfppuiz.supabase.co;
  - anonymous sign-ins are on.
  - Apply migrations with the Supabase MCP `apply_migration`.
- Migrations (all applied), in `supabase/migrations/`:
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
- Higgsfield: the user has **Plus**.
  - New icons are drawn as a 2×2 sheet with `art/icons/sheet_ui.png` or `sheet_streak_treats.png` as the style reference (`media_upload`, PUT the bytes with curl, `media_confirm`, then pass the media id).
  - New pups use `art/dogs/samoyed.png` and `shiba.png` as references, on flat `#C9D6E3`.
  - Cut-outs go through `cut_background` in `scripts/export_assets.py` (it takes `holes` to clear enclosed gaps; white fur can turn see-through), then `python3 scripts/export_app_assets.py` regenerates `app/src/lib/art.ts`.

**Key app files** (`app/src/`)
- **Screens (`app/`):**
  - tabs: `(tabs)/index` (yard) and `ledger`, `bills`, `savings`, `me`;
  - sheets: `add`, `categories`, `category`, `budgets`, `budget`, `recurring`, `recurring-rule`, `account`, `account-edit`, `transfer`, `savings-plan`, `plan`, `checkin`, `closet`, `shop`, `dogex`, `report`, `receipt`, **`yard-picker`**, **`level`**, plus `auth-callback`;
  - every new sheet needs a `<Stack.Screen>` in `app/_layout.tsx`.
- **Data (`db/`):** `schema.ts`, `sync.tsx`, `ledger.ts`, `money.ts`, `recurring.ts`, `write.ts`, `use-live-query.ts`, `events.ts`, `visits.ts` (`todaysVisits` only).
- **`lib/`:**
  - `supabase.ts`, `session.tsx`, `money.ts`, `dates.ts`;
  - `art.ts` (generated);
  - `database.types.ts` (**edited by hand** after each migration);
  - `pups.ts` (dogs, items, backdrops, `dogById`; `dogsForDay` is still used only by the report card's pup of the month);
  - `yard.tsx` (`YardProvider`);
  - `levels.ts`, `cheer.ts`, `reminders.ts`, `receipts.ts`, `auth.ts`, `budget-talk.ts`, `report-card.ts`;
  - tests live in `lib/__tests__/`.
- **Yard components:**
  - `components/pup.tsx` (pup plus outfit; `drawStyle`);
  - `components/yard-pup.tsx` (behaviour, gestures, `poke`, edge pan, `cheerAt`, `fedAt`);
  - `sky.tsx`, `weather.tsx`, `day-receipt.tsx`, `day-reward.tsx`, `streak-week.tsx`, `level-badge.tsx`, `bouncy.tsx`, `account-card.tsx`.

**Running**
- **Dev server (web plus Metro for the simulator):** `preview_start {name: "pawket-app-web"}`, which runs `cd app && npm run web` on port 8081. It gets stopped between sessions, so restart it first.
- **Simulator:** iPhone 18 Pro, UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F`.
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
- `profiles` is writable from the app, so `profiles.yard` could be tampered with. That's why `_in_yard` also checks `owned_pups`.

**Simulator and its tap tool**
- The first tap after a launch or reload is often dropped. Taps can queue and land seconds later, so space them out and re-screenshot.
- If taps stop arriving entirely, `detach` then `attach` the panel.
- `xcrun simctl openurl` often shows an "Open in Pawket?" prompt; tap Cancel or Open.
- Edge-of-screen swipes trigger iOS gestures.
- **The simulator can wedge** ("Data Migration Failed", stuck on the Apple logo, `simctl` hanging). On 2026-10-05 only **erasing** it fixed it, and that wiped the old test guest. Try `xcrun simctl shutdown` + `boot` first, then `killall -9 com.apple.CoreSimulator.CoreSimulatorService`, then erase as a last resort (ask the user first).
- After an erase, Pawket must be reinstalled from the DerivedData path above.
- A cold boot can take a few minutes. Wait for SpringBoard with `xcrun simctl spawn <UDID> launchctl print system | grep SpringBoard`.
- `open -a Simulator` fails on this Mac; the panel works without it.
- **Long-running checks:** foreground `sleep` is blocked, so use background Bash or Monitor with an `until` loop.

**Other**
- Dev-build gotcha: launching the app **and** opening the dev-client URL at once can crash it ("app context has been lost"). Open the URL alone with the app closed.
- If `expo run:ios` fails at `pod install` after Expo patch updates, run `pod update ExpoModulesWorklets ExpoModulesCore --no-repo-update` in `app/ios`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit secrets (`app/.env` is git-ignored).

### Supabase auth settings to switch on later (the user does these in the dashboard)

1. Custom SMTP (for example Resend).
2. Email templates with `{{ .Token }}` (for *Magic link* and *Change email address*).
3. "Allow manual linking".
4. Google provider (redirect URI `https://zavrojhyxlqpttfppuiz.supabase.co/auth/v1/callback`).
5. Redirect URLs `pawket://**` and `exp+pawket://**`.

Then set `SIGN_IN_LIVE = true` in `components/account-card.tsx`.

## 7. Exact next steps for a new chat

1. `cd /Users/brianhuang/VibeCode-App-1 && git status -sb && git log --oneline -8`. Expect a clean tree on `phase-1-app-foundation`, 6 commits ahead of origin (if this handoff is itself committed, 7).
2. Read the spec, the plan and the progress log listed at the top.
3. Start the dev server (`preview_start {name: "pawket-app-web"}`), boot the simulator if needed, and launch Pawket.
4. Ask the user which to do first: **finish step 1** (phone checks, review, push), or **make the Samoyed Teen and Big dog drawings early** to approve the evolution look. Wait for "go".
5. After each step: run the checks, verify in the iOS simulator, commit and push. Update this file and tag a new version only when the user asks.
