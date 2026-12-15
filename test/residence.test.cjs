/* Tests for saved-NPC residences and journal capacity.
   Run: node test/residence.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/behaviorData.js");
require("../characters/behavior.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../npc/intelligence/character_card_manager.js");
require("../npc/intelligence/memory_manager.js");
require("../npc/npc.js");
require("../residence/data.js");
require("../residence/residence.js");

function build(seed = 9301) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const characters = createCharactersModule();
  const npc = createNpcModule();
  const residence = createResidenceModule();
  engine.register(characters);
  engine.register(npc);
  engine.register(residence);
  engine.flush();
  return { engine, characters, npc, residence };
}

function saveOne(world, index) {
  const character = world.characters.spawn(0, {
    source: "populace", name: `Saved ${index}`, role: "Guard", occupation: "Guard",
    locationId: "loc_village", level: 1
  });
  world.engine.flush();
  world.characters.save(character.id);
  world.engine.flush();
  return character;
}

const world = build();
const saved = [];
for (let i = 1; i <= 20; i++) saved.push(saveOne(world, i));
assert.equal(world.npc.count(), 20, "twenty cards fit in the journal");
assert.equal(world.residence.count(), 20, "each saved NPC gets a house");
assert.equal(world.residence.free(), 0);
for (const [index, character] of saved.entries()) {
  const house = world.residence.houseFor(character.id);
  assert.ok(house, `${character.name} has a residence`);
  assert.equal(house.index, index + 1, "houses are assigned in order");
  const entered = world.residence.enter(house.index);
  assert.equal(entered.ok, true, "an occupied house can be entered");
  assert.equal(entered.npcId, character.id, "the correct saved NPC is inside");
  assert.ok(entered.character, "the live named character is available for dialogue");
}

const extra = world.characters.spawn(0, { source: "populace", name: "Twenty First", role: "Guard", locationId: "loc_village" });
world.engine.flush();
const blocked = world.npc.canSave(extra.id);
assert.equal(blocked.ok, false);
assert.equal(blocked.reason, "full");
assert.equal(blocked.message, "Your journal is full. Forget someone?");
const rejected = world.npc.registerSavedNpc(extra, {}, 0);
assert.equal(rejected.ok, false, "the 21st save is rejected");
assert.equal(rejected.message, "Your journal is full. Forget someone?");
assert.equal(world.npc.count(), 20);
assert.equal(world.residence.count(), 20);

const removed = world.npc.remove(saved[0].id);
assert.equal(removed.ok, true, "deleting a card works");
assert.equal(world.residence.houseFor(saved[0].id), null, "the residence is released");
assert.equal(world.residence.free(), 1);
assert.equal(world.npc.canSave(extra.id).ok, true, "the freed slot accepts a new NPC");
const accepted = world.npc.registerSavedNpc(extra, {}, 0);
assert.equal(accepted.ok, true, "the new NPC can be saved after a deletion");
assert.ok(world.residence.houseFor(extra.id), "the freed house is reassigned");
assert.equal(world.residence.count(), 20);

// Save/load keeps assignments and the journal cap.
const savedState = world.engine.serialize();
const loaded = build(9302);
loaded.engine.load(savedState);
loaded.engine.flush();
assert.equal(loaded.npc.count(), 20, "saved cards persist");
assert.equal(loaded.residence.count(), 20, "residence assignments persist");
assert.equal(loaded.residence.houseFor(extra.id).index, world.residence.houseFor(extra.id).index);

console.log("residence test passed");
