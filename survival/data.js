/* Survival content. Hunger, thirst and fatigue are 0-100 (100 is comfortable). Supplies
   are simple counts of rations and waterskins. This is data, not logic.    Edited by editor.html. */
window.SurvivalData = {
  "settings": {
    "start": { "hunger": 100, "thirst": 100, "fatigue": 100, "rations": 2, "water": 2 },
    "decayPerHour": { "hunger": 2, "thirst": 2.8, "fatigue": 1.5 },
    "starvation": { "hungerDamage": 2, "thirstDamage": 3, "intervalMinutes": 30 },
    "eat": { "hunger": 35 },
    "drink": { "thirst": 45 },
    "rest": { "fatigue": 30 },
    "restActionId": "rest",
    "restActionFatigue": 20,
    "maxSupplies": 20
  },
  "labels": {
    "hunger": "Hunger",
    "thirst": "Thirst",
    "fatigue": "Fatigue",
    "rations": "Rations",
    "water": "Water"
  }
};
