# Beast Taming — Design Plan

**Status:** first playable slice implemented in `taming/`. The calm/tame action, companion
bond/loyalty/morale, feeding, training, stable/active state, camp training and the companion
panel are live. Mounts, full companion combat AI, tricks with mechanical effects and dragon
quest-gating are still future work.

This document is the implementation brief for the rest of the system.

---

## 1. Core rule

Only creatures with `nature: "beast"` can be tamed.

| Nature | Examples | Interaction |
|---|---|---|
| `beast` | wolf, direwolf, boar, cave bear, giant spider, young dragon | Tame, feed, train, ride, fight beside |
| `race` | goblin, orc, werewolf, human | Recruit, negotiate, bribe, intimidate, fight |

Werewolves are **intelligent/cursed people**, so they are `nature: "race"` even though they
look like animals. Orcs and goblins are peoples with camps, factions and goals. They can become
companions through trust, pay or quests, but never through animal taming.

Dragons are beasts, but a young dragon should be an endgame tame: high difficulty, quest-gated
and dangerous to keep.

---

## 2. What already exists

- `bestiary/data.js` gives every mob `nature`, `tameable` and (for beasts) `tameDifficulty`.
- `bestiary.tameableMobs()`, `bestiary.isBeast(key)` and `bestiary.mobFor(key)` expose the split.
- `characters` spawns now carry `species`, `nature`, `tameable` and `tameDifficulty`.
- `characters/statsData.js` gives every species a `nature` and a stat/HP/XP profile.
- The camp, survival, town, combat, items and save modules already provide the surrounding loop.

The taming module should build on those fields instead of adding a second classification.

---

## 3. Recommended data model

### 3.1 Bestiary mob fields

```json
{
  "key": "direwolf",
  "name": "Direwolf",
  "race": "direwolf",
  "nature": "beast",
  "tameable": true,
  "tameDifficulty": 15,
  "tame": {
    "temperament": "loyal",
    "diet": "meat",
    "mountable": false,
    "baseLoyalty": 45,
    "tricks": ["guard", "track"]
  }
}
```

- `temperament` — `skittish`, `loyal`, `aggressive`, `proud`. Changes bond gain and failure.
- `diet` — `meat`, `plants`, `omnivore`. Drives feeding costs.
- `mountable` — future mounts and travel bonuses.
- `baseLoyalty` — starting bond after a successful tame.
- `tricks` — commands the species can learn.

Species defaults can live on the race entry in `characters/statsData.js`, with mob-level
overrides for special individuals (a named wolf, a scarred bear).

### 3.2 Taming slice

A new `taming` module owns its own slice:

```js
{
  companions: {
    "beast_0001": {
      id, name, species, mobKey,
      bond,            // 0-100, trust
      loyalty,         // 0-100, willingness to obey under stress
      morale,          // 0-100, day-to-day mood
      hunger,          // 0-100
      injured,         // bool
      tricks: [],      // learned commands
      role,            // guard, tracker, mount, pack
      mountable,
      tamedAtTick, tamedAt
    }
  },
  activeId: null,
  stable: {},          // companions left at camp
  attempts: {},        // per-beast cooldown and diminishing returns
  flags: {}
}
```

- One active companion by default; a `beastmaster` skill can unlock a second.
- Stable companions wait at the Wanderer's Camp or Hunter's Guild.
- All fields normalise with defaults so old saves load unchanged.

---

## 4. Taming flow

```text
Encounter beast
  -> fight it to <= 25% HP (or use a nonlethal stance)
  -> Calm action becomes available
  -> pay a cost (bait, time, risk)
  -> skill check: Animal Handling + Cunning vs tameDifficulty
  -> success: beast submits and joins the stable
  -> failure: beast flees, enrages or injures you; cooldown
```

### 4.1 Combat changes

- Add a `nonlethal` flag to `combat:start` and `combat:action`.
- Add a `calm` action, shown only when:
  - the target is `nature: "beast"`,
  - `tameable` is true,
  - target HP is at or below the threshold (default 25%),
  - the player has not used calm this round.
- A successful calm ends combat with `combat:ended` carrying `subdued: true` and the beast's
  `id`. A failed calm gives the beast a free attack or makes it flee.
- Lethal attacks remain the default so normal hunting still works.

### 4.2 Skill check

Use the existing d20-style event check shape:

```text
roll = d20 + floor(animalHandling / 5) + floor(cunning / 4)
DC   = 8 + tameDifficulty
```

Suggested modifiers:

| Situation | Modifier |
|---|---|
| Beast below 10% HP | +2 |
| Beast is `skittish` | -2 |
| Beast is `loyal` | +1 |
| Player used bait | +2 |
| Player has `calm_animal` trick | +1 |
| Repeated attempt on the same beast | -2 per attempt |

Clamp the final chance to 5-95%. Expose the estimated chance in the UI so the player can
decide whether to spend bait.

### 4.3 Costs

- **Bait** item consumed on the attempt.
- **Time:** 10-30 minutes.
- **Risk:** failure can injure the player or make the beast hostile.
- **Cooldown:** one attempt per beast per fight, then a short world cooldown.

---

## 5. Skills, items and survival

### Skills

Add one skill to `characters/statsData.js`:

