/* Human NPC loot profiles. A profile is chosen by role first, then archetype, then species
   or nature. Every entry is data: gold ranges, item stacks, and equipment keys or filters.
   Higher-level NPCs scale gently; hostility adds a little coin and a small rarity upgrade,
   but never guarantees valuable gear. Edited by editor.html. */
window.LootData = {
  "settings": {
    "enabled": true,
    "levelGoldPerLevel": 1.4,
    "levelChancePerLevel": 2.5,
    "hostilityChancePerPoint": 0.15,
    "maxLevelChance": 35,
    "rarityByLevel": [
      { "maxLevel": 1, "rarities": ["common"] },
      { "maxLevel": 3, "rarities": ["common", "uncommon"] },
      { "maxLevel": 6, "rarities": ["common", "uncommon", "rare"] },
      { "maxLevel": 10, "rarities": ["uncommon", "rare"] },
      { "maxLevel": 100, "rarities": ["rare", "legendary"] }
    ]
  },
  "roleProfiles": {
    "Villager": "peasant",
    "Pilgrim": "peasant",
    "Woodcutter": "peasant",
    "Dockhand": "peasant",
    "Traveller": "peasant",
    "Reed-cutter": "peasant",
    "Miner": "peasant",
    "Acolyte": "peasant",
    "Beggar": "peasant",
    "Servant": "servant",
    "Carter": "peasant",
    "Apprentice": "smith",
    "Smith": "smith",
    "Hunter": "hunter",
    "Scout": "hunter",
    "Peddler": "merchant",
    "River Trader": "merchant",
    "Salt Trader": "merchant",
    "Ferryman": "merchant",
    "Fence": "merchant",
    "Trader": "merchant",
    "Clerk": "merchant",
    "Watchman": "guard",
    "Guard": "guard",
    "Overseer": "guard",
    "Knight": "knight",
    "Mercenary": "knight",
    "Outlaw": "bandit",
    "Smuggler": "bandit",
    "Deserter": "bandit",
    "Claim Jumper": "bandit",
    "Cutpurse": "bandit",
    "Lookout": "bandit",
    "Bandit": "bandit",
    "Raider": "bandit",
    "Healer": "healer",
    "Innkeeper": "merchant",
    "Stablehand": "servant"
  },
  "profiles": {
    "peasant": {
      "label": "Commoner",
      "gold": [1, 6],
      "items": [
        { "key": "bandage", "chance": 18, "min": 1, "max": 1 },
        { "key": "meat", "chance": 25, "min": 1, "max": 2 },
        { "key": "salt", "chance": 12, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "traveler_cloak", "chance": 14 },
        { "key": "work_gloves", "chance": 10 },
        { "key": "woodcutter_axe", "chance": 8 }
      ],
      "guaranteed": []
    },
    "servant": {
      "label": "Servant",
      "gold": [1, 5],
      "items": [
        { "key": "bandage", "chance": 22, "min": 1, "max": 1 },
        { "key": "salt", "chance": 18, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "work_gloves", "chance": 20 },
        { "key": "traveler_cloak", "chance": 12 }
      ],
      "guaranteed": []
    },
    "bandit": {
      "label": "Bandit",
      "gold": [4, 14],
      "hostilityCoins": true,
      "items": [
        { "key": "bandage", "chance": 30, "min": 1, "max": 2 },
        { "key": "bait", "chance": 18, "min": 1, "max": 2 }
      ],
      "equipment": [
        { "key": "iron_dagger", "chance": 28 },
        { "key": "scavenged_leather", "chance": 22 },
        { "key": "wooden_club", "chance": 18 },
        { "kind": "weapon", "weaponType": "dagger", "rarity": "common", "chance": 18 },
        { "kind": "armor", "armorType": "leather", "rarity": "common", "chance": 22 },
        { "kind": "weapon", "weaponType": "sword", "rarity": "uncommon", "chance": 8 }
      ],
      "guaranteed": [
        { "key": "iron_dagger" }
      ]
    },
    "guard": {
      "label": "Guard",
      "gold": [6, 16],
      "items": [
        { "key": "bandage", "chance": 45, "min": 1, "max": 2 },
        { "key": "tower_key", "chance": 8, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "leather_cap", "chance": 35 },
        { "key": "padded_gambeson", "chance": 24 },
        { "key": "iron_shortsword", "chance": 28 },
        { "key": "ashwood_spear", "chance": 18 },
        { "kind": "armor", "armorType": "mail", "rarity": "uncommon", "chance": 10 }
      ],
      "guaranteed": [
        { "key": "leather_cap" }
      ]
    },
    "knight": {
      "label": "Knight",
      "gold": [10, 24],
      "items": [
        { "key": "bandage", "chance": 50, "min": 1, "max": 2 }
      ],
      "equipment": [
        { "key": "chain_shirt", "chance": 36 },
        { "key": "iron_helm", "chance": 30 },
        { "key": "leather_greaves", "chance": 24 },
        { "key": "knights_broadsword", "chance": 12 },
        { "key": "tempered_longsword", "chance": 18 },
        { "key": "war_pike", "chance": 8 },
        { "kind": "armor", "armorType": "plate", "rarity": "rare", "chance": 6 }
      ],
      "guaranteed": [
        { "key": "chain_shirt" }
      ]
    },
    "merchant": {
      "label": "Merchant",
      "gold": [12, 30],
      "items": [
        { "key": "salt", "chance": 45, "min": 1, "max": 2 },
        { "key": "silverleaf", "chance": 30, "min": 1, "max": 2 },
        { "key": "bandage", "chance": 25, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "traveler_cloak", "chance": 30 },
        { "key": "leather_cap", "chance": 10 }
      ],
      "guaranteed": []
    },
    "smith": {
      "label": "Smith",
      "gold": [4, 12],
      "items": [
        { "key": "iron_ore", "chance": 35, "min": 1, "max": 2 },
        { "key": "salt", "chance": 12, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "woodcutter_axe", "chance": 22 },
        { "key": "iron_dagger", "chance": 18 },
        { "key": "leather_bracers", "chance": 14 }
      ],
      "guaranteed": []
    },
    "hunter": {
      "label": "Hunter",
      "gold": [3, 10],
      "items": [
        { "key": "meat", "chance": 45, "min": 1, "max": 2 },
        { "key": "wolf_pelt", "chance": 25, "min": 1, "max": 1 },
        { "key": "survival_knife", "chance": 12, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "hunting_bow", "chance": 22 },
        { "key": "scavenged_leather", "chance": 18 },
        { "key": "boar_spear", "chance": 8 }
      ],
      "guaranteed": []
    },
    "healer": {
      "label": "Healer",
      "gold": [6, 16],
      "items": [
        { "key": "bandage", "chance": 60, "min": 1, "max": 3 },
        { "key": "herb_poultice", "chance": 35, "min": 1, "max": 2 },
        { "key": "silverleaf", "chance": 30, "min": 1, "max": 2 },
        { "key": "medicine_kit", "chance": 8, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "traveler_cloak", "chance": 18 }
      ],
      "guaranteed": []
    },
    "named": {
      "label": "Notable",
      "gold": [20, 45],
      "items": [
        { "key": "temple_relic", "chance": 30, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "kind": "weapon", "rarity": "rare", "chance": 35 },
        { "kind": "armor", "rarity": "rare", "chance": 30 }
      ],
      "special": [
        { "key": "temple_relic", "chance": 25, "min": 1, "max": 1 },
        { "key": "tower_key", "chance": 20, "min": 1, "max": 1 }
      ],
      "guaranteed": []
    },
    "default": {
      "label": "Wanderer",
      "gold": [2, 8],
      "items": [
        { "key": "bandage", "chance": 20, "min": 1, "max": 1 }
      ],
      "equipment": [
        { "key": "traveler_cloak", "chance": 10 }
      ],
      "guaranteed": []
    }
  }
};
