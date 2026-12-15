/* Tests for persistent named NPCs: classification, journal exclusion, recruitment gates,
   consequences, contextual quests, schedules, off-screen simulation and knowledge.
   Run: node test/named-npc.test.cjs */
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
  loc_market: { key: "greywatch_market", name: "Greywatch Market" },
  loc_backstreets: { key: "greywatch_backstreets", name: "Greywatch Backstreets" },
  loc_wood: { key: "whispering_wood", name: "Whispering Wood" }
};

function createWorld(options = {}) {
  const world = build({
    seed: options.seed || 4401,
    currentId: options.currentId || "loc_village",
    town: true,
    sites: SITES
  });
  world.engine.register(createNpcModule());
  world.engine.register(createResidenceModule());
  world.engine.register(createCrimeModule());
  world.engine.register(createNamedModule());
  world.engine.flush();
  world.named = world.engine.modules.get("named");
  world.npc = world.engine.modules.get("npc");
  world.residence = world.engine.modules.get("residence");
  return world;
}

function go(world, id) {
  world.engine.state.modules.locations.currentId = id;
  world.engine.flush();
}

function rng(world, value) {
  const original = world.engine.rng.next;
  world.engine.rng.next = () => value;
  return () => { world.engine.rng.next = original; };
}

function spawnKill(world, id, source = "mob", site = "whispering_wood", race = "wolf") {
  world.engine.fire({
    type: "character:spawned",
    data: { id, name: "Test Enemy", source, site, race, locationId: `loc_${site === "whispering_wood" ? "wood" : "village"}`, level: 1 }
  });
  world.engine.flush();
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", winnerName: "Named Tester", loserId: id, loserName: "Test Enemy", outcome: "kill", rounds: 1 }
  });
  world.engine.flush();
}

// ---------------------------------------------------------------------------
// 1. Classification and journal exclusion

{
  const world = createWorld();
  assert.equal(world.named.list().length, TownData.npcs.length, "every authored resident has a named record");
  assert.equal(world.named.isNamed("edric"), true);
  assert.equal(world.named.isNamed("mara"), true);
  assert.equal(world.named.isNamed("npc_0001"), false);

  const edric = world.named.record("edric");
  assert.equal(edric.tier, "major");
  assert.ok(edric.importance >= 80);
  assert.ok(edric.authority >= 80);
  assert.ok(edric.goals.length > 0);
  assert.ok(edric.obligations.length > 0);
  assert.equal(edric.recruitable, false);
  assert.match(edric.recruitmentReason, /village depends/i);

  const live = world.engine.state.modules.characters.named.edric;
  assert.ok(live, "the named world record has a live character instance");
  assert.equal(live.journalExempt, true);
  assert.equal(live.namedOrigin, "world");
  assert.equal(live.source, "named");
  assert.equal(world.npc.count(), 0, "no named record creates a journal card");
  assert.equal(world.residence.count(), 0, "no named record creates a residence");
  assert.equal(world.ledger.view().length, 0, "no named record is written to the ledger");
  assert.equal(world.npc.canSave("edric").reason, "named");
  assert.equal(world.npc.registerSavedNpc(live, {}, 0).ok, false, "named residents cannot be force-saved");
  assert.equal(world.town.keepNpc("edric").reason, "named", "the old Keep path is closed for named residents");
  assert.equal(world.npc.count(), 0);

  // Ordinary saved NPCs still use the 20-slot journal and residences.
  for (let i = 1; i <= 20; i++) {
    const c = world.characters.spawn(0, {
      source: "populace", name: `Ordinary ${i}`, role: "Guard", occupation: "Guard", locationId: "loc_village"
    });
    world.engine.flush();
    world.characters.save(c.id);
    world.engine.flush();
  }
  assert.equal(world.npc.count(), 20, "the ordinary journal still holds twenty entries");
  assert.equal(world.residence.count(), 20, "ordinary saved NPCs still receive houses");
  assert.equal(world.named.list().length, TownData.npcs.length, "named records remain outside the journal cap");
  const extra = world.characters.spawn(0, { source: "populace", name: "Twenty First", role: "Guard", locationId: "loc_village" });
  world.engine.flush();
  assert.equal(world.npc.canSave(extra.id).reason, "full", "the twenty-first ordinary save is still rejected");
}

