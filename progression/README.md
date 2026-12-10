# Progression module

XP, power ranks and level-ups. Content lives in `progression/data.js`; the module owns no
slice because XP and levels belong to the main character.

## Formula

```text
gain = round(baseXp(race) * max(1, entityLevel - playerLevel) * rankMultiplier(entityLevel))
```

- A kill is never worth less than the base value for its race, even against a lower-level
  player, but killing below your level gains no bonus.
- `baseXp` lives on each race in `characters/statsData.js` (`human` 12, `wolf` 8,
  `goblin` 14). `progression/data.js` has a fallback for unknown races.
- Power ranks are level bands, not equal-strength tiers:

| rank | levels | XP multiplier |
|---|---|---|
| F | 1-10 | 1.0 |
| E | 11-20 | 0.85 |
| D | 21-30 | 0.7 |
| C | 31-40 | 0.55 |
| B | 41-50 | 0.4 |
| A | 51-60 | 0.25 |
| S | 61+ | 0.1 |

## Level-ups

`mainCharacter.addXp` applies the shared `CharacterStats.xpToNext` curve, carries overflow
across levels, and grants `settings.levelStatPoints` (three) manual points. Points are spent
with `mainCharacter.spendStatPoint(key)`; Armor is derived and cannot be bought. The character
panel shows the rank badge, XP bar and spend buttons.

## Events

- Listens to `combat:ended` (player win) and `quest:completed`.
- Calls `mainCharacter.addXp`, which emits `mainCharacter:xp` and, on a level,
  `mainCharacter:leveled`.
- `status()` reports `{ xp, level, next, rank }` for the UI/status page.

Quest XP is the flat `ProgressionData.questXp`. The kill base comes from the loser's race, so
new mobs only need a race with `baseXp` and no combat-specific XP code.
