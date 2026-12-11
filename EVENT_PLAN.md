# Adding Events to the Greyreach Engine — Detailed Plan

**Status:** proposed implementation plan.

**Scope:** a general event layer for the existing engine, not a rewrite. The current engine
already rolls biome, travel and action events. This plan adds **conditions, choices,
consequences and reusable content** on top of those surfaces, then expands content until the
game has a real loop.

---

## 1. What an "event" means here

An event is a moment the world interrupts the player with:

- a situation (text and/or a small scene),
- one or more choices, or a single automatic outcome,
- requirements the player can see,
- consequences that change the world (time, health, items, coin, relations, quests, flags,
  combat, travel, or another event).

It is **not** just a random line with `hpCurrent -5`. That is the current model and it stays
supported, but it is the smallest event type.

---

## 2. Current event surfaces

| Surface | Data | Runtime | What it can do today |
|---|---|---|---|
| Location biome events | `locations/events/<biome>/events.json` | `locations.js` on visit | Chance, hostility modifier, stat effects |
| Travel events | `travel/data.js` | `travel.js` per 5-minute check | Weighted pick, stat effects, pause/resume |
| Action outcomes | `actions/data.js` | `actions.js` on choose | Weighted outcome, stat costs/effects, equipment reward, travel |
| Town dialogue | `town/data.js` | `dialogue.js` + `town.js` | Authored topics, relation deltas, quest hooks |
| Quests | `town/data.js` | `town.js` | kill / visit / talk objectives, rewards |
| Combat | `combat/combat.js` | duel overlay | Damage, dodge, block, skills, items |
| War | `war/war.js` | `war.html` | Squad battles, orders, abilities |
| Bestiary | `bestiary/bestiary.js` | on visit/win | Spawns, loot, XP |

### Gaps

- Events cannot ask the player a question.
- Events cannot require an item, skill, quest state or world flag.
- Events cannot set flags, open a shop, start a conversation, start combat or chain into
  another event.
- Events cannot be reused across surfaces without copying JSON.
- Event content is small and mostly stat-noise.
- The editor edits biome events and travel events, but there is no general event schema.

---

## 3. Design rules

1. **Events are content, not scripts.** JSON data plus a small resolver. No arbitrary JS in
   data files.
2. **Every event has a consequence.** Even "nothing happens" should reveal information,
   advance time, or change a relation.
3. **Every choice is readable.** Show cost, requirement and risk before the player commits.
4. **No dead ends.** Every branch returns to the game, starts combat, or opens a follow-up.
5. **Deterministic.** All rolls use `engine.rng`; the order of effects is fixed.
6. **Old data keeps working.** `effects: [{ stat, delta }]` remains valid forever.
7. **One event layer, many sources.** Location, travel, town, camp and war all call the same
   resolver; each source keeps its own trigger rules.
8. **Flags are save-safe.** Use a flat string set; never store DOM objects or functions.
9. **The editor is part of the feature.** A content type ships only when the editor can edit
   and validate it.
10. **Test the content, not only the module.** Every shipped event must resolve every choice.

---

## 4. Proposed architecture

### 4.1 New `events/` module

Add a module that owns the active event and resolves choices. Existing modules keep their
trigger ownership and call the event module through an event-bus request.

```text
locations.js / travel.js / town.js / camp actions / quests
        │  event:trigger request
        ▼
events module (conditions → pick → active event → choices → outcomes)
        │  event:resolved / event:choice
        ▼
mainCharacter, items, equipment, survival, town, relations, combat, travel
```

Why a module:

- one place for conditions, requirements and flags;
- one choice UI;
- one test surface;
- one save slice;
- future events do not couple to every other module.

Why not rewrite the existing rollers immediately:

- location, travel and action rolls already work;
- the event module can accept their events first, then absorb roll ownership later if needed.

### 4.2 Slice

```js
events: {
  active: false,
  source: "location",          // location | travel | town | camp | quest | war
  eventId: "",
  title: "",
  text: "",
  portrait: "",
  choices: [],                 // public choice view
  context: {},                 // locationId, npcId, biomeKey, weather, hostility, tags
  history: [],                 // resolved event ids for this session
  flags: {},                   // persistent string -> true
  cooldowns: {},               // eventId -> tick when available again
  lastResult: null,
  updatedAtTick: null
}
```