// ---------------------------------------------------------------------------
// 2. Individual recruitment gates

{
  const world = createWorld({ seed: 4402 });
  const mayor = world.named.requestJoin("edric");
  assert.equal(mayor.ok, false);
  assert.equal(mayor.reason, "obligation");
  assert.match(mayor.message, /village depends/i);

  const early = world.named.requestJoin("sera");
  assert.equal(early.ok, false);
  assert.equal(early.reason, "named_requirements");
  assert.ok(early.unmet.some((entry) => entry.type === "relation"));
  assert.equal(world.party.has("sera"), false, "failed requirements do not start recruitment");

  world.town.adjustNpcRelation("sera", 100, "test");
  world.factions.adjust("chapel", 50, "test");
  world.named.recordFavor("sera", "Player brought the chapel medicine.");
  world.engine.flush();
  const ready = world.named.recruitmentStatus("sera");
  assert.equal(ready.ok, true, "individual conditions can make recruitment possible");
  assert.equal(ready.unmet.length, 0);

  const first = world.named.requestJoin("sera");
  assert.equal(first.ok, false);
  assert.equal(first.reason, "consider", "named recruitment still uses the existing consideration stage");
  world.engine.step(145);
  world.engine.flush();
  const restore = rng(world, 0);
  const second = world.named.requestJoin("sera");
  restore();
  world.engine.flush();
  assert.equal(second.ok, true, "the named resident can join after considering");
  assert.equal(world.party.has("sera"), true);
  assert.equal(world.npc.count(), 0, "recruitment does not create a journal entry");
  assert.equal(world.ledger.view().length, 0, "recruitment does not create a ledger entry");
  assert.ok(world.named.record("sera").recruitment.joined);
  assert.ok(world.named.record("sera").favors.some((entry) => /recruited/i.test(entry.summary)));
}

// ---------------------------------------------------------------------------
// 3. Threat and violence consequences

{
  const world = createWorld({ seed: 4403, currentId: "loc_village" });
  const calm = world.named.threatResponse("tansy", { outcome: "backs_down" }, { witnesses: 2 });
  assert.equal(calm.hostile, false, "a low-authority resident may back down without becoming hostile");
  assert.equal(calm.reported, false);

  const threat = world.named.threatResponse("edric", { outcome: "backs_down" }, { witnesses: 2 });
  assert.equal(threat.hostile, true, "the mayor treats a credible threat as a serious matter");
  assert.equal(threat.reported, true);
  assert.ok(world.factions.value("town_guard") < 0, "the authority faction reacts to the report");
  assert.ok(world.named.record("edric").suspicion > 0);
  assert.ok(world.named.scheduleOverride("edric"), "a significant threat changes the mayor's routine");
  assert.match(world.town.npcActivity("edric").activity, /watch/i);
  world.engine.step(25);
  world.engine.flush();
  assert.equal(world.named.scheduleOverride("edric"), null, "the disruption expires");
  assert.match(world.town.npcActivity("edric").activity, /holding court/i);
  go(world, "loc_village");

  const victim = world.named.ensureLive("edric");
  assert.ok(victim);
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", winnerName: "Named Tester", loserId: "edric", loserName: "Edric Vane", outcome: "kill", rounds: 4 }
  });
  world.engine.flush();
  const record = world.named.record("edric");
  assert.equal(record.alive, false);
  assert.equal(record.state, "dead");
  assert.equal(record.hostile, true);
  assert.equal(record.death.vacancy, "Mayor of Greywatch");
  assert.ok(world.named.playerBounty(), "harming a named resident posts a player bounty");
  assert.equal(world.named.playerBounty().source, "Edric Vane");
  assert.ok(world.factions.value("town_guard") <= -80, "the watch is hostile");
  assert.ok(world.factions.value("town") <= -80, "the town authority is hostile");
  assert.ok(world.factions.locationValue("greywatch_village") <= -80);
  assert.equal(world.factions.hostileAt("greywatch_village").hostile, true);
  const enforcers = Object.values(world.engine.state.modules.characters.temp).filter((c) => c.source === "faction_hostile");
  assert.ok(enforcers.length >= 1, "guards or faction enforcers respond at the scene");
  const crime = world.engine.state.modules.crime.record.find((entry) => entry.victimId === "edric" && entry.known);
  assert.ok(crime, "the killing is a known crime");
  assert.equal(crime.action, "murder");
  assert.ok(world.named.memoriesFor("edric").some((entry) => entry.type === "violence"));
  assert.ok(world.named.knowledgeFor("edric").some((entry) => /attacked/i.test(entry.summary)));

  const saved = world.engine.serialize();
  const loaded = createWorld({ seed: 4404, currentId: "loc_village" });
  loaded.engine.load(saved);
  loaded.engine.flush();
  const loadedRecord = loaded.named.record("edric");
  assert.equal(loadedRecord.alive, false, "named death persists across save/load");
  assert.equal(loadedRecord.state, "dead");
  assert.ok(loaded.named.playerBounty(), "the player bounty persists across save/load");
  assert.ok(loaded.factions.value("town_guard") <= -80, "hostile standing persists");
  assert.ok(loaded.engine.state.modules.crime.record.some((entry) => entry.victimId === "edric"));
}

