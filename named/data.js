/* Named NPC content: importance, obligations, recruitment requirements, personal goals,
   world activities and contextual quest templates. These records extend the authored
   TownData profiles; they never replace characters, cards, journal entries or town quests.

   Named residents are world records, not collectibles. named/named.js builds one record
   per authored town NPC, keeps them out of the player journal/ledger, and gives them
   schedules, knowledge, consequences, recruitment gates and off-screen activity.
   Edited by editor.html. */
window.NamedData = {
  "settings": {
    "worldEventEveryTicks": 36,
    "maxWorldEvents": 64,
    "maxMemories": 32,
    "maxKnowledge": 48,
    "maxActiveQuestsPerNpc": 2,
    "offerCooldownTicks": 240,
    "defaultQuestChancePercent": 55,
    "contagionChancePercent": 35,
    "playerBountyRelease": 0.5
  },
  "npcs": [
    {
      "id": "mara",
      "importance": 55,
      "tier": "notable",
      "authority": 30,
      "courage": 55,
      "authorityFaction": "town",
      "recruitable": false,
      "recruitmentReason": "The Broken Wheel needs its owner.",
      "obligations": [
        "Keep the tavern open",
        "Protect her staff"
      ],
      "goals": [
        "Keep the common room full",
        "Pay off the tavern lease"
      ],
      "ambitions": [
        "Open a second rooming house near the market"
      ],
      "bountyBase": 35,
      "worldActivities": [
        "tavern_gossip",
        "market_supply"
      ]
    },
    {
      "id": "tansy",
      "importance": 35,
      "tier": "named",
      "authority": 10,
      "courage": 45,
      "authorityFaction": "town",
      "recruitable": true,
      "payment": 20,
      "requirements": [
        {
          "type": "relation",
          "value": 60
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Serve the evening crowd"
      ],
      "goals": [
        "Earn enough to stop sleeping in the loft",
        "Learn to read a ledger"
      ],
      "ambitions": [
        "Run her own kitchen"
      ],
      "bountyBase": 15,
      "worldActivities": [
        "tavern_gossip",
        "market_supply"
      ]
    },
    {
      "id": "sera",
      "importance": 65,
      "tier": "notable",
      "authority": 40,
      "courage": 50,
      "authorityFaction": "chapel",
      "recruitable": true,
      "requirements": [
        {
          "type": "relation",
          "value": 70
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "faction",
          "key": "chapel",
          "value": 15
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Keep the chapel open",
        "Treat the wounded"
      ],
      "goals": [
        "Restock the chapel's medicine",
        "Find another pair of steady hands"
      ],
      "ambitions": [
        "Build a proper infirmary beside the chapel"
      ],
      "bountyBase": 40,
      "worldActivities": [
        "chapel_treatment",
        "market_supply"
      ]
    },
    {
      "id": "edric",
      "importance": 90,
      "tier": "major",
      "authority": 95,
      "courage": 65,
      "authorityFaction": "town_guard",
      "recruitable": false,
      "recruitmentReason": "The village depends on its mayor.",
      "obligations": [
        "Hold court",
        "Balance the village levy",
        "Answer to the castle"
      ],
      "goals": [
        "Keep Greywatch out of the castle's quarrels",
        "Clear the bandit roads"
      ],
      "ambitions": [
        "Secure a permanent watch garrison for the square"
      ],
      "bountyBase": 120,
      "worldActivities": [
        "mayor_hears_petition",
        "mayor_meets_guild",
        "market_supply"
      ]
    },
    {
      "id": "garrick",
      "importance": 70,
      "tier": "notable",
      "authority": 70,
      "courage": 70,
      "authorityFaction": "guild",
      "recruitable": false,
      "recruitmentReason": "The Hunter's Guild will not run itself.",
      "obligations": [
        "Keep the guild contracts filled",
        "Guard the wood roads"
      ],
      "goals": [
        "Break the goblin raiding bands",
        "Find why the beasts are restless"
      ],
      "ambitions": [
        "Turn the guild into a chartered company"
      ],
      "bountyBase": 55,
      "worldActivities": [
        "guild_patrol",
        "mayor_meets_guild"
      ]
    },
    {
      "id": "kaldra",
      "importance": 55,
      "tier": "notable",
      "authority": 35,
      "courage": 60,
      "authorityFaction": "forge",
      "recruitable": true,
      "payment": 30,
      "requirements": [
        {
          "type": "relation",
          "value": 65
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "faction",
          "key": "forge",
          "value": 15
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Keep the forge hot",
        "Fill the village's orders"
      ],
      "goals": [
        "Find a reliable ore seam",
        "Train an apprentice"
      ],
      "ambitions": [
        "Forge a blade worth naming"
      ],
      "bountyBase": 35,
      "worldActivities": [
        "forge_work",
        "market_supply"
      ]
    },
    {
      "id": "mira",
      "importance": 65,
      "tier": "notable",
      "authority": 45,
      "courage": 50,
      "authorityFaction": "market",
      "recruitable": true,
      "payment": 50,
      "requirements": [
        {
          "type": "relation",
          "value": 65
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "faction",
          "key": "market",
          "value": 15
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Keep the market ledger",
        "Guarantee the caravan stalls"
      ],
      "goals": [
        "Secure the next caravan",
        "Find who is undercutting the stalls"
      ],
      "ambitions": [
        "Own the market lease outright"
      ],
      "bountyBase": 45,
      "worldActivities": [
        "market_deal",
        "market_supply",
        "mayor_hears_petition"
      ]
    },
    {
      "id": "pip",
      "importance": 20,
      "tier": "named",
      "authority": 5,
      "courage": 30,
      "authorityFaction": "town",
      "recruitable": true,
      "payment": 5,
      "requirements": [
        {
          "type": "relation",
          "value": 50
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Mind the stable"
      ],
      "goals": [
        "Learn to ride",
        "Save for a proper winter coat"
      ],
      "ambitions": [
        "Become a caravan outrider"
      ],
      "bountyBase": 5,
      "worldActivities": [
        "stable_work",
        "tavern_gossip"
      ]
    },
    {
      "id": "nell",
      "importance": 45,
      "tier": "named",
      "authority": 25,
      "courage": 65,
      "authorityFaction": "outlaws",
      "recruitable": true,
      "payment": 30,
      "requirements": [
        {
          "type": "relation",
          "value": 55
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Keep the lanes quiet",
        "Pay her informants"
      ],
      "goals": [
        "Find who is paying the gutter rats",
        "Keep the tunnels closed"
      ],
      "ambitions": [
        "Own the backstreets outright"
      ],
      "bountyBase": 30,
      "worldActivities": [
        "backstreet_deal",
        "tavern_gossip"
      ]
    },
    {
      "id": "halvard",
      "importance": 50,
      "tier": "named",
      "authority": 35,
      "courage": 60,
      "authorityFaction": "road",
      "recruitable": true,
      "payment": 40,
      "requirements": [
        {
          "type": "relation",
          "value": 65
        },
        {
          "type": "favor",
          "value": 1
        },
        {
          "type": "notHostile"
        }
      ],
      "obligations": [
        "Bring the caravan through",
        "Keep the waystone route open"
      ],
      "goals": [
        "Find a reliable scout",
        "Replace the lost wagon"
      ],
      "ambitions": [
        "Build a waystation at the ford"
      ],
      "bountyBase": 35,
      "worldActivities": [
        "road_scout",
        "market_deal"
      ]
    }
  ],
  "quests": [
    {
      "id": "mayor_bandit_patrol",
      "npcIds": [
        "edric"
      ],
      "roles": [
        "Mayor"
      ],
      "triggers": [
        "talk",
        "incident"
      ],
      "name": "A Show of Force",
      "summary": "Mayor Vane wants the backstreet bandits reminded that Greywatch still has teeth.",
      "chancePercent": 60,
      "cooldownTicks": 360,
      "expiresTicks": 720,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "bandits",
          "type": "kill",
          "source": "backstreets",
          "count": 2,
          "label": "Defeat 2 backstreet bandits"
        }
      ],
      "rewards": {
        "gold": 40,
        "reputation": 2,
        "faction": {
          "key": "town",
          "amount": 2
        },
        "skill": {
          "key": "stewardship",
          "points": 4
        }
      },
      "readyText": "Edric listens to the report and nods once. 'Good. Let the lane keep its quiet.'"
    },
    {
      "id": "mayor_missing_supplies",
      "npcIds": [
        "edric"
      ],
      "roles": [
        "Mayor"
      ],
      "triggers": [
        "talk",
        "visit"
      ],
      "name": "The Missing Levy",
      "summary": "Mayor Vane needs the road levy accounted for before the council meets.",
      "chancePercent": 50,
      "cooldownTicks": 300,
      "expiresTicks": 600,
      "minRelation": 5,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "halvard",
          "type": "talk",
          "npc": "halvard",
          "topic": "road",
          "count": 1,
          "label": "Ask Halvard about the road levy"
        }
      ],
      "rewards": {
        "gold": 25,
        "reputation": 1,
        "faction": {
          "key": "town",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 5
        }
      },
      "readyText": "Edric checks the figure against his ledger. 'That will answer the council.'"
    },
    {
      "id": "mayor_market_dispute",
      "npcIds": [
        "edric"
      ],
      "roles": [
        "Mayor"
      ],
      "triggers": [
        "talk"
      ],
      "name": "A Market Dispute",
      "summary": "Mayor Vane wants an outside account of the market dispute before he rules on it.",
      "chancePercent": 40,
      "cooldownTicks": 360,
      "expiresTicks": 480,
      "minRelation": 10,
      "conditions": [
        {
          "type": "notHostile"
        },
        {
          "type": "faction",
          "key": "town",
          "value": 5
        }
      ],
      "objectives": [
        {
          "key": "mira",
          "type": "talk",
          "npc": "mira",
          "topic": "market",
          "count": 1,
          "label": "Ask Mira about the market dispute"
        }
      ],
      "rewards": {
        "gold": 22,
        "reputation": 2,
        "faction": {
          "key": "town",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 4
        }
      },
      "readyText": "Edric sets down the note. 'Good. I can rule on facts instead of rumours.'"
    },
    {
      "id": "mira_stolen_goods",
      "npcIds": [
        "mira"
      ],
      "roles": [
        "Market-Wife",
        "Merchant"
      ],
      "triggers": [
        "talk",
        "incident"
      ],
      "name": "Stolen Merchandise",
      "summary": "Mira wants the cutthroats who took her goods convinced to steal elsewhere.",
      "chancePercent": 55,
      "cooldownTicks": 300,
      "expiresTicks": 600,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "thieves",
          "type": "kill",
          "source": "backstreets",
          "count": 1,
          "label": "Defeat a backstreet thief"
        }
      ],
      "rewards": {
        "gold": 26,
        "reputation": 1,
        "faction": {
          "key": "market",
          "amount": 2
        },
        "skill": {
          "key": "stewardship",
          "points": 4
        }
      },
      "readyText": "Mira counts the recovered stock. 'Good. The next thief will hear about this.'"
    },
    {
      "id": "mira_secure_route",
      "npcIds": [
        "mira"
      ],
      "roles": [
        "Market-Wife",
        "Merchant"
      ],
      "triggers": [
        "talk",
        "visit"
      ],
      "name": "A Word on the Road",
      "summary": "Mira wants to know whether the caravan road is worth insuring this season.",
      "chancePercent": 45,
      "cooldownTicks": 300,
      "expiresTicks": 540,
      "minRelation": 10,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "halvard",
          "type": "talk",
          "npc": "halvard",
          "topic": "caravan",
          "count": 1,
          "label": "Ask Halvard about the caravan road"
        }
      ],
      "rewards": {
        "gold": 24,
        "reputation": 1,
        "faction": {
          "key": "market",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 5
        }
      },
      "readyText": "Mira writes the figure down. 'Then the stall fee stays where it is.'"
    },
    {
      "id": "mira_rare_goods",
      "npcIds": [
        "mira"
      ],
      "roles": [
        "Market-Wife",
        "Merchant"
      ],
      "triggers": [
        "talk"
      ],
      "name": "Silverleaf for the Stall",
      "summary": "Mira has a buyer for silverleaf but no stock.",
      "chancePercent": 35,
      "cooldownTicks": 360,
      "expiresTicks": 720,
      "minRelation": 15,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "silverleaf",
          "type": "item",
          "item": "silverleaf",
          "count": 2,
          "label": "Bring Mira 2 silverleaf"
        }
      ],
      "rewards": {
        "gold": 30,
        "reputation": 1,
        "faction": {
          "key": "market",
          "amount": 1
        },
        "skill": {
          "key": "foraging",
          "points": 4
        }
      },
      "readyText": "Mira turns the leaves over. 'Good colour. My buyer will pay for these.'"
    },
    {
      "id": "sera_herb_supply",
      "npcIds": [
        "sera"
      ],
      "roles": [
        "Healer"
      ],
      "triggers": [
        "talk",
        "visit"
      ],
      "name": "Chapel Medicine",
      "summary": "Sera is short of silverleaf and will not turn away the next fever.",
      "chancePercent": 55,
      "cooldownTicks": 300,
      "expiresTicks": 600,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "silverleaf",
          "type": "item",
          "item": "silverleaf",
          "count": 2,
          "label": "Bring Sera 2 silverleaf"
        }
      ],
      "rewards": {
        "gold": 18,
        "reputation": 2,
        "faction": {
          "key": "chapel",
          "amount": 2
        },
        "skill": {
          "key": "foraging",
          "points": 4
        }
      },
      "readyText": "Sera sets the leaves beside the clean linen. 'Good. This will keep the fever off the lane.'"
    },
    {
      "id": "sera_lane_rounds",
      "npcIds": [
        "sera"
      ],
      "roles": [
        "Healer"
      ],
      "triggers": [
        "talk",
        "incident"
      ],
      "name": "The Backstreet Rounds",
      "summary": "Sera wants someone to check on the sick in the backstreets without starting a fight.",
      "chancePercent": 45,
      "cooldownTicks": 360,
      "expiresTicks": 540,
      "minRelation": 10,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "backstreets",
          "type": "visit",
          "site": "greywatch_backstreets",
          "count": 1,
          "label": "Visit the backstreets for Sera"
        }
      ],
      "rewards": {
        "gold": 16,
        "reputation": 2,
        "faction": {
          "key": "chapel",
          "amount": 1
        },
        "skill": {
          "key": "foraging",
          "points": 3
        }
      },
      "readyText": "Sera listens to every name. 'Then they are still breathing. That is enough for tonight.'"
    },
    {
      "id": "tansy_market_run",
      "npcIds": [
        "tansy"
      ],
      "roles": [
        "Tavern Maid"
      ],
      "triggers": [
        "talk"
      ],
      "name": "The Market Run",
      "summary": "Tansy cannot leave the common room long enough to check the market prices.",
      "chancePercent": 55,
      "cooldownTicks": 240,
      "expiresTicks": 480,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "market",
          "type": "visit",
          "site": "greywatch_market",
          "count": 1,
          "label": "Visit the market for Tansy"
        }
      ],
      "rewards": {
        "gold": 10,
        "reputation": 1,
        "faction": {
          "key": "town",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 3
        }
      },
      "readyText": "Tansy counts the coin twice. 'Good. Mara will not have to scold the butcher.'"
    },
    {
      "id": "tansy_room_rumour",
      "npcIds": [
        "tansy"
      ],
      "roles": [
        "Tavern Maid"
      ],
      "triggers": [
        "talk"
      ],
      "name": "A Word from the Stable",
      "summary": "Tansy heard something from the stable and wants a second pair of ears on it.",
      "chancePercent": 45,
      "cooldownTicks": 300,
      "expiresTicks": 480,
      "minRelation": 10,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "pip",
          "type": "talk",
          "npc": "pip",
          "topic": "rumours",
          "count": 1,
          "label": "Ask Pip about the stable rumour"
        }
      ],
      "rewards": {
        "gold": 12,
        "reputation": 1,
        "faction": {
          "key": "town",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 3
        }
      },
      "readyText": "Tansy listens, then laughs. 'So it was a goat. Of course it was a goat.'"
    },
    {
      "id": "garrick_beast_cull",
      "npcIds": [
        "garrick"
      ],
      "roles": [
        "Guildmaster"
      ],
      "triggers": [
        "talk",
        "incident"
      ],
      "name": "The Restless Wood",
      "summary": "Garrick wants the wolves near the road thinned before they take a carter.",
      "chancePercent": 50,
      "cooldownTicks": 360,
      "expiresTicks": 720,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "wolves",
          "type": "kill",
          "race": "wolf",
          "source": "mob",
          "site": "whispering_wood",
          "count": 2,
          "label": "Defeat 2 wolves in Whispering Wood"
        }
      ],
      "rewards": {
        "gold": 28,
        "reputation": 1,
        "faction": {
          "key": "guild",
          "amount": 2
        },
        "skill": {
          "key": "hunting",
          "points": 6
        }
      },
      "readyText": "Garrick looks at the pelts and grunts. 'Good. The road can breathe.'"
    },
    {
      "id": "kaldra_ore_order",
      "npcIds": [
        "kaldra"
      ],
      "roles": [
        "Blacksmith"
      ],
      "triggers": [
        "talk"
      ],
      "name": "Bar Stock",
      "summary": "Kaldra needs iron ore before the forge goes cold.",
      "chancePercent": 55,
      "cooldownTicks": 300,
      "expiresTicks": 600,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "ore",
          "type": "item",
          "item": "iron_ore",
          "count": 2,
          "label": "Bring Kaldra 2 iron ore"
        }
      ],
      "rewards": {
        "gold": 24,
        "reputation": 1,
        "faction": {
          "key": "forge",
          "amount": 2
        },
        "skill": {
          "key": "smithing",
          "points": 5
        }
      },
      "readyText": "Kaldra tests the ore against the anvil. 'This will do.'"
    },
    {
      "id": "nell_quiet_word",
      "npcIds": [
        "nell"
      ],
      "roles": [
        "Backstreet Fixer"
      ],
      "triggers": [
        "talk"
      ],
      "name": "A Quiet Word",
      "summary": "Nell wants a message carried to the guild without the lanes hearing it.",
      "chancePercent": 45,
      "cooldownTicks": 360,
      "expiresTicks": 540,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "garrick",
          "type": "talk",
          "npc": "garrick",
          "topic": "tunnels",
          "count": 1,
          "label": "Ask Garrick about the old tunnels"
        }
      ],
      "rewards": {
        "gold": 15,
        "reputation": 1,
        "faction": {
          "key": "outlaws",
          "amount": 1
        },
        "skill": {
          "key": "stewardship",
          "points": 3
        }
      },
      "readyText": "Nell listens, then smiles without warmth. 'Good. A word is worth more than a knife.'"
    },
    {
      "id": "halvard_waystone",
      "npcIds": [
        "halvard"
      ],
      "roles": [
        "Caravan Master"
      ],
      "triggers": [
        "talk"
      ],
      "name": "The Waystone Watch",
      "summary": "Halvard wants the old watchtower checked before he commits another wagon.",
      "chancePercent": 50,
      "cooldownTicks": 360,
      "expiresTicks": 600,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "tower",
          "type": "visit",
          "site": "old_watchtower",
          "count": 1,
          "label": "Scout the Old Watchtower for Halvard"
        }
      ],
      "rewards": {
        "gold": 22,
        "reputation": 1,
        "faction": {
          "key": "road",
          "amount": 1
        },
        "skill": {
          "key": "hunting",
          "points": 4
        }
      },
      "readyText": "Halvard marks the tower on his map. 'Then the next wagon goes out at dawn.'"
    },
    {
      "id": "pip_stable_supplies",
      "npcIds": [
        "pip"
      ],
      "roles": [
        "Stablehand"
      ],
      "triggers": [
        "talk"
      ],
      "name": "Reed for the Stalls",
      "summary": "Pip needs marsh reed for dry bedding before the next cold night.",
      "chancePercent": 55,
      "cooldownTicks": 240,
      "expiresTicks": 480,
      "minRelation": 0,
      "conditions": [
        {
          "type": "notHostile"
        }
      ],
      "objectives": [
        {
          "key": "reed",
          "type": "item",
          "item": "marsh_reed",
          "count": 2,
          "label": "Bring Pip 2 marsh reed"
        }
      ],
      "rewards": {
        "gold": 8,
        "reputation": 1,
        "faction": {
          "key": "town",
          "amount": 1
        },
        "skill": {
          "key": "animal_handling",
          "points": 2
        }
      },
      "readyText": "Pip spreads the reed across the stalls. 'This will do. The horses will stop complaining.'"
    }
  ],
  "worldActivities": [
    {
      "id": "mayor_hears_petition",
      "npcIds": [
        "edric"
      ],
      "roles": [
        "Mayor"
      ],
      "weight": 3,
      "text": "{name} heard a dispute over the market levy and ruled in the council's favour.",
      "with": "mira",
      "kind": "civic"
    },
    {
      "id": "mayor_meets_guild",
      "npcIds": [
        "edric"
      ],
      "roles": [
        "Mayor"
      ],
      "weight": 2,
      "text": "{name} met with Garrick Thorne about the road patrols.",
      "with": "garrick",
      "kind": "civic"
    },
    {
      "id": "guild_patrol",
      "npcIds": [
        "garrick"
      ],
      "roles": [
        "Guildmaster"
      ],
      "weight": 3,
      "text": "{name} sent a guild patrol into Whispering Wood.",
      "with": "edric",
      "kind": "faction"
    },
    {
      "id": "tavern_gossip",
      "npcIds": [
        "mara",
        "tansy"
      ],
      "roles": [
        "Tavern Owner",
        "Tavern Maid"
      ],
      "weight": 3,
      "text": "{name} heard a fresh rumour in the common room and traded it for a cup.",
      "with": "pip",
      "kind": "social"
    },
    {
      "id": "chapel_treatment",
      "npcIds": [
        "sera"
      ],
      "roles": [
        "Healer"
      ],
      "weight": 3,
      "text": "{name} treated a carter's infected hand and refused payment.",
      "with": "tansy",
      "kind": "care"
    },
    {
      "id": "forge_work",
      "npcIds": [
        "kaldra"
      ],
      "roles": [
        "Blacksmith"
      ],
      "weight": 2,
      "text": "{name} worked the forge late to finish a watch contract.",
      "with": "garrick",
      "kind": "work"
    },
    {
      "id": "market_deal",
      "npcIds": [
        "mira",
        "halvard"
      ],
      "roles": [
        "Market-Wife",
        "Caravan Master"
      ],
      "weight": 3,
      "text": "{name} struck a supply bargain for the next caravan.",
      "with": "halvard",
      "kind": "trade"
    },
    {
      "id": "market_supply",
      "npcIds": [
        "mira",
        "mara",
        "sera",
        "kaldra"
      ],
      "roles": [
        "Market-Wife",
        "Tavern Owner",
        "Healer",
        "Blacksmith"
      ],
      "weight": 2,
      "text": "{name} bought supplies before the market closed.",
      "with": "mira",
      "kind": "trade"
    },
    {
      "id": "backstreet_deal",
      "npcIds": [
        "nell"
      ],
      "roles": [
        "Backstreet Fixer"
      ],
      "weight": 2,
      "text": "{name} settled a debt in the backstreets without drawing a knife.",
      "with": "mara",
      "kind": "criminal"
    },
    {
      "id": "road_scout",
      "npcIds": [
        "halvard"
      ],
      "roles": [
        "Caravan Master"
      ],
      "weight": 2,
      "text": "{name} walked the road to the waystone and back.",
      "with": "garrick",
      "kind": "travel"
    },
    {
      "id": "stable_work",
      "npcIds": [
        "pip"
      ],
      "roles": [
        "Stablehand"
      ],
      "weight": 2,
      "text": "{name} mucked out the stalls and found a loose shoe before it cost a horse.",
      "with": "mara",
      "kind": "work"
    }
  ]
};