Flags and cooldowns are persistent; `active`/`choices` are transient and can be cleared on
close.

### 4.3 Request and event contracts

Requests:

- `event:trigger` — `{ source, context, eventId?, tags?, chancePercent?, force? }`
- `event:choose` — `{ choiceId }`
- `event:close` — `{ }`

Emitted:

- `event:started` — `{ eventId, source, title, text, choices, context }`
- `event:choice` — `{ eventId, choiceId, label }`
- `event:resolved` — `{ eventId, source, choiceId, outcomeId, text, effects, timeMinutes, flags, rewards }`
- `event:closed` — `{ eventId, resolved }`
- `event:blocked` — `{ eventId, reason }`

Existing `location:event`, `travel:event` and `action:resolved` remain; the event module can
wrap them at first and replace them later.

---

## 5. Event data schema

A new event file, for example `events/locations/forest.json`:

```json
{
  "scope": "location",
  "events": [
    {
      "id": "forest_wolf_pack",
      "title": "Wolf Pack",
      "tags": ["forest", "beast", "danger"],
      "weight": 10,
      "once": false,
      "cooldownTicks": 60,
      "conditions": {
        "biomes": ["forest"],
        "minHostility": 25,
        "times": ["dusk", "night"],
        "notFlags": ["wolf_pack_cleared"],
        "minLevel": 1
      },
      "text": "A wolf pack shadows you through the trees.",
      "choices": [
        {
          "id": "run",
          "label": "Run for the treeline",
          "check": { "stat": "dex", "dc": 12 },
          "success": {
            "text": "You break clear before they close.",
            "effects": [{ "stat": "fatigue", "delta": 8 }]
          },
          "failure": {
            "text": "They catch you on the slope.",
            "effects": [{ "stat": "hpCurrent", "delta": -8 }],
            "combat": { "enemy": "wolf", "count": 1 }
          }
        },
        {
          "id": "stand",
          "label": "Stand and fight",
          "combat": { "enemy": "wolf", "count": 2 }
        },
        {
          "id": "offer",
          "label": "Offer food",
          "requires": [{ "item": "rations", "count": 1 }],
          "outcome": {
            "text": "They take the meat and leave.",
            "items": [{ "key": "rations", "amount": -1 }],
            "flags": ["wolf_pack_fed"]
          }
        }
      ]
    }
  ]
}
```

### 5.1 Conditions

All conditions are optional and ANDed.

| Condition | Meaning |
|---|---|
| `biomes` | location biome keys |
| `sites` | map site keys |
| `weather` | weather labels |
| `times` | `dawn`, `day`, `dusk`, `night` |
| `minHostility` / `maxHostility` | location hostility |
| `minLevel` / `maxLevel` | player level |
| `ranks` | player rank keys |
| `stats` | `{ stat, min }` |
| `skills` | `{ skill, min }` |
| `items` | `{ key, count }` |
| `gold` | `{ min, max }` |
| `relations` | `{ npcId or faction, min, max }` |
| `quests` | `{ id, status }` |
| `flags` | required flags |
| `notFlags` | forbidden flags |
| `once` | only if not in history/flags |
| `cooldownTicks` | minimum ticks since last resolution |

### 5.2 Choice requirements

`requires` is shown to the player and disables the choice when unmet, with a reason.

```json
{ "item": "rope", "count": 1 }
{ "gold": 10 }
{ "skill": { "key": "survival", "min": 10 } }
{ "flag": "met_halvard" }
```

### 5.3 Checks

A check uses a character stat or skill plus a d20-style roll. The plan uses the engine RNG,
not a separate generator.

```json
"check": { "stat": "cun", "dc": 12 }
"check": { "skill": "survival", "dc": 10 }
```

The result is deterministic for a seed and accumulates into the outcome text and history.

### 5.4 Outcomes and consequences

An outcome can contain:

