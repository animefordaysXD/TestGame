# Modular Text-RPG Engine - Spec v1.24

Plain JS/HTML, no build step, no dependencies. A small core runs the clock, event bus,
RNG, state and save/load. All gameplay lives in modules that own one state slice and talk
only through events. Code is the source of truth; this file is the quick contract.
For the per-module code map and "where do I change this?" guide, see `MODULES.md`.
For product intent — vision, pillars, decisions and roadmap — see `DESIGN.md`; unapproved
ideas live in `IDEAS.md`.

## Core behaviour

- **Time:** simulation clock. Each tick advances by `tickMinutes` (the UI offers 1, 5,
  10, 15, 30, 60, 360 or 1440). Start date defaults to `1000-01-01T06:00:00Z`.
- **Event checking:** each tick every registered generator gets its own roll (0-1) and
  may return one event, several, or nothing. The core ships with no generators.
- **Event queue:** events are logged and announced as `event:<type>` then `event`.
  Handlers may fire follow-ups. Depth cap 8; 500 events per tick.
- **Save/load:** the whole state, including the RNG position, is JSON. Same seed plus
  same actions gives the same world.
- **Save files:** the separate `GameSave` helper (`save/gameSave.js`) stores the world seed,
  the baseline engine options and a change list, and rebuilds the live world on import. The
  core is unchanged; the helper sits on top of `serialize()` / `load()`.
- **Per-day rates:** `engine.chancePerTick(chancePerDay)` converts a per-day probability
  into a per-tick probability.

## Core API (`engine.js`, v0.2, unchanged)

- `new Engine({ startDate, tickMinutes, seed, maxLog })`
- `register(module)`, `registerGenerator(id, fn)`
- `on(name, fn)`, `off(name, fn)`, `emit(name, payload)`
- `fire(event, depth = 0)`
- `flush()` — process queued events now (UI buttons: `fire()` then `flush()`)
- `step(n)`, `run(msPerTick)`, `pause()`, `running`
- `setTickMinutes(n)`, `now`, `reset(seed)`
- `serialize()`, `load(json)`, `slice(name, defaults)`

## Save files (`save/gameSave.js` v0.1)

This is a helper, not a module: it owns no slice and emits no events. It is the contract behind
the page's **Export save file** / **Import save file** buttons.

Format v1:

```json
{
  "format": "text-rpg-save",
  "formatVersion": 1,
  "savedAt": "2026-10-29T12:00:00.000Z",
  "label": "1000-01-03 06:00",
  "seed": 20261029,
  "baseline": { "startDate": "1000-01-01T06:00:00Z", "tickMinutes": 10 },
  "changes": [
    { "op": "set", "path": ["time", "tick"], "value": 3 },
    { "op": "delete", "path": ["modules", "characters", "temp", "npc_0002"] }
  ]
}
```

- `capture(engine, buildEngine)` diffs a fresh baseline against the live state. Objects recurse;
  arrays and scalars are replaced whole, so `eventLog` becomes one change.
- `restore(input, engine, { buildEngine })` reads/migrates the file, rebuilds a fresh world from
  the file's own `seed` and `baseline`, applies the changes and calls `engine.load(fresh.state)`.
  The live engine's previous seed is ignored.
- `buildEngine(opts)` must return a new engine with every module registered and the supplied
  `seed`, `startDate` and `tickMinutes`. A new module must be added to `buildEngine()` in
  `index.html`, or the baseline will not match.
- Supported ops are `set` (with `value`) and `delete`. Paths must start at a top-level state key
  (`version`, `seed`, `rngState`, `time`, `eventLog`, `modules`) and must not contain
  `__proto__`, `prototype` or `constructor`. The limit is 20,000 changes.
- `read()` rejects invalid JSON, unknown formats, a newer `formatVersion`, malformed baselines,
  unknown ops and unsafe paths.
- **Version 0** is a raw legacy engine state (the old localStorage export). `MIGRATIONS[0]`
  rebuilds the fresh world from its seed/start date/tick size and diffs it to v1. A v0 wrapper
  without `legacyState` is rejected.
- The quick **Save / Load** buttons remain the core's `localStorage` slot `save1`. Save files are
  a separate export/import path. See `save/README.md`.

## Tick phases

1. `tick:start`
2. Every generator is called with its own roll
3. Event queue is processed (`event:<type>`, then `event`); follow-ups allowed
4. Each module's `onTick(ctx)` in registration order
5. `tick:end`

Bus events: `tick:start`, `tick:end`, `reset`, `load`, `run`, `pause`, `tickSize`, `error`.

## Module contract

```js
{
  name: "locations",
  depends: [],                  // dependencies must be registered earlier
  init(engine) {},              // create slice, subscribe once, register generators once
  onTick(ctx) {},               // optional
  onLoad(engine) {}             // optional: rebuild derived data after load
}
```

`ctx` is `{ engine, state, rng, time, tickMinutes }`.

### Generator contract

`engine.registerGenerator(id, ({ roll, rng, time, tickMinutes, engine, state, id }) => event | event[] | null)`

### Event shape

`{ type, text?, data?, source?, tick, when, depth }`. The core adds `tick`, `when`, and
`source` (generator id).

## State schema

```
state = {
  version, seed, rngState,
  time: { startDate, tick, minutes, tickMinutes },
  eventLog: [],                 // capped at maxLog (500)
  modules: { <name>: slice }
}
```

Slices are JSON-safe. Never cache a slice object; `load()` replaces the whole state.

## Event catalog

| type | emitted by | data |
|---|---|---|
| character:spawn (request) | UI, encounters, bestiary, future location/action modules | `{ source?, name?, role?, race?, archetype?, mobKey?, level?, relation?, locationId?, hostility?, encounter? }` |
| character:save (request) | UI | `{ id }` |
| character:clearTemp (request) | UI, encounters, bestiary | `{ source? }` (omit to clear all) |
| character:spawned | characters | `{ id, name, source, level, role?, race?, mobKey?, archetype?, relation, relationLabel, band, locationId?, hostility?, encounter? }` |
| character:saved | characters | `{ id, character }` where `character` is a compact JSON-safe snapshot (identity, role/occupation, personality/traits/behavior, relation/level, factions, locationId, last 20 memory interactions); the `npc` module creates/updates a basic card + memory record unless `journalExempt` is true |
| character:tempCleared | characters | `{ ids, source? }` |
| character:relationChanged | characters | `{ id, name, before, after, delta, relation, label, band, previousLabel, source }` |
| npc:cardSaved | npc | `{ id, name, created, updated, fallback }` |
| npc:cardRemoved | npc | `{ id, name }` |
| npc:memorySaved | npc | `{ npcId, name, episodes, knowledge, commitments, created, updated }` |
| npc:memoryRemoved | npc | `{ npcId, name }` |
| npc:memoryShared | npc | `{ from, to, episodeId, newEpisodeId, source }` |
| aiConversation:started | aiConversation | `{ npcId, npcName, cardId }` |
| aiConversation:message | aiConversation | `{ npcId, role, content, turns, memoryId }` |
| aiConversation:memoryLinked | aiConversation | `{ npcId, memoryId }` |
| aiConversation:socialOutcome | aiConversation | `{ npcId, npcName, delta, cost, kind, sentiment, budgetLeft, budgetMax, reason }` |
| aiConversation:ended | aiConversation | `{ npcId, npcName, turns, reason }` |
| creator:create (request) | UI | `{ draft }` with `name`, `gender`, `age`, `image?`, `background`, `origin`, `focus` |
| mainCharacter:create (request) | creator | full profile plus `stats`, `equipment` keys and `creator` metadata |
| location:add (request) | UI, map module | `{ count?, fixed?, batch? }`; `fixed` is an array of `{ key?, kind?, name, biome?, biomeKey?, weather?, hostility?, level?, autoLink? }` site definitions |
| location:link (request) | map module | `{ fromId, toId, distance }`; links two existing locations as a two-way route |
| location:added | locations | `{ id, key?, level, hostility, kind?, batch? }` |
| map:load (request) | UI | loads the authored static map; idempotent |
| map:generate (request) | legacy callers | alias for `map:load` |
| map:generated | map | `{ batch, total, sites, landmarks, routes, alreadyLoaded? }` |
| map:terrainGenerated | map | `{ locationId, locationName, interior, label, width, height, rooms }` |
| location:visited | locations | `{ id, name, biome, biomeKey, weather, hostility, level }` |
| location:event | locations | `{ locationId, locationName, biomeKey, eventId, name, chancePercent, baseChancePercent, hostility, hostilityModifier, roll, effects }` |
| location:changed | UI "Leave location", future movement | none (characters clears Temporary Spawn) |
| action:choose (request) | UI, future action modules | `{ actionId, destinationId?, distance?, durationMinutes? }` |
| actions:loaded | actions | `{ locationId, locationName, biomeKey, actions }` |
| action:chosen | actions | `{ actionId, name, locationId, locationName }` |
| action:resolved | actions | `{ actionId, name, outcomeId, outcomeName, text, effects, timeMinutes, equipmentKey, travelTo, travelDistance, locationId, locationName, atTick, at }` |
| action:blocked | actions | `{ actionId, name, reason, locationId, locationName }` |
| travel:start (request) | UI | `{ destinationId, destinationName, durationMinutes, distance?, originId?, originName?, destinationBiomeKey? }` |
| travel:advance (request) | UI | `{ minutes? }` (one check) |
| travel:continue (request) | UI | none |
| travel:cancel (request) | UI | none |
| travel:started | travel | `{ destinationId, destinationName, destinationBiomeKey, originId, originName, distance, durationMinutes, minutesPerCheck }` |
| travel:progress | travel | `{ destinationId, destinationName, elapsedMinutes, durationMinutes, remainingMinutes, checks }` |
| travel:event | travel | `{ eventId, name, text, effects, roll, elapsedMinutes, durationMinutes, destinationId, destinationName, atTick, at }` |
| travel:resumed | travel | `{ destinationId, destinationName, elapsedMinutes, durationMinutes, remainingMinutes }` |
| travel:completed | travel | `{ destinationId, destinationName, originId, originName, distance, elapsedMinutes, durationMinutes, eventCount, atTick, at }` |
| travel:cancelled | travel | `{ destinationId, destinationName, elapsedMinutes, durationMinutes }` |
| equipment:add (request) | UI | `{ key?, kind?, rarity?, weaponType?, armorType? }` (`key` names an item; otherwise a weighted random pick, optionally filtered) |
| equipment:equip (request) | UI | `{ itemId }` |
| equipment:unequip (request) | UI | `{ itemId? }` (omit to clear all) |
| equipment:remove (request) | UI, future events/mobs | `{ itemId }` (destroys the item; unequips it first when worn) |
| equipment:added | equipment | `{ itemId, key, name, kind, rarity, weaponType?, armorType?, parts, armor?, damage?, strength?, armorPiercing?, equipped, source }` |
| equipment:equipped | equipment | `{ itemId, key, name, kind, rarity, weaponType?, armorType?, parts, armor?, damage?, strength?, armorPiercing?, totalArmor, replacedItemIds }` |
| equipment:unequipped | equipment | `{ itemId, itemIds, items, key, name, kind, rarity, weaponType?, armorType?, parts, armor, totalArmor }` |
| equipment:removed | equipment | `{ itemId, key, name, kind, rarity, weaponType?, armorType?, wasEquipped, totalArmor }` |
| items:add (request) | bestiary, loot events, UI | `{ key, amount, reason? }` |
| items:changed | items | `{ key, name, amount, count }` |
| combat:itemUsed (request) | combat | `{ key, name }` (spent from the battle snapshot) |
| combat:start (request) | UI | `{ player, enemy }` combatant snapshots with `str`, `dex`, `armor`, `weapon`, `skills`, `items` |
| combat:action (request) | UI | `{ action: "attack" \| "weapon" \| "skills" \| "advance" \| "retreat" \| "dodge" \| "block" \| "wait" \| "items", attackId?, skillId?, itemId?, effect? }` (legacy `defend` maps to block) |
| combat:started | combat | `{ playerId, playerName, enemyId, enemyName, playerFirst, playerWeapon, enemyWeapon }` |
| combat:damage | combat | `{ action, sourceId, sourceName, targetId, targetName, amount, base, hpBefore, hpAfter, hpMax, defended, dodged, dodgeMove, crit, dodgeChance, critChance, armor, effectiveArmor, armorMultiplier, reduction, armorPiercing, str, dex, weapon, weaponDamage, tooHeavy, skill?, item? }` |
| combat:dodged | combat | same shape as `combat:damage`, `dodged: true`; `dodgeMove: true` for the Dodge move |
| combat:dodged | combat | same shape as `combat:damage`, with `dodged: true` and no damage |
| combat:defended | combat | `{ id, name, armor, reduction }` (Block) |
| combat:prepared | combat | `{ action: "dodge", id, name, chancePercent }` |
| combat:waited | combat | `{ action: "wait", id, name }` (always-available turn pass) |
| combat:unavailable | combat | `{ action, id, name }` when a skill/item is not trained, on cooldown or not carried |
| combat:ended | combat | `{ winnerId, winnerName, loserId, loserName, rounds }` |
| mainCharacter:saved | mainCharacter | `{ id, name, gender, age }` (no image) |
| mainCharacter:statChanged | mainCharacter | `{ id, stat, delta, value, max, eventId }` (any non-equipment base stat) |
| mainCharacter:statPointSpent | mainCharacter | `{ id, stat, value, pending }` |
| mainCharacter:xp | mainCharacter | `{ id, amount, xp, level, next, reason, levels, pending }` |
| mainCharacter:leveled | mainCharacter | `{ id, level, levels, pending, rank }` |
| quest:completed | town | `{ questId, name, giver, ... }` (progression listens for the XP award) |
| quest:failed | town | `{ questId, name, giver, reason }` when an accepted time-sensitive quest expires or is failed |
| named:threatened | named | `{ id, name, kind, witnesses, severity, reported, hostile }` |
| named:hostile / named:death | named | harm result, state, vacancy and site |
| named:bountyPlaced / named:bountyCleared | named | persistent player bounty amount/source |
| named:favor / named:promiseBroken | named | lasting trust record and relation loss |
| named:questOffered / named:questCompleted | named | generated quest id/template and giver |
| named:recruited / named:recruitmentRefused | named | individual recruitment outcome and unmet requirements |
| named:worldEvent / named:knowledgeShared | named | off-screen activity, reports and local rumours |
| named:scheduleChanged | named | temporary routine disruption with reason/site/untilTick |
| named:proposalAccepted / named:proposalRejected | named | bounded AI/reasoning proposal validation |
| bestiary:spawned | bestiary | `{ locationId, site, count }` |
| bestiary:kill | bestiary | `{ mobKey, name, level, gold, ... }` |
| war:started | war | `{ battleKey, name, terrain, width, height, player, enemy, squads }` |
| war:began | war | `{ tick }` |
| war:order | war | `{ tick, squadId, name, order }` |
| war:formation | war | `{ tick, squadId, formation }` |
| war:ability | war | `{ tick, squadId, name, ability, abilityName, kind, targetId?, targetName?, casualties?, affected, cooldown }` |
| war:volley | war | `{ tick, attackerId, attackerName, targetId, targetName, casualties, ammo }` |
| war:clash | war | `{ tick, engagements, playerLosses, enemyLosses }` |
| war:routed | war | `{ tick, squadId, side, name }` |
| war:tick | war | `{ tick, playerMorale, enemyMorale }` |
| war:ended | war | `{ winner, reason, tick, battleKey, name, player, enemy }` |
| war:cleared | war | `{}` |
| event:started | events | `{ eventId, title, text, source, choices, context }` |
| event:resolved | events | `{ eventId, choiceId, title, result }` |
| event:closed | events | `{ eventId }` |
| event:blocked | events | `{ eventId, choiceId, requirements }` |
| mainCharacter:armorChanged | mainCharacter | `{ id, stat: "armor", delta, value, previous, itemId, itemName }` |
| creator:created | creator | `{ name, background, backgroundName, origin, originName, focus, focusName, stats, equipment }` |
| tutorial:progress | tutorial | `{ step, steps, completed, updatedAtTick, completedAtTick }` |
| game:progress | game | `{ event, objective, objectives, done, total, complete, visited, victories, defeats, actions, updatedAtTick, completedAtTick }` |
| characters:remains | characters | `{ id, name, state, outcome, locationId }` |
| characters:looted | characters | `{ id, name, gold }` |
| characters:harvested | characters | `{ id, name, items, reduced }` |
| characters:finished | characters | `{ id, name }` |
| characters:rescued | characters | `{ id, name }` |
| loot:generated | loot | `{ id, name, profile, gold, items[], equipment[], hostility, level, named? }` |
| attraction:spawned | attraction | `{ corpseId, corpseName, mobKey, mobName, chancePercent, roll, id }` |
| attraction:investigating | attraction | `{ corpseId, corpseName, mobKey, mobName, id, source }` |
| attraction:confront | attraction | `{ id, name, corpseId, corpseName }` |
| attraction:ignored / attraction:quiet | attraction | `{ corpseId, corpseName, type, ... }` |
| ambush:resolved | ambush | `{ outcome, initiative, damage, ambushChance, counterChance, roll, enemyName, atTick }` |
| ambush:opening | game UI | `{ id, name, targetId, amount, initiative }` |
| crime:committed | crime | `{ id, action, label, severity, fine, minutes, siteKey, locationId, jurisdiction, victimId, witnessCount, witnessed, reported, known }` |
| crime:witnessed / reported / known | crime | `{ ...record }`; the record includes `witnesses[]` (`{ id, name, source, relation }`), `witnessCount` and `actorName` when available |
| crime:jailed / released / served / labor | crime | `{ ...jail, reason? , amount? }` |
| mainCharacter:defeated / death / revived | mainCharacter | `{ id, name, state, cause, at }` |
| mainCharacter:partHealed | mainCharacter | `{ id, part, label, hp, hpMax, amount, blood, stopBleeding }` |
| mainCharacter:statusCleared | mainCharacter | `{ id, status, statuses }` |
| player:captured | mainCharacter | `{ id, name, captor }` |
| factions:changed / factions:locationChanged | factions | `{ key/siteKey, label, before, value, amount, reason }` |
| factions:hostile | factions | `{ siteKey, factionKey, label, count?, id?, attack }` |
| factions:revealed | factions | `{ id, faction, label }` |
| characters:factionsChanged | characters | `{ id, name, public[] }` |
| characters:memory | characters | `{ id, name, type, summary }` |
| characters:cleaned | characters | `{ id, name }` |
| world:corpseEncounter | world | `{ corpseId, corpseName, locationId, mobKey, mobName, npcId, chancePercent, roll, cooldownUntil }` |
| world:incident | world | `{ templateId, title, text, locationId, siteKey, participants[], options[] }` |
| world:incidentResolved | world | `{ option, label, changed[], targetId, targetName, title, siteKey }` |
| travel:stage | travel | `{ key, text, progressPercent, destinationId, elapsedMinutes, durationMinutes }` |
| travel:resolved | travel | `{ eventId, result: { key, label, text, effects } }` |
| ledger:recorded / ledger:recognized | ledger | `{ id, name, classification? }` |
| party:recruited / party:recruitRefused / party:dismissed / party:formation | party | `{ id, name, formation?, chance?, reason? }` |
| battle:started / battle:turn / battle:move / battle:unavailable / battle:order / battle:yield / battle:ended | battle | `{ allies[], enemies[], actorId?, id?, order?, result? }` |
| summons:created / summons:dismissed / summons:expired | summons | `{ id, key, ownerId, name }` |

