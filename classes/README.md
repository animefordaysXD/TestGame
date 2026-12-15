# Class module

`classes/classes.js` owns the `classes` slice. Achievements record what happened; classes
record what those achievements unlocked and which class is active.

## State

```js
classes: {
  unlocked: { [classKey]: boolean },
  selected: "",
  levels: { [classKey]: number },
  xp: { [classKey]: number },
  points: { [classKey]: number },
  updatedAtTick: null
}
```

The level/xp/points fields are the framework for a future skill tree. They are persisted but
have no automatic progression yet.

## Definitions

`classes/data.js` entries include:

```js
{
  key, name, achievement, description,
  abilities: [], passives: [], branches: []
}
```

Class unlocks are driven by `achievement:unlocked`: the class whose `achievement` key
matches unlocks automatically. `classes.unlock(key)` is also available for explicit future
sources. The first unlocked class is selected automatically unless one is already selected;
`classes.select(key)` changes the active class.

## API

| call | effect |
|---|---|
| `unlock(key, reason)` | Unlock one class; idempotent |
| `select(key)` | Select an unlocked class |
| `isUnlocked(key)` / `has(key)` | Is it unlocked / currently active? |
| `selected()` | Active class definition and framework fields |
| `list()` | All classes with unlock/selection/level state |
| `status()` | JSON-safe save snapshot |

No class bonuses or abilities are applied yet. Future systems should check
`classes.has("beast_tamer")` or read `classes.definition(key).abilities` rather than
hardcoding class names.
