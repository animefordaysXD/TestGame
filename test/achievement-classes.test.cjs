/* Tests for the achievement and class frameworks.
   Run: node test/achievement-classes.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

global.window = global;
require("../achievement/data.js");
require("../achievement/achievement.js");
require("../classes/data.js");
require("../classes/classes.js");

function buildWorld(seed = 901) {
  const world = build({ seed });
  world.engine.register(createAchievementModule());
  world.engine.register(createClassesModule());
  world.engine.flush();
  return world;
}

function spawn(world, overrides = {}) {
  const npc = world.characters.spawn(0, {
    source: "populace", locationId: "loc_village", level: 1, ...overrides
  });
  world.engine.flush();
  return npc;
}

function fight(world, loser, data = {}) {
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", loserId: loser.id, outcome: "kill", initiative: "player", ...data }
  });
  world.engine.flush();
}

// ----- Duelist: legacy duels only ------------------------------------------
{
  const world = buildWorld(901);
  const victim = spawn(world, { relation: { value: -60, type: "bandit" } });
  for (let i = 0; i < 4; i++) fight(world, victim);
  assert.equal(world.engine.modules.get("achievement").isUnlocked("duelist"), false);
  fight(world, victim);
  assert.equal(world.engine.modules.get("achievement").isUnlocked("duelist"), true, "five duels unlock Duelist");
  assert.equal(world.engine.modules.get("classes").isUnlocked("duelist"), true, "the class unlocks with the achievement");
  fight(world, victim, { battle: true });
  assert.equal(world.engine.modules.get("achievement").progress("duelist").value, 5, "tactical battles do not add duel progress");
}

// ----- Murderer: innocent people only --------------------------------------
{
  const world = buildWorld(902);
  const innocent = spawn(world, { relation: { value: 0, type: "neutral" } });
  const hostile = spawn(world, { relation: { value: -60, type: "bandit" } });
  const beast = spawn(world, { name: "Wolf", race: "wolf", species: "wolf", nature: "beast", relation: { value: -60, type: "beast" } });
  for (let i = 0; i < 5; i++) fight(world, hostile);
  for (let i = 0; i < 5; i++) fight(world, beast);
  assert.equal(world.engine.modules.get("achievement").progress("murderer").value, 0, "hostile and beast kills are not murders");
  for (let i = 0; i < 4; i++) fight(world, innocent);
  assert.equal(world.engine.modules.get("achievement").isUnlocked("murderer"), false);
  fight(world, innocent);
  assert.equal(world.engine.modules.get("achievement").isUnlocked("murderer"), true, "five innocent kills unlock Murderer");
  assert.equal(world.engine.modules.get("classes").isUnlocked("murderer"), true);
}

// ----- Beast Tamer: combat tames only --------------------------------------
{
  const world = buildWorld(903);
  const achievement = world.engine.modules.get("achievement");
  for (let i = 0; i < 4; i++) {
    world.engine.fire({ type: "taming:tamed", data: { id: `b${i}`, method: "combat" } });
  }
  world.engine.fire({ type: "taming:tamed", data: { id: "n1", method: "noncombat" } });
  world.engine.flush();
  assert.equal(achievement.isUnlocked("beast_tamer"), false);
  assert.equal(achievement.progress("beast_tamer").value, 4, "non-combat taming does not count");
  world.engine.fire({ type: "taming:tamed", data: { id: "b5", method: "combat" } });
  world.engine.flush();
  assert.equal(achievement.isUnlocked("beast_tamer"), true, "five combat tames unlock Beast Tamer");
  assert.equal(world.engine.modules.get("classes").isUnlocked("beast_tamer"), true);
  world.engine.fire({ type: "taming:tamed", data: { id: "b6", method: "combat" } });
  world.engine.flush();
  assert.equal(achievement.progress("beast_tamer").value, 5, "progress is capped once unlocked");

  const cls = world.engine.modules.get("classes");
  cls.unlock("gambler", "test");
  assert.equal(cls.select("gambler").ok, true);
  assert.equal(cls.selected().key, "gambler");
  assert.equal(cls.has("gambler"), true);
  assert.equal(cls.has("beast_tamer"), false, "only the selected class is active");
}

// ----- High Roller: casino winnings, not gold held -------------------------
{
  const world = buildWorld(904);
  const achievement = world.engine.modules.get("achievement");
  world.engine.fire({ type: "casino:won", data: { amount: 600 } });
  world.engine.flush();
  assert.equal(achievement.progress("high_roller").value, 600);
  world.player.gold = 5000;
  assert.equal(achievement.progress("high_roller").value, 600, "possessing gold does not count");
  world.engine.fire({ type: "casino:won", data: { amount: 500 } });
  world.engine.flush();
  assert.equal(achievement.isUnlocked("high_roller"), true);
  assert.equal(world.engine.modules.get("classes").isUnlocked("gambler"), true);
}

// ----- report() interface + save/load --------------------------------------
{
  const world = buildWorld(905);
  const achievement = world.engine.modules.get("achievement");
  achievement.report("casinoGoldWon", 250, { source: "test" });
  world.engine.flush();
  assert.equal(achievement.progress("high_roller").value, 250, "modules can report a metric");
  world.engine.modules.get("classes").unlock("beast_tamer", "test");
  world.engine.modules.get("classes").select("beast_tamer");

  const saved = world.engine.serialize();
  const loaded = buildWorld(906);
  loaded.engine.load(saved);
  loaded.engine.flush();
  const restoredAchievement = loaded.engine.modules.get("achievement");
  const restoredClasses = loaded.engine.modules.get("classes");
  assert.equal(restoredAchievement.progress("high_roller").value, 250, "achievement progress survives save/load");
  assert.equal(restoredClasses.isUnlocked("beast_tamer"), true, "unlocked classes survive save/load");
  assert.equal(restoredClasses.selected().key, "beast_tamer", "selected class survives save/load");
}

for (const file of ["../achievement/achievement.js", "../achievement/data.js", "../classes/classes.js", "../classes/data.js"]) {
  const text = require("node:fs").readFileSync(require("node:path").join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("achievement classes test passed");
