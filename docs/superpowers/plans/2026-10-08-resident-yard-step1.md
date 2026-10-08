# Resident Yard — Step 1 Implementation Plan (levels, owned pups, Who's out today?)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pups live in the yard (the user chooses who's out, up to their spot count), XP and Pawket levels are earned from good-habit days, and logging makes the yard pups cheer instead of a new pup visiting.

**Architecture:**
- **Server:** state lives in Supabase (`wallets.xp/level/bought_spots`, `owned_pups`, `level_offers`, `profiles.yard`) and changes only through SECURITY DEFINER functions. XP is added in the existing `_count_day` / `_check_unlocks`.
- **App:** `YardProvider` (`lib/yard.tsx`) loads that state and exposes it. The yard screen draws `yard.yard`. Pure level maths lives in `lib/levels.ts`, with Jest tests.

**Tech Stack:** Expo SDK 57 (React Native, Expo Router, Reanimated 4, gesture-handler 2), Supabase Postgres (plpgsql), Jest.

**Spec:** `docs/superpowers/specs/2026-10-08-resident-yard-and-growing-up-design.md` (sections Game rules, Screens, Server, App, Testing; build step 1).

## Global Constraints

**Code style and tooling**
- Hand-formatted: no semicolons, single quotes, long lines allowed. **Never run prettier.** Match the surrounding comment density.
- Read `app/AGENTS.md` before touching any Expo API.
- React Compiler is on: use `.set()` / `.get()` on shared values in components. Gesture-handler components need `'use no memo'` (as in `YardPup`).

