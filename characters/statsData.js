/* Shared character content for every character (main character and NPCs).
   This is data, not logic. The rules that read it live in characters/stats.js.

   Main stats
   - "spendable" stats are the seven level-up pools (HP, STR, DEX, INT, CUN, CHA, WIL).
     A level grants settings.levelStatPoints points to spend across them, never Armor.
   - "derived" stats are recalculated from the race and equipment; they cannot be spent.
       hpMax = race.baseHp + stats.hp * settings.hpPerPoint
       armor = race.baseArmor + equippedArmor
   - "resource" stats are current values that track a derived maximum (hpCurrent vs hpMax).

   Races supply base HP, innate armor and starting values for the spendable stats. Only
   Humans exist today; the shape is ready for dragonkind, orcs and other races.

   Skills use a hidden 0-100 value. skillTiers maps that value to the label players see.
   Gains use a diminishing-returns curve (settings.skillGain).

   npcArchetypes are the level-up weight tables for generated NPCs. A weight decides how
   the (level - 1) * settings.levelStatPoints points are split; skills are starting values.    Edited by editor.html. */
window.CharacterStatsData = {
  "settings": {
    "hpPerPoint": 10,
    "levelStatPoints": 3,
    "skillMax": 100,
    "skillGain": { "base": 10, "exponent": 1.2, "minimum": 1 },
    "defaultRace": "human",
    "xp": { "base": 100, "exponent": 1.25, "maxLevel": 100 }
  },

  "ranks": [
    { "key": "F", "label": "F", "min": 1, "max": 10, "xpMultiplier": 1 },
    { "key": "E", "label": "E", "min": 11, "max": 20, "xpMultiplier": 0.85 },
    { "key": "D", "label": "D", "min": 21, "max": 30, "xpMultiplier": 0.7 },
    { "key": "C", "label": "C", "min": 31, "max": 40, "xpMultiplier": 0.55 },
    { "key": "B", "label": "B", "min": 41, "max": 50, "xpMultiplier": 0.4 },
    { "key": "A", "label": "A", "min": 51, "max": 60, "xpMultiplier": 0.25 },
    { "key": "S", "label": "S", "min": 61, "max": 100, "xpMultiplier": 0.1 }
  ],

  "races": [
    {
      "key": "human",
      "label": "Human",
      "nature": "race",
      "baseHp": 100,
      "baseArmor": 0,
      "baseDodge": 5,
      "baseXp": 12,
      "startingStats": { "hp": 5, "str": 5, "dex": 5, "int": 5, "cun": 5, "cha": 5, "wil": 5 }
    },
    {
      "key": "wolf",
      "label": "Wolf",
      "nature": "beast",
      "baseHp": 30,
      "baseArmor": 1,
      "baseDodge": 20,
      "baseXp": 8,
      "startingStats": { "hp": 3, "str": 6, "dex": 9, "int": 2, "cun": 3, "cha": 2, "wil": 4 }
    },
    {
      "key": "goblin",
      "label": "Goblin",
      "nature": "race",
      "baseHp": 55,
      "baseArmor": 2,
      "baseDodge": 12,
      "baseXp": 14,
      "startingStats": { "hp": 4, "str": 6, "dex": 7, "int": 5, "cun": 6, "cha": 3, "wil": 3 }
    },
    {
      "key": "direwolf",
      "label": "Direwolf",
      "nature": "beast",
      "baseHp": 45,
      "baseArmor": 2,
      "baseDodge": 22,
      "baseXp": 16,
      "startingStats": { "hp": 4, "str": 7, "dex": 10, "int": 2, "cun": 4, "cha": 2, "wil": 4 }
    },
    {
      "key": "cave_bear",
      "label": "Cave Bear",
      "nature": "beast",
      "baseHp": 80,
      "baseArmor": 3,
      "baseDodge": 6,
      "baseXp": 24,
      "startingStats": { "hp": 6, "str": 10, "dex": 5, "int": 2, "cun": 2, "cha": 1, "wil": 6 }
    },
    {
      "key": "boar",
      "label": "Boar",
      "nature": "beast",
      "baseHp": 40,
      "baseArmor": 2,
      "baseDodge": 8,
      "baseXp": 10,
      "startingStats": { "hp": 4, "str": 7, "dex": 5, "int": 1, "cun": 3, "cha": 1, "wil": 4 }
    },
    {
      "key": "giant_spider",
      "label": "Giant Spider",
      "nature": "beast",
      "baseHp": 50,
      "baseArmor": 2,
      "baseDodge": 24,
      "baseXp": 18,
      "startingStats": { "hp": 4, "str": 6, "dex": 9, "int": 1, "cun": 5, "cha": 1, "wil": 3 }
    },
    {
      "key": "young_dragon",
      "label": "Young Dragon",
      "nature": "beast",
      "baseHp": 120,
      "baseArmor": 5,
      "baseDodge": 12,
      "baseXp": 50,
      "startingStats": { "hp": 7, "str": 11, "dex": 7, "int": 6, "cun": 6, "cha": 7, "wil": 8 }
    },
    {
      "key": "orc",
      "label": "Orc",
      "nature": "race",
      "baseHp": 75,
      "baseArmor": 3,
      "baseDodge": 8,
      "baseXp": 22,
      "startingStats": { "hp": 6, "str": 8, "dex": 6, "int": 4, "cun": 4, "cha": 3, "wil": 5 }
    },
    {
      "key": "werewolf",
      "label": "Werewolf",
      "nature": "race",
      "baseHp": 90,
      "baseArmor": 3,
      "baseDodge": 18,
      "baseXp": 30,
      "startingStats": { "hp": 6, "str": 9, "dex": 8, "int": 5, "cun": 5, "cha": 4, "wil": 6 }
    }
  ],

  "stats": [
    {
      "key": "hp", "label": "HP", "short": "HP", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Each point adds 10 Max HP."
    },
    {
      "key": "str", "label": "Strength", "short": "STR", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Melee damage, weapon and armor requirements, and future Strength checks."
    },
    {
      "key": "dex", "label": "Dexterity", "short": "DEX", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Speed, crit chance and dodge chance. Scales combat, it is not a flat bonus."
    },
    {
      "key": "int", "label": "Intelligence", "short": "INT", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Magic, dialogue options and how strategically an NPC thinks."
    },
    {
      "key": "cun", "label": "Cunning", "short": "CUN", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Scheming and intrigue. High INT plus CUN is a shadow mastermind."
    },
    {
      "key": "cha", "label": "Charisma", "short": "CHA", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Leadership. Low CHA invites mutiny, rebellion and being ignored by lords."
    },
    {
      "key": "wil", "label": "Willpower", "short": "WIL", "kind": "spendable",
      "min": 1, "max": 100, "start": 5,
      "description": "Mental resistance. Reserved for fear, mind control and similar effects."
    },
    {
      "key": "hpCurrent", "label": "Current HP", "short": "HP", "kind": "resource",
      "min": 0, "max": 1, "track": "hpMax",
      "description": "Current health, clamped to Max HP."
    },
    {
      "key": "hpMax", "label": "Max HP", "short": "MaxHP", "kind": "derived",
      "min": 1, "max": 100000, "formula": "baseHp + hp * hpPerPoint",
      "description": "Derived from the race's base HP plus the HP points spent."
    },
    {
      "key": "armor", "label": "Armor", "short": "Armor", "kind": "derived",
      "min": 0, "max": 100000, "formula": "baseArmor + equippedArmor",
      "description": "Derived from the race's innate armor plus worn equipment. Never spendable."
    }
  ],

  "hiddenStats": [
    {
      "key": "reputation", "label": "Reputation", "min": -100, "max": 100, "default": 0,
      "npc": true, "description": "How the world currently views the character."
    },
    {
      "key": "hiddenReputation", "label": "Hidden Reputation", "min": -100, "max": 100, "default": 0,
      "npc": true, "description": "The true reputation. Overrides public reputation once the character is exposed."
    },
    {
      "key": "corruption", "label": "Corruption", "min": 0, "max": 100, "default": 0,
      "npc": true, "npcOnly": true,
      "description": "Reserved for future mind-control and cultist mechanics."
    }
  ],

  "skills": [
    { "key": "swords", "label": "Swords", "short": "Sword", "group": "combat" },
    { "key": "shield", "label": "Shield", "short": "Shield", "group": "combat" },
    { "key": "spears", "label": "Spears", "short": "Spear", "group": "combat" },
    { "key": "bow", "label": "Bow", "short": "Bow", "group": "combat" },
    { "key": "farming", "label": "Farming", "short": "Farm", "group": "non-combat" },
    { "key": "stewardship", "label": "Stewardship", "short": "Steward", "group": "non-combat" },
    { "key": "smithing", "label": "Smithing", "short": "Smith", "group": "craft" },
    { "key": "hunting", "label": "Hunting", "short": "Hunt", "group": "wild" },
    { "key": "foraging", "label": "Foraging", "short": "Forage", "group": "wild" },
    { "key": "animal_handling", "label": "Animal Handling", "short": "Beast", "group": "wild" }
  ],

  "skillTiers": [
    { "key": "unknown", "label": "Unknown", "min": 0, "max": 0 },
    { "key": "unskilled", "label": "Unskilled", "min": 1, "max": 14 },
    { "key": "capable", "label": "Capable", "min": 15, "max": 34 },
    { "key": "skilled", "label": "Skilled", "min": 35, "max": 59 },
    { "key": "very_skilled", "label": "Very Skilled", "min": 60, "max": 79 },
    { "key": "master", "label": "Master", "min": 80, "max": 94 },
    { "key": "legend", "label": "Legend", "min": 95, "max": 100 }
  ],

  "npcArchetypes": [
    {
      "key": "bandit", "label": "Bandit",
      "description": "A quick, scheming raider who lives off the road.",
      "weights": { "dex": 3, "cun": 2, "str": 1 },
      "skills": { "swords": 10, "bow": 8 }
    },
    {
      "key": "beast", "label": "Beast",
      "description": "A wild animal that fights on instinct, with claws, fangs or bulk.",
      "weights": { "str": 3, "dex": 2, "hp": 2 },
      "skills": {}
    },
    {
      "key": "raider", "label": "Raider",
      "description": "A disciplined orc warrior who fights in a pack and respects strength.",
      "weights": { "str": 3, "hp": 2, "wil": 1 },
      "skills": { "swords": 9, "spears": 7 }
    },
    {
      "key": "knight", "label": "Knight",
      "description": "A disciplined fighter in heavy steel.",
      "weights": { "str": 3, "hp": 2, "cha": 1 },
      "skills": { "swords": 12, "shield": 14, "spears": 6 }
    },
    {
      "key": "scheming_lord", "label": "Scheming Lord",
      "description": "A ruler who wins with words, spies and quiet murders.",
      "weights": { "int": 3, "cun": 3, "cha": 2 },
      "skills": { "stewardship": 10 }
    },
    {
      "key": "peasant", "label": "Peasant",
      "description": "A hard-working commoner with a stubborn will to live.",
      "weights": { "hp": 2, "str": 2, "wil": 1 },
      "skills": { "farming": 14, "stewardship": 5 }
    }
  ]
};
