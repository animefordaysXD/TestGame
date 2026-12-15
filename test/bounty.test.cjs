/* Tests for capture restraint, jail handover and bounties.
   Run: node test/bounty.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

global.window = global;
require("../crime/data.js");
require("../crime/crime.js");
require("../bounty/data.js");
require("../bounty/bounty.js");

function buildWorld(seed = 9801) {
  const world = build({ seed });
  world.engine.register(createCrimeModule());
  world.engine.register(createBountyModule());
  world.engine.flush();
  return world;
}

function spawn(world, overrides = {}) {
  const npc = world.characters.spawn(0, {
    source: "mob", role: "Goblin Raider", race: "goblin", species: "goblin", nature: "race",
    relation: { value: -60, type: "bandit" }, locationId: "loc_wood", level: 2,
    bounty: { amount: 100, source: "test" }, ...overrides
  });
  world.engine.flush();
  return npc;
}

// Restraint requires rope and a captured state.
{
  const world = buildWorld(9801);
  const npc = spawn(world);
  assert.equal(world.characters.restrain(npc.id).reason, "not_captured", "only captured NPCs can be restrained");
  npc.state = "captured";
  assert.equal(world.characters.restrain(npc.id).reason, "rope", "rope is required");
  world.items.add("rope", 1);
  const bound = world.characters.restrain(npc.id);
  assert.equal(bound.ok, true);
  assert.equal(npc.restrained, true);
  assert.equal(world.items.count("rope"), 1, "using rope as a tool does not consume it");
}

// Killing a bounty target pays half once.
{
  const world = buildWorld(9802);
  const npc = spawn(world);
  const before = world.player.gold;
  world.engine.fire({ type: "combat:ended", data: { winnerId: "main", loserId: npc.id, outcome: "kill" } });
  world.engine.flush();
  assert.equal(world.player.gold, before + 50, "a bounty kill pays half");
  const second = world.engine.modules.get("bounty").claimKill(npc.id);
  assert.equal(second.ok, false, "the same bounty cannot be claimed twice");
}

// Live delivery requires restraint and the jail, then pays gross minus fee.
{
  const world = buildWorld(9803);
  const npc = spawn(world);
  npc.state = "captured";
  world.items.add("rope", 1);
  world.characters.restrain(npc.id);
  world.engine.state.modules.locations.currentId = "loc_wood";
  assert.equal(world.engine.modules.get("bounty").deliver(npc.id).reason, "away", "delivery only works at the jail");
  world.engine.state.modules.locations.currentId = "loc_castle";
  const before = world.player.gold;
  const delivered = world.engine.modules.get("bounty").deliver(npc.id);
  assert.equal(delivered.ok, true);
  assert.equal(delivered.gross, 100);
  assert.equal(delivered.fee, 10);
  assert.equal(delivered.net, 90);
  assert.equal(world.player.gold, before + 90, "live delivery pays the full bounty minus the fee");
  assert.equal(npc.delivered, true);
  assert.equal(world.engine.modules.get("bounty").deliver(npc.id).ok, false, "duplicate delivery is rejected");
  assert.equal(world.characters.remainsAt("loc_castle").some((entry) => entry.id === npc.id), false, "delivered prisoners leave the remains list");
}

console.log("bounty test passed");
