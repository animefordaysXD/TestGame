/* Tactical multi-unit battle content. Distances are abstract row distances:
   front-to-front 2, back-to-front 3, front-to-back 4, back-to-back 5. */
window.BattleData = {
  "settings": {
    "maxPerSide": 5,
    "baseAccuracy": 0.9,
    "minDamage": 1,
    "critMultiplier": 1.5,
    "blockArmorMultiplier": 2,
    "logLimit": 40
  },
  "rows": {
    "front": { "label": "Front row", "distanceToEnemyFront": 2 },
    "back": { "label": "Back row", "distanceToEnemyFront": 3 }
  },
  "distances": {
    "frontFront": 2,
    "backFront": 3,
    "frontBack": 4,
    "backBack": 5
  },
  "raceSpeed": {
    "human": 0,
    "goblin": 1,
    "orc": 0,
    "werewolf": 2,
    "wolf": 2,
    "direwolf": 2,
    "boar": 1,
    "cave_bear": -1,
    "bear": -1,
    "giant_spider": 2,
    "spider": 2,
    "young_dragon": 1,
    "dragon": 1
  },
  "weaponRanges": {
    "dagger": 1,
    "unarmed": 1,
    "sword": 2,
    "axe": 2,
    "mace": 2,
    "spear": 3,
    "polearm": 3,
    "bow": 5,
    "crossbow": 5
  }
};
