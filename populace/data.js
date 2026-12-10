/* Populace content: procedural people who appear at the three playable locations.
   Each site has a chance, a count, a level range and weighted roles. A role supplies the
   archetype used for stats, the relation the NPC starts with, and the display title.    Edited by editor.html. */
window.PopulaceData = {
  "settings": {
    "source": "populace",
    "maxPeople": 3
  },
  "sites": {
    "greywatch_village": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 2],
      "roles": [
        { "role": "Villager", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 4 },
        { "role": "Watchman", "archetype": "knight", "relation": [10, 30], "relationType": "guardian", "weight": 2 },
        { "role": "Peddler", "archetype": "peasant", "relation": [0, 20], "relationType": "merchant", "weight": 2 }
      ]
    },
    "old_stone_road": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 2],
      "roles": [
        { "role": "Pilgrim", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 3 },
        { "role": "Peddler", "archetype": "peasant", "relation": [5, 25], "relationType": "merchant", "weight": 3 },
        { "role": "Outlaw", "archetype": "bandit", "relation": [-50, -20], "relationType": "bandit", "weight": 2 }
      ]
    },
    "whispering_wood": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Hunter", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 3 },
        { "role": "Woodcutter", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 },
        { "role": "Outlaw", "archetype": "bandit", "relation": [-45, -15], "relationType": "bandit", "weight": 3 }
      ]
    }
  }
};
