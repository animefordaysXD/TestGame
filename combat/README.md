# Combat / dueling rules

Turn-based duels between the main character and one NPC. The module is v1.2 and owns the
`combat` state slice. It never reads another module's slice: the UI sends combatant
snapshots when the fight starts, and the mainCharacter/characters modules apply the
resulting `combat:damage` events to the real characters.

The player-facing duel runs inline in `index.html` as a modal overlay with two dolls, a
distance track, HP panels, nine move buttons and a log. Choosing **Fight** starts the duel
immediately in the game page; there is no popup or second tab.

## Files

- `combat/data.js` — actions, attack/block/dex/dodge tuning, weapon ranges, weapon arts,
  random combat events, trained skills and log limit.
- `combat/combat.js` — turn flow, distance/reach, weapon/armor resolution and event emission.
- `test/combat.test.cjs`, `test/combat-events.test.cjs` — Node tests.

## Moves

| id | name | behaviour |
|---|---|---|
| `attack` | Attack | STR damage plus a usable weapon. Requires the target to be inside the weapon's reach. |
| `weapon` | Weapon arts | Weapon-specific techniques with multipliers, armor piercing and optional cooldowns. |
| `advance` | Advance | Close one step. Consumes the action and triggers the enemy turn. |
| `retreat` | Retreat | Open one step. Consumes the action and is refused at the arena edge. |
| `skills` | Skills | Trained combat skills. Requires the skill value and a ready cooldown. |
| `dodge` | Dodge | Deliberate stance. A successful roll avoids the next enemy attack. |
| `block` | Block | Braces; armor reduction doubles for the next attack. `defend` is a legacy alias. |
| `wait` | Wait | Passes the turn. Always available, so a crippled combatant can never lock the fight. |
| `items` | Items | Uses a carried battle item from the pack. |

The enemy AI closes when out of reach, may give ground when it outranges the player, then
attacks. `CombatData.enemyAction` remains a hook for more advanced AI.

## Range

| Weapon type | Reach |
|---|---|
| dagger | 1 |
| sword / axe / mace | 2 |
| spear / polearm | 3 |
| bow | 5 |
| unarmed | 1 |

- Starting distance is the shortest reach among the two combatants, capped at 3.
- The arena cap is `range.maxDistance` (default 6). Retreating at the cap is refused.
- Attacking or using an art out of reach emits `combat:unavailable` and does **not** spend
  the turn, so the player can advance instead.
- An enemy that cannot reach closes one step instead of attacking. A ranged enemy with a
  longer reach may retreat to keep the advantage.

## Weapon arts

`CombatData.weaponAttacks` is keyed by weapon type. Each art has `id`, `name`, `multiplier`,
`armorPiercing`, optional `cooldown` and an optional `range`. Examples: sword Slash/Thrust,
axe Chop/Cleave, spear Spear Thrust/Brace, bow Shot/Aimed Shot, dagger Stab/Quick Cut,
polearm Reach/Hook. The UI lists the equipped weapon's arts in the **Weapon arts** submenu.

## Health, body parts and outcomes

- Every combatant snapshot carries a `body` from `CharacterBody`. Anatomy is species-specific:
  humanoid, wolf, bear, boar, giant spider and dragon layouts. Each part has HP, hit weight,
  called-shot accuracy, natural armor and a lost-part consequence.
- Per-part equipment armor comes from `equipment.armorByPart()`. Heavy equipped weight drives
  `equipment.encumbrance()`, which reduces dodge and burdens movement.
- The player chooses a target with the body-part buttons. Called shots are harder:
  head 20%, neck 22%, arms/legs 10%, hands/feet 12%, torso 0%.
- Missing arms add a miss chance. A lost dominant arm falls back to the surviving arm for
  one-handed attacks. One missing leg adds a dodge penalty and blocks moving two rounds in a
  row; two missing legs block movement and dodging. Head/neck loss is an instant kill.
  Two-handed weapons need both arms. The duel UI disables moves that the body cannot perform
  and shows the reason; **Wait** and **Block** remain available.
- Damage reduces overall HP and the target part. Part loss rolls permanent damage. Damage also
  reduces blood; at 0 blood the character collapses.
- Enemy targeting calculates actual hit chance for every viable part, squares it, then applies
  the creature's preference weight. Beasts/outlaws prefer neck/head but abandon an impossible
  neck shot for a reliable torso; guards/knights prefer arms/legs to incapacitate.
