/* Character creator content: backgrounds, origins and focuses.
   This is data, not logic. The creator module adds the chosen entries' stat changes
   together, adds their skill training, then grants their equipment keys through
   equipment:add.
   - `stats` uses the spendable stat keys from characters/statsData.js (hp, str, dex,
     int, cun, cha, wil). Armor is derived and can never be a starting change.
   - `skills` adds hidden 0-100 skill points, e.g. { "swords": 12 }.
   - `maxStartingItems` caps the granted kit.
   Keep the object below strict JSON (quoted keys, no comments, no trailing commas);
   put notes in this header instead. Edited by editor.html. */
window.CharacterCreatorData = {
  "settings": {
    "maxStartingItems": 6,
    "startingGold": 25
  },
  "backgrounds": [
    {
      "key": "soldier",
      "name": "Soldier",
      "description": "You served in a lord's levy and learned to hold a line.",
      "stats": [
        { "stat": "str", "delta": 2 },
        { "stat": "hp", "delta": 1 },
        { "stat": "wil", "delta": 1 },
        { "stat": "cha", "delta": -1 }
      ],
      "skills": { "swords": 12, "shield": 8 },
      "equipment": ["chain_shirt", "iron_shortsword"]
    },
    {
      "key": "hunter",
      "name": "Hunter",
      "description": "You know the quiet paths and how to read a trail.",
      "stats": [
        { "stat": "dex", "delta": 2 },
        { "stat": "str", "delta": 1 },
        { "stat": "int", "delta": 1 },
        { "stat": "cha", "delta": -1 }
      ],
      "skills": { "bow": 12, "spears": 4 },
      "equipment": ["leather_cuirass", "ashwood_spear"]
    },
    {
      "key": "scholar",
      "name": "Scholar",
      "description": "You studied old books until the world outside became a question.",
      "stats": [
        { "stat": "int", "delta": 3 },
        { "stat": "wil", "delta": 1 },
        { "stat": "str", "delta": -2 }
      ],
      "skills": { "stewardship": 8, "farming": 4 },
      "equipment": ["traveler_cloak", "wooden_club"]
    },
    {
      "key": "thief",
      "name": "Thief",
      "description": "You learned which doors are watched and which windows are not.",
      "stats": [
        { "stat": "dex", "delta": 2 },
        { "stat": "cun", "delta": 2 },
        { "stat": "str", "delta": -1 },
        { "stat": "cha", "delta": -1 }
      ],
      "skills": { "swords": 6, "bow": 4 },
      "equipment": ["scavenged_leather", "iron_shortsword"]
    },
    {
      "key": "merchant",
      "name": "Merchant",
      "description": "You can price a horse, a favour and a silence.",
      "stats": [
        { "stat": "cha", "delta": 3 },
        { "stat": "int", "delta": 1 },
        { "stat": "str", "delta": -1 }
      ],
      "skills": { "stewardship": 10 },
      "equipment": ["padded_gambeson", "wooden_club"]
    },
    {
      "key": "outlander",
      "name": "Outlander",
      "description": "You grew up beyond the roads, where a bad day is a long walk home.",
      "stats": [
        { "stat": "hp", "delta": 2 },
        { "stat": "str", "delta": 1 },
        { "stat": "dex", "delta": 1 },
        { "stat": "int", "delta": -1 }
      ],
      "skills": { "bow": 8, "farming": 6 },
      "equipment": ["scavenged_leather", "woodcutter_axe"]
    }
  ],
  "origins": [
    {
      "key": "village",
      "name": "Village",
      "description": "A small place where everyone knew your name and your business.",
      "stats": [
        { "stat": "hp", "delta": 1 },
        { "stat": "wil", "delta": 1 }
      ],
      "skills": { "farming": 6, "stewardship": 3 },
      "equipment": ["traveler_boots"]
    },
    {
      "key": "city",
      "name": "City",
      "description": "Crowded streets taught you to read people quickly.",
      "stats": [
        { "stat": "cun", "delta": 1 },
        { "stat": "int", "delta": 1 }
      ],
      "skills": { "stewardship": 4 },
      "equipment": ["work_gloves"]
    },
    {
      "key": "frontier",
      "name": "Frontier",
      "description": "The edge of settled land, where help was always a day away.",
      "stats": [
        { "stat": "dex", "delta": 1 },
        { "stat": "wil", "delta": 1 }
      ],
      "skills": { "bow": 5, "farming": 4 },
      "equipment": ["leather_cap"]
    },
    {
      "key": "court",
      "name": "Court",
      "description": "You grew up among careful smiles and carefully kept secrets.",
      "stats": [
        { "stat": "cha", "delta": 2 },
        { "stat": "cun", "delta": 1 }
      ],
      "skills": { "stewardship": 5 },
      "equipment": []
    }
  ],
  "focuses": [
    {
      "key": "blade",
      "name": "Blade",
      "description": "You spend your free hours drilling with a weapon.",
      "stats": [
        { "stat": "str", "delta": 2 },
        { "stat": "dex", "delta": 1 }
      ],
      "skills": { "swords": 8, "shield": 4 },
      "equipment": []
    },
    {
      "key": "lore",
      "name": "Lore",
      "description": "You collect fragments of old knowledge wherever you find them.",
      "stats": [
        { "stat": "int", "delta": 2 },
        { "stat": "wil", "delta": 1 }
      ],
      "skills": { "stewardship": 6 },
      "equipment": []
    },
    {
      "key": "trade",
      "name": "Trade",
      "description": "You know what things cost and how to make a deal stick.",
      "stats": [
        { "stat": "cha", "delta": 2 },
        { "stat": "int", "delta": 1 }
      ],
      "skills": { "stewardship": 8 },
      "equipment": []
    },
    {
      "key": "wild",
      "name": "Wild",
      "description": "You are most at ease with mud on your boots and a long road ahead.",
      "stats": [
        { "stat": "dex", "delta": 2 },
        { "stat": "hp", "delta": 1 }
      ],
      "skills": { "bow": 6, "farming": 6 },
      "equipment": ["leather_greaves"]
    }
  ]
};
