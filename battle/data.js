/* Tactical multi-unit battle content. Distances are abstract row distances:
   front-to-front 2, back-to-front 3, front-to-back 4, back-to-back 5. */
window.BattleData = {
  "settings": {
    "maxPerSide": 5,
    "baseAccuracy": 0.9,
    "minDamage": 1,
    "critMultiplier": 1.5,
    "blockArmorMultiplier": 2,
    "logLimit": 40,
    "surrender": { "hpRatio": 0.2, "baseChance": 0.12, "cautiousBonus": 0.3, "aggressivePenalty": 0.25 }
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
    "dagger": 2,
    "unarmed": 2,
    "club": 2,
    "sword": 2,
    "axe": 2,
    "mace": 2,
    "spear": 3,
    "polearm": 3,
    "bow": 5,
    "crossbow": 5
  },
  "weapons": {
    "unarmed": { "key": "unarmed", "name": "Bare hands", "damage": 0, "range": 2, "strength": 1, "armorPiercing": 0, "weaponType": "unarmed", "damageType": "blunt" },
    "club": { "key": "club", "name": "Club", "damage": 4, "range": 2, "strength": 1, "armorPiercing": 5, "weaponType": "club", "damageType": "blunt" },
    "dagger": { "key": "dagger", "name": "Dagger", "damage": 4, "range": 2, "strength": 1, "armorPiercing": 15, "weaponType": "dagger", "damageType": "lethal" },
    "sword": { "key": "sword", "name": "Sword", "damage": 6, "range": 2, "strength": 2, "armorPiercing": 10, "weaponType": "sword", "damageType": "lethal" },
    "axe": { "key": "axe", "name": "Axe", "damage": 7, "range": 2, "strength": 3, "armorPiercing": 15, "weaponType": "axe", "damageType": "lethal" },
    "mace": { "key": "mace", "name": "Mace", "damage": 6, "range": 2, "strength": 3, "armorPiercing": 35, "weaponType": "mace", "damageType": "blunt" },
    "spear": { "key": "spear", "name": "Spear", "damage": 5, "range": 3, "strength": 2, "armorPiercing": 10, "weaponType": "spear", "damageType": "lethal" },
    "bow": { "key": "bow", "name": "Bow", "damage": 5, "range": 5, "strength": 2, "armorPiercing": 5, "weaponType": "bow", "damageType": "lethal" },
    "bite": { "key": "bite", "name": "Bite", "damage": 5, "range": 2, "strength": 1, "armorPiercing": 0, "weaponType": "bite", "damageType": "lethal" },
    "tusks": { "key": "tusks", "name": "Tusks", "damage": 6, "range": 2, "strength": 2, "armorPiercing": 5, "weaponType": "tusks", "damageType": "lethal" },
    "claws": { "key": "claws", "name": "Claws", "damage": 7, "range": 2, "strength": 2, "armorPiercing": 10, "weaponType": "claws", "damageType": "lethal" }
  },
  "roleWeapons": [
    { "match": ["hunter", "scout", "archer", "ranger", "bow", "trapper"], "key": "bow" },
    { "match": ["guard", "soldier", "knight", "captain", "watch", "sergeant"], "key": "spear" },
    { "match": ["bandit", "thug", "cutthroat", "brigand", "outlaw", "ruffian"], "key": "sword" },
    { "match": ["smith", "forge", "armorer", "miner"], "key": "mace" },
    { "match": ["mage", "scholar", "priest", "healer", "scribe"], "key": "dagger" },
    { "match": ["duelist", "blade", "fencer"], "key": "sword" }
  ],
  "mobWeapons": {
    "wolf": "bite",
    "direwolf": "bite",
    "boar": "tusks",
    "cave_bear": "claws",
    "bear": "claws",
    "giant_spider": "bite",
    "spider": "bite",
    "young_dragon": "bite",
    "dragon": "bite",
    "werewolf": "claws",
    "goblin": "dagger",
    "orc": "axe"
  },
  "weaponSkills": {
    "sword": "swords",
    "axe": "swords",
    "mace": "swords",
    "dagger": "swords",
    "spear": "spears",
    "polearm": "spears",
    "bow": "bow",
    "crossbow": "bow"
  }
};
