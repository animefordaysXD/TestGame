/* Tests for the authored named town NPCs and their living-world integration.
   Run: node test/town-named.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

require("../npc/intelligence/character_card_manager.js");
require("../npc/intelligence/memory_manager.js");
const { createNpcModule } = require("../npc/npc.js");
require("../residence/data.js");
require("../residence/residence.js");
require("../crime/data.js");
require("../crime/crime.js");
require("../named/data.js");
require("../named/named.js");

const SITES = {
  loc_tavern: { key: "broken_wheel", name: "The Broken Wheel" },
  loc_temple: { key: "greywatch_temple", name: "The Quiet Chapel" },
  loc_guild: { key: "hunters_guild", name: "The Hunter's Guild" }
};

function world(seed = 8101, currentId = "loc_tavern") {
  const built = build({ seed, currentId, town: true, sites: SITES });
  const npc = createNpcModule();
  const residence = createResidenceModule();
  built.engine.register(npc);
  built.engine.register(residence);
  built.engine.register(createCrimeModule());
  built.engine.register(createNamedModule());
  built.engine.flush();
  return { ...built, npc, residence, named: built.engine.modules.get("named") };
}

function go(w, id) {
  w.engine.state.modules.locations.currentId = id;
  w.engine.flush();
}

// ---------------------------------------------------------------------------
// 1. The four authored roles are present, named and visible in their venues.

const w = world();
const expected = [
  ["mara", "Mara Vell", "Tavern Owner", "broken_wheel"],
  ["tansy", "Tansy Reed", "Tavern Maid", "broken_wheel"],
  ["sera", "Sera Holt", "Healer", "greywatch_temple"],
  ["edric", "Edric Vane", "Mayor of Greywatch", "greywatch_village"]
];
for (const [id, name, title, site] of expected) {
  const profile = w.town.npcProfile(id);
  assert.ok(profile, `${id} is an authored town NPC`);
  assert.equal(profile.name, name);
  assert.equal(profile.title, title);
  assert.equal(profile.siteKey, site);
  assert.ok(profile.background.length > 80, `${id} has an authored background`);
  assert.ok(profile.greeting.length > 20, `${id} has a greeting`);
  assert.ok(profile.traits.length >= 3, `${id} has personality traits`);
  assert.ok(profile.activity && profile.activity.activity, `${id} has a visible activity`);
}

const tavern = w.town.venueView("broken_wheel");
assert.deepEqual(tavern.npcs.map((npc) => npc.id), ["mara", "tansy", "pip"]);
assert.equal(tavern.npcs.find((npc) => npc.id === "mara").title, "Tavern Owner");
assert.equal(tavern.npcs.find((npc) => npc.id === "tansy").title, "Tavern Maid");
const square = w.town.venueView("greywatch_village");
assert.ok(square, "the village square is a venue");
assert.ok(square.npcs.some((npc) => npc.id === "edric"), "the mayor stands in the square");

// Faction membership is authored once and read by the living-world factions module.
assert.deepEqual(w.factions.membershipFor("mara").public, ["town"]);
assert.deepEqual(w.factions.membershipFor("tansy").public, ["town"]);
assert.deepEqual(w.factions.membershipFor("sera").public, ["chapel"]);
assert.deepEqual(w.factions.membershipFor("edric").public, ["town"]);
assert.deepEqual(w.town.npcProfile("mara").factions.map((faction) => faction.key), ["town"]);
assert.deepEqual(w.town.npcProfile("sera").factions.map((faction) => faction.key), ["chapel"]);

// ---------------------------------------------------------------------------
// 2. Named residents use their own world record, not the journal/card pipeline.

const kept = w.town.keepNpc("mara");
w.engine.flush();
assert.equal(kept.ok, false);
assert.equal(kept.reason, "named");
assert.match(kept.message, /world record, not your journal/i);
assert.equal(w.npc.count(), 0, "named residents never create a journal card");
assert.equal(w.residence.count(), 0, "named residents never receive a journal residence");
assert.equal(w.ledger.view().length, 0, "named residents never create a ledger entry");
assert.equal(w.named.record("mara").tier, "notable");
assert.equal(w.named.isNamed("mara"), true);

const mara = w.engine.state.modules.characters.named.mara;
assert.ok(mara, "the authored id has a persistent live named instance");
assert.equal(mara.name, "Mara Vell");
assert.equal(mara.saved, true);
assert.equal(mara.source, "named");
assert.equal(mara.journalExempt, true);
assert.equal(mara.role, "Tavern Owner");
assert.equal(mara.occupation, "Innkeeper");
assert.equal(mara.relation.value, w.town.npcRelation("mara"));
assert.deepEqual(mara.factions.public, ["town"]);
assert.ok(mara.schedule.length >= 3, "the authored schedule travels with the character");
assert.ok(mara.background.includes("Broken Wheel"));

// ---------------------------------------------------------------------------
// 3. Authored schedules and relations stay authoritative.

const schedule = w.world.updateSchedule(mara, 10, "1000-01-02");
assert.equal(schedule.scheduleKey, "authored", "the authored schedule wins over the occupation default");
assert.equal(schedule.activity, "behind the bar");

w.town.adjustNpcRelation("mara", 20, "test");
w.engine.flush();
assert.equal(w.town.npcRelation("mara"), 30);
assert.equal(mara.relation.value, 30, "the live named character follows the town relation");
assert.equal(w.named.record("mara").relation, 30);

// ---------------------------------------------------------------------------
// 4. Named town residents drive the cross-venue quest chain.

go(w, "loc_tavern");
assert.equal(w.town.acceptQuest("maid_tonic").status, "active");
w.engine.fire({
  type: "dialogue:topic",
  data: { npc: { id: "sera", townId: "sera" }, topic: "custom:wounds", line: "Sera checks the tonic." }
});
w.engine.flush();
assert.equal(w.town.questView("maid_tonic").status, "ready", "a custom dialogue topic advances the errand");
const goldBefore = w.player.gold;
w.town.turnInQuest("maid_tonic");
w.engine.flush();
assert.equal(w.town.questView("maid_tonic").status, "done");
assert.equal(w.player.gold, goldBefore + 8, "the maid's errand pays its gold");

go(w, "loc_village");
assert.equal(w.town.acceptQuest("mayor_levy").status, "active");
w.engine.fire({
  type: "dialogue:topic",
  data: { npc: { id: "mira", townId: "mira" }, topic: "custom:market", line: "Mira reads the levy." }
});
w.engine.flush();
assert.equal(w.town.questView("mayor_levy").status, "ready");
const townBefore = w.factions.value("town");
w.town.turnInQuest("mayor_levy");
w.engine.flush();
assert.equal(w.town.questView("mayor_levy").status, "done");
assert.equal(w.factions.value("town"), townBefore + 1, "the mayor's errand raises town standing");

// ---------------------------------------------------------------------------
// 5. The named world record, relation and quests survive save/load.

const saved = w.engine.serialize();
const loaded = world(8102, "loc_tavern");
loaded.engine.load(saved);
loaded.engine.flush();
const loadedMara = loaded.engine.state.modules.characters.named.mara;
assert.ok(loadedMara, "the named town NPC survives save/load");
assert.equal(loadedMara.relation.value, 30);
assert.equal(loadedMara.journalExempt, true);
assert.equal(loaded.named.record("mara").relation, 30);
assert.equal(loaded.npc.count(), 0, "no journal card appears after load");
assert.equal(loaded.residence.count(), 0, "no residence appears after load");
assert.equal(loaded.ledger.view().length, 0, "no ledger entry appears after load");
assert.equal(loaded.town.questView("maid_tonic").status, "done");
assert.equal(loaded.town.questView("mayor_levy").status, "done");

// ---------------------------------------------------------------------------
// 6. Even the mayor's identity is a world record, not a journal entry.

const mayor = loaded.town.keepNpc("edric");
loaded.engine.flush();
assert.equal(mayor.ok, false);
assert.equal(mayor.reason, "named");
assert.equal(loaded.engine.state.modules.characters.named.edric.role, "Mayor of Greywatch");
assert.equal(loaded.named.record("edric").tier, "major");
assert.equal(loaded.npc.get("edric"), null);
assert.equal(loaded.residence.houseFor("edric"), null);

console.log("town named test passed");
