/* Tests for factions, memberships, hidden affiliations and location standing.
   Run: node test/factions.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

function spawn(world, options) {
  const npc = world.characters.spawn(0, { source: "populace", locationId: "loc_village", level: 2, ...options });
  world.engine.flush();
  return npc;
}

// 26. Factions exist, have values and can be assigned members.
{
  const world = build({ seed: 501, town: true });
  const view = world.factions.view();
  assert.ok(view.length >= 7);
  assert.ok(view.some((faction) => faction.key === "town_guard"));
  assert.ok(view.some((faction) => faction.key === "guild"));
  const guard = spawn(world, { role: "Guard", archetype: "knight" });
  assert.equal(world.factions.membershipFor(guard.id).public.includes("town_guard"), true);
  assert.equal(world.factions.value("town_guard"), 0);
  world.factions.adjust("town_guard", 15, "test");
  assert.equal(world.factions.value("town_guard"), 15);
}

// 27-28. Multiple and hidden memberships.
{
  const world = build({ seed: 502 });
  const guard = spawn(world, {
    role: "Guard", archetype: "knight",
    factions: { public: ["town_guard", "mercenaries"], hidden: ["assassins"] }
  });
  const membership = world.factions.membershipFor(guard.id);
  assert.deepEqual(membership.public.sort(), ["mercenaries", "town_guard"]);
  assert.deepEqual(membership.hidden, ["assassins"]);
  const publicView = world.factions.publicView(guard.id);
  assert.equal(publicView.some((entry) => entry.key === "assassins"), false, "hidden membership is not public");
  assert.equal(JSON.stringify(publicView).includes("assassins"), false);
  assert.equal(world.factions.reveal(guard.id, "assassins").public.includes("assassins"), true);
  assert.equal(world.factions.membershipFor(guard.id).hidden.includes("assassins"), false);
}

// 29-30. Helping and attacking factions move their relationships.
{
  const world = build({ seed: 503 });
  const guard = spawn(world, { role: "Watchman", archetype: "knight" });
  world.factions.adjust("town_guard", 12, "helped the watch");
  assert.equal(world.factions.value("town_guard"), 12);

  const beforeFaction = world.factions.value("town_guard");
  const beforeLocation = world.factions.locationValue("greywatch_village");
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", loserId: guard.id, outcome: "kill", initiative: "player" }
  });
  world.engine.flush();
  assert.ok(world.factions.value("town_guard") < beforeFaction, "killing a member lowers faction standing");
  assert.equal(world.factions.locationValue("greywatch_village"), beforeLocation, "combat alone does not lower local standing");
  world.engine.fire({
    type: "crime:known",
    data: { siteKey: "greywatch_village", action: "murder", severity: 3, label: "Murder" }
  });
  world.engine.flush();
  assert.ok(world.factions.locationValue("greywatch_village") < beforeLocation, "a known murder lowers location standing");
}

// 30b. Beasts have no standing; intelligent races still do.
{
  const world = build({ seed: 505 });
  const beast = spawn(world, { name: "Wild Boar", role: "Wild Boar", race: "boar", species: "boar", nature: "beast" });
  const beastFaction = world.factions.value("town_guard");
  const beastLocation = world.factions.locationValue("greywatch_village");
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", loserId: beast.id, outcome: "kill", initiative: "player" }
  });
  world.engine.flush();
  assert.equal(world.factions.value("town_guard"), beastFaction, "killing a beast does not change faction standing");
  assert.equal(world.factions.locationValue("greywatch_village"), beastLocation, "killing a beast does not change location standing");

  const goblin = spawn(world, { name: "Goblin Raider", role: "Goblin Raider", race: "goblin", species: "goblin", nature: "race" });
  const beforeGoblin = world.factions.locationValue("greywatch_village");
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", loserId: goblin.id, outcome: "kill", initiative: "player" }
  });
  world.engine.flush();
  assert.equal(world.factions.locationValue("greywatch_village"), beforeGoblin, "a hostile raider does not by itself lower local standing");
  world.engine.fire({ type: "crime:known", data: { siteKey: "greywatch_village", action: "murder", severity: 3, label: "Murder" } });
  world.engine.flush();
  assert.ok(world.factions.locationValue("greywatch_village") < beforeGoblin, "a known murder still lowers location standing");
}

// 31. Faction and location relationships stay independent.
{
  const world = build({ seed: 504 });
  world.factions.adjust("town_guard", -100, "test");
  assert.equal(world.factions.value("town_guard"), -100);
  assert.equal(world.factions.locationValue("greywatch_village"), 0);
  world.factions.adjustLocation("greywatch_village", -20, "test");
  assert.equal(world.factions.locationValue("greywatch_village"), -20);
  assert.equal(world.factions.value("town_guard"), -100);
}

// 32. A sufficiently hostile faction reacts.
{
  const world = build({ seed: 505 });
  world.factions.adjust("town_guard", -70, "test");
  const hostile = world.factions.hostileAt("greywatch_castle");
  assert.equal(hostile.hostile, true);
  assert.equal(hostile.attack, true);
}

// 33. A hostile location attacks the player upon arrival.
{
  const world = build({ seed: 506, currentId: "loc_castle" });
  world.factions.adjustLocation("greywatch_castle", -100, "test");
  world.engine.fire({ type: "location:visited", data: { id: "loc_castle", name: "Greywatch Castle" } });
  world.engine.flush();
  const guards = Object.values(world.engine.state.modules.characters.temp)
    .filter((character) => character.source === "faction_hostile");
  assert.equal(guards.length >= 1, true, "the hostile location sends enforcers");
  const pending = world.factions.consumePendingAttack();
  assert.ok(pending, "an attack-on-arrival is queued");
  assert.equal(pending.id, guards[0].id);
}

// 34-35. Conflicting and concealed affiliations are possible.
{
  const world = build({ seed: 507, currentId: "loc_village" });
  const guard = spawn(world, {
    role: "Guard", archetype: "knight",
    factions: { public: ["town_guard"], hidden: ["bandits", "assassins"] }
  });
  const current = world.factions.membershipFor(guard.id);
  assert.ok(current.public.includes("town_guard"));
  assert.ok(current.hidden.includes("bandits"));
  assert.ok(current.hidden.includes("assassins"));
  assert.equal(world.factions.membershipFor(guard.id).hidden.length, 2);

  // A hostile hidden faction can turn the same ordinary guard against the player.
  world.factions.adjust("assassins", -90, "test");
  const original = world.engine.rng.next;
  world.engine.rng.next = () => 0;
  world.engine.fire({ type: "location:visited", data: { id: "loc_village", name: "Greywatch Village" } });
  world.engine.flush();
  world.engine.rng.next = original;
  assert.equal(guard.relation.value, -85, "the concealed member turns hostile");
  const pending = world.factions.consumePendingAttack();
  assert.ok(pending && pending.id === guard.id, "the hidden enemy is queued for an attack");
  assert.equal(world.factions.publicView(guard.id).some((entry) => entry.key === "assassins"), false,
    "the hidden affiliation is still concealed from ordinary inspection");
}

// 36-39. Faction, location and hidden membership state survive save/load.
{
  const world = build({ seed: 508, town: true });
  const guard = spawn(world, {
    role: "Guard", archetype: "knight",
    factions: { public: ["town_guard"], hidden: ["assassins"] }
  });
  world.characters.save(guard.id);
  world.engine.flush();
  world.factions.adjust("town_guard", 17, "save test");
  world.factions.adjustLocation("greywatch_castle", -23, "save test");
  const saved = world.engine.serialize();

  const world2 = build({ seed: 509, town: true });
  world2.engine.load(saved);
  world2.engine.flush();
  assert.equal(world2.factions.value("town_guard"), 17);
  assert.equal(world2.factions.locationValue("greywatch_castle"), -23);
  const loaded = world2.engine.state.modules.characters.named[guard.id];
  assert.ok(loaded);
  assert.deepEqual(loaded.factions.hidden, ["assassins"]);
  const current = world2.factions.membershipFor(guard.id);
  assert.equal(current.hidden.includes("assassins"), true);
  assert.equal(world2.factions.publicView(guard.id).some((entry) => entry.key === "assassins"), false);
}

// 40. Town faction access keeps working through the factions module.
{
  const world = build({ seed: 510, town: true });
  world.factions.adjust("guild", 11, "test");
  assert.equal(world.town.factionValue("guild"), 11);
  world.town.adjustFaction("guild", 4, "test");
  assert.equal(world.factions.value("guild"), 15);
  assert.equal(world.engine.state.modules.kingdom, undefined, "no kingdom diplomacy state is introduced");
}

console.log("factions test passed");
