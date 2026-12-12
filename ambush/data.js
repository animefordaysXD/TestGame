/* Ambush content. A profile is keyed by mob key, species or archetype. `chance` is the
   base ambush chance before awareness; `opening` scales the enemy's opening damage.
   Edited by editor.html. */
window.AmbushData = {
  "settings": {
    "enabled": true,
    "minChance": 0.05,
    "maxChance": 0.8,
    "awarenessScale": 0.006,
    "counterBase": 0.1,
    "counterScale": 0.012,
    "counterCap": 0.8
  },
  "profiles": {
    "grey_wolf": { "chance": 0.36, "opening": 0.9 },
    "direwolf": { "chance": 0.46, "opening": 1.0 },
    "wild_boar": { "chance": 0.22, "opening": 0.8 },
    "cave_bear": { "chance": 0.3, "opening": 1.1 },
    "giant_spider": { "chance": 0.5, "opening": 0.7 },
    "young_dragon": { "chance": 0.55, "opening": 1.4 },
    "goblin_raider": { "chance": 0.28, "opening": 0.8 },
    "orc_raider": { "chance": 0.32, "opening": 1.0 },
    "werewolf": { "chance": 0.42, "opening": 1.1 },
    "bandit": { "chance": 0.3, "opening": 0.9 },
    "knight": { "chance": 0.15, "opening": 1.0 }
  }
};
