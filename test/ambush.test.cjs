/* Node tests for ambush detection, initiative and counter-ambush.
   Run: node test/ambush.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../ambush/data.js");
require("../ambush/ambush.js");

function build(seed = 7701) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const ambush = createAmbushModule();
  engine.register(ambush);
  return { engine, ambush };
}

function pedestrian(stats) {
  return {
    id: "main", name: "Aria",
    stats: { str: 8, dex: 10, cun: 10, wil: 10, ...stats },
    skills: {}, body: CharacterBody.create("human"), relation: { value: 0 }
  };
}

const wolf = {
  id: "npc_w", name: "Grey Wolf", mobKey: "grey_wolf", species: "wolf", race: "wolf",
  nature: "beast", archetype: "beast", level: 2,
  stats: { str: 8, dex: 10, cun: 8, wil: 6 }, body: CharacterBody.create("wolf"),
  relation: { value: -55 }
};

const world = build();
const player = pedestrian();
const unaware = pedestrian({ cun: 4, dex: 6, wil: 4 });

// Ambush profiles are per creature, not one global rule.
const wolfProfile = world.ambush.profileFor(wolf);
const knightProfile = world.ambush.profileFor({ archetype: { key: "knight" } });
assert.ok(wolfProfile && wolfProfile.chance > 0);
assert.ok(knightProfile && knightProfile.chance < wolfProfile.chance);
assert.equal(world.ambush.profileFor({ mobKey: "unknown_thing" }), null);

// Awareness comes from perception, reflexes, willpower and condition.
assert.ok(world.ambush.awarenessFor(player) > world.ambush.awarenessFor(unaware),
  "a perceptive character has more awareness");

// A successful ambush gives the enemy the initiative and an opening hit.
let original = world.engine.rng.next;
world.engine.rng.next = () => 0.5;
let result = world.ambush.resolve(wolf, unaware);
world.engine.rng.next = original;
assert.equal(result.outcome, "ambush");
assert.equal(result.initiative, "enemy");
assert.ok(result.damage > 0, "the ambusher deals opening damage");
assert.ok(result.damage < 50, "an ambush is an advantage, not an automatic kill");

// High awareness detects the ambush and lets the player counterattack first.
const alert = pedestrian({ cun: 40, dex: 30, wil: 20 });
world.engine.rng.next = () => 0.1;
result = world.ambush.resolve(wolf, alert);
world.engine.rng.next = original;
assert.equal(result.outcome, "counter");
assert.equal(result.initiative, "player");
assert.ok(result.damage > 0, "the counterattack deals damage before combat");
assert.ok(result.counterChance > 0.5, "alert characters have a real chance to counter");

// No profile means no ambush attempt, even for a hostile creature.
world.engine.rng.next = () => 0;
result = world.ambush.resolve({ id: "x", name: "Rat", mobKey: "rat", relation: { value: -40 } }, player);
world.engine.rng.next = original;
assert.equal(result.outcome, "none");
assert.equal(result.reason, "profile");

// The result is recorded and survives save/load.
assert.ok(world.ambush.last());
const saved = JSON.stringify(world.engine.serialize());
assert.ok(saved.includes("ambush"));
world.engine.reset(2);
assert.deepEqual(world.engine.state.modules.ambush, { last: null, updatedAtTick: null });

console.log("ambush test passed");
