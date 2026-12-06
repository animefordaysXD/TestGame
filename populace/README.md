# Populace module

Procedural people for the three playable locations. Content lives in `populace/data.js`.

## Flow

1. `location:visited` clears the previous `source: "populace"` temporary spawns.
2. The site key is resolved through the map module. Sites without a table spawn no one.
3. The table rolls a chance, a count of 1-3, then a weighted role per person.
4. Each role supplies a display `role`, an `archetype` for stats/skills, a level range and a
   starting relation range/type.
5. `character:spawn` creates ordinary NPCs with `source: "populace"`, `role`, `locationId`
   and the rolled relation.

The characters slice is the source of truth. The UI lists these NPCs in **People here**;
they can be spoken to, traded with or attacked. Encounter hostiles stay under **Threats**.

## Sites

- `greywatch_village`: Villager, Watchman, Peddler.
- `old_stone_road`: Pilgrim, Peddler, Outlaw.
- `whispering_wood`: Hunter, Woodcutter, Outlaw.

## Adding content

Add a site table or role in `populace/data.js`. `archetype` must be one of the stats
archetypes (`bandit`, `knight`, `scheming_lord`, `peasant`). Roles with a negative relation
range are hostile and cannot be traded with.

No `Math.random`; all picks use `engine.rng`.
