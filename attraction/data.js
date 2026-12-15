/* Corpse attraction content. A profile is chosen by mob key, species, race or archetype.
   `corpseTypes` lists what the creature will investigate; an empty list means it ignores
   corpses. `territory` restricts a territorial creature to named sites. Chances are rolled
   once per corpse per cooldown, so a single body cannot summon an endless pack. */
window.AttractionData = {
  "settings": {
    "enabled": true,
    "maxAttractionsPerCorpse": 2,
    "maxInvestigatorsPerCorpse": 2,
    "maxInvestigatorsPerLocation": 3,
    "cooldownTicks": 6,
    "siteCooldownTicks": 60,
    "maxCorpseAgeTicks": 432,
    "corpseWeights": {
      "animal": 65,
      "humanoid": 80,
      "monstrous": 55
    },
    "freshnessFloorPercent": 20,
    "hostileChancePercent": 45
  },
  "profiles": {
    "grey_wolf": {
      "corpseTypes": ["animal", "humanoid"],
      "chancePercent": 72,
      "maxInvestigators": 2,
      "scavenger": false
    },
    "direwolf": {
      "corpseTypes": ["animal", "humanoid"],
      "chancePercent": 78,
      "maxInvestigators": 2
    },
    "wild_boar": {
      "corpseTypes": ["animal"],
      "chancePercent": 18,
      "maxInvestigators": 1
    },
    "cave_bear": {
      "corpseTypes": ["animal", "humanoid"],
      "chancePercent": 46,
      "maxInvestigators": 1
    },
    "giant_spider": {
      "corpseTypes": ["animal", "humanoid"],
      "chancePercent": 66,
      "maxInvestigators": 2,
      "scavenger": true
    },
    "young_dragon": {
      "corpseTypes": ["animal"],
      "chancePercent": 26,
      "maxInvestigators": 1,
      "territorial": true,
      "territory": ["sunder_peak", "dustglass_waste"]
    },
    "goblin_raider": {
      "corpseTypes": ["humanoid", "animal"],
      "chancePercent": 58,
      "maxInvestigators": 2,
      "scavenger": true
    },
    "orc_raider": {
      "corpseTypes": ["humanoid"],
      "chancePercent": 34,
      "maxInvestigators": 1
    },
    "werewolf": {
      "corpseTypes": ["humanoid", "animal"],
      "chancePercent": 62,
      "maxInvestigators": 1
    },
    "bandit": {
      "corpseTypes": ["humanoid"],
      "chancePercent": 20,
      "maxInvestigators": 1
    },
    "knight": {
      "corpseTypes": [],
      "chancePercent": 0,
      "ignoreCorpses": true
    },
    "guard": {
      "corpseTypes": [],
      "chancePercent": 0,
      "ignoreCorpses": true
    },
    "undead": {
      "corpseTypes": [],
      "chancePercent": 0,
      "livingPreference": true,
      "note": "Undead hunt the living rather than gathering at corpses."
    },
    "default": {
      "corpseTypes": ["humanoid", "animal"],
      "chancePercent": 8,
      "maxInvestigators": 1
    }
  }
};
