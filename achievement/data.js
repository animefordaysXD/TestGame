/* Achievement definitions. Events are authoritative domain events; the module only
   counts them. Add a new achievement by adding a row here. `event` is the event name
   without the `event:` prefix; `match` is a set of exact payload fields (with `duel`
   meaning a non-tactical fight). `amountField` names a numeric payload value; omit it
   for one count per event. Keep this object strict JSON. */
window.AchievementData = {
  "settings": {
    "maxTracked": 80
  },
  "achievements": [
    {
      "key": "high_roller",
      "name": "High Roller",
      "description": "Win 1,000 gold in a casino.",
      "category": "Fortune",
      "metric": "casinoGoldWon",
      "event": "casino:won",
      "amountField": "amount",
      "target": 1000
    },
    {
      "key": "duelist",
      "name": "Duelist",
      "description": "Win 5 duels.",
      "category": "Combat",
      "metric": "duelWins",
      "event": "combat:ended",
      "target": 5,
      "match": { "winnerId": "main", "duel": true }
    },
    {
      "key": "murderer",
      "name": "Murderer",
      "description": "Kill 5 innocent NPCs.",
      "category": "Infamy",
      "metric": "innocentKills",
      "event": "combat:ended",
      "target": 5,
      "match": { "winnerId": "main", "innocent": true, "outcome": "kill" }
    },
    {
      "key": "beast_tamer",
      "name": "Beast Tamer",
      "description": "Successfully tame 5 mobs through combat.",
      "category": "Wilds",
      "metric": "combatTames",
      "event": "taming:tamed",
      "target": 5,
      "match": { "method": "combat" }
    }
  ]
};