- `animal_handling` — taming chance, companion obedience, mount control.
- Later: `beastmaster` — second active companion, pack tactics.

### Items

| Item | Use |
|---|---|
| `bait` | +2 to a tame attempt, consumed |
| `calming_herb` | +1 and prevents the first failure enrage |
| `leash` | Required to lead a newly tamed beast back to camp |
| `whistle` | Recall a companion; small loyalty cost if used in danger |
| `saddle` | Required for a mountable companion |

Bait should be craftable or cheap so taming is not gated behind rare drops. Meat from hunting
(wolf, boar, bear) can be converted into bait at camp.

### Survival

- Companions have their own hunger and morale.
- Feeding uses rations or meat.
- A hungry companion loses loyalty and may refuse commands.
- Camp actions already exist (`camp_rest`, `camp_cook`, `camp_tend`); add `feed_companion`
  and `train_companion` there.

---

## 6. Companion behaviour

### Passive role

A companion can grant a small, readable bonus instead of full combat AI:

- **Guard:** +1 armor (stacking capped at +2), matching the existing NPC companion bonus.
- **Tracker:** reveals nearby beasts or improves hunt outcomes.
- **Mount:** faster travel or lower travel fatigue.
- **Pack:** +1 to hunt loot or carry capacity.

### Active role

If the companion fights:

- It acts after the player, using a simple species profile.
- It can be targeted by enemies; at 0 HP it is `injured`, not permanently dead.
- It gains a small share of XP and can rank up.
- Low loyalty can cause it to disobey, flee or refuse a command.

### Bond and loyalty

- **Bond** rises from feeding, calming, camping and winning fights together.
- **Loyalty** is checked when the player gives a dangerous order or the companion is at low
  morale.
- At bond 0-20 the beast may run away when dismissed or badly treated.
- At bond 80+ it can learn a second trick and gains a title.

---

## 7. UI

- **Combat:** a `Calm` button appears for tameable beasts below the HP threshold, with the
  estimated chance and bait count.
- **Companion panel:** name, species, bond, loyalty, morale, hunger, role, tricks, Feed,
  Train, Dismiss.
- **Stable:** at the Wanderer's Camp and Hunter's Guild; swap active companion.
- **Bestiary/codex:** show nature, tameability, difficulty and known tricks.
- **Journal/next goal:** “A wolf is ready to be calmed” or “Your direwolf is hungry”.

---

## 8. Integration points

| Module | Change |
|---|---|
| `bestiary` | Already exposes nature/species/tameability. Add `tame` metadata. |
| `characters` | Spawn already carries nature/species/tameable. Tamed beasts become named characters. |
| `combat` | Add nonlethal/calm action and `subdued` results. |
| `items` | Add bait, calming herb, leash, whistle, saddle. |
| `survival` | Feed companion; companion hunger/morale. |
| `town` | Stable services at camp/guild; companion roster beside NPC companions. |
| `memory` | Beasts remember being fed, hurt or calmed. |
| `save` | New `taming` slice with defaults and migration. |
| `editor` | Add `tame` fields to the bestiary editor and a taming settings section. |

---

## 9. Content plan

### Tier 1 — early tames

- Grey wolf: loyal, fast, cheap bait.
- Wild boar: stubborn, good pack animal.
- Direwolf: harder, strong guard.

### Tier 2 — specialist tames

- Giant spider: skittish, silk/tracking, low loyalty.
- Cave bear: proud, heavy guard/mount, expensive to feed.

### Tier 3 — endgame

- Young dragon: quest-gated, very high difficulty, mount/flying later, huge feeding cost.

### Not tameable

- Goblin, orc, werewolf, human. These use recruitment, faction standing, pay or quests.

---

## 10. Implementation order

1. **Data pass (partly done):** add `tame` metadata, `animal_handling` skill and bait items.
2. **Taming module:** slice, normalise, attempt, success/failure, save/load.
3. **Combat:** nonlethal flag, calm action, subdued victory, UI button.
4. **Stable and companion panel:** feed, train, dismiss, swap.
5. **Companion bonuses:** guard/tracker/mount passive effects first.
6. **Active companion combat:** simple AI, injury and XP.
7. **Content:** tiered species, tricks, named beasts, dragon quest.
8. **Polish:** codex, journal goals, balance and tests.

---

## 11. Tests to write

- `nature` split: only `beast` is tameable; orc/werewolf are not.
- Calm action appears only for tameable beasts below the threshold.
- Deterministic success/failure with a seeded RNG.
- Bait is consumed; failure applies cooldown and risk.
- Bond/loyalty/morale changes from feeding and commands.
- Companion survives save/load and normalises old saves.
- One active companion by default; two with the skill.
- Editor validates `tame` fields and tameable/nature consistency.
- Browser smoke: calm a wolf, see the companion panel, feed it, save and reload.

---

## 12. Open questions

- Should lethal damage be the default, with calm as an explicit choice, or should beasts
  automatically drop to nonlethal at 1 HP?
- One active companion or a small party? Start with one; two only through a skill.
- Do mounts change travel time, fatigue, or both?
- Is companion death permanent, or always recoverable injury?
- How rare should dragons be, and should taming one require a faction or quest chain?
- Should tamed beasts count as “kills” for quests? Recommendation: no, and the quest tracker
  should explicitly ignore `subdued` results.
