/* Basic item catalogue. Items are stackable counts stored by the items module; equipment
   remains separate. Battle items can be used from the duel Items move.    Edited by editor.html. */
window.ItemsData = {
  "settings": {
    "starting": { "bandage": 2 },
    "maxStack": 99
  },
  "items": [
    {
      "key": "bandage", "name": "Linen Bandage", "kind": "heal", "heal": 25,
      "price": 8, "battle": true,
      "description": "Stops the bleeding and restores 25 HP."
    },
    {
      "key": "healing_draught", "name": "Healing Draught", "kind": "heal", "heal": 60,
      "price": 22, "battle": true,
      "description": "A bitter green tonic. Restores 60 HP."
    },
    {
      "key": "fire_bomb", "name": "Fire Bomb", "kind": "damage", "damage": 28,
      "price": 18, "battle": true,
      "description": "A clay flask of burning oil. Deals 28 damage in a duel."
    },
    {
      "key": "wolf_pelt", "name": "Wolf Pelt", "kind": "material", "price": 10, "battle": false,
      "description": "A thick grey pelt. Traders will buy it."
    },
    {
      "key": "goblin_ear", "name": "Goblin Ear", "kind": "material", "price": 6, "battle": false,
      "description": "Proof of a kill. Not pleasant to carry."
    }
  ]
};
