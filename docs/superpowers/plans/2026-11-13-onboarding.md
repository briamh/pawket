# Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new player meets their pups, picks and names a favourite, and logs a first expense in about 30 seconds, so the first thing they see is the pups cheering for them.

**Architecture:**
- The onboarding is one component, `components/onboarding.tsx`, drawn full-screen over the app from the root layout. It isn't a route, so it can't clash with the yard's pop-ups and sheets.
- It shows when the phone has no `meta.onboarded` key **and** no entries. Phones that already have entries are marked as onboarded and never see it.
- Pup names live in a new `profiles.pup_names` column. `profiles` is already written from the app (outfits, backdrop), and a name is cosmetic, so it needs no server function.
- The first log uses the existing Add screen. The cheer, the +5 Biscuits, the Day 1 check-in card and the notification question already happen after a first log.

**Tech Stack:** Expo SDK 57 (React Native, Expo Router, Reanimated 4), Supabase Postgres, Jest.

**Spec:** none; the design is in "What the player sees" below, for the user to approve before building.

## What the player sees

1. **Welcome.** The garden with the three starter pups. "Welcome to Pawket" and "Log what you spend. Your pups cheer you on." Button: **Meet your pups**.
2. **Pick your favourite.** Three cards: Mochi the Samoyed, Bean the Pug, Biscuit the Shiba, each with one of its lines. Tapping one selects it. Under the cards, a name box filled in with that pup's name ("Give them a name"). Button: **That's my pup!**
3. **First log.** The favourite, happy, with a speech bubble: "Hi, I'm {name}! Tell me one thing you bought today and I'll do a happy dance." Button: **Log my first expense**, which opens the Add screen. A text link, **I'll look around first**, goes to the yard instead.

Every screen has progress dots. Screens 2 and 3 have Back. Screen 1 has a small **Skip**.

After the first expense is saved, the app does what it does today: the pups cheer, +5 Biscuits, the "Day 1 check-in" card, then the question about gentle reminders.

## Global Constraints

- Hand-formatted code: no semicolons, single quotes, long lines allowed. **Never run prettier.**
- Read `app/AGENTS.md` before touching any Expo API. React Compiler is on.
- Phones first; web only has to keep loading. The onboarding uses no native-only API, so it shows on web too.
- **Auto mode blocks `apply_migration`: the user pastes the migration into the Supabase SQL Editor.**
- Edit `app/src/lib/database.types.ts` by hand after the migration.
- Names: trimmed, inner spaces collapsed, at most 12 characters; an empty name means the pup's own name.
- Before each commit: `cd app && npx tsc --noEmit && npx expo lint && npm test`.
- Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. **A player who already has entries** (every current tester) must never see the onboarding, including after an app update. Tested in Task 2 (`needsOnboarding`).
2. **Closing the app halfway through** must show the onboarding again from screen 1 next time, not leave a blank yard. Tested in Task 4.
3. **Still signing in, or offline, on "That's my pup!"**: the choice can't be saved yet. The onboarding must carry on, and the pup keeps its own name. Tested in Task 4.
4. **A name that is empty, only spaces, very long, or an emoji** must not break the pup card or the reminders. Tested in Task 1 (`cleanName`).
5. **Skipping** must still let the first real log play the cheer and the Day 1 card. Tested in Task 4.

---

### Task 1: Pup names (`profiles.pup_names`, provider, every place a name is shown)

**Files:**
- Create: `supabase/migrations/20261113120000_pup_names.sql`: `alter table public.profiles add column pup_names jsonb not null default '{}'::jsonb;`
- Modify: `app/src/lib/database.types.ts`, `app/src/lib/pups.ts`, `app/src/lib/yard.tsx`, `app/src/lib/reminders.ts`.
- Modify the 16 places that show `dog.name`: `(tabs)/index.tsx` (7), `closet.tsx` (2), `yard-picker.tsx` (2), `level-up.tsx` (2), `dogex.tsx`, `components/pup.tsx`, `components/yard-pup.tsx`.
- Test: `app/src/lib/__tests__/pups.test.ts`.

**Interfaces (produces):**
- `cleanName(input: string): string` in `lib/pups.ts`.
- `useYard().names: Partial<Record<string, string>>`.
- `useYard().nameOf(dogId: string): string`: the player's name for that pup, else `dogById(dogId).name`.
- `useYard().setPupName(dogId: string, name: string): Promise<void>`: saves through the provider's existing `saveProfile`, so it shows at once and rolls back on error. An empty cleaned name removes the entry.

- [ ] **Step 1: Write the failing tests** for `cleanName`:
  - `'  Sir   Fluff  '` → `'Sir Fluff'`;
  - `''` and `'   '` → `''`;
  - `'Abcdefghijklmnop'` → `'Abcdefghijkl'` (12 characters);
  - `'🐶 Bo'` → `'🐶 Bo'`.
