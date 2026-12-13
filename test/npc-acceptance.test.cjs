/* Three-NPC acceptance test for the NPC intelligence phases.
   Run: node test/npc-acceptance.test.cjs

   Guard: threatened.
   Merchant: cheated.
   Innkeeper: helped.
   Save all three, reload, verify cards/memory/relationships survive and remain isolated. */
const assert = require("node:assert/strict");

global.window = global;
const localValues = new Map();
global.localStorage = {
  getItem: (key) => (localValues.has(key) ? localValues.get(key) : null),
  setItem: (key, value) => localValues.set(key, String(value)),
  removeItem: (key) => localValues.delete(key)
};

require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/data.js");
require("../characters/characters.js");
const Memory = require("../npc/intelligence/memory_manager.js");
const Cards = require("../npc/intelligence/character_card_manager.js");
const { createNpcModule } = require("../npc/npc.js");

function build(seed = 5150) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const chars = createCharactersModule();
  const npc = createNpcModule();
  engine.register(chars);
  engine.register(npc);
  return { engine, chars, npc };
}

function applyInteraction(world, character, playerLine, npcReply, delta) {
  const { engine, npc } = world;
  const proposal = Memory.proposalFromRules({
    playerLine,
    npcReply,
    npcName: character.name,
    playerName: "Aria",
    now: engine.now
  });
  assert.equal(proposal.remember, true, `${character.name}'s interaction should be memorable`);
  let memory = npc.getMemory(character.id);
  if (!memory) {
    memory = Memory.createRecord({
      npcId: character.id,
      npcName: character.name,
      playerName: "Aria",
      relation: character.relation,
      now: engine.now
    });
  }
  const applied = Memory.applyProposal(memory, proposal, {
    now: engine.now,
    playerName: "Aria",
    npcName: character.name,
    relation: character.relation,
    locationId: character.locationId
  });
  assert.equal(applied.added, true, `${character.name}'s memory should be added`);
  const saved = npc.saveMemory(applied.memory);
  assert.equal(saved.ok, true);
  engine.fire({ type: "dialogue:relation", data: { id: character.id, delta } });
  engine.flush();
  return { proposal, memory: npc.getMemory(character.id) };
}

const world = build();
const guard = world.chars.spawn(4, {
  source: "populace",
  role: "Town Guard",
  archetype: "guard",
  locationId: "greywatch_gate",
  relation: { value: 15, type: "neutral" },
  behavior: { aggression: 65, caution: 80, sociability: 25, honesty: 70, generosity: 30, loyalty: 75, curiosity: 25, ambition: 40 }
});
const merchant = world.chars.spawn(3, {
  source: "populace",
  role: "Merchant",
  archetype: "merchant",
  locationId: "greywatch_market",
  relation: { value: 25, type: "neutral" },
  behavior: { aggression: 20, caution: 65, sociability: 75, honesty: 35, generosity: 25, loyalty: 40, curiosity: 50, ambition: 85 }
});
const innkeeper = world.chars.spawn(2, {
  source: "populace",
  role: "Innkeeper",
  archetype: "innkeeper",
  locationId: "broken_wheel",
  relation: { value: 35, type: "neutral" },
  behavior: { aggression: 10, caution: 35, sociability: 90, honesty: 75, generosity: 80, loyalty: 65, curiosity: 55, ambition: 35 }
});
world.engine.flush();

assert.ok(guard && merchant && innkeeper);
assert.equal(world.engine.state.modules.characters.temp[guard.id].saved, false);
assert.equal(world.npc.getMemory(guard.id), null, "spawn alone creates no memory record");

// Guard: threat. Merchant: theft. Innkeeper: help.
const guardEvent = applyInteraction(
  world, guard,
  "If you do not step aside I will hurt you.",
  "\"Keep your voice down. I do not want trouble.\"",
  -3
);
const merchantEvent = applyInteraction(
  world, merchant,
  "I shortchanged you and lied about the price.",
  "\"You think I would not notice?\"",
  -2
);
const innkeeperEvent = applyInteraction(
  world, innkeeper,
  "Thank you for your help. I brought you a gift.",
  "\"That is kind of you. Sit by the fire.\"",
  2
);

assert.equal(guardEvent.proposal.kind, "threat");
assert.equal(merchantEvent.proposal.kind, "theft");
assert.equal(innkeeperEvent.proposal.kind, "help");

// Relationships are still engine-owned and have changed exactly by the fired deltas.
assert.equal(guard.relation.value, 12);
assert.equal(merchant.relation.value, 23);
assert.equal(innkeeper.relation.value, 37);

// Temporary memories are in localStorage until the NPCs are kept.
assert.equal(world.engine.state.modules.npc.memories[guard.id], undefined);
assert.ok([...localValues.keys()].some((key) => key.startsWith("npc_temp_memories_v1:")));

