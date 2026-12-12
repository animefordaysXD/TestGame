/* Node tests for persistent corpses, looting, harvesting and drop tables.
   Run: node test/remains.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/data.js");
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
require("../combat/data.js");
CombatData.settings.randomEventChancePercent = 0;
CombatData.settings.statusEffects = false;
require("../combat/combat.js");

function build(seed = 20261216) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const chars = createCharactersModule();
  const equipment = createEquipmentModule();
  const items = createItemsModule();
  const locations = createLocationsModule();
  const map = createMapModule();
  const bestiary = createBestiaryModule();
  const progression = createProgressionModule();
  const combat = createCombatModule();
  for (const mod of [main, chars, equipment, items, locations, map, bestiary, progression, combat]) engine.register(mod);
  engine.fire({ type: "map:load" });
  engine.flush();
  const player = main.save({ name: "Remains Tester", gender: "female", age: 26 });
  engine.flush();
  return { engine, main, chars, equipment, items, locations, map, bestiary, progression, combat, player };
}

function spawnMob(world, key = "grey_wolf", locationId = null) {
  const def = BestiaryData.mobs.find((mob) => mob.key === key);
  assert.ok(def, `bestiary has ${key}`);
  const before = new Set(Object.keys(world.engine.state.modules.characters.temp));
  world.engine.fire({
    type: "character:spawn",
    data: {
      source: "mob", name: def.name, role: def.name,
      race: def.race, species: def.species || def.race, nature: def.nature,
      tameable: def.tameable, tameDifficulty: def.tameDifficulty,
      archetype: def.archetype, level: 2, mobKey: def.key,
      locationId: locationId || world.engine.state.modules.map.sites.whispering_wood,
      relation: { value: -60, type: def.relationType || "beast" }
    }
  });
  world.engine.flush();
  return Object.keys(world.engine.state.modules.characters.temp).find((id) => !before.has(id));
}

function kill(world, id, outcome = "kill") {
  world.engine.fire({
    type: "combat:ended",
    data: { winnerId: "main", winnerName: world.player.name, loserId: id, loserName: "Mob", rounds: 2, outcome }
  });
  world.engine.flush();
}

const world = build();
const woodId = world.engine.state.modules.map.sites.whispering_wood;

// Loot tables are configurable per creature.
const wolfDef = BestiaryData.mobs.find((mob) => mob.key === "grey_wolf");
assert.ok(Array.isArray(wolfDef.loot) && wolfDef.loot.length >= 1, "wolves have a loot table");
assert.ok(wolfDef.harvest && wolfDef.harvest.tool === "survival_knife", "wolf harvest needs a survival knife");

// A killed entity remains at the site and survives a location change.
world.engine.rng.next = () => 0;   // guaranteed spawns and drops
const wolf = spawnMob(world, "grey_wolf", woodId);
kill(world, wolf, "kill");
let remains = world.chars.remainsAt(woodId);
assert.equal(remains.length, 1, "the dead wolf is a remain");
assert.equal(remains[0].state, "dead");
assert.ok(remains[0].remains.loot.items.length > 0, "the corpse carries loot");
assert.ok(world.items.count("wolf_pelt") === 0, "corpse loot is not auto-added to the pack");

// Leaving and returning does not erase the corpse.
world.engine.fire({ type: "location:visited", data: { id: world.engine.state.modules.map.sites.old_stone_road, name: "Old Stone Road", level: 1 } });
world.engine.flush();
assert.equal(world.chars.remainsAt(woodId).length, 1, "the corpse persists after leaving the site");

// Harvesting is tool-gated.
const noKnife = world.chars.harvestRemains(wolf);
assert.equal(noKnife.ok, false);
assert.equal(noKnife.reason, "tool", "a survival knife is required");
world.items.add("survival_knife", 1, "test");
world.engine.flush();
const harvest = world.chars.harvestRemains(wolf);
world.engine.flush();
assert.equal(harvest.ok, true, "the survival knife unlocks harvesting");
assert.ok(harvest.items.length > 0, "harvesting yields materials");
assert.equal(world.chars.harvestRemains(wolf).reason, "harvested", "a corpse is harvested once");

// Looting transfers the generated drops.
const beforePelt = world.items.count("wolf_pelt");
const loot = world.chars.lootRemains(wolf);
world.engine.flush();
assert.equal(loot.ok, true, "the corpse can be looted");
assert.ok(world.items.count("wolf_pelt") > beforePelt, "corpse loot enters the pack");
assert.equal(world.chars.lootRemains(wolf).reason, "empty", "loot is emptied after collection");

// Incapacitated entities remain alive but cannot fight, and can be finished or rescued.
const second = spawnMob(world, "goblin_raider", woodId);
kill(world, second, "knockout");
const downed = world.chars.remainsAt(woodId).find((entry) => entry.id === second);
assert.ok(downed, "the knocked-out goblin remains");
assert.equal(downed.state, "incapacitated", "a knockout is incapacitated, not dead");
assert.equal(world.chars.harvestRemains(second).reason, "alive", "an incapacitated entity is not harvested");
world.chars.finishRemains(second);
world.engine.flush();
assert.equal(world.chars.remainsAt(woodId).find((entry) => entry.id === second).state, "dead", "finishing off kills the incapacitated entity");

// A chance table can yield nothing when the rolls miss.
const emptyWorld = build(20261217);
emptyWorld.engine.rng.next = () => 0;
const third = spawnMob(emptyWorld, "grey_wolf", woodId);
emptyWorld.engine.rng.next = () => 0.99;   // fail all chance-based drops
kill(emptyWorld, third, "kill");
const emptyRemains = emptyWorld.chars.remainsAt(woodId)[0];
assert.equal(emptyRemains.remains.loot.items.length, 0, "chance-based loot can produce no items");

console.log("remains test passed");
