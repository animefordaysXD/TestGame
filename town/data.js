/* Town content: venues, people, dialogue topics, services, factions and quests.
   This is data, not logic. The town module reads it and maps a venue to a map site key.

   Venues (one per authored site):
     site       - MapData site key the venue lives at
     services   - service ids from `services`
     npcs       - npc ids that stand here
     quests     - quest ids offered here (accepted and turned in on this site)

   Services:
     rent_room        - spends settings.roomPriceGold and marks a room rented
     sleep            - only when a room is rented; heals to full and advances a night
     look_for_trouble - spawns weak bandits from settings.trouble
     camp_rest        - restores fatigue and a little HP at the Wanderer's Camp
     camp_cook        - spends a ration and restores hunger
     camp_tend        - restores 25 HP over an hour

   Factions:
     factions[{ key, label, description, site }] - visible standing, raised by quests.

   NPCs:
     npcs[{ id, name, title, voice, site, greeting, schedule?, topics[] }]
     schedule[{ from, to, activity, phase? }] - hours are 0-24 and may wrap past midnight.
     Optional named-resident fields: background, age, gender, race, level, archetype,
     occupation, personality { id, name }, traits[] and behavior { axis: 0-100 }.
     Keeping a named resident creates a live Named NPC with the same id; cards, memory,
     ledger, world schedules and residences then use that one identity.

   Quests:
     objectives[{ key, type: "kill"|"visit"|"talk", source?, site?, npc?, topic?, race?, count, label }]
       kill  - matches character:spawn metadata by source and/or site, then a player win
       visit - matches a location visit by site key
       talk  - matches a greeting or, when `topic` is set, that dialogue topic
     rewards { gold?, reputation?, faction? { key, amount }, skill? { key, points } }
     A quest is ready when every objective count is met and is turned in at its site.

   Keep the object below strict JSON (quoted keys, no comments, no trailing commas);
   put notes in this header instead.    Edited by editor.html. */
