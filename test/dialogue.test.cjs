/* Node tests for personality-driven dialogue. Run: node test/dialogue.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../dialogue/data.js");
require("../dialogue/dialogue.js");

const engine = new Engine({ seed: 20261206, tickMinutes: 10 });
const dialogue = createDialogueModule();
engine.register(dialogue);

const events = [];
for (const type of ["dialogue:started", "dialogue:topic", "dialogue:ended", "dialogue:relation", "dialogue:talked", "dialogue:socialUsed"]) {
  engine.on(`event:${type}`, (event) => events.push(event));
}

const sly = dialogue.start({
  id: "npc_sly",
  name: "Vex",
  title: "Cutpurse",
  level: 3,
  personality: { id: "cunning_courtier", name: "Cunning Courtier" },
  behavior: { aggression: 30, sociability: 80, honesty: 20, caution: 70, ambition: 85 },
  relation: { value: 10, type: "neutral" }
});
engine.flush();
assert.ok(sly, "a conversation starts");
assert.equal(sly.voice, "sly", "the personality chooses the sly voice");
assert.ok(sly.line.length > 0, "the greeting has text");
assert.ok(sly.options.some((option) => option.kind === "trade"), "trade is offered");
assert.ok(sly.options.some((option) => option.kind === "attack"), "attack is offered for a wild NPC");
assert.ok(sly.options.some((option) => option.kind === "leave"), "leave is offered");
assert.equal(events.filter((event) => event.type === "dialogue:talked").length, 1, "starting a talk announces it");

const rumour = dialogue.choose("topic:rumours");
engine.flush();
assert.ok(rumour && rumour.view.line, "a topic produces a line");
assert.notEqual(rumour.view.line, sly.line, "the topic changes the conversation");
assert.ok(rumour.view.history.length >= 2);
assert.equal(events.filter((event) => event.type === "dialogue:topic").length, 1);

const beforeCompliment = dialogue.current().npc.relation.value;
const compliment = dialogue.choose("topic:compliment");
engine.flush();
assert.ok(compliment.view.npc.relation.value > beforeCompliment, "a compliment improves the relation");
assert.equal(events.filter((event) => event.type === "dialogue:relation").length, 1);

// A different personality gets a different voice and line.
const proud = dialogue.start({
  id: "npc_proud",
  name: "Ser Aldric",
  level: 4,
  personality: { id: "gallant_knight", name: "Gallant Knight" },
  relation: { value: 50, type: "ally" }
});
engine.flush();
assert.equal(proud.voice, "proud");
assert.notEqual(proud.line, sly.line);
assert.ok(proud.options.some((option) => option.kind === "attack"));

// Behavior rules cover NPCs without a known personality id.
const gruff = dialogue.start({
  id: "npc_gruff",
  name: "Bran",
  behavior: { aggression: 90, sociability: 10, honesty: 80, caution: 10, curiosity: 10, ambition: 10 },
  relation: { value: -10, type: "neutral" }
});
assert.equal(gruff.voice, "gruff", "high aggression falls back to the gruff voice");

// Town-style profiles can forbid attack and supply authored topics.
const town = dialogue.start({
  id: "mara",
  name: "Mara Vell",
  title: "Innkeeper",
  voice: "warm",
  greeting: "Sit down before you fall down.",
  townId: "mara",
  allowAttack: false,
  customTopics: [{ key: "room", label: "Ask about a room", text: "Ten gold a night.", quest: "" }],
  relation: { value: 0, type: "neutral" }
});
engine.flush();
assert.equal(town.voice, "warm");
assert.equal(town.line, '"Sit down before you fall down."');
assert.equal(town.options.some((option) => option.kind === "attack"), false, "town profiles can disable attack");
const custom = dialogue.choose("custom:room");
assert.equal(custom.view.line, '"Ten gold a night."');

// Leave clears the slice.
const left = dialogue.choose("leave");
engine.flush();
assert.equal(left.action, "leave");
assert.equal(dialogue.current(), null);
assert.equal(events.filter((event) => event.type === "dialogue:ended").length, 1);

// {name} means the player, not the speaker.
{
  engine.state.modules.mainCharacter = { character: { name: "Rowan" } };
  const named = dialogue.start({
    id: "npc_named", name: "Vex", title: "Cutpurse", level: 2,
    greeting: "Well met, {name}. You look like trouble.",
    relation: { value: 0, type: "neutral" }
  });
  engine.flush();
  assert.match(named.line, /Well met, Rowan\./, "the player's name fills {name}");
  assert.ok(!named.line.includes("Vex"), "the NPC does not call the player by its own name");
  dialogue.choose("leave");
  engine.flush();
}

// AI conversation uses the same per-NPC daily social budget as deterministic dialogue.
{
  const initial = dialogue.socialStatus("npc_budget");
  assert.equal(initial.ok, true);
  assert.equal(initial.max, 8);
  assert.equal(initial.left, 8);
  const first = dialogue.consumeSocial("npc_budget", 1, "AI conversation");
  engine.flush();
  assert.equal(first.ok, true);
  assert.equal(first.left, 7);
  assert.ok(events.some((event) => event.type === "dialogue:socialUsed" && event.data.npcId === "npc_budget"));
  for (let index = 0; index < 7; index += 1) dialogue.consumeSocial("npc_budget", 1, "AI conversation");
  const exhausted = dialogue.consumeSocial("npc_budget", 1, "AI conversation");
  assert.equal(exhausted.ok, false, "the daily social budget is finite");
  assert.equal(exhausted.reason, "daily");
  const started = dialogue.start({
    id: "npc_budget", name: "Budget Tester", level: 2,
    relation: { value: 20, type: "neutral" }
  });
  engine.flush();
  assert.equal(started.socialLeft, 0, "deterministic dialogue sees the AI conversation's spending");
  dialogue.choose("leave");
  engine.flush();
}

for (const file of ["../dialogue/dialogue.js", "../dialogue/data.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("dialogue test passed");