## Module registry

| module | depends | slice | purpose |
|---|---|---|---|
| core | none | `time`, `eventLog` | clock, state, save/load, event checking |
| characters | none | `nextId`, `named{}`, `temp{}` | NPC generator with race, personality, behavior, relation, level, base stats, body, state and memory; persistent remains for dead/incapacitated/captured characters |
| npc | none | `cards{}`, `memories{}`, `last`, `lastMemory`, `updatedAtTick`, `lastError` | persistent per-NPC character cards and memory records keyed by the existing NPC id; auto-creates/updates basic artifacts on `character:saved`, imports history, validates model proposals; cards/memory travel with saves |
| aiConversation | none | `active`, `last`, `updatedAtTick` | one short-term card-aware AI conversation: selected NPC/card, recent messages, social outcome and a small end summary; no model calls or memory writes |
| mainCharacter | none | `character` | player character; base stats, body, state (alive/injured/incapacitated/captured/dead), XP/level/stat points, gold, mana, starting-build metadata; profile image; event/action/travel effects; JSON mirror |
| combat | none | `active`, `round`, `turn`, `player`, `enemy`, `defending`, `dodging`, `cooldowns{}`, `winner*`, `outcome`, `log[]` | duel rules: attack, weapon arts, trained skills, advance/retreat, dodge, block, wait, battle items; lost-arm fallback and defeat intent by archetype/traits |
| locations | none | `seed`, `createdAt`, `nextId`, `locations{}`, `currentId` | procedural locations with hostility/level, routes, visit/event checker, JSON mirror |
| map | locations | `version`, `loaded`, `seed`, `total`, `lastGeneratedTick`, `lastGeneratedAt`, `sites{}`, `landmarks{}`, `terrain{}` | loads the authored static world once and generates procedural terrain inside landmarks |
| town | mainCharacter, map | `roomRented`, `rentedAt*`, `quests{}`, `spawns{}`, `talked{}`, `npcRelations{}`, `factions{}`, `companions{}`, `lastDialogue`, `lastSleep*` | venues, gold services, room rental/sleep, camp services, dialogue, quests, faction standing, authored named residents, NPC schedules/relations, the keep-to-Named-NPC bridge and town companions |
| survival | none | `hunger`, `thirst`, `fatigue`, `rations`, `water`, `lastMinutes`, `lastDamageMinute`, `sleeping` | time decay, eat/drink/rest, safe sleep, starvation damage and supplies |
| items | none | `counts{}` | stackable consumables/materials, healing use and duel item spend |
| bestiary | characters, items, equipment | `lastVisit`, `lastKill` | wild mob spawn tables, nature/species/tameability, corpse loot and harvest tables across the region |
| loot | characters, equipment | `last`, `generated`, `updatedAtTick` | identity/profession-driven NPC loot, level scaling, guaranteed gear, named special drops and corpse attachment |
| attraction | characters | `corpses{}`, `last`, `updatedAtTick` | corpse typing, creature attraction profiles, investigators, cooldowns and per-corpse caps |
| ambush | none | `last`, `updatedAtTick` | per-creature ambush profiles, awareness/detection, counter-ambush and opening initiative |
| crime | characters | `record[]`, `jail`, `last`, `updatedAtTick` | action classification, witnesses, reporting/attribution, sentences, fines, jail time and labour |
| factions | characters | `values{}`, `memberships{}`, `discovered{}`, `locations{}`, pending attack | faction definitions, public/hidden memberships, faction and location standing, hostile arrivals |
| named | characters, town, factions, world, party, crime | `records{}`, `worldEvents[]`, `playerBounty`, `last`, `lastWorldEvent` | named identity, individual recruitment, consequences, knowledge/memory, contextual named quests and off-screen activity |
| world | characters | `corpseChecks{}`, corpse cooldown, `incident`, `incidentCooldowns{}`, pending attack | periodic corpse encounters, named-NPC schedules and autonomous faction incidents |
| ledger | characters | `entries{}`, `counts{}`, `last` | saved NPC records, ledger entries, rival/trade/rescue recognition |
| party | characters | `members[]`, `leaderId`, `last` | small companion party, recruitment, dismissal and front/back formation |
| residence | npc | `houses{}`, `assignments{}`, `last` | saved-NPC house assignments over character cards |
| bounty | characters, crime | `claims{}`, `last` | one-time kill/live-delivery bounty rewards |
| battle | none | `allies[]`, `enemies[]`, `order[]`, `orders{}`, turn, log, result | tactical multi-unit combat with rows, distances, commands, previews and AI turns |
| summons | none | `active{}`, `nextId`, `last` | dormant pet/summon foundation, separate from party |
| progression | mainCharacter, characters | none | kill/quest XP using race base XP and power-rank multipliers |
| achievement | none | `progress{}`, `unlocked{}`, `last` | event-driven milestone progress and unlock notifications |
| classes | achievement | `unlocked{}`, `selected`, `levels{}`, `xp{}`, `points{}` | unlocked/selected player class plus future skill-tree fields |
| dialogue | none | `active`, `npc`, `voice`, `topic`, `line`, `options[]`, `history[]` | personality-driven weighted conversation lines and relation reactions |
| trade | mainCharacter | `active`, `npc`, `offers[]`, `lastResult` | procedural gear/supply stock; buy and sell with gold |
| populace | map | `lastVisit` | procedural villagers/pilgrims/hunters/outlaws at the three playable sites |
| tutorial | none | `started`, `steps{}`, `updatedAtTick`, `completedAtTick` | persistent first-steps progress: create, arrive, act, reach the tavern |
| game | none | `started`, `visited{}`, `completed{}`, `objectiveOrder{}`, `sequence`, `actions`, `lastActionOrder`, `victories`, `lastVictoryOrder`, `defeats` | journal objectives and exploration/combat progress for the game page |
| actions | none | `locationId`, `locationName`, `biomeKey`, `actions[]`, `lastAction` | five area actions with costs, outcomes, time and route-based travel |
| travel | none | `active`, `paused`, `distance`, route, `elapsedMinutes`, `durationMinutes`, `checks`, `eventCount`, `lastEvent`, `lastCompleted` | 5-minute journey checks; pause/resume on travel events |
| equipment | none | `nextId`, `items{}`, `equippedByPart{}`, `equippedWeaponId` | main-character armor on body parts plus one weapon slot; weapon/armor types; mirrors summed armor into the character stat |
| creator | mainCharacter, equipment | `lastCreated` | data-driven starting builds: background, origin and focus choose stats and equipment |
| encounters | characters, equipment | `enemies{}`, `lastVisit`, `lastLoot` | hostility-driven hostile spawns on visit and hostility-scaled loot on a winning fight |
| events | mainCharacter, items, characters, map | `active`, `phase`, `eventId`, `choices`, `flags{}`, `cooldowns{}`, `history[]`, `lastResult` | conditions, requirements, checks, choice outcomes and persistent event flags |
| war (standalone) | none | `active`, `phase`, `sides`, `squads{}`, `log[]`, `result` | deterministic squad battles: formations, morale, volleys, charges, army abilities, routs and auto-resolve |

`save/gameSave.js` is not a module and has no registry row: it owns no slice and emits no
events. It captures, migrates and restores the whole state (see **Save files** above).

`editor.html` (with `editor/core.js` and `editor/schemas.js`) is also tooling, not a module:
it owns no slice, emits no events and is not registered. It reads and writes the content
files directly; see `editor/README.md`.

## Characters module v0.6

- Files: `characters/statsData.js`, `characters/data.js`, `characters/bodyData.js`,
  `characters/body.js`, `characters/characters.js`.
- Character shape: `{ id, gender, name, age, personality, traits[], behavior, relation,
  level, source, stats, body, state, outcome, remains, createdAtTick, createdAt }`.
- `state` is `alive`, `dead`, `incapacitated` or `captured`. `remains` holds generated
  corpse loot/harvest data. Defeated characters stay in `temp` and are skipped by
  `clearTemp`, so corpses persist across exploration.
- `personality` is `{ id, name }`. Intelligent races use one of 30 archetypes in
  `CharacterData.personalities`, with five traits and the eight behavior axes. Beasts use
  one of eight short `CharacterData.mobPersonalities` (Loyal, Stubborn, Skittish, Bold,
  Docile, Fierce, Curious, Territorial), two traits and only `mobBehaviorAxes`
  (`aggression`, `caution`, `sociability`, `loyalty`, `curiosity`).
- `age` follows the species: beasts use `bestiary/data.js.ageRange` (boar 1-8, wolf 1-10,
  direwolf 2-12, cave bear 2-18, giant spider 1-5, young dragon 1-40); intelligent races use
  `CharacterData.ageRange` (16-75). `normaliseMobDetails` repairs old beast saves by clamping
  age and replacing human traits/personality with a mob profile.
- `behavior` holds one integer 0-100 per axis. People use all eight axes; beasts use the five
  mob axes. It drives battle personality and taming traits.
- `stats` is shared by every character. See **Base stats** below.
- `body` is shared by every character. See **Character body** below.
- `relation` is `{ value, type }`. Value is an integer -100..100; type is a key from
  `CharacterData.relations.types`. Bands and labels come from
  `CharacterData.relations.bands`:
  `hostile` (-100..-31), `unfriendly` (-30..0), `ambivalent` (1..20), `accepting`
  (21..40), `friendly` (41..60) and `typeSpecific` (61..100). The last band uses the
  type's `highLabel` (neutral Friendly, ally Loving, guardian Protective, merchant
  Trusted, bandit Devoted, beast Bonded). `relationFor(value, type)` returns
  `{ value, type, band, bandLabel, typeLabel, label }`.
- `level` is an integer clamped to `CharacterData.levels` (default 1..100, default 1).
  Nothing derives stats from it yet; it is the framework for later progression.
- `source` is `""` for ordinary spawns or a caller tag such as `"encounter"`.
- Spawned characters go to `temp`; saving moves them to `named`.
- `character:clearTemp` empties living temporary spawns; with `{ source }` it clears only that
  tag. Defeated remains are kept. `location:changed` also keeps remains.
- `remainsAt(locationId)`, `attachRemains`, `lootRemains`, `harvestRemains`, `finishRemains`,
  `rescueRemains` and `removeRemains` expose persistent-corpse interactions. `combat:ended`
  marks the loser dead/incapacitated automatically.
- `character:spawn` accepts overrides `{ id, source, level, relation, locationId, hostility,
  encounter, nature, species, mobKey, tameable, tameDifficulty, ageRange, archetype,
  personality, traits, behavior, background, voice, greeting, knownTopics }`.
  `character:spawned` echoes the public metadata plus `relationLabel` and `band`.
- `ensureNamed(depth, overrides)` creates or promotes a persistent Named NPC with a stable
  authored `id`, fires `character:saved` with the normal snapshot, and returns
  `{ ok, id, character, created }`. `journalExempt: true` keeps the live character for the
  world schedule/combat while cards, ledger and residence ignore it; named residents use
  this path. Silent spawn/save events avoid chronicle noise for world-only identities.
- `setRelation(id, value, type)` and `adjustRelation(id, delta)` clamp to -100..100 and
  emit `character:relationChanged` at `depth + 1` when the value changes.
- New NPCs roll personality, then traits, then behavior, then stats with `engine.rng`.
  Skill rolls are bell-curved around the middle of their range. Armor rolls its `[0, 0]`
  range, so it starts at 0. Relation defaults to `{ value: 0, type: "neutral" }`; level
  defaults to 1; the body is deterministic. No RNG is used for these defaults.
- Old NPC saves are migrated deterministically on load: a valid `personality.id` is kept,
  otherwise the archetype with the most trait overlap is chosen, then missing traits and
  behavior axes are filled from that archetype (behavior falls back to `50`). Old saves
  without stats get the definition defaults, missing body parts are rebuilt, and missing
  relation/level fields become neutral/level 1.
- `combat:damage` targeting an NPC lowers that NPC's HP, clamped to 0..`hpMax`. The
  combat module announces the hit; characters does not emit a second stat event.
- Optional disk mirror: `characters/Named NPC/<id>.json`, `characters/Temporary Spawn/<id>.json`.

## NPC cards and memory module v0.3

- Slice: `cards{}` and `memories{}` keyed by the existing NPC id, `last`, `lastMemory`,
  `updatedAtTick`, `lastError`. One card and one memory record per NPC; repeated saves
  update rather than duplicate.
- Cards: `save(card)`, `remove(id)`, `get(id)`, `list()`, `has(id)`, `count()`,
  `exportCard(id)`, `importCard(raw)`, `last()`. The card manager
  (`npc/intelligence/character_card_manager.js`) builds the authoritative snapshot from
  existing character/town data, prompts the local model for interpretation only, validates
  JSON and merges user edits. Facts (id, name, role, level, relation, location, factions,
  established traits, behavior, history) are game-owned; inferred background/traits/values/
  speech/motives/rules/fears/weaknesses are `llm_inferred` or `user`, never promoted to game facts.
- Memory: `saveMemory(record)`, `getMemory(id)`, `hasMemory(id)`, `listMemories()`,
  `memoryCount()`, `removeMemory(id)`, `exportMemory(id)`, `importMemory(raw)`,
  `lastMemory()`. The memory manager (`npc/intelligence/memory_manager.js`) owns schema,
  retention/compaction, retrieval, deterministic interaction classification and
  model-proposal validation.