**Server**
- Migrations go in `supabase/migrations/`. Apply them with the Supabase MCP `apply_migration` to project `zavrojhyxlqpttfppuiz`.
- After each migration, edit `app/src/lib/database.types.ts` by hand (there's no type-generation step).
- Every function is `security definer` with `set search_path = ''`. Revoke from `public, anon`; grant to `authenticated`. New tables get row-level security, read own rows only.
- Test SQL inside `do $$ … raise exception '…' $$` (it rolls back). Act as a user with `perform set_config('request.jwt.claims', json_build_object('sub', <uuid>, 'role', 'authenticated')::text, true)`. Scratch guest: the wallet whose `user_id::text like 'effe0d4d%'`.

**Rules (values from the spec)**
- XP from L to L+1 = `50 × L`. Total XP for level L = `25 × L × (L − 1)`.
- Day XP = 10, plus the streak bonus: 3 days → +25, 7 → +50, 30 → +100. A month under budget = +100.
- Spots = `3 + (level ≥ 5) + (level ≥ 10) + bought_spots`. `bought_spots` ≤ 3. Prices are `[300, 600, 1000]`.
- Starters are `samoyed`, `pug` and `shiba`.
- Rarity weights: Common 4, Uncommon 3, Rare `1 + level / 4.0`, Legendary `1` if level ≥ 8, else `0`.
- Logging keeps paying 5 Biscuits for each of the first 3 expense categories a day (`claim_visits`, unchanged payout).

**Platforms and checks**
- Phones first: verify in the iPhone 18 Pro simulator (UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F`). Web only has to keep loading.
- Checks before each commit: `cd app && npx tsc --noEmit && npx expo lint && npm test`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A brand-new guest created after the migration** must get the 3 starters in `owned_pups` and in `profiles.yard`. Without a trigger or default they'd have an empty yard and no pups. Tested in Task 2 (`new user gets starters`).
2. **A level-up that crosses several levels at once** (for example, the backfill or a big bonus day) must create one offer per level and set `level` correctly. Tested in Task 2 (`_add_xp multi-level`).
3. **`set_yard` with more dogs than spots, an unowned dog, or a duplicate** must raise an error, and the yard must stay unchanged. Tested in Task 2.
4. **Feeding or patting a pup that's owned but not out** must be refused (feed raises an error, pat pays nothing). An owned pup that is out must work even if it never "visited". Tested in Task 2.
5. **Opening the app with entries already logged today** must not replay the cheer. Only an increase in today's visit count while the yard is open plays it. Tested in Task 4 (`cheerCount`).

---

### Task 1: Level maths (`lib/levels.ts`)

**Files:**
- Create: `app/src/lib/levels.ts`
- Test: `app/src/lib/__tests__/levels.test.ts`

**Interfaces:**
- Produces:
  - `xpForLevel(level: number): number`: total XP needed to reach `level`.
  - `levelFromXp(xp: number): number`
  - `progress(xp: number): { level: number; into: number; need: number }`: `into` = XP earned within this level, `need` = XP this level takes in total.
  - `dayXp(streak: number): number`
  - `spotCount(level: number, bought: number): number`
  - `spotPrice(bought: number): number | null`: `null` when `bought >= 3`.
  - `SPOT_LEVELS = [5, 10]`
  - `STARTERS = ['samoyed', 'pug', 'shiba'] as const`

- [ ] **Step 1: Write the failing tests** in `levels.test.ts`:
  - `xpForLevel`: 1 → 0, 2 → 50, 5 → 500, 10 → 2250.
  - `levelFromXp`: 0 → 1, 49 → 1, 50 → 2, 499 → 4, 500 → 5, 2250 → 10. Round trip: `levelFromXp(xpForLevel(L)) === L` for L = 1…30.
  - `progress(175)` → `{ level: 3, into: 25, need: 100 }`.
  - `dayXp`: 1 → 10, 3 → 35, 7 → 60, 30 → 110, 8 → 10.
  - `spotCount`: (1, 0) → 3, (5, 0) → 4, (10, 0) → 5, (10, 3) → 8, (4, 2) → 5.
  - `spotPrice`: 0 → 300, 1 → 600, 2 → 1000, 3 → null.
- [ ] **Step 2: Run them and confirm they fail.** Run `cd app && npx jest src/lib/__tests__/levels.test.ts`. Expected: FAIL, cannot find module `../levels`.
- [ ] **Step 3: Implement `levels.ts`** using the constants in Global Constraints. Add a header comment saying the numbers must match `_add_xp` / `_count_day` in the server migration (the same pattern as `FRIEND_LEVELS` ↔ `_level`).
- [ ] **Step 4: Run the tests and confirm they pass.** Same command. Expected: PASS.
- [ ] **Step 5: Commit** with the message `Levels: XP curve, day XP, spot count and prices`.

### Task 2: Server migration (`20261008120000_resident_yard.sql`)

**Files:**
- Create: `supabase/migrations/20261008120000_resident_yard.sql`
- Modify: `app/src/lib/database.types.ts` (Tables: `owned_pups`, `level_offers`; wallets: `xp`, `level`, `bought_spots`; profiles: `yard: string[]`; Functions: `set_yard`)

**Interfaces:**
- Consumes:
  - the existing `_streak(uid, date)`, `_level(int)` and `daily_bonuses`;
  - `_count_day(uid, date, kind)`: the latest body is in `20260929200000_friendship.sql`;
  - `_check_unlocks(uid, date, tz)`: the latest is in `20260929220000_unlocks.sql`;
  - `feed_pup(text, text)`: the latest is in `20260929220000_unlocks.sql`;
  - `pet_pup(text, text)` from `20261005120000_yard_extras.sql`.
- Produces (server):
  - **Tables:**
    - `owned_pups(user_id uuid, dog text, stage smallint default 1, source text, created_at)`, primary key `(user_id, dog)`;
    - `level_offers(user_id uuid, level int, options text[], picked text, created_at)`, primary key `(user_id, level)`.
  - **Wallet columns:** `xp int default 0`, `level int default 1`, `bought_spots int default 0 check 0..3`.
  - **Profile column:** `yard text[] not null default '{samoyed,pug,shiba}'`.
  - **`_offer_options(p_uid uuid, p_level int) returns text[]`:** up to 3 unowned breeds, weighted by rarity. Use this sampling:

    ```sql
    -- weighted sample without replacement (Efraimidis–Spirakis)
    select coalesce(array_agg(dog), '{}') from (
      select b.dog from (values ('samoyed','Common'),('pug','Common'),('shiba','Uncommon'),('corgi','Uncommon'),
        ('pomeranian','Rare'),('dachshund','Rare'),('husky','Rare'),('golden','Uncommon'),('beagle','Common'),
        ('frenchie','Rare'),('poodle','Rare'),('bernese','Legendary')) b(dog, rarity),
      lateral (select case b.rarity when 'Common' then 4 when 'Uncommon' then 3
        when 'Rare' then 1 + p_level / 4.0 else case when p_level >= 8 then 1 else 0 end end as w) wt
      where wt.w > 0 and not exists (select 1 from public.owned_pups o where o.user_id = p_uid and o.dog = b.dog)
      order by -ln(random()) / wt.w limit 3) s;
    ```

    The rarities must match `DOGS` in `app/src/lib/pups.ts`.
  - **`_add_xp(p_uid uuid, p_xp int) returns jsonb`:**
    - adds XP;
    - for each level crossed (while `xp >= 25 * (level + 1) * level`), increments `level`, then inserts a `level_offers` row if `_offer_options` isn't empty, otherwise adds `level * 20` Biscuits;
    - returns `{ xp, level, levels_gained }`.
  - **`_count_day`:** same body as now, plus `perform public._add_xp(p_uid, 10 + case v_streak when 3 then 25 when 7 then 50 when 30 then 100 else 0 end)` before the return.
  - **`_check_unlocks`:**
    - same body as now;
    - when the Frenchie budget condition is true, `insert into daily_bonuses (p_uid, (v_month - interval '1 month')::date, 'budget:' || to_char(v_month - interval '1 month', 'YYYY-MM')) on conflict do nothing`, and if a row was inserted, `perform _add_xp(p_uid, 100)`;
    - also `insert into owned_pups (user_id, dog, source) select p_uid, k, 'milestone' from unnest(v_earned) k on conflict do nothing`.
  - **`set_yard(p_dogs text[]) returns text[]`:**
    - raises `'not your pup'` if any dog isn't owned, `'duplicate pup'` on repeats, and `'only N spots'` if `cardinality > spots`;
    - writes `profiles.yard` and returns it.
  - **`feed_pup`:** the "visited today" check becomes `exists owned_pups … and p_dog = any(profiles.yard)`. The error text stays `'that pup is not visiting today'` so the app's message mapping still works.
  - **`pet_pup`:** the same check, returning null when the pup isn't out.
  - **Trigger** `wallets_starters`: after insert on `public.wallets`, insert the 3 starters into `owned_pups` (source `'starter'`, on conflict do nothing).
  - **Backfill:**
    - `owned_pups` = starters for every wallet, plus distinct non-null `pup_visits.dog` (`'met'`), plus `unlocks.key` (`'milestone'`);
    - `wallets.xp = 10 × count(day_marks)` and `level = levelFromXp(xp)`, computed with `floor((1 + sqrt(1 + 4 * xp / 25.0)) / 2)`;
    - `profiles.yard` = up to 3 owned dogs ordered `source = 'met'` first, then `created_at`.

- [ ] **Step 1: Write the migration.** Revoke and grant as in Global Constraints. The tables get policy `"Own … : read"`.
- [ ] **Step 2: Apply it** with `apply_migration` (name `resident_yard`). Expected: success.
- [ ] **Step 3: Run the SQL rule tests**, one `do` block per group, as the scratch guest. Each block raises the observed values. Expected:
  - `set_yard`: 3 owned → ok; 4 dogs at level 1 → `'only 3 spots'`; `'golden'` (not owned) → `'not your pup'`; `{pug,pug}` → `'duplicate pup'`; `profiles.yard` unchanged after each error.
  - `_add_xp multi-level`: wallet at xp 0, level 1 + `_add_xp(uid, 500)` → level 5, `levels_gained` 4, 4 `level_offers` rows, each with 1–3 options, none owned, no `'bernese'`.
  - `feed_pup` / `pet_pup` on an owned pup that isn't out → feed raises, pat returns null. After `set_yard` including it → pat returns the balance.
  - `new user gets starters`: insert a throwaway `auth.users` row (or call the trigger function directly) → 3 `owned_pups` rows and `profiles.yard = {samoyed,pug,shiba}`.
  - Backfill for the simulator guest: owned includes `pug`, `corgi` and `dachshund`; `yard` has length ≤ 3; `xp = 10 × day_marks`.
- [ ] **Step 4: Run the security advisor** (`get_advisors`). Expected: no new ERROR-level findings.
- [ ] **Step 5: Edit `database.types.ts`, run `npx tsc --noEmit`, and commit** with the message `Resident yard server: levels, owned pups, set_yard, starters, backfill`.

### Task 3: `YardProvider` loads levels, owned pups and the yard

**Files:**
- Modify: `app/src/lib/yard.tsx`
- Modify: `app/src/app/dogex.tsx:17` (met becomes owned)
- Modify: `app/src/lib/reminders.ts:105` (the first yard pup names the reminder)
- Modify: `app/src/app/add.tsx:115-118` (always `router.back()`; remove the `todaysVisits` / `getWelcomed` import)

**Interfaces:**
- Consumes: Task 1 (`spotCount`, `progress`); Task 2 (tables, columns and `set_yard`).
- Produces on `useYard()`:
  - `owned: string[]` (dog ids, in order of `created_at`)
  - `yard: string[]`
  - `xp: number`
  - `level: number`
  - `boughtSpots: number`
  - `spots: number`
  - `setYard(dogs: string[]): Promise<void>`: optimistic, rolls back with `"Couldn't save. Check your connection."` on error, and maps `'only'` to `"No free spots"`.
- Removes: `dogsToday`, `met`, `metBefore`, `unlockedBefore`, the `metDogs()` helper, and the `p_dogs` argument (call `claim_visits` with just `p_tz`).
- `YardData` and the cached `meta` blob gain the new fields, so the yard looks right offline.

- [ ] **Step 1: Load the new state.** Extend the initial `Promise.all` with the `owned_pups` select (`dog, stage`), the wallet's `xp, level, bought_spots`, and the profile's `yard`. Keep `stage` in an `owned` map for step 3 later: `ownedStages: Record<string, number>`.
- [ ] **Step 2: Add `setYard`.** It calls `supabase.rpc('set_yard', { p_dogs })` and applies the server's returned array.
- [ ] **Step 3: Refresh the level after counting days.** After `claim_day`, `mark_no_spend` and `feed_pup`, re-read the wallet's `xp, level` (one select) so the badge updates.
- [ ] **Step 4: Fix the callers.** In Dog-ex, "met" becomes `owned.includes(id)`. The reminder name uses `dogById(yard[0] ?? 'samoyed').name`; pass the first yard dog in from `useReminders`. `add.tsx` always calls `router.back()`.
- [ ] **Step 5: Run the checks and confirm they pass:** `npx tsc --noEmit && npx expo lint && npm test`. Commit with the message `Yard provider: owned pups, levels, setYard; drop daily shuffle`.

### Task 4: The yard draws residents and cheers on logging

**Files:**
- Modify: `app/src/app/(tabs)/index.tsx`
- Modify: `app/src/components/yard-pup.tsx` (add a `cheerAt?: number` prop next to `fedAt`)
- Create: `app/src/lib/cheer.ts` and `app/src/lib/__tests__/cheer.test.ts`
- Modify: `app/src/db/visits.ts` (delete `getWelcomed` / `markWelcomed`; keep `todaysVisits`)

**Interfaces:**
- Consumes: Task 3 (`yard`, `level`, `xp`, `spots`).
- Produces: `cheerCount(prev: number | null, next: number): boolean`. It returns true only when `prev !== null && next > prev`, meaning the first reading after opening never cheers.

- [ ] **Step 1: Write the failing test** `cheerCount`: (null, 2) → false, (1, 1) → false, (1, 2) → true, (2, 1) → false.
- [ ] **Step 2: Run it and confirm it fails.** Run `npx jest src/lib/__tests__/cheer.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `cheer.ts`.** Run the test and confirm it passes.
- [ ] **Step 4: Change the yard.**
  - Render `yard.yard.map(dogById)` as `YardPup`, keyed by dog plus style. `slot` is the index; `isNew` is false.
  - Delete `VisitModal`, `welcomed`, `justWelcomed`, `arriving` and `welcome()`. Report-card gating keeps `quiet = !yard.reward && !yard.newUnlocks[0]`.
  - Keep the `todaysVisits` live query only for the count: a ref holds the previous count, reset when `day` changes. When `cheerCount` is true, set `cheerAt = Date.now()` for all pups and flash `"Your pups cheered! 🦴 +5"`.
  - The `YardPup` `cheerAt` effect does the same as `fedAt`: `stopAct(); rest(4000); react('hop'); burst('heart', 3)`.
  - `DayReceipt`'s `server` prop = `dogById(yard.yard[0] ?? 'samoyed').name`.
- [ ] **Step 5: Run the checks and confirm they pass.** Commit with the message `Yard: residents stay; logging makes them cheer`.

### Task 5: Who's out today? (`/yard-picker`)

**Files:**
- Create: `app/src/app/yard-picker.tsx`
- Modify: `app/src/app/_layout.tsx` (add `<Stack.Screen name="yard-picker" …>` in the same style as `closet` / `shop`)
- Modify: `app/src/app/(tabs)/index.tsx` (the visits chip text becomes ``${yard.yard.length}/${yard.spots} pups out``, plus the budget part; tapping it opens `/yard-picker`; the tuck-away toggle moves to a long press, keeping the paw bubble)

**Interfaces:**
- Consumes: Task 3 (`owned`, `yard`, `spots`, `level`, `boughtSpots`, `setYard`); Task 1 (`spotPrice`, `SPOT_LEVELS`).

- [ ] **Step 1: Build the screen.** Title "Who's out today?" and the subtitle ``${yard.length} of ${spots} spots``.
  - **Grid of `DOGS`:**
    - Owned pups show a `Pup` sticker with the name. A check-mark badge shows when the pup is out. Tapping toggles it via `setYard`. Adding when full flashes "No free spots — take a pup in first".
    - Unowned breeds show a grey silhouette (the Dog-ex style) with "Find at a level-up", or the milestone goal text when `dog.unlock` is set.
  - **Spots row:** each next locked level spot reads "Unlocks at Lv 5" or "Lv 10". The next buyable spot shows `spotPrice(boughtSpots)` 🦴 with a **disabled** "Coming next update" button (buying is in step 2).
- [ ] **Step 2: Run the checks and confirm they pass.** Typed routes need the dev server running. Commit with the message `Who's out today? picker`.

### Task 6: Level badge and read-only `/level`

**Files:**
- Create: `app/src/components/level-badge.tsx`
- Create: `app/src/app/level.tsx`
- Modify: `app/src/app/_layout.tsx` (add a `<Stack.Screen name="level">`)
- Modify: `app/src/app/(tabs)/index.tsx` (the badge sits in `hudLeft` under the treats pill)

**Interfaces:**
- Consumes: Task 1 (`progress`, `xpForLevel`, `SPOT_LEVELS`); Task 3 (`xp`, `level`).
- Produces: `LevelBadge({ xp }: { xp: number })`. It's a pill reading `Lv N` with a thin `Bar` (from `components/ui`) showing `into/need`, and tapping it opens `/level`.

- [ ] **Step 1: Build `LevelBadge`.** Use `Bouncy` for the press, the same look as `BiscuitPill`, and `accessibilityLabel` = ``Pawket level ${level}, ${into} of ${need} XP``.
- [ ] **Step 2: Build `/level`.**
  - A big `Lv N`, a progress bar, and "N XP to level N+1".
  - "How to earn XP": +10 each day that counts; +25 / +50 / +100 at 3 / 7 / 30-day streaks; +100 for a month under budget.
  - "What's next": the next 5 levels, each with "Choose a new friend", plus "+1 yard spot" at levels 5 and 10.
- [ ] **Step 3: Run the checks and confirm they pass.** Commit with the message `Level badge and Pawket Level screen`.

### Task 7: Simulator verification

- [ ] **Step 1: Start the dev server and reload the app on the simulator.** Start `preview_start {name: "pawket-app-web"}`, then open the dev-client URL.
- [ ] **Step 2: Check each behaviour.**
  - The yard shows the simulator guest's backfilled yard.
  - The badge shows the backfilled level and XP.
  - Who's out today?: taking a pup in removes it from the yard, putting it out adds it, and a 4th pup shows "No free spots".
  - Logging an expense in a new category: the pups cheer and +5 is paid. Relaunching the app doesn't cheer again.
  - Feeding and patting a pup that's out still work.
  - `/level` renders.
  - Web loads with no new console errors.
- [ ] **Step 3: Take a screenshot as proof, then push.**

## Steps 2–4 (planned in detail after step 1 ships, each on the user's "go")

- **Step 2, picks and spots:**
  - `pick_pup(p_level, p_dog)` and `buy_spot()` on the server;
  - a level-up card queued after `DayRewardModal` (reading unpicked `level_offers`);
  - Buy buttons enabled in the picker;
  - a pending offer and past picks on `/level`.
- **Step 3, growing up:**
  - `set_stage(p_dog, p_stage)`, plus `STAGE_LEVELS = [0, 2, 4]` and `STAGE_SCALE = [1, 1.2, 1.45]` in `levels.ts`;
  - the Grow row in `PupCard` and the "can grow up" card;
  - `Pup` drawing `stickers[`${dog}_${stage}`]` and stage anchors;
  - Samoyed Teen and Big dog via Higgsfield, then stop for the user's style approval.
- **Step 4, remaining art:** Teen and Big dog art for the other 11 breeds, plus anchors, exported through `scripts/export_assets.py` and `scripts/export_app_assets.py`.
