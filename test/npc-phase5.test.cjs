/* Node tests for Phase 5: capability tiers, context boundaries, structured response
   validation, witnessed event memory, gossip foundations and improved summaries.
   Run: node test/npc-phase5.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/data.js");

const Capabilities = require("../npc/intelligence/capabilities.js");
const Memory = require("../npc/intelligence/memory_manager.js");
const Cards = require("../npc/intelligence/character_card_manager.js");
const Context = require("../npc/intelligence/context_builder.js");
const Validator = require("../npc/intelligence/response_validator.js");
const { createNpcModule } = require("../npc/npc.js");

const NOW = { text: "1000-01-06 12:00", tick: 700 };

// ---------------------------------------------------------------------------
// 1. Capability profiles and stronger-model flexibility

assert.equal(Capabilities.forModel({ parameters: "0.36B" }).key, "basic");
assert.equal(Capabilities.forModel({ parameters: "1B" }).key, "basic");
assert.equal(Capabilities.forModel({ parameters: "1.5B" }).key, "standard");
assert.equal(Capabilities.forModel({ parameters: "3B" }).key, "standard");
assert.equal(Capabilities.forModel({ parameters: "7B" }).key, "advanced");
assert.equal(Capabilities.forModel({ provider: "api" }).key, "advanced");
assert.equal(Capabilities.forModel({ custom: true, capability: "advanced" }).key, "advanced");
assert.equal(Capabilities.forModel({ custom: true }).key, "standard");
assert.equal(Capabilities.profile("advanced").structured, true);
assert.equal(Capabilities.profile("basic").structured, false);
assert.ok(Capabilities.profile("advanced").maxTokens > Capabilities.profile("basic").maxTokens);
assert.ok(Capabilities.profile("advanced").maxMemories > Capabilities.profile("standard").maxMemories);
assert.equal(Capabilities.atLeast("advanced", "standard"), true);
assert.equal(Capabilities.atLeast("basic", "standard"), false);

// ---------------------------------------------------------------------------
// 2. Emotional continuity, summaries and gossip

const guardCard = Cards.createCard({
  snapshot: Cards.buildSnapshot({
    character: {
      id: "harlan", name: "Harlan Voss", role: "Town Guard", occupation: "Guard",
      level: 4, age: 38, gender: "male", race: "human",
      relation: { value: -12, type: "neutral" },
      personality: { id: "stern_sentinel", name: "Stern Sentinel" },
      traits: ["Cautious", "Honest", "Patient"],
      behavior: { aggression: 55, caution: 80, honesty: 80, loyalty: 75 },
      memory: {
        player: { name: "Aria" },
        interactions: [
          { type: "talk", summary: "Aria asked the guard about the gate.", at: "1000-01-06 08:00", tick: 600 }
        ],
        counters: {}
      }
    },
    locationName: "Greywatch Gate",
    factions: ["Town Watch"],
    playerName: "Aria"
  }),
  now: NOW
}).card;

const memory = Memory.createRecord({
  npcId: "harlan", npcName: "Harlan Voss", playerName: "Aria",
  relation: { value: -12, type: "neutral" }, now: NOW
});
assert.equal(memory.emotional_state.mood, "neutral");
assert.equal(memory.summarySource, "deterministic");

const emotion = Memory.setEmotion(memory, { mood: "wary", intensity: 2, cause: "A stranger threatened the gate." }, NOW);
assert.equal(emotion.mood, "wary");
assert.equal(emotion.intensity, 2);
assert.match(Memory.contextLines(memory, "gate").join("\n"), /current mood: wary/);

Memory.applyProposal(memory, {
  remember: true, importance: 8, kind: "threat",
  event: "Aria threatened to burn the gate.",
  tags: ["threat", "gate"], source: "conversation", confidence: 0.9,
  knowledge: [{ fact: "Aria threatened the gate.", source: "told", confidence: 0.9 }],
  commitment: { type: "threat", text: "Aria will burn the gate.", importance: 8 },
  opinion: { subject: "player", sentiment: -3, reason: "Threatened the gate." }
}, { now: NOW, playerName: "Aria", npcName: "Harlan Voss", relation: { value: -40, type: "neutral" } });
assert.equal(memory.episodic_memories.length, 1);
assert.match(memory.summary, /remembers 1 event/);
assert.equal(memory.summarySource, "deterministic");

const summarised = Memory.applyModelSummary(memory, "Harlan keeps watch over the gate and remembers Aria's threat. He does not trust her.", {
  model: "Test Model", now: NOW
});
assert.equal(summarised.summarySource, "llm");
assert.equal(summarised.summaryStale, false);
Memory.addEpisode(memory, { event: "Aria returned with a written apology.", importance: 5, kind: "player_interaction", source: "conversation" }, { now: { text: "1000-01-06 13:00", tick: 710 } });
Memory.compact(memory);
assert.equal(memory.summary, "Harlan keeps watch over the gate and remembers Aria's threat. He does not trust her.",
  "compaction does not overwrite a model summary");
assert.equal(memory.summaryStale, true, "new events mark a model summary stale");
Memory.refreshSummary(memory, { force: true });
assert.equal(memory.summarySource, "deterministic");

// Model summary prompt only contains supplied memory facts.
const summaryPrompt = Memory.buildSummaryPrompt(memory, { maxTokens: 300 });
assert.equal(summaryPrompt.messages.length, 2);
assert.match(summaryPrompt.messages[0].content, /Use ONLY/);
assert.match(summaryPrompt.messages[0].content, /Harlan Voss/);
assert.match(summaryPrompt.messages[0].content, /mood/);

// Gossip foundation: a memory can be relayed as a lower-confidence rumour.
const target = Memory.createRecord({ npcId: "mira", npcName: "Mira Vale", now: NOW });
const episodeId = memory.episodic_memories[0].id;
const shared = Memory.shareEpisode(memory, target, episodeId, {
  source: "rumor", viaNpcId: "harlan", confidence: 0.6, now: { text: "1000-01-06 14:00", tick: 720 }
});
assert.equal(shared.added, true);
const rumour = target.episodic_memories[0];
assert.equal(rumour.source, "rumor");
assert.equal(rumour.sharedFrom, "harlan");
assert.equal(rumour.viaNpcId, "harlan");
assert.ok(rumour.confidence <= 0.6);
assert.ok(rumour.importance <= 7, "relayed memories lose one importance point");
assert.ok(target.knowledge.some((entry) => /Heard from Harlan Voss/.test(entry.fact)));
assert.equal(Memory.shareEpisode(memory, target, episodeId, { now: NOW }).added, false, "relayed memories dedupe");

// ---------------------------------------------------------------------------
// 3. Context builder boundaries and capability sizing

const guardMemory = Memory.createRecord({ npcId: "harlan", npcName: "Harlan Voss", playerName: "Aria", relation: { value: 0 }, now: NOW });
Memory.applyProposal(guardMemory, {
  remember: true, importance: 8, kind: "threat", event: "The player threatened the gate.",
  tags: ["threat"], source: "conversation", confidence: 0.9,
  knowledge: [], commitment: { type: "threat", text: "The player will burn the gate.", importance: 8 }, opinion: null
}, { now: NOW, playerName: "Aria", npcName: "Harlan Voss" });
Memory.setEmotion(guardMemory, { mood: "wary", intensity: 2, cause: "A recent threat." }, NOW);

const basicContext = Context.buildContext({
  card: guardCard, memory: guardMemory, history: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `Line ${i}` })),
  query: "Do you remember the threat?", capability: "basic", nowTick: 720
});
assert.equal(basicContext.capability.key, "basic");
assert.equal(basicContext.history.length, 4);
assert.equal(basicContext.structured, false);
assert.ok(basicContext.memoryLines.some((line) => /threat/i.test(line)));
assert.ok(basicContext.evidence["card:role"]);
assert.ok(Object.keys(basicContext.evidence).some((key) => key.startsWith("memory_")));
assert.match(basicContext.system, /UNKNOWNS/);
assert.match(basicContext.system, /inventory, gold, equipment/);
assert.ok(basicContext.maxTokens <= 200);
assert.ok(!basicContext.system.includes("Greywatch Market"), "unrelated world data is not sent");

const advancedContext = Context.buildContext({
  card: guardCard, memory: guardMemory, history: basicContext.history,
  query: "Do you remember the threat?", model: { capability: "advanced" }, nowTick: 720
});
assert.equal(advancedContext.capability.key, "advanced");
assert.equal(advancedContext.structured, true);
assert.ok(advancedContext.maxMemories > basicContext.maxMemories);
assert.match(advancedContext.system, /CAPABILITY: ADVANCED/);
assert.match(advancedContext.system, /KNOWN EVIDENCE/);
assert.match(advancedContext.system, /memory_proposals/);

// ---------------------------------------------------------------------------
// 4. Structured response validation and knowledge boundaries

const plain = Validator.parse("The rain is heavy tonight.", basicContext);
assert.equal(plain.ok, true);
assert.equal(plain.structured, false);
assert.equal(plain.dialogue, "The rain is heavy tonight.");
assert.equal(plain.emotion, "neutral");

const evidenceId = Object.keys(advancedContext.evidence).find((key) => key.startsWith("memory_"));
const structured = Validator.parse(JSON.stringify({
  dialogue: "I remember your threat. The gate is watched.",
  emotion: "wary",
  intensity: 2,
  claims: [
    { claim: "The player threatened the gate.", evidence: evidenceId },
    { claim: "The player is secretly the duke.", evidence: "memory_missing" }
  ],
  memory_proposals: [
    { remember: true, importance: 7, kind: "threat", event: "The player repeated the threat.", tags: ["threat"], source: "conversation", confidence: 0.9 }
  ],
  action_proposals: [
    { type: "warn", text: "Warn the player to stay back." },
    { type: "gift", text: "Give the player the gate keys.", gold: 100 }
  ]
}), advancedContext);
assert.equal(structured.ok, true);
assert.equal(structured.structured, true);
assert.equal(structured.emotion, "wary");
assert.equal(structured.intensity, 2);
assert.equal(structured.verifiedClaims.length, 1);
assert.equal(structured.unverifiedClaims.length, 1);
assert.ok(structured.warnings.some((warning) => /claim/.test(warning)));
assert.equal(structured.memoryProposals.length, 1);
assert.equal(structured.actionProposals.length, 1, "state-changing action proposals are rejected");
assert.equal(structured.actionProposals[0].advisory, true);

const invalidOffer = Validator.parse(JSON.stringify({
  dialogue: "I might have a task for you.", emotion: "friendly", claims: [], memory_proposals: [], action_proposals: []
}), advancedContext);
assert.equal(invalidOffer.ok, false);
assert.equal(invalidOffer.blocked, true);

const invalidJson = Validator.parse("not json at all", advancedContext);
assert.equal(invalidJson.ok, true, "advanced output falls back to plain text");
assert.equal(invalidJson.structured, false);

// ---------------------------------------------------------------------------
// 5. Witnessed events and gossip through the npc module

const engine = new Engine({ seed: 5150, tickMinutes: 10 });
const npc = createNpcModule();
engine.register(npc);
const witnessResult = npc.witnessCrime({
  label: "Assault", action: "assault", severity: 3, locationId: "loc_gate",
  actorName: "Aria", witnessed: true, witnessCount: 2,
  witnesses: [
    { id: "npc_guard", name: "Harlan Voss", relation: { value: 0, type: "neutral" }, source: "character", saved: true },
    { id: "npc_local", name: "Mira Vale", relation: { value: 10, type: "neutral" }, source: "town", saved: true }
  ]
}, 0);
engine.flush();
assert.equal(witnessResult.added, 2);
assert.equal(npc.memoryCount(), 2);
const witnessGuardMemory = npc.getMemory("npc_guard");
assert.equal(witnessGuardMemory.episodic_memories.length, 1);
assert.equal(witnessGuardMemory.episodic_memories[0].kind, "witnessed");
assert.equal(witnessGuardMemory.episodic_memories[0].source, "witnessed");
assert.match(witnessGuardMemory.episodic_memories[0].event, /Aria commit Assault/);
assert.ok(witnessGuardMemory.knowledge.some((entry) => entry.source === "witnessed"));
assert.ok(witnessGuardMemory.opinions.some((entry) => entry.sentiment < 0));
assert.equal(witnessGuardMemory.player_relationship.value, 0);

const incident = npc.witnessIncident({
  title: "A public brawl", locationId: "loc_gate",
  participants: [{ id: "npc_guard", name: "Harlan Voss" }, { id: "npc_local", name: "Mira Vale" }]
}, 0);
engine.flush();
assert.equal(incident.added, 2);
assert.equal(npc.getMemory("npc_guard").episodic_memories.length, 2);

const privateGuardMemory = npc.getMemory("npc_guard");
Memory.addEpisode(privateGuardMemory, {
  event: "Aria swore a private oath at the gate.",
  importance: 8,
  kind: "promise",
  source: "conversation",
  tags: ["promise", "private"]
}, { now: { text: "1000-01-06 15:00", tick: 730 }, force: true });
assert.equal(npc.saveMemory(privateGuardMemory).ok, true);
engine.flush();

const sharedResult = npc.shareMemory({
  from: "npc_guard", to: "npc_local",
  episodeId: npc.getMemory("npc_guard").episodic_memories.slice(-1)[0].id,
  source: "rumor", confidence: 0.55
}, 0);
engine.flush();
assert.equal(sharedResult.ok, true);
assert.ok(npc.getMemory("npc_local").episodic_memories.some((entry) => entry.source === "rumor"));
assert.ok(engine.state.eventLog.some((entry) => entry.type === "npc:memoryShared"));

// Witness records survive a save/load and remain isolated.
const raw = engine.serialize();
const restored = new Engine({ seed: 2, tickMinutes: 10 });
const npc2 = createNpcModule();
restored.register(npc2);
restored.load(raw);
assert.equal(npc2.memoryCount(), 2);
assert.equal(npc2.getMemory("npc_guard").episodic_memories.length, 3);
assert.ok(npc2.getMemory("npc_local").episodic_memories.some((entry) => entry.source === "rumor"));

// A model summary can be applied and persisted through the module.
const summaryTarget = npc2.getMemory("npc_guard");
Memory.applyModelSummary(summaryTarget, "Harlan remembers a public brawl and does not trust Aria.", { model: "Test", now: NOW });
assert.equal(npc2.saveMemory(summaryTarget).ok, true);
assert.equal(npc2.getMemory("npc_guard").summarySource, "llm");

// A real crime event (not just a direct helper call) feeds the witness into memory.
{
  require("../characters/statsData.js");
  require("../characters/stats.js");
  require("../characters/bodyData.js");
  require("../characters/body.js");
  require("../characters/behaviorData.js");
  require("../characters/behavior.js");
  require("../characters/characters.js");
  require("../crime/data.js");
  require("../crime/crime.js");
  const crimeEngine = new Engine({ seed: 6161, tickMinutes: 10 });
  const crimeChars = global.createCharactersModule();
  const crimeNpc = createNpcModule();
  const crime = global.createCrimeModule();
  crimeEngine.register(crimeChars);
  crimeEngine.register(crimeNpc);
  crimeEngine.register(crime);
  const witness = crimeChars.spawn(0, { source: "populace", role: "Villager", locationId: "loc_village", level: 1 });
  crimeEngine.flush();
  const record = crime.commit("assault", { siteKey: "greywatch_village", locationId: "loc_village" });
  crimeEngine.flush();
  assert.ok(record && record.witnessed);
  assert.ok(record.witnesses.some((entry) => entry.id === witness.id));
  const witnessed = crimeNpc.getMemory(witness.id);
  assert.ok(witnessed, "the witnesses got a memory record");
  assert.equal(witnessed.episodic_memories[0].kind, "witnessed");
  assert.equal(witnessed.episodic_memories[0].source, "witnessed");
  assert.ok(witnessed.episodic_memories[0].tags.includes("crime"));
}

console.log("npc phase5 test passed");