- Temporary/unnamed NPC memories are routed to localStorage under
  `npc_temp_memories_v1:<save seed>` with the NPC's location id. `character:tempCleared` and
  `location:visited` remove them; `character:saved`/`registerSavedNpc` promotes them into the
  persistent `memories{}` slice. `syncTempNpcs({ ids, locationId })` reconnects existing
  temporary NPCs after load. `getMemory`/`hasMemory`/`listMemories`/`memoryCount` include both
  stores.
- Memory shape: `player_relationship` (snapshot, source `game`), `episodic_memories`
  (importance 1-10, kind, timestamp, source, confidence, tags), `knowledge` (fact + source
  + confidence), `commitments` (promise/debt/threat/agreement + status), `opinions`,
  `summary`, `nextId`. Low-importance episodes are discarded over the soft limit; important
  ones survive compaction. Retrieval is keyword/category plus importance/recency; no vector
  database.
- Emits `npc:cardSaved`, `npc:cardRemoved`, `npc:memorySaved`, `npc:memoryRemoved` at
  `depth + 1`.
- Listens to `character:saved`: if the payload carries the compact character snapshot, it
  creates a basic card when none exists, creates/updates the memory record, imports up to the
  last 20 existing interactions (mapped kinds/importance, source `game_event`) and preserves
  existing cards/inference/records without duplicates. `registerSavedNpc(character, extras)`
  lets the UI refresh facts (location/factions) after the save.
- Witnessed event memory: listens to `crime:witnessed` and `world:incident`. Crime events list
  witness ids/names; incidents list participants. The module creates/updates those NPCs'
  memory records with a `witnessed` episode, knowledge, a negative player opinion where
  appropriate and the current relationship snapshot. No NPC learns about an event without
  being listed as a witness/participant.
- Gossip foundation: `shareMemory({ from, to, episodeId, source, confidence, viaNpcId })`
  copies one episode into another NPC's record as `rumor`/`faction_report`/`told`, lowers
  importance/confidence, tags `shared`, records `sharedFrom`/`viaNpcId`, dedupes and emits
  `npc:memoryShared`. This is the API future rumor/faction channels use; it is not automatic.
- Memory records also carry `emotional_state` (mood/intensity/cause), `summarySource`,
  `summaryModel`, `summaryUpdatedAt` and `summaryStale`. Model summaries are preserved until
  explicitly refreshed; new events mark them stale. `player_relationship` remains a snapshot.
- Saved with the normal engine state; no model weights or prompts are in the save. Legacy
  saves without the slice get empty stores on load; corrupt cards/memories are skipped and
  reported through `lastError`.

## AI conversation module v0.1

- Slice: `active`, `last`, `updatedAtTick`. `active` holds `npcId`, `npcName`, `cardId`,
  recent user/assistant `messages` (max 24), `turns`, `lastMemoryId` and `lastSocial`.
- `start(seed)`, `add({ role, content, meta })`, `close()`, `noteMemory(id)`,
  `social({ delta, cost, kind, sentiment, budgetLeft, budgetMax, reason })`, `active()`,
  `history()`, `turns()`, `last()`, `status()`. It never calls the model and never reads
  cards or memory; the UI drives generation, retrieval and validated memory writes.
- Emits `aiConversation:started`, `aiConversation:message`,
  `aiConversation:memoryLinked`, `aiConversation:socialOutcome`, `aiConversation:ended` at
  `depth + 1`.
- The UI composes `card + retrieved memory + recent conversation` into the model prompt.
  The People panel's **Converse** action uses AI first when a provider is ready and falls back
  to the deterministic `dialogue` module if no provider/card is available or generation fails.
- Social outcomes are engine-approved, not model-authored. A meaningful exchange spends one
  point from `dialogue.socialStatus`/`consumeSocial` (shared daily per-NPC budget) and applies
  a bounded relation delta through `dialogue:relation`; threats/insults also adjust reputation
  and (for threats) faction/location standing through existing events.

## NPC context, capabilities and response validation

- `npc/intelligence/capabilities.js` maps a model to `basic`, `standard` or `advanced`:
  history/memory limits, max tokens/paragraphs, plain vs structured output, claim support and
  summary budget. Catalogue models declare `capability`; custom models and API configs carry an
  explicit capability field. Stronger models get more context/expressiveness; the engine still
  owns all state.
- `npc/intelligence/context_builder.js` builds the smallest useful prompt: card facts,
  retrieved memories, recent history, an evidence index and explicit unknown boundaries. It
  never sends the whole world state or memory file.
- `npc/intelligence/response_validator.js` parses plain text or structured JSON
  (`dialogue`, `emotion`, `intensity`, `claims`, `memory_proposals`, `action_proposals`).
  Claims need a valid evidence id; unverified claims are marked/dropped. Memory proposals are
  validated by the memory manager. Action proposals are advisory only and state-changing
  fields are rejected. Unsupported work/reward/item offers are blocked.
- The conversation UI stores emotion/intensity with the assistant message and in the NPC's
  `emotional_state`, updates the relationship snapshot, and can rebuild or model-summarize the
  memory record. Structured memory proposals with importance 6+ may be stored by the engine;
  nothing is applied just because the model asked.

## AI provider services (optional, not modules)

- `npc/intelligence/llm_runtime.js` (`window.NpcLlmRuntime`) loads WebLLM/WebGPU models in a
  worker. Catalogue models are selected from `model_catalog.js`; user-defined models use
  `{ label, modelId, modelUrl, modelLibUrl, vramMB? }`, persisted under
  `npc_ai_custom_models_v1` and loaded through a custom WebLLM `appConfig`.
- `npc/intelligence/api_runtime.js` (`window.NpcApiRuntime`) is an explicit
  OpenAI-compatible provider: base URL, model, optional key, streamed `/chat/completions`,
  cancellation and `/models` test. `initialize()` makes no request; only generate/test does.
- The AI panel can discover local OpenAI-compatible servers on common ports
  (Ollama `11434`, LM Studio `1234`, llama.cpp `8080`, generic `8000`), list their
  `/v1/models`, and populate a detected-model picker. Ollama/GGUF models are used through
  this API path; WebLLM cannot load GGUF files directly.
- The bundled local server (`test/serve.cjs`) exposes `POST /api/models/scan` and
  `/api/models/serve/<token>/...` so users can designate arbitrary model folders. The
  scanner recognizes Ollama manifests, `.gguf` files and MLC folders; MLC artifacts are
  served back to WebLLM. These are development-server endpoints, not engine modules.
- The API config carries `disableThinking` (default true for local endpoints). When enabled,
  requests include `reasoning_effort: "none"` so Qwen-style reasoning models return visible
  content instead of spending the token budget on hidden reasoning. It is not sent to remote
  endpoints.
- Provider choice is stored under `npc_ai_provider_v1` and is local by default. There is no
  silent fallback between local and API. API mode sends prompts/cards/memory to the
  configured server and is warned in the UI; the key is not in game saves or status
  snapshots and is only persisted when "Remember the key" is checked.
- Custom models and API configs include a `capability` (`basic`/`standard`/`advanced`) used by
  the context builder and validator. It affects prompt richness and membership in the
  structured-output contract, not authority.
- Both providers emit window `npcai:*` events and expose the same
  `initialize/generate/cancel/unload/status/isReady` surface used by cards, conversation and
  memory extraction.

## Character stats, skills and levels

- Files: `characters/statsData.js` (content) and `characters/stats.js` (rules). The
  characters, mainCharacter and creator modules all go through `CharacterStats`, so the
  schema and migration live in one place.
- A character carries `race`, `level`, `statPointsSpent`, `stats`, `skills`, `hiddenStats`
  and `equippedArmor`. Only Humans exist today (`characters/statsData.js > races`), with
  100 base HP, 0 base armor and 5 in every spendable stat.

### Main stats

| key | label | kind | range | humans start | grows on level |
|---|---|---|---|---|---|
| `hp` | HP | spendable | 1-100 | 5 | yes |
| `str` | Strength | spendable | 1-100 | 5 | yes |
| `dex` | Dexterity | spendable | 1-100 | 5 | yes |
| `int` | Intelligence | spendable | 1-100 | 5 | yes |
| `cun` | Cunning | spendable | 1-100 | 5 | yes |
| `cha` | Charisma | spendable | 1-100 | 5 | yes |
| `wil` | Willpower | spendable | 1-100 | 5 | yes |
| `hpCurrent` | Current HP | resource | 0-`hpMax` | full | no |
| `hpMax` | Max HP | derived | 1+ | derived | no |
| `armor` | Armor | derived | 0+ | derived | no |

- `hpMax = race.baseHp + stats.hp * settings.hpPerPoint` (default 10). A starting human
  therefore has 150 Max HP.
- `armor = race.baseArmor + character.equippedArmor`. The equipment module announces worn
  armor through `equipment:equipped` / `equipment:unequipped`; the mainCharacter module
  mirrors the total into `equippedArmor` and recalculates Armor. Levels never allocate Armor,
  and derived stats ignore event/action/travel effects.
- `str` sets melee damage and weapon requirements. `dex` is a multiplier for speed, crit
  and dodge. `int` drives magic, dialogue and NPC decision-making. `cun` is intrigue.
  `cha` is leadership. `wil` is reserved for mental resistance.
- Stat block example:

```json
{
  "hp": 7, "str": 9, "dex": 6, "int": 5, "cun": 5, "cha": 4, "wil": 7,
  "hpCurrent": 170, "hpMax": 170, "armor": 5
}
```

### Skills

- Six skills ship today: `swords`, `shield`, `spears`, `bow`, `farming`, `stewardship`.
  Add more by appending to `skills` in `statsData.js`.
- A skill is a hidden integer 0-100. `skillTiers` maps it to a visible label:

| value | tier |
|---|---|
| 0 | Unknown |
| 1-14 | Unskilled |
| 15-34 | Capable |
| 35-59 | Skilled |
| 60-79 | Very Skilled |
| 80-94 | Master |
| 95-100 | Legend |

- `CharacterStats.addSkillPoints(character, key, points)` applies diminishing returns:
  `gain = round(points * ((100 - value) / 100) ^ exponent)`, at least the configured
  minimum while there is room. `skillTier(value)` and `skillEntries(skills)` resolve labels.
- The creator grants starting skill points per background/origin/focus.

### Levels and NPC archetypes

- `levelBudget(level) = (level - 1) * settings.levelStatPoints` (default 3 per level).
- `levelCharacter(character, level, archetypeKey)` allocates only the unspent budget and
  records `statPointsSpent`, so re-applying a level is idempotent.
- NPC archetypes are data in `statsData.js` (`npcArchetypes`). Each has `weights` over the
  spendable keys and optional starting `skills`. Shipped archetypes: `bandit` (DEX, CUN,
  secondary STR), `knight` (STR, HP, secondary CHA), `scheming_lord` (INT, CUN, CHA) and
  `peasant` (HP, STR, WIL).
- Allocation is deterministic largest-remainder, so an archetype always spends its exact
  budget and its focus stats always receive the most points.

### XP and power ranks

- `xpToNext(level) = round(base * level ^ exponent)`, growing each level; the default
  `base`/`exponent`/`maxLevel` live under `settings.xp`.
- `xpForKill(playerLevel, entityLevel, baseXp) = round(baseXp * max(1, entityLevel - playerLevel)
  * rankFor(entityLevel).xpMultiplier)`.
- Ranks: F 1-10 (x1), E 11-20 (x0.85), D 21-30 (x0.7), C 31-40 (x0.55), B 41-50 (x0.4),
  A 51-60 (x0.25), S 61+ (x0.1). Each rank is a band, not a rank of equal strength.
- Race `baseXp` in `statsData.js` decides what a kill is worth: human 12, wolf 8, goblin 14;
  `baseXpFor(race)` falls back to the progression default.
- `mainCharacter.addXp` carries overflow across levels, applies the shared level curve and
  grants `settings.levelStatPoints` manual points. `spendStatPoint(key)` spends one; Armor is
  not spendable.

### Hidden stats

- `hiddenStats.reputation` and `hiddenStats.hiddenReputation` run -100..100 and default 0.
  `hiddenReputation` overrides public reputation when the character is exposed.
- `hiddenStats.corruption` (0-100) is NPC-only and reserved for mind-control/cultist rules.
  The player never carries it.

### Migration

- `CharacterStats.normalise(character, { npc })` fills a current or legacy save. Old keys
  map as: `strength`/`personalCombat`/`war` → `str`, `intelligence`/`moneyManagement` →
  `int`, `intrigue` → `cun`, `diplomacy` → `cha`. Old current `hp` becomes `hpCurrent`,
  old `armor` becomes `equippedArmor`, and `stamina`/`mana` are dropped.
- Legacy levels allocate their 3-per-level budget through the saved or default archetype.
- Old saves also gain the body, race, skills and hidden stats on load.

- Personality (`personality`, `traits` and `behavior`) is NPC-only for now. The main
  character has no behavior profile; future modules may add one separately.

## Character body

- Files: `characters/bodyData.js` (content), `characters/body.js` (shared builder/normaliser).
  Both must load before `characters.js` and `mainCharacter.js`.
- Every character, NPC or main, has:

```json
{
  "body": {
    "anatomy": "human",
    "parts": {
      "head": { "key": "head", "label": "Head", "kind": "head", "side": "center",
                "parent": "torso", "vital": true, "status": "intact",
                "hp": 20, "hpMax": 20, "lost": false, "permanent": false,
                "hitWeight": 10, "accuracy": 0.35, "armor": 0, "disabled": "death" }
    },
    "blood": 100,
    "statuses": { "bleed": null, "stun": null, "poison": null }
  }
}
```

- Anatomy is species-driven: `human` (human/goblin/orc/werewolf), `wolf` (wolf/direwolf),
  `bear`, `boar`, `spider` and `dragon`. A template can extend another and override parts,
  so a wolf has four legs and a dragon gains wings, a tail and heavier scales.
- `kind` is `head`, `neck`, `torso`, `leg`, `arm`, `hand`, `foot`, `wing` or `tail`;
  `side` is `center`, `left` or `right`. `parent` links a part to its parent. `vital`
  marks an instantly lethal part. `disabled` names the consequence when lost
  (`death`, `incapacitated`, `balance`).
- `hp`/`hpMax` are per-part health. `hitWeight` drives random hit distribution and
  `accuracy` makes small parts harder called shots. `armor` is natural armor; equipment
  armor is added by combat through `equipment.armorByPart()`.
- `blood` runs 0-100 and `statuses` carry `bleed` (turn damage), `stun` (skip a turn) and
  `poison` (attack/dodge/healing penalty, not direct damage). `CharacterBody` exposes
  `create`, `normalise`, `anatomyFor`, `anatomyParts`, `partOf`, `damagePart`, `healPart`,
  `applyBlood`, `restoreBlood`, `addStatus`, `clearStatus`, `tickStatuses`,
  `statusModifiers`, `penalties`, `captureKillChance`, `restoreAll` and `summary`.
- `penalties(body)` reports `missingArms`, `missingLegs`, `missChance`, `dodgePenalty`,
  `canMove`, `canDodge`, `canUseArm(side)` and `canUseTwoHanded`. A two-handed weapon needs
  two usable arms; combat falls back to the surviving arm for one-handed attacks rather than
  freezing the turn.
- `status` starts at `CharacterBodyData.defaultStatus` (`"intact"`) and moves through
  `bruised`, `wounded`, `lost`, `severed` and `scarred` as health changes. `lost` parts are
  permanent injuries unless a healer or `restoreLost` treatment restores them.
- `CharacterBody.normalise(body, species)` rebuilds missing parts, keeps saved values and
  migrates an old ten-part body into the species template. Old saves without a body gain
  one on load.

## Behavior archetypes v0.1

- Files: `characters/behaviorData.js`, `characters/behavior.js`.
- Behavioral archetypes are separate from the stat archetype (peasant/bandit/knight) and
  from the personality record (gallant_knight, kind_healer, ...). The shipped keys are
  friendly, aggressive, cautious, greedy, noble, cowardly, charismatic, manipulative, stoic,
  curious, fanatical and compassionate.
- `CharacterBehavior.weightsFor({ role, archetype, traits, behavior })` combines occupation
  weights, stat-archetype weights, trait weights and behavior-axis thresholds into a 0..1
  map. The result lives on `character.behaviorWeights` and can vary within the same class.