// ---------------------------------------------------------------------------
// 4. Contextual quest generation, completion, favors and failure

{
  const world = createWorld({ seed: 4405, currentId: "loc_village" });
  const offer = world.named.offerQuest("edric", { templateId: "mayor_bandit_patrol", force: true });
  assert.ok(offer && offer.ok);
  assert.equal(world.town.questView(offer.questId).status, "available");
  assert.ok(world.town.questsFor("greywatch_village").some((quest) => quest.id === offer.questId));
  assert.equal(world.named.offerQuest("edric", { templateId: "mayor_bandit_patrol", force: true }), null, "duplicate offers are prevented");

  world.town.acceptQuest(offer.questId);
  world.engine.flush();
  spawnKill(world, "bandit_named_1", "backstreets", "greywatch_backstreets", "");
  spawnKill(world, "bandit_named_2", "backstreets", "greywatch_backstreets", "");
  assert.equal(world.town.questView(offer.questId).status, "ready");
  const gold = world.player.gold;
  const relation = world.named.record("edric").relation;
  world.town.turnInQuest(offer.questId);
  world.engine.flush();
  assert.equal(world.town.questView(offer.questId).status, "done");
  assert.ok(world.player.gold > gold);
  assert.ok(world.named.record("edric").relation > relation);
  assert.ok(world.named.record("edric").favors.length >= 1, "a completed quest is remembered as a favor");
  assert.ok(world.named.record("edric").quests.completed.includes(offer.questId));
  assert.ok(world.named.memoriesFor("edric").some((entry) => entry.type === "favor"));

  const second = world.named.offerQuest("edric", { templateId: "mayor_missing_supplies", force: true });
  assert.ok(second && second.ok);
  world.town.acceptQuest(second.questId);
  world.engine.flush();
  const beforeFail = world.named.record("edric").relation;
  world.engine.state.modules.town.quests[second.questId].expiresAtTick = 0;
  assert.equal(world.town.checkExpiredQuests(), 1);
  world.engine.flush();
  assert.equal(world.town.questView(second.questId).status, "failed");
  assert.equal(world.named.record("edric").promisesBroken, 1);
  assert.ok(world.named.record("edric").relation < beforeFail, "a failed promise damages trust");
  assert.ok(world.named.record("edric").quests.failed.includes(second.questId));
  assert.ok(world.named.memoriesFor("edric").some((entry) => entry.type === "broken_promise"));

  // Talking to a resident can offer a contextual quest without a scripted encounter.
  const restoreTalkRng = rng(world, 0);
  world.engine.fire({ type: "dialogue:talked", data: { npcId: "mira", townId: "mira", name: "Mira Vale" } });
  world.engine.flush();
  restoreTalkRng();
  const miraOffers = world.named.record("mira").quests.offered;
  assert.ok(miraOffers.length >= 1, "greeting a named resident can surface a personal quest");
}

