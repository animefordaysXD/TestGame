# Items module

Stackable consumables, tools and materials. Content lives in `items/data.js`; the module owns
the `items` slice.

## Data

Each catalogue entry has `key`, `name`, `kind` (`heal`, `damage`, `tool` or `material`),
`category` (`tool`, `consumable` or `material`; derived from `kind` for legacy entries),
`price`, `battle` (usable from the duel), an optional `heal`/`damage` value and a
`description`. Healing items also define:

- `partHeal` — health restored to the selected body part;
- `parts` — allowed body-part keys, or `["*"]` for any part;
- `stopsBleeding` — clears the `bleed` status;
- `blood` — blood restored;
- `restoreLost` — whether the item can restore a lost part.

`settings.starting` seeds opening counts and `settings.maxStack` caps every stack.

Shipped healing items: `bandage` (part 25, stops bleeding), `herb_poultice` (part 15, stops
bleeding), `moonwater` (part 35), `healing_draught` (part 60), `splint` (arms/legs, part 20), and
`medicine_kit` (part 45, stops bleeding, restores blood). Damage items: `fire_bomb`, `throwing_knife`, `smoke_flask`.
Materials and tools include pelts, fangs, ore, herbs, salt, bait, meat, keys, the temple relic,
`survival_knife` and `rope`. Tools are checked/preserved on use; consumables are depleted only
when the action succeeds.
and `survival_knife`.

## API

| call | effect |
|---|---|
| `add(key, amount, reason)` | grants a stack; emits `items:changed` |
| `consume(key, amount)` | spends counts; used by battle items |
| `use(key, { part })` | spends one healing consumable and treats the selected or most damaged part |
| `useTool(key)` | checks a tool is carried; never consumes it |
| `category(key)` / `isTool(key)` / `isConsumable(key)` | item classification helpers |
| `partTargets(item)` | body parts the item can treat |
| `defaultPart(item)` | most damaged allowed part |
| `count(key)` | current count |
| `list()` / `items()` | catalogue plus live `count` |
| `battleItems()` | carried items where `battle: true` |

Healing is refused for dead, captured or incapacitated characters, so items cannot bypass the
defeat state. Localized treatment calls `mainCharacter.healPart`, which also raises overall HP
by the amount actually restored.

## Events

- Listens to `items:add` requests from bestiary loot, corpse loot and events.
- Listens to `combat:itemUsed` and removes one of that key, so the duel never desyncs the
  real pack.
- Emits `items:changed` with `{ key, name, amount, count }`.

## State

```js
items: { counts: { bandage: 2, fire_bomb: 1 } }
```

Unknown keys are dropped on load; counts clamp to `maxStack`. The item catalogue is content,
not state, and the UI renders it from `items/data.js` plus the counts.