- `value`, `top`, `labelFor` and `occupationFor` expose the map to dialogue, schedule
  deviation and world resolution. No system treats one key as the NPC's only identity.

## Main character module v0.8

- Files: `characters/mainCharacterData.js`, `characters/mainCharacter.js`, plus the shared
  `characters/bodyData.js` and `characters/body.js`.
- Slice:

```js
mainCharacter: {
  character: null   // or one main-character object
}
```

- Character shape:

```json
{
  "id": "main",
  "name": "Aria Vale",
  "gender": "female",
  "age": 27,
  "image": "data:image/webp;base64,...",
  "imageSource": "upload",
  "race": "human",
  "level": 1,
  "statPointsSpent": 0,
  "equippedArmor": 5,
  "stats": {
    "hp": 7, "str": 9, "dex": 6, "int": 5, "cun": 5, "cha": 4, "wil": 7,
    "hpCurrent": 170, "hpMax": 170, "armor": 5
  },
  "skills": { "swords": 20, "shield": 12, "spears": 0, "bow": 5, "farming": 4, "stewardship": 3 },
  "hiddenStats": { "reputation": 0, "hiddenReputation": 0 },
  "body": { "parts": { "head": { "key": "head", "status": "intact" } } },
  "creator": {
    "background": "soldier", "backgroundName": "Soldier",
    "origin": "village", "originName": "Village",
    "focus": "blade", "focusName": "Blade",
    "equipment": ["chain_shirt", "iron_shortsword"]
  },
  "createdAtTick": 0,
  "createdAt": "1000-01-01 06:00",
  "updatedAtTick": 4,
  "updatedAt": "1000-01-01 06:40"
}
```

- `image` is a JSON-safe data URL. Uploaded files are centre-cropped to a square,
  resized to `MainCharacterData.imageSize` (256 px) and compressed as WebP/PNG.
  `imageSource` is `"upload"` or `"default"`; a missing image gets an initials avatar
  generated by `defaultAvatar(name)` as an SVG data URL.
- `stats` uses the shared **Base stats** block. A profile-only main character starts from the
  `start` values; a creator-built character supplies its own starting block (resources start
  at a configured percentage and the chosen background/origin/focus changes are applied).
  Profile edits preserve the current values. Stats are included in the normal save and in
  `main.json`.
- `creator` is optional metadata for the UI/status page. It stores the chosen keys and
  display names plus the granted equipment keys; the equipment module remains the source of
  truth for the actual items.
- `body` uses the shared **Character body** shape. Profile edits preserve saved part
  statuses; a missing or partial body is completed on load/save. It is included in
  `main.json`.
- Legacy saves are migrated by `CharacterStats.normalise`: old stat keys map onto the new
  schema, old current `hp` becomes `hpCurrent`, old `armor` becomes `equippedArmor`, and
  removed `stamina`/`mana` fields are dropped. Top-level `stamina` fields are removed too.
- The module subscribes once to `location:event` and applies effects with
  `{ stat, delta }` through `applyEventEffects()`. Any defined spendable or resource stat
  works; unknown and derived stats are ignored. It emits `mainCharacter:statChanged` at
  `depth + 1`; spendable stats clamp to their definition range and Current HP clamps to Max HP.
- It subscribes once to `action:resolved` and applies the combined costs and outcome
  effects through `applyActionEffects()` with the same clamping. The stat event's
  `eventId` is the action id.
- It subscribes once to `travel:event` and applies the interruption effects through
  `applyTravelEffects()` with the same clamping. The stat event's `eventId` is the
  travel event id.
- It subscribes once to `equipment:equipped` / `equipment:unequipped`. The announced
  `totalArmor` is clamped to 0-100, written to `stats.armor`, and announced as
  `mainCharacter:armorChanged` at `depth + 1`. The module never reads the equipment
  slice.
- It also subscribes once to `combat:damage`; when the target is `main`, it lowers HP and
  clamps to 0..`hpMax`. The combat module already announces that hit, so this does not
  emit a second `mainCharacter:statChanged` line.
- `gold` lives on the character (default `MainCharacterData.startingGold`, 25). Public
  methods: `gold()`, `addGold(amount, reason)`, `spendGold(amount, reason)` (returns false
  and emits `mainCharacter:goldInsufficient` when short), `restoreHp(reason)`,
  `trainSkill(key, points, reason)` and `adjustReputation(amount, reason)`. The matching
  events are `mainCharacter:goldChanged`, `goldInsufficient`, `healed`, `skillChanged` and
  `reputationChanged`. Event requests `mainCharacter:addGold`, `:restore`, `:trainSkill`
  and `:adjustReputation` call the same methods for other modules.
- `mana`/`manaMax`/`manaRegen` live on the character (default 20/20/1). Public methods:
  `mana()`, `manaMax()`, `spendMana(amount, reason)`, `restoreMana(amount, reason)`; the
  matching event is `mainCharacter:manaChanged`. `onTick` regenerates mana once per hour.
  No spell system consumes it yet; it is the resource foundation for future skills.
- `state` is `alive`, `injured`, `incapacitated`, `captured` or `dead`, with `defeatCause`
  and `defeatedAt`. `setDefeat(state, { cause, captor })` normalises combat outcomes
  (`kill` -> dead, `knockout` -> incapacitated, `capture` -> captured) and fires
  `mainCharacter:defeated`, plus `mainCharacter:death` or `player:captured`. `revive()`
  refuses to revive the dead; `healWounds` and a completed jail sentence revive the player.
  `recoverIfDowned()` is the fight-overlay close hook: it revives an incapacitated or 0-HP
  character at 25% HP, but leaves dead and captured characters to the game-over/jail flow.
- Localized treatment: `healPart(part, amount, { stopBleeding, blood, restoreLost })`,
  `restoreBlood(amount)` and `clearStatus(key)`. Part healing raises overall HP by the
  amount actually restored. Events: `mainCharacter:partHealed`, `statusCleared`.
- `combat:heal` with a `part` is routed to `healPart`; without one it falls back to `heal`.
- `save(data, depth = 0)` validates name, gender and age, stores the character, and
  emits `mainCharacter:saved`. `data.stats` replaces the starting stat block (the creator
  uses this); `data.creator` stores the build summary. Without either, profile edits keep
  the current stats and build. The image is deliberately **not** included in the event
  data, so the event log and save file stay small. The UI calls `save()` directly and
  then `engine.flush()`.
- It also listens for `mainCharacter:create`, which the creator module fires with the full
  validated plan; this is the event-driven path to a creator-built character.
- `prepareImage(file)` is browser-only: validates type/size, crops, resizes, compresses.
- `toJSON()` returns the current character as pretty JSON.
- `connectFolder()` picks the folder containing `index.html` and uses
  `characters/mainChar/`. It writes `main.json` plus a viewable `profile.<ext>` image.
- `writeToFolder()` rewrites the mirror from state. `folderConnected` reports whether a
  folder handle is held.
- No tick generator. `init()` creates the slice and subscribes once to `location:event`,
  `action:resolved`, `travel:event`, `equipment:equipped` / `equipment:unequipped`,
  `combat:damage` and `mainCharacter:create`; reset clears the character but keeps those
  single subscriptions.
- UI on the test page: name, gender, age, background, origin, focus, image picker with
  preview, a live build preview, a stat grid (seven spendable stats, Max HP and Armor), a
  skill line, a Body grid, **Create character** / **Save profile**, and **Connect mainChar
  folder**. NPC cards show a compact stat line and body line.

## Character creator module v0.2

- Files: `characters/creatorData.js`, `characters/creator.js`.
- Slice: `{ lastCreated: null }` or a JSON-safe summary of the last build.
- Content:

```js
{
  settings: { maxStartingItems: 6 },
  backgrounds: [{ key, name, description, stats: [{ stat, delta }], skills: { swords: 12 }, equipment: [key] }],
  origins:    [ ... same shape ... ],
  focuses:    [ ... same shape ... ]
}
```

- The creator adds the chosen background, origin and focus `stats` deltas to the race's
  starting spendable stats (Humans start at 5) and their `skills` training to the hidden
  skill values. All values are clamped to their definitions. `armor` is derived and is
  never changed here.
- Starting equipment is the concatenation of the three option `equipment` lists, de-duped
  and capped by `maxStartingItems`. `create()` fires `mainCharacter:create` first, then one
  `equipment:add { key, source: "creator" }` per item, then `creator:created`. Equipment's
  normal auto-equip and armor bridge therefore run against the new character.
- `preview(draft)` returns the chosen options, computed stats, skills and equipment keys without
  touching state. It does not validate the profile, so the UI can update while the player
  types. `validate(draft)` checks the profile (name/gender/age rules from
  `mainCharacterData.js`) and the option keys, returning the event payload. `create()`
  calls `validate()`.
- The UI's first **Create character** save uses this path; later saves call
  `mainCharacter.save()` and keep the existing stats/equipment. `creator:create` is the
  event request used by the UI, and `creator:created` reports the build.
- No RNG and no tick generator. Reset clears `lastCreated`; load normalises old saves
  without the slice. The editor edits `characters/creatorData.js`.

## Combat module v1.0

- Files: `combat/data.js`, `combat/combat.js`; notes in `combat/README.md`.
- Slice:

```js
combat: {
  active: false,
  round: 0,
  turn: null,             // "player" while waiting for input
  player: null,           // { id, name, hp, hpMax, str, dex, armor, species, nature, tameable, tameDifficulty, weapon }
  enemy: null,
  defending: false,       // Block stance
  dodging: false,         // Dodge stance
  distance: 3,            // shared range track, 1..maxDistance
  maxDistance: 6,
  modifiers: {},          // random-event bonuses for the current exchange
  lastEvent: null,
  cooldowns: {},          // skill/weapon-art id -> rounds
  subdued: false,         // true when a beast is calmed instead of killed
  winnerId: null, winnerName: "",
  loserId: null, loserName: "",
  startedAtTick: null, startedAt: "",
  endedAtTick: null, endedAt: "",
  log: []                 // capped at CombatData.logLimit
}
```

- The UI starts a duel with `combat:start` and passes `{ player, enemy }` snapshots.
  `str` and `dex` default to 5 when omitted. `weapon` is `null` or
  `{ key, name, damage, strength, armorPiercing, rarity, range, weaponType? }`.
- Higher DEX moves first; equal DEX gives the player round 1. The player chooses one of eight
  moves via `combat:action`: `attack`, `weapon`, `advance`, `retreat`, `skills`, `dodge`,
  `block`, `items` (legacy `defend` maps to `block`).
- **Attack** uses STR plus a usable weapon: `max(minDamage, round(str * multiplier) +
  weapon.damage)`. It requires the target to be inside the weapon's reach.
- **Range:** dagger 1, sword/axe/mace 2, spear/polearm 3, bow 5, unarmed 1. Starting distance
  is the shortest reach among the combatants, capped at 3. `advance` and `retreat` move one
  step and consume the action. `retreat` is refused at `maxDistance`; `advance` at 1. An
  out-of-reach attack is refused with `combat:unavailable` and does not spend the turn.
- **Weapon arts** are data-driven per weapon type (`slash`, `thrust`, `chop`, `brace`,
  `shot`, `stab`, ...), with multipliers, armor piercing and optional cooldowns.
- **Random events:** `CombatData.events` can add hazards such as dust, loose stones, weapon
  binds, rain and openings. They fire at the start of the player turn via
  `settings.randomEventChancePercent` and emit `combat:event`.
- **Dodge** sets `dodging`; the next enemy attack rolls
  `clamp(dodge.baseChance + (dex - baseline) * dodge.dexPerPoint, 0, dodge.cap) / 100`.
  Success avoids the whole attack and emits `combat:dodged` with `dodgeMove: true`.
- **Block** sets `defending`; armor reduction doubles (`block.armorMultiplier`, 2). It emits
  `combat:defended`.
- DEX above `dex.baseline` (5) also adds passive crit and dodge chance to every hit. A
  starting human has none. Rolls use `engine.rng`, so a seed replays the same results.
- A weapon is usable only when the attacker's `str` meets `weapon.strength`; otherwise it is
  too heavy and contributes nothing.
- Armor reduces every hit: `effectiveArmor = round(armor * (100 - armorPiercing) / 100)`,
  then `reduction = round(effectiveArmor * armorMultiplier)`, then
  `damage = max(0, baseDamage - reduction)`.
- After a surviving enemy is hit, it immediately attacks back. A lethal player hit ends the
  fight before the counterattack.
- Damage is `combat:damage`; a dodge is `combat:dodged`; empty moves are
  `combat:unavailable`. The module also emits `combat:started`, `combat:defended` and
  `combat:ended` at `depth + 1`.
- The browser-facing duel is an inline overlay in `index.html`. Choosing **Fight** fires
  `combat:start` with the snapshots, shows the overlay, and renders the five moves (keys
  1-5), HP bars, log and result. No new tab or popup is opened. Real HP updates during the
  fight through the normal `combat:damage` path; **Continue** closes the overlay after
  `combat:ended`.
- A snapshot may include `behavior`, `traits`, `role`, `body` and `initiative`. The UI
  resolves an ambush before `combat:start`; `initiative: "enemy"` gives the enemy round 1,
  while `"player"` gives the player round 1. The log records the chosen initiative.
- `combat:ended` carries `outcome` (`kill`, `knockout`, `capture`, `incapacitated` or
  `subdued`) and the loser's body summary. `chooseDefeatOutcome(winner, context)` reads
  `archetype` first, then traits and behavior: knights/guards capture, bandits/beasts kill,
  kind or generous NPCs knock out, cruel NPCs kill, and `merciless` overrides.
- When the player loses, `mainCharacter.setDefeat` maps `kill`/`knockout`/`capture` to the
  player state. Capture reaches the crime module, which opens jail. Death reaches the UI,
  which shows Game Over; incapacitation does not.

## Events module v1.0

- Files: `events/data.js`, `events/events.js`; notes in `EVENT_PLAN.md`.
- Depends on mainCharacter, items, characters and map. Owns the `events` slice.
- Data: `settings.locationChancePercent`, `actionChancePercent`, `maxHistory`; events with
  `id`, `title`, `sources`, optional `biomes`, `sites`, `minHostility`, `minLevel`, `flags`,
  `notFlags`, `once`, `cooldownTicks`, `weight`, `text` and `choices`.
- `trigger({ source, context, eventId?, force? })` checks conditions, picks weighted from the
  eligible list and opens a choice event. `choose(choiceId)` validates requirements, rolls an
  optional d20 stat/skill check, applies the outcome and leaves a result for `close()`.
- Outcomes apply stat effects, item counts, gold, reputation, XP and flags through existing
  module APIs. Results are exposed in `status().lastResult`.
- The module listens for `location:visited`, `action:resolved` (non-travel) and
  `combat:ended` (player win), rolling `locationChancePercent`, `actionChancePercent` and
  `aftermathChancePercent`. The existing biome event roll still fires separately.
- State is JSON-safe: active event, choices, flags, cooldowns, history, last result.
- Events: `event:started`, `event:resolved`, `event:closed`, `event:blocked`.

## War module v1.0 (standalone)

- Files: `war/data.js`, `war/war.js`; demo `war.html`; notes in `war/README.md`.
- Depends on no module. Register it only in the war demo/test; the main `buildEngine()` does
  not include it.
- Slice: `{ active, phase, battleKey, name, terrain, width, height, tickSeconds, tick,
  nextSquadId, sides, squads, log, result, startedAtTick, endedAtTick }`.
- A squad is the unit of simulation: `soldiers`, `morale`, `fatigue`, `cohesion`, `ammo`,
  `x/y`, `facing`, `formation`, `order`, `status`. Individual soldiers are presentation only.
- `start({ battle })` loads a `war/data.js` preset; `start({ player, enemy })` accepts custom
  sides. `begin()` enters fighting. `order(id, type, options)` accepts advance/hold/charge/
  volley/fallback. `formation(id, key)` switches line/column/square/loose.
- `ability(id, key, { targetId? })` casts a unit ability: `battle_magic` damages an area,
  `war_cry`/`shield_wall`/`rally` buff nearby allies. Cooldowns and buff durations tick with
  the battle; buffs modify attack, defense or speed. Enemy squads use abilities automatically.
