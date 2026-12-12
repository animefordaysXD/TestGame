/* Node test for random combat events and the range readout. Run: node test/combat-events.test.cjs */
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
require("../combat/data.js");
require("../combat/combat.js");

assert.ok(CombatData.events && CombatData.events.length >= 4, "random combat events are defined");
assert.ok(CombatData.settings.randomEventChancePercent > 0, "random events are enabled by default");

const engine = new Engine({ seed: 20261213, tickMinutes: 10 });
const main = createMainCharacterModule();
const chars = createCharactersModule();
const combat = createCombatModule();
engine.register(main);
engine.register(chars);
engine.register(combat);
const player = main.save({ name: "Event Duelist", gender: "female", age: 26 });
engine.flush();
const npc = chars.spawn();
engine.flush();

const events = [];
engine.on("event:combat:event", (event) => events.push(event));
engine.rng.next = () => 0;   // always trigger the first event

engine.fire({
  type: "combat:start",
  data: {
    player: { id: player.id, name: player.name, hp: 100, hpMax: 100, str: 10, dex: 5, armor: 0, skills: {}, items: {} },
    enemy: { id: npc.id, name: npc.name, hp: 100, hpMax: 100, str: 8, dex: 5, armor: 0, skills: {}, items: {} }
  }
});
engine.flush();

const state = engine.state.modules.combat;
assert.equal(state.active, true);
assert.ok(state.lastEvent, "a combat event fires at the start of the player turn");
assert.equal(state.lastEvent.id, CombatData.events[0].id);
assert.equal(events.length, 1, "combat:event is emitted");
assert.equal(events[0].data.id, CombatData.events[0].id);

const info = combat.rangeInfo();
assert.ok(info.distance >= 1 && info.distance <= info.maxDistance);
assert.equal(typeof info.playerRange, "number");
assert.equal(typeof info.enemyRange, "number");

console.log("combat events test passed");