| Field | Effect |
|---|---|
| `text` | result text |
| `effects` | existing `{ stat, delta }` list |
| `items` | `{ key, amount }` grants/removes stackables |
| `equipment` | equipment key or `{ kind, rarity }` |
| `gold` | integer change |
| `timeMinutes` | advance the clock |
| `supplies` | `{ rations, water }` |
| `relation` | `{ npcId, delta }` |
| `reputation` | `{ delta }` |
| `quest` | `{ id, status }` or progress |
| `flags` | set world flags |
| `combat` | `{ enemy, count, level? }` starts a duel/encounter |
| `travel` | `{ destinationId }` starts a journey |
| `event` | chain into another event id |
| `shop` / `dialogue` | open a venue or conversation |
| `log` | explicit chronicle line |

Order of application must be fixed: time → costs → checks → effects → items/gold → relations
→ quests → flags → combat/travel/event chain.

---

## 6. Integration plan

### Phase A — event runtime

1. Add `events/data.js` (settings and shared text) and `events/events.js`.
2. Register it in `buildEngine()` **after** mainCharacter/items/equipment/town and before the
   modules that trigger events, or allow late binding through the bus.
3. Implement `trigger`, `choose`, `close`, condition checks, requirement checks, checks and
   outcome application.
4. Add the event UI overlay: title, text, requirement chips, choices, result, close.
5. Add `event:*` to the event catalog and status page.
6. Tests: conditions, weights, checks, outcomes, flags, cooldowns, save/load, invalid choice.

### Phase B — adapt existing surfaces

- `locations.js`: on visit, roll as today, then fire `event:trigger` with the biome event id
  and context. If the event has no choices, resolve immediately; do not open the overlay.
- `travel.js`: on an interruption, trigger the travel event. Pause only when the event has
  choices or combat.
- `actions.js`: allow an outcome to specify `eventId`; `action:resolved` triggers it.
- `town.js`: a dialogue topic may specify `eventId`; quest completion may trigger an event.
- `camp`: add camp actions (rest, cook, watch, drill, tend wounds) that can trigger events.
- `war`: battle-end events can use the same resolver for prisoners, loot and aftermath.

### Phase C — migrate existing content

- Keep old `effects` and `chancePercent` working.
- Add `choices` only where they add a decision.
- Convert the best existing 10 events to the new schema.
- Leave pure flavour events alone until they need a choice.

### Phase D — author the first content batch

See quotas in section 9.

### Phase E — editor

Add an **Events** group:

- event list with title, scope, tags, weight, chance, once, cooldown;
- condition fields (biome, site, time, hostility, level, flags, items, quests);
- choice list with label, requirements, check, success/failure;
- outcome list with text, effects, items, gold, time, relations, flags, combat, event chain;
- preview: eligibility at a sample context, choice requirements, expected effects;
- validation: every choice has an outcome, every event chain target exists, every item/stat
  key exists, every combat enemy exists, no unreachable choice.

---

## 7. UI plan

**Event overlay**

- Title and source eyebrow (`Forest`, `Travel`, `Greywatch`).
- Scene text with a short drop-cap.
- Choice buttons with:
  - label;
  - requirement chips (item, gold, skill);
  - risk hint (`DEX check`, `Combat`);
  - disabled state and reason.
- Result text after choosing; effects listed as chips.
- Continue closes and returns control.

**In-page event card**

For small automatic events, keep the current chronicle/log behaviour and add a small
inline card in the scene panel. Do not force a modal for every `hpCurrent -3`.

**Accessibility**

- Keyboard 1–9 for choices, Escape closes only after a result.
- No timers; no hidden auto-close.
- Every requirement and cost is text, not icon-only.

---

## 8. Save, determinism and compatibility

- Flags and cooldowns live in the `events` slice and are captured by saves.
- Active event choices are derived from data, not stored as functions.
- Store `active.eventId`, `source`, `context` and `pendingOutcome`; re-derive the view.
- Old saves get `{ active:false, flags:{}, cooldowns:{}, history:[] }`.
- Random rolls use `engine.rng`; the event resolver must not call `Math.random`.
- `normalise()` must tolerate missing flags, cooldowns, history and source.
- Every schema addition gets a migration/default and a save/load test.

---

## 9. Content plan and quotas

### Current shipped batch (125 events)

