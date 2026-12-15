/* Node tests for corpse detection and monster attraction.
   Run: node test/attraction.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../bestiary/data.js");
require("../attraction/data.js");
require("../attraction/attraction.js");

function build(seed = 8801) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const characters = createCharactersModule();
  const attraction = createAttractionModule();
  engine.register(characters);
  engine.register(attraction);
  return { engine, characters, attraction };
}

function kill(engine, characters, options) {
  const npc = characters.spawn(0, options);
  engine.flush();
  characters.markDefeated({ loserId: npc.id, outcome: "kill" });
  engine.flush();
  return npc;
}

function stubRolls(engine, values) {
  const original = engine.rng.next;
  const queue = values.slice();
  engine.rng.next = () => (queue.length ? queue.shift() : 0);
  return () => { engine.rng.next = original; };
}

const world = build();
const corpse = kill(world.engine, world.characters, {
  source: "mob", mobKey: "grey_wolf", race: "wolf", species: "wolf", nature: "beast",
  locationId: "loc_whisper", level: 2
});
assert.equal(corpse.state, "dead");

// Corpse typing and compatibility differ by creature.
assert.equal(world.attraction.corpseType({ species: "wolf", nature: "beast" }), "animal");
assert.equal(world.attraction.corpseType({ species: "human", nature: "race" }), "humanoid");
const animalCandidates = world.attraction.candidatesFor(
  { id: "c1", species: "wolf", nature: "beast", body: { anatomy: "wolf" } }, "whispering_wood");
const animalKeys = animalCandidates.map((entry) => entry.mob.key);
assert.ok(animalKeys.includes("grey_wolf"), "wolves are attracted to animal corpses");
assert.ok(!animalKeys.includes("orc_raider"), "orcs ignore animal carcasses");
const humanCandidates = world.attraction.candidatesFor(
  { id: "c2", species: "human", nature: "race", body: { anatomy: "human" } }, "whispering_wood");
assert.ok(humanCandidates.some((entry) => entry.mob.key === "grey_wolf"), "wolves also investigate humanoids");
assert.ok(!humanCandidates.some((entry) => entry.mob.key === "young_dragon"), "territorial dragons stay outside the wood");

// Attraction rolls and creates an investigator at a distance, not beside the player.
let restore = stubRolls(world.engine, [0, 0, 0, 0, 0, 0]);
const results = world.attraction.processVisit("loc_whisper", {
  siteKey: "whispering_wood", level: 2, name: "Whispering Wood"
});
world.engine.flush();
restore();
const spawned = Object.values(world.engine.state.modules.characters.temp)
  .filter((character) => character.source === "attraction");
assert.equal(spawned.length, 1, "one compatible creature is drawn to the corpse");
assert.equal(spawned[0].distant, true, "the investigator appears at the edge of the site");
assert.ok(spawned[0].investigating, "the new creature is investigating the corpse");
assert.equal(spawned[0].investigating.corpseId, corpse.id);
assert.equal(results[0].corpseId, corpse.id);
assert.equal(world.attraction.corpseState(corpse.id).attractions, 1);

// A second check in the same tick is blocked by the site-wide swarm cooldown.
assert.equal(world.attraction.processVisit("loc_whisper", { siteKey: "whispering_wood", level: 2 })[0].skipped, "cooldown");
const secondCorpse = kill(world.engine, world.characters, {
  source: "mob", mobKey: "grey_wolf", race: "wolf", species: "wolf", nature: "beast",
  locationId: "loc_whisper", level: 2
});
assert.equal(world.attraction.processCorpse(secondCorpse, { siteKey: "whispering_wood" }, 0).skipped, "site_cooldown",
  "a fresh nearby corpse is blocked by the site-wide swarm cooldown");
world.engine.step(61);
world.engine.state.modules.characters.temp[corpse.id].remains.createdAtTick = world.engine.now.tick;
restore = stubRolls(world.engine, [0, 0, 0, 0, 0, 0]);
world.attraction.processVisit("loc_whisper", { siteKey: "whispering_wood", level: 2 });
world.engine.flush();
restore();
assert.equal(world.attraction.corpseState(corpse.id).attractions, 2, "after the site cooldown the corpse can attract a second time");
world.engine.step(10);
assert.equal(world.attraction.processVisit("loc_whisper", { siteKey: "whispering_wood", level: 2 })[0].skipped, "cap",
  "one corpse does not attract an endless stream");

// An existing compatible creature is sent to investigate instead of spawning another.
const world2 = build(8802);
const corpse2 = kill(world2.engine, world2.characters, {
  source: "mob", mobKey: "wild_boar", race: "boar", species: "boar", nature: "beast",
  locationId: "loc_reed", level: 2
});
const livingWolf = world2.characters.spawn(0, {
  source: "mob", mobKey: "grey_wolf", race: "wolf", species: "wolf", nature: "beast",
  locationId: "loc_reed", level: 2
});
world2.engine.flush();
const before = Object.keys(world2.engine.state.modules.characters.temp).length;
restore = stubRolls(world2.engine, [0, 0, 0, 0]);
world2.attraction.processVisit("loc_reed", { siteKey: "reedwater_ford", level: 2, name: "Reedwater Ford" });
world2.engine.flush();
restore();
const after = Object.keys(world2.engine.state.modules.characters.temp).length;
assert.equal(after, before, "the existing wolf is used rather than spawning a new one");
assert.ok(livingWolf.investigating, "the existing wolf now investigates the corpse");

// A neglected corpse is less attractive than a fresh one.
const world3 = build(8803);
const fresh = kill(world3.engine, world3.characters, {
  source: "mob", mobKey: "grey_wolf", race: "wolf", species: "wolf", nature: "beast",
  locationId: "loc_old", level: 2
});
world3.engine.state.modules.characters.temp[fresh.id].remains.createdAtTick = world3.engine.now.tick - 400;
restore = stubRolls(world3.engine, [0.99, 0.99]);
world3.attraction.processVisit("loc_old", { siteKey: "whispering_wood", level: 2 });
world3.engine.flush();
restore();
assert.ok(world3.attraction.corpseState(fresh.id).lastChance < 30, "age reduces the attraction chance");

// Reset and save/load keep the module's slice.
world3.engine.reset(99);
assert.deepEqual(world3.engine.state.modules.attraction, { corpses: {}, sites: {}, last: null, updatedAtTick: null });
const saved = JSON.stringify(world3.engine.serialize());
assert.ok(saved.includes("attraction"));

console.log("attraction test passed");
