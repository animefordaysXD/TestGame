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
    },
    "greywatch_docks": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Dockhand", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 4 },
        { "role": "River Trader", "archetype": "peasant", "relation": [0, 20], "relationType": "merchant", "weight": 2 },
        { "role": "Smuggler", "archetype": "bandit", "relation": [-45, -15], "relationType": "bandit", "weight": 2 }
      ]
    },
    "wanderers_camp": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 3,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Traveller", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 4 },
        { "role": "Pilgrim", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 },
        { "role": "Mercenary", "archetype": "knight", "relation": [-5, 20], "relationType": "guardian", "weight": 2 },
        { "role": "Peddler", "archetype": "peasant", "relation": [0, 20], "relationType": "merchant", "weight": 2 }
      ]
    },
    "old_watchtower": {
      "chancePercent": 90,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [2, 4],
      "roles": [
        { "role": "Scout", "archetype": "peasant", "relation": [5, 25], "relationType": "guardian", "weight": 3 },
        { "role": "Watchman", "archetype": "knight", "relation": [10, 30], "relationType": "guardian", "weight": 2 },
        { "role": "Deserter", "archetype": "bandit", "relation": [-50, -20], "relationType": "bandit", "weight": 2 }
      ]
    },
    "reedwater_ford": {
      "chancePercent": 90,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Reed-cutter", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 4 },
        { "role": "Ferryman", "archetype": "peasant", "relation": [5, 25], "relationType": "merchant", "weight": 2 },
        { "role": "Smuggler", "archetype": "bandit", "relation": [-45, -15], "relationType": "bandit", "weight": 2 }
      ]
    },
    "salt_mine": {
      "chancePercent": 90,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [2, 4],
      "roles": [
        { "role": "Miner", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 4 },
        { "role": "Salt Trader", "archetype": "peasant", "relation": [5, 25], "relationType": "merchant", "weight": 2 },
        { "role": "Overseer", "archetype": "knight", "relation": [0, 20], "relationType": "guardian", "weight": 1 },
        { "role": "Claim Jumper", "archetype": "bandit", "relation": [-50, -20], "relationType": "bandit", "weight": 2 }
      ]
    },
    "greywatch_temple": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 2],
      "roles": [
        { "role": "Acolyte", "archetype": "peasant", "relation": [10, 30], "relationType": "neutral", "weight": 3 },
        { "role": "Pilgrim", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 3 },
        { "role": "Beggar", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 }
      ]
    },
    "greywatch_backstreets": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Cutpurse", "archetype": "bandit", "relation": [-45, -15], "relationType": "bandit", "weight": 3 },
        { "role": "Fence", "archetype": "peasant", "relation": [-10, 15], "relationType": "merchant", "weight": 2 },
        { "role": "Beggar", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 },
        { "role": "Lookout", "archetype": "bandit", "relation": [-35, -5], "relationType": "bandit", "weight": 2 }
      ]
    },
    "greywatch_market": {
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 2],
      "roles": [
        { "role": "Trader", "archetype": "peasant", "relation": [5, 25], "relationType": "merchant", "weight": 4 },
        { "role": "Carter", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 },
        { "role": "Watchman", "archetype": "knight", "relation": [10, 30], "relationType": "guardian", "weight": 1 }
      ]
    },
    "greywatch_blacksmith": {
      "chancePercent": 90,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [1, 3],
      "roles": [
        { "role": "Smith", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 3 },
        { "role": "Apprentice", "archetype": "peasant", "relation": [5, 25], "relationType": "neutral", "weight": 2 },
        { "role": "Carter", "archetype": "peasant", "relation": [0, 20], "relationType": "merchant", "weight": 1 }
      ]
    },
    "greywatch_castle": {
      "chancePercent": 90,
      "minCount": 1,
      "maxCount": 2,
      "levelRange": [2, 4],
      "roles": [
        { "role": "Guard", "archetype": "knight", "relation": [5, 25], "relationType": "guardian", "weight": 4 },
        { "role": "Servant", "archetype": "peasant", "relation": [0, 20], "relationType": "neutral", "weight": 2 },
        { "role": "Clerk", "archetype": "scheming_lord", "relation": [-5, 15], "relationType": "neutral", "weight": 1 }
      ]
    }
  }
};
