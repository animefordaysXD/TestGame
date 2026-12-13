/* Node tests for temporary/unnamed NPC memories cached in localStorage.
   Run: node test/npc-temp-memory.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
const localValues = new Map();
global.localStorage = {
  getItem: (key) => (localValues.has(key) ? localValues.get(key) : null),
  setItem: (key, value) => localValues.set(key, String(value)),
  removeItem: (key) => localValues.delete(key)
};

require("../engine.js");
require("../characters/data.js");
const Memory = require("../npc/intelligence/memory_manager.js");
const Cards = require("../npc/intelligence/character_card_manager.js");
const { createNpcModule } = require("../npc/npc.js");

function build(seed = 9091) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const npc = createNpcModule();
  engine.register(npc);
  return { engine, npc };
}

function tempMemory(engine, id, name = "Unnamed Local") {
  return Memory.createRecord({
    npcId: id,
    npcName: name,
    playerName: "Aria",
    relation: { value: 10, type: "neutral" },
    now: engine.now
  });
}

function tempStoreEntries() {
  const out = [];
  for (const [key, value] of localValues) {
    if (!key.startsWith("npc_temp_memories_v1:")) continue;
    const data = JSON.parse(value);
    for (const [id, entry] of Object.entries(data.memories || {})) out.push({ key, id, entry });
  }
  return out;
}

// A spawned unnamed NPC's memory is written to localStorage, not the game slice.
{
  localValues.clear();
  const { engine, npc } = build();
  engine.fire({ type: "character:spawned", data: { id: "temp_1", name: "Unnamed Local", source: "populace", locationId: "loc_a", saved: false } });
  engine.flush();
  const saved = npc.saveMemory(tempMemory(engine, "temp_1"));
  assert.equal(saved.ok, true);
  assert.equal(saved.temporary, true, "the memory is marked temporary");
  assert.equal(npc.getMemory("temp_1").npc_id, "temp_1");
  assert.equal(npc.hasMemory("temp_1"), true);
  assert.equal(engine.state.modules.npc.memories.temp_1, undefined, "temporary memory is not in the saved game slice");
  const entries = tempStoreEntries();
  assert.equal(entries.length, 1, "one temporary memory is cached");
  assert.equal(entries[0].id, "temp_1");
  assert.equal(entries[0].entry.locationId, "loc_a");
}

// Leaving the area clears temporary memories from another location.
{
  localValues.clear();
  const { engine, npc } = build(9092);
  engine.fire({ type: "character:spawned", data: { id: "temp_a", name: "Local A", source: "populace", locationId: "loc_a", saved: false } });
  engine.flush();
  npc.saveMemory(tempMemory(engine, "temp_a"));
  engine.flush();
  assert.ok(npc.getMemory("temp_a"));
  engine.fire({ type: "location:visited", data: { id: "loc_b", name: "Elsewhere" } });
  engine.flush();
  assert.equal(npc.getMemory("temp_a"), null, "temporary memory is erased when the player leaves");
  assert.equal(tempStoreEntries().length, 0);
}

// Explicit temp-cleared events erase only the listed temporary memories.
{
  localValues.clear();
  const { engine, npc } = build(9093);
  engine.fire({ type: "character:spawned", data: { id: "temp_b", name: "Local B", source: "encounter", locationId: "loc_a", saved: false } });
  engine.flush();
  npc.saveMemory(tempMemory(engine, "temp_b"));
  engine.flush();
  engine.fire({ type: "character:tempCleared", data: { ids: ["temp_b"], source: "encounter" } });
  engine.flush();
  assert.equal(npc.getMemory("temp_b"), null);
  assert.equal(tempStoreEntries().length, 0);
}

// Saving/keeping an unnamed NPC promotes its memory into the persistent game slice.
{
  localValues.clear();
  const { engine, npc } = build(9094);
  engine.fire({ type: "character:spawned", data: { id: "temp_c", name: "Kept Local", source: "populace", locationId: "loc_a", saved: false } });
  engine.flush();
  npc.saveMemory(tempMemory(engine, "temp_c", "Kept Local"));
  engine.flush();
  assert.equal(tempStoreEntries().length, 1);
  const result = npc.registerSavedNpc({
    id: "temp_c",
    name: "Kept Local",
    relation: { value: 10, type: "neutral" },
    level: 1,
    memory: { player: { name: "Aria" }, counters: {}, interactions: [] }
  }, {}, 0);
  engine.flush();
  assert.equal(result.ok, true);
  assert.ok(engine.state.modules.npc.memories.temp_c, "promoted memory is now persistent");
  assert.equal(npc.getMemory("temp_c").npc_id, "temp_c");
  assert.equal(tempStoreEntries().length, 0, "the local copy is removed after promotion");
}

// syncTempNpcs clears stale local memories after loading a save.
{
  localValues.clear();
  const { engine, npc } = build(9095);
  engine.fire({ type: "character:spawned", data: { id: "temp_d", name: "Local D", source: "populace", locationId: "loc_a", saved: false } });
  engine.flush();
  npc.saveMemory(tempMemory(engine, "temp_d"));
  engine.flush();
  npc.syncTempNpcs({ ids: [], locationId: "loc_a" });
  assert.equal(npc.getMemory("temp_d"), null);
  assert.equal(tempStoreEntries().length, 0);
}

// The character card manager must still be available for the module's normal path.
assert.ok(Cards && typeof Cards.buildSnapshot === "function");

console.log("npc temp memory test passed");
