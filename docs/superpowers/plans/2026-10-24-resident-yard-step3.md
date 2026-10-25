# Resident Yard — Step 3 Implementation Plan (growing up)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pups grow from Pup to Teen (friendship Lv 2) to Big dog (Lv 4). You choose the stage from the pup card and can switch back at any time. This step ships with the Samoyed's Teen and Big dog drawings; the other 11 breeds come in step 4.

**Architecture:**
- **Server:** the stage is saved per pup in `owned_pups.stage`, which exists since step 1. A new SECURITY DEFINER function, `set_stage`, checks it against the pup's friendship level.
- **App:**
  - `Pup` draws `stickers['<dog>_<stage>']` when that drawing exists, and otherwise the normal pup, so breeds without grown-up art keep working.
  - The pup card gets a Grow row.
  - The yard queues a "can grow up" card the same way it queues the level-up sheet.

**Tech Stack:** Expo SDK 57 (React Native, Expo Router, Reanimated 4), Supabase Postgres (plpgsql), Jest, Python/Pillow art scripts, Higgsfield (nano_banana_2).

**Spec:** `docs/superpowers/specs/2026-10-08-resident-yard-and-growing-up-design.md`. The relevant sections are Game rules (Stages), Screens (Pup card, Dog-ex), Server (`set_stage`), App (Stages), Art pipeline, and build step 3.

## Global Constraints

**Code style and tooling**
- Hand-formatted: no semicolons, single quotes, long lines allowed. **Never run prettier.**
- Read `app/AGENTS.md` before touching any Expo API.
- React Compiler is on. `YardPup` opts out with `'use no memo'`; keep it that way.

**Server**
- New migration: `supabase/migrations/20261024120000_stages.sql`.
- **Auto mode blocks `apply_migration`, so the user pastes the file into the Supabase SQL Editor.** Ask; never work around the block.
- Functions: `security definer`, `set search_path = ''`, revoke from `public, anon`, grant to `authenticated`.
- Edit `app/src/lib/database.types.ts` by hand.
- Test SQL in `do $$ … raise exception … $$` blocks as the scratch guest (`user_id::text like 'effe0d4d%'`).

**Rules (values from the spec)**
- Stages are `1` Pup, `2` Teen and `3` Big dog. Stage 2 needs friendship level ≥ 2, stage 3 needs ≥ 4, and stage 1 is always allowed.
- In the app: `STAGE_LEVELS = [0, 2, 4]` and `STAGE_SCALE = [1, 1.2, 1.45]`. The server's `_level(hearts)` uses thresholds `[3, 8, 15, 25, 40]`, which matches `FRIEND_LEVELS`.
- Grown stages are stickers only: in Animated mode, a pup at stage 2 or 3 draws its sticker (the same path `drawStyle()` uses for the milestone breeds).

**Art**
- Generated on Higgsfield nano_banana_2 at 2k, with Teen on the left and Big dog on the right on flat `#C9D6E3`.
- Split each generation in half, save the halves to `art/dogs/raw/<dog>_2.png` and `<dog>_3.png`, then run `python3 scripts/export_assets.py && python3 scripts/export_app_assets.py`.
- Check every cut-out on a colored background, because white fur can turn see-through (see the `holes` argument of `cut_background`).

**Checks**
- Phones first: verify on the iPhone 18 Pro simulator.
- Before each commit: `cd app && npx tsc --noEmit && npx expo lint && npm test`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A pup whose saved stage has no drawing yet** (any breed except the Samoyed, or a stage saved by a newer build) must draw as a normal pup, not crash or show nothing. Tested in Task 1 (`stageArt` fallback).
2. **Hearts fading** never takes away a stage you've unlocked, because hearts never fall below the current level's threshold. `set_stage(2)` must still work at exactly 8 hearts (Lv 2). Tested in Task 2.
3. **Switching back to Pup** works at any friendship level, including 0 hearts. Tested in Task 2.
4. **`set_stage`** with a pup you don't own, stage 0 or stage 4 must raise an error, and the stage must stay unchanged. Tested in Task 2.
5. **The "can grow up" card** shows once per pup and stage on a phone. It doesn't come back after Later or a relaunch, and never appears for a breed without grown-up drawings. Tested in Task 7.

---

### Task 1: Stage maths (`lib/levels.ts`)

**Files:** Modify `app/src/lib/levels.ts`; test in `app/src/lib/__tests__/levels.test.ts`.