- `advance(n)` runs n battle ticks: movement, ranged volleys, melee, morale/rout, ability
  cooldowns/buffs, end check. `autoResolve()` uses the same tick rules until a result.
- End conditions: no formed squads, army morale at/below `armyRoutMorale`, or `maxTicks`.
- Determinism: every roll uses `engine.rng`; the slice is JSON-safe and the tests prove a
  save/load continues to the same result.
- Events: `war:started`, `war:began`, `war:order`, `war:formation`, `war:ability`,
  `war:volley`, `war:clash`, `war:routed`, `war:tick`, `war:ended`, `war:cleared`.

## Locations module v0.5

- Files: `locations/data.js`, `locations/locations.js`; biome event content lives in
  `locations/events/<biomeKey>/events.json`.
- Slice:

```js
locations: {
  seed: 0,          // map seed derived from the world seed (uint32)
  createdAt: "",    // game time when the map seed was created
  nextId: 1,
  locations: {      // id -> location
    "loc_0001": { ... }
  },
  currentId: null   // last visited location, or null
}
```

- Location JSON shape:

```json
{
  "id": "loc_0001",
  "key": "",
  "name": "The Shadow Oasis",
  "biome": "Desert",
  "biomeKey": "desert",
  "kind": "",
  "weather": "Sandstorm",
  "hostility": 75,
  "level": 2,
  "seed": 1419639272,
  "createdAtTick": 0,
  "createdAt": "1000-01-01 06:00",
  "connections": [
    { "id": "loc_0002", "distance": 3 }
  ]
}
```

- `hostility` is an integer 1-100 (`defaultHostility` 50 is neutral; above it is more
  dangerous and below is safer). Biomes define a range; labels come from
  `LocationData.hostilityBands` (`Peaceful`, `Watchful`, `Unsettled`, `Dangerous`, `Deadly`).
- `level` is an integer of at least 1 rolled from the biome's `levelRange`
  (`defaultLevel` 1 is the fallback). It is a framework for later progression; encounters
  use it to scale enemy levels.
- `connections` is the travel graph. Each route is `{ id, distance }`, stored on both
  endpoints and sharing one distance. `distance` is an abstract whole number; the module
  exposes `travelMinutes(distance)` (`distance × travelGraph.minutesPerDistance`, 15 min
  by default, clamped to 1-1440).
- Each newly charted location links to the current area when there is one, plus enough
  random neighbours to reach `travelGraph.links` (1-2 by default). Different distances are
  rolled per route. The charted map therefore stays connected, but it is an abstract link
  graph: there are no coordinates, and a journey only traverses one route.
- `connectionsFor(id)` returns UI-ready routes (`id`, `name`, `biome`, `biomeKey`,
  `kind`, `weather`, `hostility`, `distance`, `minutes`), sorted by distance then name.
  `routeBetween(fromId, toId)` returns one route or `null`.
- `key` is `""` for random locations or a stable content id for an authored site.
  `kind` is `""` for ordinary locations and a landmark id such as `tavern`, `castle` or
  `shack` for a landmark definition. Landmarks use the synthetic `biomeKey: "landmark"`
  so biome event files do not roll on them.
- On load/import, dangling and self routes are dropped, one-way routes are made mutual,
  duplicates collapse to the shortest distance, and isolated legacy locations are linked
  deterministically with `travelGraph.legacyDistance`. This repair uses no RNG.
- Generation is request-driven only. The module registers **no generator** and does
  nothing on tick. A new world creates a new map seed in `init()`; no locations are
  created until `location:add` arrives. The UI and the map module both use that request.
- `location:add` accepts `{ count, fixed, batch }`. `fixed` entries bypass the random
  rolls and keep their supplied key/name/kind/biome/weather/hostility/level; they still
  get an id and a `location:added` event. `autoLink: false` skips the automatic random
  route links so the static map can install its authored graph. Fixed names are made
  unique if the same definition is added twice.
- `location:link` accepts `{ fromId, toId, distance }` and installs a two-way route
  between two existing locations. Unknown ids and self-links are ignored; the distance is
  clamped to `travelGraph.distanceRange`.
- Randomness comes from `engine.rng`. Names are unique. New locations try to avoid
  repeating an existing biome + weather pair until the data is exhausted. Route targets
  and distances also use `engine.rng`.
- The page's **Visit** button only enables a direct route from the current location (or
  any location when none is current). `visit(id)` itself stays permissive so arrival
  handoffs and tests can call it directly; the UI is what enforces the graph for manual
  movement.
- `ATTRIBUTES` order controls generation: `biome`, `name`, `weather`, `hostility`, `level`.
  Each entry sees the location built so far. Add a field by adding one entry.
- `locations/data.js` owns `defaultHostility`, `defaultLevel`, biomes (including
  `hostility` and `levelRange`), weather lists, place-nouns, name prefixes, suffixes,
  patterns and hostility bands. Add or edit entries without touching logic.
- `labelFor(hostility)` returns the band label.
- `toJSON(id)` returns one location as pretty JSON.
- `loadEvents(force = false)` fetches and normalizes every biome's event JSON, then
  caches it. `eventStatus()` returns `{ biomes, events, enabled, errors }`;
  `eventsFor(biomeKey)` returns the normalized list.
- Event shape:

```json
{
  "id": "tundra_snowfall",
  "name": "Snowfall",
  "enabled": true,
  "chancePercent": 10,
  "hostilityModifier": 1,
  "text": "Snow falls across the tundra, sapping your strength.",
  "effects": [{ "stat": "hpCurrent", "delta": -10 }]
}
```

- `chancePercent` is 0-100 (10 = 10%); `chance` is accepted as an alternative 0-1
  value. Each enabled event rolls independently on a visit, so more than one can trigger.
  `enabled: false` keeps a copy/paste template in the file without rolling it.
- `hostilityModifier` is -1..1 (module clamp ±4). It scales the base chance:
  `factor = clamp(1 + modifier * ((hostility - 50) / 50), 0, 5)`,
  `chance = baseChance * factor`. Positive makes a bad event likelier as hostility rises;
  negative makes a helpful event fade in dangerous places; `0` ignores hostility. The
  effective chance is logged as `chancePercent`, with `baseChancePercent`, `hostility` and
  `hostilityModifier` alongside it.
- `visit(id, depth = 0)` is async: it sets `currentId`, fires `location:visited`, then
  `checkEvents` rolls each enabled event with `engine.rng.next()` and fires
  `location:event` at `depth + 1`. It returns `{ location, events }`. The UI calls
  `visit()` directly and then `engine.flush()`, matching the main-character save flow.
  The encounters module listens to the same `location:visited` event.
- `location:event` effects are applied by the main character module for the spendable
  stats (`hp`, `str`, `dex`, `int`, `cun`, `cha`, `wil`) and the `hpCurrent` resource.
  `hpMax` and `armor` are derived and ignored; unknown stats stay in the event data for
  future modules.
- Event JSON is fetched by the browser, so serve the project over HTTP. The UI shows
  event-load status and a **Reload biome events** button.
- Disk writes are serialized; `whenDiskIdle()` returns a promise for tests/UI.
- `connectFolder()` picks the folder containing `index.html`, then uses
  `Locations/<map seed>/`:
  - `seed.json` — `{ seed, createdAt, tick, tickMinutes }`
  - `loc_0001.json` — one location per file
  - Writes all state locations, then imports unknown `loc_*.json` files from that seed
    folder. Existing ids in state win. Hand-edited JSON can be loaded this way.
- Browser folder access needs Chrome or Edge (File System Access API). Serving the
  folder over localhost is the fallback; `file://` may block the picker.
- UI on the test page: **Load static map**, **Add location**, **Add 5 locations**, **Connect
  Locations folder** and **Reload biome events**. The map status shows the authored site
  count and landmark ids; a visited landmark renders its generated tile grid and legend.
  Each location also has a **Visit** button (direct routes only), a current-location marker,
  route counts, visit status, and a **JSON** download button.

## Encounters module v0.1

- Files: `encounters/data.js`, `encounters/encounters.js`.
- Slice:

```js
encounters: {
  enemies: {
    "npc_0007": {
      id: "npc_0007", name: "Mara Voss", locationId: "loc_0003",
      hostility: 72, level: 3, relation: -81, relationType: "bandit", spawnedAtTick: 4
    }
  },
  lastVisit: null,   // { locationId, locationName, hostility, level, band, chancePercent, roll, triggered, count }
  lastLoot: null     // { enemyId, enemyName, locationId, hostility, level, dropChancePercent, roll, awarded, kind, rarity }
}
```

- The module is event-driven and never reads another slice. It depends on `characters`
  (spawns and clearing) and `equipment` (loot), so register those first.
- On `location:visited` it fires `character:clearTemp { source: "encounter" }`, rolls the
  spawn band that covers the location's hostility, then fires one `character:spawn` per
  enemy with `{ source, locationId, hostility, level, relation }`.
- Spawn bands (`encounters/data.js` `spawn.bands`) are checked from the top down; the
  first band with `maxHostility` at or above the location hostility wins. Higher hostility
  raises `chancePercent` and the enemy count (`minCount`..`maxCount`, capped by
  `maxPerVisit`).
- Enemy relation is `base + perHostility * hostility`, clamped to -100..100, with
  `relations.type` (default `bandit`). The default curve is -31 - 0.69 × hostility, so
  every encounter enemy is hostile and dangerous places are worse.
- Enemy level is `location.level + floor(max(0, hostility - 50) / levels.hostilityPerLevel)`,
  clamped to 1..100.
- `character:spawned` events carrying the source tag are mapped into `enemies{}`.
  `character:tempCleared` removes mapped ids.
- On `combat:ended` with `winnerId: "main"` and a mapped `loserId`, the enemy leaves the
  map. Drop chance is `dropChancePercent + chancePerHostility * (hostility - 50)`, capped
  by `maxDropChancePercent`. On a hit it picks a `kind` by `loot.kindWeights` and a
  `rarity` from the `loot.rarityBands` entry for that hostility, then fires
  `equipment:add { kind, rarity, source: "loot", enemyId }`. Losing awards nothing.
- `enemiesFor(locationId?)`, `lastVisit()` and `lastLoot()` are UI/status accessors.
- UI on the test page: the Visit status line reports the encounter chance and spawn count;
  the status page shows the last visit, active encounter enemies and the last loot.

## Map module v0.3

- Files: `map/data.js`, `map/map.js`; notes in `map/README.md`.
- Slice:

```js
map: {
  version: 2,
  loaded: false,           // true once the authored map has been charted
  seed: 0,                 // world/map seed copied at load time
  total: 0,                // authored site count
  lastGeneratedTick: null,
  lastGeneratedAt: "",
  sites: {},               // content key -> location id, e.g. { broken_wheel: "loc_0001" }
  landmarks: {},           // landmark kind -> location id, e.g. { tavern: "loc_0001" }
  terrain: {}              // location id -> generated interior
}
```

- The world is **static**: `map/data.js` owns `world.start` (the starting site key),
  `world.locations` (key, kind, name, biome, biomeKey, weather, hostility, level, optional
  interior), `world.routes` (id, from, to, distance) and `terrain` (tile symbols, legend,
  interior presets). Every game loads the same sites and routes; there is no random
  world-location count.
- `map:load` is idempotent. On the first call it stores metadata and fires **one**
  `location:add { count: 0, fixed, batch }`. Sites carry `autoLink: false`, so the
  locations module does not add random routes. `location:added` events carrying the batch
  are counted; after the last one the map fires one `location:link { fromId, toId,
  distance }` per authored route, then `map:generated`. A second call reports
  `alreadyLoaded: true` and creates nothing.
- Landmarks declare an `interior` preset. On `location:visited` the map generates a
  room-and-corridor grid once with `engine.rng`, stores it under `terrain[locationId]` and
  emits `map:terrainGenerated`. Later visits reuse the stored grid; saves keep it. The
  algorithm is self-contained so future travel terrain can call the same generator.
- Accessors: `terrainFor(id)`, `ensureTerrain(id)`, `siteForLocation(id)`, `siteFor(key)`,
  `startKey()`, `startSite()`, `asciiMap()`, `worldAsciiMap()` and `status()`. `startSite()`
  returns the authored starting site merged with its location id after the map loads; it
  falls back to the first site if the configured key is missing.
- `asciiMap()` returns the authored Greywatch ASCII data (`map/ascii.js`) with rows padded
  to one width, every point resolved to its `sites[site]` location id, and a `present` flag
  for its `[X]` token. The data holds no `@`; the current-position marker is added by the
  UI. The game renders each `[X]` as a three-column button; a direct road opens travel,
  while a non-adjacent point is dimmed and explains the lack of a road.
- `worldAsciiMap()` builds the full 2D world drawing from `MapAsciiData.world.sites`
  (glyph, site, x, y) and `MapData.world.routes`. It paints a small biome texture, draws
  every route as ASCII roads and places all 22 site tokens. The travel popup always uses this drawing; the scene shows a local `siteAsciiMap()` when one exists.
- `map` declares `depends: ["locations"]`. It has no tick generator. Reset clears the
  slice and any in-flight batch; load normalizes saves without the new fields.

## Tutorial module v0.1

- Files: `tutorial/data.js`, `tutorial/tutorial.js`.
- Slice:

```js
tutorial: {
  started: false,
  steps: { created: false, arrived: false, action: false, travel: false },
  updatedAtTick: null,
  completedAtTick: null
}
```

- The four fixed step keys are data-declared in `tutorial/data.js`; the UI fills `{start}`
  and `{tavern}` from the authored map names.
- The module subscribes once to `creator:created` / `mainCharacter:saved` (character step),
  `location:visited` (arrival, and tavern arrival also completes travel),
  `action:resolved` (first action) and `travel:completed` (tavern destination). A completed
  step is idempotent. Each real change emits `tutorial:progress` at `depth + 1`; when all
  four are complete it records `completedAtTick`.
- Accessors: `progress()` (`{ steps, done, total, complete, updatedAtTick,
  completedAtTick }`), `steps()` (filled labels/hints) and `status()`.
- No RNG and no tick generator. Reset clears progress; save/load keeps it. The game page
  uses it to draw the tutorial checklist and hide the landing screen once a character exists.

## Game module v0.1

- Files: `game/data.js`, `game/game.js`; the playable page is `index.html`, while the
  previous all-panels sandbox is `debug.html`.
- Slice:

```js
game: {
  started: false,
  startedAtTick: null,
  completedAtTick: null,
  visited: {},          // site key -> { atTick, order }
  completed: {},        // objective key -> true
  objectiveOrder: {},   // objective key -> sequence when completed
  sequence: 0,
  actions: 0,
  lastActionOrder: 0,
  victories: 0,
  lastVictoryOrder: 0,
  defeats: 0,
  updatedAtTick: null
}
```

- `game/data.js` owns the journal objectives (`visit`, `action`, `victory`), optional
  `site`/`siteKind` targets, optional `after` prerequisites, labels/hints with
  `{start}`, `{tavern}` and `{site}` tokens, plus the site blurbs used by the game page.
- The module subscribes to `creator:created` / `mainCharacter:saved` (started),
  `location:visited` (records the site and its visit order), `action:resolved` (action
  count/order) and `combat:ended` (victory/defeat count, victory order). It evaluates
  objectives in order; `after` requires the qualifying visit/action/victory to happen after
  the prerequisite.
- Each completed objective emits `game:progress` at `depth + 1`, and the completion event
  fires when every objective is done. Accessors: `objectives()`, `currentObjective()`,
  `progress()` and `status()`.
- No RNG and no tick generator. Reset clears progress; save/load keeps it.
- The game page also renders encounter enemies from the encounters module, starts combat
  snapshots, and drives travel; `debug.html` exposes every panel and request for testing.

## Named NPC module v0.1

- Files: `named/data.js` (content), `named/named.js` (world records); notes in
  `named/README.md`.
- The module extends `TownData.npcs`; it does not create a second source for names,
  portraits, schedules, factions or quests.
- Slice:

```js
named: {
  records: { [id]: { importance, tier, authority, courage, authorityFaction,
    obligations, goals, ambitions, bountyBase, worldActivities,
    alive, state, activity, relation, hostile, suspicion, threatened,
    favors, promisesBroken, flags, relationships,
    recruitment: { payment, requirements, joined, lastAttemptTick, refusals },
    quests: { offered, accepted, completed, failed, cooldowns },
    memories, knowledge, worldLog, death } },
  worldEvents: [],
  playerBounty: null,
  last, lastWorldEvent, updatedAtTick
}
```