// A relevant world incident can also surface a resident's personal quest.
{
  const incidentWorld = createWorld({ seed: 4410, currentId: "loc_market" });
  const restoreIncidentRng = rng(incidentWorld, 0);
  incidentWorld.engine.fire({
    type: "world:incident",
    data: { title: "Bandits on the road", siteKey: "greywatch_village", templateId: "test_incident", participants: [] }
  });
  incidentWorld.engine.flush();
  restoreIncidentRng();
  assert.ok(incidentWorld.named.record("edric").quests.offered.length >= 1, "a relevant incident can trigger a contextual quest");
  assert.ok(incidentWorld.named.knowledgeFor("edric").some((entry) => /Bandits on the road/.test(entry.summary)));
}

// ---------------------------------------------------------------------------
// 5. Schedules, presence and off-screen simulation

{
  const world = createWorld({ seed: 4406, currentId: "loc_market" });
  assert.equal(world.named.record("edric").siteKey, "greywatch_village");
  assert.equal(world.engine.state.modules.characters.named.edric.locationId, "loc_village");

  world.engine.step(37);
  world.engine.flush();
  assert.equal(world.engine.now.hour, 12);
  assert.equal(world.named.record("edric").siteKey, "broken_wheel", "the mayor moves to lunch");
  assert.equal(world.engine.state.modules.characters.named.edric.locationId, "loc_tavern");
  assert.ok(world.town.venueView("broken_wheel").npcs.some((npc) => npc.id === "edric"), "the mayor appears where his schedule places him");
  assert.equal(world.town.venueView("greywatch_village").npcs.some((npc) => npc.id === "edric"), false, "he is not in two places at once");
  assert.ok(world.named.worldEvents().length, "off-screen world activity occurs while the player is elsewhere");
  const event = world.named.worldEvents()[0];
  assert.ok(event.text.includes("Edric") || event.npcId, "world events identify the participating named NPC");

  const saved = world.engine.serialize();
  const loaded = createWorld({ seed: 4407, currentId: "loc_market" });
  loaded.engine.load(saved);
  loaded.engine.flush();
  assert.equal(loaded.engine.now.hour, 12);
  assert.equal(loaded.named.record("edric").siteKey, "broken_wheel");
  assert.equal(loaded.engine.state.modules.characters.named.edric.locationId, "loc_tavern");
  assert.ok(loaded.named.worldEvents().length > 0, "world events persist");
}

// ---------------------------------------------------------------------------
// 6. Knowledge boundaries and persistence

