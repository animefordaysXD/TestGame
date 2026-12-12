/* Travel content and tuning. This is data, not logic.
   Travel advances in `minutesPerCheck` (default 5) chunks. After each chunk the travel
   module rolls once: `chancePercent` is the chance of an interruption per check, and
   `chanceByBiome` can override it for the destination biome. When a check succeeds, one
   enabled event is picked by `weight`, travel pauses, and the mainCharacter module
   applies its `effects`. The player resumes with the Continue travel button.

   Event shape:
     { id, name, text, weight, enabled, effects: [{ stat, delta }] }
   Stat keys come from characters/statsData.js. Armor is ignored (equipment owns it).
   Positive events pause travel too; set `enabled: false` to keep a template without
   rolling it.
   chanceByBiome optionally overrides chancePercent for the destination biome.
   Edited by editor.html. Keep the object below strict JSON (quoted keys, no comments, no
   trailing commas); put notes in this header instead. */
window.TravelData = {
  "minutesPerCheck": 5,
  "stages": [
    { "key": "departure", "maxProgress": 20, "text": "You leave the last roofs behind and the road opens ahead." },
    { "key": "countryside", "maxProgress": 45, "text": "Fields and hedgerows give way to rougher country. The party settles into the march." },
    { "key": "midway", "maxProgress": 70, "text": "The journey is half done. The light shifts and the road narrows between taller ground." },
    { "key": "weary", "maxProgress": 90, "text": "Hours on the road are telling. Boots are heavier and the destination is close." },
    { "key": "approach", "maxProgress": 100, "text": "The destination comes into view. The last stretch is quiet." }
  ],
  "chancePercent": 8,
  "chanceByBiome": {
    "grassland": 6,
    "forest": 7,
    "hills": 7,
    "coast": 7,
    "desert": 9,
    "mountains": 10,
    "swamp": 9,
    "tundra": 10,
    "jungle": 10,
    "wasteland": 10
  },
  "events": [
    {
      "id": "rough_ground",
      "name": "Rough ground",
      "weight": 3,
      "enabled": true,
      "text": "The trail turns to broken stone and you lose your footing more than once.",
      "effects": [{ "stat": "hpCurrent", "delta": -5 }]
    },
    {
      "id": "cold_rain",
      "name": "Cold rain",
      "weight": 2,
      "enabled": true,
      "text": "A cold rain settles in. By the time it passes you are soaked and shivering.",
      "effects": [{ "stat": "hpCurrent", "delta": -4 }, { "stat": "hpCurrent", "delta": -2 }]
    },
    {
      "id": "game_trail",
      "name": "A game trail",
      "weight": 2,
      "enabled": true,
      "text": "You find a clean game trail that cuts a long bend out of the road.",
      "effects": [{ "stat": "hpCurrent", "delta": 4 }]
    },
    {
      "id": "wayside_shrine",
      "name": "A wayside shrine",
      "weight": 1,
      "enabled": true,
      "text": "A small shrine stands beside the road. You leave an offering and steady yourself.",
      "effects": [{ "stat": "int", "delta": 5 }]
    },
    {
      "id": "turned_ankle",
      "name": "A turned ankle",
      "weight": 1,
      "enabled": true,
      "text": "A loose stone rolls under your boot. You hobble on, bruised.",
      "effects": [{ "stat": "hpCurrent", "delta": -4 }]
    },
    {
      "id": "friendly_trader",
      "name": "A friendly trader",
      "weight": 2,
      "enabled": true,
      "text": "A trader heading the other way shares water and news before moving on.",
      "effects": [{ "stat": "hpCurrent", "delta": 5 }, { "stat": "int", "delta": 2 }]
    },
    {
      "id": "abandoned_camp",
      "name": "An abandoned camp",
      "weight": 2,
      "enabled": true,
      "text": "A cold firepit and a half-collapsed tent sit just off the road.",
      "effects": [],
      "choices": [
        { "key": "search", "label": "Search the camp", "text": "You find a little coin and useful scraps.", "effects": [{ "stat": "hpCurrent", "delta": 3 }] },
        { "key": "leave", "label": "Leave it alone", "text": "You keep to the road.", "effects": [] }
      ]
    },
    {
      "id": "injured_traveler",
      "name": "An injured traveler",
      "weight": 2,
      "enabled": true,
      "text": "A traveler sits against a milestone, holding a bloodied leg.",
      "effects": [],
      "choices": [
        { "key": "help", "label": "Help them", "text": "You bind the wound. They thank you and share what they know.", "effects": [{ "stat": "hpCurrent", "delta": 2 }, { "stat": "int", "delta": 2 }] },
        { "key": "question", "label": "Question them", "text": "They tell you what they saw before you move on.", "effects": [{ "stat": "int", "delta": 3 }] },
        { "key": "pass", "label": "Pass by", "text": "You leave them to the road.", "effects": [] }
      ]
    },
    {
      "id": "suspicious_group",
      "name": "A suspicious group",
      "weight": 2,
      "enabled": true,
      "text": "Three armed figures watch from the treeline, making no effort to hide.",
      "effects": [],
      "choices": [
        { "key": "avoid", "label": "Take the long way around", "text": "You lose time but avoid a fight.", "effects": [{ "stat": "hpCurrent", "delta": -2 }] },
        { "key": "ready", "label": "Prepare for an ambush", "text": "You make it clear you are ready. They fade back into the trees.", "effects": [] },
        { "key": "approach", "label": "Approach them", "text": "They demand a toll. You pay and move on.", "effects": [{ "stat": "hpCurrent", "delta": -1 }] }
      ]
    },
    {
      "id": "merchant_caravan",
      "name": "A merchant caravan",
      "weight": 1,
      "enabled": true,
      "text": "A small caravan has stopped to water its animals.",
      "effects": [],
      "choices": [
        { "key": "talk", "label": "Talk with the merchants", "text": "They share news and a little food.", "effects": [{ "stat": "hpCurrent", "delta": 3 }, { "stat": "int", "delta": 1 }] },
        { "key": "continue", "label": "Keep moving", "text": "You nod and continue.", "effects": [] }
      ]
    }
  ]
};
