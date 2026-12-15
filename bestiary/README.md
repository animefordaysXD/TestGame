# Bestiary module

Wild mob spawning and kill loot for the farming zones. Content lives in `bestiary/data.js`;
the module owns the `bestiary` slice and never writes another module's slice directly.

## Data

`mobs` is a list of creatures. Each entry has `key`, `name`, `race`, `nature`, `tameable`,
`tameDifficulty`, `ageRange` (beasts only), `archetype`, `levelRange`, `relation` (range and
type), `gold`, a `material` item key and drop percentages. `sites` maps a map-site `key` to a
chance, count range and weighted mob list.

`bounty` is an optional reward amount on eligible intelligent raiders (goblin, orc, werewolf); most hostile NPCs have none.

`ageRange` is the animal lifespan used when the character is generated: boar 1-8, wolf 1-10,
direwolf 2-12, cave bear 2-18, giant spider 1-5, young dragon 1-40. Intelligent races omit it
and use the people age range. Beasts also get a short mob personality (Loyal, Stubborn,
Skittish, Bold, Docile, Fierce, Curious, Territorial) with two traits instead of the people
personality archetypes.

`loot` is a list of corpse drops (`key`, `chance`, `min`, `max`). `harvest` describes a
tool-gated harvest (`tool`, `skill`, `minSkill`, `items`). Corpse loot is attached to the
persistent remains and transferred by `characters.lootRemains`; harvesting is handled by
`characters.harvestRemains` and requires the configured tool (beasts use `survival_knife`).

`nature` is the taming split:

- `beast` — animals and monsters. These can be tamed in the future module.
- `race` — intelligent peoples. These are recruited, negotiated with or fought, never tamed.

`race` is the species identity (`wolf`, `direwolf`, `orc`, `werewolf`, ...). `archetype` is
only the stat/skill weight table (`beast`, `bandit`, `raider`, `knight`, ...).

Shipped content:

| mob | species | nature | archetype | level | material | tameable |
|---|---|---|---|---|---|---|
| Grey Wolf | `wolf` | beast | `beast` | 1-3 | `wolf_pelt` | yes |
| Direwolf | `direwolf` | beast | `beast` | 2-4 | `wolf_pelt` | yes |
| Wild Boar | `boar` | beast | `beast` | 1-3 | `boar_tusk` | yes |
| Cave Bear | `cave_bear` | beast | `beast` | 3-6 | `bear_pelt` | yes |
| Giant Spider | `giant_spider` | beast | `beast` | 2-5 | `spider_silk` | yes |
| Young Dragon | `young_dragon` | beast | `beast` | 5-8 | `dragon_scale` | yes (very hard) |
| Goblin Raider | `goblin` | race | `bandit` | 1-4 | `goblin_ear` | no |
| Orc Raider | `orc` | race | `raider` | 2-5 | `orc_tusk` | no |
| Werewolf | `werewolf` | race | `beast` | 3-6 | `werewolf_fang` | no |

Site tables cover Whispering Wood, Old Stone Road, Blackfen Marsh, Ashen Ridge, Mistfall Bay,
the Old Watchtower, Reedwater Ford, the Salt Mine, Sunder Peak, Dustglass Waste and Pale Reach.

## Flow

- On `location:visited` it clears its previous `source: "mob"` spawns, resolves the site key
  through the map module, rolls the table and fires `character:spawn` with
  `{ source, name, role, race, species, nature, tameable, tameDifficulty, ageRange, archetype,
  level, relation, locationId, mobKey }`.
- On `combat:ended` with `winnerId: "main"` it pays gold through `mainCharacter:addGold`,
  rolls the material through `items:add` and sometimes a gear drop through `equipment:add`,
  then emits `bestiary:kill`.
- XP is not awarded here. The `progression` module listens to the same `combat:ended` event
  and uses the loser's race `baseXp` with the power-rank formula.

## State

```js
bestiary: { mobs: { <npcId>: { ... } }, lastVisit, updatedAtTick }
```

`mobs` mirrors the spawned mobs handled by the module, and `lastVisit` is the status record
for the most recent roll. Temporary Spawn remains the source of truth for living mobs.

## Public API

- `mobs()` — copy of the content list.
- `mobFor(key)` — one mob definition.
- `isBeast(key)` — true only for `nature: "beast"`.
- `tameableMobs()` — beasts with `tameable !== false`.
- `lastVisit()` / `status()` — the most recent roll and live mob count.

## Taming

The taming design is in `BEAST_TAMING.md`. The bestiary supplies the nature/species/
difficulty/age fields; the taming module consumes them rather than reclassifying creatures.
Beasts use a `beast` archetype profile and a short mob personality; intelligent races keep
their own archetypes and the full people personality list.