- **Classification:** every authored `TownData.npcs` entry is a named record. Named records
  are excluded from `npc` cards, `ledger` entries and `residence` houses; `npc.canSave(id)`
  returns `{ reason: "named" }`.
- **Live identity:** `ensureLive(id)` creates/returns a live `characters.named` instance with
  `source: "named"`, `namedOrigin: "world"`, `journalExempt: true`, the authored profile,
  faction membership, schedule and site. Spawn/save events are silent for journal-exempt
  characters, while `world` still schedules them.
- **Presence:** authored schedule entries may carry `site`. `world.updateSchedule()` moves the
  live character's `locationId`; `town.venueView()` lists only residents currently at that
  site and includes visitors following their routine. `disruptSchedule()` may temporarily
  replace the routine after a threat, incident or injury; `town.npcActivity()` reports the
  disruption and the override expires on its tick.
- **Recruitment:** `recruitmentStatus(id)` evaluates per-NPC requirements (relation, favor,
  faction, reputation, quest, flag, `notHostile`) and obligations. `requestJoin(id)` delegates
  to the existing party consideration/decision flow only after those gates pass. Permanent
  obligations may make a resident non-recruitable.
- **Consequences:** `threatResponse()` weighs authority, courage, witnesses and outcome.
  `handleHarm()` records a known crime, hostile faction/location standing, enforcer response,
  persistent player bounty, death/vacancy and memories. No respawn is performed.
- **Knowledge:** `crime:witnessed` informs listed witnesses; `crime:known` informs matching
  authority factions; `shareKnowledge()` carries reports with source/credibility and
  `propagateRumour()` spreads a lower-credibility version only among named NPCs at the
  source's current site. Unrelated distant NPCs remain ignorant.
- **Quests:** `offerQuest()` validates role/site, conditions, cooldown, active cap and duplicate
  history, then calls `town.registerQuest()`. Generated quests may expire and feed favors or
  broken promises when completed/failed.
- **Off-screen simulation:** `onTick()` syncs schedules and every `worldEventEveryTicks`
  generates one deterministic activity for an eligible named NPC away from the player. No LLM
  is called in the routine loop.
- **Priority and proposals:** `priorityFor()`/`simulationPriorities()` order current-site,
  hostile/disrupted, active-quest and important residents first; off-screen selection caps the
  candidate batch. `propose(id, proposal)` accepts bounded `intention`/`memory` notes and only
  verified `knowledge` with a real `eventId`. Invalid or unverified proposals are rejected and
  never mutate authoritative state.

## Town module v1.3

- Files: `town/data.js` (content), `town/town.js` (rules); notes in `town/README.md`.
- The static map adds three town sites: the existing `broken_wheel` tavern plus
  `hunters_guild` and `greywatch_backstreets`, each one league from `greywatch_village`.
- Slice:

```js
town: {
  roomRented: false,
  rentedAtTick: null, rentedAt: "",
  quests: { [id]: { status: "active"|"ready"|"done", progress: {}, acceptedAt, completedAt } },
  spawns: { [npcId]: { source, site, level, archetype } },
  talked: { [npcId]: true },
  npcRelations: { [npcId]: 10 },
  factions: { [factionKey]: 0 },
  companions: { [npcId]: { id, name, role, level, morale, joinedAt } },
  lastDialogue: null,
  lastSleepAtTick, lastSleepAt,
  updatedAtTick
}
```

- Venues map a site key to services, NPCs and quests. `venueView(siteKey)` returns the
  public panel data; `service(siteKey, id)`, `talk(npcId)`, `topic(npcId, key)`,
  `acceptQuest(id)` and `turnInQuest(id)` perform actions.
- **Gold** is `character.gold` on the main character. `mainCharacter.gold()`,
  `addGold(amount, reason)`, `spendGold(amount, reason)`, `restoreHp(reason)`,
  `trainSkill(key, points, reason)` and `adjustReputation(amount, reason)` are the public
  API. Each emits `mainCharacter:goldChanged` / `goldInsufficient` / `healed` /
  `skillChanged` / `reputationChanged`. New characters start with
  `CharacterCreatorData.settings.startingGold` (25).
- `rent_room` spends `settings.roomPriceGold` (10) through `spendGold`. `sleep` requires a
  rented room, calls `restoreHp`, fires `town:sleepBegan`, then advances
  `ceil(settings.sleepMinutes / tickMinutes)` ticks (eight hours by default) and clears the
  room. Survival pauses decay/damage while `sleepBegan` is active and restores fatigue on
  `town:slept`.
- `look_for_trouble` clears the previous `settings.trouble.source` spawns, then fires
  1-3 `character:spawn` requests with `source: "backstreets"`, level 1-2 and the bandit
  archetype. These are Temporary Spawn and appear under Threats in the game UI.
- `camp_rest`, `camp_cook` and `camp_tend` are the Wanderer's Camp services: they advance
  time and use `survival.restAt`/`eat` or `mainCharacter.heal`.
- Quest progress: `character:spawned` records spawn source/site; `combat:ended` with the
  main character as winner advances matching `kill` objectives; `location:visited`
  advances `visit`; `talk()` advances `talk`. Talk objectives may require a `topic`. All
  objectives met → status `ready` and `quest:ready`. Turn-in at the quest site grants gold,
  reputation, skill points, faction standing and giver relation, then `quest:completed`.
- Living world: `npcActivity(npcId)` reads `engine.now.hour` and the NPC's optional
  `schedule[]`; `npcRelation`/`adjustNpcRelation` store per-NPC trust and listen to
  `dialogue:relation`; `factions()`/`factionValue()`/`adjustFaction()` expose standing;
  `companions()`/`recruitCompanion()`/`dismissCompanion()` manage recruitable town NPCs.
  A companion grants up to +2 armor through `companionBonus()`.
- **Named residents:** `town/data.js` may author `background`, `age`, `gender`, `race`,
  `level`, `archetype`, `occupation`, `personality`, `traits`, `behavior` and schedule
  `site` keys. `npcProfile()` passes them to dialogue. The `named` module owns the world
  record and live `journalExempt` character; `keepNpc(id)` deliberately rejects named ids
  so they never enter the journal/ledger. `venueView()` uses the current schedule site for
  presence, including visitors from other venues. `dialogue:topic` advances matching town
  `talk` objectives (the `custom:` prefix is stripped).
- **Dynamic quests:** `registerQuest(def)` adds a validated quest to the town slice and
  `customQuests`; quest views merge authored and dynamic definitions. Generated quests may carry
  `expiresTicks`; `acceptQuest` stores `expiresAtTick`, `checkExpiredQuests()` marks them
  `failed` and emits `quest:failed`, and a dead named giver removes the offer/turn-in.
- `enemiesFor(siteKey)` returns only `settings.trouble.source` spawns, so ordinary townsfolk
  never appear under Threats.
- Dialogue is data-driven: `talk` sets `lastDialogue` and emits `town:dialogue`; `topic`
  replaces the text and emits `town:topic`; topics may reference a quest id.
- No tick generator and no `Math.random`. Save/load keeps rooms, quest state, dialogue
  and spawn mapping; `normalize()` drops quest ids missing from content.

- **Health and status:** combat snapshots include `body` and `baseDodge`. Damage reduces
  overall HP and the targeted part; part loss applies penalties and can be permanent. Head/neck
  loss is an instant kill. Bleed damages each turn, stun skips a turn, and poison weakens
  attack/dodge/healing. `combat:damage` carries `part`, `partAmount`, `bloodLoss`, `status`
  and `statusData` so the character modules update the real body.
- **Retreat budget:** `range.maxRetreats` (3) caps Retreat even when the enemy keeps closing.
  The arena cap also applies. One missing leg blocks consecutive movement; two block movement
  and dodging.
- **Outcomes:** `damageType` is `lethal`, `blunt` or `training`. `combat:ended` carries
  `outcome` (kill, knockout, capture, incapacitated, subdued), `captureChance` and `killChance`.
  Non-kill outcomes do not award bestiary loot, kill XP or journal victories.

## Body and health helper v1.0

- Files: `characters/bodyData.js`, `characters/body.js`.
- Every character owns `body: { anatomy, parts, blood, statuses }`. Anatomy is chosen from
  the species: `human` (human/goblin/orc/werewolf), `wolf` (wolf/direwolf), `bear`, `boar`,
  `spider` or `dragon`. Parts carry `hp`, `hpMax`, `lost`, `permanent`, `status`, `hitWeight`,
  `accuracy`, natural `armor` and the lost-part consequence.
- `CharacterBody` exposes `create`, `normalise`, `anatomyFor`, `anatomyParts`, `partOf`,
  `damagePart`, `healPart`, `applyBlood`, `restoreBlood`, `addStatus`, `tickStatuses`,
  `statusModifiers`, `penalties`, `captureKillChance`, `restoreAll` and `summary`.
- Hit probability comes from each part's `hitWeight`/`accuracy`; heads and necks are much
  smaller and harder called shots than torsos. Eyes, wings, tails and four/eight-leg layouts
  are data, so new creatures need no combat-code rewrite.
- Loss penalties: missing arms add a miss chance and gate arm/two-handed attacks; missing legs
  add a dodge penalty, block consecutive movement at half the legs and block movement/dodging
  when all legs are gone; head/neck loss is an instant kill. Blood reaches 0 = collapse.
- Statuses: bleed deals damage each turn; stun skips a turn; poison reduces attack, dodge and
  healing (it is not another direct damage-over-time).
- `captureKillChance(body)` estimates capture and kill odds from missing limbs, blood and
  overall part health for the future slaving module.
- Per-part equipment armor is exposed by `equipment.armorByPart()`; heavy equipped weight
  drives `equipment.encumbrance()`, which reduces dodge and burdens movement.

## Survival module v1.0

- Files: `survival/data.js`, `survival/survival.js`; notes in `survival/README.md`.
- Slice: `{ hunger, thirst, fatigue, rations, water, lastMinutes, lastDamageMinute,
  updatedAtTick }`. Needs are 0-100; supplies are counts capped at 20.
- `onTick()` applies `decayPerHour` for elapsed minutes. At zero hunger/thirst it fires
  `combat:damage` on the main character every `starvation.intervalMinutes` (2 hunger damage,
  3 thirst damage per interval).
- Public: `eat()`, `drink()`, `rest()`, `addSupplies(rations, water, reason)`, `values()`,
  `status()`. Listens to `action:resolved` for `supplies` and the Rest action,
  `town:sleepBegan` (pause decay/damage), `town:slept` (fatigue to 100, small hunger/thirst
  cost, floor 5) and `survival:supply` (trade).
- `combatModifiers()` returns continuous `attackMultiplier`, `dodgeBonus` and `movePenalty`
  from hunger/thirst/fatigue. Low needs penalize; excellent needs give small bonuses. Combat
  snapshots carry the result so `resolveHit` and dodge use the real survival state.
- On load the elapsed clock resets to the current minute so offline time is not punished.

## Dialogue module v1.0

- Files: `dialogue/data.js`, `dialogue/dialogue.js`; notes in `dialogue/README.md`.
- Slice: `{ active, npc, voice, topic, line, options[], history[], socialLeft,
  socialUsed, topicCounts{}, npcUsage{}, lastOutcome, startedAtTick, updatedAtTick }`.
- `start(npcSnapshot)` chooses a voice from `voiceByPersonality`, then behavior rules, then
  `defaultVoice`; picks a weighted greeting and builds options. It emits `dialogue:started`
  and `dialogue:talked`.
- `view()` exposes `socialLeft`, `socialMax`, `socialUsed`, `willingness`,
  `willingnessLabel`, `resetNote` and `blocked[]` reasons for temporarily unavailable topics.
  Options carry `socialCost` so the UI can mark meaningful actions.
- `choose(optionKey)` resolves a generic topic (weighted line + relation suffix), a special
  intimidation/provocation action, a custom town topic, or returns
  `{ action: "trade" | "attack" | "ledger" | "recruit" | "leave" }` for the UI.
- `socialStatus(npcId)` returns the per-NPC daily budget `{ used, max, left, day }`.
  `consumeSocial(npcId, amount, reason)` spends it and emits `dialogue:socialUsed`; the AI
  conversation panel uses this same budget for every successful exchange so switching between
  AI and deterministic dialogue cannot bypass patience. `character:tempCleared` deletes the
  temporary NPC's `npcUsage` entry.
- Social limits: meaningful actions consume patience, repeated topics have diminishing
  returns and are withdrawn after configured limits, and daily usage resets on the next game
  day. Ordinary topics remain cheaper than relationship-changing actions.
- Intimidation rolls against player strength/charisma/reputation and NPC personality, producing
  backs-down, intimidated, fearful, resistant or hostile outcomes. Provocation can start
  combat, applies reputation/faction/location consequences and always carries a relationship
  penalty.
- Relation bands: hostile ≤ -31, unfriendly ≤ 0, neutral ≤ 40, friendly ≤ 60, devoted > 60.
  The matching suffix is appended to generic lines.
- NPC snapshots may include `voice`, `greeting`, `customTopics`, `townId`, `allowAttack`,
  `place`. Town profiles come from `town.npcProfile(id)`; procedural NPCs come from the
  characters slice.
- Events: `dialogue:started`, `dialogue:talked`, `dialogue:topic`, `dialogue:relation`,
  `dialogue:socialUsed`, `dialogue:ended`. The characters module listens to
  `dialogue:relation` by `id`; the town module listens by `townId`.

## Trade module v1.0

- Files: `trade/data.js`, `trade/trade.js`; notes in `trade/README.md`.
- Slice: `{ active, npc, offers[], lastResult, updatedAtTick }`.
- `open(npc)` stocks 2-4 catalogue items whose rarity fits the NPC level plus rations and a
  waterskin. Prices come from `rarityPrices` scaled by level.
- `buy(offerId)` spends gold through `mainCharacter.spendGold`, then `equipment:add` for gear
  or `survival:supply` for supplies. `sell({ itemId, name, rarity })` fires
  `equipment:remove` and pays half value. `close()` clears the session.
- Events: `trade:opened`, `trade:bought`, `trade:sold`, `trade:closed`, `trade:failed`.

## Populace module v1.0

- Files: `populace/data.js`, `populace/populace.js`; notes in `populace/README.md`.
- On `location:visited` it clears previous `source: "populace"` spawns, resolves the site
  key through the map module, rolls the site's chance/count and fires `character:spawn`
  with `{ source, role, archetype, level, relation, locationId }`.
- Site tables ship for `greywatch_village`, `old_stone_road` and `whispering_wood`. Roles
  supply the archetype, relation range/type and a display role. Encounter hostiles remain
  separate under Threats.
- Slice: `{ lastVisit }` for the status page. The characters slice is the source of truth.

## Items module v1.0

- Files: `items/data.js`, `items/items.js`; notes in `items/README.md`.
- Slice: `{ counts: { <key>: n } }`. Keys must exist in the catalogue; unknown keys are
  dropped and counts clamp to `settings.maxStack`.
- `add(key, amount, reason)`, `consume(key, amount)`, `use(key, { part })` (healing only),
  `count`, `list()`, `battleItems()`, `partTargets(item)`, `defaultPart(item)`. `starting`
  in the data seeds opening items (two bandages).
- Healing items define `heal` (overall), `partHeal` (localized), `parts` (allowed keys or
  `["*"]`), `stopsBleeding`, `blood` and `restoreLost`. `use` targets the selected part, or
  the most damaged allowed part when none is given; dead/captured/incapacitated characters
  cannot use them. Localized treatment goes through `mainCharacter.healPart`.
- Listens to `items:add` requests from loot and `combat:itemUsed` from the duel, so spending
  an item in combat updates the real pack. Emits `items:changed`.

## Bestiary module v1.0

- Files: `bestiary/data.js`, `bestiary/bestiary.js`; notes in `bestiary/README.md`.
- Owns `lastVisit` / `lastKill`. On `location:visited` it clears its own `source: "mob"`
  spawns, rolls the site (chance, count, weighted mobs) and fires `character:spawn` with
  race/name/role/archetype/level/relation. On `combat:ended` with a player win it rolls gold,
  a material through `items:add` and occasional gear through `equipment:add`, then records
  `bestiary:kill`.
