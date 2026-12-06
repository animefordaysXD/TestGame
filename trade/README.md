# Trade module

A small procedural merchant stock. Content lives in `trade/data.js`; the module owns the
`trade` slice and depends on `mainCharacter` for gold.

## Flow

1. The UI opens trade with an NPC profile (`id`, `name`, `title`, `level`, `voice`).
2. `trade.open()` rolls 2-4 catalogue items whose rarity fits the NPC's level, then adds
   trail rations and a waterskin refill.
3. **Buy** spends gold through `mainCharacter.spendGold`, adds gear through
   `equipment:add`, and sends supplies through `survival:supply`.
4. **Sell** removes the item through `equipment:remove` and pays a rarity-based price.
5. `trade.close()` clears the session.

## Prices

`trade/data.js` defines a base price per rarity and a sell multiplier. Item prices scale
with NPC level. Selling uses the same base at half price.

## State

```js
trade: {
  active, npc: { id, name, title, role, level, voice },
  offers: [
    { id, kind: "item", key, name, rarity, price, ... },
    { id, kind: "supply", name, price, rations, water }
  ],
  lastResult, updatedAtTick
}
```

## API

`open(npc)`, `buy(offerId)`, `sell({ itemId, key, name, rarity })`, `close()`,
`current()`, `status()`.

## Events

`trade:opened`, `trade:bought`, `trade:sold`, `trade:closed`, `trade:failed`.

## Notes

- Only the catalogue in `equipment/data.js` is stocked.
- Selling an equipped item unequips it first (the equipment module handles that).
- Gold transactions are synchronous: `buy()` returns `{ ok:false, reason:"gold" }` when short.
