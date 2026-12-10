/* Area action content. This is data, not logic; edits here change behaviour without
   touching actions.js.
   The default list must contain at least five actions. Optional per-biome overrides
   can be added under biomes using the biomeKey; each override should contain five.
   Action shape:
     { id, name, description, timeMinutes, costs[], outcomes[], requiresDestination? }
   - costs/outcome effects use the shared { stat, delta } shape from
     characters/statsData.js; the mainCharacter module applies them.
   - one outcome is picked per choice, weighted by `weight` (default 1) with engine.rng.
   - an outcome may name an equipment catalogue key in `equipmentKey`; the equipment
     module adds that item through action:resolved.
   - requiresDestination marks Travel-like actions. The UI supplies a destination and
     then visits it through the locations module.
   Per-biome overrides go under "biomes", keyed by biome key, each a list of five actions:
     "tundra": [ { "id": "tundra_shelter", "name": "Build shelter", "description": "...",
                   "timeMinutes": 60, "costs": [], "outcomes": [ ... ] }, ... ]
   Edited by editor.html. Keep the object below strict JSON (quoted keys, no comments, no
   trailing commas); put notes in this header instead. */
window.LocationActionsData = {
  "default": [
    {
      "id": "scout",
      "name": "Scout",
      "description": "Survey the area for landmarks and danger.",
      "timeMinutes": 30,
      "costs": [{ "stat": "hpCurrent", "delta": -5 }],
      "outcomes": [
        {
          "id": "scout_landmarks",
          "name": "Useful landmarks",
          "weight": 2,
          "text": "You map the ground and commit the landmarks to memory.",
          "effects": [{ "stat": "int", "delta": 1 }]
        },
        {
          "id": "scout_tracks",
          "name": "Tracks in the ground",
          "weight": 2,
          "text": "Old tracks reveal who has passed this way.",
          "effects": [{ "stat": "cun", "delta": 1 }]
        },
        {
          "id": "scout_nothing",
          "name": "Nothing new",
          "weight": 3,
          "text": "The area holds no surprises today.",
          "effects": []
        }
      ]
    },
    {
      "id": "scavenge",
      "name": "Scavenge",
      "description": "Search for supplies, tracks, or useful details.",
      "timeMinutes": 30,
      "costs": [{ "stat": "hpCurrent", "delta": -5 }],
      "outcomes": [
        {
          "id": "scavenge_waterskin",
          "name": "A waterskin",
          "weight": 2,
          "text": "You find a mostly full waterskin in the brush.",
          "effects": [{ "stat": "hpCurrent", "delta": 5 }],
          "supplies": { "rations": 0, "water": 1 }
        },
        {
          "id": "scavenge_armor",
          "name": "Usable armor",
          "weight": 1,
          "text": "You strip a bundle of hardened leather from a wreck.",
          "effects": [],
          "equipmentKey": "scavenged_leather"
        },
        {
          "id": "scavenge_nothing",
          "name": "Nothing useful",
          "weight": 3,
          "text": "You turn over the same stones and find nothing worth carrying.",
          "effects": []
        }
      ]
    },
    {
      "id": "rest",
      "name": "Rest",
      "description": "Catch your breath and recover.",
      "timeMinutes": 60,
      "costs": [],
      "outcomes": [
        {
          "id": "rest_deep",
          "name": "A deep rest",
          "weight": 1,
          "text": "You find a quiet corner and recover properly.",
          "effects": [{ "stat": "hpCurrent", "delta": 20 }, { "stat": "hpCurrent", "delta": 5 }]
        },
        {
          "id": "rest_light",
          "name": "A short rest",
          "weight": 2,
          "text": "You sit for a while and recover some strength.",
          "effects": [{ "stat": "hpCurrent", "delta": 10 }]
        }
      ]
    },
    {
      "id": "hunt",
      "name": "Hunt",
      "description": "Look for game or other food.",
      "timeMinutes": 60,
      "costs": [{ "stat": "hpCurrent", "delta": -10 }],
      "outcomes": [
        {
          "id": "hunt_game",
          "name": "Game",
          "weight": 2,
          "text": "You bring down small game and make a meal of it.",
          "effects": [{ "stat": "hpCurrent", "delta": 5 }],
          "supplies": { "rations": 1, "water": 0 }
        },
        {
          "id": "hunt_nothing",
          "name": "No game",
          "weight": 2,
          "text": "The animals keep their distance and you return empty-handed.",
          "effects": []
        },
        {
          "id": "hunt_injured",
          "name": "A bad fall",
          "weight": 1,
          "text": "You slip on broken ground and come back bruised.",
          "effects": [{ "stat": "hpCurrent", "delta": -8 }]
        }
      ]
    },
    {
      "id": "travel",
      "name": "Travel",
      "description": "Set out for another location; the journey can be interrupted.",
      "timeMinutes": 30,
      "costs": [{ "stat": "hpCurrent", "delta": -5 }],
      "outcomes": [],
      "requiresDestination": true,
      "travelText": "You break camp and set out; the road may have other plans."
    }
  ],
  "biomes": {
    "forest": [
      {
        "id": "forest_scout",
        "name": "Scout the wood",
        "description": "Read the trails and the birds.",
        "timeMinutes": 30,
        "costs": [{ "stat": "hpCurrent", "delta": -4 }],
        "outcomes": [
          { "id": "forest_scout_tracks", "name": "Fresh tracks", "weight": 2, "text": "You find wolf tracks and a goblin trail crossing the same clearing.", "effects": [{ "stat": "dex", "delta": 1 }] },
          { "id": "forest_scout_herbs", "name": "Herb patch", "weight": 1, "text": "You mark a patch of useful herbs for later.", "effects": [], "supplies": { "rations": 0, "water": 1 } },
          { "id": "forest_scout_nothing", "name": "Quiet trees", "weight": 2, "text": "The wood keeps its secrets today.", "effects": [] }
        ]
      },
      {
        "id": "forest_forage",
        "name": "Forage",
        "description": "Search for water, berries and edible roots.",
        "timeMinutes": 45,
        "costs": [{ "stat": "hpCurrent", "delta": -3 }],
        "outcomes": [
          { "id": "forest_forage_water", "name": "A clean stream", "weight": 2, "text": "You fill your waterskin at a cold stream.", "effects": [], "supplies": { "rations": 0, "water": 1 } },
          { "id": "forest_forage_food", "name": "Roots and berries", "weight": 2, "text": "You gather enough food for a day on the road.", "effects": [], "supplies": { "rations": 1, "water": 0 } },
          { "id": "forest_forage_nothing", "name": "Nothing edible", "weight": 2, "text": "Everything you find is bitter or already stripped.", "effects": [] }
        ]
      },
      {
        "id": "forest_rest",
        "name": "Rest under the trees",
        "description": "Catch your breath with your back to a trunk.",
        "timeMinutes": 60,
        "costs": [],
        "outcomes": [
          { "id": "forest_rest_deep", "name": "A deep rest", "weight": 1, "text": "You wake with the light changed and your limbs steadier.", "effects": [{ "stat": "hpCurrent", "delta": 15 }] },
          { "id": "forest_rest_light", "name": "A short rest", "weight": 2, "text": "You sit a while and listen to the wood.", "effects": [{ "stat": "hpCurrent", "delta": 6 }] }
        ]
      },
      {
        "id": "forest_hunt",
        "name": "Hunt",
        "description": "Track game through the undergrowth.",
        "timeMinutes": 90,
        "costs": [{ "stat": "hpCurrent", "delta": -8 }],
        "outcomes": [
          { "id": "forest_hunt_game", "name": "A clean kill", "weight": 2, "text": "You bring down a hare and dress it before the flies find it.", "effects": [], "supplies": { "rations": 2, "water": 0 } },
          { "id": "forest_hunt_wolf", "name": "Wolf scent", "weight": 1, "text": "You find a fresh kill and decide not to stay for the owner.", "effects": [{ "stat": "hpCurrent", "delta": -3 }], "supplies": { "rations": 1, "water": 0 } },
          { "id": "forest_hunt_nothing", "name": "No game", "weight": 2, "text": "The wood is empty of anything worth carrying home.", "effects": [] }
        ]
      },
      {
        "id": "forest_travel",
        "name": "Travel",
        "description": "Set out for another location; the journey can be interrupted.",
        "timeMinutes": 30,
        "costs": [{ "stat": "hpCurrent", "delta": -5 }],
        "outcomes": [],
        "requiresDestination": true,
        "travelText": "You leave the trees and take the next road."
      }
    ]
  }
};