window.TownData = {
  "settings": {
    "roomPriceGold": 10,
    "sleepMinutes": 480,
    "casino": { "betGold": 10, "winChancePercent": 35, "payoutMultiplier": 3 },
    "sleep": {
      "recovery": { "hpPercentPerHour": 12.5, "partPercentPerHour": 12.5, "bloodPercentPerHour": 12.5 },
      "hungerPerEightHours": 10,
      "thirstPerEightHours": 10,
      "accommodations": {
        "tavern": { "label": "Tavern room", "maxUntilHour": 8 },
        "house": { "label": "Owned house", "maxUntilHour": null }
      }
    },
    "trouble": {
      "source": "backstreets",
      "minCount": 1,
      "maxCount": 3,
      "minLevel": 1,
      "maxLevel": 2,
      "archetype": "bandit",
      "relationValue": -42
    }
  },
  "factions": [
    { "key": "town", "label": "Greywatch", "description": "The village council, the watch and the ordinary folk who keep the place alive.", "site": "greywatch_village" },
    { "key": "guild", "label": "Hunters' Guild", "description": "Garrick's hunters keep the roads and flocks safe, for a price.", "site": "hunters_guild" },
    { "key": "forge", "label": "Forge Row", "description": "Kaldra and the smiths who arm the village and grumble about ore prices.", "site": "greywatch_blacksmith" },
    { "key": "market", "label": "Market Circle", "description": "Mira's traders, carters and moneylenders. Coin talks louder than steel.", "site": "greywatch_market" },
    { "key": "chapel", "label": "The Quiet Chapel", "description": "The chapel's keepers and the poor they shelter.", "site": "greywatch_temple" },
    { "key": "outlaws", "label": "Backstreet Outlaws", "description": "Nell's people. Smugglers, cutpurses and the occasional honest fence.", "site": "greywatch_backstreets" },
    { "key": "road", "label": "Road Wardens", "description": "Caravan masters, ford-keepers and watchtower scouts who live on the road.", "site": "old_stone_road" }
  ],
  "services": {
    "rent_room": {
      "label": "Rent a room",
      "description": "A bed until morning. Pays the innkeeper up front.",
      "priceGold": 10
    },
    "gamble": {
      "label": "Gamble",
      "description": "Bet ten gold on the wheel. A win pays three times the stake.",
      "priceGold": 10
    },
    "sleep": {
      "label": "Sleep",
      "description": "Rest in the rented room. Choose a duration; tavern sleep ends by 8:00 AM.",
      "requiresRoom": true,
      "accommodation": "tavern",
      "hours": [1, 4, 6, 8]
    },
    "look_for_trouble": {
      "label": "Look for trouble",
      "description": "Walk the dark lanes and let the local cutthroats find you.",
      "requiresRoom": false
    },
    "camp_rest": {
      "label": "Make camp",
      "description": "Spend an hour by the fire. Restores fatigue and a little health.",
      "requiresRoom": false
    },
    "camp_cook": {
      "label": "Cook a meal",
      "description": "Use one ration to restore hunger. Takes half an hour.",
      "requiresRoom": false
    },
    "camp_tend": {
      "label": "Tend wounds",
      "description": "Clean and bind injuries. Restores 25 HP over an hour.",
      "requiresRoom": false
    },
    "camp_train": {
      "label": "Train animal handling",
      "description": "Spend an hour with the camp's beasts and handlers. Costs 15 gold and trains Animal Handling.",
      "priceGold": 15,
      "requiresRoom": false
    },
    "heal_wounds": {
      "label": "Heal wounds",
      "description": "Sera restores HP, blood and lost body parts. The price scales with the damage.",
      "requiresRoom": false
    }
  },
  "venues": [
    {
      "key": "broken_wheel",
      "site": "broken_wheel",
      "name": "The Broken Wheel",
      "tagline": "Warm light, old ale and a room to let.",
      "description": "The common room smells of woodsmoke and wet wool. Mara keeps the cups full and the peace badly.",
      "services": [
        "rent_room",
        "gamble",
        "sleep"
      ],
      "npcs": [
        "mara",
        "tansy",
        "pip"
      ],
      "quests": [
        "bandit_bounty",
        "chapel_errand",
        "maid_tonic"
      ]
    },
    {
      "key": "hunters_guild",
      "site": "hunters_guild",
      "name": "The Hunter's Guild",
      "tagline": "Trophies on the wall and work on the board.",
      "description": "Hunters crowd the long tables, comparing trails and arguing over who saw what first. Garrick hears every complaint.",
      "services": [],
      "npcs": [
        "garrick"
      ],
      "quests": [
        "hunters_trial",
        "watchtower_signal"
      ]
    },
    {
      "key": "greywatch_backstreets",
      "site": "greywatch_backstreets",
      "name": "Greywatch Backstreets",
      "tagline": "The part of town that does not like questions.",
      "description": "Narrow lanes, barred doors and a smell of wet stone. Nell watches from a doorway and pretends not to.",
      "services": [
        "look_for_trouble"
      ],
      "npcs": [
        "nell"
      ],
      "quests": [
        "backstreet_rumour"
      ]
    },
    {
      "key": "greywatch_blacksmith",
      "site": "greywatch_blacksmith",
      "name": "Kaldra's Forge",
      "tagline": "Smoke, sparks and honest iron.",
      "description": "The forge is hot enough to push you back a step. Kaldra works the anvil and judges everyone who walks in.",
      "services": [],
      "npcs": [
        "kaldra"
      ],
      "quests": [
        "forge_iron",
        "forge_ore",
        "mine_survey"
      ]
    },
    {
      "key": "greywatch_market",
      "site": "greywatch_market",
      "name": "Greywatch Market",
      "tagline": "Everything has a price, including silence.",
      "description": "Stalls crowd the square under awnings of patched canvas. Mira keeps the market's peace and its ledger.",
      "services": [],
      "npcs": [
        "mira"
      ],
      "quests": [
        "market_wolves",
        "market_pelts",
        "market_silk",
        "docks_cargo",
        "ford_reeds"
      ]
    },
    {
      "key": "greywatch_temple",
      "site": "greywatch_temple",
      "name": "The Quiet Chapel",
      "tagline": "Candlelight, clean linen and a steady hand.",
      "description": "The chapel smells of wax and herbs. Sera tends the wounded on a plain cot and does not ask how the injury happened.",
      "services": [
        "heal_wounds"
      ],
      "npcs": [
        "sera"
      ],
      "quests": []
    },
    {
      "key": "greywatch_square",
      "site": "greywatch_village",
      "name": "Greywatch Square",
      "tagline": "The well, the notice board and the mayor's bench.",
      "description": "The square is the village's meeting place, market edge and court all at once. Mayor Vane hears petitions beside the well while the notice board collects weather, taxes and bad news.",
      "services": [],
      "npcs": [
        "edric"
      ],
      "quests": [
        "mayor_levy"
      ]
    },
    {
      "key": "old_stone_road",
      "site": "old_stone_road",
      "name": "The Old Stone Road",
      "tagline": "The road out of the valley.",
      "description": "Weeds split the old paving. A caravan master waits by a waystone, watching the tree line as much as the road.",
      "services": [],
      "npcs": [
        "halvard"
      ],
      "quests": [
        "caravan_road"
      ]
    },
    {
      "key": "wanderers_camp",
      "site": "wanderers_camp",
      "name": "The Wanderer's Camp",
      "tagline": "A fire, a pot and no questions.",
      "description": "Tents ring a low cook fire. Travellers trade news and watch the road, and there is always room for one more bedroll.",
      "services": [
        "camp_rest",
        "camp_cook",
        "camp_tend",
        "camp_train"
      ],
      "npcs": [],
      "quests": []
    }
  ],
  "npcs": [
    {
      "id": "sera",
      "name": "Sera Holt",
      "title": "Healer",
      "voice": "warm",
      "site": "greywatch_temple",
      "background": "Sera Holt was apprenticed to the chapel before she was old enough to remember choosing it. She has set bones for farmers, stitched watchmen and buried two people she could not save. The chapel keeps her, and she keeps the chapel's door open.",
      "age": 38,
      "gender": "female",
      "race": "human",
      "level": 3,
      "archetype": "peasant",
      "occupation": "Healer",
      "personality": { "id": "kind_healer", "name": "Kind Healer" },
      "traits": ["Kind", "Patient", "Humble", "Devout", "Generous"],
      "behavior": { "aggression": 10, "caution": 45, "sociability": 65, "honesty": 85, "generosity": 85, "loyalty": 75, "curiosity": 40, "ambition": 20 },
      "greeting": "Sera wipes her hands on a clean cloth. 'Sit. Let me see the damage before you bleed on my floor.'",
      "schedule": [
        { "from": 0, "to": 6, "activity": "sleeping in the chapel loft", "phase": "night" },
        { "from": 6, "to": 22, "activity": "tending the wounded", "phase": "day" },
        { "from": 22, "to": 24, "activity": "praying over the candle", "phase": "night" }
      ],
      "topics": [
        {
          "key": "wounds",
          "label": "Ask about your wounds",
          "text": "'Broken bones, lost limbs and blood loss are all treatable. The price depends on how much of you needs putting back together.'"
        },
        {
          "key": "chapel",
          "label": "Ask about the chapel",
          "text": "'We keep the door open for anyone who needs it. The candle fund is always short, but that is not your problem today.'"
        }
      ]
    },
    {
      "id": "mara",
      "name": "Mara Vell",
      "title": "Tavern Owner",
      "voice": "warm",
      "site": "broken_wheel",
      "background": "Mara Vell owns the Broken Wheel, though she will tell you the tavern owns her. She bought the lease with coin earned driving wagons on the Old Stone Road, and she has never once regretted settling where people are obliged to talk.",
      "age": 44,
      "gender": "female",
      "race": "human",
      "level": 2,
      "archetype": "peasant",
      "occupation": "Innkeeper",
      "personality": { "id": "cheerful_innkeeper", "name": "Cheerful Innkeeper" },
      "traits": ["Cheerful", "Charming", "Generous", "Trusting", "Witty"],
      "behavior": { "aggression": 20, "caution": 45, "sociability": 85, "honesty": 75, "generosity": 80, "loyalty": 80, "curiosity": 55, "ambition": 35 },
      "greeting": "Mara looks up from a cup she has been wiping for a while. 'You look like you've walked a road. Sit down before you fall down.'",
      "schedule": [
        { "from": 6, "to": 9, "activity": "preparing the common room", "phase": "morning" },
        { "from": 9, "to": 23, "activity": "behind the bar", "phase": "day" },
        { "from": 23, "to": 6, "activity": "asleep in the back room", "phase": "night" }
      ],
      "topics": [
        {
          "key": "village",
          "label": "Ask about Greywatch",
          "text": "'Greywatch is a crossing, not a home. The castle takes its tithe, the guild takes its pelts, and the rest of us take what's left.'"
        },
        {
          "key": "room",
          "label": "Ask about a room",
          "text": "'Ten gold buys you a bed and a door that locks. Sleep in it and I'll not wake you before morning.'"
        },
        {
          "key": "backstreets",
          "label": "Ask about the backstreets",
          "text": "'Bloody work down there. Bandits have been taking purses off anyone who strays too far from the square. If you thin them out, I'll pay for it.'",
          "quest": "bandit_bounty"
        },
        {
          "key": "guild",
          "label": "Ask about the Hunter's Guild",
          "text": "'Garrick runs it. He'll hand a green hand a bow and a job if he thinks you'll come back. Ask him about the wood.'"
        }
      ]
    },
    {
      "id": "tansy",
      "name": "Tansy Reed",
      "title": "Tavern Maid",
      "voice": "cheerful",
      "site": "broken_wheel",
      "background": "Tansy Reed came to the Broken Wheel for one winter and stayed for three. She carries trays, settles arguments and knows which regulars need a kind word and which need the door. Mara calls her the only reason the common room still has cups.",
      "age": 19,
      "gender": "female",
      "race": "human",
      "level": 1,
      "archetype": "peasant",
      "occupation": "Servant",
      "personality": { "id": "trusting_youth", "name": "Trusting Youth" },
      "traits": ["Trusting", "Cheerful", "Curious", "Brave", "Forgetful"],
      "behavior": { "aggression": 20, "caution": 30, "sociability": 90, "honesty": 80, "generosity": 75, "loyalty": 75, "curiosity": 80, "ambition": 30 },
      "greeting": "Tansy balances three cups and a loaf of bread without spilling any of them. 'Sit where you like. Mara's in the back, and the stew is only mostly burnt.'",
      "schedule": [
        { "from": 6, "to": 10, "activity": "cleaning the common room", "phase": "morning" },
        { "from": 10, "to": 16, "activity": "serving the tables", "phase": "day" },
        { "from": 16, "to": 23, "activity": "working the taproom", "phase": "evening" },
        { "from": 23, "to": 6, "activity": "asleep in the loft", "phase": "night" }
      ],
      "topics": [
        {
          "key": "common_room",
          "label": "Ask about the common room",
          "text": "'You can learn more from a full room than a quiet one. Who's drinking with whom, who's paying, who's pretending not to watch the door. Mara says I should keep my eyes on the cups. I keep them on the people.'"
        },
        {
          "key": "mara",
          "label": "Ask about Mara",
          "text": "'She hired me when I had mud on my boots and no coin for the road. She'll grumble about the ledger, but she won't turn anyone out into the rain. Not while there's a fire.'"
        },
        {
          "key": "tonic",
          "label": "Offer to take the tonic to Sera",
          "text": "'Sera sent a batch of tonic for the kitchen stores, but I can't leave the room while the evening crowd is coming in. Take it to the chapel and ask her if it's still good.'",
          "quest": "maid_tonic"
        },
        {
          "key": "rumours",
          "label": "Ask what the room is saying",
          "text": "'The road's worse every week. Pedlars come in with empty carts and leave before dark. And someone has been asking after the old tunnels, but not the sort who wants to buy a drink.'"
        }
      ]
    },
    {
      "id": "pip",
      "name": "Pip",
      "title": "Stablehand",
      "voice": "cheerful",
      "site": "broken_wheel",
      "greeting": "A boy with straw in his hair slides onto the bench opposite. 'You're new. I can tell. New people still look at the door.'",
      "topics": [
        {
          "key": "rumours",
          "label": "Ask for rumours",
          "text": "'Two things. The bread's gone up again, and the hunters won't go into Whispering Wood past dark. They say the trees move.'"
        },
        {
          "key": "bandits",
          "label": "Ask where the bandits are",
          "text": "'Backstreets. Past the tanner's yard, where the lane bends. Don't go alone if you can help it. Or do. I'm not your mother.'"
        }
      ]
    },
    {
      "id": "garrick",
      "name": "Garrick Thorne",
      "title": "Guildmaster",
      "voice": "gruff",
      "site": "hunters_guild",
      "greeting": "Garrick is broad and grey-bearded, with a hunter's squint. 'Name, then business. The guild pays for results, not stories.'",
      "schedule": [
        { "from": 6, "to": 20, "activity": "training recruits in the yard", "phase": "day" },
        { "from": 20, "to": 23, "activity": "drinking at the Broken Wheel", "phase": "evening" },
        { "from": 23, "to": 6, "activity": "asleep upstairs", "phase": "night" }
      ],
      "topics": [
        {
          "key": "guild",
          "label": "Ask about the guild",
          "text": "'We keep the wolves off the flocks and the roads walkable. A bow and a brain will keep you alive up here. Most of the time.'"
        },
        {
          "key": "wood",
          "label": "Ask about Whispering Wood",
          "text": "'Something has the beasts restless. Wolves mostly, but I've seen a track I did not like. Clear a few and the village will sleep easier.'",
          "quest": "hunters_trial"
        },
        {
          "key": "tunnels",
          "label": "Ask about the old tunnels",
          "text": "'Old smugglers' runs under the backstreets. Nell knows the mouths of them. If you're going down, mind what follows you back up.'"
        },
        {
          "key": "advice",
          "label": "Ask for advice",
          "text": "'Keep your weapon fed and your boots dry. And when something runs, decide fast whether you're the reason.'"
        }
      ]
    },
    {
      "id": "nell",
      "name": "Nell",
      "title": "Backstreet Fixer",
      "voice": "sly",
      "site": "greywatch_backstreets",
      "greeting": "Nell leans in a doorway with a short knife on her belt. 'Keep walking, or buy something. Those are the two ways this conversation goes.'",
      "schedule": [
        { "from": 12, "to": 4, "activity": "working the lanes", "phase": "night" },
        { "from": 4, "to": 12, "activity": "sleeping behind a locked door", "phase": "morning" }
      ],
      "topics": [
        {
          "key": "backstreets",
          "label": "Ask about the backstreets",
          "text": "'Mostly honesty at knifepoint. Lately it's worse. Somebody's paying the gutter rats to make noise, and I want to know who.'"
        },
        {
          "key": "errand",
          "label": "Ask for work",
          "text": "'Garrick at the guild owes me a word about the old tunnels. Go ask him for it, and I'll make it worth your walk.'",
          "quest": "backstreet_rumour"
        },
        {
          "key": "warning",
          "label": "Ask what to avoid",
          "text": "'The lantern at the end of the lane. If it's out, go home. If it's lit and swinging, go home faster.'"
        },
        {
          "key": "trouble",
          "label": "Say you're looking for trouble",
          "text": "'Then stand still. It usually finds you. Try the lane behind the tanner's, and keep your back to a wall.'"
        }
      ]
    },
    {
      "id": "kaldra",
      "name": "Kaldra Ironhand",
      "title": "Blacksmith",
      "voice": "gruff",
      "site": "greywatch_blacksmith",
      "greeting": "Kaldra does not look up from the anvil. 'Mind the sparks. Say what you need.'",
      "topics": [
        {
          "key": "forge",
          "label": "Ask about the forge",
          "text": "'Iron does not lie. People do. Bring me good metal and I will make something that lasts.'"
        },
        {
          "key": "goblins",
          "label": "Ask about goblin iron",
          "text": "'The goblins in the Whispering Wood have been stealing bar stock. Bring me proof and I will pay.'",
          "quest": "forge_iron"
        },
        {
          "key": "weapons",
          "label": "Ask about weapons",
          "text": "'A heavy blade is no good if you cannot lift it. Strength first, steel second.'"
        }
      ]
    },
    {
      "id": "mira",
      "name": "Mira Vale",
      "title": "Market-Wife",
      "voice": "warm",
      "site": "greywatch_market",
      "greeting": "Mira folds her hands over the ledger. 'You look like you have a purse and a question. Which first?'",
      "topics": [
        {
          "key": "market",
          "label": "Ask about the market",
          "text": "'Everything comes through here eventually. Goods, news, trouble. Mostly trouble.'"
        },
        {
          "key": "wolves",
          "label": "Ask about the wolves",
          "text": "'The wood is thick with them. The guild pays for pelts, and I pay for fewer wolves near the road.'",
          "quest": "market_wolves"
        },
        {
          "key": "caravan",
          "label": "Ask about caravans",
          "text": "'Halvard runs the road. If you want steady coin, speak to him at the old waystone.'"
        }
      ]
    },
    {
      "id": "halvard",
      "name": "Halvard Grey",
      "title": "Caravan Master",
      "voice": "proud",
      "site": "old_stone_road",
      "greeting": "Halvard waits beside the waystone with the patience of a man who has lost caravans before. 'The road is not safe. It never was.'",
      "topics": [
        {
          "key": "road",
          "label": "Ask about the road",
          "text": "'It runs out of the valley and into worse country. Every wagon that leaves needs eyes on the trees.'"
        },
        {
          "key": "caravan",
          "label": "Offer to scout the road",
          "text": "'Walk the wood and come back breathing, and I will know you can be trusted with a wagon.'",
          "quest": "caravan_road"
        },
        {
          "key": "warning",
          "label": "Ask what to fear",
          "text": "'Goblins in the trees. Wolves on the flanks. Men who smile at the gate and count your coin.'"
        }
      ]
    },
    {
      "id": "edric",
      "name": "Edric Vane",
      "title": "Mayor of Greywatch",
      "voice": "proud",
      "site": "greywatch_village",
      "background": "Edric Vane has been mayor long enough to remember when the square had a second well and the castle sent a clerk instead of a tax collector. He keeps the village's ledgers, settles disputes beside the well and measures every favour by what it will cost Greywatch in the winter.",
      "age": 57,
      "gender": "male",
      "race": "human",
      "level": 3,
      "archetype": "scheming_lord",
      "occupation": "Noble",
      "personality": { "id": "generous_patron", "name": "Generous Patron" },
      "traits": ["Generous", "Charming", "Proud", "Kind", "Trusting"],
      "behavior": { "aggression": 20, "caution": 60, "sociability": 75, "honesty": 65, "generosity": 70, "loyalty": 80, "curiosity": 50, "ambition": 65 },
      "greeting": "Mayor Vane stands by the well with a ledger under one arm. 'You are the one who has been walking the roads. Good. Greywatch has questions, and I would rather hear answers than rumours.'",
      "schedule": [
        { "from": 0, "to": 7, "site": "greywatch_village", "activity": "asleep in the mayor's house", "phase": "night" },
        { "from": 7, "to": 9, "site": "greywatch_village", "activity": "reading petitions by the well", "phase": "morning" },
        { "from": 9, "to": 12, "site": "greywatch_village", "activity": "holding court in the square", "phase": "day" },
        { "from": 12, "to": 13, "site": "broken_wheel", "activity": "taking lunch at the Broken Wheel", "phase": "day" },
        { "from": 13, "to": 16, "site": "greywatch_village", "activity": "meeting citizens and officials", "phase": "day" },
        { "from": 16, "to": 19, "site": "greywatch_market", "activity": "walking the market lanes", "phase": "evening" },
        { "from": 19, "to": 23, "site": "broken_wheel", "activity": "taking a quiet cup at the Broken Wheel", "phase": "evening" },
        { "from": 23, "to": 24, "site": "greywatch_village", "activity": "writing by candlelight", "phase": "night" }
      ],
      "topics": [
        {
          "key": "village",
          "label": "Ask about Greywatch",
          "text": "'Greywatch is a crossing, a market and a wall between the valley and worse things. The castle takes its tithe, the guild takes its pelts, and I am left to make the rest add up.'"
        },
        {
          "key": "levy",
          "label": "Ask about the market levy",
          "text": "'Mira keeps the market's ledger better than my clerk keeps mine. Ask her what the last caravan actually paid, and bring me the figure before the council meets.'",
          "quest": "mayor_levy"
        },
        {
          "key": "watch",
          "label": "Ask about the watch",
          "text": "'The castle keeps the watch, and the watch keeps the castle. On a good night those are the same thing. On a bad night, the village locks its doors and hopes the road stays quiet.'"
        },
        {
          "key": "bandits",
          "label": "Ask about the bandits",
          "text": "'Mara has been paying for heads in the backstreets. I would rather have fewer bandits than more bounty notices, but I will not pretend the result is different.'"
        }
      ]
    }
  ],
  "quests": [
    {
      "id": "maid_tonic",
      "site": "broken_wheel",
      "giver": "tansy",
      "name": "A Tonic for Sera",
      "summary": "Tansy needs the chapel healer to check a batch of tonic before the evening rush.",
      "objectives": [
        {
          "key": "sera",
          "type": "talk",
          "npc": "sera",
          "topic": "wounds",
          "count": 1,
          "label": "Ask Sera about the tonic"
        }
      ],
      "rewards": {
        "gold": 8,
        "reputation": 1,
        "faction": { "key": "town", "amount": 1 },
        "skill": {
          "key": "foraging",
          "points": 3
        }
      },
      "readyText": "Tansy sniffs the tonic, pulls a face and laughs. 'Good. If it kills anyone, it will be the rats first.'"
    },
    {
      "id": "mayor_levy",
      "site": "greywatch_village",
      "giver": "edric",
      "name": "The Market Levy",
      "summary": "Mayor Vane needs the market's levy figure checked before the council meets.",
      "objectives": [
        {
          "key": "mira",
          "type": "talk",
          "npc": "mira",
          "topic": "market",
          "count": 1,
          "label": "Ask Mira about the market levy"
        }
      ],
      "rewards": {
        "gold": 14,
        "reputation": 2,
        "faction": { "key": "town", "amount": 1 },
        "skill": {
          "key": "stewardship",
          "points": 5
        }
      },
      "readyText": "Edric reads your note twice, then nods. 'Good. The council will have its answer, and Mira will have hers.'"
    },
    {
      "id": "bandit_bounty",
      "site": "broken_wheel",
      "giver": "mara",
      "name": "A Purse for Bandits",
      "summary": "Mara wants the cutthroats in the backstreets thinned out.",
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
        "gold": 30,
        "reputation": 2,
        "skill": {
          "key": "swords",
          "points": 4
        }
      },
      "readyText": "Mara counts the coin and slides it across the bar. 'Two fewer. Good. Come back if the rest get brave.'"
    },
    {
      "id": "hunters_trial",
      "site": "hunters_guild",
      "giver": "garrick",
      "name": "The Hunter's Trial",
      "summary": "Cull the beasts making trouble in Whispering Wood.",
      "objectives": [
        {
          "key": "beasts",
          "type": "kill",
          "site": "whispering_wood",
          "count": 2,
          "label": "Defeat 2 beasts in Whispering Wood",
          "source": "mob"
        }
      ],
      "rewards": {
        "gold": 25,
        "reputation": 1,
        "skill": {
          "key": "bow",
          "points": 8
        }
      },
      "readyText": "Garrick looks over the trophies and nods once. 'You came back. That's the test. The rest is just practice.'"
    },
    {
      "id": "backstreet_rumour",
      "site": "greywatch_backstreets",
      "giver": "nell",
      "name": "A Word with Garrick",
      "summary": "Nell wants a message carried to the guildmaster.",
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
        "gold": 10,
        "reputation": 1,
        "skill": {
          "key": "stewardship",
          "points": 3
        }
      },
      "readyText": "Nell listens, then grins without warmth. 'Good. A word's worth more than a knife, if you know where to put it.'"
    },
    {
      "id": "forge_iron",
      "site": "greywatch_blacksmith",
      "giver": "kaldra",
      "name": "Goblin Iron",
      "summary": "Kaldra wants proof that the goblins have stopped stealing bar stock.",
      "objectives": [
        {
          "key": "goblins",
          "type": "kill",
          "race": "goblin",
          "count": 2,
          "label": "Defeat 2 goblins in Whispering Wood"
        }
      ],
      "rewards": {
        "gold": 25,
        "reputation": 1,
        "skill": {
          "key": "smithing",
          "points": 8
        }
      },
      "readyText": "Kaldra turns the ears over, then nods. 'Good iron. Better than the thieves deserved.'"
    },
    {
      "id": "forge_ore",
      "site": "greywatch_blacksmith",
      "giver": "kaldra",
      "name": "Bar Stock for the Forge",
      "summary": "Kaldra needs iron ore to keep the forge working.",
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
        "gold": 26,
        "reputation": 1,
        "skill": {
          "key": "smithing",
          "points": 6
        }
      },
      "readyText": "Kaldra tests the ore against the anvil. 'This will do. Bring more when you find it.'"
    },
    {
      "id": "market_wolves",
      "site": "greywatch_market",
      "giver": "mira",
      "name": "Pelts for the Market",
      "summary": "Mira pays for wolves cleared away from the road.",
      "objectives": [
        {
          "key": "wolves",
          "type": "kill",
          "race": "wolf",
          "count": 2,
          "label": "Defeat 2 wolves in Whispering Wood"
        }
      ],
      "rewards": {
        "gold": 20,
        "reputation": 1,
        "skill": {
          "key": "hunting",
          "points": 6
        }
      },
      "readyText": "Mira weighs the pelts with a practised hand. 'The road will be quieter. Here is your coin.'"
    },
    {
      "id": "market_pelts",
      "site": "greywatch_market",
      "giver": "mira",
      "name": "A Bundle of Pelts",
      "summary": "Mira needs clean pelts for the winter cloak trade.",
      "objectives": [
        {
          "key": "pelts",
          "type": "item",
          "item": "wolf_pelt",
          "count": 2,
          "label": "Bring Mira 2 wolf pelts"
        }
      ],
      "rewards": {
        "gold": 22,
        "reputation": 1,
        "skill": {
          "key": "stewardship",
          "points": 4
        }
      },
      "readyText": "Mira runs a thumb over the pelts. 'Clean work. The cloak-makers will pay well for these.'"
    },
    {
      "id": "market_silk",
      "site": "greywatch_market",
      "giver": "mira",
      "name": "Spider Silk for the Looms",
      "summary": "Mira has a buyer for marsh spider silk and no one willing to fetch it.",
      "objectives": [
        {
          "key": "silk",
          "type": "item",
          "item": "spider_silk",
          "count": 1,
          "label": "Bring Mira 1 bundle of spider silk"
        }
      ],
      "rewards": {
        "gold": 18,
        "reputation": 1,
        "skill": {
          "key": "stewardship",
          "points": 3
        }
      },
      "readyText": "Mira holds the silk up to the light. 'Strong as rope and light as a breath. Good.'"
    },
    {
      "id": "caravan_road",
      "site": "old_stone_road",
      "giver": "halvard",
      "name": "Scout the Caravan Road",
      "summary": "Halvard wants the wood checked before he risks a wagon.",
      "objectives": [
        {
          "key": "wood",
          "type": "visit",
          "site": "whispering_wood",
          "count": 1,
          "label": "Reach Whispering Wood"
        },
        {
          "key": "return",
          "type": "visit",
          "site": "old_stone_road",
          "count": 1,
          "label": "Return to the Old Stone Road"
        }
      ],
      "rewards": {
        "gold": 35,
        "reputation": 2,
        "skill": {
          "key": "stewardship",
          "points": 4
        }
      },
      "readyText": "Halvard listens to your report, then spits. 'Good enough. The next wagon leaves at dawn.'"
    },
    {
      "id": "chapel_errand",
      "site": "broken_wheel",
      "giver": "mara",
      "name": "A Candle for the Chapel",
      "summary": "Mara wants a message carried to the Quiet Chapel and a candle lit for an old friend.",
      "objectives": [
        {
          "key": "chapel",
          "type": "visit",
          "site": "greywatch_temple",
          "label": "Visit the Quiet Chapel"
        }
      ],
      "rewards": {
        "gold": 12,
        "reputation": 1,
        "skill": {
          "key": "stewardship",
          "points": 5
        }
      },
      "readyText": "Mara listens to your account of the chapel and nods. 'That will do. He would have liked the candle.'"
    },
    {
      "id": "watchtower_signal",
      "site": "hunters_guild",
      "giver": "garrick",
      "name": "The Old Watchtower",
      "summary": "Garrick wants to know whether the old signal tower is still usable.",
      "objectives": [
        {
          "key": "tower",
          "type": "visit",
          "site": "old_watchtower",
          "label": "Scout the Old Watchtower"
        }
      ],
      "rewards": {
        "gold": 18,
        "reputation": 1,
        "skill": {
          "key": "hunting",
          "points": 6
        }
      },
      "readyText": "Garrick marks the tower on his map. 'Good. If the road ever needs a signal, we'll know where to light it.'"
    },
    {
      "id": "docks_cargo",
      "site": "greywatch_market",
      "giver": "mira",
      "name": "The Docks Manifest",
      "summary": "Mira needs a manifest checked at the docks before a cargo dispute turns ugly.",
      "objectives": [
        {
          "key": "docks",
          "type": "visit",
          "site": "greywatch_docks",
          "label": "Visit Greywatch Docks"
        }
      ],
      "rewards": {
        "gold": 15,
        "reputation": 1,
        "skill": {
          "key": "stewardship",
          "points": 5
        }
      },
      "readyText": "Mira reads your notes twice. 'That is the discrepancy. Good work.'"
    },
    {
      "id": "mine_survey",
      "site": "greywatch_blacksmith",
      "giver": "kaldra",
      "name": "The Salt Mine Seam",
      "summary": "Kaldra wants to know whether the old salt mine still has workable iron.",
      "objectives": [
        {
          "key": "mine",
          "type": "visit",
          "site": "salt_mine",
          "label": "Survey the Salt Mine"
        }
      ],
      "rewards": {
        "gold": 20,
        "reputation": 1,
        "skill": {
          "key": "smithing",
          "points": 8
        }
      },
      "readyText": "Kaldra studies the ore in your hand. 'That will do. Bring me more when the road is quieter.'"
    },
    {
      "id": "ford_reeds",
      "site": "greywatch_market",
      "giver": "mira",
      "name": "Reeds for the Market",
      "summary": "Mira needs reed cutters checked at the ford before the next batch is promised.",
      "objectives": [
        {
          "key": "ford",
          "type": "visit",
          "site": "reedwater_ford",
          "label": "Visit Reedwater Ford"
        }
      ],
      "rewards": {
        "gold": 14,
        "reputation": 1,
        "skill": {
          "key": "foraging",
          "points": 5
        }
      },
      "readyText": "Mira notes the ford in her ledger. 'Good. We'll have reed by the week's end.'"
    }
  ]
};