- Shipped mobs: nine creatures split by `nature`. Beasts: `grey_wolf`, `direwolf`, `wild_boar`,
  `cave_bear`, `giant_spider`, `young_dragon`. Races: `goblin_raider`, `orc_raider`,
  `werewolf`. Spawns carry `species`, `nature`, `tameable`, `tameDifficulty`, optional
  `ageRange` (beasts only) and the archetype. Site tables cover Whispering Wood, Old Stone
  Road, Blackfen Marsh, Ashen Ridge, Mistfall Bay, the Old Watchtower, Reedwater Ford, the
  Salt Mine, Sunder Peak, Dustglass Waste and Pale Reach.
- On a subdued/tamed result (`combat:ended` with `subdued: true`) it does not award loot or
  kill XP.

## Taming module v0.1

- Files: `taming/data.js`, `taming/taming.js`; design in `BEAST_TAMING.md`.
- Only `nature: "beast"` and `tameable: true` creatures can be tamed. Races are rejected.
- `canTame(beastId)` checks nature, tameability, the 30% HP threshold and the per-beast
  cooldown, then computes a 5-95% chance from Animal Handling, Cunning, difficulty, beast
  traits and bait.
- `tame(beastId, options)` consumes bait if available, rolls, and on success creates a
  companion, awards XP, clears the wild spawn and fires `combat:subdue`.
- Companion state: `traits`, `personality`, `bond`, `loyalty`, `morale`, `hunger`, `injured`,
  `role`, `tricks`. `traitEffects` adjusts tame chance, starting bond/loyalty/morale, feed
  bond and the training bond threshold. `feed`, `train`, `setActive`, `stable` and `release`
  manage the roster.
- An active guard beast grants `companionBonus()` armor. The duel shows a Calm button for
  tameable beasts under the threshold; the Companion panel shows Feed/Train/Stable/Release.
- Camp `camp_train` trains `animal_handling` for gold.

## Loot module v0.1

- Files: `loot/data.js`, `loot/loot.js`.
- Human NPC loot is chosen by `role` first, then archetype, species, nature and `default`.
  Profiles define `gold`, stackable `items`, random `equipment`, guaranteed equipment and
  optional named `special` drops.
- `level` raises coin via `levelGoldPerLevel` and rolls a better rarity band from
  `settings.rarityByLevel`. Hostility adds coin only where the profile opts in.
- Loot is generated at defeat and attached to the corpse through `characters.attachRemains`.
  Gold/items/gear transfer only when `characters.lootRemains` runs.
- Bestiary creatures own their own creature loot; encounter enemies keep the hostility-tier
  drop. The module skips both so no single corpse is paid twice.
- `named` NPCs (stored in `characters.named`) receive their role profile plus special drops.
- Public methods: `profileFor`, `generate`, `attach`, `rarityForLevel`, `status`.

## Attraction module v0.1

- Files: `attraction/data.js`, `attraction/attraction.js`.
- Corpse types are `animal`, `humanoid` or `monstrous`. A profile lists compatible
  `corpseTypes`; an empty list or `ignoreCorpses` means the creature ignores bodies.
  `territorial` profiles only respond inside their `territory` site keys.
- On `location:visited` the module reads dead remains at the site, rolls one compatible
  creature per corpse (weighted by its profile chance and corpse freshness), and either sends
  an existing living creature to investigate or spawns one at the edge with
  `source: "attraction"`, `distant: true` and `investigating`.
- Caps (`maxAttractionsPerCorpse`, `maxInvestigatorsPerCorpse`,
  `maxInvestigatorsPerLocation`) and `cooldownTicks` stop one body from summoning an endless
  pack. Investigators may turn hostile on a later visit (`attraction:confront`).
- Profile data may mark `livingPreference` so an undead-like creature hunts the living rather
  than gathering at corpses; no undead mob ships yet.

## Ambush module v0.1

- Files: `ambush/data.js`, `ambush/ambush.js`.
- Profiles are keyed by mob key, species, race, archetype or role and set `chance` and
  `opening` damage. The module separates detection from consequences.
- `awarenessFor` combines Cunning, Dexterity, Willpower, Hunting/Bow, survival condition and
  body penalties. `resolve(enemy, player)` returns `{ outcome: "none" | "ambush" | "counter",
  initiative, damage, chancePercent, roll }`.
- An ambush gives the enemy the first turn and an opening hit capped to leave at least 1 HP.
  A detected ambush lets the player counter first, damaging the enemy before the duel.
- The game UI calls `resolve` when engaging a hostile creature and passes `initiative` into
  `combat:start`.

## Crime module v0.1

- Files: `crime/data.js`, `crime/crime.js`.
- `commit(action, context)` records `label`, `severity`, `fine`, `minutes`, `siteKey`,
  `locationId`, `jurisdiction`, `victimId`, `witnessCount`, `witnessed`, `reported`, `known`
  and `criminal`. Detection, reporting and attribution are separate fields.
- A witnessed crime is only reported and attributed when the site has an authority in
  `crime/data.js`; a wilderness witness has no one to report to.
- Killing a beast (`nature: "beast"`) is not recorded as murder.
- Guards/knights captured through combat call `jailPlayer`, which builds a sentence from the
  active known crimes (`severity` drives minutes and fine), moves the player to the jail site
  and sets the player state to `captured`.
- Jail actions: `payFine` (requires enough gold), `serveTime(minutes)` (advances the game
  clock) and `labor()` (a larger sentence credit). `release` resolves the charges and returns
  the player to `releaseSite`.
- `knownCrimes`, `authoritiesAware`, `sentence`, `jailed`, `jail` and `status` expose the
  record to the UI. Deferred scamming and pickpocketing can call `commit("theft", ...)`.

## Factions module v0.1

- Files: `factions/data.js`, `factions/factions.js`; reuse `TownData.factions` for the
  original Greywatch organisations.
- Owns faction values, public/hidden NPC memberships, discovered secrets, location standing
  and a pending hostile-arrival id. Individual NPC relations stay on characters/town.
- Membership is generated from role, stat archetype and explicit `character:spawn`
  overrides. Hidden memberships are kept separately and are never included in
  `publicView`, dialogue snapshots or ordinary inspection.
- `value`, `adjust`, `view`, `membershipFor`, `assign`, `reveal`, `publicView`,
  `locationValue`, `adjustLocation`, `hostileAt` and `consumePendingAttack` are public.
- A faction or location below its threshold becomes hostile. At the attack threshold the
  module spawns an enforcer and queues an attack for the UI. A hidden faction below its
  attack threshold can turn an otherwise ordinary NPC against the player.
- `combat:ended`, `crime:known`, `dialogue:outcome` and quest turn-ins adjust faction and
  location standing independently. Town's quest faction helpers delegate here when the
  module is registered. Killing a beast (`nature: "beast"`) is ignored; intelligent races
  still affect standing.

## World module v0.1

- Files: `world/data.js`, `world/world.js`.
- **Corpse encounters:** every `corpseCheckEveryTicks`, each dead, uncleaned corpse rolls a
  configurable chance by corpse type and site hostility. A success spawns one compatible
  enemy (`source: "corpse_event"`, tag `corpse_encounter`) and starts a global cooldown.
  Per-corpse cooldowns, a max check count and exclusion of encounter-spawned corpses prevent
  loops and endless spawns.
- **Schedules:** named and explicitly saved NPCs receive an occupation schedule from
  `WorldData.schedules`, unless the character carries an authored `schedule[]` (as kept
  town residents do), in which case that schedule wins. `updateSchedule` stores
  `character.activity` and honours a daily
  schedule deviation. Temporary spawns are never scheduled. `scheduleFor` returns null for
  temporary spawns.
- **Incidents:** `location:visited` can open a data-driven incident (robbery, brawl, debt
  collection) with aggressor/victim/responder participants. Player choices apply faction and
  location deltas, write participant memories, and can return a combat target for the UI.
- The module owns only simulation state; participants are ordinary temporary characters and
  are cleared by the normal spawn rules.

## Ledger module v0.1

- Files: `ledger/data.js`, `ledger/ledger.js`.
- Records selected NPCs by id; the saved identity stays in `characters.named`, the ledger
  stores name, occupation, relation snapshot, location, public factions and classifications.
- `eligible(id)`, `record(id)`, `entryFor(id)`, `isRecorded(id)`, `view` and `status`.
- Recognitions are data-driven. The shipped rules create a Rival after five non-lethal
  fights, a Trading Partner after ten trades and a rescued classification.
- Hidden affiliations are never copied into the normal view; only public factions are shown.

## Party module v0.1

- Files: `party/data.js`, `party/party.js`.
- Owns a small directly accompanying group, not armies or faction members.
- `maxCombatants` is five per side including the player. The party itself may hold four
  companions.
- `recruit(id)` checks relation, role restrictions, party size, state and optional payment;
  acceptance is weighted by relation, reputation and personality. Refusals are returns, not
  exceptions.
- `members`, `combatants`, `has`, `eligibility`, `setFormation` and `dismiss`.
- Formation is `front` or `back` and persists. Dismissing clears the companion flag but keeps
  the named identity.

## Battle module v0.2

- Files: `battle/data.js`, `battle/battle.js`.
- Tactical multi-unit layer, separate from the legacy one-on-one duel.
- Each side holds up to five fighters. Front/back rows and distances:
  front-front 2, back-front 3, front-back 4, back-back 5.
- Speed = DEX + race modifier + hidden equipment speed modifier (default 0) + optional
  snapshot modifier. Higher speed acts earlier.
- Weapon reach gates attacks. Unarmed, dagger, club and natural weapons reach 2, spears 3,
  bows 5. Snapshots may set a weapon; role/archetype/mob data chooses a default, and party
  companions without a match carry a club. Weapon skill adds accuracy and damage.
- `preview({ allies, enemies })` returns cleaned fighters, weapon reach, distances and a
  reach matrix without changing state. The UI shows it before the first blow.
- Player actions: attack (target + body part), block, dodge, move row, wait, use item,
  retreat, surrender. Companion orders: focus fire, strike now, defend the player, protect
  an ally, hold position. Giving an order spends the player's turn.
- AI follows orders first, then personality (cautious braces, aggressive presses,
  compassionate companions intercept threats), otherwise reachable low-HP targets.
- Broken enemies may yield and resolve with `outcome: "subdued"`. Retreat emits
  `combat:withdrew` without a defeat; surrender yields a capture and is gated to a losing
  position.
- Body-part damage, armor, blood, statuses and `combat:damage` reuse `CharacterBody`;
  `combat:heal` and `combat:itemUsed` keep real HP and inventory in sync. Defeats emit
  `combat:ended` so loot, XP, capture and death keep working. `battle:ended` reports the
  result, including retreat and yielded counts.
- `start`, `action`, `turnInfo`, `preview`, `canSurrender`, `distanceBetween`, `weaponRange`,
  `speedOf`.

## Summons module v0.1

- Files: `summons/data.js`, `summons/summons.js`.
- Architectural foundation only. Owns active pet/summon records, owner, creature type, state,
  duration and combat eligibility.
- `create`, `dismiss`, `list`, `combatants`, `template`; expiry is handled on tick.
- Not connected to party or combat. Current gameplay never creates a summon.

## Achievement module v0.1

- Files: `achievement/data.js`, `achievement/achievement.js`; notes in `achievement/README.md`.
- Owns `{ progress, unlocked, last, updatedAtTick }`.
- Definitions use `event` and/or `metric`, `target`, optional `amountField` and exact `match`
  fields. The module listens to `combat:ended` (enriched with `duel` and `innocent`),
  `taming:tamed` (`method`, default `combat`), `casino:won`, and the generic
  `achievement:event` report path.
- Progress is capped at the target; unlock is idempotent and fires once. Emits
  `achievement:progress` and `achievement:unlocked`. Save/load keeps the slice.
- `register`, `list`, `progress(key)`, `isUnlocked(key)`, `report(metric, amount)`, `status`.

## Classes module v0.1

- Files: `classes/data.js`, `classes/classes.js`; notes in `classes/README.md`.
- Owns `{ unlocked, selected, levels, xp, points, updatedAtTick }`.
- Definitions carry `achievement`, `description`, and empty `abilities`, `passives` and
  `branches` arrays for future skill-tree work. No class bonuses are applied yet.
- Listens to `achievement:unlocked` and unlocks the matching class. `unlock`, `select`,
  `isUnlocked`, `has(key)` (active class), `selected`, `list` and `status` are public.
- The first unlocked class is auto-selected; players can switch with `select`.

## Residence module v0.1

- Files: `residence/data.js`, `residence/residence.js`.
- Owns `{ houses, assignments, last, updatedAtTick }`; houses are a view over `npc.cards`
  and `characters.named`, not a second NPC database.
- `npc:cardSaved` assigns the first free house (created cards only); `npc:cardRemoved`
  releases it. The journal cap is 20 and the exact full message is
  `Your journal is full. Forget someone?`.
- `enter(index)` returns the saved card and live named character when present; the UI can
  fall back to a dialogue profile built from the card.
- `list`, `houseFor`, `npcFor`, `capacity`, `count`, `free`, `status` are public.

## Bounty module v0.1

- Files: `bounty/data.js`, `bounty/bounty.js`.
- Bounties live on eligible NPC instances as `{ amount, source, claimed }`. No separate NPC
  database is created.
- A confirmed kill pays 50% once. A restrained prisoner delivered at the crime jail pays
  100% minus the configured jail fee; duplicate claims/deliveries are rejected. Delivered
  prisoners are marked `delivered` and leave the remains list.
- `bountyFor`, `claimKill`, `deliver`, `jailFee`, `status` are public.

## Progression module v1.0

- Files: `progression/data.js`, `progression/progression.js`; notes in `progression/README.md`.
- Owns no slice. XP is `character.xp`; levels and points live on the main character.
- On `combat:ended` (player win) it finds the loser in Temporary Spawn/Named NPC, reads race
  `baseXp` and calls `mainCharacter.addXp` with the rank-adjusted kill value. On
  `quest:completed` it awards the flat `questXp`. `status()` reports xp/next/rank.

## Actions module v0.3

- Files: `actions/data.js`, `actions/actions.js`; notes in `actions/README.md`.
- Slice:

```js
actions: {
  locationId: null,     // last visited location
  locationName: "",
  biomeKey: "",
  actions: [],          // exactly five action objects
  lastAction: null      // the most recent action:resolved data, cleared on visit
}
```

- Action shape:
  `{ id, name, description, timeMinutes, costs[], outcomes[], requiresDestination, travelText }`.
  Costs and outcome effects use `{ stat, delta }`.
- `actions/data.js` owns `LocationActionsData.default` (five actions) and optional
  `biomes.<biomeKey>` overrides. An override with fewer than five entries is ignored.
- The module listens to `location:visited`; it replaces the previous area's actions,
  stores the area id/name/biome, clears `lastAction`, and emits `actions:loaded` at
  `depth + 1`.
- It listens to `action:choose` with `{ actionId, destinationId?, distance?, durationMinutes? }`.
  It emits `action:chosen`, then picks one outcome with `engine.rng` (weighted by `weight`,
  default 1) and emits `action:resolved` at `depth + 1`.
- `action:resolved` carries the combined `costs` + outcome `effects`, `timeMinutes`,
  an optional `equipmentKey`, an optional `travelTo` and `travelDistance`. The module
  applies none of them itself:
  - `mainCharacter` applies the effects and emits `mainCharacter:statChanged`.
  - `equipment` adds the item named by `equipmentKey`.
  - the UI advances the clock by whole ticks for a normal action. For `travelTo`, the UI
    starts the travel module, which drives 5-minute checks; the destination is visited
    only after the journey completes.
- For a travel action the UI supplies the chosen route's `distance` and `durationMinutes`
  from the locations module, so `timeMinutes` follows the route instead of the action's
  fallback `timeMinutes`. Without that data (tests or a non-UI caller), the action value is
  used. `travelDistance` is `null` for normal actions.
- Travel actions set `requiresDestination: true` and have no outcomes. Without a
  destination the module emits `action:blocked` and resolves nothing. Movement stays in
  the locations module; actions never edits the locations slice.
- `lastAction` is JSON-safe and included in saves, so the UI/status tree can show the
  last resolution.
- `init()` subscribes once; reset empties the slice and keeps the subscription. On load,
  `onLoad()` normalizes the loaded slice for the UI.
- UI on the test page: an **Actions** panel with five **Choose** buttons, cost/time text
  in each row, a destination dropdown for Travel (connected routes only, with distance and
  route time), and the last resolution in the status.

