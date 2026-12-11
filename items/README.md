# Items module

Stackable consumables and materials. Content lives in `items/data.js`; the module owns the
`items` slice.

## Data

Each catalogue entry has `key`, `name`, `kind` (`heal`, `damage` or `material`), `price`,
`battle` (usable from the duel), an optional `heal`/`damage` value and a `description`.
`settings.starting` seeds opening counts and `settings.maxStack` caps every stack.

Shipped items: `bandage` (heal 25), `herb_poultice` (heal 15), `moonwater` (heal 35),
`healing_draught` (heal 60), `fire_bomb` (damage 28), `throwing_knife` (damage 12),
`smoke_flask` (damage 8), plus materials: `wolf_pelt`, `wolf_fang`, `goblin_ear`, `iron_ore`,
`silverleaf`, `marsh_reed`, `salt`, `bear_pelt`, `boar_tusk`, `spider_silk`, `dragon_scale`,
`orc_tusk`, `werewolf_fang`, `tower_key` and `temple_relic`.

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
