/* Ledger content. Saved NPC records are references to character identities, not copies of
   their full state. Recognition rules are data-driven and can add classifications such as
   Rival after repeated non-lethal encounters. */
window.LedgerData = {
  "settings": {
    "rivalAfter": 5,
    "tradingPartnerAfter": 10,
    "recordedRelationLabel": "Known",
    "allowBeasts": false
  },
  "recognitions": [
    {
      "id": "rival",
      "label": "Rival",
      "event": "combat",
      "count": 5,
      "excludeOutcomes": ["kill", "subdued"],
      "description": "Fought repeatedly without a final kill."
    },
    {
      "id": "trading_partner",
      "label": "Trading Partner",
      "event": "trade",
      "count": 10,
      "description": "Has done steady business with the player."
    },
    {
      "id": "rescued",
      "label": "Rescued",
      "event": "rescue",
      "count": 1,
      "description": "Was helped back to their feet by the player."
    }
  ]
};
