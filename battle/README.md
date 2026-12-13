# Battle module

Tactical multi-unit battle layer. The legacy one-on-one duel in `combat/` remains for solo
fights; this module is used when the player has companions.

- Up to five combatants per side.
- Front/back rows: front-front 2, back-front 3, front-back 4, back-back 5.
- Weapon reach gates attacks: melee cannot hit an unreachable back row, bows can.
- Unarmed, dagger, club and natural weapons have reach 2 so a front rank can always fight;
  spears reach 3 and bows reach 5.
- Speed = DEX + race modifier + hidden equipment speed modifier + optional snapshot modifier.
- Each combatant carries a weapon. A snapshot may set one explicitly; otherwise role,
  archetype and mob data choose a default (hunter bow, guard spear, bandit sword, wolf bite,
  and a club for other humanoids). Main keeps their equipped weapon.
- Weapon skill adds accuracy (`skill * 0.0015`) and damage (`skill / 10`) using the existing
  `swords` / `spears` / `bow` skill values.
- Battle preview before the first blow shows every ally, enemy, weapon reach, row distance
  and whether each ally can strike each enemy.
- Player actions: attack (target + body part), block, dodge, move row, wait, use item,
  retreat, surrender.
- Companion orders: focus fire, strike now, defend the player, protect an ally, hold
  position. Giving an order spends the player's turn and persists until changed.
- AI behaviour: orders win, then personality (cautious braces, aggressive presses, compassionate
  companions intercept threats to the main character), otherwise reachable low-HP targets.
- Items: healing items heal the battle snapshot and emit `combat:heal`, so the real character
  follows; damage items bypass the weapon roll. Both consume the real inventory through
  `combat:itemUsed`.
- Retreat ends the battle without defeat. Surrender is only offered when the party is
  clearly losing and yields a capture outcome.
- Broken enemies may yield when their HP ratio is low and morale fails. A yielded enemy is
  removed from the fight and resolved with `outcome: "subdued"` instead of being killed.
- Hits emit `combat:damage`, so the real characters keep body-part HP, armor, blood and
  statuses. Defeats emit `combat:ended`, preserving loot, XP, capture and death.
- `battle:ended` reports the result, including `retreat` and `yielded` counts. Closing the
  battle result calls `mainCharacter.recoverIfDowned()`, so a downed main character returns
  at 25% HP instead of leaving the game page locked at 0 HP.

Events: `battle:started`, `battle:turn`, `battle:move`, `battle:unavailable`, `battle:order`,
`battle:yield`, `battle:ended`, plus `combat:damage`, `combat:heal`, `combat:itemUsed`,
`combat:ended` and `combat:withdrew`.

`node test/battle.test.cjs` covers distances, reach, speed, multi-unit turns, body damage and
five-per-side caps. `node test/battle-tactics.test.cjs` covers default weapons, the preview
matrix, orders, items, retreat, surrender, enemy yields and weapon skill damage.
