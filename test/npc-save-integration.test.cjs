/* Node tests for Phase 4 NPC-save integration.
   Saving a temporary NPC must automatically create a persistent card + memory
   record, import existing interaction history and never duplicate records.
   Run: node test/npc-save-integration.test.cjs */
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
const { createNpcModule } = require("../npc/npc.js");

function build() {
  const engine = new Engine({ seed: 9182, tickMinutes: 10 });
  const characters = createCharactersModule();
  const npc = createNpcModule();
  engine.register(characters);
  engine.register(npc);
  const character = characters.spawn(0, {
    role: "Town Guard",
    occupation: "Guard",
    locationId: "loc_gate"
  });
  character.memory.player.name = "Aria";
  character.memory.interactions.push(
    { tick: 2, at: "day 1 08:00", type: "talk", summary: "Aria asked the guard about the gate.", data: {} },
    { tick: 3, at: "day 1 08:10", type: "topic", summary: "Aria asked about the old tunnels.", data: {} },
    { tick: 9, at: "day 1 09:00", type: "trade", summary: "Aria bought a knife from the guard.", data: {} },
    { tick: 15, at: "day 1 10:00", type: "fight", summary: "Aria fought the guard and lost.", data: {} },
    { tick: 16, at: "day 1 10:10", type: "loss", summary: "The guard defeated Aria.", data: {} }
  );
  character.memory.counters.talks = 2;
  character.memory.counters.trades = 1;
  return { engine, characters, npc, character };
}

const { engine, characters, npc, character } = build();
const id = character.id;

// Before saving there are no artifacts.
assert.equal(npc.has(id), false);
assert.equal(npc.hasMemory(id), false);

engine.fire({ type: "character:save", data: { id } });
engine.flush();

// The NPC is named; the module's character:saved listener made both records.
assert.ok(engine.state.modules.characters.named[id]);
assert.equal(engine.state.modules.characters.temp[id], undefined);
assert.equal(npc.has(id), true);
assert.equal(npc.hasMemory(id), true);
assert.equal(npc.count(), 1);
assert.equal(npc.memoryCount(), 1);

const card = npc.get(id);
assert.equal(card.name, character.name);
assert.equal(card.generation.fallback, true, "the automatic card is created without a model");
assert.equal(card.role.value, "Town Guard");
assert.equal(card.role.source, "game");
assert.equal(card.facts.level, character.level);
assert.equal(card.facts.relation.value, character.relation.value);
assert.equal(card.facts.location.source, "unknown", "the module cannot resolve a location name without the locations slice");
assert.equal(card.personality.traits.length, character.traits.length);
assert.ok(card.personality.traits.every((entry) => entry.source === "game" && entry.verified));

const memory = npc.getMemory(id);
assert.equal(memory.npc_name, character.name);
assert.equal(memory.player_name, "Aria");
assert.equal(memory.player_relationship.value, character.relation.value);
assert.equal(memory.episodic_memories.length, 5, "all five interactions are imported");
assert.ok(memory.episodic_memories.some((entry) => entry.kind === "trade"));
assert.ok(memory.episodic_memories.some((entry) => entry.kind === "combat"));
assert.ok(memory.episodic_memories.every((entry) => entry.source === "game_event" && entry.verified !== false));
assert.ok(memory.episodic_memories.every((entry) => entry.tags.includes("imported")));
assert.match(memory.summary, /remembers 5 events/);

// Re-saving does not duplicate records or imported events.
const firstCardCreated = card.createdAt;
engine.fire({ type: "character:save", data: { id } });
engine.flush();
assert.equal(npc.count(), 1, "one card per NPC");
assert.equal(npc.memoryCount(), 1, "one memory record per NPC");
assert.equal(npc.get(id).createdAt, firstCardCreated);
assert.equal(npc.getMemory(id).episodic_memories.length, 5, "imported history is not duplicated");

// UI-style refresh can enrich facts (location/factions) without losing inference.
const modelCard = {
  ...npc.get(id),
  inferred_background: {
    value: "Keeps the gate with a watchful eye.",
    source: "llm_inferred",
    verified: false
  },
  personality: {
    ...npc.get(id).personality,
    speech_style: {
      value: "Short and formal.",
      source: "llm_inferred",
      verified: false
    }
  },
  generation: { ...npc.get(id).generation, fallback: false, modelKey: "quality" }
};
assert.equal(npc.save(modelCard).ok, true);
const refreshed = npc.registerSavedNpc(character, {
  locationName: "Greywatch Gate",
  factions: ["Town Watch"],
  playerName: "Aria",
  refreshCard: true
});
assert.equal(refreshed.ok, true);
const enriched = npc.get(id);
assert.equal(enriched.facts.location.value, "Greywatch Gate");
assert.equal(enriched.facts.location.source, "game");
assert.equal(enriched.facts.factions[0].value, "Town Watch");
assert.equal(enriched.inferred_background.value, "Keeps the gate with a watchful eye.",
  "refreshing facts preserves model interpretation");
assert.equal(enriched.personality.speech_style.value, "Short and formal.");
assert.equal(enriched.generation.fallback, false, "model metadata survives a fact refresh");
assert.equal(npc.getMemory(id).episodic_memories.length, 5);

// A character saved without a snapshot cannot crash the module.
engine.fire({ type: "character:saved", data: { id: "unknown" } });
engine.flush();
assert.equal(npc.count(), 1);

// New NPC, no interactions yet: a valid card and empty memory still appear.
const plain = characters.spawn(0, { role: "Villager", locationId: "loc_village" });
engine.fire({ type: "character:save", data: { id: plain.id } });
engine.flush();
assert.equal(npc.has(plain.id), true);
assert.equal(npc.hasMemory(plain.id), true);
assert.equal(npc.getMemory(plain.id).episodic_memories.length, 0);

// A legacy save with named NPCs but no cards/memories is not auto-backfilled on
// load (only a real save event creates artifacts), and does not crash.
const raw = engine.serialize();
const restored = build();
restored.engine.load(raw);
assert.equal(restored.npc.count() >= 2, true);

console.log("npc save integration test passed");