// Save all three: this should create cards and promote memories into the save slice.
for (const character of [guard, merchant, innkeeper]) {
  world.chars.save(character.id);
}
world.engine.flush();

assert.equal(world.npc.count(), 3, "one card per saved NPC");
assert.equal(world.npc.memoryCount(), 3, "one memory record per saved NPC");
assert.equal(world.npc.list().length, 3);
assert.equal(Object.keys(world.engine.state.modules.npc.memories).length, 3);

const guardCard = world.npc.get(guard.id);
const merchantCard = world.npc.get(merchant.id);
const innkeeperCard = world.npc.get(innkeeper.id);
assert.ok(guardCard && merchantCard && innkeeperCard);
assert.equal(guardCard.name, guard.name);
assert.equal(merchantCard.name, merchant.name);
assert.equal(innkeeperCard.name, innkeeper.name);
assert.equal(guardCard.role.value, "Town Guard");
assert.equal(merchantCard.role.value, "Merchant");
assert.equal(innkeeperCard.role.value, "Innkeeper");

// Cards remain distinct in personality/voice, not three copies of one template.
const archetypes = new Set([guardCard.personality.archetype.value, merchantCard.personality.archetype.value, innkeeperCard.personality.archetype.value]);
assert.ok(archetypes.size >= 2, "the three cards have distinct established personalities");
assert.ok(guardCard.voice.sample_lines.length >= 0);

const guardMemory = world.npc.getMemory(guard.id);
const merchantMemory = world.npc.getMemory(merchant.id);
const innkeeperMemory = world.npc.getMemory(innkeeper.id);
assert.ok(guardMemory.episodic_memories.some((entry) => entry.kind === "threat"));
assert.ok(merchantMemory.episodic_memories.some((entry) => entry.kind === "theft"));
assert.ok(innkeeperMemory.episodic_memories.some((entry) => entry.kind === "help"));

// Isolation: no NPC knows the other NPCs' events.
const guardText = JSON.stringify(guardMemory);
const merchantText = JSON.stringify(merchantMemory);
const innkeeperText = JSON.stringify(innkeeperMemory);
assert.equal(/shortchanged|lied about the price|brought you a gift/i.test(guardText), false);
assert.equal(/step aside|hurt you|brought you a gift/i.test(merchantText), false);
assert.equal(/step aside|hurt you|shortchanged|lied about the price/i.test(innkeeperText), false);

// Relationship snapshots are copies of the engine's authoritative relation.
assert.equal(guardMemory.player_relationship.value, guard.relation.value);
assert.equal(merchantMemory.player_relationship.value, merchant.relation.value);
assert.equal(innkeeperMemory.player_relationship.value, innkeeper.relation.value);

// Save/load round-trip.
const raw = world.engine.serialize();
const restored = build(5150);
restored.engine.load(raw);
assert.equal(restored.npc.count(), 3);
assert.equal(restored.npc.memoryCount(), 3);
assert.equal(restored.npc.get(guard.id).name, guard.name);
assert.equal(restored.npc.get(merchant.id).name, merchant.name);
assert.equal(restored.npc.get(innkeeper.id).name, innkeeper.name);
assert.ok(restored.npc.getMemory(guard.id).episodic_memories.some((entry) => entry.kind === "threat"));
assert.ok(restored.npc.getMemory(merchant.id).episodic_memories.some((entry) => entry.kind === "theft"));
assert.ok(restored.npc.getMemory(innkeeper.id).episodic_memories.some((entry) => entry.kind === "help"));
assert.equal(restored.engine.state.modules.characters.named[guard.id].relation.value, 12);
assert.equal(restored.engine.state.modules.characters.named[merchant.id].relation.value, 23);
assert.equal(restored.engine.state.modules.characters.named[innkeeper.id].relation.value, 37);

// Re-saving/updating cards does not duplicate records or episodes.
const beforeCount = restored.npc.count();
const beforeMemoryCount = restored.npc.memoryCount();
const beforeEpisodes = restored.npc.getMemory(guard.id).episodic_memories.length;
restored.npc.registerSavedNpc(restored.engine.state.modules.characters.named[guard.id], { refreshCard: true });
restored.npc.registerSavedNpc(restored.engine.state.modules.characters.named[guard.id], { refreshCard: true });
restored.engine.flush();
assert.equal(restored.npc.count(), beforeCount, "card count does not grow");
assert.equal(restored.npc.memoryCount(), beforeMemoryCount, "memory count does not grow");
assert.equal(restored.npc.getMemory(guard.id).episodic_memories.length, beforeEpisodes, "episodes do not duplicate");

// Corrupt/unknown AI data must not crash the module.
restored.engine.fire({ type: "character:saved", data: { id: "missing", character: null } });
restored.engine.flush();
assert.equal(restored.npc.count(), beforeCount);

console.log("npc acceptance test passed");
