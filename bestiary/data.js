/* Bestiary content for the wild farming zones. Mobs spawn as ordinary characters with a
   race, name, archetype and level; XP comes from the race baseXp and the shared rank formula.
   Loot is gold plus a material or a small equipment drop.    Edited by editor.html. */
window.BestiaryData = {
  "settings": { "source": "mob" },
  "mobs": [
    {
      "key": "grey_wolf",
      "name": "Grey Wolf",
      "race": "wolf",
      "archetype": "bandit",
      "levelRange": [1, 3],
      "relation": [-60, -40],
      "relationType": "beast",
      "gold": [1, 4],
      "material": "wolf_pelt",
      "materialChancePercent": 55,
      "gearChancePercent": 8
    },
    {
      "key": "goblin_raider",
      "name": "Goblin Raider",
      "race": "goblin",
      "archetype": "bandit",
      "levelRange": [1, 4],
      "relation": [-55, -35],
      "relationType": "bandit",
      "gold": [2, 7],
      "material": "goblin_ear",
      "materialChancePercent": 60,
      "gearChancePercent": 12
    }
  ],
  "sites": [
    {
      "key": "whispering_wood",
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        { "key": "grey_wolf", "weight": 3 },
        { "key": "goblin_raider", "weight": 2 }
      ]
    },
    {
      "key": "old_stone_road",
      "chancePercent": 45,
      "minCount": 1,
      "maxCount": 1,
      "mobs": [
        { "key": "grey_wolf", "weight": 1 },
        { "key": "goblin_raider", "weight": 1 }
      ]
    }
  ]
};
