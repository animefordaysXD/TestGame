/* Event content. Each event has one or more choices, optional requirements and checks,
   and outcomes that apply through the normal character/item/gold/reputation APIs.
   125 events ship in this batch across travel, forest, road, town, marsh, camp and aftermath.
   Keep this file strict JSON inside window.EventData.    Edited by editor.html. */
window.EventData = {
  "settings": {
    "locationChancePercent": 26,
    "actionChancePercent": 18,
    "aftermathChancePercent": 20,
    "maxHistory": 60
  },
  "events": [
    {
      "id": "forest_wolf_pack",
      "title": "The Wolf Pack",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 3,
      "cooldownTicks": 80,
      "text": "A grey shape slips between the trunks. Then another. The pack has been following you for longer than you want to admit, and now it is close enough that you can hear its breathing.",
      "choices": [
        {
          "id": "run",
          "label": "Run for the treeline",
          "check": {
            "stat": "dex",
            "dc": 12
          },
          "success": {
            "text": "You break clear before the circle closes. Branches whip your face, but the wolves do not follow.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -1
              }
            ]
          },
          "failure": {
            "text": "A root catches your boot. You go down hard, and the pack closes before you find your feet.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -9
              }
            ]
          }
        },
        {
          "id": "stand",
          "label": "Stand and fight",
          "outcome": {
            "text": "You put your back to an old oak and make them pay for every step. When it is over, the pack is gone and your hands are shaking.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -6
              }
            ],
            "items": [
              {
                "key": "wolf_pelt",
                "amount": 1
              },
              {
                "key": "wolf_fang",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "offer",
          "label": "Offer food",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You toss a handful of trail food into the leaves. The pack takes it and melts back into the trees.",
            "gold": -1,
            "flags": [
              "wolf_pack_fed"
            ]
          }
        }
      ]
    },
    {
      "id": "forest_herb_cache",
      "title": "A Sheltered Hollow",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 50,
      "text": "Beneath a fallen trunk, the air is dry and the ground is thick with clean-smelling herbs. Someone may have gathered here before; the hollow feels almost cared for.",
      "choices": [
        {
          "id": "harvest",
          "label": "Harvest the useful plants",
          "outcome": {
            "text": "You take only what you need and leave the roots to grow back.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "rest",
          "label": "Rest in the hollow",
          "outcome": {
            "text": "You sit for a while with your back against the trunk. The forest is quiet enough to think.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Leave it untouched",
          "outcome": {
            "text": "You mark the hollow in your memory and move on.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        }
      ]
    },
    {
      "id": "forest_old_shrine",
      "title": "A Moss-Grown Shrine",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 90,
      "text": "A stone shrine stands off the path, half-buried in moss. The carved face has worn away, but the bowl at its feet is still dry and waiting.",
      "choices": [
        {
          "id": "pray",
          "label": "Kneel and pray",
          "outcome": {
            "text": "You kneel. The forest holds its breath, and something in your chest loosens.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 8
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "desecrate",
          "label": "Search the shrine",
          "outcome": {
            "text": "You pry at the loose stones. There is a handful of old coins beneath, and the feeling of being watched follows you for the rest of the day.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ],
            "gold": 4,
            "flags": [
              "desecrated_forest_shrine"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You leave two coins in the bowl. It is not much, but it is something.",
            "gold": -2,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        }
      ]
    },
    {
      "id": "road_burned_cart",
      "title": "A Burned Cart",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 3,
      "cooldownTicks": 70,
      "text": "A cart lies on its side beside the road, its canvas burned away and one wheel still turning slowly in the wind. There is no driver in sight.",
      "choices": [
        {
          "id": "search",
          "label": "Search the wreck",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a wrapped bundle beneath the axle: clean linen and a stoppered clay jar.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              },
              {
                "key": "healing_draught",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The axle shifts as you reach under it. You wrench your shoulder and come away with nothing but soot.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "track",
          "label": "Look for the driver",
          "outcome": {
            "text": "You follow the tracks a short way. They end at the treeline, and whoever made them was moving fast.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "flags": [
              "burned_cart_tracks"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Leave the road",
          "outcome": {
            "text": "You give the cart a wide berth. Whatever happened here is not your business.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "road_deserter",
      "title": "A Deserter in the Ditch",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "once": true,
      "cooldownTicks": 90,
      "text": "A man in a torn tabard sits in the ditch with his head in his hands. A army-issue spear lies beside him, and he does not reach for it when he sees you.",
      "choices": [
        {
          "id": "help",
          "label": "Give him two coins",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "He takes the coins without meeting your eyes. 'I won't forget it,' he says, and means it.",
            "gold": -2,
            "reputation": 3,
            "flags": [
              "helped_deserter"
            ]
          }
        },
        {
          "id": "question",
          "label": "Ask what happened",
          "outcome": {
            "text": "He talks for a while about a battle he did not want to fight. You learn more about the road than you expected.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              },
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "flags": [
              "heard_deserter_story"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Keep walking",
          "outcome": {
            "text": "You leave him to the ditch and the crows.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "road_wayside_shrine",
      "title": "A Wayside Shrine",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 80,
      "text": "A small shrine stands at the bend, its stone worn smooth by generations of hands. A faded ribbon is tied around its neck.",
      "choices": [
        {
          "id": "pray",
          "label": "Pause and pray",
          "outcome": {
            "text": "You rest your hand on the stone and take a breath. The road feels a little less long.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 5
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "offering",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin and a private promise.",
            "gold": -1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "flags": [
              "road_shrine_offering"
            ]
          }
        },
        {
          "id": "pass",
          "label": "Pass by",
          "outcome": {
            "text": "You do not stop. The ribbon stirs as you go.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "town_beggar",
      "title": "A Beggar at the Gate",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 3,
      "cooldownTicks": 60,
      "text": "A thin old woman sits against the gatepost with a chipped bowl in her lap. She does not beg loudly. She simply watches everyone who passes.",
      "choices": [
        {
          "id": "give",
          "label": "Give her two coins",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "She takes the coins and nods once. 'Ask for me if you ever need to know which way the wind blows.'",
            "gold": -2,
            "reputation": 1,
            "flags": [
              "gate_beggar_friend"
            ]
          }
        },
        {
          "id": "news",
          "label": "Ask for news",
          "outcome": {
            "text": "She tells you which merchant is cheating, which guard is sleeping, and which road has been quiet. It is a good trade.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "flags": [
              "gate_news"
            ]
          }
        },
        {
          "id": "ignore",
          "label": "Walk past",
          "outcome": {
            "text": "You keep your eyes ahead. The bowl does not move.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "town_market_brawl",
      "title": "A Brawl at the Stalls",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 3,
      "cooldownTicks": 70,
      "text": "Two carters are trading blows beside a toppled stall while a crowd shouts encouragement. A crate of turnips is taking the worst of it.",
      "choices": [
        {
          "id": "step_in",
          "label": "Step between them",
          "outcome": {
            "text": "You take a fist to the ribs for your trouble, but the carters separate. The stallholder remembers your face.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ],
            "reputation": 3,
            "flags": [
              "broke_up_market_brawl"
            ]
          }
        },
        {
          "id": "guard",
          "label": "Fetch the watch",
          "outcome": {
            "text": "The watch takes its time, but the brawl is over by the time they arrive. They nod to you on the way past.",
            "reputation": 1
          }
        },
        {
          "id": "watch",
          "label": "Watch and learn",
          "outcome": {
            "text": "You learn which of the carters fights dirty and which one is all noise.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        }
      ]
    },
    {
      "id": "town_rumour_monger",
      "title": "The Rumour Monger",
      "sources": [
        "location"
      ],
      "sites": [
        "broken_wheel"
      ],
      "weight": 2,
      "cooldownTicks": 80,
      "text": "A thin man with ink-stained fingers leans against the tavern wall and claims to know something worth hearing. His price is five coins and his smile is not reassuring.",
      "choices": [
        {
          "id": "buy",
          "label": "Pay for the rumour",
          "requires": [
            {
              "gold": 5
            }
          ],
          "outcome": {
            "text": "'The old road is being watched,' he says. 'Not by the watch. By someone who does not want caravans reaching the coast.'",
            "gold": -5,
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "road_watchers_rumour"
            ]
          }
        },
        {
          "id": "listen",
          "label": "Listen without paying",
          "outcome": {
            "text": "You catch half a sentence before he notices you listening. It is not much, but it is free.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Walk away",
          "outcome": {
            "text": "He calls after you with a cheaper price. You do not turn around.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "wood_goblin_trap",
      "title": "A Goblin Snare",
      "sources": [
        "location"
      ],
      "sites": [
        "whispering_wood"
      ],
      "weight": 3,
      "cooldownTicks": 70,
      "text": "A loop of braided sinew lies across the game trail, half-hidden under leaves. A bent sapling waits above it, taut and patient.",
      "choices": [
        {
          "id": "disarm",
          "label": "Disarm the trap",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You ease the tension off the sapling and pocket the sinew. A few copper trinkets hang from the trigger.",
            "items": [
              {
                "key": "goblin_ear",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The sapling snaps up and catches your arm. By the time you tear free, the trail has gone quiet.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -8
              }
            ]
          }
        },
        {
          "id": "spring",
          "label": "Spring it from a distance",
          "outcome": {
            "text": "You throw a stick into the trigger. The sapling whips up empty and the noise scares off whatever was watching.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              },
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Step around it",
          "outcome": {
            "text": "You mark the trap and give it a wide berth.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        }
      ]
    },
    {
      "id": "marsh_wisp",
      "title": "A Light in the Marsh",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 3,
      "cooldownTicks": 80,
      "text": "A pale light drifts over the water, too steady for a firefly and too low for a star. The marsh is silent around it.",
      "choices": [
        {
          "id": "follow",
          "label": "Follow the light",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "The light leads you around a drowned hollow and leaves you on firmer ground. You remember the path.",
            "effects": [
              {
                "stat": "int",
                "delta": 2
              }
            ],
            "flags": [
              "followed_marsh_wisp"
            ]
          },
          "failure": {
            "text": "You follow the light into water up to your waist. When it vanishes, you are alone and turned around.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -7
              }
            ]
          }
        },
        {
          "id": "ward",
          "label": "Speak a ward and turn away",
          "outcome": {
            "text": "You make the old sign and step back onto the road. The light does not follow.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Ignore it",
          "outcome": {
            "text": "You keep your eyes on the road and do not look back.",
            "effects": []
          }
        }
      ]
    },
    {
      "id": "town_tax_collector",
      "title": "The Tax Collector",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village",
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 90,
      "text": "A clerk in a clean grey coat is working his way down the street with a ledger and two bored guards. He has the look of a man who enjoys his work too much.",
      "choices": [
        {
          "id": "pay",
          "label": "Pay the gate tax",
          "requires": [
            {
              "gold": 4
            }
          ],
          "outcome": {
            "text": "He counts the coins twice, writes something in the ledger, and moves on.",
            "gold": -4,
            "effects": []
          }
        },
        {
          "id": "hide",
          "label": "Slip away through the crowd",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You are three streets away before the clerk looks up from his ledger.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "A guard catches your sleeve. The clerk adds a fine to the ledger and takes it from your purse.",
            "gold": -6,
            "reputation": -1
          }
        },
        {
          "id": "refuse",
          "label": "Refuse to pay",
          "outcome": {
            "text": "The clerk's smile thins. The guards do not move, but everyone on the street is watching now.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ],
            "reputation": -2,
            "flags": [
              "refused_tax"
            ]
          }
        }
      ]
    },
    {
      "id": "forest_charcoal_camp",
      "title": "The Charcoal Camp",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A low earth mound still breathes smoke. The charcoal burners are gone, but their tools and a half-covered shelter remain.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You uncover a dry bundle of bandages and a little coin left under a flat stone.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "The mound collapses under your boot. Hot ash sears your ankle and you limp away.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the tools",
          "outcome": {
            "text": "You take a good axe and leave the rest for the next burner.",
            "gold": 3
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "The smoke is thin and the camp is quiet. You leave it to cool."
          }
        }
      ]
    },
    {
      "id": "forest_bear_tracks",
      "title": "Bear Tracks",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Fresh prints cross the trail, each one wider than your hand. Something has been digging at a rotten stump nearby.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You track the beast to a safe distance and find a cache of honeycomb in the stump.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The bear was closer than the prints suggested. You escape with a torn cloak and a bad scrape.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -7
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Give the stump a wide berth",
          "outcome": {
            "text": "You mark the trail for other travellers and move on.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide not to find out how fresh the tracks are."
          }
        }
      ]
    },
    {
      "id": "forest_spider_webs",
      "title": "The White Web",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The trees are strung with webs thick enough to catch the light. Something wraps in the centre, too large for a fly.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You cut the bundle free. A lost satchel falls out, its straps still sound.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              },
              {
                "key": "healing_draught",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The web shivers. A pale shape drops onto your shoulder and bites before you tear it away.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Burn the web",
          "outcome": {
            "text": "The flames take the web and the nest with it. The forest smells of smoke and scorched silk.",
            "gold": 0
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You walk around the web and keep your hood up."
          }
        }
      ]
    },
    {
      "id": "forest_fey_ring",
      "title": "A Ring of Pale Mushrooms",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A perfect circle of pale mushrooms grows in the clearing. The air inside the ring is still and smells faintly of rain.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You step in, leave a small offering, and step out with your thoughts clearer than they have been in days.",
            "effects": [
              {
                "stat": "wil",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "You lose track of time inside the ring. When you come back to yourself, the sun has moved and your hands are cold.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              },
              {
                "stat": "fatigue",
                "delta": 6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take a mushroom",
          "outcome": {
            "text": "You pocket one cap and leave the ring intact.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "flags": [
              "fey_ring_touched"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step around the ring and do not look back."
          }
        }
      ]
    },
    {
      "id": "forest_wounded_hunter",
      "title": "A Wounded Hunter",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A hunter sits against a tree with a broken arrow in his thigh. His bow is beside him, and his eyes are glassy.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You cut the arrow free and bind the wound. He gives you his spare salve in thanks.",
            "items": [
              {
                "key": "healing_draught",
                "amount": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "The arrow is barbed. He passes out while you work, and you do more harm than good.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave him your bandage",
          "outcome": {
            "text": "You leave what you can and mark the trail for the guild.",
            "items": [
              {
                "key": "bandage",
                "amount": -1
              }
            ],
            "reputation": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cannot help everyone. You keep walking."
          }
        }
      ]
    },
    {
      "id": "forest_poacher_cache",
      "title": "The Poacher's Cache",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A waxed bundle hangs from a high branch, just out of reach. Snare wire and a few coins glint through the wrapping.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You bring the cache down without breaking the branch. There is coin and a spare snare.",
            "gold": 4,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The branch snaps. The cache falls into a briar patch and you bleed for every coin.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ],
            "gold": 1
          }
        },
        {
          "id": "act",
          "label": "Leave a note instead",
          "outcome": {
            "text": "You leave a warning for the poacher and take nothing.",
            "reputation": 1,
            "flags": [
              "poacher_warned"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the cache where it hangs."
          }
        }
      ]
    },
    {
      "id": "forest_hollow_tree",
      "title": "The Hollow Tree",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A storm has split an ancient tree open. Inside the hollow, someone has built a tiny shrine of bone and ribbon.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You kneel and leave a quiet word. The hollow smells of old rain and something like comfort.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 5
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You disturb the shrine and the ribbons come apart in your hands. The forest feels colder.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave a coin",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin in the hollow and step away.",
            "gold": -1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the tree to its small, private god."
          }
        }
      ]
    },
    {
      "id": "forest_smoke",
      "title": "Smoke on the Wind",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A column of smoke rises through the canopy. It is too small for a wildfire and too steady for a campfire.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a hunter's signal fire and a dry cache beside it. The hunter is long gone.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 1
          },
          "failure": {
            "text": "You push through a wall of green wood and come out coughing, eyes streaming.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Follow the trail downhill",
          "outcome": {
            "text": "The smoke leads you to a clear stream and an easier path.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You note the direction and stay on the trail."
          }
        }
      ]
    },
    {
      "id": "forest_lost_trail",
      "title": "The Trail Fades",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The path dissolves into leaf litter. Every direction looks the same, and the light is already going.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You read the moss and the slope and find the path again before dark.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You spend the evening walking in a circle. By the time you find the trail, you are exhausted.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              },
              {
                "stat": "fatigue",
                "delta": 8
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Climb for a view",
          "outcome": {
            "text": "From a ridge you spot the road and a dry place to camp.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 2
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You trust your instincts and keep walking."
          }
        }
      ]
    },
    {
      "id": "forest_antler_totem",
      "title": "The Antler Totem",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A pair of antlers is lashed to a stake, hung with feathers and old teeth. The ground beneath is packed hard by many feet.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You make the sign of respect. The forest seems to accept your presence.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You brush the totem and a hidden snare snaps at your ankle.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the teeth",
          "outcome": {
            "text": "You take a handful of teeth and leave the antlers standing.",
            "gold": 3,
            "flags": [
              "antler_totem_robbed"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the totem undisturbed."
          }
        }
      ]
    },
    {
      "id": "forest_great_stag",
      "title": "The Great Stag",
      "sources": [
        "location"
      ],
      "biomes": [
        "forest"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A white stag stands at the edge of the clearing, antlers tangled with ivy. It watches you without fear.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 13
          },
          "success": {
            "text": "You hold its gaze until it turns and walks away. Something in you settles.",
            "effects": [
              {
                "stat": "wil",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "You reach for your bow. The stag is gone before you draw, and the forest feels emptied.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You lay two coins on a flat stone. The stag dips its head once.",
            "gold": -2,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch until it disappears, then go on."
          }
        }
      ]
    },
    {
      "id": "road_caravan_ambush",
      "title": "The Broken Caravan",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A caravan has been driven off the road. One wagon still stands, its horses gone and its driver slumped against the wheel.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You pull the driver free and bind his arm. He points you to a strongbox under the seat.",
            "gold": 4,
            "reputation": 2
          },
          "failure": {
            "text": "You reach the driver too late. Something moves in the grass behind the wagon and you leave in a hurry.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Search the wagon",
          "outcome": {
            "text": "You find a crate of preserved food and a good length of rope.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You do not want to be here when whoever did this comes back."
          }
        }
      ]
    },
    {
      "id": "road_toll_keeper",
      "title": "The Toll Keeper",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A makeshift barrier blocks the road. A man with a ledger and a cudgel demands a toll for a bridge you cannot see.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find the old charter in his own ledger and shame him into letting you pass.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "His cudgel finds your shoulder before you can argue. You pay in pain and coin.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ],
            "gold": -2
          }
        },
        {
          "id": "act",
          "label": "Pay the toll",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You pay and he waves you through with a thin smile.",
            "gold": -2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You take the long way around the barrier."
          }
        }
      ]
    },
    {
      "id": "road_hanged_man",
      "title": "The Hanged Man",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A man hangs from a roadside oak, a placard around his neck. The crows have been at him, but the rope is new.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You cut him down and give him what burial the road allows. The crows keep their distance.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 2
          },
          "failure": {
            "text": "You turn the body and the rope gives way. The fall knocks the wind out of you.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Read the placard",
          "outcome": {
            "text": "It names him a traitor and a thief. The ink is barely dry.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "read_hanged_placard"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the dead to the road."
          }
        }
      ]
    },
    {
      "id": "road_refugees",
      "title": "The Refugees",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A family sits beside the road with everything they own in a handcart. The children are too quiet.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You share what you can and point them toward Greywatch. The mother presses a small charm into your hand.",
            "reputation": 3,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "You have nothing to give. The father watches you go without a word.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Give them two coins",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You give them two coins and a direction. It is not enough, but it is something.",
            "gold": -2,
            "reputation": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You pass by with your eyes on the road."
          }
        }
      ]
    },
    {
      "id": "road_cattle_drive",
      "title": "The Cattle Drive",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A herd of cattle fills the road, lowing and shoving. A tired drover shouts at you to get clear.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help turn a stray cow back to the herd. The drover shares a wedge of cheese and a warning.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ],
            "flags": [
              "cattle_road_clear"
            ]
          },
          "failure": {
            "text": "A bull takes exception to your cloak. You climb the fence with more speed than dignity.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Wait for them to pass",
          "outcome": {
            "text": "You wait on the verge until the road is clear, then walk on.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 4
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cut across the field and leave the herd behind."
          }
        }
      ]
    },
    {
      "id": "road_broken_bridge",
      "title": "The Broken Bridge",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The bridge over the stream has lost two planks. The water below is fast and brown.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a safe crossing upstream and mark it for the next traveller.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The remaining plank gives way. You hit the water hard and crawl out downstream.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Repair it with a fallen branch",
          "outcome": {
            "text": "The repair is ugly but it holds. You cross with dry boots.",
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You turn back and take the long road."
          }
        }
      ]
    },
    {
      "id": "road_patrol",
      "title": "The Watch Patrol",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Four riders in Greywatch colours block the road. Their leader asks where you have been and what you have seen.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "Your answers satisfy them. The leader marks your name as a friend of the watch.",
            "reputation": 2,
            "flags": [
              "watch_friend"
            ]
          },
          "failure": {
            "text": "They do not like your tone. One rider takes your knife and tells you to keep moving.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ],
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Share news of the road",
          "outcome": {
            "text": "They listen carefully and let you go with a nod.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step off the road and let them pass."
          }
        }
      ]
    },
    {
      "id": "road_abandoned_wagon",
      "title": "The Abandoned Wagon",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "An empty wagon sits at an angle, one wheel missing. The tracks around it are old, but the cargo bed is covered.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a tin of lamp oil and a dry blanket beneath the canvas.",
            "items": [
              {
                "key": "fire_bomb",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The wagon shifts as you climb in. The axle catches your leg and you come out limping.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Strip the good wood",
          "outcome": {
            "text": "You take what can be carried and sell the rest at the next village.",
            "gold": 3
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the wagon to the weather."
          }
        }
      ]
    },
    {
      "id": "road_graves",
      "title": "The Roadside Graves",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A row of shallow graves follows the ditch. Someone has planted wildflowers on the nearest one.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You add a stone to each cairn and say what names you can read. The road feels less lonely.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You disturb a cairn by accident. The smell drives you back to the road.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Look for a marker",
          "outcome": {
            "text": "You find a soldier's tag and pocket it. Someone may want it.",
            "gold": 2,
            "flags": [
              "found_soldier_tag"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You walk past without stopping."
          }
        }
      ]
    },
    {
      "id": "road_lightning_tree",
      "title": "The Lightning Tree",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A tree has been split from crown to root by lightning. The exposed heartwood is still warm.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You shelter in the lee of the trunk and dry out. The wood smells sharp and clean.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ]
          },
          "failure": {
            "text": "A branch gives way overhead. You escape with a cut scalp and a lesson.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take a piece of heartwood",
          "outcome": {
            "text": "The wood is light and burns well. You wrap a piece in your cloak.",
            "gold": 2,
            "flags": [
              "lightning_wood"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You give the tree a wide berth."
          }
        }
      ]
    },
    {
      "id": "road_peddler",
      "title": "The Roadside Peddler",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A peddler has spread a blanket of small goods beside the road: needles, charms, dried herbs and a very bad lute.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You spot the false bottom in his charm box and he gives you a real draught to keep quiet.",
            "items": [
              {
                "key": "healing_draught",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "His patter is better than his goods. You pay too much for a charm that does nothing.",
            "gold": -2
          }
        },
        {
          "id": "act",
          "label": "Buy a bandage",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You buy a clean bandage and a little road news.",
            "gold": -1,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You listen to his patter and move on."
          }
        }
      ]
    },
    {
      "id": "road_scavengers",
      "title": "The Scavengers",
      "sources": [
        "location"
      ],
      "biomes": [
        "grassland"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Two figures are picking over an old battlefield, turning armour and bones with the same hooked sticks.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help them lift a heavy breastplate and they share the find.",
            "gold": 3,
            "reputation": 1
          },
          "failure": {
            "text": "They mistake you for a rival and drive you off with stones.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Trade for a pelt",
          "requires": [
            {
              "item": "wolf_pelt",
              "count": 1
            }
          ],
          "outcome": {
            "text": "You trade the pelt for a handful of old coins.",
            "items": [
              {
                "key": "wolf_pelt",
                "amount": -1
              }
            ],
            "gold": 5
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them to their work."
          }
        }
      ]
    },
    {
      "id": "town_pickpocket",
      "title": "The Pickpocket",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A boy bumps into you and is gone before you can apologize. Your purse feels lighter.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You catch his wrist at the edge of the crowd and get your coin back. He looks more hungry than wicked.",
            "gold": 2,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "He vanishes into the crowd. You are left with a cut strap and a bad temper.",
            "gold": -3
          }
        },
        {
          "id": "act",
          "label": "Let him keep it",
          "outcome": {
            "text": "You let him go. A few coins are not worth a scene.",
            "gold": -2,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You check your purse and keep walking."
          }
        }
      ]
    },
    {
      "id": "town_drunk_guard",
      "title": "The Drunk Guard",
      "sources": [
        "location"
      ],
      "sites": [
        "broken_wheel"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A watchman has fallen asleep in the corner with his helmet over his face. His spear leans against the wall.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You wake him gently before his sergeant sees. He straightens up and remembers your kindness.",
            "reputation": 1,
            "flags": [
              "guard_friend"
            ]
          },
          "failure": {
            "text": "He wakes swinging. You take a mailed fist to the ribs before he recognizes you.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the spear",
          "outcome": {
            "text": "You move the spear where he will see it when he wakes. No harm done.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave him to his sleep."
          }
        }
      ]
    },
    {
      "id": "town_lost_child",
      "title": "The Lost Child",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A child stands at the edge of the square, crying without making a sound. Everyone is walking past.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find the mother at the baker's stall. She thanks you with a warm loaf and a promise.",
            "reputation": 2,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          },
          "failure": {
            "text": "You search the wrong street for too long. By the time you return, the child is gone.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Give the child a coin",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "The child takes the coin and points toward the temple. You walk them there.",
            "gold": -1,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You tell a passing guard and keep moving."
          }
        }
      ]
    },
    {
      "id": "town_funeral",
      "title": "The Funeral",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A small procession carries a covered stretcher toward the temple. The mourners are few, and the day is bright.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You join the procession for a street and help carry the stretcher. The widow nods to you at the door.",
            "reputation": 2,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You say the wrong thing at the wrong moment. The mourners close ranks and you step away.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Leave a coin for the temple",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin at the temple door and do not intrude.",
            "gold": -1,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You stand aside until the procession passes."
          }
        }
      ]
    },
    {
      "id": "town_forge_sparks",
      "title": "Sparks at the Forge",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_blacksmith"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Kaldra is wrestling a piece of hot iron while a young apprentice pumps the bellows. The apprentice is losing rhythm.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You take the bellows and keep the fire steady. Kaldra grunts something that might be thanks.",
            "reputation": 1,
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You pump too hard. A shower of sparks catches your sleeve and Kaldra curses you out of the forge.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy a bandage",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You buy a bandage and a little advice about the road.",
            "gold": -1,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch the sparks from the doorway."
          }
        }
      ]
    },
    {
      "id": "town_guild_contract",
      "title": "The Guild Board",
      "sources": [
        "location"
      ],
      "sites": [
        "hunters_guild"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A new notice is pinned to the guild board. The ink is still wet, and someone has already crossed out the reward.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You copy the details before the ink runs and spot a better paying clause in the small print.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "A guild hunter catches you reading over his shoulder and shoves you away.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Ask the guild clerk",
          "outcome": {
            "text": "The clerk explains the contract and marks your name as interested.",
            "reputation": 1,
            "flags": [
              "guild_interest"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the board to the hunters."
          }
        }
      ]
    },
    {
      "id": "town_backstreet_debt",
      "title": "The Debt Collector",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_backstreets"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A thin man is pressed against a wall by two larger men. He is promising money he clearly does not have.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You step in with a lie about the watch and the collectors back off. The thin man slips away.",
            "reputation": 2,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "One of the collectors turns on you. You take a punch and lose your footing in the mud.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Pay them to leave him",
          "requires": [
            {
              "gold": 3
            }
          ],
          "outcome": {
            "text": "You pay the debt. The thin man looks at you like he cannot decide whether to thank you.",
            "gold": -3,
            "reputation": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You keep your head down and pass by."
          }
        }
      ]
    },
    {
      "id": "town_market_day",
      "title": "Market Day",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The square is packed with stalls, animals and merchants shouting over each other. A stranger presses a flyer into your hand.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You follow the flyer to a stall selling damaged gear cheap. One piece is worth repairing.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "A cart wheel rolls over your foot in the crush. You limp out of the square.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Sell a pelt",
          "requires": [
            {
              "item": "wolf_pelt",
              "count": 1
            }
          ],
          "outcome": {
            "text": "You sell the pelt to a fur trader before the price drops.",
            "items": [
              {
                "key": "wolf_pelt",
                "amount": -1
              }
            ],
            "gold": 5
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You move through the crowd without stopping."
          }
        }
      ]
    },
    {
      "id": "town_food_stall",
      "title": "The Food Stall",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A stall sells hot pies and thin ale. The smell is better than the place has any right to be.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You spot the stallholder short-changing a customer and he gives you a free pie to keep quiet.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ],
            "gold": 1
          },
          "failure": {
            "text": "The pie is mostly gristle. You spend the afternoon regretting it.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy a pie",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You buy a pie and eat it while it is still hot.",
            "gold": -1,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You enjoy the smell and keep walking."
          }
        }
      ]
    },
    {
      "id": "town_soothsayer",
      "title": "The Soothsayer",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A woman in a patched shawl offers to read your future for a coin. Her eyes are sharp and her table is covered in bones.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "She reads the bones and tells you something true enough to be useful. She refuses your coin.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "soothsayer_reading"
            ]
          },
          "failure": {
            "text": "She tells you a pretty lie and takes your coin. You realize the trick halfway down the street.",
            "gold": -2
          }
        },
        {
          "id": "act",
          "label": "Buy a reading",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You pay for a reading. It is vague, but one line stays with you.",
            "gold": -2,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decline and she shrugs."
          }
        }
      ]
    },
    {
      "id": "town_temple_offering",
      "title": "The Temple Step",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A priest is sweeping the temple steps. The door is open, and the smell of incense drifts into the street.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help with the sweeping. The priest blesses you and gives you a small charm.",
            "reputation": 1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You track mud across the clean steps. The priest's blessing is noticeably shorter.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You leave two coins in the offering box and light a candle.",
            "gold": -2,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You bow to the priest and continue on."
          }
        }
      ]
    },
    {
      "id": "town_smith_apprentice",
      "title": "The Apprentice's Mistake",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_blacksmith"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The apprentice has quenched a blade too early. It lies in two pieces on the floor, and Kaldra is not yet back.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help him hide the evidence and restart the forge before Kaldra returns. He owes you.",
            "reputation": 1,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "Kaldra returns early. The apprentice blames you, and Kaldra believes him.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Tell Kaldra the truth",
          "outcome": {
            "text": "Kaldra sighs and sets the apprentice to cleaning. She respects your honesty.",
            "reputation": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide this is not your forge."
          }
        }
      ]
    },
    {
      "id": "town_carter_dispute",
      "title": "The Carter's Dispute",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Two carters are arguing over a broken axle and a spilled load. Their voices are rising and a crowd is forming.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find the split pin in the mud and show them both. The argument deflates.",
            "reputation": 2,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You pick the wrong side. The losing carter takes it out on your shins.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy them both a drink",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "The ale costs less than the argument. They shake hands and get back to work.",
            "gold": -2,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step around the crowd."
          }
        }
      ]
    },
    {
      "id": "town_gambling_den",
      "title": "The Back Room Game",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_backstreets"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A door behind the tannery opens onto a small room where men are playing dice for copper and promises.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You read the dice and the players well enough to leave with more than you came in with.",
            "gold": 4
          },
          "failure": {
            "text": "The dice turn against you. You leave lighter and with a fresh dislike of back rooms.",
            "gold": -4
          }
        },
        {
          "id": "act",
          "label": "Watch and learn",
          "outcome": {
            "text": "You watch the game without playing and learn who cheats.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "flags": [
              "knows_dice_cheat"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide not to sit down."
          }
        }
      ]
    },
    {
      "id": "town_watch_patrol",
      "title": "The Watch Patrol",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A watch patrol is checking doors and asking questions. Their sergeant looks tired and suspicious.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "Your answers are clean and he marks you as no trouble.",
            "reputation": 1
          },
          "failure": {
            "text": "He does not like the look of you. The patrol follows you to the end of the street.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Ask what they are looking for",
          "outcome": {
            "text": "He tells you about a thief loose in the town and asks you to keep your eyes open.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "watch_tip"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step into a doorway and let them pass."
          }
        }
      ]
    },
    {
      "id": "town_wedding",
      "title": "The Wedding",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_village"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A wedding party spills out of the temple, laughing and throwing grain. A young couple is trying to keep hold of each other.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help catch a runaway garland and the bride presses a coin into your hand.",
            "gold": 2,
            "reputation": 1
          },
          "failure": {
            "text": "You are caught in the crush and lose your footing in the grain.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Wish them well",
          "outcome": {
            "text": "You offer a blessing and they beam at you.",
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch the procession from the edge of the square."
          }
        }
      ]
    },
    {
      "id": "town_fire",
      "title": "Smoke in the Market",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A cook fire has caught a canvas awning. The stallholder is shouting and the crowd is pulling back.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help tear the burning canvas free and stamp it out. The stallholder is badly shaken but grateful.",
            "reputation": 3,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          },
          "failure": {
            "text": "The fire jumps to a crate of lamp oil. You get out with singed hands and no thanks.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Fetch water",
          "outcome": {
            "text": "You haul buckets until the fire is out. Your arms ache, but the market stands.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 6
              }
            ],
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You move clear of the crowd."
          }
        }
      ]
    },
    {
      "id": "town_tax_refugee",
      "title": "The Tax Refugee",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_backstreets"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A family is hiding in a doorway with their belongings. The tax collector is two streets away.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You point them toward the old gate and a guard who owes you a favour.",
            "reputation": 2,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "A watchman spots you talking and takes note. The family scatters.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Give them coin",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "They take the coin and disappear down an alley.",
            "gold": -2,
            "reputation": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cannot hide everyone from the collector."
          }
        }
      ]
    },
    {
      "id": "town_guild_hunter",
      "title": "The Guild Hunter",
      "sources": [
        "location"
      ],
      "sites": [
        "hunters_guild"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A hunter is cleaning a wound by the door. Her quarry got away, and she is in no mood for company.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You help her clean and bind the wound. She shares a trick for tracking in wet ground.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "She takes your help for pity and tells you to get lost.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Buy her a drink",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "The drink loosens her tongue. She tells you where the game has moved.",
            "gold": -1,
            "flags": [
              "hunter_tip"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave her to her work."
          }
        }
      ]
    },
    {
      "id": "town_tavern_song",
      "title": "The Tavern Song",
      "sources": [
        "location"
      ],
      "sites": [
        "broken_wheel"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A travelling singer has the room half-listening and half-shouting. Her song is about a battle nobody in the room remembers.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You buy her a drink and she teaches you the chorus. The room joins in.",
            "reputation": 1,
            "effects": [
              {
                "stat": "cha",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You sing the wrong verse and the room laughs you down.",
            "effects": [
              {
                "stat": "cha",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Request a song about the road",
          "outcome": {
            "text": "She sings about the old road and the caravan that never arrived. A few faces go quiet.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "heard_caravan_song"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You listen from the back of the room."
          }
        }
      ]
    },
    {
      "id": "town_locked_shop",
      "title": "The Locked Shop",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A shop is shuttered in the middle of the day. A note on the door says the owner will return tomorrow. The smell from inside says otherwise.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find the owner's apprentice and get the shop opened before anything spoils.",
            "reputation": 2,
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You force the shutter and the whole street turns to look. The watch is not impressed.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Leave a note for the watch",
          "outcome": {
            "text": "You leave a note and a witness name. The watch handles the rest.",
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide the shop is not your problem."
          }
        }
      ]
    },
    {
      "id": "marsh_sunken_shrine",
      "title": "The Sunken Shrine",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A stone head rises from the water, its features worn down to a suggestion. The water around it is clear and still.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You leave an offering on the stone. The marsh water tastes clean for the rest of the day.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 5
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You reach too far and the mud takes you to the waist. Something cold brushes your leg.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the old coins",
          "outcome": {
            "text": "You fish a handful of green coins from the water and leave quickly.",
            "gold": 3,
            "flags": [
              "robbed_marsh_shrine"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the shrine to the water."
          }
        }
      ]
    },
    {
      "id": "marsh_leeches",
      "title": "The Leech Pool",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The path crosses a shallow pool. Dark shapes writhe under the surface, waiting for something warm.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a fallen log and cross without touching the water.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You slip. By the time you reach the far bank, your legs are covered in leeches.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Burn them out",
          "outcome": {
            "text": "You set a small fire at the pool's edge. The leeches retreat and the path clears.",
            "flags": [
              "leeches_burned"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You take the long way around."
          }
        }
      ]
    },
    {
      "id": "marsh_ferryman",
      "title": "The Ferryman",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A flat-bottomed boat waits at a half-drowned jetty. The ferryman does not ask where you are going, only whether you can pay.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You trade a story for the crossing. He laughs and poles you across.",
            "effects": [
              {
                "stat": "cha",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The boat rocks and you lose your footing. You reach the far bank soaked and poorer.",
            "gold": -2,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Pay the fare",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You pay and the crossing is short and quiet.",
            "gold": -2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide to walk the long way around."
          }
        }
      ]
    },
    {
      "id": "marsh_drowned_bell",
      "title": "The Drowned Bell",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A bronze bell hangs from a leaning post, half-submerged. When the wind moves it, the sound is low and wrong.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 13
          },
          "success": {
            "text": "You cut the bell free and let it sink properly. The marsh seems to exhale.",
            "effects": [
              {
                "stat": "wil",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "The bell rings as you touch it. The sound goes through your teeth and leaves you shaking.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              },
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it hanging",
          "outcome": {
            "text": "You pass beneath the bell without touching it.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cover your ears and move on."
          }
        }
      ]
    },
    {
      "id": "marsh_fog_bank",
      "title": "The Fog Bank",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A wall of fog rolls across the path, thick enough to swallow sound. The ground ahead is invisible.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You tie a rope to a tree and follow it through. The fog leaves you on the far side.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You lose the path and spend an hour walking in circles. When the fog lifts, you are back where you started.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              },
              {
                "stat": "fatigue",
                "delta": 6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Wait it out",
          "outcome": {
            "text": "You sit with your back to a tree until the fog thins.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You turn back rather than risk the fog."
          }
        }
      ]
    },
    {
      "id": "marsh_reed_maze",
      "title": "The Reed Maze",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The path splits into a dozen channels through head-high reeds. The water is too dark to see the bottom.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You follow the fresher water and find a way through.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You take a wrong turn and step into a sinkhole. It takes all your strength to climb out.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Cut a straight path",
          "outcome": {
            "text": "You cut through the reeds until you reach open ground.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 5
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You backtrack to firmer ground."
          }
        }
      ]
    },
    {
      "id": "marsh_corpse",
      "title": "The Floating Corpse",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A body turns slowly in the brown water, caught on a root. One hand still grips a satchel strap.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You pull the satchel free. Inside are dry matches, a bandage and a letter.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "The root gives way and the body rolls toward you. You scramble back and lose your footing.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Push it downstream",
          "outcome": {
            "text": "You send the body toward the current and say what words you can.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the dead to the marsh."
          }
        }
      ]
    },
    {
      "id": "marsh_light",
      "title": "The Marsh Light",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A green light flickers over the water, too low to be a star and too steady to be a lantern.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You follow at a distance and it leads you around a drowned hollow.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You step toward it and the ground turns to water. You crawl out covered in mud.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Throw a stone",
          "outcome": {
            "text": "The light breaks apart and reforms. You leave it alone.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You keep your eyes on the path."
          }
        }
      ]
    },
    {
      "id": "marsh_old_battlefield",
      "title": "The Drowned Battlefield",
      "sources": [
        "location"
      ],
      "biomes": [
        "swamp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Rusty spearheads and bones show through the mud. The marsh has been eating this field for a long time.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a mostly intact mail shirt and a handful of old coins.",
            "gold": 4,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The mud shifts under you and something sharp opens your calf.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Say a prayer",
          "outcome": {
            "text": "You name what dead you can and leave the field quieter than you found it.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the dead to the water."
          }
        }
      ]
    },
    {
      "id": "common_cairn",
      "title": "The Road Cairn",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A cairn of flat stones stands at the bend, each one placed by a different hand.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You add a stone and feel the road a little lighter beneath your feet.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The cairn shifts as you reach for a stone. You catch your hand between two slabs.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Search the base",
          "outcome": {
            "text": "You find a coin and a scrap of oilcloth tucked beneath the lowest stone.",
            "gold": 1,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the cairn as you found it."
          }
        }
      ]
    },
    {
      "id": "common_warning",
      "title": "The Warning",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A scrap of cloth is tied to a branch, marked with a crude sign. The tracks around it are fresh.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You read the sign as a warning about the road ahead and take the safer path.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You ignore it. A snare hidden in the grass catches your ankle.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the sign down",
          "outcome": {
            "text": "You remove the warning so it cannot mislead anyone else.",
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You note the warning and keep your eyes open."
          }
        }
      ]
    },
    {
      "id": "common_dog",
      "title": "The Thin Dog",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A dog follows you at a distance, ribs showing through its coat. It stops whenever you look back.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You share a little food and it trots beside you for a mile before peeling off.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 1
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You try to catch it. It snaps and is gone before you can apologize.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it food",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a scrap behind and walk on. When you look back, it is eating.",
            "gold": -1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You let it follow."
          }
        }
      ]
    },
    {
      "id": "common_storm_shelter",
      "title": "The Storm Shelter",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A roofless shepherd's hut stands beside the road. The sky is turning the colour of old iron.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You patch the roof with turf and spend a dry hour inside.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ]
          },
          "failure": {
            "text": "The roof gives way under the first hard rain. You spend the storm under a bush.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Wait under the eaves",
          "outcome": {
            "text": "The storm passes. You are cold but dry enough to go on.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You push on before the rain."
          }
        }
      ]
    },
    {
      "id": "common_pilgrims",
      "title": "The Pilgrims",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A small group of pilgrims is walking the other way, staffs in hand and dust on their boots.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 11
          },
          "success": {
            "text": "You trade road news and a blessing. One of them gives you a pressed flower.",
            "reputation": 1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You say the wrong thing about their shrine and the conversation dies.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Walk with them a while",
          "outcome": {
            "text": "You walk a mile in silence. It is a good silence.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 2
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step aside to let them pass."
          }
        }
      ]
    },
    {
      "id": "common_milestone",
      "title": "The Broken Milestone",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A milestone lies face down in the grass, its carved numbers worn almost smooth.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You set it upright and read the distance to Greywatch. The road makes sense again.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The stone is heavier than it looks. You strain your back lifting it.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Copy the inscription",
          "outcome": {
            "text": "You copy what remains into your journal.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the stone where it lies."
          }
        }
      ]
    },
    {
      "id": "common_bee_tree",
      "title": "The Bee Tree",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A hollow tree hums with bees. Honey glints in the opening, just above head height.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "dex",
            "dc": 13
          },
          "success": {
            "text": "You smoke the bees and take a comb without being stung.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "The hive erupts. You run for the road with bees in your hair.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave the honey",
          "outcome": {
            "text": "You decide the bees have earned it.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You listen to the hive and move on."
          }
        }
      ]
    },
    {
      "id": "common_lost_child",
      "title": "The Crying Child",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A child sits at the edge of the road with a torn sleeve and no shoes. They stop crying when they see you.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find their family at a nearby farm. The father gives you a coin and a meal.",
            "gold": 2,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You search the wrong direction. By the time you return, the child is gone.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Give them your cloak",
          "outcome": {
            "text": "You wrap the child and point them toward the farm. They walk away warmer.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You tell a passing carter and keep moving."
          }
        }
      ]
    },
    {
      "id": "common_abandoned_pack",
      "title": "The Abandoned Pack",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A travel pack lies in the ditch, its straps cut. Whoever left it did not leave willingly.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a dry bandage, a flint and a few coins inside.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "The pack is booby-trapped. A needle catches your hand and you suck the wound.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it for the owner",
          "outcome": {
            "text": "You hang the pack on a post where its owner might see it.",
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the pack where it lies."
          }
        }
      ]
    },
    {
      "id": "common_raven",
      "title": "The Raven",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A raven sits on a fence post and watches you with one bright eye. It does not move as you approach.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You hold its gaze. It croaks once and flies off, and you feel oddly reassured.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You throw a stone. The raven dodges and screams at you from the next tree.",
            "effects": [
              {
                "stat": "cha",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Offer it a scrap",
          "outcome": {
            "text": "The raven takes the food and follows you for a while.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the raven to its post."
          }
        }
      ]
    },
    {
      "id": "common_stuck_traveller",
      "title": "The Stuck Traveller",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A merchant's cart is axle-deep in a rut. The driver is swearing at the ox and making no progress.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a lever and help lift the wheel free. The merchant pays you for your time.",
            "gold": 3,
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The cart shifts the wrong way and the shaft catches your shoulder.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Help for a share",
          "outcome": {
            "text": "You help for a share of the load: a few coins and a dry blanket.",
            "gold": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the driver to his ox."
          }
        }
      ]
    },
    {
      "id": "common_berries",
      "title": "The Berry Patch",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A patch of dark berries grows beside the road. Some are ripe; some are not.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 11
          },
          "success": {
            "text": "You pick only the ripe fruit and eat well.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ]
          },
          "failure": {
            "text": "You eat the wrong ones. Your stomach turns before you reach the next mile.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Fill a pouch",
          "outcome": {
            "text": "You fill a pouch for later and mark the patch in your journal.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the berries for the birds."
          }
        }
      ]
    },
    {
      "id": "common_battlefield",
      "title": "The Old Field",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The road crosses an old battlefield. The grass is green, but the ground is still uneven with trenches.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a rusted but sound knife and a handful of old coins.",
            "gold": 2,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "You step into a collapsed trench and twist your ankle.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Say a prayer",
          "outcome": {
            "text": "You say a few words for the unnamed dead.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cross quickly and do not look down."
          }
        }
      ]
    },
    {
      "id": "common_toll_bridge",
      "title": "The Toll Bridge",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A narrow bridge crosses a fast stream. A woman with a collection box stands at the near end.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You talk her into letting you cross for news of the road.",
            "effects": [
              {
                "stat": "cha",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "She will not budge. You pay or you wade, and the water is cold.",
            "gold": -2
          }
        },
        {
          "id": "act",
          "label": "Pay the toll",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You pay and cross with dry boots.",
            "gold": -2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You find a ford upstream."
          }
        }
      ]
    },
    {
      "id": "common_merchant",
      "title": "The Merchant",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A merchant with a mule and too many bags is trying to read a map upside down.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You turn the map around and point him toward Greywatch. He gives you a small commission.",
            "gold": 2,
            "reputation": 1
          },
          "failure": {
            "text": "You send him the wrong way. He realizes before he is out of sight and shouts after you.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Trade road news",
          "outcome": {
            "text": "You trade what you know for what he knows. Both of you leave better informed.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave him to his map."
          }
        }
      ]
    },
    {
      "id": "common_wounded_deer",
      "title": "The Wounded Deer",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A deer stands in the brush with an arrow in its flank. It is too weak to run.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You end its suffering quickly and take enough meat for the road.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ],
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The deer bolts and crashes through the brush. You are left with nothing but a broken arrow.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it be",
          "outcome": {
            "text": "You leave the deer to the forest.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You move on before the deer decides to run."
          }
        }
      ]
    },
    {
      "id": "common_grave",
      "title": "The Unmarked Grave",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A mound of fresh earth lies beside the road, marked only by a broken sword.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You straighten the sword and say a few words.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You dig too close and the mound collapses. The smell drives you back.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Search the sword",
          "outcome": {
            "text": "The grip is wrapped in good leather. You take it for your own.",
            "gold": 2
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the grave alone."
          }
        }
      ]
    },
    {
      "id": "common_lightning_tree",
      "title": "The Split Tree",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Lightning has opened a tree beside the road, leaving a black scar and a smell of scorched sap.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You shelter from the wind in the lee of the trunk.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          },
          "failure": {
            "text": "A dead branch drops from above and clips your shoulder.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take some charred wood",
          "outcome": {
            "text": "The charred wood is dry and burns hot. You wrap a piece for later.",
            "gold": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You give the tree room."
          }
        }
      ]
    },
    {
      "id": "common_bell",
      "title": "The Bell in the Weeds",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A bronze handbell lies half-buried in the weeds, its clapper missing.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You free the bell and find a merchant's mark on the rim. It is worth something.",
            "gold": 3
          },
          "failure": {
            "text": "The bell rings as you lift it. Something in the brush answers.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it",
          "outcome": {
            "text": "You leave the bell where it fell.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step over it and keep walking."
          }
        }
      ]
    },
    {
      "id": "common_ribbon",
      "title": "The Ribbon",
      "sources": [
        "location"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A bright ribbon is tied to a branch at eye height. It leads off the road into the trees.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You follow the ribbons to a hidden spring and a dry camp.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ]
          },
          "failure": {
            "text": "The ribbons lead you in a circle. You waste an hour and come back to the road.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the ribbon",
          "outcome": {
            "text": "You pocket the ribbon and leave the path alone.",
            "gold": 1,
            "flags": [
              "took_road_ribbon"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the ribbon to mark someone else's way."
          }
        }
      ]
    },
    {
      "id": "camp_watch",
      "title": "The Night Watch",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "You take the first watch. The fire is low and every small sound seems to come from just outside the light.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You stay awake and alert. Nothing approaches, and morning comes clear.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You doze against a tree. Something takes a bite out of your pack before dawn.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ],
            "items": [
              {
                "key": "bandage",
                "amount": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Wake the others",
          "outcome": {
            "text": "You wake the camp and share the watch. Everyone is tired, but nothing is lost.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You let the fire die and sleep uneasily."
          }
        }
      ]
    },
    {
      "id": "camp_thief",
      "title": "The Camp Thief",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A shape slips through the edge of the firelight and reaches for your pack.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "dex",
            "dc": 12
          },
          "success": {
            "text": "You catch the thief's wrist. It is a hungry child, and you let them go with a coin.",
            "reputation": 1,
            "gold": -1
          },
          "failure": {
            "text": "The thief is faster than you. Your pack is lighter by morning.",
            "gold": -3,
            "items": [
              {
                "key": "bandage",
                "amount": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Shout and chase",
          "outcome": {
            "text": "The camp wakes and the thief flees empty-handed.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You pretend not to see."
          }
        }
      ]
    },
    {
      "id": "camp_dream",
      "title": "The Dream",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "You dream of a road that keeps unspooling, and a voice calling your name from a door that is not there.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You wake with the answer to a problem you did not know you had.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              },
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You wake exhausted, the dream clinging to you like wet cloth.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 6
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Write it down",
          "outcome": {
            "text": "You write what you remember in your journal. Some of it is useful.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You let the dream fade."
          }
        }
      ]
    },
    {
      "id": "camp_cold",
      "title": "The Cold Night",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The wind turns and the fire struggles. Frost gathers on your blanket before midnight.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You rebuild the fire and wrap up warm. Morning finds you rested.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "You shiver through the night and wake stiff and slow.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              },
              {
                "stat": "fatigue",
                "delta": 5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Share blankets",
          "outcome": {
            "text": "You and your gear share what warmth there is. It is enough.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You curl up and wait for dawn."
          }
        }
      ]
    },
    {
      "id": "camp_wolf_smell",
      "title": "The Wolf Smell",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Something has marked the camp perimeter. The smell is strong and the tracks are fresh.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You move camp a hundred paces and build a better fire. Nothing comes near.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You stay put. A wolf takes a snap at the pack before you drive it off.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Set a snare",
          "outcome": {
            "text": "You set a snare and catch nothing, but the smell keeps the wolves wary.",
            "flags": [
              "camp_snare"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You trust the fire to keep them away."
          }
        }
      ]
    },
    {
      "id": "camp_wet_powder",
      "title": "Wet Supplies",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The rain has got into the food sack. Half the rations are spoiled and the rest are damp.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 11
          },
          "success": {
            "text": "You salvage what you can and dry the rest by the fire.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "You eat something that has turned. The night is long and unpleasant.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Trade for dry food",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You find a farmer willing to trade dry bread for coin.",
            "gold": -2,
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You make do with what is left."
          }
        }
      ]
    },
    {
      "id": "camp_cooking",
      "title": "The Cooking Fire",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "You have enough to make a proper meal for once. The smell draws something out of the dark.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You leave a portion at the edge of the light. Whatever it is takes the food and leaves.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 4
              }
            ],
            "flags": [
              "camp_offering"
            ]
          },
          "failure": {
            "text": "You turn your back for too long. The pot is tipped and the meal is gone.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Eat quickly",
          "outcome": {
            "text": "You eat fast and bank the fire high.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You let the fire burn down."
          }
        }
      ]
    },
    {
      "id": "camp_drill",
      "title": "The Drill",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "You spend the evening practising forms and footwork. The movements are clumsy at first, then less so.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "The drill clears your head and sharpens your hands.",
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "You push too hard and pull something in your back.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Practise with a stick",
          "outcome": {
            "text": "You work through the basics until your arms ache.",
            "effects": [
              {
                "stat": "dex",
                "delta": 1
              },
              {
                "stat": "fatigue",
                "delta": 4
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide rest is more useful."
          }
        }
      ]
    },
    {
      "id": "camp_prayer",
      "title": "The Evening Prayer",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "You lay out your gear and say the words you remember. The fire answers with a soft crack.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "The prayer settles you. The night feels less heavy.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              },
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "The words feel empty tonight. You sleep badly.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin on a flat stone and feel a little lighter.",
            "gold": -1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You sit in silence until the fire burns low."
          }
        }
      ]
    },
    {
      "id": "camp_stranger",
      "title": "The Stranger at the Fire",
      "sources": [
        "action"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A hooded stranger steps into the light and asks to share your fire. You did not hear them approach.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You keep your hand near your knife and your questions careful. They leave at dawn with a warning about the road.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "flags": [
              "stranger_warning"
            ]
          },
          "failure": {
            "text": "You wake to find your purse lighter and the stranger gone.",
            "gold": -3
          }
        },
        {
          "id": "act",
          "label": "Share the fire",
          "outcome": {
            "text": "They share a story and a little bread. In the morning they are gone.",
            "effects": [
              {
                "stat": "cha",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You tell them to move on."
          }
        }
      ]
    },
    {
      "id": "aftermath_prisoners",
      "title": "The Prisoners",
      "sources": [
        "aftermath"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Three survivors kneel in the mud with their hands bound. They are watching you decide what happens next.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You cut them loose and send them down the road. They will remember it.",
            "reputation": 2,
            "flags": [
              "released_prisoners"
            ]
          },
          "failure": {
            "text": "One of them tries to grab your knife. You put them down hard before the others run.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take their coin",
          "outcome": {
            "text": "You take what they have and leave them bound for the watch.",
            "gold": 3,
            "reputation": -1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them for someone else to deal with."
          }
        }
      ]
    },
    {
      "id": "aftermath_wounded",
      "title": "The Wounded Enemy",
      "sources": [
        "aftermath"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A wounded fighter is trying to crawl away from the field, leaving a dark trail behind them.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You bind the wound and leave them water. It is more mercy than the field usually offers.",
            "reputation": 1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "They lash out as you approach. You put them down and walk away with a bitter taste.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Search them",
          "outcome": {
            "text": "You find a few coins and a good knife.",
            "gold": 2,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them to the crows."
          }
        }
      ]
    },
    {
      "id": "aftermath_loot",
      "title": "The Loot Pile",
      "sources": [
        "aftermath"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The dead have been stripped and the loot is piled under a tree. Two scavengers are arguing over the share.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You settle the argument and take a fair share for yourself.",
            "gold": 3,
            "reputation": 1
          },
          "failure": {
            "text": "The argument turns on you. You leave with a split lip and empty hands.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take what you can carry",
          "outcome": {
            "text": "You grab a bandage and a few coins while they argue.",
            "gold": 2,
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them to their argument."
          }
        }
      ]
    },
    {
      "id": "aftermath_banner",
      "title": "The Fallen Banner",
      "sources": [
        "aftermath"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "An enemy banner lies in the mud. The pole is broken, but the cloth is still bright.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 11
          },
          "success": {
            "text": "You take the banner as proof of the fight. Someone will pay for it.",
            "gold": 4
          },
          "failure": {
            "text": "The pole cracks as you lift it and the cloth tears in your hands.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Burn it",
          "outcome": {
            "text": "You burn the banner and leave the field a little quieter.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the banner where it fell."
          }
        }
      ]
    },
    {
      "id": "aftermath_fleeing",
      "title": "The Fleeing Soldier",
      "sources": [
        "aftermath"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A soldier is running from the field without a weapon, looking over their shoulder every few steps.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You calm them enough to learn what happened. They give you a token from their pack.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "They think you are pursuing them and swing a fist before they run.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Let them go",
          "outcome": {
            "text": "You step aside and let them run.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch them disappear down the road."
          }
        }
      ]
    },
    {
      "id": "temple_candles",
      "title": "The Candle Rack",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_temple"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A rack of votive candles burns below a cracked saint. One candle is fresh; the rest are stubs.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 11
          },
          "success": {
            "text": "You light a candle and sit for a while. The chapel's silence settles something in you.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              },
              {
                "stat": "hpCurrent",
                "delta": 2
              }
            ]
          },
          "failure": {
            "text": "You knock a candle into the rack. Hot wax spatters your hand and a priest hurries over.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave a coin",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin and a quiet word.",
            "gold": -1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step back into the street and leave the candles to burn."
          }
        }
      ]
    },
    {
      "id": "temple_confession",
      "title": "The Confession",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_temple"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A priest waits behind a wooden screen. The stool on your side is worn smooth.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 12
          },
          "success": {
            "text": "You speak plainly. The priest listens without judgment and gives you a small blessing.",
            "effects": [
              {
                "stat": "wil",
                "delta": 2
              }
            ],
            "reputation": 1,
            "items": [
              {
                "key": "temple_relic",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The words come out wrong. The priest is kind, but you leave feeling more exposed than before.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave a donation",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You leave a donation and skip the confession.",
            "gold": -2,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide some things are better left unsaid."
          }
        }
      ]
    },
    {
      "id": "temple_healer",
      "title": "The Chapel Healer",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_temple"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A healer is grinding silverleaf into a paste. Her table is neat, her hands are steady, and she is almost out of clean cloth.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 11
          },
          "success": {
            "text": "You help her sort the herbs and she gives you a poultice for the road.",
            "items": [
              {
                "key": "herb_poultice",
                "amount": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You knock over a jar of powdered root. The healer sighs and sends you out.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Buy a poultice",
          "requires": [
            {
              "gold": 4
            }
          ],
          "outcome": {
            "text": "You buy a poultice and a little advice about infected wounds.",
            "gold": -4,
            "items": [
              {
                "key": "herb_poultice",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the healer to her work."
          }
        }
      ]
    },
    {
      "id": "temple_bell",
      "title": "The Cracked Bell",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_temple"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A cracked bell hangs in the chapel tower. The rope is frayed, and someone has tied a knot in it.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You free the rope and ring the bell once. The note is cracked but true.",
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "The rope snaps and the bell clangs hard enough to set your ears ringing.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave it alone",
          "outcome": {
            "text": "You leave the bell and its knot for someone with better hands.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step out before anyone comes to investigate."
          }
        }
      ]
    },
    {
      "id": "docks_cargo",
      "title": "The Cargo Crates",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_docks"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A stack of crates waits on the jetty with no dockhand in sight. The manifest is pinned under a stone.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find a crate marked as damaged and take a few useful things before the owner returns.",
            "items": [
              {
                "key": "bandage",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "The crate is heavier than it looks. It tips, splits, and spills turnips across the jetty.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Help unload",
          "outcome": {
            "text": "You help the dockhands for an hour and earn a few coins.",
            "gold": 3,
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the manifest to the dockhands."
          }
        }
      ]
    },
    {
      "id": "docks_smuggler",
      "title": "The Quiet Boat",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_docks"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A flat boat sits low in the water with no cargo visible and two men who are very interested in your boots.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You talk your way aboard and spot the false bottom. They pay you to forget what you saw.",
            "gold": 4
          },
          "failure": {
            "text": "They do not like questions. You leave with a bruised shoulder and no answers.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Report them",
          "outcome": {
            "text": "You tell the watch. The boat is gone before they arrive, but the sergeant remembers your face.",
            "reputation": 2,
            "flags": [
              "reported_smugglers"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You keep walking and do not look back."
          }
        }
      ]
    },
    {
      "id": "docks_river_child",
      "title": "The River Child",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_docks"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A child is clinging to a mooring post in the current, too frightened to shout.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "str",
            "dc": 12
          },
          "success": {
            "text": "You pull them out and carry them to the dockmaster. The mother gives you a silver charm.",
            "gold": 2,
            "reputation": 2
          },
          "failure": {
            "text": "The current takes you both under. You get the child out, but you lose your footing and a boot.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ],
            "reputation": 1
          }
        },
        {
          "id": "act",
          "label": "Throw a rope",
          "outcome": {
            "text": "You throw a rope and haul them in. It is slower, but everyone stays dry.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ],
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You shout for help and keep searching for the dockmaster."
          }
        }
      ]
    },
    {
      "id": "docks_tide",
      "title": "The Low Tide",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_docks"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The tide has pulled back and left a wreck in the mud: ribs of a boat, a rusted chain, and something wrapped in oilcloth.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You reach the wreck before the water returns and find a dry packet of herbs and a few coins.",
            "items": [
              {
                "key": "silverleaf",
                "amount": 1
              }
            ],
            "gold": 3
          },
          "failure": {
            "text": "The mud takes you to the knee. By the time you pull free, the tide is coming back.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Mark the spot",
          "outcome": {
            "text": "You mark the wreck and return with a rope and a plan.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "marked_tide_wreck"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch the water cover the wreck again."
          }
        }
      ]
    },
    {
      "id": "camp_story",
      "title": "The Fire Story",
      "sources": [
        "location"
      ],
      "sites": [
        "wanderers_camp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A circle of travellers has gathered around a cook fire. One of them is telling a story about the old road.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You add a detail that makes the story better. The circle laughs and shares their food.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You spoil the ending. The storyteller glares and the circle moves on.",
            "effects": [
              {
                "stat": "cha",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Listen and learn",
          "outcome": {
            "text": "You listen without speaking and pick up a useful detail about the road.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "heard_road_story"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You find your own fire at the edge of camp."
          }
        }
      ]
    },
    {
      "id": "camp_dice",
      "title": "Dice by the Fire",
      "sources": [
        "location"
      ],
      "sites": [
        "wanderers_camp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A blanket has been spread for dice. The stakes are small, but the players are watching each other carefully.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You read the dice and leave the game a little richer.",
            "gold": 4
          },
          "failure": {
            "text": "The dice turn against you. You pay what you owe and step away.",
            "gold": -3
          }
        },
        {
          "id": "act",
          "label": "Watch the players",
          "outcome": {
            "text": "You watch long enough to learn who cheats and who is simply unlucky.",
            "effects": [
              {
                "stat": "cun",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide not to join."
          }
        }
      ]
    },
    {
      "id": "camp_hunters",
      "title": "The Hunter's Fire",
      "sources": [
        "location"
      ],
      "sites": [
        "wanderers_camp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Two hunters are skinning a deer and arguing about the best trail into the wood. Their packs are full of pelts.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You settle the argument with a detail from your own travels. They share a cut of meat and a trail.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": 3
              }
            ],
            "flags": [
              "hunter_trail"
            ]
          },
          "failure": {
            "text": "They do not want advice from a stranger. The argument continues without you.",
            "effects": [
              {
                "stat": "cha",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Trade for a pelt",
          "requires": [
            {
              "gold": 3
            }
          ],
          "outcome": {
            "text": "You buy a pelt at a fair price and a little goodwill.",
            "gold": -3,
            "items": [
              {
                "key": "wolf_pelt",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them to their argument."
          }
        }
      ]
    },
    {
      "id": "camp_deserter",
      "title": "The Camp Deserter",
      "sources": [
        "location"
      ],
      "sites": [
        "wanderers_camp"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A man in a cut-down uniform sits apart from the other travellers. He keeps his hands in his lap and his eyes on the road.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "He tells you which patrols are looking for him and why. The information is worth more than coin.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "deserter_news"
            ]
          },
          "failure": {
            "text": "He decides you are a threat and disappears before dawn.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Share your fire",
          "outcome": {
            "text": "You share the fire without asking questions. In the morning he is gone, but your pack is lighter by a coin.",
            "gold": -1,
            "reputation": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave him to his silence."
          }
        }
      ]
    },
    {
      "id": "tower_signal",
      "title": "The Signal Fire",
      "sources": [
        "location"
      ],
      "sites": [
        "old_watchtower"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A ring of blackened stones marks the old signal fire. A rusted brazier still stands at the centre, half full of ash.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You find dry wood and a flint in the brazier's base and get a signal fire burning.",
            "effects": [
              {
                "stat": "int",
                "delta": 1
              }
            ],
            "flags": [
              "tower_signal_lit"
            ]
          },
          "failure": {
            "text": "The wood is damp and the flint sparks into your hand. The fire refuses to catch.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the flint",
          "outcome": {
            "text": "You pocket the flint and leave the brazier cold.",
            "gold": 1,
            "flags": [
              "tower_flint"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the tower to its birds."
          }
        }
      ]
    },
    {
      "id": "tower_nest",
      "title": "The Tower Nest",
      "sources": [
        "location"
      ],
      "sites": [
        "old_watchtower"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A nest of sticks and old cloth sits on a broken beam above the stair. Something glints among the twigs.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "dex",
            "dc": 12
          },
          "success": {
            "text": "You climb carefully and bring down a rusted key and a few coins.",
            "items": [
              {
                "key": "tower_key",
                "amount": 1
              }
            ],
            "gold": 2
          },
          "failure": {
            "text": "The beam shifts under your weight. You drop hard onto the stair and see stars.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Poke it with a stick",
          "outcome": {
            "text": "The nest falls apart in a shower of twigs. You find a coin and no key.",
            "gold": 1
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the nest where it is."
          }
        }
      ]
    },
    {
      "id": "tower_bandits",
      "title": "The Tower Squatters",
      "sources": [
        "location"
      ],
      "sites": [
        "old_watchtower"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Smoke rises from a lower window. Someone has moved into the tower, and they have posted a lookout.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You circle the tower and find their cache before they spot you: coin, a knife and a handful of ore.",
            "gold": 3,
            "items": [
              {
                "key": "iron_ore",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The lookout sees you. You leave before the rest come down the stair.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Shout a warning",
          "outcome": {
            "text": "You shout that the watch is coming. The squatters scatter, leaving the tower empty.",
            "reputation": 1,
            "flags": [
              "tower_cleared"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide not to climb into someone else's home."
          }
        }
      ]
    },
    {
      "id": "tower_ghost",
      "title": "The Tower Ghost",
      "sources": [
        "location"
      ],
      "sites": [
        "old_watchtower"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A pale figure stands on the upper stair, exactly where the light should not reach. It does not move when you call out.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "wil",
            "dc": 13
          },
          "success": {
            "text": "You hold your ground. The figure fades, and the tower feels less crowded.",
            "effects": [
              {
                "stat": "wil",
                "delta": 2
              }
            ],
            "flags": [
              "tower_ghost_seen"
            ]
          },
          "failure": {
            "text": "You run down the stair and lose your footing in the dark.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Leave an offering",
          "requires": [
            {
              "gold": 1
            }
          ],
          "outcome": {
            "text": "You leave a coin on the stair and back away.",
            "gold": -1,
            "effects": [
              {
                "stat": "wil",
                "delta": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You decide the tower can keep its ghost."
          }
        }
      ]
    },
    {
      "id": "ford_crossing",
      "title": "The Ford",
      "sources": [
        "location"
      ],
      "sites": [
        "reedwater_ford"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "The ford is shallow but fast, and the stones are slick with weed. A rope hangs from a post on the far bank.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "str",
            "dc": 12
          },
          "success": {
            "text": "You cross with the rope and keep your pack dry.",
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "Your boot slips and you go into the water. You reach the far bank soaked and shivering.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Cross upstream",
          "outcome": {
            "text": "You find a slower crossing and take the long way around.",
            "effects": [
              {
                "stat": "fatigue",
                "delta": 4
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You wait for the water to drop."
          }
        }
      ]
    },
    {
      "id": "ford_reed_cutter",
      "title": "The Reed Cutter",
      "sources": [
        "location"
      ],
      "sites": [
        "reedwater_ford"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A man in a flat boat is cutting reeds with a long hook. Bundles of reed are stacked behind him.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 11
          },
          "success": {
            "text": "You help him load the boat and he gives you a bundle of good reed.",
            "items": [
              {
                "key": "marsh_reed",
                "amount": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "You cut your hand on the hook and he sends you to the bank.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -2
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy a bundle",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You buy a bundle for the road.",
            "gold": -2,
            "items": [
              {
                "key": "marsh_reed",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You watch him work and move on."
          }
        }
      ]
    },
    {
      "id": "ford_drowned_cart",
      "title": "The Drowned Cart",
      "sources": [
        "location"
      ],
      "sites": [
        "reedwater_ford"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A cart is half-sunk at the ford, its bed full of silt. The driver is nowhere to be seen.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 12
          },
          "success": {
            "text": "You drag a strongbox out of the silt: coin, a knife and a packet of herbs.",
            "gold": 3,
            "items": [
              {
                "key": "silverleaf",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The cart shifts in the current and pins your leg. You tear free and limp on.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Mark it for the owner",
          "outcome": {
            "text": "You leave a marker and report the cart at the camp.",
            "reputation": 1,
            "flags": [
              "drowned_cart_marked"
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the cart to the river."
          }
        }
      ]
    },
    {
      "id": "mine_iron",
      "title": "The Iron Seam",
      "sources": [
        "location"
      ],
      "sites": [
        "salt_mine"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A seam of iron shows through the tunnel wall, bright and clean. The old props around it are less reassuring.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "str",
            "dc": 12
          },
          "success": {
            "text": "You break out a good lump of ore before the props complain.",
            "items": [
              {
                "key": "iron_ore",
                "amount": 1
              }
            ],
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The wall gives more than you expected. You escape the fall with a bruised back.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -5
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Take the loose ore",
          "outcome": {
            "text": "You gather what has already fallen and leave the seam alone.",
            "items": [
              {
                "key": "iron_ore",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the seam to the mountain."
          }
        }
      ]
    },
    {
      "id": "mine_collapse",
      "title": "The Collapse",
      "sources": [
        "location"
      ],
      "sites": [
        "salt_mine"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A section of tunnel has come down ahead. Dust hangs in the air, and someone is coughing behind the rubble.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "str",
            "dc": 13
          },
          "success": {
            "text": "You shift the worst of the rubble and pull a miner free. He gives you a handful of salt and a promise.",
            "reputation": 2,
            "effects": [
              {
                "stat": "str",
                "delta": 1
              }
            ]
          },
          "failure": {
            "text": "The rubble shifts as you work. You get clear, but the miner is still trapped and the props are groaning.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -4
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Fetch help",
          "outcome": {
            "text": "You run for the mine boss. The rescue takes time, but it works.",
            "reputation": 1,
            "effects": [
              {
                "stat": "fatigue",
                "delta": 5
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You cannot move that much stone alone."
          }
        }
      ]
    },
    {
      "id": "mine_salt",
      "title": "The Salt Pans",
      "sources": [
        "location"
      ],
      "sites": [
        "salt_mine"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "Shallow pans of brine sit under a lean-to, drying into grey salt. The owner is asleep on a stool.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 11
          },
          "success": {
            "text": "You take a small sack of salt without waking him and leave a coin in its place.",
            "gold": 2,
            "items": [
              {
                "key": "salt",
                "amount": 1
              }
            ]
          },
          "failure": {
            "text": "The stool creaks. The owner wakes swinging and you leave with a sore arm.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy a sack",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You buy a sack of salt at a fair price.",
            "gold": -2,
            "items": [
              {
                "key": "salt",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the salt pans to the sun."
          }
        }
      ]
    },
    {
      "id": "new_herb_trade",
      "title": "The Herb Trader",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_market"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A woman with a cart of dried herbs is arguing with a guard about the price of her pitch.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cha",
            "dc": 12
          },
          "success": {
            "text": "You settle the argument and she gives you a packet of silverleaf.",
            "items": [
              {
                "key": "silverleaf",
                "amount": 1
              }
            ],
            "reputation": 1
          },
          "failure": {
            "text": "The guard decides you are part of the argument and moves you along.",
            "reputation": -1
          }
        },
        {
          "id": "act",
          "label": "Buy her stock",
          "requires": [
            {
              "gold": 3
            }
          ],
          "outcome": {
            "text": "You buy a packet of herbs before the guard changes his mind.",
            "gold": -3,
            "items": [
              {
                "key": "silverleaf",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave them to their argument."
          }
        }
      ]
    },
    {
      "id": "new_iron_delivery",
      "title": "The Iron Delivery",
      "sources": [
        "location"
      ],
      "sites": [
        "greywatch_blacksmith"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A cart of iron ore is stuck at the forge door. Kaldra is trying to unload it alone.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "str",
            "dc": 12
          },
          "success": {
            "text": "You help her shift the load and she pays you in coin and a good word.",
            "gold": 3,
            "reputation": 1
          },
          "failure": {
            "text": "A lump of ore rolls off the cart and catches your foot.",
            "effects": [
              {
                "stat": "hpCurrent",
                "delta": -3
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Buy a piece",
          "requires": [
            {
              "gold": 2
            }
          ],
          "outcome": {
            "text": "You buy a small piece of ore for your own use.",
            "gold": -2,
            "items": [
              {
                "key": "iron_ore",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You step around the cart."
          }
        }
      ]
    },
    {
      "id": "new_tower_key",
      "title": "The Key in the Mud",
      "sources": [
        "location"
      ],
      "sites": [
        "old_watchtower"
      ],
      "weight": 2,
      "cooldownTicks": 70,
      "text": "A rusted key lies in the mud at the tower's foot, half-covered by leaves.",
      "choices": [
        {
          "id": "investigate",
          "label": "Look closer",
          "check": {
            "stat": "cun",
            "dc": 10
          },
          "success": {
            "text": "You clean the key and find it still turns. The tower door opens onto a dry stair.",
            "items": [
              {
                "key": "tower_key",
                "amount": 1
              }
            ],
            "flags": [
              "tower_door_open"
            ]
          },
          "failure": {
            "text": "The key snaps in the lock. You are left with half a key and a closed door.",
            "effects": [
              {
                "stat": "wil",
                "delta": -1
              }
            ]
          }
        },
        {
          "id": "act",
          "label": "Pocket it",
          "outcome": {
            "text": "You take the key and leave the door for another day.",
            "items": [
              {
                "key": "tower_key",
                "amount": 1
              }
            ]
          }
        },
        {
          "id": "leave",
          "label": "Move on",
          "outcome": {
            "text": "You leave the key where it lies."
          }
        }
      ]
    }
  ]
};
