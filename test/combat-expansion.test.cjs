/* Node tests for per-part armor, encumbrance, survival combat modifiers, mana and AI targeting.
   Run: node test/combat-expansion.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../equipment/data.js");
require("../equipment/equipment.js");
require("../survival/data.js");
require("../survival/survival.js");
require("../combat/data.js");
CombatData.settings.randomEventChancePercent = 0;
CombatData.settings.statusEffects = false;
CombatData.settings.baseAccuracy = 1;
require("../combat/combat.js");

function build(seed = 20261215) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const chars = createCharactersModule();
  const equipment = createEquipmentModule();
  const survival = createSurvivalModule();
  const combat = createCombatModule();
  engine.register(main);
  engine.register(chars);
  engine.register(equipment);
  engine.register(survival);
  engine.register(combat);
  const player = main.save({ name: "Expansion Tester", gender: "female", age: 28 });
  engine.flush();
  return { engine, main, chars, equipment, survival, combat, player };
}

const world = build();
const B = CharacterBody;

// Per-part armor and natural anatomy armor.
world.engine.fire({ type: "equipment:add", data: { key: "chain_shirt" } });
world.engine.fire({ type: "equipment:add", data: { key: "leather_cap" } });
world.engine.fire({ type: "equipment:add", data: { key: "leather_greaves" } });
world.engine.fire({ type: "equipment:add", data: { key: "traveler_boots" } });
world.engine.flush();
const armorByPart = world.equipment.armorByPart();
assert.ok(armorByPart.torso >= 4, "the chain shirt armors the torso");
assert.ok(armorByPart.head >= 1, "the leather cap armors the head");
assert.ok(armorByPart.leftArm >= 4, "the chain shirt armors the arm");
assert.equal(world.equipment.armorForPart ? world.equipment.armorForPart("torso") : armorByPart.torso, armorByPart.torso);

// Encumbrance scales with weight and Strength.
world.character = world.player;
world.player.stats.str = 1;
const burden = world.equipment.encumbrance();
assert.ok(burden.total > 0);
assert.ok(burden.ratio > 0.6, "the test load is heavy for a Strength 1 character");
assert.ok(burden.dodgePenalty > 0, "heavy armor reduces dodge");
assert.ok(burden.movePenalty > 0, "heavy armor burdens movement");
world.player.stats.str = 20;
const light = world.equipment.encumbrance();
assert.ok(light.dodgePenalty < burden.dodgePenalty, "a stronger character carries the same load better");

// Per-part armor reduces only that part's incoming damage.
const humanBody = B.create("human");
const armored = { body: humanBody, armor: 0, armorByPart: { torso: 6 }, baseDodge: 0, dex: 5, survival: { attackMultiplier: 1 }, encumbrance: {} };
const unarmored = { body: humanBody, armor: 0, armorByPart: {}, baseDodge: 0, dex: 5, survival: { attackMultiplier: 1 }, encumbrance: {} };
assert.equal(world.combat.partArmor(armored, "torso"), 6);
assert.equal(world.combat.partArmor(unarmored, "torso"), 0);
assert.ok(world.combat.partArmor(armored, "head") < 6, "torso armor does not protect the head");

// Survival condition directly changes combat accuracy and dodge.
const survivalState = world.engine.state.modules.survival;
survivalState.hunger = 10;
survivalState.thirst = 10;
survivalState.fatigue = 10;
const bad = world.survival.combatModifiers();
assert.ok(bad.attackMultiplier < 1, "low hunger/thirst/fatigue reduces attack");
assert.ok(bad.dodgeBonus < 0, "low survival condition reduces dodge");
survivalState.hunger = 100;
survivalState.thirst = 100;
survivalState.fatigue = 100;
const good = world.survival.combatModifiers();
assert.ok(good.attackMultiplier >= 1, "healthy survival does not penalize attack");
assert.ok(good.dodgeBonus > 0, "excellent survival gives a small dodge bonus");

// Mana exists, can be spent and regenerates over time.
assert.equal(world.main.mana(), 20);
assert.equal(world.main.manaMax(), 20);
assert.equal(world.main.spendMana(5, "test"), true);
assert.equal(world.main.mana(), 15);
assert.equal(world.main.spendMana(99, "test"), false, "mana cannot be overspent");
assert.equal(world.main.restoreMana(2, "test"), 17);
world.engine.state.modules.mainCharacter.character.mana = 0;
world.engine.step(60);
assert.equal(world.main.mana(), 1, "mana regenerates on the hourly tick");

// AI targeting: neck preference yields to a reliable torso when the neck is too hard.
const wolf = { name: "Wolf", species: "wolf", nature: "beast", archetype: "", body: B.create("wolf"), baseDodge: 0, dex: 5, survival: { attackMultiplier: 1 }, encumbrance: {} };
const target = { name: "Target", body: B.create("human"), baseDodge: 0, dex: 5, survival: { attackMultiplier: 1 }, encumbrance: {}, armorByPart: {} };
target.body.parts.head.accuracy = 0.1;
target.body.parts.neck.accuracy = 0.05;
target.body.parts.torso.accuracy = 1;
world.engine.rng.next = () => 0.1;
assert.equal(world.combat.chooseEnemyTarget(wolf, target), "torso", "a wolf abandons an impossible neck shot");
target.body.parts.neck.accuracy = 1;
world.engine.rng.next = () => 0.1;
assert.equal(world.combat.chooseEnemyTarget(wolf, target), "neck", "a viable neck becomes the wolf's priority");

// Outlaws still prefer the head/neck when they are viable.
const outlaw = { name: "Outlaw", species: "human", nature: "race", archetype: "bandit", body: B.create("human"), baseDodge: 0, dex: 5, survival: { attackMultiplier: 1 }, encumbrance: {} };
target.body.parts.head.accuracy = 1;
target.body.parts.neck.accuracy = 1;
world.engine.rng.next = () => 0;
const outlawTarget = world.combat.chooseEnemyTarget(outlaw, target);
assert.ok(["head", "neck"].includes(outlawTarget), "an outlaw prioritizes a viable head/neck");

console.log("combat expansion test passed");
