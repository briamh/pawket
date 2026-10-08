# Resident Yard — Step 2 Implementation Plan (picks and spots)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each level-up lets you choose a new breed from a saved offer, and you can buy up to 3 extra yard spots with Biscuits.

**Architecture:**
- **Server:** two new SECURITY DEFINER functions, `pick_pup` and `buy_spot`. Each writes in one atomic `update … returning`, so double taps can't pay or pick twice. Offers already exist: `_add_xp` writes `level_offers` since step 1.
- **App:** `YardProvider` also loads `level_offers` and exposes `pickPup` / `buySpot`. A new `/level-up` sheet does the choosing. The yard opens it once per offer, using the same "push a route when quiet" pattern as the report card. The picker's Buy button and `/level` (pending offer, past picks) call the same provider actions.

**Tech Stack:** Expo SDK 57 (React Native, Expo Router, Reanimated 4), Supabase Postgres (plpgsql), Jest.

**Spec:** `docs/superpowers/specs/2026-10-08-resident-yard-and-growing-up-design.md`. The relevant sections are Game rules (Level-up offer, All breeds owned, Spots), Screens (`/yard-picker`, Level-up card, `/level`), Server (`pick_pup`, `buy_spot`), and build step 2.

## Global Constraints

**Code style and tooling**
- Hand-formatted: no semicolons, single quotes, long lines allowed. **Never run prettier.** Match the surrounding comment density.
- Read `app/AGENTS.md` before touching any Expo API.
- React Compiler is on: use `.set()` / `.get()` on shared values. The `react-hooks/set-state-in-effect` lint rule is strict, so use "adjust state during render" or callbacks.
- Every new sheet needs a `<Stack.Screen name="…" options={{ presentation: 'modal' }} />` in `app/src/app/_layout.tsx`.
- Typed routes: `router.push('/level-up')` won't typecheck until the dev server regenerates `.expo/types/router.d.ts`, so start it and wait.

**Server**
- New migration: `supabase/migrations/20261008200000_picks_and_spots.sql`.
- **Auto mode blocks `apply_migration`** on this project. Either the user adds a permission rule for `mcp__f8119bf2-d3dc-43c0-b963-8aac9c8bba6b__apply_migration`, or the user pastes the file into the Supabase SQL Editor. Ask; never work around the block.
- After the migration, edit `app/src/lib/database.types.ts` by hand.
- Functions: `security definer`, `set search_path = ''`, `revoke … from public, anon`, `grant … to authenticated`.
- Test SQL inside `do $$ … raise exception '…' $$` blocks, which roll back, acting as the scratch guest (`user_id::text like 'effe0d4d%'`) via `perform set_config('request.jwt.claims', json_build_object('sub', <uuid>, 'role', 'authenticated')::text, true)`. Read-only and rollback blocks need the user's OK the first time each session.

**Rules (values from the spec)**
- An offer is up to 3 unowned breeds, saved per level. It can't be re-rolled, and picking can wait.
- When every breed is owned, a level-up pays `level × 20` Biscuits (already in `_add_xp`).
- Spots = `3 + (level ≥ 5) + (level ≥ 10) + bought_spots`, with `bought_spots` ≤ 3, at most 8 spots. Prices are `[300, 600, 1000][bought_spots]`.
- A picked pup joins the yard if there's a free spot. Otherwise: "Make room in Who's out today".

**Platforms and checks**
- Phones first: verify on the iPhone 18 Pro simulator (UDID `3D127E9F-0F5F-4609-8538-6FE9FC04257F`). Web only has to keep loading.
- Expo's floating dev-tools gear can sit over the left HUD in the simulator; drag it away before tapping the level badge.
- Before each commit: `cd app && npx tsc --noEmit && npx expo lint && npm test`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Multi-level jumps make offers that overlap.** `_offer_options` runs once per level against the same owned set, so after picking at level 3, the level 4 offer can be all owned. It must still be resolvable: Biscuits instead, never a dead card. Tested in Task 1 (`openOffers`) and Task 2 (`pick_pup null`).
2. **A double tap on a pick or a Buy button** must pick or charge once. The second call errors (`already picked` / price re-checked) and the app ignores taps while a call is in flight. Tested in Task 2.
3. **Picking with a full yard** must add the pup to your pups but not to `profiles.yard`, and return `in_yard: false`. Tested in Task 2.
4. **Buying with exactly the price** works and leaves 0. Buying a 4th spot is refused. Biscuits never go negative. Tested in Task 2.
5. **The level-up sheet opens exactly once per offer on a device**, including offers earned on another device or offline. Dismissing it with Later doesn't bring it back on relaunch; `/level` keeps the Choose button. Tested in Task 6.

