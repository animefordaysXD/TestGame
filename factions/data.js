/* Faction definitions, membership rules, hidden affiliations and location standing.
   Relationship values use the same -100..100 scale as individual NPC relations, but are
   stored independently. TownData.factions remains the source for the original Greywatch
   factions; this file augments it with organisations, concealment and hostility rules.

   Edited by editor.html. */
window.FactionsData = {
  "settings": {
    "relationshipMin": -100,
    "relationshipMax": 100,
    "defaultHostileThreshold": -50,
    "defaultAttackThreshold": -75,
    "locationHostileThreshold": -55,
    "locationAttackThreshold": -80,
    "hiddenChancePercent": 8,
    "hostileSpawnCooldownTicks": 24,
    "hostileSpawnCount": 1,
    "hostileSpawnLevelBonus": 1,
    "hiddenAmbushChancePercent": 35
  },
  "bands": [
    { "min": -100, "max": -76, "key": "nemesis", "label": "Nemesis" },
    { "min": -75, "max": -51, "key": "extremely_hostile", "label": "Extremely hostile" },
    { "min": -50, "max": -21, "key": "hostile", "label": "Hostile" },
    { "min": -20, "max": -1, "key": "unfriendly", "label": "Unfriendly" },
    { "min": 0, "max": 20, "key": "neutral", "label": "Neutral" },
    { "min": 21, "max": 50, "key": "friendly", "label": "Friendly" },
    { "min": 51, "max": 75, "key": "very_friendly", "label": "Very friendly" },
    { "min": 76, "max": 100, "key": "allied", "label": "Allied" }
  ],
  "factions": [
    {
      "key": "town_guard",
      "label": "Greywatch Watch",
      "description": "The castle watch and village guard. They keep the peace, collect fines and remember faces.",
      "kind": "military",
      "parent": "town",
      "public": true,
      "hidden": false,
      "hostileThreshold": -40,
      "attackThreshold": -65,
      "enforcerRole": "Watchman",
      "enforcerArchetype": "knight",
      "sites": ["greywatch_castle", "greywatch_village", "greywatch_market"]
    },
    {
      "key": "bandits",
      "label": "Road Bandits",
      "description": "Loose gangs preying on caravans, farms and anyone too far from a fire.",
      "kind": "criminal",
      "public": true,
      "hidden": false,
      "hostileThreshold": -30,
      "attackThreshold": -55,
      "enforcerRole": "Outlaw",
      "enforcerArchetype": "bandit",
      "sites": ["old_stone_road", "whispering_wood", "greywatch_backstreets"]
    },
    {
      "key": "assassins",
      "label": "The Quiet Hand",
      "description": "A concealed order that trades in quiet deaths and quiet favours.",
      "kind": "criminal",
      "public": false,
      "hidden": true,
      "hostileThreshold": -25,
      "attackThreshold": -45,
      "enforcerRole": "Cutpurse",
      "enforcerArchetype": "bandit",
      "sites": ["greywatch_castle", "greywatch_backstreets", "greywatch_market"]
    },
    {
      "key": "cult",
      "label": "The Ashen Circle",
      "description": "A secretive cult that recruits from the desperate and the ambitious.",
      "kind": "religious",
      "public": false,
      "hidden": true,
      "hostileThreshold": -35,
      "attackThreshold": -60,
      "enforcerRole": "Acolyte",
      "enforcerArchetype": "peasant",
      "sites": ["greywatch_temple", "greywatch_backstreets"]
    },
    {
      "key": "mercenaries",
      "label": "The Free Company",
      "description": "Professional soldiers for hire, loyal to a contract until a better one appears.",
      "kind": "military",
      "public": true,
      "hidden": false,
      "hostileThreshold": -45,
      "attackThreshold": -70,
      "enforcerRole": "Mercenary",
      "enforcerArchetype": "knight",
      "sites": ["wanderers_camp", "old_watchtower"]
    },
    {
      "key": "smugglers",
      "label": "The Reedwater Ring",
      "description": "Smugglers moving salt, silk and secrets through the marsh and the docks.",
      "kind": "criminal",
      "public": true,
      "hidden": false,
      "hostileThreshold": -35,
      "attackThreshold": -60,
      "enforcerRole": "Smuggler",
      "enforcerArchetype": "bandit",
      "sites": ["greywatch_docks", "reedwater_ford", "blackfen_marsh"]
    }
  ],
  "roleFactions": {
    "Watchman": ["town_guard"],
    "Guard": ["town_guard"],
    "Knight": ["town_guard"],
    "Overseer": ["town_guard"],
    "Mercenary": ["mercenaries"],
    "Outlaw": ["bandits"],
    "Bandit": ["bandits"],
    "Raider": ["bandits"],
    "Smuggler": ["smugglers"],
    "Cutpurse": ["bandits"],
    "Lookout": ["bandits"],
    "Deserter": ["bandits"],
    "Claim Jumper": ["bandits"],
    "Trader": ["market", "town"],
    "Peddler": ["market"],
    "Acolyte": ["chapel", "cult"],
    "Healer": ["chapel"],
    "Hunter": ["guild"],
    "Scout": ["guild", "road"],
    "Smith": ["forge"],
    "Apprentice": ["forge"],
    "Villager": ["town"],
    "Pilgrim": ["chapel"],
    "Carter": ["market"],
    "Ferryman": ["market", "smugglers"]
  },
  "archetypeFactions": {
    "knight": ["town_guard"],
    "bandit": ["bandits"],
    "raider": ["bandits"]
  },
  "hiddenMembership": {
    "Guard": ["assassins"],
    "Watchman": ["assassins"],
    "Knight": ["assassins"],
    "Cutpurse": ["assassins"],
    "Acolyte": ["cult"],
    "Trader": ["cult"],
    "Mercenary": ["assassins"],
    "Peddler": ["smugglers"]
  },
  "npcMemberships": {
    "sera": { "public": ["chapel"], "hidden": [] },
    "mara": { "public": ["town"], "hidden": [] },
    "tansy": { "public": ["town"], "hidden": [] },
    "edric": { "public": ["town"], "hidden": [] },
    "pip": { "public": ["town"], "hidden": [] },
    "garrick": { "public": ["guild"], "hidden": [] },
    "kaldra": { "public": ["forge"], "hidden": [] },
    "mira": { "public": ["market"], "hidden": [] },
    "nell": { "public": ["outlaws"], "hidden": ["assassins"] },
    "osric": { "public": ["town_guard"], "hidden": [] }
  },
  "locations": {
    "greywatch_village": { "label": "Greywatch Village", "faction": "town", "hostileThreshold": -65, "attackThreshold": -88 },
    "greywatch_castle": { "label": "Greywatch Castle", "faction": "town_guard", "hostileThreshold": -45, "attackThreshold": -70 },
    "greywatch_market": { "label": "Greywatch Market", "faction": "market", "hostileThreshold": -55, "attackThreshold": -80 },
    "greywatch_backstreets": { "label": "Greywatch Backstreets", "faction": "outlaws", "hostileThreshold": -55, "attackThreshold": -80 },
    "greywatch_temple": { "label": "The Quiet Chapel", "faction": "chapel", "hostileThreshold": -60, "attackThreshold": -85 },
    "greywatch_blacksmith": { "label": "Kaldra's Forge", "faction": "forge", "hostileThreshold": -60, "attackThreshold": -85 },
    "greywatch_docks": { "label": "Greywatch Docks", "faction": "smugglers", "hostileThreshold": -55, "attackThreshold": -80 },
    "old_stone_road": { "label": "Old Stone Road", "faction": "road", "hostileThreshold": -55, "attackThreshold": -80 },
    "whispering_wood": { "label": "Whispering Wood", "faction": "guild", "hostileThreshold": -60, "attackThreshold": -85 },
    "reedwater_ford": { "label": "Reedwater Ford", "faction": "smugglers", "hostileThreshold": -55, "attackThreshold": -80 },
    "salt_mine": { "label": "The Salt Mine", "faction": "forge", "hostileThreshold": -55, "attackThreshold": -80 }
  }
};
