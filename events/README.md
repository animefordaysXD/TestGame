# Events module

Choice events and their consequences. Content lives in `events/data.js`; the module owns the
`events` slice and depends on mainCharacter, items, characters, map and locations.

## Triggers

- **Location visit:** `locationChancePercent` (26%).
- **Action resolved:** `actionChancePercent` (18%), excluding travel.
- **Player win:** `aftermathChancePercent` (20%).
- **Direct:** `events.trigger({ source, context, eventId?, force? })`.

## Event data

```js
{
  id, title, sources: ["location"], // or action / aftermath
  biomes: ["forest"], sites: ["whispering_wood"],
  weight, once, cooldownTicks,
  minHostility, maxHostility, minLevel, maxLevel,
  flags, notFlags,
  text,
  choices: [
    {
      id, label,
      requires: [{ item, count } | { gold } | { flag } | { skill } | { stat }],
      check: { stat | skill, dc },
      success: { text, effects, items, gold, reputation, flags },
      failure: { ... },
      outcome: { ... } // used when there is no check
    }
  ]
}
```

Outcomes support stat effects, item grants/removals, gold, reputation, XP and persistent
flags. `fatigue` effects go through the survival module when it is registered.

## API

| call | effect |
|---|---|
| `trigger(options)` | pick a weighted eligible event and open it |
| `choose(choiceId)` | validate requirements, roll a check, apply the outcome, enter result phase |
| `close()` | close the result and return to the game |
| `status()` / `current()` | public view for the UI |
| `events()` | full event catalogue copy |
| `flags()` | persistent flags |
| `clear()` | reset the slice |

## Events

- `event:started`, `event:resolved`, `event:closed`, `event:blocked`.

## UI

`index.html` renders a choice modal with requirement chips, check results, consequence chips
and a Continue button. The page is blocked while an event is active.

## Content

The first batch ships **125 events**: common travel, forest, grassland/road, Greywatch town
sites, Blackfen Marsh, camp actions, battle aftermath and the newer chapel/docks/camp/tower/
ford/mine sites. Tests validate unique ids, known items/stats, outcomes, checks and save/load.

## Test

```sh
node test/events.test.cjs
```
