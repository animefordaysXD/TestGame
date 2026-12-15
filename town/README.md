# Town module

Gold services, room rental, sleeping, camp services, dialogue, quests, faction standing, NPC
schedules/relations and recruitable companions for the starting town and the road.
Content lives in `town/data.js`; this module owns the `town` slice and never edits another
module's slice. Gold, healing, skill training and reputation go through `mainCharacter`
methods, and NPCs arrive through `character:spawn`.

## Content

- `venues[]` — one per map site (`site` is a `map/data.js` key). A venue lists
  `services`, `npcs` and `quests`.
- `services` — `rent_room`, `sleep`, `look_for_trouble`, `camp_rest`, `camp_cook`, `camp_tend`, `camp_train`.
- `factions[]` — `{ key, label, description, site }` for visible standing.
- `npcs[]` — `{ id, name, title, site, greeting, schedule[], topics[] }`. Topics carry text
  and may point at a `quest`. Named town residents may also carry `background`, `age`,
  `gender`, `race`, `level`, `archetype`, `occupation`, `personality`, `traits` and
  `behavior`; the town module passes these through `npcProfile()` so dialogue, cards and the
  living world use the authored person rather than a generated stand-in.
- `quests[]` — `{ id, site, giver, name, summary, objectives[], rewards, readyText }`.
  Objective types are `kill`, `visit`, `talk` and `item`; a `talk` objective may require a `topic`, and an `item` objective names the stackable item to bring and consumes it on turn-in.
  Rewards may include gold, reputation, a skill block and a faction block. A quest is turned
  in at its `site`.

## State slice

```js
town: {
  roomRented: false,
  rentedAtTick: null, rentedAt: "",
  quests: { [id]: { status: "active"|"ready"|"done", progress: {}, acceptedAt, completedAt } },
  spawns: { [npcId]: { source, site, level, archetype } },
  talked: { [npcId]: true },
  npcRelations: { [npcId]: 10 },
  factions: { [key]: 0 },
  companions: { [npcId]: { id, name, role, level, morale, joinedAt } },
  companionOffers: { [npcId]: { stage, lastTick } },
  lastDialogue: null,
  lastSleepAtTick, lastSleepAt,
  updatedAtTick
}
```

## Flow

1. Visiting a venue site shows the **Town** panel: services, people and quests.
2. **Rent a room** spends `settings.roomPriceGold` (default 10). **Sleep** is only enabled
   while a room is rented; it offers 1/4/6/8 hours, restores HP, surviving body parts and
   blood per hour, scales hunger/thirst by duration, pauses survival decay/damage while
   asleep, and clears the room. Accommodation rules are data-driven: the tavern caps sleep
   at 08:00 AM, while future house/safehouse entries may be unrestricted.
3. **Talk** opens a topic dialogue. Topics can point at a quest; the quest still needs to
   be accepted from the quest list.
4. Quest progress arrives from bus events:
   - `character:spawned` records the spawn's `source` and map site.
   - `combat:ended` with `winnerId: "main"` advances matching `kill` objectives.
   - `location:visited` advances `visit` objectives.
   - `talk()`/`dialogue:talked` advances greeting `talk` objectives; `topic()` advances a
     `talk` objective that names that topic.
5. When every objective is met the quest becomes `ready` and emits `quest:ready`. Turning
   it in at its site grants gold, reputation, skill training and faction standing, raises
   the giver's relation, then emits `quest:completed`.
6. Authored named residents are owned by `named/`, not the journal. `keepNpc(id)` deliberately
   rejects them. The named module creates the same-id live `journalExempt` character, so the
   world schedule and combat work while cards, ledger and residences stay for ordinary saved
   NPCs. The 20-card journal cap is unaffected by named records.
7. Authored custom dialogue topics also advance town quests through the
   `dialogue:topic` event, so `talk` objectives with a `topic` work from the normal
   Converse overlay.
8. **Dynamic quests:** `registerQuest(def)` stores another system's validated quest in the
   town slice and makes it visible at its site. `acceptQuest` stores an optional
   `expiresAtTick`; `checkExpiredQuests()` fails overdue quests and emits `quest:failed`.
   A dead named giver removes the offer and turn-in.

## Services

- `rent_room` — synchronous gold spend through `mainCharacter.spendGold`.
- `sleep` — `mainCharacter.restoreHp` plus `engine.step(ceil(sleepMinutes / tick))`.
- `look_for_trouble` — clears previous `settings.trouble.source` spawns, then spawns
  1-3 level 1-2 bandits at the current location with `source: "backstreets"`. They are
  ordinary Temporary Spawn and appear under **Threats**.
- `camp_rest` / `camp_cook` / `camp_tend` — the Wanderer's Camp services. They advance time
  and use `survival.restAt`/`eat` or `mainCharacter.heal`.
- `camp_train` — spends 15 gold and trains `animal_handling` by 2.

## Events

| type | direction | data |
|---|---|---|
| `town:dialogue` / `town:topic` | module | current `lastDialogue` |
| `town:roomRented` | module | `{ site, price, gold, rentedAtTick }` |
| `town:slept` | module | `{ site, before, after, minutes, ticks }` |
| `town:trouble` | module | `{ site, source, count }` |
| `town:camp` | module | `{ site, kind }` |
| `town:factionChanged` | module | `{ key, before, value, amount, reason }` |
| `town:npcRelation` | module | `{ id, before, value, amount, reason }` |
| `town:companionConsidered` | module | NPC asks for time before becoming a town ally |
| `town:companionJoined` / `town:companionLeft` | module | companion id/name |
| `town:npcKept` | module | legacy ordinary-NPC keep event; named residents are rejected |
| `town:message` | module | `{ message, kind }` |
| `town:questRegistered` | module | `{ questId, name, site, giver }` for dynamic quest definitions |
| `quest:accepted` / `quest:progress` / `quest:ready` / `quest:completed` / `quest:failed` | module | quest summary/progress or expiry/failure |

## Adding content

1. Add the site in `map/data.js` and its route.
2. Add a venue in `town/data.js` and point it at the site key.
3. Add NPCs and topics; add quests with objectives and rewards.
4. No code change is needed for new `kill`/`visit`/`talk` quests.

## Known limits

- One dialogue tree per NPC; no branching consequences beyond quests and relation changes.
- No item rewards from quests yet; use gold/skill/faction rewards.
- A quest must be accepted and turned in at its `site`; there is no remote turn-in.
- NPC schedules change the visible activity text, not whether the NPC can be talked to.