{
  const world = createWorld({ seed: 4408, currentId: "loc_market" });
  assert.equal(world.named.knowledgeFor("edric").length, 0);
  assert.equal(world.named.knowledgeFor("mira").length, 0);
  world.engine.fire({
    type: "crime:witnessed",
    data: { id: "crime_named_1", siteKey: "greywatch_market", label: "Theft", witnesses: [{ id: "mira", name: "Mira Vale" }] }
  });
  world.engine.flush();
  assert.equal(world.named.knowledgeFor("mira").length, 1, "a witness learns the event");
  assert.equal(world.named.knowledgeFor("edric").length, 0, "an unrelated distant resident does not become omniscient");

  world.engine.fire({
    type: "crime:known",
    data: { id: "crime_named_1", siteKey: "greywatch_market", label: "Theft", action: "theft", jurisdiction: "town", severity: 1 }
  });
  world.engine.flush();
  assert.ok(world.named.knowledgeFor("edric").length >= 1, "an official report reaches the authority");
  assert.equal(world.named.knowledgeFor("tansy").length, 0, "a low-authority resident does not receive every official report");

  const before = world.named.knowledgeFor("edric").length;
  world.named.shareKnowledge("mira", "edric", { summary: "Mira described the stolen goods." });
  assert.ok(world.named.knowledgeFor("edric").length > before, "a legitimate information channel can share knowledge");
  world.named.recordFavor("mira", "Player recovered the stolen goods.");
  assert.ok(world.named.favorsFor("mira").some((entry) => /stolen goods/i.test(entry.summary)));

  const saved = world.engine.serialize();
  const loaded = createWorld({ seed: 4409, currentId: "loc_market" });
  loaded.engine.load(saved);
  loaded.engine.flush();
  assert.ok(loaded.named.knowledgeFor("edric").some((entry) => /stolen goods|Theft/i.test(entry.summary)));
  assert.ok(loaded.named.favorsFor("mira").some((entry) => /stolen goods/i.test(entry.summary)));
}

// ---------------------------------------------------------------------------
// 7. Rumour propagation, priorities and the bounded AI-proposal bridge

{
  const world = createWorld({ seed: 4411, currentId: "loc_tavern" });
  const restore = rng(world, 0);
  const rumour = world.named.propagateRumour("mara", {
    summary: "A caravan was robbed on the Old Stone Road.",
    eventId: "rumour_caravan_1"
  });
  restore();
  world.engine.flush();
  assert.ok(rumour, "a resident can pass a rumour to another resident at the same site");
  assert.ok(world.named.knowledgeFor("tansy").some((entry) => /caravan was robbed/i.test(entry.summary)));
  assert.equal(world.named.knowledgeFor("edric").length, 0, "the rumour does not teleport across the map");

  const priorities = world.named.simulationPriorities();
  assert.ok(priorities.length >= 2);
  assert.equal(priorities[0].id, "mara", "the named NPC at the player's site has the highest simulation priority");
  assert.ok(priorities[0].priority > priorities[priorities.length - 1].priority);

  assert.equal(world.named.propose("mara", { kind: "unknown", summary: "x" }).reason, "kind");
  assert.equal(world.named.propose("mara", { kind: "knowledge", summary: "A lie", eventId: "fake_1" }).reason, "unverified");
  assert.equal(world.named.propose("mara", {
    kind: "knowledge", summary: "The watch found a stolen cart.", eventId: "verified_1", verified: true
  }).ok, true);
  assert.equal(world.named.propose("mara", { kind: "intention", summary: "Ask the player to check the cellar." }).ok, true);
  assert.ok(world.named.record("mara").aiIntentions.some((entry) => /cellar/i.test(entry.text)));
  assert.ok(world.named.knowledgeFor("mara").some((entry) => entry.eventId === "verified_1"));
  assert.equal(world.npc.count(), 0, "AI proposals do not create journal entries");
}

{
  const world = createWorld({ seed: 4412, currentId: "loc_market" });
  world.engine.step(220);
  world.engine.flush();
  assert.ok(world.named.worldEvents().length <= NamedData.settings.maxWorldEvents, "world-event history stays capped");
  for (const rec of world.named.list()) {
    assert.ok(rec.memories.length <= NamedData.settings.maxMemories, `${rec.id} memories stay capped`);
    assert.ok(rec.knowledge.length <= NamedData.settings.maxKnowledge, `${rec.id} knowledge stays capped`);
    assert.ok(rec.worldLog.length <= 24, `${rec.id} world log stays capped`);
  }
  assert.equal(world.npc.count(), 0, "long simulation does not leak named residents into the journal");
  assert.equal(world.ledger.view().length, 0, "long simulation does not leak named residents into the ledger");
}

console.log("named npc test passed");
