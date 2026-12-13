# Battle module

Tactical multi-unit battle layer. The legacy one-on-one duel in `combat/` remains for solo
fights; this module is used when the player has companions.

- Up to five combatants per side.
- Front/back rows: front-front 2, back-front 3, front-back 4, back-back 5.
- Weapon reach gates attacks: melee cannot hit an unreachable back row, bows can.
- Speed = DEX + race modifier + hidden equipment speed modifier + optional snapshot modifier.
- Actions: attack (target + body part), block, dodge, move row, wait.
- AI targets reachable low-HP enemies and moves forward when out of reach.
- Hits emit `combat:damage`, so the real characters keep body-part HP, armor, blood and
  statuses. Defeats emit `combat:ended`, preserving loot, XP, capture and death.
- `battle:ended` reports the result. Closing the battle result calls
  `mainCharacter.recoverIfDowned()`, so a downed main character returns at 25% HP instead of
  leaving the game page locked at 0 HP.

`node test/battle.test.cjs` covers distances, reach, speed, multi-unit turns, body damage and
five-per-side caps.
