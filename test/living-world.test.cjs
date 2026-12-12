/* Tests for periodic corpse-triggered encounters. Run: node test/living-world.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

function corpse(world, options = {}) {
  const npc = world.characters.spawn(0, {
    source: "mob", mobKey: "grey_wolf", race: "wolf", species: "wolf", nature: "beast",
    locationId: "loc_wood", level: 2, ...options
  });
  world.engine.flush();
  world.characters.markDefeated({ loserId: npc.id, outcome: "kill" });
  world.engine.flush();
  return npc;
}

// 1. One corpse periodically rolls for a hostile encounter.
{
  const world = build({ seed: 101, currentId: "loc_wood" });
  const body = corpse(world);
  const restore = stub(world.engine, [0, 0, 0, 0, 0, 0]);
  const result = world.world.checkCorpses({ force: true });
  restore();
  assert.equal(result.ok, true);
  assert.equal(result.corpseId, body.id);
  assert.ok(result.cooldownUntil > world.engine.now.tick);
  const spawned = Object.values(world.engine.state.modules.characters.temp)
    .filter((character) => character.source === "corpse_event");
  assert.equal(spawned.length, 1, "one corpse produces one encounter enemy");
  assert.equal(spawned[0].tags.includes("corpse_encounter"), true);
  assert.ok(world.world.status().lastCorpseEvent);
}

// 2. Multiple corpses create more opportunities, but a success still stops the cycle.
{
  const world = build({ seed: 102, currentId: "loc_wood" });
  corpse(world);
  corpse(world, { locationId: "loc_road", mobKey: "wild_boar", race: "boar", species: "boar" });
  const restore = stub(world.engine, [0.99, 0, 0, 0, 0, 0]);
  const result = world.world.checkCorpses({ force: true });
  restore();
  assert.equal(result.ok, true);
  assert.ok(result.checked >= 2, "the failed first corpse does not stop the second roll");
  const spawned = Object.values(world.engine.state.modules.characters.temp)
    .filter((character) => character.source === "corpse_event");
  assert.equal(spawned.length, 1, "only one enemy is spawned per cycle");
}

// 3. A successful spawn activates the global encounter cooldown.
{
  const world = build({ seed: 103, currentId: "loc_wood" });
  corpse(world);
  let restore = stub(world.engine, [0, 0, 0, 0]);
  const first = world.world.checkCorpses({ force: true });
  restore();
  assert.equal(first.ok, true);
  const second = world.world.checkCorpses({ force: true });
  assert.equal(second.skipped, "cooldown");
  assert.ok(second.until > world.engine.now.tick);
}

// 4. Multiple corpses cannot independently bypass the global cooldown.
{
  const world = build({ seed: 104, currentId: "loc_wood" });
  corpse(world);
  corpse(world, { locationId: "loc_road", mobKey: "wild_boar", race: "boar", species: "boar" });
  let restore = stub(world.engine, [0, 0, 0, 0]);
  world.world.checkCorpses({ force: true });
  restore();
  const before = Object.values(world.engine.state.modules.characters.temp)
    .filter((character) => character.source === "corpse_event").length;
  restore = stub(world.engine, [0, 0, 0, 0]);
  const blocked = world.world.checkCorpses({ force: true });
  restore();
  const after = Object.values(world.engine.state.modules.characters.temp)
    .filter((character) => character.source === "corpse_event").length;
  assert.equal(blocked.skipped, "cooldown");
  assert.equal(after, before, "the second corpse cannot force a second spawn through cooldown");
}

// 5. Cleaned-up corpses stop contributing.
{
  const world = build({ seed: 105, currentId: "loc_wood" });
  const body = corpse(world);
  world.characters.cleanRemains(body.id);
  world.engine.flush();
  assert.equal(world.world.eligibleCorpses().length, 0);
  const restore = stub(world.engine, [0, 0, 0, 0]);
  const result = world.world.checkCorpses({ force: true });
  restore();
  assert.equal(result.skipped, "no_corpses");
}

// 6. A corpse created by the encounter system cannot create another encounter loop.
{
  const world = build({ seed: 106, currentId: "loc_wood" });
  body: {
    const body = corpse(world);
    const restore = stub(world.engine, [0, 0, 0, 0]);
    const result = world.world.checkCorpses({ force: true });
    restore();
    world.engine.flush();
    const spawned = Object.values(world.engine.state.modules.characters.temp)
      .find((character) => character.source === "corpse_event");
    assert.ok(spawned && spawned.id === result.npcId);
    world.characters.markDefeated({ loserId: spawned.id, outcome: "kill" });
    world.engine.flush();
    world.characters.cleanRemains(body.id);
    world.engine.flush();
  }
  assert.equal(world.world.eligibleCorpses().some((entry) => entry.source === "corpse_event"), false,
    "encounter-spawned corpses are excluded");
  world.engine.state.modules.world.corpseCooldownUntil = null;
  const restore = stub(world.engine, [0, 0, 0, 0]);
  const result = world.world.checkCorpses({ force: true });
  restore();
  assert.equal(result.skipped, "no_corpses");
}

// Encounter probability is configurable by corpse type and location.
{
  const world = build({ seed: 107 });
  const animal = corpse(world, { locationId: "loc_wood" });
  const human = corpse(world, { locationId: "loc_village", mobKey: "", race: "human", species: "human", nature: "race" });
  const animalChance = world.world.corpseChance(world.characters.remainsAt("loc_wood")[0]);
  const humanChance = world.world.corpseChance(world.characters.remainsAt("loc_village")[0]);
  assert.ok(animalChance > 0 && humanChance > 0);
  assert.notEqual(animalChance, humanChance, "corpse type and site hostility change the chance");
}

console.log("living world test passed");
