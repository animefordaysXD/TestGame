/* Taming content. Only creatures with `nature: "beast"` can be tamed. Intelligent races
   (goblin, orc, werewolf) are recruited or negotiated with instead.
   Edited by editor.html. */
window.TamingData = {
  "settings": {
    "hpThresholdPercent": 30,
    "baseChance": 45,
    "skillWeight": 1.5,
    "cunningWeight": 0.5,
    "difficultyWeight": 1.5,
    "baitBonus": 8,
    "lowHpBonus": 5,
    "nonCombatChancePenalty": 20,
    "minChance": 5,
    "maxChance": 95,
    "cooldownTicks": 120,
    "feedItem": "meat",
    "fallbackFeedItem": "bait",
    "feedBond": 8,
    "feedMorale": 10,
    "feedHunger": 35,
    "trainMinBond": 30,
    "activeArmorBonus": 1,
    "xpPerTame": 10
  },
  "traitEffects": {
    "Loyal": { "tameChance": 8, "bond": 8, "loyalty": 10, "trainBond": -5, "feedBond": 2 },
    "Stubborn": { "tameChance": -8, "bond": -4, "loyalty": 2, "trainBond": 10 },
    "Skittish": { "tameChance": -5, "bond": -6, "loyalty": -4, "morale": -5 },
    "Cautious": { "tameChance": -2, "bond": -2, "loyalty": 2 },
    "Bold": { "tameChance": -3, "loyalty": 3, "morale": 8 },
    "Docile": { "tameChance": 10, "bond": 6, "loyalty": 2 },
    "Fierce": { "tameChance": -6, "bond": -2, "loyalty": 5, "morale": 5 },
    "Curious": { "tameChance": 4, "bond": 3 },
    "Territorial": { "tameChance": -4, "loyalty": 4, "morale": -3 },
    "Patient": { "tameChance": 3, "trainBond": -3 },
    "Proud": { "tameChance": -2, "trainBond": 3 },
    "Reckless": { "tameChance": -2, "morale": 3 }
  },
  "roles": {
    "wolf": "guard",
    "direwolf": "guard",
    "boar": "pack",
    "cave_bear": "guard",
    "giant_spider": "tracker",
    "young_dragon": "mount"
  },
  "tricks": ["guard", "track", "stay", "fetch"]
};