- Weapon `damageType` is `lethal`, `blunt` or `training`. Lethal results can capture a
  broken-limbed race; blunt results knock out; training results incapacitate and never kill.
  `combat:ended` carries `outcome`, `captureChance`, `killChance` and `initiative`.
- Defeat intent is not hardcoded: `chooseDefeatOutcome` reads the winner's archetype policy
  (`combat/data.js` `defeatPolicies`), then traits and behavior. Knights/guards capture,
  bandits/beasts kill, kind/generous NPCs knock out, and cruel NPCs kill. The player's
  `mainCharacter.setDefeat` maps `kill`/`knockout`/`capture` to dead/incapacitated/captured.
- `combat:start` accepts `initiative: "player" | "enemy"`. The ambush module uses this to give
  a successful ambusher round 1 or a successful counter to the player.
- Bleed deals damage each turn. Stun skips the turn. Poison reduces attack, dodge and healing
  instead of dealing direct damage. Survival condition adds continuous attack/dodge modifiers
  from hunger, thirst and fatigue.

## Defeat recovery

A lost torso (or any knockout) ends the fight and can leave the main character at 0 HP in the
`incapacitated` state. Closing the duel result, pressing Escape on it, or closing a tactical
battle calls `mainCharacter.recoverIfDowned()`, which revives the character at 25% HP. Without
that hook every action stayed disabled because `isDead()` checks 0 HP. Dead and captured
characters are not revived by this path; they keep their game-over or jail flow.

## Retreat budget

Each duel has `maxRetreats` (default 3). Retreating spends one. At 0, Retreat is refused even
if the enemy keeps closing, so a player cannot kite forever. The arena cap and the retreat
budget are both shown in the duel UI.

## Random combat events

`CombatData.events` fires at the start of the player turn when
`settings.randomEventChancePercent` rolls true. Events can heal, change distance, add attack
or dodge bonuses, or make the next enemy attack miss. They emit `combat:event` and appear in
the duel log. Set the chance to 0 for deterministic tests.

## Flow

1. The UI fires `combat:start` with `{ player, enemy }` snapshots.
2. Combat sets round 1 and the starting distance. Higher DEX takes the first turn; equal DEX
   favours the player. If the enemy is quicker it acts immediately.
3. At the start of the player turn, combat clears modifiers and may roll a random event.
4. The player chooses a move with `combat:action`.
5. Attack, weapon art or skill resolves; after a surviving enemy it counterattacks. Advance
   and Retreat move one step and then give the enemy its turn. Dodge and Block brace/evade
   the counter.
6. Damage is `combat:damage`, a dodge is `combat:dodged`, a block is `combat:defended`,
   movement is `combat:move`, a random event is `combat:event`, and an out-of-reach or empty
   move is `combat:unavailable`.
7. At 0 HP the fight ends with `combat:ended`. A tamed beast uses `combat:subdue` instead,
   ending with `subdued: true`; bestiary loot, kill XP and the journal ignore subdued results.

## Formulas

```text
weapon usable       = attacker.str >= attacker.weapon.strength
attack damage       = max(minDamage, round(attacker.str * multiplier)
                          + (usable weapon ? weapon.damage : 0)
                          + event attack bonus)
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

Each snapshot is `{ id, name, hp, hpMax, str, dex, armor, species, nature, tameable,
tameDifficulty, weapon }`. `hp` is Current HP (`stats.hpCurrent`). `weapon` is `null` or
`{ key, name, damage, strength, armorPiercing, rarity, range, weaponType? }`. `range` is
derived from the weapon type when omitted.

## State slice

```js
combat: {
  active: false,
  round: 0,
  turn: null,             // "player" while waiting for input
  player: null,
  enemy: null,
  defending: false,       // Block stance
  dodging: false,         // Dodge stance
  distance: 3,
  maxDistance: 6,
  retreatsLeft: 3,        // finite retreat budget
  maxRetreats: 3,
  lastPlayerMoveRound: -1,
  targetPart: "torso",
  modifiers: {},          // random-event bonuses for this exchange
  lastEvent: null,
  cooldowns: {},          // skill/weapon-art id -> rounds
  subdued: false,
  outcome: "",            // kill, knockout, capture, incapacitated or subdued
  captureChance: 0,
  killChance: 0,
  winnerId: null, winnerName: "",
  loserId: null, loserName: "",
  startedAtTick: null, startedAt: "",
  endedAtTick: null, endedAt: "",
  log: []
}
```

Old saves are normalised on load: missing distance/modifiers/cooldowns fields are filled with
defaults.
