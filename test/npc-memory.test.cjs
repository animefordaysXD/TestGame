/* Node tests for persistent NPC memory (Phase 3).
   Run: node test/npc-memory.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/data.js");

const Memory = require("../npc/intelligence/memory_manager.js");
const Cards = require("../npc/intelligence/character_card_manager.js");
const { createNpcModule } = require("../npc/npc.js");

const ROOT = path.resolve(__dirname, "..");
const NOW = { text: "1000-01-04 12:00", tick: 500 };

function buildEngine() {
  const engine = new Engine({ seed: 7777, tickMinutes: 10 });
  const npc = createNpcModule();
  engine.register(npc);
  return { engine, npc };
}

// ---------------------------------------------------------------------------
// 1. Record shape, defaults and schema

const memory = Memory.createRecord({
  npcId: "mara",
  npcName: "Mara Vell",
  playerName: "Aria",
  relation: { value: 35, type: "neutral" },
  now: NOW
});
assert.equal(memory.version, 1);
assert.equal(memory.npc_id, "mara");
assert.equal(memory.npc_name, "Mara Vell");
assert.equal(memory.player_relationship.value, 35);
assert.equal(memory.player_relationship.band, "accepting");
assert.equal(memory.player_relationship.source, "game");
assert.deepEqual(memory.episodic_memories, []);
assert.deepEqual(memory.knowledge, []);
assert.deepEqual(memory.commitments, []);
assert.deepEqual(memory.opinions, []);
assert.equal(memory.nextId, 1);
assert.equal(memory.createdAt, NOW.text);

const checked = Memory.validateRecord(memory);
assert.equal(checked.ok, true, checked.errors && checked.errors.join("; "));

const schema = JSON.parse(fs.readFileSync(path.join(ROOT, "npc/schemas/npc_memory.schema.json"), "utf8"));
assert.equal(schema.title, "NPC Persistent Memory");
assert.ok(schema.required.includes("episodic_memories"));
assert.ok(schema.required.includes("player_relationship"));

assert.equal(Memory.validateRecord({ npc_name: "No id" }).ok, false);
assert.equal(Memory.validateRecord(null).ok, false);

// ---------------------------------------------------------------------------
// 2. Deterministic interaction classification

const threat = Memory.proposalFromRules({
  playerLine: "If you do not help me I will burn your tavern down.",
  npcReply: "'Keep your voice down.'",
  npcName: "Mara Vell",
  playerName: "Aria",
  now: NOW
});
assert.equal(threat.remember, true);
assert.equal(threat.importance, 8);
assert.equal(threat.kind, "threat");
assert.match(threat.event, /Aria threatened you/);
assert.equal(threat.commitment.type, "threat");
assert.equal(threat.opinion.sentiment, -3);

const promise = Memory.proposalFromRules({
  playerLine: "I promise I will bring you six wolf pelts by dawn.",
  npcReply: "'We will see.'",
  npcName: "Mara Vell",
  now: NOW
});
assert.equal(promise.remember, true);
assert.equal(promise.kind, "promise");
assert.equal(promise.importance, 6);
assert.equal(promise.commitment.type, "promise");

const npcPromise = Memory.proposalFromRules({
  playerLine: "Will you pay me for the pelts?",
  npcReply: "I swear I will pay you when the caravans return.",
  npcName: "Mira Vale",
  now: NOW
});
assert.equal(npcPromise.kind, "promise");
assert.match(npcPromise.event, /You promised/);

const help = Memory.proposalFromRules({
  playerLine: "I brought you medicine and bandages.",
  npcName: "Sera Holt",
  now: NOW
});
assert.equal(help.kind, "help");
assert.ok(help.importance >= 4);
assert.ok(help.opinion.sentiment > 0);

const insult = Memory.proposalFromRules({
  playerLine: "You are a coward and a fool.",
  npcName: "Garrick Thorne",
  now: NOW
});
assert.equal(insult.kind, "insult");
assert.equal(insult.opinion.sentiment, -2);

const identity = Memory.proposalFromRules({
  playerLine: "My name is Aria.",
  npcName: "Mara Vell",
  now: NOW
});
assert.equal(identity.kind, "personal");
assert.equal(identity.knowledge[0].fact, "The player's name is Aria.");
assert.equal(identity.knowledge[0].source, "told");

const nothing = Memory.proposalFromRules({
  playerLine: "The weather is grey today.",
  npcReply: "It usually is.",
  npcName: "Mara Vell",
  now: NOW
});
assert.equal(nothing.remember, false);
assert.equal(nothing.event, "");

// ---------------------------------------------------------------------------
// 3. Applying proposals, dedupe, importance and retention

let applied = Memory.applyProposal(memory, threat, {
  now: NOW,
  playerName: "Aria",
  npcName: "Mara Vell",
  locationId: "loc_tavern",
  relation: { value: -10, type: "neutral" }
});
assert.equal(applied.added, true);
assert.equal(memory.episodic_memories.length, 1);
assert.equal(memory.episodic_memories[0].id, "memory_0001");
assert.equal(memory.episodic_memories[0].importance, 8);
assert.equal(memory.episodic_memories[0].kind, "threat");
assert.equal(memory.episodic_memories[0].source, "conversation");
assert.equal(memory.episodic_memories[0].locationId, "loc_tavern");
assert.equal(memory.commitments.length, 1);
assert.equal(memory.commitments[0].type, "threat");
assert.equal(memory.commitments[0].status, "open");
assert.equal(memory.opinions.length, 1);
assert.equal(memory.opinions[0].sentiment, -3);
assert.equal(memory.player_relationship.value, -10);
assert.equal(memory.player_relationship.band, "unfriendly");
assert.match(memory.summary, /threat/);

const duplicate = Memory.applyProposal(memory, threat, { now: NOW, playerName: "Aria", npcName: "Mara Vell" });
assert.equal(duplicate.added, false);
assert.equal(duplicate.reason, "duplicate");
assert.equal(memory.episodic_memories.length, 1, "repeated memory proposals do not duplicate episodes");

const nearDuplicate = Memory.applyProposal(memory, {
  remember: true,
  importance: 8,
  kind: "threat",
  event: "The player threatened to burn your tavern if you do not help.",
  tags: ["threat"],
  source: "conversation",
  confidence: 0.8,
  knowledge: [],
  commitment: null,
  opinion: null
}, { now: NOW, playerName: "Aria", npcName: "Mara Vell" });
assert.equal(nearDuplicate.added, false, "near-duplicate model wording is rejected");
assert.equal(nearDuplicate.reason, "duplicate");
assert.equal(memory.episodic_memories.length, 1);

const low = Memory.applyProposal(memory, {
  remember: true, importance: 2, kind: "other", event: "Nothing much happened.",
  tags: [], source: "conversation", confidence: 0.5, knowledge: [], commitment: null, opinion: null
}, { now: NOW });
assert.equal(low.added, false);
assert.equal(low.reason, "low_importance");

Memory.applyProposal(memory, promise, { now: { text: "1000-01-04 13:00", tick: 510 }, playerName: "Aria", npcName: "Mara Vell" });
assert.equal(memory.episodic_memories.length, 2);
assert.equal(memory.commitments.length, 2);
assert.equal(memory.nextId, 5, "each episode/knowledge/commitment consumes an id");

const identityApplied = Memory.applyProposal(memory, identity, { now: { text: "1000-01-04 13:05", tick: 511 }, playerName: "Aria", npcName: "Mara Vell" });
assert.equal(identityApplied.added, true);
assert.equal(memory.knowledge.length, 1);
assert.equal(memory.knowledge[0].fact, "The player's name is Aria.");

// Force low-importance entries for compaction.
for (let index = 0; index < 90; index += 1) {
  Memory.addEpisode(memory, {
    event: `Minor event ${index}.`, importance: 2, kind: "other", source: "conversation"
  }, { now: { text: `1000-01-05 00:${String(index % 60).padStart(2, "0")}`, tick: 600 + index }, force: true, allowSimilar: true });
}
assert.ok(memory.episodic_memories.length > 80);
Memory.compact(memory);
assert.ok(memory.episodic_memories.length <= 80, "low-importance episodes are discarded over the soft limit");
assert.ok(memory.episodic_memories.some((entry) => entry.importance === 8), "important memories survive compaction");

// ---------------------------------------------------------------------------
// 4. Retrieval and prompt context

const recovered = Memory.createRecord({ npcId: "mara", npcName: "Mara Vell", now: NOW });
Memory.applyProposal(recovered, threat, { now: NOW, playerName: "Aria", npcName: "Mara Vell" });
Memory.applyProposal(recovered, identity, { now: { text: "1000-01-04 13:05", tick: 511 }, playerName: "Aria", npcName: "Mara Vell" });
Memory.addKnowledge(recovered, { fact: "The caravan arrives on the third day.", source: "told", confidence: 0.8 }, { now: NOW });
Memory.addOpinion(recovered, { subject: "player", sentiment: -2, reason: "Threatened the tavern." }, { now: NOW });

const tavernHits = Memory.retrieve(recovered, "tavern threat", { limit: 4, nowTick: 520 });
assert.ok(tavernHits.length >= 2);
assert.ok(tavernHits.some((entry) => entry.type === "commitment"));
assert.ok(tavernHits.some((entry) => entry.type === "episode" && /burn your tavern/.test(entry.text)));
const caravanHits = Memory.retrieve(recovered, "caravan", { limit: 4, nowTick: 520 });
assert.ok(caravanHits.some((entry) => entry.type === "knowledge" && /third day/.test(entry.text)));
const unrelated = Memory.retrieve(recovered, "dragon mountain", { limit: 4, nowTick: 520 });
assert.equal(unrelated.length, 0, "unrelated queries do not dredge up every memory");

const context = Memory.contextLines(recovered, "tavern", { limit: 4, nowTick: 520 });
assert.ok(context.some((line) => /Memory \(threat/.test(line)));
assert.ok(context.some((line) => /Open threat/.test(line)));
assert.ok(context.some((line) => /Opinion of the player: negative/.test(line)));
assert.ok(context.join("\n").length < 2000);

const summary = Memory.recordSummary(recovered);
assert.equal(summary.npcId, "mara");
assert.equal(summary.episodes, 2);
assert.ok(summary.openCommitments >= 1);

// ---------------------------------------------------------------------------
// 5. Model proposal parsing and validation

const prompt = Memory.buildProposalPrompt({
  card: Cards.createCard({
    snapshot: Cards.buildSnapshot({
      profile: {
        id: "mara", name: "Mara Vell", title: "Innkeeper", role: "Innkeeper",
        relation: { value: 10, type: "neutral" }, place: "The Broken Wheel"
      },
      locationName: "The Broken Wheel"
    }),
    now: NOW
  }).card,
  memory: recovered,
  playerLine: "I promise I will bring you wolf pelts.",
  npcReply: "'I will hold you to that.'"
});
assert.equal(prompt.messages.length, 2);
assert.match(prompt.messages[0].content, /EXISTING MEMORY/);
assert.match(prompt.messages[0].content, /Never invent quests/);
assert.equal(prompt.responseFormat.type, "json_object");
assert.ok(prompt.responseFormat.schema);

const parsed = Memory.parseProposal("```json\n" + JSON.stringify({
  remember: true,
  importance: 11,
  kind: "promise",
  event: "Aria promised to bring wolf pelts.",
  tags: ["promise"],
  source: "conversation",
  confidence: 1.4,
  knowledge: [],
  commitment: { type: "promise", text: "I will bring wolf pelts.", importance: 99 },
  opinion: { sentiment: 8, reason: "Promised pelts." },
  // Smuggled fields are ignored:
  relationship: { value: 100 },
  quests: ["free gold"]
}) + "\n```");
assert.equal(parsed.ok, true, parsed.errors && parsed.errors.join("; "));
assert.equal(parsed.proposal.importance, 10);
assert.equal(parsed.proposal.confidence, 1);
assert.equal(parsed.proposal.commitment.importance, 10);
assert.equal(parsed.proposal.opinion.sentiment, 3);

assert.throws(() => Memory.parseProposal("not json"), /valid memory JSON/);
assert.equal(Memory.validateProposal({ remember: true, event: "" }).ok, false);

const modelApplied = Memory.applyProposal(Memory.createRecord({ npcId: "mira", npcName: "Mira Vale", now: NOW }), parsed.proposal, {
  now: NOW, playerName: "Aria", npcName: "Mira Vale"
});
assert.equal(modelApplied.added, true);
assert.equal(modelApplied.episode.kind, "promise");
assert.equal(modelApplied.episode.importance, 10);

// ---------------------------------------------------------------------------
// 6. Module persistence, isolation, legacy and corruption

const { engine, npc } = buildEngine();
const maraMemory = Memory.createRecord({ npcId: "mara", npcName: "Mara Vell", playerName: "Aria", relation: { value: 10 }, now: engine.now });
Memory.applyProposal(maraMemory, threat, { now: engine.now, playerName: "Aria", npcName: "Mara Vell" });
const miraMemory = Memory.createRecord({ npcId: "mira", npcName: "Mira Vale", now: engine.now });

const savedMara = npc.saveMemory(maraMemory);
const savedMira = npc.saveMemory(miraMemory);
engine.flush();
assert.equal(savedMara.ok, true);
assert.equal(savedMira.ok, true);
assert.equal(npc.memoryCount(), 2);
assert.equal(npc.hasMemory("mara"), true);
assert.equal(npc.hasMemory("garrick"), false, "NPCs without a record do not share another NPC's memory");
assert.equal(npc.getMemory("mara").episodic_memories.length, 1);
assert.equal(npc.getMemory("mira").episodic_memories.length, 0);
assert.equal(engine.state.modules.npc.lastMemory, "mira");

const events = [];
engine.on("event", (event) => events.push(event.type));
npc.saveMemory(maraMemory);
engine.flush();
assert.equal(npc.memoryCount(), 2, "saving the same NPC updates the record instead of duplicating it");
assert.ok(events.includes("npc:memorySaved"));

const raw = engine.serialize();
const restored = buildEngine();
restored.engine.load(raw);
assert.equal(restored.npc.memoryCount(), 2);
assert.equal(restored.npc.getMemory("mara").episodic_memories[0].kind, "threat");
assert.equal(restored.npc.getMemory("mira").episodic_memories.length, 0);
assert.equal(restored.npc.status().memoryCount, 2);

// Legacy full-state save without the npc slice.
delete restored.engine.state.modules.npc;
restored.engine.load(JSON.stringify(restored.engine.state));
assert.deepEqual(restored.engine.state.modules.npc.memories, {});
assert.equal(restored.npc.memoryCount(), 0);

// Corrupt memory record is skipped and reported.
const corrupt = JSON.parse(raw);
corrupt.modules.npc.memories.broken = { npc_id: "", episodic_memories: "nope" };
const recoveredEngine = buildEngine();
recoveredEngine.engine.load(JSON.stringify(corrupt));
assert.equal(recoveredEngine.npc.memoryCount(), 2);
assert.match(recoveredEngine.engine.state.modules.npc.lastError, /memory record/);

// Export/import and removal.
const exported = npc.exportMemory("mara");
assert.match(exported, /"npc_id": "mara"/);
assert.equal(npc.removeMemory("mara").ok, true);
engine.flush();
assert.equal(npc.hasMemory("mara"), false);
assert.equal(npc.importMemory(exported).ok, true);
assert.equal(npc.hasMemory("mara"), true);
assert.equal(npc.importMemory("{oops").ok, false);
assert.equal(npc.saveMemory({ npc_id: "" }).ok, false);

console.log("npc memory test passed");
