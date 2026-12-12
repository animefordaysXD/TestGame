# Trade module

A small procedural merchant stock. Content lives in `trade/data.js`; the module owns the
`trade` slice and depends on `mainCharacter` for gold.

## Flow

1. The UI opens trade with an NPC profile (`id`, `name`, `title`, `level`, `voice`).
2. `trade.open()` rolls 2-4 catalogue items whose rarity fits the NPC's level, then adds
   trail rations, a waterskin refill, consumables and taming supplies (bait and meat).
3. **Buy** spends gold through `mainCharacter.spendGold`, adds gear through
   `equipment:add`, and sends supplies through `survival:supply`.
4. **Sell** removes gear through `equipment:remove` and pays a rarity-based price.
5. **Sell materials** consumes stackable items through the `items` module and pays their
   catalogue price with the same sell multiplier and the current site's modifier.
6. `trade.close()` clears the session.

## Prices

`trade/data.js` defines a base price per rarity, a sell multiplier and a
`siteSellMultipliers` table (market pays more, remote roads pay less). Item prices scale with
NPC level. Material prices come from `items/data.js`; selling uses the same multiplier and
site modifier.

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

`open(npc)`, `buy(offerId)`, `sell({ itemId, key, name, rarity })`, `sellMaterial(key, amount)`,
`materialPriceFor(key)`, `siteMultiplier()`, `close()`, `current()`, `status()`.

## Events

`trade:opened`, `trade:bought`, `trade:sold`, `trade:closed`, `trade:failed`.

## Notes

- Only the catalogue in `equipment/data.js` is stocked.
- Selling an equipped item unequips it first (the equipment module handles that).
- Gold transactions are synchronous: `buy()` returns `{ ok:false, reason:"gold" }` when short.
