/* Class definitions. A class is unlocked by an achievement key; the class module owns the
   unlocked/selected state. Future fields are intentionally present but empty: abilities,
   passives and branches can be filled without changing the slice shape. */
window.ClassData = {
  "settings": {
    "autoSelectFirst": true
  },
  "classes": [
    {
      "key": "beast_tamer",
      "name": "Beast Tamer",
      "achievement": "beast_tamer",
      "description": "Animal handling and non-combat taming.",
      "abilities": [],
      "passives": [],
      "branches": []
    },
    {
      "key": "gambler",
      "name": "Gambler",
      "achievement": "high_roller",
      "description": "Fortune favours the bold.",
      "abilities": [],
      "passives": [],
      "branches": []
    },
    {
      "key": "duelist",
      "name": "Duelist",
      "achievement": "duelist",
      "description": "A veteran of single combat.",
      "abilities": [],
      "passives": [],
      "branches": []
    },
    {
      "key": "murderer",
      "name": "Murderer",
      "achievement": "murderer",
      "description": "A reputation written in blood.",
      "abilities": [],
      "passives": [],
      "branches": []
    }
  ]
};
