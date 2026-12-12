# Ambush module

`ambush/data.js` holds profiles keyed by `mobKey`, `species`, `race`, `archetype` or `role`.
Each profile sets `chance` and an `opening` damage multiplier.

`ambush.resolve(enemy, player)` separates detection from consequences:

- `awarenessFor(player)` combines Cunning, Dexterity, Willpower, Hunting/Bow, survival
  condition and body penalties.
- Higher awareness lowers `ambushChance` and raises `counterChance`.
- `outcome: "ambush"` gives the enemy the first turn and an opening hit.
- `outcome: "counter"` lets the player strike first and start with initiative.
- `outcome: "none"` starts a normal DEX-ordered duel.
- Opening damage is capped to leave the player at least 1 HP, so an ambush is an advantage,
  not an automatic victory.

The game UI calls `resolve` before `combat:start` and passes `initiative` to the combat
module. `node test/ambush.test.cjs` covers profiles, awareness, both outcomes and save/reset.
