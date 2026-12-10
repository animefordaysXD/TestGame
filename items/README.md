# Items module

Stackable consumables and materials. Content lives in `items/data.js`; the module owns the
`items` slice.

## Data

Each catalogue entry has `key`, `name`, `kind` (`heal`, `damage` or `material`), `price`,
`battle` (usable from the duel), an optional `heal`/`damage` value and a `description`.
`settings.starting` seeds opening counts and `settings.maxStack` caps every stack.

Shipped items: `bandage` (heal 25, battle), `healing_draught` (heal 45, battle),
`fire_bomb` (damage 28, battle), `wolf_pelt` and `goblin_ear` (materials).

## API

| call | effect |
|---|---|
| `add(key, amount, reason)` | grants a stack; emits `items:changed` |
| `consume(key, amount)` | spends counts; used by battle items |
| `use(key)` | spends one healing item and heals the main character |
| `count(key)` | current count |
| `list()` / `items()` | catalogue plus live `count` |
| `battleItems()` | carried items where `battle: true` |

## Events

- Listens to `items:add` requests from bestiary loot and events.
- Listens to `combat:itemUsed` and removes one of that key, so the duel never desyncs the
  real pack.
- Emits `items:changed` with `{ key, name, amount, count }`.

## State

```js
items: { counts: { bandage: 2, fire_bomb: 1 } }
```

Unknown keys are dropped on load; counts clamp to `maxStack`. The item catalogue is content,
not state, and the UI renders it from `items/data.js` plus the counts.
