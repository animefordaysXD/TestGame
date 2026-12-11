/* Node tests for survival: decay, food, water, rest and starvation damage.
   Run: node test/survival.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../survival/data.js");
require("../survival/survival.js");

function buildEngine(seed = 20261206) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const survival = createSurvivalModule();
  engine.register(main);
  engine.register(survival);
  const character = main.save({ name: "Survivor", gender: "female", age: 28 });
  engine.flush();
  return { engine, main, survival, character };
}

const world = buildEngine();
assert.deepEqual(world.survival.values(), {
  hunger: 100, thirst: 100, fatigue: 100, rations: 2, water: 2
}, "a new character starts fed, watered and rested");

// Ten hours of game time decay the needs.
world.engine.step(60);   // 60 ticks x 10 minutes = 600 minutes
world.engine.flush();
const afterTenHours = world.survival.values();
assert.ok(afterTenHours.hunger < 100, "hunger falls over time");
assert.ok(afterTenHours.thirst < 100, "thirst falls over time");
assert.ok(afterTenHours.fatigue < 100, "fatigue falls over time");
assert.ok(afterTenHours.hunger > 70, "a single long walk does not empty hunger instantly");

// Eat and drink consume supplies and restore the need.
const beforeEat = world.survival.values();
world.survival.eat();
world.engine.flush();
const afterEat = world.survival.values();
assert.equal(afterEat.rations, beforeEat.rations - 1);
assert.ok(afterEat.hunger > beforeEat.hunger);
world.survival.drink();
world.engine.flush();
const afterDrink = world.survival.values();
assert.equal(afterDrink.water, beforeEat.water - 1);
assert.ok(afterDrink.thirst > beforeEat.thirst);

// Supplies can arrive from actions or trade.
world.survival.addSupplies(2, 1, "test");
world.engine.flush();
assert.equal(world.survival.values().rations, afterEat.rations + 2);
assert.equal(world.survival.values().water, afterDrink.water + 1);

// Resting restores fatigue.
const fatigueBefore = world.survival.values().fatigue;
world.survival.rest();
world.engine.flush();
assert.ok(world.survival.values().fatigue > fatigueBefore);

// An action outcome can deliver supplies and rest fatigue.
const fatigueBeforeAction = world.survival.values().fatigue;
world.engine.fire({
  type: "action:resolved",
  data: { actionId: "hunt", supplies: { rations: 1, water: 0 } }
});
world.engine.flush();
assert.equal(world.survival.values().rations, afterEat.rations + 3);
world.engine.fire({ type: "action:resolved", data: { actionId: "rest" } });
world.engine.flush();
assert.ok(world.survival.values().fatigue >= fatigueBeforeAction);

// Starvation and dehydration hurt, but only after a full interval at zero.
const hpBefore = world.character.stats.hpCurrent;
const state = world.engine.state.modules.survival;
state.hunger = 0;
state.thirst = 0;
state.lastDamageMinute = world.engine.now.minutes;
world.engine.step(3);   // 30 minutes, exactly one interval
world.engine.flush();
assert.equal(world.character.stats.hpCurrent, hpBefore - 5, "zero hunger and thirst deal 2 + 3 damage");
assert.ok(world.survival.values().hunger === 0);

// Sleeping resets fatigue.
state.fatigue = 20;
world.engine.fire({ type: "town:slept", data: {} });
world.engine.flush();
assert.equal(world.survival.values().fatigue, 100);

// A night's sleep is safe even at zero hunger and thirst: it cannot kill the character.
{
  const night = buildEngine(7777);
  const nightState = night.engine.state.modules.survival;
  nightState.hunger = 0;
  nightState.thirst = 0;
  nightState.lastMinutes = night.engine.now.minutes;
  nightState.lastDamageMinute = night.engine.now.minutes;
  const hpBefore = night.character.stats.hpCurrent;
  night.engine.fire({ type: "town:sleepBegan", data: {} });
  night.engine.flush();
  night.engine.step(48);   // eight hours
  night.engine.flush();
  night.engine.fire({ type: "town:slept", data: {} });
  night.engine.flush();
  assert.equal(night.character.stats.hpCurrent, hpBefore, "sleep cannot kill through hunger or thirst");
  assert.ok(night.survival.values().hunger >= 5, "sleep leaves a little hunger");
  assert.ok(night.survival.values().thirst >= 5, "sleep leaves a little thirst");
  assert.equal(night.survival.values().fatigue, 100, "sleep restores fatigue");
}

// Save/load keeps the needs and supplies.
const saved = world.engine.serialize();
const other = buildEngine(4040);
other.engine.load(saved);
other.engine.flush();
assert.deepEqual(other.survival.values(), world.survival.values());

for (const file of ["../survival/survival.js", "../survival/data.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("survival test passed");