**Interfaces (produces):**
- `STAGE_LEVELS = [0, 2, 4]` and `STAGE_SCALE = [1, 1.2, 1.45]` (indexed by `stage - 1`).
- `STAGE_NAMES = ['Pup', 'Teen', 'Big dog']`.
- `unlockedStage(friendship: number): 1 | 2 | 3`: the highest stage that level allows.
- `stageArt(dog: string, stage: number, has: (key: string) => boolean): string`: returns `'<dog>_<stage>'` when `stage > 1` and `has(key)`, otherwise `dog`.

- [ ] **Step 1: Write the failing tests.**
  - `unlockedStage`: 0 → 1, 1 → 1, 2 → 2, 3 → 2, 4 → 3, 5 → 3.
  - `stageArt('samoyed', 2, (k) => k === 'samoyed_2')` → `'samoyed_2'`.
  - `stageArt('pug', 3, () => false)` → `'pug'`.
  - `stageArt('samoyed', 1, () => true)` → `'samoyed'`.
- [ ] **Step 2: Run** `cd app && npm test -- levels`. Expected: FAIL (the functions aren't exported yet).
- [ ] **Step 3: Implement** the exports.
- [ ] **Step 4: Run the full checks.** Expected: PASS.
- [ ] **Step 5: Commit** "Levels: stage unlocks and stage art keys".

### Task 2: Server `set_stage` (`20261024120000_stages.sql`)

**Files:** Create the migration; add `set_stage: { Args: { p_dog: string; p_stage: number }; Returns: number }` to `database.types.ts`.

**Interfaces (produces):**
- `set_stage(p_dog text, p_stage int) returns int` (the saved stage).
- **Errors:**
  - `'not signed in'`;
  - `'bad stage'` unless `p_stage` is between 1 and 3;
  - `'not your pup'` unless the pup is in `owned_pups`;
  - `'not yet'` when `p_stage > 1` and `_level(coalesce(friendships.hearts, 0)) < (case p_stage when 2 then 2 else 4 end)`.
- Then `update owned_pups set stage = p_stage`.

- [ ] **Step 1: Write the migration.**
- [ ] **Step 2: The user pastes it into the SQL Editor.** Confirm with `pg_proc` that `set_stage` exists.
- [ ] **Step 3: Run the SQL rule tests in one rollback block.** Expected:
  - 0 hearts → 2 gives `'not yet'`, and → 1 is ok;
  - exactly 8 hearts (Lv 2) → 2 is ok, and → 3 gives `'not yet'`;
  - 25 hearts (Lv 4) → 3 is ok;
  - an unowned dog gives `'not your pup'`;
  - 0 and 4 give `'bad stage'`;
  - after each error, the stage is unchanged.
- [ ] **Step 4: Commit** "Server: set_stage".

### Task 3: Samoyed Teen and Big dog art

**Files:**
- Create: `art/dogs/raw/samoyed_2.png`, `art/dogs/raw/samoyed_3.png`.
- Generated: `art/dogs/samoyed_2.png` / `_3.png`, `mockup/public/assets/stickers/*`, `app/assets/art/stickers/*`, `app/src/lib/art.ts`.
- Modify: `mockup/src/anchors.json` (`stickers.samoyed_2` / `samoyed_3`); the app copy is regenerated.

- [ ] **Step 1: Prepare the raw files.** Take the approved generation (`art/dogs/stages/samoyed_v1.png`, unless the user picks v2), split it at the middle, and save the left half as `samoyed_2` and the right half as `samoyed_3` in `art/dogs/raw/`.
- [ ] **Step 2: Run both export scripts.** Expected: `stickers/samoyed_2.webp` and `samoyed_3.webp` exist, and `art.ts` has `samoyed_2` and `samoyed_3` keys.
- [ ] **Step 3: Check each cut-out on a pink background.** If the fur is see-through, add `holes` and re-run.
- [ ] **Step 4: Add the anchors.** Give `samoyed_2` and `samoyed_3` anchors in the same shape as `stickers.samoyed`: `head`, `eyes` and `neck` as [x, y] fractions, plus `headW` / `eyesW` / `neckW` and `rot`. Measure them on the trimmed sticker. Keep the same convention as the Pup drawing, whose anchors have no `hide`, so a scarf goes over the drawn bandana just as it does today.
- [ ] **Step 5: Commit** "Art: Samoyed Teen and Big dog".

### Task 4: Stage-aware drawing (`components/pup.tsx`, `components/yard-pup.tsx`)

**Interfaces:**
- Consumes `stageArt`, `STAGE_SCALE` (Task 1) and `useYard().stages` (step 1).
- Produces:
  - `Pup` gets an optional prop `stage?: number`, defaulting to `yard.stages[dog.id] ?? 1`.
  - `drawStyle(dogId, style, stage = 1)` returns `'sticker'` when `stageArt(dogId, stage, has) !== dogId`.
  - `pupWidth(dog, style, stage = 1)` multiplies the sticker width by `STAGE_SCALE[stage - 1]` only when the stage has art.
  - `pupHeight(dogId, style, width, stage = 1)` reads `artSize['stickers/<key>']`.
  - Anchors come from `anchors.stickers[key]`.

- [ ] **Step 1: Make `Pup` stage-aware** with `has = (k) => k in stickers`. Thumbnails (picker, Dog-ex, level-up, closet list) keep their fixed widths and show the grown drawing; only the yard and the closet's big view scale it, because they call `pupWidth`.
- [ ] **Step 2: Wire up `YardPup`.**
  - Read `stage = yard.stages[dog.id] ?? 1` and pass it to `pupWidth`, `pupHeight`, `baseFacing` and `Pup`.
  - Add a `grownAt?: number` prop that plays `react('spin')` plus `burst('sparkle', 6)`, the same pattern as `fedAt`.
  - In `index.tsx`, put the stage into the `YardPup` key, so a stage change redraws the pup at its new size.
- [ ] **Step 3: Run the checks, then commit** "Pups draw their grown-up stage".

### Task 5: Provider `setStage` and the Grow row

**Files:** Modify `app/src/lib/yard.tsx` and `PupCard` in `app/src/app/(tabs)/index.tsx`.

**Interfaces:**
- Produces `useYard().setStage(dog: string, stage: number): Promise<void>`.
  - It updates `stages` straight away and rolls back on error.
  - `'not yet'` becomes "Make more friends first"; anything else becomes the connection message.
- `PupCard` gets `stage`, `onGrow(stage)` and `hasGrownArt` (true when `stickers['<dog>_2']` exists).

- [ ] **Step 1: Add `setStage`** to the provider.
- [ ] **Step 2: Add the Grow row**, shown only when `hasGrownArt`.
  - It shows three 44 pt `Pup` thumbnails (`stage` 1/2/3) with `STAGE_NAMES` under them, and the current stage is outlined.
  - Locked stages are dimmed and show "Friendship Lv 2" or "Lv 4", from `STAGE_LEVELS` and `unlockedStage(friendLevel(hearts).level)`.
  - Tapping an unlocked stage calls `setStage`, then sets that pup's `grownAt` so the yard pup sparkles. Errors go to the yard toast.
- [ ] **Step 3: Run the checks, then commit** "Pup card: Grow row".

### Task 6: "Bean can grow up!" card

**Files:** Modify `app/src/app/(tabs)/index.tsx`.

- [ ] **Step 1: Add `GrowModal({ dog, stage, style, onGrow, onLater })`.**
  - Title: "{name} can grow up!"
  - It shows the current and the new stage side by side, and the line "{name} is ready to become a {STAGE_NAMES[stage-1]}! You can switch back any time in the pup card."
  - Buttons: **Grow now** and **Later**.
  - It reuses the styles of `UnlockModal`.
- [ ] **Step 2: Queue it** in the yard's "after any celebration" effect, behind the level-up sheet and before the report card. It looks for the first owned pup where all of these hold:
  - `hasGrownArt`;
  - `unlockedStage(friendLevel(hearts).level) > (stages[dog] ?? 1)`;
  - the meta key `grow:<dog>:<stage>` is missing.

  It writes that meta key, then shows the card. **Grow now** calls `setStage` and plays `grownAt`; **Later** closes the card.
- [ ] **Step 3: Run the checks, then commit** "Grow-up card".

### Task 7: Simulator verification

- [ ] **Step 1:** With the user's OK, give the test player's Samoyed 8 hearts in `friendships`. Relaunch, and the "Mochi can grow up!" card appears. Tap Later, relaunch, and it doesn't come back.
- [ ] **Step 2:** Pup card → Grow row: Teen works and the pup sparkles and redraws bigger. Big dog shows as locked with "Friendship Lv 4". Pup switches back.
- [ ] **Step 3:** Set 25 hearts, and Big dog works. Closet: the outfits sit right on the Teen and the Big dog. Dog-ex and the picker show the grown drawing. Animated mode shows the grown sticker.
- [ ] **Step 4:** Another breed's pup card has no Grow row. Web still loads.
- [ ] **Step 5:** Final review (executing-plans), fix Critical/Important findings, then push.

## Out of scope

- Teen and Big dog art for the other 11 breeds (step 4).
- Animated poses for grown stages.
- Any change to friendship levels or how hearts fade.
