# Town module

Gold services, room rental, sleeping, basic dialogue and quests for the starting town.
Content lives in `town/data.js`; this module owns the `town` slice and never edits another
module's slice. Gold, healing, skill training and reputation go through `mainCharacter`
methods, and NPCs arrive through `character:spawn`.

## Content

- `venues[]` — one per map site (`site` is a `map/data.js` key). A venue lists
  `services`, `npcs` and `quests`.
- `services` — `rent_room`, `sleep`, `look_for_trouble`.
- `npcs[]` — `{ id, name, title, site, greeting, topics[] }`. Topics carry text and may
  point at a `quest`.
- `quests[]` — `{ id, site, giver, name, summary, objectives[], rewards, readyText }`.
  Objective types are `kill`, `visit` and `talk`; a quest is turned in at its `site`.

## State slice

```js
town: {
  roomRented: false,
  rentedAtTick: null, rentedAt: "",
  quests: { [id]: { status: "active"|"ready"|"done", progress: {}, acceptedAt, completedAt } },
  spawns: { [npcId]: { source, site, level, archetype } },
  talked: { [npcId]: true },
  lastDialogue: null,
  lastSleepAtTick, lastSleepAt,
  updatedAtTick
}
```

## Flow

1. Visiting a venue site shows the **Town** panel: services, people and quests.
2. **Rent a room** spends `settings.roomPriceGold` (default 10). **Sleep until morning**
   is only enabled while a room is rented; it restores all HP, advances `sleepMinutes`
   (default 1440), and clears the room.
3. **Talk** opens a topic dialogue. Topics can point at a quest; the quest still needs to
   be accepted from the quest list.
4. Quest progress arrives from bus events:
   - `character:spawned` records the spawn's `source` and map site.
   - `combat:ended` with `winnerId: "main"` advances matching `kill` objectives.
   - `location:visited` advances `visit` objectives.
   - `talk()` advances `talk` objectives.
5. When every objective is met the quest becomes `ready` and emits `quest:ready`. Turning
   it in at its site grants gold, reputation and skill training, then emits
   `quest:completed`.

## Services

- `rent_room` — synchronous gold spend through `mainCharacter.spendGold`.
- `sleep` — `mainCharacter.restoreHp` plus `engine.step(ceil(sleepMinutes / tick))`.
- `look_for_trouble` — clears previous `settings.trouble.source` spawns, then spawns
  1-3 level 1-2 bandits at the current location with `source: "backstreets"`. They are
  ordinary Temporary Spawn and appear under **Threats**.

## Events

| type | direction | data |
|---|---|---|
| `town:dialogue` / `town:topic` | module | current `lastDialogue` |
| `town:roomRented` | module | `{ site, price, gold, rentedAtTick }` |
| `town:slept` | module | `{ site, before, after, minutes, ticks }` |
| `town:trouble` | module | `{ site, source, count }` |
| `town:message` | module | `{ message, kind }` |
| `quest:accepted` / `quest:progress` / `quest:ready` / `quest:completed` | module | quest summary/progress |

## Adding content

1. Add the site in `map/data.js` and its route.
2. Add a venue in `town/data.js` and point it at the site key.
3. Add NPCs and topics; add quests with objectives and rewards.
4. No code change is needed for new `kill`/`visit`/`talk` quests.

## Known limits

- One dialogue tree per NPC; no branching consequences beyond quests.
- No shop, no item rewards from quests yet.
- A quest must be accepted and turned in at its `site`; there is no remote turn-in.
