/* Pet and summon templates. This module is architectural only: nothing here is used by
   the current party or combat flow. Future summons can be connected through combatants(). */
window.SummonsData = {
  "settings": {
    "maxActivePerOwner": 3,
    "defaultDurationTicks": 24
  },
  "templates": [
    {
      "key": "bound_wolf",
      "name": "Bound Wolf",
      "kind": "pet",
      "creatureType": "wolf",
      "level": 2,
      "combatEligible": true,
      "durationTicks": 0,
      "description": "A trained animal companion, distinct from a recruited NPC."
    },
    {
      "key": "lesser_familiar",
      "name": "Lesser Familiar",
      "kind": "summon",
      "creatureType": "spirit",
      "level": 1,
      "combatEligible": true,
      "durationTicks": 12,
      "description": "A short-lived magical familiar."
    },
    {
      "key": "bone_servant",
      "name": "Bone Servant",
      "kind": "summon",
      "creatureType": "undead",
      "level": 2,
      "combatEligible": true,
      "durationTicks": 24,
      "description": "A temporary necromantic minion."
    }
  ]
};
