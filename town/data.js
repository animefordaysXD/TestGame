/* Town content: venues, people, dialogue topics, services and basic quests.
   This is data, not logic. The town module reads it and maps a venue to a map site key.

   Venues (one per authored site):
     site       - MapData site key the venue lives at
     services   - service ids from `services`
     npcs       - npc ids that stand here
     quests     - quest ids offered here (accepted and turned in on this site)

   Services:
     rent_room        - spends settings.roomPriceGold and marks a room rented
     sleep            - only when a room is rented; heals to full and advances a day
     look_for_trouble - spawns weak bandits from settings.trouble

   Quests:
     objectives[{ key, type: "kill"|"visit"|"talk", source?, site?, npc?, count, label }]
       kill  - matches character:spawn metadata by source and/or site, then a player win
       visit - matches a location visit by site key
       talk  - matches town:talk with the npc id
     rewards { gold?, reputation?, skill? { key, points } }
     A quest is ready when every objective count is met and is turned in at its site.

   Keep the object below strict JSON (quoted keys, no comments, no trailing commas);
   put notes in this header instead. */
window.TownData = {
  "settings": {
    "roomPriceGold": 10,
    "sleepMinutes": 1440,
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

  "services": {
    "rent_room": {
      "label": "Rent a room",
      "description": "A bed until morning. Pays the innkeeper up front.",
      "priceGold": 10
    },
    "sleep": {
      "label": "Sleep until morning",
      "description": "Rest in the rented room. Restores all health and advances one day.",
      "requiresRoom": true
    },
    "look_for_trouble": {
      "label": "Look for trouble",
      "description": "Walk the dark lanes and let the local cutthroats find you.",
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
      "services": ["rent_room", "sleep"],
      "npcs": ["mara", "pip"],
      "quests": ["bandit_bounty"]
    },
    {
      "key": "hunters_guild",
      "site": "hunters_guild",
      "name": "The Hunter's Guild",
      "tagline": "Trophies on the wall and work on the board.",
      "description": "Hunters crowd the long tables, comparing trails and arguing over who saw what first. Garrick hears every complaint.",
      "services": [],
      "npcs": ["garrick"],
      "quests": ["hunters_trial"]
    },
    {
      "key": "greywatch_backstreets",
      "site": "greywatch_backstreets",
      "name": "Greywatch Backstreets",
      "tagline": "The part of town that does not like questions.",
      "description": "Narrow lanes, barred doors and a smell of wet stone. Nell watches from a doorway and pretends not to.",
      "services": ["look_for_trouble"],
      "npcs": ["nell"],
      "quests": ["backstreet_rumour"]
    }
  ],

  "npcs": [
    {
      "id": "mara",
      "name": "Mara Vell",
      "title": "Innkeeper",
      "voice": "warm",
      "site": "broken_wheel",
      "greeting": "Mara looks up from a cup she has been wiping for a while. 'You look like you've walked a road. Sit down before you fall down.'",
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
    }
  ],

  "quests": [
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
      "rewards": { "gold": 30, "reputation": 2, "skill": { "key": "swords", "points": 4 } },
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
          "label": "Defeat 2 beasts in Whispering Wood"
        }
      ],
      "rewards": { "gold": 25, "reputation": 1, "skill": { "key": "bow", "points": 8 } },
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
          "count": 1,
          "label": "Ask Garrick about the old tunnels"
        }
      ],
      "rewards": { "gold": 10, "reputation": 1, "skill": { "key": "stewardship", "points": 3 } },
      "readyText": "Nell listens, then grins without warmth. 'Good. A word's worth more than a knife, if you know where to put it.'"
    }
  ]
};
