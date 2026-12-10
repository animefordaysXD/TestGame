# Bestiary module

Wild mob spawning and kill loot for the farming zones. Content lives in `bestiary/data.js`;
the module owns the `bestiary` slice and never writes another module's slice directly.

## Data

`mobs` is a list of creatures. Each entry has `key`, `name`, `race`, `archetype`,
`levelRange`, `relation` (range and type), `gold`, a `material` item key and drop percentages.
`sites` is a list mapping a map-site `key` to a chance, count range and weighted mob list.

Shipped content:

| mob | race | archetype | level | base XP | material |
|---|---|---|---|---|---|
| Grey Wolf | `wolf` | `bandit` | 1-3 | 8 | `wolf_pelt` |
| Goblin Raider | `goblin` | `bandit` | 1-4 | 14 | `goblin_ear` |

Whispering Wood always rolls 1-2 mobs (wolf weight 3, goblin 2); Old Stone Road has a 45%
chance of one.

## Flow

- On `location:visited` it clears its previous `source: "mob"` spawns, resolves the site key
  through the map module, rolls the table and fires `character:spawn` with
  `{ source, name, role, race, archetype, level, relation, locationId, mobKey }`.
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
for the most recent roll. Temporary Spawn remains the source of truth for living mobs. The
mobs use the shared humanoid body and archetype stats until beast-specific bodies/attacks are
added.