| Surface | Events | Notes |
|---|---|---|
| Common travel | 20 | cairns, warnings, animals, storms, pilgrims, graves |
| Forest | 14 | wolves, shrines, tracks, fey rings, hunters |
| Grassland / old road | 15 | carts, deserters, patrols, cattle, bridges |
| Greywatch town | 26 | market, tavern, forge, guild, backstreets, taxes |
| Blackfen Marsh | 10 | wisps, sunken shrines, fog, drowned fields |
| Camp / action | 10 | watch, thief, dream, cold, cooking, drill |
| War aftermath | 5 | prisoners, wounded, loot, banners, fleeing soldiers |
| New sites | 25 | chapel, docks, wanderer's camp, watchtower, ford, salt mine |
| **Total** | **125** | |

### Target quotas for the next batch

| Surface | Events | Notes |
|---|---|---|
| Travel | 12 | ambush, bridge, patrol, weather, corpse, shrine, shortcut |
| Each playable biome | 10 | forest, grassland, road/old road, marsh, hills, coast |
| Town | 8 | market day, brawl, tax, funeral, fire, festival, deserter |
| Social | 8 | insult, debt, rumour, offer, threat, confession, request |
| Camp | 6 | watch, thief, dream, cold, wolf smell, wet powder |
| War aftermath | 6 | prisoners, loot, deserters, burned farm, scouts, banner |
| Lair | 4 | door, trap, nest, wounded survivor |

### Content rules

- At least 70% of events must have a choice or a check.
- Every event has one visible consequence and one hidden or delayed consequence where
  possible.
- Every event uses tags so it can be reused by travel, town and war.
- No event may remove the player's only light source, only weapon, or only ration without a
  visible warning.
- Failure should create a story, not delete progress.

### Event examples by loop

- **Travel:** a burned cart; tracks lead to a survivor or an ambush.
- **Town:** a tax collector; pay, hide, or expose the collector's corruption.
- **Camp:** a thief; chase, bargain, or set a watch.
- **Forest:** a wounded wolf; heal, kill, or follow it to a den.
- **Marsh:** a will-o'-wisp; follow, ward it, or leave an offering.
- **War aftermath:** prisoners; ransom, recruit, release, or execute (reputation).

---

## 10. Tests

### Unit tests

- eligibility conditions: every condition type, AND semantics;
- weighted selection with deterministic RNG;
- once/cooldown/history;
- choice requirements and disabled reasons;
- check success/failure boundaries;
- outcome application order;
- item/gold/relation/flag changes;
- combat/travel/event chaining;
- save/load active event, flags and cooldowns;
- invalid event/choice ids.

### Content tests

- every event file parses;
- every event id is unique;
- every referenced item/stat/skill/quest/event exists;
- every choice has at least one outcome;
- every event chain terminates;
- every event has non-empty text;
- no event has an impossible requirement combination;
- all shipped events are reachable by at least one context.

### Browser tests

- trigger an event with no choices; it resolves inline;
- trigger a choice event; choose every option;
- requirement-disabled choice explains why;
- check success/failure both render;
- combat/travel chain returns to the correct screen;
- save/load mid-event restores the choice screen.

---

## 11. Rollout order

1. Event module + conditions + no-choice auto-resolution.
2. Choice UI + requirement chips + effects.
3. Checks + success/failure.
4. Flags, cooldowns, once, history.
5. Campaign triggers (location, travel, action, town, camp).
6. Editor support.
7. First content batch.
8. Playtest the 60–90 minute loop.

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Event system becomes a second game engine | Small resolver; outcomes call existing modules |
| Choice UI blocks the main flow | Auto-resolve events without choices; only pause for real decisions |
| Data files become code | Strict JSON, validation, no expressions |
| Content bloat with no consequence | Quotas, templates, content tests |
| Save bloat from history | Cap history; flags/cooldowns are small maps |
| Determinism drift | One RNG, fixed application order, save/load tests |
| Editor drift | Event schema and editor ship together |
| Every event feels the same | Tags, surfaces, local NPCs, faction consequences, follow-ups |

---

## 13. Definition of done

- At least 125 new events across travel, biome, town, social, camp and war.
- Every event has a choice or a meaningful automatic consequence.
- Flags, cooldowns, requirements and checks are visible and tested.
- The editor can create, edit, preview and validate events.
- A 60–90 minute session contains at least 8 events and 3 meaningful choices.
- Old saves load with empty event state.
- `npm test` covers the event module and all shipped content.
