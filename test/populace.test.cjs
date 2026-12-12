/* Node tests for procedural populace at the three playable locations.
   Run: node test/populace.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/data.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/characters.js");
require("../locations/data.js");
require("../locations/locations.js");
require("../map/data.js");
require("../map/map.js");
require("../populace/data.js");
require("../populace/populace.js");

const engine = new Engine({ seed: 20261206, tickMinutes: 10 });
const locations = createLocationsModule();
const map = createMapModule();
const characters = createCharactersModule();
const populace = createPopulaceModule();
engine.register(locations);
engine.register(map);
engine.register(characters);
engine.register(populace);
engine.fire({ type: "map:load" });
engine.flush();

const mapState = engine.state.modules.map;
const originalRandom = engine.rng.next;
engine.rng.next = () => 0;   // guaranteed spawn, minimum count, first role

function peopleAt(locationId) {
  return Object.values(engine.state.modules.characters.temp)
    .filter((character) => character.source === "populace" && character.locationId === locationId);
}

async function visit(key) {
  const id = mapState.sites[key];
  assert.ok(id, `the map knows ${key}`);
  engine.fire({
    type: "location:visited",
    data: { id, name: MapData.world.locations.find((site) => site.key === key).name, level: 1 }
  });
  engine.flush();
  return id;
}

(async () => {
  assert.ok(PopulaceData.sites.greywatch_village, "the village has a populace table");
  assert.ok(PopulaceData.sites.old_stone_road, "the old road has a populace table");
  assert.ok(PopulaceData.sites.whispering_wood, "the wood has a populace table");
for (const key of ["greywatch_docks", "wanderers_camp", "old_watchtower", "reedwater_ford", "salt_mine", "greywatch_temple", "greywatch_backstreets", "greywatch_market", "greywatch_blacksmith", "greywatch_castle"]) {
  assert.ok(PopulaceData.sites[key], `${key} has a populace table`);
  assert.ok(PopulaceData.sites[key].roles.length >= 2, `${key} has local roles`);
}

  const villageId = await visit("greywatch_village");
  const villagers = peopleAt(villageId);
  assert.ok(villagers.length >= 1, "at least one villager appears");
  for (const person of villagers) {
    assert.equal(person.source, "populace");
    assert.equal(person.locationId, villageId);
    assert.ok(person.role, "the NPC stores a role");
    assert.ok(person.archetype && person.archetype.key, "the NPC uses an archetype");
    assert.ok(person.level >= 1);
    assert.ok(person.relation && Number.isInteger(person.relation.value));
    assert.ok(person.personality && person.personality.id, "the NPC has a generated personality");
  }
  assert.equal(populace.lastVisit().site, "greywatch_village");

  const roadId = await visit("old_stone_road");
  assert.equal(peopleAt(villageId).length, 0, "the previous populace is cleared");
  const roadPeople = peopleAt(roadId);
  assert.ok(roadPeople.length >= 1, "the old road has people");
  for (const person of roadPeople) {
    assert.equal(person.source, "populace");
    assert.equal(person.locationId, roadId);
  }

  const woodId = await visit("whispering_wood");
  assert.equal(peopleAt(roadId).length, 0, "the road populace is cleared");
  const woodPeople = peopleAt(woodId);
  assert.ok(woodPeople.length >= 1, "the wood has people");
  assert.equal(populace.lastVisit().site, "whispering_wood");

  // Ordinary characters are untouched by a populace clear.
  const ordinary = characters.spawn(0, { source: "other", locationId: woodId });
  engine.flush();
  await visit("greywatch_village");
  assert.ok(engine.state.modules.characters.temp[ordinary.id], "another source is not cleared");
  assert.equal(peopleAt(woodId).length, 0, "only the previous populace is cleared");

  engine.rng.next = originalRandom;
  for (const file of ["../populace/populace.js", "../populace/data.js"]) {
    const text = fs.readFileSync(path.join(__dirname, file), "utf8");
    assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
  }

  console.log("populace test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
