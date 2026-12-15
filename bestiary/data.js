/* Bestiary content for the wild farming zones. Mobs spawn as ordinary characters with a
   race, name, archetype and level; XP comes from the race baseXp and the shared rank formula.
   Loot is gold plus a material or a small equipment drop.

   `nature` is the important split for the future taming module:
     - "beast" = animals and monsters that can be tamed (wolf, direwolf, bear, boar, spider, dragon).
     - "race"  = intelligent peoples that are recruited, negotiated with or fought, never tamed
                 (goblin, orc, werewolf).
   `race` is the species/race key; `archetype` is only the stat/skill weight table.
   `ageRange` is used only for beasts, so a boar is 1-8 years old rather than a person's age.
   Edited by editor.html. */
window.BestiaryData = {
  "settings": {
    "source": "mob"
  },
  "mobs": [
    {
      "key": "grey_wolf",
      "name": "Grey Wolf",
      "race": "wolf",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 12,
      "ageRange": [1, 10],
      "archetype": "beast",
      "levelRange": [
        1,
        3
      ],
      "relation": [
        -60,
        -40
      ],
      "relationType": "beast",
      "gold": [
        1,
        4
      ],
      "material": "wolf_pelt",
      "materialChancePercent": 55,
      "gearChancePercent": 8,
      "loot": [
        {
          "key": "wolf_pelt",
          "chance": 55,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "wolf_pelt",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "direwolf",
      "name": "Direwolf",
      "race": "direwolf",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 15,
      "ageRange": [2, 12],
      "archetype": "beast",
      "levelRange": [
        2,
        4
      ],
      "relation": [
        -65,
        -45
      ],
      "relationType": "beast",
      "gold": [
        2,
        6
      ],
      "material": "wolf_pelt",
      "materialChancePercent": 65,
      "gearChancePercent": 10,
      "loot": [
        {
          "key": "wolf_pelt",
          "chance": 65,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "wolf_pelt",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "wild_boar",
      "name": "Wild Boar",
      "race": "boar",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 11,
      "ageRange": [1, 8],
      "archetype": "beast",
      "levelRange": [
        1,
        3
      ],
      "relation": [
        -55,
        -35
      ],
      "relationType": "beast",
      "gold": [
        1,
        5
      ],
      "material": "boar_tusk",
      "materialChancePercent": 60,
      "gearChancePercent": 5,
      "loot": [
        {
          "key": "boar_tusk",
          "chance": 60,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "boar_tusk",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "cave_bear",
      "name": "Cave Bear",
      "race": "cave_bear",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 19,
      "ageRange": [2, 18],
      "archetype": "beast",
      "levelRange": [
        3,
        6
      ],
      "relation": [
        -70,
        -50
      ],
      "relationType": "beast",
      "gold": [
        3,
        9
      ],
      "material": "bear_pelt",
      "materialChancePercent": 70,
      "gearChancePercent": 12,
      "loot": [
        {
          "key": "bear_pelt",
          "chance": 70,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "bear_pelt",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "giant_spider",
      "name": "Giant Spider",
      "race": "giant_spider",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 17,
      "ageRange": [1, 5],
      "archetype": "beast",
      "levelRange": [
        2,
        5
      ],
      "relation": [
        -60,
        -40
      ],
      "relationType": "beast",
      "gold": [
        2,
        7
      ],
      "material": "spider_silk",
      "materialChancePercent": 60,
      "gearChancePercent": 10,
      "loot": [
        {
          "key": "spider_silk",
          "chance": 60,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "spider_silk",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "young_dragon",
      "name": "Young Dragon",
      "race": "young_dragon",
      "nature": "beast",
      "tameable": true,
      "tameDifficulty": 26,
      "ageRange": [1, 40],
      "archetype": "beast",
      "levelRange": [
        5,
        8
      ],
      "relation": [
        -80,
        -60
      ],
      "relationType": "beast",
      "gold": [
        12,
        30
      ],
      "material": "dragon_scale",
      "materialChancePercent": 80,
      "gearChancePercent": 35,
      "loot": [
        {
          "key": "dragon_scale",
          "chance": 80,
          "min": 1,
          "max": 1
        },
        {
          "key": "meat",
          "chance": 70,
          "min": 1,
          "max": 2
        },
        {
          "key": "bait",
          "chance": 20,
          "min": 1,
          "max": 1
        }
      ],
      "harvest": {
        "tool": "survival_knife",
        "skill": "hunting",
        "minSkill": 10,
        "items": [
          {
            "key": "dragon_scale",
            "chance": 90,
            "min": 1,
            "max": 2
          },
          {
            "key": "meat",
            "chance": 85,
            "min": 1,
            "max": 3
          }
        ]
      }
    },
    {
      "key": "goblin_raider",
      "name": "Goblin Raider",
      "race": "goblin",
      "nature": "race",
      "tameable": false,
      "bounty": 25,
      "archetype": "bandit",
      "levelRange": [
        1,
        4
      ],
      "relation": [
        -55,
        -35
      ],
      "relationType": "bandit",
      "gold": [
        2,
        7
      ],
      "material": "goblin_ear",
      "materialChancePercent": 60,
      "gearChancePercent": 12,
      "loot": [
        {
          "key": "goblin_ear",
          "chance": 60,
          "min": 1,
          "max": 1
        }
      ]
    },
    {
      "key": "orc_raider",
      "name": "Orc Raider",
      "race": "orc",
      "nature": "race",
      "tameable": false,
      "bounty": 40,
      "archetype": "raider",
      "levelRange": [
        2,
        5
      ],
      "relation": [
        -60,
        -40
      ],
      "relationType": "bandit",
      "gold": [
        4,
        10
      ],
      "material": "orc_tusk",
      "materialChancePercent": 65,
      "gearChancePercent": 18,
      "loot": [
        {
          "key": "orc_tusk",
          "chance": 65,
          "min": 1,
          "max": 1
        }
      ]
    },
    {
      "key": "werewolf",
      "name": "Werewolf",
      "race": "werewolf",
      "nature": "race",
      "tameable": false,
      "bounty": 60,
      "archetype": "beast",
      "levelRange": [
        3,
        6
      ],
      "relation": [
        -70,
        -50
      ],
      "relationType": "beast",
      "gold": [
        5,
        12
      ],
      "material": "werewolf_fang",
      "materialChancePercent": 55,
      "gearChancePercent": 10,
      "loot": [
        {
          "key": "werewolf_fang",
          "chance": 55,
          "min": 1,
          "max": 1
        }
      ]
    }
  ],
  "sites": [
    {
      "key": "whispering_wood",
      "chancePercent": 100,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "grey_wolf",
          "weight": 3
        },
        {
          "key": "direwolf",
          "weight": 2
        },
        {
          "key": "wild_boar",
          "weight": 2
        },
        {
          "key": "goblin_raider",
          "weight": 2
        }
      ]
    },
    {
      "key": "old_stone_road",
      "chancePercent": 45,
      "minCount": 1,
      "maxCount": 1,
      "mobs": [
        {
          "key": "grey_wolf",
          "weight": 1
        },
        {
          "key": "wild_boar",
          "weight": 1
        },
        {
          "key": "goblin_raider",
          "weight": 1
        }
      ]
    },
    {
      "key": "blackfen_marsh",
      "chancePercent": 70,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "giant_spider",
          "weight": 3
        },
        {
          "key": "wild_boar",
          "weight": 1
        },
        {
          "key": "goblin_raider",
          "weight": 1
        },
        {
          "key": "werewolf",
          "weight": 1
        }
      ]
    },
    {
      "key": "ashen_ridge",
      "chancePercent": 70,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "orc_raider",
          "weight": 3
        },
        {
          "key": "direwolf",
          "weight": 1
        },
        {
          "key": "cave_bear",
          "weight": 1
        }
      ]
    },
    {
      "key": "mistfall_bay",
      "chancePercent": 55,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "giant_spider",
          "weight": 2
        },
        {
          "key": "goblin_raider",
          "weight": 2
        },
        {
          "key": "wild_boar",
          "weight": 1
        }
      ]
    },
    {
      "key": "old_watchtower",
      "chancePercent": 75,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "orc_raider",
          "weight": 3
        },
        {
          "key": "werewolf",
          "weight": 1
        },
        {
          "key": "giant_spider",
          "weight": 1
        }
      ]
    },
    {
      "key": "reedwater_ford",
      "chancePercent": 65,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "wild_boar",
          "weight": 3
        },
        {
          "key": "giant_spider",
          "weight": 2
        },
        {
          "key": "grey_wolf",
          "weight": 1
        }
      ]
    },
    {
      "key": "salt_mine",
      "chancePercent": 75,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "cave_bear",
          "weight": 3
        },
        {
          "key": "giant_spider",
          "weight": 2
        },
        {
          "key": "orc_raider",
          "weight": 1
        }
      ]
    },
    {
      "key": "sunder_peak",
      "chancePercent": 70,
      "minCount": 1,
      "maxCount": 1,
      "mobs": [
        {
          "key": "young_dragon",
          "weight": 1
        },
        {
          "key": "cave_bear",
          "weight": 2
        },
        {
          "key": "direwolf",
          "weight": 2
        }
      ]
    },
    {
      "key": "dustglass_waste",
      "chancePercent": 65,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "young_dragon",
          "weight": 1
        },
        {
          "key": "giant_spider",
          "weight": 2
        },
        {
          "key": "orc_raider",
          "weight": 2
        }
      ]
    },
    {
      "key": "pale_reach",
      "chancePercent": 60,
      "minCount": 1,
      "maxCount": 2,
      "mobs": [
        {
          "key": "direwolf",
          "weight": 2
        },
        {
          "key": "werewolf",
          "weight": 1
        },
        {
          "key": "cave_bear",
          "weight": 1
        }
      ]
    }
  ]
};
