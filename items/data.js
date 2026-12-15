/* Basic item catalogue. Items are stackable counts stored by the items module; equipment
   remains separate. Battle items can be used from the duel Items move.    Edited by editor.html. */
window.ItemsData = {
  "settings": {
    "starting": {
      "bandage": 2
    },
    "maxStack": 99
  },
  "items": [
    {
      "key": "bandage",
      "name": "Linen Bandage",
      "kind": "heal",
      "heal": 10,
      "partHeal": 25,
      "parts": ["*"],
      "stopsBleeding": true,
      "blood": 8,
      "price": 8,
      "battle": true,
      "description": "Wraps one wound, restoring 25 HP to a chosen body part and stopping bleeding."
    },
    {
      "key": "healing_draught",
      "name": "Healing Draught",
      "kind": "heal",
      "heal": 15,
      "partHeal": 60,
      "parts": ["*"],
      "stopsBleeding": false,
      "price": 22,
      "battle": true,
      "description": "A bitter green tonic. Restores 60 HP to one chosen body part."
    },
    {
      "key": "fire_bomb",
      "name": "Fire Bomb",
      "kind": "damage",
      "damage": 28,
      "price": 18,
      "battle": true,
      "description": "A clay flask of burning oil. Deals 28 damage in a duel."
    },
    {
      "key": "wolf_pelt",
      "name": "Wolf Pelt",
      "kind": "material",
      "price": 10,
      "battle": false,
      "description": "A thick grey pelt. Traders will buy it."
    },
    {
      "key": "goblin_ear",
      "name": "Goblin Ear",
      "kind": "material",
      "price": 6,
      "battle": false,
      "description": "Proof of a kill. Not pleasant to carry."
    },
    {
      "key": "herb_poultice",
      "name": "Herb Poultice",
      "kind": "heal",
      "heal": 5,
      "partHeal": 15,
      "parts": ["*"],
      "stopsBleeding": true,
      "blood": 4,
      "price": 5,
      "battle": true,
      "description": "Crushed silverleaf and clean cloth. Restores 15 HP to a chosen part and stops bleeding."
    },
    {
      "key": "moonwater",
      "name": "Moonwater",
      "kind": "heal",
      "heal": 10,
      "partHeal": 35,
      "parts": ["*"],
      "stopsBleeding": false,
      "price": 15,
      "battle": true,
      "description": "Cold water caught under a full moon. Restores 35 HP to one chosen body part."
    },
    {
      "key": "splint",
      "name": "Wooden Splint",
      "kind": "heal",
      "heal": 0,
      "partHeal": 20,
      "parts": ["leftLeg", "rightLeg", "leftArm", "rightArm"],
      "stopsBleeding": false,
      "price": 10,
      "battle": true,
      "description": "Straight wood and linen strips. Restores 20 HP to an arm or leg."
    },
    {
      "key": "medicine_kit",
      "name": "Field Medicine Kit",
      "kind": "heal",
      "heal": 20,
      "partHeal": 45,
      "parts": ["*"],
      "stopsBleeding": true,
      "blood": 15,
      "price": 35,
      "battle": false,
      "description": "Needles, thread, splints and clean dressings. Restores 45 HP to a chosen part, closes bleeding and restores blood."
    },
    {
      "key": "throwing_knife",
      "name": "Throwing Knife",
      "kind": "damage",
      "damage": 12,
      "price": 12,
      "battle": true,
      "description": "A balanced blade for a quick throw. Deals 12 damage."
    },
    {
      "key": "smoke_flask",
      "name": "Smoke Flask",
      "kind": "damage",
      "damage": 8,
      "price": 10,
      "battle": true,
      "description": "A clay flask of choking smoke. Deals 8 damage and buys a breath."
    },
    {
      "key": "iron_ore",
      "name": "Iron Ore",
      "kind": "material",
      "price": 9,
      "battle": false,
      "description": "A heavy lump of ore. Kaldra pays well for clean iron."
    },
    {
      "key": "silverleaf",
      "name": "Silverleaf",
      "kind": "material",
      "price": 12,
      "battle": false,
      "description": "A pale medicinal herb. Useful to healers and worth carrying."
    },
    {
      "key": "marsh_reed",
      "name": "Marsh Reed",
      "kind": "material",
      "price": 4,
      "battle": false,
      "description": "Tough reed for rope, thatch and weaving."
    },
    {
      "key": "wolf_fang",
      "name": "Wolf Fang",
      "kind": "material",
      "price": 8,
      "battle": false,
      "description": "A curved fang. A trophy, a charm, or a few coins."
    },
    {
      "key": "tower_key",
      "name": "Tower Key",
      "kind": "material",
      "price": 0,
      "battle": false,
      "description": "A rusted iron key from the old watchtower."
    },
    {
      "key": "temple_relic",
      "name": "Temple Relic",
      "kind": "material",
      "price": 0,
      "battle": false,
      "description": "A small worn relic from the Quiet Chapel. It feels important."
    },
    {
      "key": "salt",
      "name": "Salt",
      "kind": "material",
      "price": 3,
      "battle": false,
      "description": "A sack of grey salt. Useful for preserving food and worth a few coins."
    },
    {
      "key": "survival_knife",
      "name": "Survival Knife",
      "kind": "tool",
      "category": "tool",
      "price": 8,
      "battle": false,
      "description": "A short, sturdy knife for skinning, gutting and cutting snares."
    },
    {
      "key": "rope",
      "name": "Rope",
      "kind": "tool",
      "category": "tool",
      "price": 6,
      "battle": false,
      "description": "Stout hemp rope. Used to restrain a captured prisoner; not consumed by ordinary use."
    },
    {
      "key": "bear_pelt",
      "name": "Bear Pelt",
      "kind": "material",
      "price": 18,
      "battle": false,
      "description": "A heavy brown pelt, thick enough for winter cloaks."
    },
    {
      "key": "bait",
      "name": "Bait",
      "kind": "material",
      "price": 3,
      "battle": false,
      "description": "Strips of dried meat and strong-smelling fat. Beasts notice it."
    },
    {
      "key": "meat",
      "name": "Raw Meat",
      "kind": "material",
      "price": 4,
      "battle": false,
      "description": "Fresh meat wrapped in a leaf. A tamed beast will eat it."
    },
    {
      "key": "boar_tusk",
      "name": "Boar Tusk",
      "kind": "material",
      "price": 7,
      "battle": false,
      "description": "A curved tusk. Carvers and charm-makers both want it."
    },
    {
      "key": "spider_silk",
      "name": "Spider Silk",
      "kind": "material",
      "price": 12,
      "battle": false,
      "description": "Strong, sticky strands wound into a grey bundle."
    },
    {
      "key": "dragon_scale",
      "name": "Dragon Scale",
      "kind": "material",
      "price": 60,
      "battle": false,
      "description": "A scale the colour of hammered bronze. It is still warm."
    },
    {
      "key": "orc_tusk",
      "name": "Orc Tusk",
      "kind": "material",
      "price": 9,
      "battle": false,
      "description": "A cracked tusk taken as proof from an orc raider."
    },
    {
      "key": "werewolf_fang",
      "name": "Werewolf Fang",
      "kind": "material",
      "price": 25,
      "battle": false,
      "description": "A long fang that aches faintly under a full moon."
    }
  ]
};
