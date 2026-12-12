/* Tests for staged travel, travel choices and the dormant summons foundation.
   Run: node test/travel-summons.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

// 10-12. Journeys advance through stages and report real progress.
const world = build({ seed: 1001 });
const started = world.travel.start({
  destinationId: "loc_village", destinationName: "Greywatch Village",
  originId: "loc_market", originName: "Greywatch Market",
  destinationBiomeKey: "grassland", distance: 2, durationMinutes: 20
}, 0);
world.engine.flush();
assert.ok(started.active);
assert.equal(world.engine.state.modules.travel.durationMinutes, 20);
assert.equal(world.engine.state.modules.travel.stageKey, "departure");
assert.ok(world.engine.state.modules.travel.stageText.length > 0);

let restore = stub(world.engine, [0.99, 0.99]);
world.travel.advance(0, { minutes: 5 });
world.engine.flush();
restore();
assert.equal(world.engine.state.modules.travel.elapsedMinutes, 5);
assert.equal(world.engine.state.modules.travel.progressPercent, 25);
assert.equal(world.engine.state.modules.travel.stageKey, "countryside");

restore = stub(world.engine, [0.99, 0.99]);
world.travel.advance(0, { minutes: 5 });
world.engine.flush();
restore();
assert.equal(world.engine.state.modules.travel.stageKey, "midway");

// 13-15. Choice events pause travel and resolve with consequences.
world.engine.state.modules.travel.paused = false;
world.engine.state.modules.travel.lastEvent = null;
restore = stub(world.engine, [0, 0.62]);
world.travel.advance(0, { minutes: 5 });
world.engine.flush();
restore();
const event = world.engine.state.modules.travel.lastEvent;
assert.ok(event, "a travel event fires");
assert.equal(event.choices.length >= 2, true, "the event offers decisions");
assert.equal(world.engine.state.modules.travel.paused, true);
const resolved = world.travel.resolve("search", 0);
world.engine.flush();
assert.ok(resolved);
assert.equal(world.engine.state.modules.travel.lastEvent.resolved, true);
assert.equal(world.engine.state.modules.travel.paused, false);
assert.ok(world.engine.state.modules.travel.lastEvent.result.text.length > 0);

// 16. Quiet journeys are possible.
const quiet = build({ seed: 1002 });
quiet.travel.start({ destinationId: "loc_village", destinationName: "Village", destinationBiomeKey: "grassland", durationMinutes: 15 });
quiet.engine.flush();
restore = stub(quiet.engine, [0.99, 0.99, 0.99, 0.99, 0.99, 0.99]);
for (let i = 0; i < 5 && quiet.engine.state.modules.travel.active; i++) {
  quiet.travel.advance(0, { minutes: 5 });
  quiet.engine.flush();
}
restore();
assert.equal(quiet.engine.state.modules.travel.active, false);
assert.equal(quiet.engine.state.modules.travel.eventCount, 0, "a journey can stay quiet");
assert.equal(quiet.engine.state.modules.travel.lastCompleted.destinationName, "Village");

// 39-41. Summons are a separate foundation and do not affect combat or party.
assert.equal(world.summons.combatants("main").length, 0);
const pet = world.summons.create("main", "bound_wolf", { name: "Fang" });
world.engine.flush();
assert.ok(pet && pet.id);
assert.equal(world.summons.combatants("main").length, 1);
assert.equal(world.engine.state.modules.battle.active, false, "a dormant pet does not start combat");
assert.equal(world.party.has(pet.id), false, "a pet is not a party NPC");
assert.ok(world.summons.templates().some((entry) => entry.key === "bone_servant"));
const dismissed = world.summons.dismiss(pet.id);
world.engine.flush();
assert.equal(dismissed.id, pet.id);
assert.equal(world.summons.combatants("main").length, 0);

const summonsSaved = world.engine.serialize();
const world2 = build({ seed: 1003 });
world2.engine.load(summonsSaved);
world2.engine.flush();
assert.equal(world2.summons.status().active.length, 0, "dismissed summons stay dismissed after load");

console.log("travel summons test passed");
