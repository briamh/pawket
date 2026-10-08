# Resident yard, Pawket levels, and growing up — design

Approved in chat on 2026-10-08. Replaces the "pups visit when you log" loop.

## Goal

Pups live in the yard instead of visiting. You pick which ones are out. Your Pawket level, earned through good money habits, unlocks more yard spots and new breeds. Each pup grows up (Pup → Teen → Big dog) as your friendship with it deepens, and you can switch back to an earlier stage at any time.

## What the user decided

| Topic | Decision |
| --- | --- |
| What "level" means | Two kinds. **Your Pawket level** unlocks yard spots and new breeds. **Each pup's friendship level** unlocks its growth stages. |
| XP | Good-habit days, never per entry: +10 for each day that counts (logged or no-spend). Streak bonuses: +25 at 3 days, +50 at 7, +100 at 30. +100 for finishing a month under budget. |
| New breeds | At each level-up, pick 1 of 2–3 offered breeds. The 5 milestone pups can still also be earned through their goals. |
| Yard spots | 3 to start, +1 at level 5, +1 at level 10. Then buy up to 3 more with Biscuits (300, 600, 1,000). 8 at most. |
| Logging | Still pays +5 Biscuits for each of the first 3 categories a day. Yard pups run over and cheer. No visiting pup. |
| Stages | Pup (today's art) → Teen at friendship Lv 2 → Big dog at Lv 4. You can switch to any stage you've unlocked. |
| Art | Stickers only for Teen and Big dog: 24 Higgsfield drawings plus outfit anchors. In Animated mode, grown stages show their sticker. |

## Game rules

- **Level curve:** going from level L to L+1 needs `50 × L` XP. Total XP to reach level L is `25 × L × (L − 1)`, so level 2 = 50, level 5 = 500 and level 10 = 2,250.
- **Starters:** new players own Mochi (samoyed), Bean (pug) and Biscuit (shiba), and all three are out in the yard.
- **Level-up offer:**
  - Up to 3 breeds the player doesn't own yet, drawn from every other breed, including the 5 milestone breeds.
  - Each breed's chance of being offered depends on its rarity, and higher levels make rarer breeds more likely: Common 4, Uncommon 3, Rare `1 + level/4`, Legendary `level ≥ 8 ? 1 : 0`.
  - The offer is saved, so closing the app keeps it, and it can't be re-rolled.
  - Picking is optional to do straight away: the card can be dismissed and reopened from the Level screen.
- **All breeds owned:** a level-up pays `level × 20` Biscuits instead of an offer.
- **Milestone goals:** they still unlock their breed (Golden for a 7-day streak, Beagle for 50 entries, Frenchie for a month under budget, Poodle for 3 pups at friendship Lv 3, Bernese for a 30-day streak). Unlocking one adds it to `owned_pups`, and it stops appearing in offers.
- **Spots:** `3 + (level ≥ 5) + (level ≥ 10) + bought_spots`, where `bought_spots` is at most 3. A bought spot costs `[300, 600, 1000][bought_spots]`.
- **Yard:** the pups out are any subset of owned pups, up to the spot count. An empty yard is allowed.
- **Logging:** `claim_visits` keeps paying 5 Biscuits for each of the first 3 expense categories a day. The app plays a cheer: every pup that's out hops toward the camera and shows hearts.
- **Feeding and patting:** allowed for any owned pup that's out in the yard. They keep their daily limits (feed once per pup per day; pat +1 Biscuit once per pup per day).
- **Stages:** `stage ∈ {1, 2, 3}`. Stage 2 needs friendship level ≥ 2, and stage 3 needs ≥ 4. The chosen stage is saved per pup. Hearts fading never takes away a stage already unlocked, because hearts never fall below the current level.

## Screens

- **Yard HUD:** a level badge with an XP bar ("Lv 3 · 40/150") under the Biscuit and treat pills. Tapping it opens `/level`.
- **Yard button (above +):** shows "N/M pups out", plus the budget-left text as it is today. Tapping it opens `/yard-picker`. The tuck-away paw bubble keeps working.
- **`/yard-picker` (Who's out today?):**
  - A grid of owned pups. Pups that are out have a check mark, and tapping a pup toggles it.
  - Spot slots: locked ones show "Unlocks at Lv 5" or "Lv 10". Buyable ones show the price and a Buy button.
  - Breeds not yet found show as silhouettes reading "Find at a level-up".
- **Level-up card:**
  - Queued after the check-in celebration: "Level N!", then **Choose a new friend** with 2–3 stickers.
  - Picking one shows the existing unlock pop-up. If there's a free spot, the new pup joins the yard automatically; otherwise a note says "Make room in Who's out today".
- **Pup card:** a new **Grow** row with three doodle thumbnails (Pup / Teen / Big dog):
  - Unlocked stages can be tapped, and switching plays a sparkle and "poof".
  - Locked stages show "Friendship Lv 2" or "Lv 4".
  - The first time a pup reaches a new stage, a "Bean can grow up!" card offers **Grow now** or **Later**.
- **`/level`:** the level number, an XP bar, how XP is earned, a list of what each level unlocks (spots and picks), any pending offer (with a Choose button), and past picks.
- **Dog-ex:** owned pups are shown in their chosen stage. Unfound breeds show "Find at a level-up", and milestone breeds also show their goal.
- **Removed:**
  - the "A pup is visiting!" pop-up, the welcomed-today list in `meta`, and `dogsForDay` for choosing the yard;
  - `unlockedBefore` / `metBefore` (they existed only for the shuffle).
  - The reminder text names the first pup that's out instead of `dogsForDay(...)[0]`.

## Server (migration `20261008120000_resident_yard.sql`)

**Tables:**
- `wallets` gets `xp int not null default 0`, `level int not null default 1` and `bought_spots int not null default 0 check (bought_spots between 0 and 3)`.
- `owned_pups`:
  - columns: `user_id`, `dog text`, `stage smallint not null default 1 check (stage between 1 and 3)`, `source text check (source in ('starter','pick','milestone','met'))`, `created_at`;
  - primary key `(user_id, dog)`;
  - row-level security: read own rows only.
- `level_offers`:
  - columns: `user_id`, `level int`, `options text[] not null`, `picked text`, `created_at`;
  - primary key `(user_id, level)`;
  - row-level security: read own rows only.
- `profiles` gets `yard text[] not null default '{}'`.

**Functions** (all SECURITY DEFINER, `search_path = ''`, and they throw a clear error message when a rule is broken):
- `_add_xp(uid, n)`:
  - adds XP;
  - while XP ≥ the total needed for the next level, increments `level`, and for each new level inserts a `level_offers` row with the weighted options, or pays `level × 20` Biscuits when every breed is owned;
  - returns `{ xp, level, levels_gained, offers }`.
- `_count_day`: after paying the day, calls `_add_xp(uid, 10 + streak bonus)`.
- Month under budget: the check that already exists for Frenchie also calls `_add_xp(uid, 100)` once per month, recorded in `daily_bonuses` as kind `'budget:YYYY-MM'` with day = the first of that month.
- `claim_day` / `mark_no_spend` / `feed_pup` add the level fields to their results: `xp`, `level` and `new_offers`.
- `pick_pup(p_level, p_dog)`: the dog must be in that level's options, `picked` must still be empty, and the dog must not already be owned. It inserts into `owned_pups` (`source 'pick'`), adds the dog to `profiles.yard` if there's a free spot, and returns `{ dog, in_yard }`.
- `set_yard(p_dogs text[])`: every dog must be owned, no duplicates, and the count must be within the spot count. Writes `profiles.yard`.
- `buy_spot()`: needs `bought_spots < 3` and enough Biscuits. Spends the price, increments `bought_spots`, and returns `{ biscuits, bought_spots }`.
- `set_stage(p_dog, p_stage)`: the dog must be owned, and `_level(hearts)` must be ≥ 2 for stage 2 or ≥ 4 for stage 3. Stage 1 is always allowed.
- `_check_unlocks`: also inserts into `owned_pups` (`source 'milestone'`, on conflict do nothing).
- `feed_pup` / `pet_pup`: replace the "visited today" check with "owned and in `profiles.yard`".
- `claim_visits`: unchanged payout. `p_dogs` is ignored (kept for older app builds).

**Backfill (in the same migration):**
- `owned_pups`:
  - starters (samoyed, pug, shiba) for every user that has a wallet;
  - plus distinct `pup_visits.dog` (`'met'`);
  - plus `unlocks.key` (`'milestone'`).
- `xp = 10 × count(day_marks)`, with `level` worked out from that XP. No back-dated offers.
- `profiles.yard` = up to 3 owned dogs: met dogs first, then starters.

`app/src/lib/database.types.ts` is edited by hand to match.

## App

**`lib/levels.ts`** (pure, with Jest tests) mirrors the server:
- `xpForLevel(L)`, `levelFromXp(xp)`, `progress(xp)`;
- `spotCount(level, bought)` and `spotPrice(bought)`;
- `STAGE_LEVELS = [0, 2, 4]` and `unlockedStage(hearts)`;
- `STREAK_XP` and the rarity weights (shared with the server and covered by Jest).

**`lib/yard.tsx` (`YardProvider`):**
- Loads `owned_pups`, `level_offers` (unpicked), the wallet's `xp` / `level` / `bought_spots`, and `profiles.yard`.
- Exposes `owned`, `yard`, `level`, `xp`, `spots`, `pendingOffers`, and the actions `setYard`, `pickPup`, `buySpot`, `setStage`.
- Queues level-up cards the same way rewards and unlocks are queued now.
- Drops `dogsToday`, `metBefore`, `unlockedBefore` and `met` (Dog-ex uses `owned`).

**Yard (`app/(tabs)/index.tsx`):**
- Draws the pups in `yard` (no longer today's visits).
- Removes `VisitModal` and the welcomed logic.
- After a sync that paid new visits, triggers a cheer on every `YardPup`, with a "fedAt"-style key that plays a hop and hearts.

**Stages:**
- `components/pup.tsx` takes a `stage` and draws `stickers[`${dog}_${stage}`]` for stages 2–3, scaled by `STAGE_SCALE = [1, 1.2, 1.45]`.
- In Animated mode, stages 2–3 draw as stickers (the same path as `drawStyle()` uses for the milestone breeds).
- Outfit anchors are looked up by `${dog}_${stage}`.

**New screens:** `app/yard-picker.tsx` and `app/level.tsx`, each registered with a `<Stack.Screen>` in `app/_layout.tsx`. `PupCard` gains the Grow row.

## Art pipeline

- Higgsfield nano_banana_2 at 2k. References: the breed's current sticker plus `art/dogs/samoyed.png` and `art/dogs/shiba.png`. Flat `#C9D6E3` background.
- One generation per breed, with the Teen and Big dog side by side, same pose and the same outfit-free look.
- Cut out with `cut_background` in `scripts/export_assets.py` (fill holes in white fur), exported to `art/dogs/<breed>_teen.png` / `_big.png`, then `python3 scripts/export_app_assets.py` adds them to `art.ts`.
- Anchors: head, eyes and neck points per new drawing, added to `mockup/src/anchors.json` and copied to `app/src/lib/pup-anchors.json`.
- The Samoyed goes first and the user approves its style before the other 11 breeds are drawn.

## Build steps (each only after the user's "go")

1. **Levels and resident yard:**
   - the migration (tables, `_add_xp`, `set_yard`, backfill, feed/pat checks);
   - `lib/levels.ts` with its tests;
   - provider changes, the yard drawing the pups that are out, the cheer instead of visits;
   - the level badge, `/yard-picker` (toggling pups, locked spots shown), and `/level` (read-only).
2. **Picks and spots:** level offers, the level-up card, `pick_pup`, `buy_spot` with Buy buttons, and the Level screen's pending offer and past picks.
3. **Growing up:** `set_stage`, the Grow row, the "can grow up" card, stage-aware `Pup` drawing and anchors, and the Samoyed Teen and Big dog art. Then stop for style approval.
4. **Remaining art:** Teen and Big dog for the other 11 breeds, plus anchors.

## Testing

- **Server:** each function tested inside a `do $$ … raise exception … $$` block (it rolls back), covering the happy path and every rule: spot limit, picks outside the offer, repeat picks, stage without the friendship level, buying a 4th spot, level-ups across several levels at once, and backfill results for the simulator guest.
- **Jest:** level curve round-trips, spot count and prices, stage unlocks, and that the rarity weights match the server.
- **Simulator:** the yard shows the chosen pups. Toggling in Who's out today? updates the yard. Logging plays the cheer and +5. A forced level-up shows the card and the pick joins the yard. Buying a spot works and shows "not enough" when short. Stage switching works and redraws outfits correctly.
- **Checks:** `npx tsc --noEmit && npx expo lint && npm test`. Web must still load.

## Out of scope

- Animated pose sheets for Teen and Big dog.
- Real-money spot purchases.
- Changing friendship levels, or the 5 milestone goals themselves.
- The existing "welcome only shows after relaunch" bug: it disappears along with the welcome pop-up.
