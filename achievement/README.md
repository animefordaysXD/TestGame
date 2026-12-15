# Achievement module

`achievement/achievement.js` owns the `achievement` slice. It records progress toward
event-driven definitions in `achievement/data.js`; it never changes player stats, gold,
relations or NPC state.

## State

```js
achievement: {
  progress: { [achievementKey]: number },
  unlocked: { [achievementKey]: boolean },
  last: null,
  updatedAtTick: null
}
```

## Events consumed

- `combat:ended` — Duelist and Murderer. The module enriches the payload with `duel`
  (`!data.battle`) and `innocent` (living target, non-beast, relation above -31).
- `taming:tamed` — Beast Tamer. Only `method: "combat"` counts; non-combat taming emits
  `method: "noncombat"`.
- `casino:won` — High Roller. `amount` is the gold won, not gold held.
- `achievement:event` — generic report interface:
  `engine.fire({ type: "achievement:event", data: { metric, amount, ...meta } })`, or
  `achievement.report(metric, amount, meta)`.

## Events emitted

- `achievement:progress` — `{ key, name, value, target, complete }`
- `achievement:unlocked` — `{ key, name, category, target }`

Unlocks are idempotent and capped at the target. Progress survives save/load through the
module slice.

## Adding an achievement

Add a definition to `achievement/data.js`:

```js
{
  key: "explorer", name: "Explorer", description: "...", category: "Travel",
  metric: "sitesVisited", event: "location:visited", target: 10,
  match: { firstVisit: true }, amountField: ""
}
```

`event` is listened to automatically. `match` fields must equal the event payload; omit
`amountField` for one count per event. New events should be authoritative domain events,
not UI-only notifications.
