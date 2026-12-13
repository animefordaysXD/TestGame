/* Node tests for NPC character cards (Phase 2).
   Run: node test/npc-cards.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/data.js");

const Cards = require("../npc/intelligence/character_card_manager.js");
const { createNpcModule } = require("../npc/npc.js");

const ROOT = path.resolve(__dirname, "..");
const NOW = { text: "1000-01-02 09:30", tick: 141 };

function buildEngine() {
  const engine = new Engine({ seed: 4242, tickMinutes: 10 });
  const npc = createNpcModule();
  engine.register(npc);
  return { engine, npc };
}

function guardSnapshot(overrides = {}) {
  return Cards.buildSnapshot({
    character: {
      id: "npc_guard",
      name: "Harlan Voss",
      role: "Town Guard",
      occupation: "Guard",
      level: 4,
      age: 38,
      gender: "male",
      race: "human",
      relation: { value: -12, type: "neutral" },
      personality: { id: "stern_sentinel", name: "Stern Sentinel" },
      traits: ["Cautious", "Honest", "Patient"],
      behavior: { aggression: 55, caution: 80, honesty: 80, loyalty: 75 },
      factions: { public: ["town_watch"] },
      memory: {
        counters: { talks: 2, topics: 1 },
        interactions: [
          { type: "talk", summary: "The player asked about the gate.", at: "1000-01-01 08:00", tick: 12 },
          { type: "threat", summary: "The player threatened the guard.", at: "1000-01-01 09:00", tick: 18 }
        ]
      }
    },
    locationName: "Greywatch Gate",
    factions: ["Town Watch"],
    playerName: "Aria",
    ...overrides
  });
}

function merchantSnapshot() {
  return Cards.buildSnapshot({
    profile: {
      id: "mira",
      name: "Mira Vale",
      title: "Market-Wife",
      role: "Market-Wife",
      occupation: "Merchant",
      level: 1,
      voice: "warm",
      greeting: "'You look like you have a purse and a question. Which first?'",
      relation: { value: 10, type: "neutral" },
      factions: [{ key: "market", label: "Market Circle" }],
      place: "Greywatch Market",
      customTopics: [{ key: "market", label: "Ask about the market" }]
    },
    townNpc: {
      id: "mira",
      name: "Mira Vale",
      title: "Market-Wife",
      voice: "warm",
      greeting: "'You look like you have a purse and a question. Which first?'",
      topics: [
        { key: "market", label: "Ask about the market", text: "Everything comes through here." },
        { key: "wolves", label: "Ask about the wolves", text: "The guild pays for pelts." }
      ]
    },
    locationName: "Greywatch Market"
  });
}

const modelData = {
  inferred_background: "A careful trader who learned to read people before ledgers.",
  values: ["Wealth", "Security", "Reputation"],
  speech_style: "Polite, quick and calculating.",
  motivations: ["Protect the market's ledger", "Avoid a bad bargain"],
  behavior_rules: ["Never quote a price first", "Keeps a civil tone when threatened"],
  fears: ["Losing the caravan's stock"],
  weaknesses: ["Trusts flattery from old customers"],
  inferred_traits: ["Greedy", "Watchful"],
  sample_lines: ["'Everything has a price. Even questions.'"],
  confidence: 0.82
};

// ---------------------------------------------------------------------------
// 1. Snapshots: authoritative facts only

const guard = guardSnapshot();
assert.equal(guard.id, "npc_guard");
assert.equal(guard.name, "Harlan Voss");
assert.equal(guard.role, "Town Guard");
assert.equal(guard.level, 4);
assert.equal(guard.relation.value, -12);
assert.equal(guard.relation.band, "unfriendly");
assert.deepEqual(guard.traits, ["Cautious", "Honest", "Patient"]);
assert.deepEqual(guard.factions, ["Town Watch"]);
assert.equal(guard.locationName, "Greywatch Gate");
assert.equal(guard.history.length, 2);
assert.equal(guard.history[1].summary, "The player threatened the guard.");
assert.equal(guard.history[1].source, "game");

const merchant = merchantSnapshot();
assert.equal(merchant.role, "Market-Wife");
assert.deepEqual(merchant.traits, []);
assert.equal(merchant.personality, null);
assert.equal(merchant.voice, "warm");
assert.equal(merchant.greeting.includes("purse and a question"), true);
assert.equal(merchant.factions[0], "Market Circle");
assert.equal(merchant.locationName, "Greywatch Market");

// ---------------------------------------------------------------------------
// 2. Prompt and structured-output contract

const prompt = Cards.buildPrompt(merchant);
assert.equal(prompt.promptVersion, Cards.promptVersion);
assert.equal(prompt.messages.length, 2);
assert.equal(prompt.messages[0].role, "system");
assert.match(prompt.messages[0].content, /ESTABLISHED FACTS/);
assert.match(prompt.messages[0].content, /Never invent quests/);
assert.match(prompt.messages[0].content, /Mira Vale/);
assert.equal(prompt.responseFormat.type, "json_object");
assert.ok(prompt.responseFormat.schema);
assert.deepEqual(
  Object.keys(prompt.responseFormat.schema.properties).sort(),
  ["behavior_rules", "confidence", "fears", "inferred_background", "inferred_traits", "motivations", "sample_lines", "speech_style", "values", "weaknesses"].sort()
);

// ---------------------------------------------------------------------------
// 3. Parsing: fences, trailing commas, aliases, invalid output

const fenced = Cards.parseResponse("Here is the card:\n```json\n" + JSON.stringify(modelData) + "\n```");
assert.equal(fenced.values.length, 3);
assert.equal(fenced.confidence, 0.82);
assert.equal(fenced.speech_style, "Polite, quick and calculating.");

const aliased = Cards.parseResponse(JSON.stringify({
  inferredBackground: "A guarded soul.",
  values: ["Duty"],
  speechStyle: "Clipped.",
  motivations: ["Keep the gate"],
  behaviorRules: ["Ask for names"],
  inferredTraits: ["Watchful"],
  sampleLines: ["'State your business.'"],
  confidence: 0.4,
  // Attempts to smuggle authority into the response:
  name: "Someone Else",
  role: "King",
  level: 99,
  relation: { value: 100 },
  facts: { level: 99 },
  quests: [{ name: "Free gold" }]
}));
assert.equal(aliased.inferred_background, "A guarded soul.");
assert.equal(aliased.speech_style, "Clipped.");
assert.throws(() => Cards.parseResponse("not json at all"), /valid JSON/);
assert.throws(() => Cards.parseResponse(JSON.stringify({ confidence: 0.9 })), /did not contain/);

// ---------------------------------------------------------------------------
// 4. Card creation keeps game facts and separates inference

const built = Cards.createCard({
  snapshot: merchant,
  data: modelData,
  generation: {
    modelKey: "quality",
    modelId: "Qwen2.5-3B-Instruct-q4f16_1-MLI",
    modelLabel: "Qwen2.5 3B Instruct",
    generatedAt: "2026-12-13T12:00:00.000Z"
  },
  now: NOW
});
assert.equal(built.ok, true, built.errors && built.errors.join("; "));
const card = built.card;
assert.equal(card.id, "mira");
assert.equal(card.name, "Mira Vale");
assert.equal(card.role.value, "Market-Wife");
assert.equal(card.role.source, "game");
assert.equal(card.role.verified, true);
assert.equal(card.background.source, "unknown", "the game does not establish a background for Mira");
assert.equal(card.background.verified, false);
assert.equal(card.inferred_background.source, "llm_inferred");
assert.equal(card.inferred_background.verified, false);
assert.equal(card.facts.relation.value, 10);
assert.equal(card.facts.relation.band, "ambivalent");
assert.equal(card.facts.level, 1);
assert.equal(card.generation.validated, true);
assert.equal(card.generation.fallback, false);
assert.equal(card.createdAt, NOW.text);
assert.equal(card.personality.values.length, 3);
assert.equal(card.personality.fears[0].value, "Losing the caravan's stock");
assert.equal(card.personality.fears[0].source, "llm_inferred");
assert.equal(card.personality.weaknesses[0].value, "Trusts flattery from old customers");
assert.equal(card.personality.weaknesses[0].source, "llm_inferred");
assert.ok(card.inferred_traits.every((entry) => entry.source === "llm_inferred" && entry.verified === false));

// A conflicting response cannot change facts.
const smuggled = Cards.createCard({
  snapshot: guard,
  data: Cards.parseResponse(JSON.stringify({
    ...modelData,
    inferred_background: "",
    background: "Rules the whole valley.",
    name: "Impostor",
    role: "King",
    level: 99,
    relation: { value: 100 },
    traits: ["Cowardly"]
  })),
  now: NOW
});
assert.equal(smuggled.ok, true);
assert.equal(smuggled.card.name, "Harlan Voss");
assert.equal(smuggled.card.role.value, "Town Guard");
assert.equal(smuggled.card.facts.level, 4);
assert.equal(smuggled.card.facts.relation.value, -12);
assert.equal(smuggled.card.background.source, "unknown");
assert.equal(smuggled.card.inferred_background.value, "Rules the whole valley.",
  "a background claim from the model is kept only as an unverified inference");
assert.deepEqual(smuggled.card.personality.traits.map((entry) => entry.value), ["Cautious", "Honest", "Patient"]);

// Inferred traits that duplicate or oppose established traits are dropped.
assert.deepEqual(
  Cards.filterInferredTraits(["Cowardly", "Brave", "Honest", "Watchful", "Watchful"], ["Brave", "Honest"]),
  ["Watchful"]
);
assert.ok(!smuggled.card.inferred_traits.some((entry) => /cowardly/i.test(entry.value)));

// Limits are enforced.
const many = Array.from({ length: 12 }, (_, index) => `value ${index}`);
const capped = Cards.createCard({
  snapshot: merchant,
  data: { ...modelData, values: many, motivations: many, behavior_rules: many, sample_lines: many },
  now: NOW
});
assert.equal(capped.card.personality.values.length, Cards.limits.values);
assert.equal(capped.card.personality.motivations.length, Cards.limits.motivations);
assert.equal(capped.card.personality.behavior_rules.length, Cards.limits.rules);
assert.equal(capped.card.voice.sample_lines.length, Cards.limits.samples);

// Fallback cards are valid and keep facts without inventing personality.
const fallback = Cards.createCard({ snapshot: guard, now: NOW });
assert.equal(fallback.ok, true);
assert.equal(fallback.card.generation.fallback, true);
assert.equal(fallback.card.personality.values.length, 0);
assert.equal(fallback.card.inferred_background.value, "");
assert.equal(fallback.card.role.value, "Town Guard");

// ---------------------------------------------------------------------------
// 5. Validation, sample template, clamping

const template = JSON.parse(fs.readFileSync(path.join(ROOT, "npc/data/default_character_card.json"), "utf8"));
const checkedTemplate = Cards.validateCard(template);
assert.equal(checkedTemplate.ok, true, checkedTemplate.errors && checkedTemplate.errors.join("; "));

assert.equal(Cards.validateCard({ name: "No id" }).ok, false);
assert.equal(Cards.validateCard({ id: "x" }).ok, false);
assert.equal(Cards.validateCard(null).ok, false);

const clamped = Cards.validateCard({
  id: "clamped",
  name: "Clamped",
  role: { value: "Guard", source: "llm_inferred", verified: false },
  personality: { traits: [], behavior: { aggression: 200, caution: -5 } },
  facts: { level: 999, relation: { value: 999 }, factions: [] },
  generation: { promptVersion: 1, validated: true, fallback: false }
});
assert.equal(clamped.ok, true);
assert.equal(clamped.card.role.source, "unknown", "fact fields cannot be marked as model inference");
assert.equal(clamped.card.facts.level, 100);
assert.equal(clamped.card.facts.relation.value, 100);
assert.equal(clamped.card.personality.behavior.aggression, 100);
assert.equal(clamped.card.personality.behavior.caution, 0);

// ---------------------------------------------------------------------------
// 6. User edits and regeneration

const edited = Cards.applyUserEdits(card, {
  inferredBackground: "A trader who trusts ledgers more than smiles.",
  speechStyle: "Warm on the surface, exact underneath.",
  values: ["Family", "Solvency"],
  motivations: ["Keep the stalls open"],
  behaviorRules: ["Never apologise for a fair price"],
  inferredTraits: ["Shrewd"],
  sampleLines: ["'Coin first, then questions.'"]
}, { snapshot: merchant, now: NOW });
assert.equal(edited.ok, true);
assert.equal(edited.card.personality.speech_style.source, "user");
assert.equal(edited.card.personality.speech_style.verified, true);
assert.equal(edited.card.personality.values[0].value, "Family");
assert.equal(edited.card.personality.values[0].source, "user");

const regenerated = Cards.createCard({
  snapshot: { ...merchant, level: 3, relation: { value: 45, type: "merchant" } },
  data: { ...modelData, values: ["Wealth", "Trade"], inferred_traits: ["Greedy"] },
  existing: edited.card,
  now: { text: "1000-01-03 10:00", tick: 200 },
  generation: { modelKey: "quality", modelId: "model", modelLabel: "Model", generatedAt: "2026-12-13T13:00:00.000Z" }
});
assert.equal(regenerated.ok, true);
assert.equal(regenerated.card.createdAt, card.createdAt, "regeneration preserves the original creation time");
assert.equal(regenerated.card.facts.level, 3, "game facts refresh from the live snapshot");
assert.equal(regenerated.card.facts.relation.value, 45);
assert.equal(regenerated.card.personality.speech_style.value, "Warm on the surface, exact underneath.",
  "a user speech edit survives regeneration");
assert.equal(regenerated.card.personality.speech_style.source, "user");
assert.deepEqual(regenerated.card.personality.values.map((entry) => entry.value), ["Family", "Solvency", "Wealth", "Trade"],
  "user values survive and new model values are appended");
assert.equal(regenerated.card.generation.fallback, false);

const factEdit = Cards.applyUserEdits(edited.card, { values: ["Security"] }, {
  snapshot: { ...merchant, role: "Merchant", level: 5, relation: { value: 20, type: "neutral" } },
  now: NOW
});
assert.equal(factEdit.card.role.value, "Merchant");
assert.equal(factEdit.card.facts.level, 5, "editing inference cannot freeze or override refreshed game facts");

// ---------------------------------------------------------------------------
// 7. Voice prompt and distinct personalities

const guardCard = Cards.createCard({ snapshot: guard, data: { ...modelData, speech_style: "Blunt and formal.", inferred_traits: ["Watchful"] }, now: NOW }).card;
const merchantCard = edited.card;
const innkeeperSnapshot = Cards.buildSnapshot({
  profile: {
    id: "mara", name: "Mara Vell", title: "Innkeeper", role: "Innkeeper", level: 1,
    voice: "warm", greeting: "'Sit down before you fall down.'",
    relation: { value: 35, type: "neutral" }, place: "The Broken Wheel",
    customTopics: [{ label: "Ask about Greywatch" }]
  },
  locationName: "The Broken Wheel"
});
const innkeeperCard = Cards.createCard({
  snapshot: innkeeperSnapshot,
  data: {
    inferred_background: "Keeps the tavern running through thin winters.",
    values: ["Hospitality", "Discretion"],
    speech_style: "Warm, practical and direct.",
    motivations: ["Keep the common room full"],
    behavior_rules: ["Feeds people before asking their names"],
    inferred_traits: ["Generous"],
    sample_lines: ["'There's a fire and a bowl. Sit.'"],
    confidence: 0.7
  },
  now: NOW
}).card;

const voiceGuard = Cards.voiceSystemPrompt(guardCard);
const voiceMerchant = Cards.voiceSystemPrompt(merchantCard);
const voiceInnkeeper = Cards.voiceSystemPrompt(innkeeperCard);
assert.match(voiceGuard, /Harlan Voss/);
assert.match(voiceGuard, /Town Guard/);
assert.match(voiceGuard, /Never invent quests/);
assert.match(voiceGuard, /say in character that you do not know/);
assert.match(voiceMerchant, /Mira Vale/);
assert.match(voiceInnkeeper, /Mara Vell/);
assert.notEqual(voiceGuard, voiceMerchant);
assert.notEqual(voiceMerchant, voiceInnkeeper);
assert.notEqual(voiceGuard, voiceInnkeeper);

const messages = Cards.voiceMessages(innkeeperCard, [
  { role: "user", content: "Good evening." },
  { role: "assistant", content: "'Evening. Sit.'" },
  { role: "user", content: "What do you know about the castle?" }
]);
assert.equal(messages.length, 4);
assert.equal(messages[0].role, "system");
assert.equal(messages[3].content, "What do you know about the castle?");

const withMemory = Cards.voiceSystemPrompt(innkeeperCard, {
  memories: [
    "Memory (threat, importance 8): The player threatened to burn the tavern.",
    "Open threat: If you do not help me I will burn your tavern down."
  ]
});
assert.match(withMemory, /retrieved_memories/);
assert.match(withMemory, /burn the tavern/);
assert.match(withMemory, /own experiences/);
const memoryMessages = Cards.voiceMessages(innkeeperCard, [
  { role: "user", content: "One" },
  { role: "assistant", content: "Two" },
  { role: "user", content: "Three" }
], { limit: 2, memories: ["Memory: the player threatened you."] });
assert.equal(memoryMessages.length, 3);
assert.equal(memoryMessages[1].content, "Two");
assert.match(memoryMessages[0].content, /the player threatened you/);

// Unsupported offers are blocked in the Phase 2 voice test.
assert.equal(Cards.validateVoiceReply("I might have a task for you.").ok, false);
assert.equal(Cards.validateVoiceReply("I'll pay you ten gold for it.").ok, false);
assert.equal(Cards.validateVoiceReply("Work around here is plentiful.").ok, false);
assert.equal(Cards.validateVoiceReply("Take this reward.").ok, false);
assert.equal(Cards.validateVoiceReply("I don't know of any work. Coin is scarce this winter.").ok, true);
assert.equal(Cards.validateVoiceReply("The road is hard and the rain does not care.").ok, true);
assert.equal(Cards.validateVoiceReply("").ok, false);

const sanitizedOffer = Cards.sanitizeVoiceReply("I might have a task for you. The road is hard and the rain does not care.");
assert.equal(sanitizedOffer.ok, true);
assert.match(sanitizedOffer.text, /road is hard/);
assert.doesNotMatch(sanitizedOffer.text, /task for you/i);
assert.equal(Cards.sanitizeVoiceReply("I might have a task for you.").ok, false, "an all-offer reply is still blocked");

// ---------------------------------------------------------------------------
// 8. Persistence, duplicate saves, legacy saves and corruption

const { engine, npc } = buildEngine();
const first = npc.save(card);
engine.flush();
assert.equal(first.ok, true);
assert.equal(npc.count(), 1);
assert.equal(engine.state.modules.npc.last, "mira");

const eventTypes = [];
engine.on("event", (event) => eventTypes.push(event.type));
const second = npc.save({ ...card, name: "Mira Vale" });
engine.flush();
assert.equal(second.ok, true);
assert.equal(npc.count(), 1, "saving the same NPC updates the card instead of duplicating it");
assert.equal(second.card.createdAt, first.card.createdAt);
assert.equal(eventTypes.includes("npc:cardSaved"), true);

assert.equal(npc.remove("mira").ok, true);
engine.flush();
assert.equal(npc.count(), 0);
assert.equal(npc.get("mira"), null);

// Restore a card and round-trip the whole engine state.
npc.save(card);
engine.flush();
const raw = engine.serialize();
const restored = buildEngine();
restored.engine.load(raw);
assert.equal(restored.npc.count(), 1);
assert.equal(restored.npc.get("mira").name, "Mira Vale");
assert.equal(restored.npc.get("mira").inferred_background.value, card.inferred_background.value);

// A legacy full-state save without the npc slice must not crash.
delete restored.engine.state.modules.npc;
restored.engine.load(JSON.stringify(restored.engine.state));
assert.deepEqual(restored.engine.state.modules.npc.cards, {});
assert.equal(restored.npc.count(), 0);

// Corrupted cards are skipped on load, without taking down the module.
const corrupt = JSON.parse(raw);
corrupt.modules.npc.cards.broken = { id: "broken", nope: true };
corrupt.modules.npc.cards.mira = card;
const recovered = buildEngine();
recovered.engine.load(JSON.stringify(corrupt));
assert.equal(recovered.npc.count(), 1);
assert.match(recovered.engine.state.modules.npc.lastError, /could not be recovered/);

// Import/export helpers.
const exported = npc.exportCard("mira");
assert.match(exported, /"name": "Mira Vale"/);
assert.equal(JSON.parse(exported).id, "mira");
npc.remove("mira");
const imported = npc.importCard(exported);
engine.flush();
assert.equal(imported.ok, true);
assert.equal(npc.count(), 1);
assert.equal(npc.importCard("{oops").ok, false);

// Invalid cards cannot be saved.
const before = npc.count();
assert.equal(npc.save({ id: "x" }).ok, false);
assert.equal(npc.count(), before);

console.log("npc cards test passed");
