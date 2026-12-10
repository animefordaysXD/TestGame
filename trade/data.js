/* Trade content. NPCs stock a small random selection of catalogue gear plus trail
   supplies. Prices are deliberately simple and data-driven.    Edited by editor.html. */
window.TradeData = {
  "settings": {
    "minOffers": 2,
    "maxOffers": 4,
    "sellMultiplier": 0.5,
    "levelPriceBonus": 0.04,
    "alwaysSupplies": true
  },
  "rarityPrices": {
    "common": 14,
    "uncommon": 34,
    "rare": 80,
    "legendary": 180,
    "unique": 340
  },
  "supplies": [
    {
      "id": "rations",
      "name": "Trail rations",
      "price": 6,
      "rations": 1,
      "water": 0,
      "description": "A day of dry food for the road."
    },
    {
      "id": "water",
      "name": "Waterskin refill",
      "price": 4,
      "rations": 0,
      "water": 1,
      "description": "Clean water, enough for a long walk."
    }
  ]
};