---

### Task 1: Offer helpers and the rarity check (`lib/levels.ts`)

**Files:**
- Modify: `app/src/lib/levels.ts`
- Test: `app/src/lib/__tests__/levels.test.ts`

**Interfaces:**
- Produces:
  - `type Offer = { level: number; options: string[]; picked: string | null }`. `picked` is a dog id, `'biscuits'`, or null.
  - `openOffers(offers: Offer[], pups: string[]): { level: number; choices: string[] }[]`: the unpicked offers sorted by level, where `choices` = the options you don't own yet (may be empty).
  - No weight function in the app: only the server samples offers. The test below keeps the rarities the app shows in step with the server's.

- [ ] **Step 1: Write the failing tests:**
  - `openOffers([{level:3,options:['corgi','husky'],picked:null},{level:2,options:['beagle'],picked:null},{level:4,options:['golden'],picked:'golden'}], ['corgi'])` → `[{level:2,choices:['beagle']},{level:3,choices:['husky']}]`.
  - Offer fully owned: `openOffers([{level:2,options:['corgi'],picked:null}], ['corgi'])` → `[{level:2,choices:[]}]`.
  - **Rarities match the server:** read `supabase/migrations/20261008120000_resident_yard.sql` with `fs` (path `path.join(__dirname, '../../../../supabase/migrations/…')`), extract the `('dog','Rarity')` pairs with `/\('(\w+)','(\w+)'\)/g` from the `_offer_options` values list, and expect them to equal `Object.fromEntries(ALL_DOGS.map((d) => [d.id, d.rarity]))`.
- [ ] **Step 2: Run** `cd app && npm test -- levels`. Expected: FAIL (`openOffers` is not exported). The rarity test may already pass, which is fine: it guards future edits.
- [ ] **Step 3: Implement** `Offer` and `openOffers` in `levels.ts`.
- [ ] **Step 4: Run** `npm test -- levels`. Expected: PASS. Then run the full checks.
- [ ] **Step 5: Commit** "Levels: open offers; rarities match the server".

### Task 2: Server `pick_pup` and `buy_spot` (`20261008200000_picks_and_spots.sql`)

**Files:**
- Create: `supabase/migrations/20261008200000_picks_and_spots.sql`
- Modify: `app/src/lib/database.types.ts`: add `pick_pup: { Args: { p_level: number; p_dog: string | null }; Returns: Json }` and `buy_spot: { Args: Record<string, never>; Returns: Json }`.

**Interfaces:**
- Consumes: `level_offers`, `owned_pups`, `profiles.yard`, `wallets.biscuits/level/bought_spots` (step 1).
- Produces:
  - **`pick_pup(p_level int, p_dog text) returns jsonb`.** Errors, in this order:
    - `'not signed in'`;
    - `'no offer'` when there's no row for that level;
    - `'already picked'` when `picked` is not null.
    - **When `p_dog` is not null:**
      - `'not offered'` unless `p_dog = any(options)`;
      - `'already yours'` if the dog is already owned.
      - Otherwise, claim the row atomically with `update level_offers set picked = p_dog where … and picked is null returning` (zero rows means `'already picked'`).
      - Insert into `owned_pups` (`source 'pick'`).
      - If `cardinality(yard) < spots`, append the dog to `profiles.yard`.
      - Return `{ dog, in_yard }`.
    - **When `p_dog` is null (Biscuits instead):**
      - `'choose a pup'` if any option is still unowned.
      - Otherwise, claim the row with `picked = 'biscuits'`, add `p_level * 20` Biscuits, and return `{ biscuits }`.
  - **`buy_spot() returns jsonb`.** Write it as one statement: `update wallets set biscuits = biscuits - (array[300,600,1000])[bought_spots + 1], bought_spots = bought_spots + 1 where user_id = uid and bought_spots < 3 and biscuits >= (array[300,600,1000])[bought_spots + 1] returning biscuits, bought_spots`. If no row comes back, re-read the wallet and raise `'all spots bought'` when `bought_spots = 3`, else `'not enough biscuits'`. Return `{ biscuits, bought_spots }`.

