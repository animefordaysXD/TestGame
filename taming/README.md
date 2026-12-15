# Taming module

Calm and keep wild beasts. The module owns the `taming` slice and never edits another
module's slice. Full design and future plans are in `BEAST_TAMING.md`.

## Rule

Only creatures with `nature: "beast"` and `tameable: true` can be tamed. Goblins, orcs,
werewolves and other intelligent races are rejected with `reason: "race"`; they use town
recruitment, dialogue and faction standing instead.

## Data

`taming/data.js` holds the tuning:

- `hpThresholdPercent` — target must be at or below this HP percentage (default 30).
- `baseChance`, `skillWeight`, `cunningWeight`, `difficultyWeight` — tame chance formula.
- `baitBonus`, `lowHpBonus`, `minChance`, `maxChance`.
- `cooldownTicks` — per-beast cooldown after a failed attempt.
- `feedItem` / `fallbackFeedItem`, `feedBond`, `feedMorale`, `feedHunger`.
- `trainMinBond`, `activeArmorBonus`, `xpPerTame`.
- `traitEffects` — beast trait to tame chance, starting bond/loyalty/morale, feed bond and
  training bond adjustment. Loyal is easier and trains earlier; Stubborn is harder.
- `roles` — species to role (`guard`, `tracker`, `pack`, `mount`).
- `tricks` — trainable trick names.

## Flow

1. Fight a beast down to the HP threshold.
2. The duel shows **Calm (chance%)** for tameable beasts.
3. `canTame(id)` checks nature, tameability, HP and cooldown, then computes the chance from
   Animal Handling, Cunning, difficulty, the beast's traits and bait.
4. `tame(id)` optionally consumes bait, rolls, and on success creates a companion with its
   traits/personality, awards XP, clears the wild spawn and fires `combat:subdue`. Failure
   sets a cooldown.
5. The Beast Tamer class also enables a non-combat **Approach** action at bestiary taming
   sites. It uses the same chance calculation with `nonCombatChancePenalty`, ignores the HP
   threshold, and tags `taming:tamed` with `method: "noncombat"` so it does not count toward
   Beast Tamer progress.
6. Feed, train, set active/stable and release from the Companion panel. Trait effects adjust
   starting bond/loyalty/morale, feeding and the bond needed to train.

## Public API

| call | effect |
|---|---|
| `canTame(id)` | `{ ok, chance, difficulty, hpPercent, traits, effects, trainBond, ... }` or a refusal reason |
| `tame(id, options)` | Attempt; `{ success, companion?, chance, roll }` |
| `feed(id)` | Consume meat/bait; raises bond, morale and hunger (trait-adjusted bond) |
| `train(id, trick)` | Teach a trick at the trait-adjusted bond threshold |
| `setActive(id)` / `stable(id)` / `release(id)` | Roster control |
| `companions()` / `active()` / `companionBonus()` | Read state |
| `tricks()` | Available trick names |
| `status()` | JSON-safe snapshot |

## State

```js
taming: {
  companions: {
    [id]: { id, name, species, mobKey, traits[], personality, role, level, bond, loyalty,
            morale, hunger, injured, mountable, tricks[], tamedAtTick, tamedAt }
  },
  activeId: "",
  attempts: { [id]: { tick, count } },
  lastResult: null,
  updatedAtTick: null
}
```

`onTick` decays companion hunger every 60 ticks; empty hunger drains morale, and empty morale
drains loyalty.

## Integration

- `characters` spawns carry `nature`, `species`, `tameable` and `tameDifficulty`.
- `combat` accepts `combat:subdue` and emits `combat:ended` with `subdued: true`.
- `bestiary`, `progression` and `game` ignore subdued results, so taming is not a kill.
- `items` supplies bait and meat; `town` offers `camp_train` for Animal Handling.
- `index.html` renders the Calm button, duel stage and Companion panel.

## Not implemented yet

Mounts, active companion combat AI, trick effects, breeding and dragon quest-gating. Those are
described in `BEAST_TAMING.md`.
