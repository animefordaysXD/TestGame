/* Tests for autonomous faction incidents and player intervention.
   Run: node test/incidents.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

function openIncident(seed, templateRoll = 0) {
  const world = build({ seed, currentId: "loc_village" });
  const restore = stub(world.engine, [0, templateRoll, 0, 0, 0, 0, 0, 0]);
  const incident = world.world.maybeIncident({ id: "loc_village", name: "Greywatch Village" }, 0);
  restore();
  world.engine.flush();
  return { world, incident };
}

// 21-22. A bandit threatens a civilian and a guard responds.
{
  const { world, incident } = openIncident(401, 0);
  assert.ok(incident, "an incident opens");
  const aggressor = incident.participants.find((entry) => entry.side === "aggressor");
  const victim = incident.participants.find((entry) => entry.side === "victim");
  const responder = incident.participants.find((entry) => entry.side === "responder");
  assert.ok(aggressor && victim && responder, "the incident has an aggressor, victim and responder");
  assert.equal(aggressor.faction, "bandits");
  assert.equal(victim.faction, "town");
  assert.equal(responder.faction, "town_guard");
  assert.ok(incident.options.some((option) => option.key === "help_guard"));
  assert.ok(incident.options.some((option) => option.key === "help_bandit"));
  assert.ok(incident.options.some((option) => option.key === "protect_victim"));
  assert.ok(incident.options.some((option) => option.key === "stay_out"));
  const temp = Object.values(world.engine.state.modules.characters.temp).filter((c) => c.source === "incident");
  assert.equal(temp.length, 3, "the incident spawns temporary participants");
  assert.equal(world.factions.publicView(aggressor.id).some((entry) => entry.key === "bandits"), true);
}

// 23-24. Helping either side targets the other and changes the relevant relationships.
{
  const { world, incident } = openIncident(402, 0);
  const guardBefore = world.factions.value("town_guard");
  const banditBefore = world.factions.value("bandits");
  const result = world.world.resolveIncident("help_guard");
  world.engine.flush();
  assert.equal(result.ok, true);
  const target = incident.participants.find((entry) => entry.side === "aggressor");
  assert.equal(result.targetId, target.id, "helping the guard targets the bandit");
  assert.ok(world.factions.value("town_guard") > guardBefore);
  assert.ok(world.factions.value("bandits") < banditBefore);
  assert.ok(world.factions.locationValue("greywatch_village") > 0);
  const memory = world.characters.memoryFor(target.id);
  assert.ok(memory && memory.interactions.some((entry) => entry.type === "world"), "participants remember the choice");
}

{
  const { world, incident } = openIncident(403, 0);
  const guardBefore = world.factions.value("town_guard");
  const banditBefore = world.factions.value("bandits");
  const result = world.world.resolveIncident("help_bandit");
  world.engine.flush();
  const responder = incident.participants.find((entry) => entry.side === "responder");
  assert.equal(result.targetId, responder.id, "helping the bandit targets the guard");
  assert.ok(world.factions.value("bandits") > banditBefore);
  assert.ok(world.factions.value("town_guard") < guardBefore);
  assert.ok(world.factions.locationValue("greywatch_village") < 0);
}

// 25. Different templates and personalities produce different participants and choices.
{
  const { world, incident } = openIncident(404, 0.99);
  assert.ok(incident);
  assert.ok(incident.participants.length >= 2);
  const roles = incident.participants.map((entry) => entry.role);
  assert.ok(roles.length > 0);
  assert.ok(incident.options.length >= 2);
  // The same module can produce a different template when the roll changes.
  const first = openIncident(405, 0).incident;
  const last = openIncident(406, 0.99).incident;
  assert.ok(first && last);
  assert.notEqual(first.templateId, last.templateId, "different incident templates are available");
}

// Stay-out resolves without starting combat and still applies consequences.
{
  const { world, incident } = openIncident(407, 0);
  const before = world.factions.value("bandits");
  const result = world.world.resolveIncident("stay_out");
  world.engine.flush();
  assert.equal(result.targetId, "");
  assert.equal(world.world.incident().active, false);
  assert.ok(world.factions.value("bandits") > before);
}

// A new location clears an unresolved incident.
{
  const { world } = openIncident(408, 0);
  world.engine.fire({ type: "location:visited", data: { id: "loc_market", name: "Greywatch Market" } });
  world.engine.flush();
  assert.equal(world.world.incident(), null);
}

console.log("incidents test passed");
