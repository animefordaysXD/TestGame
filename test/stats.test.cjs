/* Node tests for the character stat model: derived stats, hidden stats, skill tiers,
   diminishing-returns skill gain, level budgets and data-driven NPC archetypes.
   Run: node test/stats.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/data.js");

const CS = CharacterStats;

// ----- race data and derived stats -------------------------------------------------------
const human = CS.raceFor("human");
assert.equal(human.baseHp, 100, "humans have 100 base HP");
assert.equal(human.baseArmor, 0, "humans have 0 base Armor");
for (const key of ["hp", "str", "dex", "int", "cun", "cha", "wil"])
  assert.equal(human.startingStats[key], 5, `humans start at 5 ${key}`);

const base = CS.createBase("human", { npc: false });
assert.equal(base.stats.hp, 5);
assert.equal(base.stats.hpMax, 150, "Max HP = 100 base + 5 points x 10");
assert.equal(base.stats.hpCurrent, 150);
assert.equal(base.stats.armor, 0);
assert.equal(CS.maxHpFor({ race: "human", stats: { hp: 12 } }), 220, "Max HP = baseHp + hp * hpPerPoint");
assert.equal(CS.armorFor({ race: "human" }, 9), 9, "Armor = race.baseArmor + equippedArmor");
assert.equal(CS.armorFor({ race: "human", equippedArmor: 4 }), 4);

// Armor is never a spendable stat.
assert.equal(CS.spendableKeys.includes("armor"), false);
assert.equal(CS.spendableKeys.includes("hpMax"), false);
for (const def of CS.derivedDefs) assert.notEqual(def.kind, "spendable", `${def.key} is derived`);

// ----- hidden stats ---------------------------------------------------------------------
const playerHidden = CS.hiddenStatsFor(false);
assert.equal(playerHidden.reputation, 0);
assert.equal(playerHidden.hiddenReputation, 0);
assert.equal("corruption" in playerHidden, false, "corruption is NPC-only");

const npcHidden = CS.hiddenStatsFor(true);
assert.equal(npcHidden.corruption, 0, "NPCs get a corruption slot");
assert.equal(npcHidden.reputation, 0);

// ----- skills and display tiers ---------------------------------------------------------
const tierCases = [
  [0, "Unknown"], [1, "Unskilled"], [14, "Unskilled"], [15, "Capable"], [34, "Capable"],
  [35, "Skilled"], [59, "Skilled"], [60, "Very Skilled"], [79, "Very Skilled"],
  [80, "Master"], [94, "Master"], [95, "Legend"], [100, "Legend"]
];
for (const [value, label] of tierCases)
  assert.equal(CS.skillTierLabel(value), label, `${value} maps to ${label}`);

assert.equal(CS.skillTier(-5).value, 0, "negative skill values clamp to 0");
assert.equal(CS.skillTier(500).value, 100, "skill values clamp to 100");

// Diminishing returns: the same effort buys fewer points as the skill grows.
const lowGain = CS.diminishingGain(0, 10);
const midGain = CS.diminishingGain(50, 10);
const highGain = CS.diminishingGain(90, 10);
assert.equal(lowGain, 10, "a fresh skill gains the full amount");
assert.ok(midGain < lowGain && midGain >= 1, "a mid skill gains less");
assert.equal(highGain, 1, "a near-legend skill only gains the minimum");
assert.equal(CS.diminishingGain(100, 10), 0, "a maxed skill cannot gain more");
assert.equal(CS.diminishingGain(50, 0), 0);

const trainee = CS.createBase("human", { npc: false });
const before = trainee.skills.swords;
const gain = CS.addSkillPoints(trainee, "swords", 10);
assert.equal(gain.before, before);
assert.equal(gain.gained, 10, "a new swordsman gains the full starting amount");
assert.equal(trainee.skills.swords, 10);
assert.equal(gain.tier.label, "Unskilled");
assert.equal(CS.addSkillPoints(trainee, "not_a_skill", 5), null, "unknown skills are ignored");

// ----- levels and archetype allocation --------------------------------------------------
assert.equal(CS.levelBudget(1), 0);
assert.equal(CS.levelBudget(2), 3, "each level grants 3 points");
assert.equal(CS.levelBudget(10), 27);

const banditStats = CS.createBase("human").stats;
const split = CS.allocatePoints(banditStats, 12, "bandit");
assert.deepEqual(split, { hp: 0, str: 2, dex: 6, int: 0, cun: 4, cha: 0, wil: 0 },
  "bandit weights 3 DEX / 2 CUN / 1 STR split 12 points deterministically");
assert.equal(Object.values(split).reduce((sum, n) => sum + n, 0), 12, "the whole budget is spent");
assert.equal(split.armor, undefined, "Armor is never allocated");

const knightStats = CS.createBase("human").stats;
const knightSplit = CS.allocatePoints(knightStats, 6, "knight");
assert.ok(knightSplit.str > knightSplit.dex && knightSplit.hp > knightSplit.dex, "a knight focuses STR and HP");

const lordStats = CS.createBase("human").stats;
const lordSplit = CS.allocatePoints(lordStats, 9, "scheming_lord");
assert.ok(lordSplit.int > 0 && lordSplit.cun > 0 && lordSplit.cha > 0, "a scheming lord spreads across INT, CUN and CHA");

const peasantStats = CS.createBase("human").stats;
const peasantSplit = CS.allocatePoints(peasantStats, 9, "peasant");
assert.ok(peasantSplit.hp > 0 && peasantSplit.str > 0 && peasantSplit.wil > 0, "a peasant grows HP, STR and WIL");

const veteran = CS.createBase("human", { npc: true });
veteran.archetype = { key: "bandit", label: "Bandit" };
CS.levelCharacter(veteran, 6, "bandit");
assert.equal(veteran.level, 6);
assert.equal(veteran.statPointsSpent, 15, "level 6 spent 15 points");
assert.equal(CS.spendableKeys.reduce((sum, key) => sum + (veteran.stats[key] - 5), 0), 15,
  "the level budget lands in the spendable stats");

const snapshot = JSON.stringify(veteran.stats);
CS.levelCharacter(veteran, 6, "bandit");
assert.equal(JSON.stringify(veteran.stats), snapshot, "re-applying the same level spends nothing new");
assert.equal(veteran.stats.armor, 0, "levels never buy Armor");

CS.levelCharacter(veteran, 7, "bandit");
assert.equal(veteran.statPointsSpent, 18, "the next level adds 3 more points");

// ----- legacy migration -----------------------------------------------------------------
const legacy = {
  race: "human",
  level: 1,
  archetype: { key: "knight", label: "Knight" },
  stats: {
    hp: 64, hpMax: 100, stamina: 50, mana: 20, armor: 6,
    strength: 11, war: 5, diplomacy: 8, personalCombat: 9,
    moneyManagement: 2, intrigue: 3, intelligence: 7
  }
};
CS.normalise(legacy, { npc: true });
assert.equal(legacy.stats.hpCurrent, 64, "old current HP becomes the resource");
assert.equal(legacy.stats.str, 11, "Strength maps to STR");
assert.equal(legacy.stats.int, 7, "Intelligence maps to INT");
assert.equal(legacy.stats.cun, 3, "Intrigue maps to CUN");
assert.equal(legacy.stats.cha, 8, "Diplomacy maps to CHA");
assert.equal(legacy.stats.stamina, undefined, "stamina is removed");
assert.equal(legacy.stats.mana, undefined, "mana is removed");
assert.equal(legacy.stats.armor, 6, "old armor is kept as equipped armor");
assert.equal(legacy.statPointsSpent, 0, "a level-1 legacy character has no allocation");

const legacyVeteran = {
  race: "human", level: 4, archetype: { key: "knight", label: "Knight" },
  stats: { hp: 70, hpMax: 100, stamina: 40, strength: 10, intelligence: 6, diplomacy: 6, intrigue: 2 }
};
CS.normalise(legacyVeteran, { npc: true });
assert.equal(legacyVeteran.level, 4);
assert.equal(legacyVeteran.statPointsSpent, 9, "legacy levels allocate 3 points per level");
assert.ok(legacyVeteran.stats.str > 10 && legacyVeteran.stats.hp > 5, "the knight archetype spends the legacy budget");
assert.equal(legacyVeteran.hiddenStats.corruption, 0, "legacy NPCs gain the hidden stats");

// ----- files stay deterministic ---------------------------------------------------------
for (const file of ["../characters/statsData.js", "../characters/stats.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("stats test passed");