## Travel module v0.3

- Files: `travel/data.js`, `travel/travel.js`; notes in `travel/README.md`.
- Journeys carry `stageKey`, `stageText`, `progressPercent` and conditions. Stages fire
  `travel:stage` as progress crosses thresholds.
- The browser UI yields between travel checks with requestAnimationFrame/setTimeout so
  progress and stage descriptions paint during the journey; it stops on paused events and
  restores the previous tick size afterwards. The journey is shown in a modal travel popup
  with the 2D world map, route list, progress, stage text and event choices. Close is
  disabled while moving and the popup stays open on arrival.
- Events may define `choices` (`key`, `label`, `text`, `effects`). A choice event pauses travel
  without auto-applying top-level effects; `resolve(option)` applies the chosen effects and
  resumes. Quiet journeys remain possible.
- Slice:

```js
travel: {
  active: false,
  paused: false,
  originId: null, originName: "",
  destinationId: null, destinationName: "", destinationBiomeKey: "",
  distance: 0,               // route units echoed from the travel graph
  elapsedMinutes: 0,
  durationMinutes: 0,       // rounded up to whole checks
  minutesPerCheck: 5,
  checks: 0,
  eventCount: 0,
  pausedAtMinutes: null,
  lastEvent: null,          // interruption that caused the current pause
  lastCompleted: null       // most recent arrival summary
}
```

- A journey starts from `travel:start` after the UI resolves a Travel action. The UI
  passes a destination snapshot (`destinationId`, `destinationName`,
  `destinationBiomeKey`), the route `distance` and `durationMinutes`; the module never
  reads the locations slice. `distance` is an echo for the panel/status; duration still
  comes from the caller, which derives it from the route.
- Duration is rounded up to a whole number of checks. A 30-minute journey is six
  5-minute checks; a 27-minute journey becomes 30.
- The UI drives time. It temporarily sets the core tick size to
  `TravelData.minutesPerCheck` (5), steps one tick, fires `travel:advance`, and repeats.
  It restores the previous tick size after a pause or completion. The module itself
  does not touch `state.time`. Generators and `onTick` modules, if added later, see one
  5-minute tick per travel check.
- After each check the module rolls once: `chancePercent` (or
  `chanceByBiome[destinationBiomeKey]`) is the per-check chance. On a hit it picks one
  enabled event by `weight`, sets `paused`, stores `lastEvent`, and emits
  `travel:event`. Positive and negative events both pause.
- `travel:event` carries `effects`; `mainCharacter` applies them with
  `applyTravelEffects()` and emits `mainCharacter:statChanged` at `depth + 1`.
- Quiet checks emit `travel:progress`; the final quiet check emits `travel:completed`.
  An event on the final check pauses first; after `travel:continue` the next
  `travel:advance` completes without adding time.
- `travel:continue` clears the pause and emits `travel:resumed`; the UI then resumes the
  check loop. `travel:cancel` abandons the journey without a refund.
- The module calls no other module. On `travel:completed` the UI calls
  `locations.visit(destinationId)`, so locations remains the only mover.
- Travel events are a separate catalogue from biome events. Biome events still roll
  once when the destination is visited.
- `init()` subscribes once and `onLoad()` normalizes the slice, including an in-flight
  journey. A paused journey survives save/load; the player resumes with **Continue
  travel**.
- UI on the test page: a **Travel** panel with route, distance, elapsed/duration, check
  count, the paused event, **Continue travel** and **Cancel journey**. Actions are
  disabled while a journey is active.
- Content: `travel/data.js` owns `minutesPerCheck`, `chancePercent`,
  `chanceByBiome` and `events: [{ id, name, text, weight, enabled, effects }]`.

## Equipment module v0.4

- Files: `equipment/data.js`, `equipment/equipment.js`; notes in `equipment/README.md`.
- Slice:

```js
equipment: {
  nextId: 1,
  items: {                       // item id -> item
    "eq_0001": {
      id: "eq_0001", key: "leather_cuirass", name: "Leather Cuirass",
      kind: "armor", rarity: "uncommon", armorType: "leather",
      parts: ["torso"], armor: 3, equipped: true,
      acquiredAtTick: 0, acquiredAt: "1000-01-01 06:00"
    },
    "eq_0002": {
      id: "eq_0002", key: "tempered_longsword", name: "Tempered Longsword",
      kind: "weapon", rarity: "uncommon", weaponType: "sword",
      parts: [], damage: 6, strength: 6, armorPiercing: 16, equipped: true,
      acquiredAtTick: 0, acquiredAt: "1000-01-01 06:00"
    }
  },
  equippedByPart: { torso: "eq_0001" },   // body part key -> armor item id
  equippedWeaponId: "eq_0002"             // one weapon slot, or null
}
```

- `equipment/data.js` owns the catalogue, `rarities`, `weaponTypes` and `armorTypes`.
  Every item has `kind` (`"armor"` or `"weapon"`), `rarity` (one of the five keys below)
  and a type from the matching list: weapons use `weaponType` (`sword`, `spear`, `axe`,
  `mace`), armor uses `armorType` (`cloth`, `leather`, `mail`, `plate`, `scale`). Armor
  also has `parts` and `armor`; weapons have `damage`, `strength` and `armorPiercing`.
  Add or tune content there; module code iterates the lists.
- A missing or unknown type falls back to the item definition and then to the first
  defined type when an old save loads.
- Rarity ranks, weakest first: `common`, `uncommon`, `rare`, `legendary`, `unique`. Each
  rank defines stat bands (`armor`, `damage`, `strength`, `armorPiercing`) that are
  strictly stronger than the previous rank. The content editor checks shipped values
  against those bands. `weight` is the random-find weight.
- Armor is worn as one piece over every part it lists. Two worn armor items may not share
  a part. Equipping an overlapping item replaces the conflicting items wholly; they stay
  in the inventory. `equippedByPart` is the source of truth, and `item.equipped` is true
  when the item is worn (armor) or in the weapon slot (weapon).
- Total armor is the sum of the distinct worn armor items' armor, clamped to `maxArmor`.
  A newly acquired item auto-equips when its slot is free (every covered part for armor,
  an empty weapon slot for a weapon); otherwise it stays in the inventory.
- Requests: `equipment:add` (`{ key?, kind?, rarity?, weaponType?, armorType? }`; omit the
  key for a weighted random pick, optionally filtered by kind, rarity or type),
  `equipment:equip` (`{ itemId }`), `equipment:unequip` (`{ itemId? }`; omit the id to
  clear every worn item and the weapon) and `equipment:remove` (`{ itemId }`, which
  destroys the item and unequips it first).
- Module events: `equipment:added`, `equipment:equipped`, `equipment:unequipped` and
  `equipment:removed` at `depth + 1`. Equip/unequip events include `kind`, `rarity`, the
  item's `weaponType` or `armorType`, `parts`, `totalArmor` and the item's stats; the
  equipped event also carries `replacedItemIds`. Weapon events keep `totalArmor`
  unchanged, so the armor bridge ignores them.
- The module listens to `action:resolved`; an outcome with `equipmentKey` adds that item
  (auto-equipping when its slot is free) without the actions module calling it.
- `mainCharacter` listens to the equipped/unequipped events, clamps `totalArmor` to
  0-100, writes `stats.armor` and emits `mainCharacter:armorChanged`. The equipment module
  never reads or writes another module's slice.
- Save migration: a v0.1 `equippedId` is assigned to every part the item covers; legacy
  items with `slot: "body"` take `parts` from the catalogue. `equippedId` is removed and
  a missing `equippedWeaponId` becomes `null`.
- Only the main character can equip in v0.4. NPCs stay at armor 0 and have no weapon.
- UI on the test page: an **Equipment** panel with **Find armor**, **Find weapon**, total
  armor, covered parts, the weapon slot, each item's type and rarity and per-item
  **Equip** / **Unequip** / **Destroy**, plus **Unequip all**. A weapon whose Strength
  requirement is above the character's Strength cannot be equipped from the UI.

## File layout

```
index.html
debug.html         all-panels sandbox/debug page (not a module)
status.html        read-only live node-tree viewer (not a module)
editor.html        form-based content editor (not a module)
war.html           standalone ASCII squad-battle demo (not part of the main page)
engine.js
ENGINE_SPEC.md
MODULES.md         living per-module handbook (update with every module change)
package.json
actions/
  actions.js
  data.js
  README.md
travel/
  travel.js
  data.js
  README.md
save/
  gameSave.js
  README.md
editor/
  core.js
  schemas.js
  README.md
equipment/
  equipment.js
  data.js
  README.md
combat/
  combat.js
  data.js
  README.md
encounters/
  encounters.js
  data.js
items/
  items.js
  data.js
  README.md
events/
  events.js
  data.js
bestiary/
  bestiary.js
  data.js
  README.md
progression/
  progression.js
  data.js
  README.md
war/
  war.js
  data.js
  README.md
town/
  town.js
  data.js
  README.md
dialogue/
  dialogue.js
  data.js
  README.md
trade/
  trade.js
  data.js
  README.md
survival/
  survival.js
  data.js
  README.md
populace/
  populace.js
  data.js
  README.md
characters/
  characters.js
  data.js
  statsData.js
  mainCharacter.js
  mainCharacterData.js
  creator.js
  creatorData.js
  mainChar/
    README.md
    main.json        (written on folder connect/save)
    profile.webp     (written on folder connect/save; or .png/.jpg/.svg)
  Named NPC/          (created on folder connect)
  Temporary Spawn/    (created on folder connect)
map/
  data.js
  map.js
  README.md
tutorial/
  data.js
  tutorial.js
  README.md
game/
  data.js
  game.js
  README.md
locations/
  data.js
  locations.js
  events/
    README.md
    forest/events.json
    grassland/events.json
    hills/events.json
    coast/events.json
    desert/events.json
    mountains/events.json
    swamp/events.json
    tundra/events.json
    jungle/events.json
    wasteland/events.json
Locations/
  README.md
  <map seed>/
    seed.json
    loc_0001.json
test/
  locations.test.cjs
  locations-disk.test.cjs
  map.test.cjs
  ascii-map.test.cjs
  characters.test.cjs
  relations.test.cjs
  main-character.test.cjs
  creator.test.cjs
  tutorial.test.cjs
  game.test.cjs
  biome-events.test.cjs
  actions.test.cjs
  town.test.cjs
  dialogue.test.cjs
  trade.test.cjs
  survival.test.cjs
  populace.test.cjs
  progression.test.cjs
  items.test.cjs
  bestiary.test.cjs
  memory.test.cjs
  travel.test.cjs
  equipment.test.cjs
  combat.test.cjs
  encounters.test.cjs
  war.test.cjs
  events.test.cjs
  save.test.cjs
  editor.test.cjs
  serve.cjs
```

## Known limitations

- The Locations folder mirror (`connectFolder`) is tested with an in-memory File System
  Access API mock in Node, but the real browser picker is untested; it needs Chrome/Edge.
- `location:changed` still only clears Temporary Spawn; it does not move the party.
- Locations have no coordinates, population or resources. The travel graph is an abstract
  link graph: each route has a distance but no drawn road, and a journey traverses one
  route. Multi-hop route planning, route-specific encounters and weather effects on travel
  are not built. Hostility now drives biome event chance and encounters but not travel
  risk directly.
- The world map is static, but it is still only a list of sites and routes: there is no
  drawn atlas, site coordinates or overworld movement. Landmark interiors are a rendered
  tile grid with no movement, collision, doors or loot; the generator can be reused for
  travel terrain later.
- Character creation is a fixed set of authored background/origin/focus choices, not a
  point-buy system. It has no reroll and no custom option authoring in the UI beyond the
  data file. Level-ups now grant manual stat points, but not skill points; combat skills grow
  only through authored starting values and future training content.
- The opening tutorial is a linear four-step checklist with no skip, replay or reward.
  It marks the first action and the tavern trip, but does not gate the rest of the game.
- The game page is a single-session, event-feed RPG interface. It has one browser save slot
  plus JSON export/import, no party management, and no quest system beyond the authored
  journal objectives. `debug.html` still exposes the old all-panels sandbox and is not a
  player-facing screen.
- The page's **Visit** button requires a direct route from the current location; the
  module's `visit()` remains permissive for tests and arrival handoffs.
- Travel events are generic interruptions with stat effects. They do not start combat,
  offer choices or depend on route distance, weather or hostility. Each check is an
  independent roll.
- Biome events have no cooldowns, once-only flags, weather filters or requirements.
  Each enabled event is an independent roll on every visit; `hostilityModifier` is the
  only environmental modifier.
- Base stats are stored, and location events and area actions can change them. Combat uses
  Personal Combat and armor, but there is no progression, training or opposed-roll system
  yet. NPCs have a level and relation, but nothing levels them up and no rule reacts to
  relations outside encounters.
- Combat is one-on-one with DEX/initiative-ordered turns. It now has range, called shots,
  body-part health, survival modifiers, enemy target scoring and random events. It still has
  no flee option, no grid positioning, no flanking and no multi-enemy encounter.
- Armor comes from equipment for the main character and from natural anatomy for NPCs.
  NPC equipment is abstracted into loot profiles rather than simulated per part. Defend
  doubles the armor reduction.
- Corpses are stored in `characters.temp`/`named` with `state` rather than a separate spatial
  corpse map. There is no automatic cleanup cap, and every corpse can be harvested once.
- Attraction treats the site as the distance unit. It cannot model an exact approach path,
  line of sight or a corpse's distance in metres; the spawned investigator is marked
  `distant` and attacks only when engaged.
- Ambush environmental modifiers (light, cover, noise) are not modelled yet. Ambush
  detection and damage use attributes, skills, condition and body state.
- Crime detection counts living temporary NPCs plus venue NPCs at the site. There is no
  stealth, disguise, guard patrol vision, bribery or prison escape; scamming and
  pickpocketing are documented as deferred.
- Healing items can treat a selected part and stop bleeding, but cannot revive the dead or
  bypass incapacitation/capture. There is no surgery, infection or long-term wound system.
- Loot profiles abstract what an NPC was carrying. Encounter-bandits still use the older
  hostility-tier drop instead of a profession profile.
- Faction relationships are player-facing only; faction-versus-faction relationships are
  future work. Kingdoms and empires are not modelled.
- Corpse encounter distance is the site, not metres. Incidents use temporary participants and
  do not run a full off-screen faction war; named schedules are updated in coarse batches.
- Town venue NPCs keep their authored schedule display; generated named/saved NPCs use the
  world schedule system.
- NPC equipment is not simulated per companion; battle snapshots grant a role-appropriate
  default weapon. Companions keep their identity, stats, body and personality.
- Tactical battles are five per side. They do not support summons, mounts, grid positions or
  per-action movement beyond front/back row changes.
- The pet/summon module is dormant architecture only; it is not wired into combat or party.
- Ledger recognition watches combat, trade and rescue events. Other recognition rules can be
  added in data but are not implemented as new event types.
- Equipment armor is mirrored to the main character present when it is equipped. The UI
  requires a saved character before **Find armor**; an action reward equipped before the
  character exists will not change `stats.armor` later.
- Area actions resolve costs, one weighted outcome, time and travel, but have no
  requirements or skill checks. Travel only offers connected destinations; a journey
  spends time in 5-minute checks and pauses on interruptions. There is no multi-hop route
  planning or encounter choice yet.
- Biome event JSON is fetched with `fetch`; open the page through the static server,
  not `file://`.
- The real mainChar folder picker is untested in a browser; its write logic is covered
  by the Node mock test. It needs Chrome/Edge.
- The content editor edits only biome events, travel, armor, actions and character
  names/traits/ages; map, locations, stats, combat tuning, behavior axes and personality
  archetypes are read-only or absent. Its folder picker is likewise tested only with a mock.
  Without a folder, downloads cannot keep directories.
- Uploaded portraits are resized to 256 px and stored as data URLs in state and
  `localStorage`; very large source files are rejected (8 MB default).
- `mainChar/` is a write mirror. It is not imported automatically; `localStorage` or
  the in-game load button remains the way back into a session.
- Quick save uses `localStorage` slot `save1`, which some contexts block. **Export save file**
  writes a real JSON download and **Import save file** reads it back; the two paths are
  independent.
- A save file is a snapshot diff, not a replay log. It cannot merge two divergent saves, and
  today it is often close to full-state size because most content is created by play rather
  than derived from the seed.
