/* Tests for dialogue formatting, interaction limits, intimidation and provocation.
   Run: node test/interaction.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

const world = build({ seed: 801 });
const profile = (overrides = {}) => ({
  id: "npc_interact", name: "Tester", title: "Guard", role: "Guard", level: 3,
  relation: { value: 30, type: "neutral" }, behaviorWeights: { aggressive: 0.8, cautious: 0.4, noble: 0.5 },
  activity: { activity: "patrolling the streets", phase: "day", hour: 10 }, factions: [],
  ...overrides
});

const start = (npc = profile()) => {
  const view = world.dialogue.start(npc);
  world.engine.flush();
  return view;
};
const options = (view) => view.options.map((option) => option.key);

// 1. Spoken dialogue is quoted, descriptions are not.
const first = start();
assert.ok(first.line.startsWith('"') && first.line.endsWith('"'), "the NPC's greeting is quoted");
assert.equal(first.line.split('"').length >= 3, true);
assert.ok(first.options.every((option) => !option.label.startsWith('"')), "action labels are not dialogue");
world.dialogue.end();
world.engine.flush();

// 2-3. Repeated topics diminish and are eventually withdrawn.
const relationEvents = [];
world.engine.on("event:dialogue:relation", (event) => relationEvents.push(event.data));
world.dialogue.start(profile({ id: "npc_diminish", behaviorWeights: { friendly: 0.9, aggressive: 0.1 } }));
world.dialogue.choose("topic:compliment");
world.engine.flush();
const firstDelta = relationEvents.at(-1).delta;
world.dialogue.choose("topic:compliment");
world.engine.flush();
const secondDelta = relationEvents.at(-1).delta;
assert.ok(firstDelta > 0);
assert.ok(secondDelta <= firstDelta / 2, "repeating the same meaningful topic gives diminishing returns");
assert.equal(world.dialogue.current().options.some((option) => option.key === "topic:compliment"), false,
  "the same topic is withdrawn after the configured repeats");
assert.equal(world.dialogue.current().socialLeft < 5, true, "meaningful actions consume social patience");
world.dialogue.end();
world.engine.flush();

// 4. Intimidation depends on personality and does not always succeed.
const intimidateA = build({ seed: 802 });
intimidateA.dialogue.start(profile({ id: "npc_int_a", behaviorWeights: { aggressive: 0.05, cowardly: 0.85, noble: 0.05 } }));
let restore = stub(intimidateA.engine, [0, 0]);
const backsDown = intimidateA.dialogue.choose("topic:intimidate");
intimidateA.engine.flush();
restore();
assert.ok(backsDown);
assert.ok(backsDown.view || backsDown.action === "attack");
assert.ok(["backs_down", "intimidated", "fearful", "resists", "hostile"].includes(backsDown.outcome.outcome));

const intimidateB = build({ seed: 803 });
intimidateB.dialogue.start(profile({ id: "npc_int_b", behaviorWeights: { aggressive: 0.95, cowardly: 0.05, noble: 0.8 } }));
restore = stub(intimidateB.engine, [0.99, 0.99]);
const resisted = intimidateB.dialogue.choose("topic:intimidate");
intimidateB.engine.flush();
restore();
assert.ok(resisted);
assert.notEqual(resisted.outcome.outcome, backsDown.outcome.outcome, "different personalities produce different intimidation outcomes");

// 5-7. Provocation can start a fight and always damages reputation/factions.
const provoke = build({ seed: 804, currentId: "loc_village" });
const reputationBefore = provoke.player.hiddenStats.reputation;
provoke.dialogue.start(profile({ id: "npc_prov", role: "Bandit", behaviorWeights: { aggressive: 0.95, cautious: 0.05 }, siteKey: "greywatch_village" }));
restore = stub(provoke.engine, [0, 0]);
const angry = provoke.dialogue.choose("topic:provoke");
provoke.engine.flush();
restore();
assert.equal(angry.action, "attack", "an aggressive NPC can attack immediately");
assert.ok(provoke.player.hiddenStats.reputation < reputationBefore, "provocation damages reputation");
assert.ok(provoke.factions.value("town") <= 0);

const calm = build({ seed: 805, currentId: "loc_village" });
calm.dialogue.start(profile({ id: "npc_calm", role: "Merchant", behaviorWeights: { aggressive: 0.5, cowardly: 0.8, cautious: 0.8 }, siteKey: "greywatch_village" }));
restore = stub(calm.engine, [0.99, 0]);
const offended = calm.dialogue.choose("topic:provoke");
calm.engine.flush();
restore();
assert.equal(offended.action, null, "a cautious merchant does not necessarily attack");
assert.ok(calm.player.hiddenStats.reputation < 0);

// 8-9. The dialogue view refreshes immediately after a meaningful action.
const refreshed = calm.dialogue.current();
assert.ok(refreshed);
assert.ok(refreshed.relation.value < 30, "the refreshed screen shows the new relation");
assert.ok(refreshed.socialLeft < 5);
assert.ok(Array.isArray(refreshed.options));

// Hostile NPCs offer urgent actions instead of ordinary small talk.
calm.dialogue.end();
calm.engine.flush();
const hostile = calm.dialogue.start(profile({ id: "npc_hostile", relation: { value: -70, type: "bandit" }, behaviorWeights: { aggressive: 0.9 } }));
assert.equal(hostile.options.some((option) => option.key === "topic:smalltalk"), false);
assert.equal(hostile.options.some((option) => option.kind === "attack"), true);
assert.equal(hostile.options.some((option) => option.kind === "trade"), false);

// Budget and unavailable-option reasons are visible in the dialogue view.
const budgetWorld = build({ seed: 806 });
budgetWorld.dialogue.start(profile({ id: "npc_budget", behaviorWeights: { friendly: 0.9, charismatic: 0.8 } }));
const budgetView = budgetWorld.dialogue.current();
assert.equal(budgetView.socialMax, 5);
assert.equal(budgetView.socialLeft, 5);
assert.ok(budgetView.options.some((option) => option.socialCost > 0), "meaningful options advertise a patience cost");
budgetWorld.engine.state.modules.dialogue.socialLeft = 0;
const blockedView = budgetWorld.dialogue.current();
assert.equal(blockedView.socialLeft, 0);
assert.ok(blockedView.blocked.length > 0, "the view explains unavailable options");
assert.ok(blockedView.blocked.some((entry) => /patience/i.test(entry.reason)));
assert.ok(blockedView.resetNote.length > 0);

console.log("interaction test passed");
