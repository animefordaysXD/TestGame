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
