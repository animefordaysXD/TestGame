/* Living-world simulation data: periodic corpse encounters, persistent named-NPC schedules,
   schedule deviations and autonomous incidents. Temporary NPCs are never scheduled here.

   Edited by editor.html. */
window.WorldData = {
  "settings": {
    "corpseCheckEveryTicks": 6,
    "corpseGlobalCooldownTicks": 18,
    "corpsePerCorpseCooldownTicks": 12,
    "maxCorpseChecksPerCycle": 24,
    "maxEligibleCorpses": 80,
    "incidentChancePercent": 9,
    "incidentCooldownTicks": 48,
    "incidentMaxParticipants": 3,
    "scheduleCheckEveryTicks": 12,
    "maxTrackedNamed": 80,
    "deviationChancePercent": 12,
    "deviationDurationHours": 4,
    "autoAttackHostileArrival": true
  },
  "corpseEncounters": {
    "byType": {
      "animal": { "chancePercent": 18, "eligibleFactions": [], "modifier": 1 },
      "humanoid": { "chancePercent": 24, "eligibleFactions": ["bandits", "smugglers"], "modifier": 1 },
      "monstrous": { "chancePercent": 14, "eligibleFactions": [], "modifier": 0.8 }
    },
    "humanoidSpawns": [
      { "key": "outlaw", "name": "Outlaw", "race": "human", "species": "human", "nature": "race", "archetype": "bandit", "levelRange": [1, 4], "relation": [-65, -40] },
      { "key": "smuggler", "name": "Smuggler", "race": "human", "species": "human", "nature": "race", "archetype": "bandit", "levelRange": [1, 3], "relation": [-55, -30] },
      { "key": "deserter", "name": "Deserter", "race": "human", "species": "human", "nature": "race", "archetype": "knight", "levelRange": [2, 5], "relation": [-60, -35] }
    ],
    "wildernessChanceBonus": 0.35,
    "hostilityChancePerPoint": 0.08,
    "cleanupAfterHours": 72
  },
  "schedules": {
    "merchant": [
      { "from": 6, "to": 9, "activity": "preparing the shop", "phase": "morning" },
      { "from": 9, "to": 18, "activity": "trading with customers", "phase": "day" },
      { "from": 18, "to": 21, "activity": "closing the shop", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "resting at home", "phase": "night" }
    ],
    "guard": [
      { "from": 6, "to": 8, "activity": "reporting for duty", "phase": "morning" },
      { "from": 8, "to": 17, "activity": "patrolling the streets", "phase": "day" },
      { "from": 17, "to": 21, "activity": "changing shifts", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "watching the night roads", "phase": "night" }
    ],
    "knight": [
      { "from": 6, "to": 9, "activity": "drilling in the yard", "phase": "morning" },
      { "from": 9, "to": 17, "activity": "standing watch", "phase": "day" },
      { "from": 17, "to": 21, "activity": "reporting to the captain", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "resting in the barracks", "phase": "night" }
    ],
    "smith": [
      { "from": 6, "to": 9, "activity": "lighting the forge", "phase": "morning" },
      { "from": 9, "to": 18, "activity": "working at the anvil", "phase": "day" },
      { "from": 18, "to": 21, "activity": "banking the coals", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "sleeping", "phase": "night" }
    ],
    "peasant": [
      { "from": 5, "to": 8, "activity": "tending the morning chores", "phase": "morning" },
      { "from": 8, "to": 17, "activity": "working the fields", "phase": "day" },
      { "from": 17, "to": 21, "activity": "returning home", "phase": "evening" },
      { "from": 21, "to": 5, "activity": "sleeping", "phase": "night" }
    ],
    "hunter": [
      { "from": 4, "to": 7, "activity": "checking traps", "phase": "morning" },
      { "from": 7, "to": 17, "activity": "hunting the wood", "phase": "day" },
      { "from": 17, "to": 21, "activity": "skinning the catch", "phase": "evening" },
      { "from": 21, "to": 4, "activity": "resting at camp", "phase": "night" }
    ],
    "bandit": [
      { "from": 5, "to": 9, "activity": "breaking camp", "phase": "morning" },
      { "from": 9, "to": 16, "activity": "watching the road", "phase": "day" },
      { "from": 16, "to": 21, "activity": "counting the take", "phase": "evening" },
      { "from": 21, "to": 5, "activity": "raiding in the dark", "phase": "night" }
    ],
    "healer": [
      { "from": 6, "to": 9, "activity": "preparing remedies", "phase": "morning" },
      { "from": 9, "to": 18, "activity": "tending the sick", "phase": "day" },
      { "from": 18, "to": 21, "activity": "closing the chapel", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "resting", "phase": "night" }
    ],
    "scholar": [
      { "from": 7, "to": 10, "activity": "reading old notes", "phase": "morning" },
      { "from": 10, "to": 17, "activity": "studying and copying", "phase": "day" },
      { "from": 17, "to": 21, "activity": "discussing findings", "phase": "evening" },
      { "from": 21, "to": 7, "activity": "sleeping", "phase": "night" }
    ],
    "servant": [
      { "from": 5, "to": 9, "activity": "running errands", "phase": "morning" },
      { "from": 9, "to": 17, "activity": "serving the household", "phase": "day" },
      { "from": 17, "to": 21, "activity": "cleaning up", "phase": "evening" },
      { "from": 21, "to": 5, "activity": "sleeping", "phase": "night" }
    ],
    "noble": [
      { "from": 7, "to": 10, "activity": "holding court", "phase": "morning" },
      { "from": 10, "to": 17, "activity": "attending business", "phase": "day" },
      { "from": 17, "to": 22, "activity": "dining with guests", "phase": "evening" },
      { "from": 22, "to": 7, "activity": "resting", "phase": "night" }
    ],
    "default": [
      { "from": 6, "to": 9, "activity": "starting the day", "phase": "morning" },
      { "from": 9, "to": 17, "activity": "going about their business", "phase": "day" },
      { "from": 17, "to": 21, "activity": "at the hearth", "phase": "evening" },
      { "from": 21, "to": 6, "activity": "resting", "phase": "night" }
    ]
  },
  "deviations": [
    { "id": "late", "label": "Arrives late", "activity": "running late", "phase": "morning", "weight": 3, "weightAxis": "curiosity", "delta": 0.12 },
    { "id": "long_patrol", "label": "Takes a longer route", "activity": "on a long patrol", "phase": "day", "weight": 2, "weightAxis": "caution", "delta": 0.10 },
    { "id": "early_close", "label": "Leaves work early", "activity": "closing early", "phase": "evening", "weight": 2, "weightAxis": "sociability", "delta": 0.12 },
    { "id": "tavern", "label": "Visits the tavern", "activity": "drinking at the tavern", "phase": "evening", "weight": 3, "weightAxis": "sociability", "delta": 0.14 },
    { "id": "scout", "label": "Scouts nearby", "activity": "scouting nearby", "phase": "day", "weight": 2, "weightAxis": "curiosity", "delta": 0.12 },
    { "id": "socialise", "label": "Spends extra time talking", "activity": "talking with the locals", "phase": "day", "weight": 2, "weightAxis": "friendly", "delta": 0.12 },
    { "id": "delay", "label": "Delays the day's work", "activity": "putting off the day's work", "phase": "morning", "weight": 2, "weightAxis": "cowardly", "delta": 0.10 }
  ],
  "incidents": [
    {
      "id": "robbery",
      "label": "A Robbery",
      "text": "A bandit has a merchant by the collar and a knife at their purse. A watchman is already running toward them.",
      "weight": 4,
      "aggressor": { "roles": ["Outlaw", "Cutpurse", "Smuggler", "Bandit"], "archetype": "bandit", "faction": "bandits", "label": "Bandit" },
      "victim": { "roles": ["Villager", "Peddler", "Trader", "Carter", "Pilgrim"], "archetype": "peasant", "faction": "town", "label": "Merchant" },
      "responder": { "roles": ["Watchman", "Guard", "Knight"], "archetype": "knight", "faction": "town_guard", "label": "Watchman" },
      "options": [
        { "key": "help_guard", "label": "Help the watchman", "target": "aggressor", "factionDeltas": [["town_guard", 6], ["town", 3], ["bandits", -8]], "locationDelta": 3 },
        { "key": "help_bandit", "label": "Help the bandit", "target": "responder", "factionDeltas": [["bandits", 7], ["town_guard", -8], ["town", -4]], "locationDelta": -5 },
        { "key": "protect_victim", "label": "Protect the merchant", "target": "aggressor", "factionDeltas": [["town", 5], ["market", 4], ["bandits", -6]], "locationDelta": 2 },
        { "key": "stay_out", "label": "Stay out of it", "target": "", "factionDeltas": [["town", -1], ["bandits", 1]], "locationDelta": -1 }
      ]
    },
    {
      "id": "brawl",
      "label": "A Street Brawl",
      "text": "Two armed strangers are trading blows in the street. One wears a guard's colours; the other looks like a road bandit.",
      "weight": 3,
      "aggressor": { "roles": ["Outlaw", "Deserter", "Bandit"], "archetype": "bandit", "faction": "bandits", "label": "Bandit" },
      "victim": { "roles": ["Villager", "Carter", "Peddler"], "archetype": "peasant", "faction": "town", "label": "Bystander" },
      "responder": { "roles": ["Watchman", "Guard", "Knight"], "archetype": "knight", "faction": "town_guard", "label": "Guard" },
      "options": [
        { "key": "help_guard", "label": "Back the guard", "target": "aggressor", "factionDeltas": [["town_guard", 5], ["town", 2], ["bandits", -6]], "locationDelta": 2 },
        { "key": "help_bandit", "label": "Back the bandit", "target": "responder", "factionDeltas": [["bandits", 6], ["town_guard", -6], ["town", -3]], "locationDelta": -4 },
        { "key": "stay_out", "label": "Let them settle it", "target": "", "factionDeltas": [["town_guard", -1]], "locationDelta": -1 }
      ]
    },
    {
      "id": "collection",
      "label": "A Debt Collection",
      "text": "A merchant's enforcer is demanding payment from a frightened villager. The watch is nowhere in sight.",
      "weight": 2,
      "aggressor": { "roles": ["Mercenary", "Outlaw", "Fence"], "archetype": "knight", "faction": "market", "label": "Enforcer" },
      "victim": { "roles": ["Villager", "Pilgrim", "Beggar"], "archetype": "peasant", "faction": "town", "label": "Villager" },
      "responder": { "roles": ["Watchman", "Guard"], "archetype": "knight", "faction": "town_guard", "label": "Watchman" },
      "options": [
        { "key": "help_guard", "label": "Step in for the villager", "target": "aggressor", "factionDeltas": [["town", 5], ["market", -4], ["town_guard", 2]], "locationDelta": 2 },
        { "key": "help_bandit", "label": "Let the enforcer work", "target": "", "factionDeltas": [["market", 4], ["town", -3]], "locationDelta": -2 },
        { "key": "stay_out", "label": "Keep walking", "target": "", "factionDeltas": [["town", -1]], "locationDelta": -1 }
      ]
    }
  ]
};
