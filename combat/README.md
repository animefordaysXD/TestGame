# Combat / dueling rules

Turn-based duels between the main character and one NPC. The module is v1.0 and owns the
`combat` state slice. It never reads another module's slice: the UI sends combatant
snapshots when the fight starts, and the mainCharacter/characters modules apply the
resulting `combat:damage` events to the real characters.

The player-facing duel runs inline in `index.html` as a modal overlay (the same combat
module and five moves). Choosing **Fight** starts the duel immediately in the game page;
there is no popup or second tab.

## Files

- `combat/data.js` — actions, attack/block/dex/dodge tuning, enemy-action hook, log limit.
- `combat/combat.js` — turn flow, DEX rolls, weapon/armor resolution and event emission.
- `test/combat.test.cjs` — Node tests.

## Moves

| id | name | behaviour |
|---|---|---|
| `attack` | Attack | STR damage plus a usable weapon; the defender may passively dodge and the attacker may crit. |
| `skills` | Skills | Placeholder. Logs that no duel skills are wired and does **not** spend the turn. |
| `dodge` | Dodge | Deliberate stance. A successful roll avoids the next enemy attack. Chance is `baseChance + DEX above baseline * dexPerPoint`, capped. |
| `block` | Block | Braces; armor reduction doubles for the next attack. `defend` is accepted as a legacy alias. |
| `items` | Items | Placeholder. Logs that the inventory is not wired into duels and does **not** spend the turn. |

The enemy currently always attacks. `CombatData.enemyAction` is reserved for a future AI.

## Flow

1. The UI fires `combat:start` with `{ player, enemy }` snapshots.
2. Combat sets round 1. Higher DEX takes the first turn; equal DEX favours the player.
   If the enemy is quicker it attacks immediately.
3. The player chooses a move with `combat:action`.
4. Attack resolves; after a surviving enemy it counterattacks. Dodge and Block replace the
   attack for that round and brace/evade the counter. Skills and Items only log a message.
5. Damage is `combat:damage`, a dodge is `combat:dodged`, a block is `combat:defended`,
   and empty moves are `combat:unavailable`.
6. At 0 HP the fight ends with `combat:ended`.

## Formulas

```text
weapon usable       = attacker.str >= attacker.weapon.strength
attack damage       = max(minDamage, round(attacker.str * multiplier)
                          + (usable weapon ? weapon.damage : 0))
crit chance         = clamp((attacker.dex - baseline) * critPerPoint, 0, critCap) / 100
passive dodge       = clamp((defender.dex - baseline) * dodgePerPoint, 0, dodgeCap) / 100
deliberate Dodge    = clamp(dodge.baseChance
                          + max(0, player.dex - dex.baseline) * dodge.dexPerPoint,
                          0, dodge.cap) / 100
effective armor     = round(target.armor * (100 - weapon.armorPiercing) / 100)
armor reduction     = round(effective armor * armorMultiplier)
final damage        = max(0, attack damage - armor reduction)
```

Defaults: `stat: "str"`, `multiplier: 1`, `minDamage: 1`, `block.armorMultiplier: 2`,
`dodge.baseChance: 45`, `dodge.dexPerPoint: 2`, `dodge.cap: 90`. Armor reduces every hit,
Block doubles it, and a weapon only contributes when STR meets its requirement.

DEX is a scaling factor, not a flat bonus. `dex.baseline` is 5, so a starting human has no
passive crit/dodge. Rolls use `engine.rng`, so a seed replays the same fight.

## Snapshots

Each snapshot is `{ id, name, hp, hpMax, str, dex, armor, weapon }`. `hp` is Current HP
(`stats.hpCurrent`). `weapon` is `null` or
`{ key, name, damage, strength, armorPiercing, rarity, weaponType? }`.

## State slice

```js
combat: {
  active: false,
  round: 0,
  turn: null,             // "player" while waiting for input
  player: null,           // { id, name, hp, hpMax, str, dex, armor, weapon }
  enemy: null,
  defending: false,       // Block stance
  dodging: false,         // Dodge stance
  winnerId: null, winnerName: "",
  loserId: null, loserName: "",
  startedAtTick: null, startedAt: "",
  endedAtTick: null, endedAt: "",
  log: []                 // capped at CombatData.logLimit
}
```

## Events

| type | direction | data |
|---|---|---|
| `combat:start` | request | `{ player, enemy }` snapshots |
| `combat:action` | request | `{ action }` (`attack`, `skills`, `dodge`, `block`, `items`) |
| `combat:started` | module | `{ playerId, playerName, enemyId, enemyName, playerFirst, playerWeapon, enemyWeapon }` |
| `combat:damage` | module | damage details incl. `amount`, `base`, `crit`, `armor`, `reduction`, `str`, `dex`, `weapon` |
| `combat:dodged` | module | same shape with `dodged: true`; `dodgeMove: true` for the Dodge move |
| `combat:defended` | module | `{ id, name, armor, reduction }` |
| `combat:prepared` | module | `{ action: "dodge", id, name, chancePercent }` |
| `combat:unavailable` | module | `{ action, id, name }` for empty Skills/Items |
| `combat:ended` | module | `{ winnerId, winnerName, loserId, loserName, rounds }` |

## UI

`index.html` renders both HP bars, the five move buttons (keys 1-5), the round/turn, the log
and the result in a full-screen duel overlay over the game. Closing the overlay returns to
the scene with the real HP already updated.

## Limitations

- Only one opponent; no flee, positioning or damage variance.
- Skills and Items are named placeholders with no content yet.
- The enemy has no AI yet; it always attacks and never uses Dodge or Block.
- Only the main character can carry a weapon. NPCs and their snapshots usually have
  `weapon: null`.