- [ ] **Step 1: Write the migration.** Revoke and grant as in Global Constraints.
- [ ] **Step 2: Get it applied** (see Global Constraints: ask the user). Expected: "Success".
- [ ] **Step 3: Run the SQL rule tests.** Use one `do` block per group, as the scratch guest. Seed what each block needs inside the block (the `owned_pups` source must be one of `starter / pick / milestone / met`). Expected:
  - **`pick_pup`** (seeded with `level_offers(level 2, {corgi,husky})` and yard at 3 of 3 spots):
    - level 9 → `'no offer'`;
    - `'beagle'` → `'not offered'`;
    - `'corgi'` → `{dog:'corgi', in_yard:false}`, with corgi owned and the yard unchanged;
    - picking again → `'already picked'`.
  - **`pick_pup` with a free spot** (yard emptied first): `'husky'` from a fresh level 3 offer → `in_yard: true`, and the yard ends with `husky`.
  - **`pick_pup` null:**
    - an offer `{corgi}` with corgi owned → `{biscuits: before + level×20}`, and `picked = 'biscuits'`;
    - an offer with one unowned dog → `'choose a pup'`.
  - **`pick_pup` already owned:** an offer `{corgi,husky}` with corgi owned, picking corgi → `'already yours'`.
  - **`buy_spot`:**
    - biscuits set to exactly 300 → `{biscuits:0, bought_spots:1}`;
    - again with 0 → `'not enough biscuits'`;
    - `bought_spots` set to 3 with 5,000 Biscuits → `'all spots bought'`;
    - after one buy at level 1, `set_yard` with 4 owned dogs → ok.
- [ ] **Step 4: Run the checks.** Expected: tsc clean.
- [ ] **Step 5: Commit** "Server: pick_pup and buy_spot".

### Task 3: Provider: offers, `pickPup`, `buySpot` (`lib/yard.tsx`)

**Files:**
- Modify: `app/src/lib/yard.tsx`

**Interfaces:**
- Consumes: `Offer` and `openOffers` (Task 1); `pick_pup` and `buy_spot` (Task 2).
- Produces, on `useYard()`:
  - `offers: Offer[]`, all of them, picked ones included.
  - `pickPup(level: number, dog: string | null): Promise<void>`.
    - On success with a dog: adds it to `pups`, and to `yard` when `in_yard`, then queues the unlock pop-up `{ dog, via: 'pick', inYard }`.
    - On success with `null`: updates `biscuits` (no pop-up).
    - Either way, it then calls `refreshPups()`.
    - Errors become messages: `already picked` → "Already chosen", `already yours` → "You already have this pup", anything else → "Couldn't save. Check your connection."
  - `buySpot(): Promise<void>`: updates `biscuits` and `boughtSpots`. Errors: `not enough` → "Not enough Biscuits", `all spots` → "All spots bought", else the connection message.
  - `newUnlocks` changes from `string[]` to `{ dog: string; via: 'milestone' | 'pick'; inYard?: boolean }[]`. `addUnlocks` maps milestone keys to `{ dog: key, via: 'milestone' }`.

- [ ] **Step 1:** In `loadPups`, also select `level_offers` (`level, options, picked`, ordered by level), and return `offers`. Add `offers: []` to the defaults.
- [ ] **Step 2:** Add `pickPup`, `buySpot` and the new `newUnlocks` shape. Update `index.tsx`'s `UnlockModal` call site to `dogById(yard.newUnlocks[0].dog)` so it compiles; Task 4 adds the pick text.
- [ ] **Step 3: Run the checks.** Expected: clean, 37+ tests passing.
- [ ] **Step 4: Commit** "Yard provider: level offers, pickPup, buySpot".

### Task 4: The level-up sheet (`app/level-up.tsx`) and the yard's queue

**Files:**
- Create: `app/src/app/level-up.tsx`
- Modify: `app/src/app/_layout.tsx` (register `level-up`), `app/src/app/(tabs)/index.tsx` (queue and `UnlockModal` text)

