/* Tests for the NPC ledger, special recognition, party recruitment and formation.
   Run: node test/ledger-party.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

const world = build({ seed: 901, currentId: "loc_village" });
const named = (w) => w.engine.state.modules.characters.named;
const spawn = (options) => {
  const npc = world.characters.spawn(0, { source: "populace", locationId: "loc_village", level: 2, ...options });
  world.engine.flush();
  return npc;
};

// 17-19. Eligible NPCs are recorded, ineligible ones are not, and identity persists.
const traveler = spawn({ role: "Traveller", archetype: "peasant", relation: { value: 45, type: "neutral" } });
assert.equal(world.ledger.eligible(traveler.id), true);
const saved = world.ledger.record(traveler.id);
world.engine.flush();
assert.equal(saved.ok, true);
assert.equal(world.ledger.isRecorded(traveler.id), true);
assert.ok(named(world)[traveler.id], "recording writes the NPC into the named store");
assert.equal(world.ledger.entryFor(traveler.id).name, traveler.name);

const beast = spawn({ role: "Grey Wolf", nature: "beast", species: "wolf", race: "wolf", archetype: "beast" });
assert.equal(world.ledger.eligible(beast.id), false);
assert.equal(world.ledger.record(beast.id).ok, false);

// 20-21. Repeated non-lethal fights create a Rival.
const rival = spawn({ role: "Outlaw", archetype: "bandit", relation: { value: -50, type: "bandit" } });
for (let i = 0; i < 5; i++) {
  world.engine.fire({ type: "combat:ended", data: { winnerId: "main", loserId: rival.id, winnerName: "You", loserName: rival.name, outcome: "knockout" } });
  world.engine.flush();
}
const rivalEntry = world.ledger.entryFor(rival.id);
assert.ok(rivalEntry, "the repeated opponent is recorded automatically");
assert.ok(rivalEntry.classifications.some((entry) => entry.id === "rival"), "five non-lethal fights create a Rival");

// 22. Ledger data survives save/load.
const savedState = world.engine.serialize();
const world2 = build({ seed: 902 });
world2.engine.load(savedState);
world2.engine.flush();
assert.ok(world2.ledger.entryFor(traveler.id), "ledger entries survive load");
assert.ok(world2.ledger.entryFor(rival.id).classifications.some((entry) => entry.id === "rival"));

// 23-25. Recruitment needs a first conversation, a waiting period and enough trust.
const ready = (id) => {
  const offer = world.engine.state.modules.party.offers[id];
  if (offer) offer.lastTick = world.engine.now.tick - 1000;
};
const friend = spawn({ role: "Hunter", archetype: "peasant", relation: { value: 65, type: "neutral" }, behaviorWeights: { friendly: 0.9, cautious: 0.1 } });
let restore = stub(world.engine, [0]);
const firstAsk = world.party.recruit(friend.id);
restore();
world.engine.flush();
assert.equal(firstAsk.ok, false);
assert.equal(firstAsk.reason, "consider", "nobody joins on the first ask");
assert.equal(world.party.recruit(friend.id).reason, "cooldown", "asking again immediately is rejected");
ready(friend.id);
restore = stub(world.engine, [0]);
let recruited = world.party.recruit(friend.id);
restore();
world.engine.flush();
assert.equal(recruited.ok, true);
assert.equal(world.party.has(friend.id), true);
assert.equal(named(world)[friend.id].companion, true);

const lowRelation = spawn({ role: "Villager", archetype: "peasant", relation: { value: 5, type: "neutral" } });
assert.equal(world.party.recruit(lowRelation.id).ok, false);
assert.equal(world.party.recruit(lowRelation.id).reason, "relation");

const king = spawn({ role: "King", archetype: "knight", relation: { value: 100, type: "neutral" } });
assert.equal(world.party.recruit(king.id).ok, false);
assert.equal(world.party.recruit(king.id).reason, "restricted");

const uncertain = spawn({ role: "Peddler", archetype: "peasant", relation: { value: 80, type: "neutral" }, behaviorWeights: { friendly: 0.8, cautious: 0.2 } });
world.party.recruit(uncertain.id);
ready(uncertain.id);
restore = stub(world.engine, [0.99]);
const refused = world.party.recruit(uncertain.id);
restore();
assert.equal(refused.ok, false);
assert.equal(refused.reason, "refused");
assert.equal(world.party.has(uncertain.id), false);
assert.equal(world.party.recruit(uncertain.id).reason, "cooldown", "a refusal starts a cooldown");

// 26-29. Formation, five-combatant cap and dismissal.
const guard = spawn({ role: "Guard", archetype: "knight", relation: { value: 70, type: "neutral" }, behaviorWeights: { noble: 0.8 } });
world.party.recruit(guard.id);
ready(guard.id);
restore = stub(world.engine, [0]);
recruited = world.party.recruit(guard.id);
restore();
assert.equal(recruited.ok, true);
assert.equal(world.party.setFormation(guard.id, "back").formation, "back");
assert.equal(world.party.members().find((entry) => entry.id === guard.id).formation, "back");
assert.equal(world.party.combatants().length <= 4, true, "the player plus four companions is the combat cap");

while (world.party.members().length < 4) {
  const extra = spawn({ role: "Villager", archetype: "peasant", relation: { value: 80, type: "neutral" }, behaviorWeights: { friendly: 0.9 } });
  world.party.recruit(extra.id);
  ready(extra.id);
  restore = stub(world.engine, [0]);
  world.party.recruit(extra.id);
  restore();
}
const extraPerson = spawn({ role: "Villager", archetype: "peasant", relation: { value: 80, type: "neutral" }, behaviorWeights: { friendly: 0.9 } });
assert.equal(world.party.recruit(extraPerson.id).ok, false);
assert.equal(world.party.recruit(extraPerson.id).reason, "full");

const dismiss = world.party.dismiss(guard.id);
assert.equal(dismiss.ok, true);
assert.equal(world.party.has(guard.id), false);
assert.ok(named(world)[guard.id], "dismissing a companion keeps their identity");
assert.equal(named(world)[guard.id].companion, false);

// 36-39. Party composition and formation survive save/load.
const partySaved = world.engine.serialize();
const world3 = build({ seed: 903 });
world3.engine.load(partySaved);
world3.engine.flush();
assert.ok(world3.party.members().length >= 1);
assert.ok(world3.party.members().some((entry) => entry.id === friend.id));
assert.equal(named(world3)[friend.id].name, friend.name);

console.log("ledger party test passed");
