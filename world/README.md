# World module

`world/data.js` configures periodic corpse encounters, named-NPC schedules, schedule
deviations and autonomous incidents. `world/world.js` runs them on the game clock and
location visits.

## Corpse encounters

- Every `corpseCheckEveryTicks`, each dead, uncleaned corpse rolls its type/site chance.
- A success spawns one eligible enemy (`source: "corpse_event"`, tag `corpse_encounter`).
- A global cooldown stops other corpses bypassing it; per-corpse cooldowns spread checks.
- Encounter-spawned corpses are excluded, preventing loops.
- `characters.cleanRemains(id)` stops a corpse contributing. Removed corpses disappear.
- At the player's current site, a successful spawn can be queued for an immediate attack.

## Named-NPC schedules

- Named and explicitly saved NPCs receive an occupation schedule from `schedules`.
- A character may carry an authored `schedule[]`; that schedule wins over the occupation
  default. Entries may include a `site` key, in which case `updateSchedule` also moves the
  character's `locationId` so they can be found at the place their routine puts them.
- `updateSchedule` stores `character.activity`, a phase and a schedule key.
- Daily deviations are weighted by curiosity/sociability/cowardice and tempered by stoic or
  noble tendencies.
- Temporary single-spawn NPCs are never scheduled; `scheduleFor` returns null for them.

## Autonomous incidents

- `maybeIncident` can open a robbery, brawl or debt-collection scene on arrival.
- Participants are selected by role/faction and spawned as temporary characters.
- `resolveIncident` applies faction/location changes, records memories and may return a
  combat target for the UI.
- Incidents have a per-site cooldown and are cleared when the player leaves the site.

Tests: `living-world.test.cjs`, `schedules.test.cjs`, `incidents.test.cjs`.
