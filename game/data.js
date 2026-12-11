/* Game content: the opening journal and framing text. This is data, not logic.
   Objective types:
     visit   - complete after visiting the `site` key or any site with `siteKind`
     action  - complete after any area action resolves
     victory - complete after the main character wins a fight
   Labels and hints support {start}, {tavern} and {site}. Keep the object below strict JSON
   (quoted keys, no comments, no trailing commas); put notes in this header instead. */
window.GameData = {
  "title": "The Greyreach",
  "tagline": "A cold road, an old tavern, and a world that does not wait.",
  "opening": "You arrive with what you carry and no one waiting for you. Find your feet, learn the road, and survive what the Greyreach sends.",
  "completeText": "The journal is clear for now. The road, the tavern and the wilds remain.",
  "siteText": {
    "broken_wheel": "Warm light spills from the tavern door. Inside, voices rise and fall over the smell of old ale and wet wool.",
    "greywatch_castle": "Grey stone rises above the village. The gate is open, but the guards watch every stranger who passes.",
    "abandoned_shack": "The shack leans into the wind. Its door hangs open, and something small moves in the dark beyond it.",
    "greywatch_village": "Greywatch Village is a huddle of timber, smoke and muddy lanes. Farmers, carters and a few hard-eyed strangers share the road.",
    "hunters_guild": "A low hall of antlers, oiled leather and hanging pelts. Hunters come here to trade trophies, argue over trails and take the guild's coin.",
    "greywatch_blacksmith": "Sparks jump across the stone floor. Kaldra's hammer falls in a steady rhythm, and the heat rolls out into the lane.",
    "greywatch_market": "Awnings and handcarts crowd the square. Prices rise and fall with the rumour of the day, and Mira's ledger misses nothing.",
    "greywatch_backstreets": "The lane narrows between leaning walls. Wash-water runs in the gutter, doors are barred early, and someone is always watching from a doorway.",
    "old_stone_road": "The old stone road runs out of the village and into the hills. Weeds split the paving, and the wind carries no sound of company.",
    "whispering_wood": "The trees close over the path. Somewhere ahead, branches shift without wind.",
    "mistfall_bay": "Salt hangs in the air. Below the cliff, the sea worries at black rocks and the mist swallows the horizon.",
    "ashen_ridge": "The ridge is bare and grey. Old fire scars mark the stones, and the wind cuts across the heights.",
    "blackfen_marsh": "Black water lies between the reeds. The ground gives under every step, and the fog does not move.",
    "dustglass_waste": "Heat shimmers over cracked earth. The waste stretches away in every direction, bright and empty.",
    "pale_reach": "Snow covers the tundra in a thin, hard skin. The world is very quiet here.",
    "sunder_peak": "The mountain road climbs into cold air. Far below, the Greyreach looks small enough to hold in one hand.",
    "greywatch_temple": "The chapel is small and very old. Candles burn in the dark, and the stone floor is worn smooth by generations of knees.",
    "greywatch_docks": "Rope, tar and river water. Flat boats crowd the jetty, and dockhands argue over cargo beneath a sky the colour of pewter.",
    "wanderers_camp": "A ring of tents and cook fires sits off the road. Travellers trade news here, and nobody asks too many questions.",
    "old_watchtower": "A broken tower stands on the ridge, its upper floors open to the wind. Signal fires once burned here; now only birds nest in the stones.",
    "reedwater_ford": "A shallow ford crosses the marsh channel. Reeds close in on both banks, and the water is brown and quick.",
    "salt_mine": "Timber props hold up a black mouth in the hillside. Salt dust whitens the ground, and the air tastes sharp and dry."
  },
  "fallbackText": "The road is quiet for now. It will not stay that way.",
  "objectives": [
    {
      "key": "arrive",
      "label": "Reach {start}",
      "hint": "The village is where your story starts.",
      "type": "visit",
      "site": "{start}"
    },
    {
      "key": "look",
      "label": "Take an action in the village",
      "hint": "Choose Scout, Scavenge, Rest or Hunt in the Actions panel.",
      "type": "action"
    },
    {
      "key": "road",
      "label": "Follow the old road",
      "hint": "Travel to {site} and see what waits there.",
      "type": "visit",
      "site": "old_stone_road"
    },
    {
      "key": "fight",
      "label": "Defeat a hostile",
      "hint": "Look around dangerous places until something hostile finds you, then win the fight.",
      "type": "victory",
      "after": "road"
    },
    {
      "key": "tavern",
      "label": "Return to {tavern}",
      "hint": "End the first road at the tavern.",
      "type": "visit",
      "siteKind": "tavern",
      "after": "fight"
    }
  ]
};