- [ ] **Step 2: Run** `cd app && npm test -- pups`. Expected: FAIL (`cleanName` is not exported).
- [ ] **Step 3: Implement `cleanName`.** Cut by characters with `Array.from`, so an emoji isn't split in half.
- [ ] **Step 4: The user pastes the migration.** Confirm the column exists with a read-only query on `information_schema.columns`.
- [ ] **Step 5: Add `names`, `nameOf` and `setPupName`** to the provider, loading `pup_names` with the profile.
- [ ] **Step 6: Replace each `dog.name`** on screen with `yard.nameOf(dog.id)`, and the reminder's `dogById(firstPup).name` too. Breed names stay as they are.
- [ ] **Step 7: Run the checks, then commit** "Pups can have your own names".

### Task 2: When to show it (`lib/onboarding.ts`)

**Files:** Create `app/src/lib/onboarding.ts`; test in `app/src/lib/__tests__/onboarding.test.ts`.

**Interfaces (produces):**
- `needsOnboarding(db: SQLiteDatabase): Promise<boolean>`: false when `meta.onboarded` exists. Otherwise, when any row exists in `entries`, it writes `onboarded` and returns false. Otherwise true.
- `finishOnboarding(db: SQLiteDatabase): Promise<void>`: writes `meta.onboarded = '1'`.

- [ ] **Step 1: Write the failing tests** with a small fake `db` (an object with `getFirstAsync` and `runAsync` that records calls):
  - no key and no entries → true, nothing written;
  - no key but an entry → false, and `onboarded` written;
  - key present → false.
- [ ] **Step 2: Run** `npm test -- onboarding`. Expected: FAIL.
- [ ] **Step 3: Implement** both functions.
- [ ] **Step 4: Run the checks, then commit** "Onboarding: when to show it".

### Task 3: The three screens (`components/onboarding.tsx`)

**Files:** Create `app/src/components/onboarding.tsx`; modify `app/src/app/_layout.tsx`.

**Interfaces:**
- Consumes `needsOnboarding`, `finishOnboarding` (Task 2), `nameOf`, `setPupName` (Task 1), `useYard().setYard`, `STARTERS` (`lib/levels.ts`), `cleanName`.
- Produces `<Onboarding />`, rendered in `RootLayout` after the `<Stack>`, inside `YardProvider`.

- [ ] **Step 1: Build the component.**
  - State: `'checking' | 'off' | 1 | 2 | 3`, plus `favourite` (default `'samoyed'`) and `name`.
  - While `'checking'`, draw a plain cream screen, so the yard doesn't flash before the welcome.
  - Layout: `StyleSheet.absoluteFill`, cream background, safe-area padding. Reuse `Pup`, `T`, `Bouncy`, and the card and pill styles from `yard-picker.tsx`. Steps change with `FadeIn` / `FadeOut`.
  - Copy: exactly as in "What the player sees".
- [ ] **Step 2: Wire the buttons.**
  - **That's my pup!**: set `busy`, then try `setYard([favourite, ...the other two starters])` and `setPupName(favourite, cleanName(name))`. Ignore errors and go to screen 3.
  - **Log my first expense**: `finishOnboarding`, set `'off'`, then `router.push('/add')`.
  - **I'll look around first** and **Skip**: `finishOnboarding`, set `'off'`.
- [ ] **Step 3: Run the checks, then commit** "Onboarding: welcome, pick your pup, first log".

### Task 4: Verification

- [ ] **Step 1: Fresh install on a second simulator** (iPhone 17, UDID `03D19E2A-C586-4323-B1E5-75A857A07B7C`), so the level-7 test player on the iPhone 18 Pro is untouched. Install the built app from DerivedData and open the dev client.
- [ ] **Step 2: Walk the flow.** Welcome → pick Bean → name him "Gus" → Log my first expense → save $5 Food. Expected: the yard shows Gus first, the pups cheer, +5, the Day 1 card, then the reminders question. The pup card and Who's out today? say "Gus".
- [ ] **Step 3: Edge cases.**
  - Quit on screen 2 and relaunch: back at screen 1.
  - Wi-Fi off on "That's my pup!": it carries on, and the pup keeps its own name.
  - Skip: the yard opens, and a later first log still cheers.
  - Relaunch after finishing: no onboarding.
- [ ] **Step 4: iPhone 18 Pro test player and web** (both have entries): no onboarding, and no console errors on web.
- [ ] **Step 5:** Final review (executing-plans), fix Critical/Important findings, then push.

## Not included

- Renaming a pup after onboarding. The data supports it; it needs a small rename box on the pup card.
- Asking for a monthly budget during onboarding.
- Crash reporting and usage counts (the next piece before testing).
- A real-money or sign-in step.
- Hiding the "Coming soon" money packs and sign-in buttons (a separate small change).
