/* Tests for weighted behavioral archetypes and context-sensitive dialogue.
   Run: node test/personality-dialogue.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

const world = build({ seed: 201 });
const profile = (overrides = {}) => ({
  id: "npc_test", name: "Tester", title: "Guard", role: "Guard", level: 3,
  relation: { value: 20, type: "neutral" }, behaviorWeights: {}, factions: [],
  activity: { activity: "patrolling the streets", phase: "day", hour: 10 },
  ...overrides
});
const start = (npc) => {
  const view = world.dialogue.start(npc);
  world.engine.flush();
  return view;
};
const optionKeys = (view) => view.options.map((option) => option.key);

// 7. Different archetypes receive appropriate conversation options.
const aggressive = start(profile({
  id: "npc_aggressive", name: "Brann", title: "Bandit", role: "Bandit",
  behaviorWeights: { aggressive: 0.9, greedy: 0.7, cautious: 0.2, compassionate: 0.05 }
}));
assert.ok(optionKeys(aggressive).includes("topic:challenge"), "an aggressive NPC can be challenged");
assert.ok(optionKeys(aggressive).includes("topic:intimidate"));
assert.ok(optionKeys(aggressive).includes("topic:offer_money"), "greedy tendencies add money topics");
world.dialogue.end();
world.engine.flush();

const friendly = start(profile({
  id: "npc_friendly", name: "Mira", title: "Trader", role: "Trader",
  behaviorWeights: { friendly: 0.9, compassionate: 0.8, cautious: 0.3 }
}));
assert.ok(optionKeys(friendly).includes("topic:smalltalk"));
assert.ok(optionKeys(friendly).includes("topic:reassure"));
assert.ok(!optionKeys(friendly).includes("topic:provoke"), "friendly NPCs do not offer every hostile option");
world.dialogue.end();
world.engine.flush();

// 8. Weighted personality changes the same topic's relationship outcome.
const relationEvents = [];
world.engine.on("event:dialogue:relation", (event) => relationEvents.push(event.data));
world.dialogue.start(profile({
  id: "npc_friendly_2", name: "Mira", title: "Trader", role: "Trader",
  behaviorWeights: { friendly: 0.9, compassionate: 0.8 }
}));
world.dialogue.choose("topic:compliment");
world.engine.flush();
const friendlyDelta = relationEvents.at(-1).delta;
world.dialogue.end();
world.engine.flush();
world.dialogue.start(profile({
  id: "npc_aggressive_2", name: "Brann", title: "Bandit", role: "Bandit",
  behaviorWeights: { aggressive: 0.9, cautious: 0.1 }
}));
world.dialogue.choose("topic:compliment");
world.engine.flush();
const aggressiveDelta = relationEvents.at(-1).delta;
world.dialogue.end();
world.engine.flush();
assert.ok(friendlyDelta > aggressiveDelta, "the same compliment lands better with a friendly NPC");
assert.ok(aggressiveDelta > 0);

// 9. Two NPCs of the same class can behave differently.
const guardA = CharacterBehavior.weightsFor({
  role: "Guard", archetype: { key: "knight" },
  traits: ["Cruel", "Suspicious", "Proud"], behavior: { aggression: 85, generosity: 10, caution: 70 }
});
const guardB = CharacterBehavior.weightsFor({
  role: "Guard", archetype: { key: "knight" },
  traits: ["Kind", "Patient", "Loyal"], behavior: { aggression: 20, generosity: 85, caution: 50 }
});
assert.ok(guardA.aggressive > guardB.aggressive);
assert.ok(guardB.compassionate > guardA.compassionate);
assert.notEqual(CharacterBehavior.labelFor(guardA), CharacterBehavior.labelFor(guardB));
assert.equal(CharacterBehavior.archetypes.includes("manipulative"), true);

// 10. Personality combinations produce different reactions to the same threat.
const threatEvents = [];
world.engine.on("event:dialogue:relation", (event) => threatEvents.push(event.data));
world.dialogue.start(profile({
  id: "npc_threat_a", name: "Brann", role: "Bandit",
  behaviorWeights: { aggressive: 0.9, cautious: 0.1 }
}));
world.dialogue.choose("topic:threaten");
world.engine.flush();
const aggressiveThreat = threatEvents.at(-1).delta;
world.dialogue.end();
world.engine.flush();
world.dialogue.start(profile({
  id: "npc_threat_b", name: "Mira", role: "Trader",
  behaviorWeights: { friendly: 0.8, cautious: 0.6, aggressive: 0.05 }
}));
world.dialogue.choose("topic:threaten");
world.engine.flush();
const friendlyThreat = threatEvents.at(-1).delta;
world.dialogue.end();
world.engine.flush();
assert.ok(aggressiveThreat < friendlyThreat, "an aggressive NPC reacts more sharply to a threat");

// 11. Relationships and hostility change the available conversation.
const hostile = start(profile({
  id: "npc_hostile", name: "Brann", role: "Bandit",
  relation: { value: -70, type: "bandit" },
  behaviorWeights: { aggressive: 0.8, greedy: 0.7 }
}));
assert.ok(optionKeys(hostile).includes("topic:challenge"));
assert.ok(optionKeys(hostile).includes("attack"));
assert.equal(optionKeys(hostile).includes("trade"), false, "hostile NPCs do not trade");
assert.equal(optionKeys(hostile).includes("topic:smalltalk"), false, "hostile NPCs do not make small talk");
world.dialogue.end();
world.engine.flush();

// 12. Context and schedule activity change the options.
const busy = start(profile({
  id: "npc_busy", name: "Mira", role: "Trader",
  behaviorWeights: { greedy: 0.9, friendly: 0.8 },
  busy: true, activity: { activity: "closing the shop", phase: "evening", hour: 19 }
}));
assert.equal(optionKeys(busy).includes("topic:smalltalk"), false, "a busy NPC skips ordinary small talk");
assert.ok(optionKeys(busy).includes("topic:negotiate"), "a busy merchant can still negotiate");
const busyView = world.dialogue.current();
assert.equal(busyView.activity.activity, "closing the shop");
world.dialogue.end();
world.engine.flush();

// Factions are exposed publicly, but hidden memberships are not in the dialogue snapshot.
const view = start(profile({
  id: "npc_faction", name: "Watchman", role: "Guard",
  factions: [{ key: "town_guard", label: "Greywatch Watch", value: 10 }]
}));
assert.equal(view.factions.length, 1);
assert.equal(view.factions[0].label, "Greywatch Watch");
assert.equal(JSON.stringify(view).includes("assassins"), false, "hidden memberships are not exposed by dialogue");
world.dialogue.end();
world.engine.flush();

console.log("personality dialogue test passed");
