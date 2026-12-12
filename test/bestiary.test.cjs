/* Node tests for wolves and goblins in the wild.
   Run: node test/bestiary.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/data.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/characters.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../equipment/data.js");
require("../equipment/equipment.js");
require("../items/data.js");
require("../items/items.js");
require("../locations/data.js");
require("../locations/locations.js");
require("../map/data.js");
require("../map/map.js");
require("../bestiary/data.js");
require("../bestiary/bestiary.js");
require("../progression/data.js");
require("../progression/progression.js");

const engine = new Engine({ seed: 20261207, tickMinutes: 10 });
const characters = createCharactersModule();
const locations = createLocationsModule();
const map = createMapModule();
const bestiary = createBestiaryModule();
const main = createMainCharacterModule();
const equipment = createEquipmentModule();
const items = createItemsModule();
const progression = createProgressionModule();
for (const mod of [characters, main, equipment, items, locations, map, bestiary, progression]) engine.register(mod);
engine.fire({ type: "map:load" });
engine.flush();
const player = main.save({ name: "Mob Tester", gender: "female", age: 25 });
engine.flush();

const originalRandom = engine.rng.next;
engine.rng.next = () => 0; // guaranteed spawn, minimum count, first mob
const woodId = engine.state.modules.map.sites.whispering_wood;
engine.fire({ type: "location:visited", data: { id: woodId, name: "Whispering Wood", level: 2 } });
engine.flush();
const mobs = Object.values(engine.state.modules.characters.temp).filter((c) => c.source === "mob");
assert.ok(mobs.length >= 1, "the wood spawns a mob");
const mob = mobs[0];
assert.ok(["wolf", "goblin"].includes(mob.race), "the mob has a wild race");
assert.equal(mob.source, "mob");
assert.equal(mob.locationId, woodId);
assert.ok(mob.role, "the mob has a display name/role");
assert.ok(mob.level >= 1);
assert.ok(mob.stats && mob.stats.hpMax > 0);
assert.ok(mob.memory, "mobs also get a memory block");
assert.ok(["beast", "race"].includes(mob.nature), "every mob is either a beast or an intelligent race");
assert.equal(typeof mob.tameable, "boolean", "mobs declare whether they can be tamed");

// The taming split is explicit: beasts can be tamed, races cannot.
const tameable = bestiary.tameableMobs();
assert.ok(tameable.length >= 4, "the bestiary ships several tameable beasts");
assert.ok(tameable.every((entry) => entry.nature === "beast"), "only beasts are tameable");
assert.equal(bestiary.isBeast("direwolf"), true);
assert.equal(bestiary.isBeast("young_dragon"), true);
assert.equal(bestiary.isBeast("orc_raider"), false, "orc raiders are a race, not beasts");
assert.equal(bestiary.isBeast("werewolf"), false, "werewolves are a cursed race, not tameable animals");

const goldBefore = player.gold;
const xpBefore = player.xp;
engine.fire({
  type: "combat:ended",
  data: { winnerId: "main", winnerName: player.name, loserId: mob.id, loserName: mob.name, rounds: 3 }
});
engine.flush();
assert.ok(player.gold >= goldBefore, "a kill can award gold");
assert.ok(player.xp >= xpBefore, "a kill awards XP through progression");
assert.equal(progression.status().level, player.level);

// Leaving the site keeps the defeated mob as a persistent corpse.
engine.fire({ type: "location:visited", data: { id: engine.state.modules.map.sites.old_stone_road, name: "Old Stone Road", level: 1 } });
engine.flush();
const remains = Object.values(engine.state.modules.characters.temp).filter((c) => c.source === "mob" && c.locationId === woodId);
assert.equal(remains.length, 1, "the defeated mob remains at the old site");
assert.equal(remains[0].state, "dead", "the defeated mob is a corpse");

engine.rng.next = originalRandom;
console.log("bestiary test passed");