**Interfaces:**
- Consumes: `useYard().offers / pups / pickPup / style`, `openOffers` (Task 1), `dogById` (`lib/pups.ts`).
- Produces: the route `/level-up?level=N`. With no param, it shows the lowest open offer.

- [ ] **Step 1: Build `level-up.tsx`.**
  - Use `SheetHeader` with the title `Level ${level}!`, and the subtitle "Choose a new friend".
  - Show one card per choice: `<Pup dog pose="happy" width={110} style={yard.style} />`, the name, the breed, and a rarity tag. Tapping a card calls `pickPup(level, dog)` and then `router.back()`.
  - While a pick is saving, set a `busy` state and ignore taps.
  - When `choices` is empty, show "You've found all of these already!" and a button "Take 🦴 {level × 20} instead", which calls `pickPup(level, null)`.
  - A "Later" text button calls `router.back()`.
  - Errors show in a hint pill (like the picker's).
  - Follow `yard-picker.tsx`'s styles.
- [ ] **Step 2: The queue in `index.tsx`.** Extend the existing "Once a month, after any celebration" effect, keyed on `quiet` and the lowest open offer's level.
  - First: if there's an open offer whose `meta` key `'levelup:' || level` is missing, insert that key, `router.push({ pathname: '/level-up', params: { level } })`, and return.
  - Otherwise, run the report logic as it is now.
- [ ] **Step 3: `UnlockModal` text.** For `via: 'pick'`, replace the "You earned it…" line with:
  - "**{name}** the {breed} joins your yard!" when `inYard`;
  - otherwise "**{name}** the {breed} is one of your pups now. Make room in Who's out today to bring them out."

  Keep the milestone text otherwise.
- [ ] **Step 4: Run the checks** (start the dev server first for typed routes). Expected: clean.
- [ ] **Step 5: Commit** "Level-up sheet: choose a new friend".

### Task 5: The Buy spot button and the Level screen's offers

**Files:**
- Modify: `app/src/app/yard-picker.tsx` (the next buyable spot row), `app/src/app/level.tsx`

**Interfaces:**
- Consumes: `useYard().buySpot / biscuits / offers / pups`, `openOffers`, `spotPrice` (step 1).

- [ ] **Step 1: The picker's Buy button.** Replace the disabled "Coming next update" button with a `Bouncy` reading "Buy 🦴 {price}". It's dimmed when `biscuits < price`, but still tappable so the "Not enough Biscuits" hint can show. While buying, set `busy` and ignore taps. Errors go to the existing `hint`. On success the subtitle's spot count updates by itself.
- [ ] **Step 2: `/level`.**
  - Under the hero, show a **"Waiting for you"** card for each open offer: "Lv {level} · Choose a new friend", with a Choose button that calls `router.push({ pathname: '/level-up', params: { level } })`.
  - After "What's next", show a **"Past picks"** card for picked offers: "Lv {level} · {name} the {breed}", or "Lv {level} · 🦴 {level × 20}" for `'biscuits'`.
  - Hide each card when it's empty.
- [ ] **Step 3: Run the checks.** Expected: clean.
- [ ] **Step 4: Commit** "Buy yard spots; pending offers and past picks on Level".

### Task 6: Simulator verification

- [ ] **Step 1: Start the dev server.** `preview_start {name: "pawket-app-web"}`, then open the dev client on the simulator.
- [ ] **Step 2: Force a level-up.** With the user's OK, run `select public._add_xp('<sim guest uuid>', 30)` (20 → 50 XP = level 2), via `execute_sql` or the user's SQL Editor.
- [ ] **Step 3: Check each behaviour:**
  - Relaunch: the Level 2 sheet opens once. Tapping Later and relaunching doesn't reopen it, and `/level` shows "Waiting for you" with Choose.
  - Choosing with the yard full: the pop-up says "Make room…", and the picker shows the new pup resting.
  - Free a spot, force level 3, and pick: the pup joins the yard.
  - Buy a spot with enough Biscuits: 4 spots, and the Biscuits drop by 300.
  - Buy without enough Biscuits: the hint "Not enough Biscuits" shows.
  - `/level` lists the past picks.
  - Web still loads.
- [ ] **Step 4: Screenshot** as proof, then run the final review (executing-plans) and push.

## Out of scope (later steps)

- Stages, the Grow row and Teen / Big dog art (steps 3–4).
- The deferred step 1 minors, unless one blocks a task above.
