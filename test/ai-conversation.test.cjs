/* Node tests for the AI conversation module (Phase 3 separation).
   Run: node test/ai-conversation.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
const { createAiConversationModule } = require("../npc/aiConversation.js");

function build() {
  const engine = new Engine({ seed: 313, tickMinutes: 10 });
  const convo = createAiConversationModule();
  engine.register(convo);
  return { engine, convo };
}

const { engine, convo } = build();
const events = [];
engine.on("event", (event) => events.push(event.type));

assert.equal(convo.status().active, false);
assert.equal(convo.active(), null);
assert.equal(convo.history().length, 0);

const started = convo.start({ npcId: "mara", npcName: "Mara Vell", cardId: "mara" });
engine.flush();
assert.equal(started.ok, true);
assert.equal(convo.status().active, true);
assert.equal(convo.active().npcId, "mara");
assert.equal(convo.active().messages.length, 0);
assert.ok(events.includes("aiConversation:started"));

const user = convo.add({ role: "user", content: "Good evening." });
const reply = convo.add({ role: "assistant", content: "'Evening. Sit.'", memoryId: "memory_0001" });
engine.flush();
assert.equal(user.ok, true);
assert.equal(reply.ok, true);
assert.equal(convo.history().length, 2);
assert.equal(convo.history()[0].role, "user");
assert.equal(convo.history()[1].role, "assistant");
assert.equal(convo.turns(), 1);
assert.equal(convo.active().lastMemoryId, "memory_0001");
assert.ok(events.includes("aiConversation:message"));

const linked = convo.noteMemory("memory_0002");
engine.flush();
assert.equal(linked.memoryId, "memory_0002");
assert.ok(events.includes("aiConversation:memoryLinked"));

const social = convo.social({ delta: 2, cost: 1, kind: "help", sentiment: 2, budgetLeft: 4, budgetMax: 5, reason: "offered help" });
engine.flush();
assert.equal(social.ok, true);
assert.equal(convo.status().lastSocial.delta, 2);
assert.equal(convo.status().lastSocial.kind, "help");
assert.ok(events.includes("aiConversation:socialOutcome"));

// History is trimmed to a short-term window.
for (let index = 0; index < 40; index += 1) {
  convo.add({ role: index % 2 === 0 ? "user" : "assistant", content: `Line ${index}.` });
}
assert.equal(convo.history().length, 24);
assert.equal(convo.history()[23].content, "Line 39.");

// Starting a conversation with another NPC closes the previous one and records a summary.
const second = convo.start({ npcId: "garrick", npcName: "Garrick Thorne", cardId: "garrick" });
engine.flush();
assert.equal(second.ok, true);
assert.equal(convo.active().npcId, "garrick");
assert.ok(convo.last());
assert.equal(convo.last().npcId, "mara");
assert.ok(convo.last().turns >= 1);
assert.ok(events.includes("aiConversation:ended"));

// Save/load round-trip and legacy saves.
convo.add({ role: "user", content: "What do you make of strangers?" });
convo.add({ role: "assistant", content: "'Business first.'" });
const raw = engine.serialize();
const restored = build();
restored.engine.load(raw);
assert.equal(restored.convo.status().active, true);
assert.equal(restored.convo.active().npcId, "garrick");
assert.equal(restored.convo.history().length, 2);

delete restored.engine.state.modules.aiConversation;
restored.engine.load(JSON.stringify(restored.engine.state));
assert.equal(restored.engine.state.modules.aiConversation.active, null);
assert.equal(restored.convo.status().active, false);

// Closing and invalid input.
assert.equal(convo.close().ok, true);
engine.flush();
assert.equal(convo.status().active, false);
assert.equal(convo.add({ role: "user", content: "x" }).ok, false);
assert.equal(convo.start({ npcName: "No id" }).ok, false);

console.log("ai conversation test passed");
