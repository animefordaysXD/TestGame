/* Party content. The party is a small directly accompanying group, not an army.
   Active tactical combat is capped at five combatants per side including the player. */
window.PartyData = {
  "settings": {
    "maxCombatants": 5,
    "minRelation": 45,
    "baseAcceptPercent": 20,
    "relationWeight": 0.55,
    "reputationWeight": 0.15,
    "maxAcceptPercent": 95,
    "considerTicks": 144,
    "refusalTicks": 288,
    "decisionRelationBonus": 10,
    "refusalPenalty": 12
  },
  "formation": {
    "front": ["Knight", "Guard", "Watchman", "Mercenary", "Bandit", "Outlaw", "Raider", "Warrior", "Smith", "Villager"],
    "back": ["Hunter", "Scout", "Healer", "Scholar", "Trader", "Peddler", "Acolyte", "Bowman", "Mage"]
  },
  "restrictedRoles": {
    "King": "They cannot abandon the throne.",
    "Queen": "They cannot abandon the throne.",
    "Commander": "They are bound to their command.",
    "Captain": "They are bound to their post.",
    "Mayor": "The settlement depends on them.",
    "Guildmaster": "Their guild duties keep them here."
  },
  "paymentRequired": {
    "Mercenary": 18,
    "Outlaw": 10,
    "Cutpurse": 8
  },
  "defaultFormation": "front"
};
