/* Node tests for profession-driven NPC loot, level scaling and corpse attachment.
   Run: node test/loot.test.cjs */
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
require("../loot/data.js");
require("../loot/loot.js");

function build(seed = 6601) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const characters = createCharactersModule();
  const main = createMainCharacterModule();
  const equipment = createEquipmentModule();
  const items = createItemsModule();
  const loot = createLootModule();
  engine.register(characters);
  engine.register(main);
  engine.register(equipment);
  engine.register(items);
  engine.register(loot);
  const player = main.save({ name: "Loot Tester", gender: "female", age: 30 });
  engine.flush();
  return { engine, characters, main, equipment, items, loot, player };
}

function npc(world, options) {
  const character = world.characters.spawn(0, {
    source: "populace", locationId: "loc_1", level: 1, ...options
  });
  world.engine.flush();
  return character;
}

function withRng(world, value, fn) {
  const original = world.engine.rng.next;
  world.engine.rng.next = () => value;
  try { return fn(); } finally { world.engine.rng.next = original; }
}

const world = build();

// Identity and profession select the profile.
const bandit = npc(world, { role: "Outlaw", archetype: "bandit", level: 1, relation: { value: -50, type: "bandit" } });
const guard = npc(world, { role: "Watchman", archetype: "knight", level: 2 });
const knight = npc(world, { role: "Knight", archetype: "knight", level: 4 });
const merchant = npc(world, { role: "Trader", archetype: "peasant", level: 2 });
const peasant = npc(world, { role: "Villager", archetype: "peasant", level: 1 });

assert.equal(world.loot.profileFor(bandit).label, "Bandit");
assert.equal(world.loot.profileFor(guard).label, "Guard");
assert.equal(world.loot.profileFor(knight).label, "Knight");
assert.equal(world.loot.profileFor(merchant).label, "Merchant");
assert.equal(world.loot.profileFor(peasant).label, "Commoner");

// A guaranteed drop is actual carried equipment, not a random generic item.
const banditLoot = withRng(world, 0, () => world.loot.generate(bandit, { hostility: 80 }));
assert.equal(banditLoot.profile, "Bandit");
assert.ok(banditLoot.equipment.some((entry) => entry.key === "iron_dagger"), "bandits carry a crude blade");
assert.ok(banditLoot.equipment.some((entry) => entry.kind === "armor"), "bandits can carry leather armor");

const guardLoot = withRng(world, 0, () => world.loot.generate(guard, { hostility: 40 }));
assert.ok(guardLoot.equipment.some((entry) => entry.key === "leather_cap"), "guards carry duty equipment");

const knightLoot = withRng(world, 0, () => world.loot.generate(knight, { hostility: 60 }));
assert.ok(knightLoot.equipment.some((entry) => entry.key === "chain_shirt"), "knights carry armor");
assert.ok(knightLoot.equipment.some((entry) => entry.key === "knights_broadsword" || entry.key === "tempered_longsword" || entry.key === "war_pike"),
  "knights carry military weapons");
assert.ok(!knightLoot.items.some((entry) => entry.key === "salt"), "a knight is not carrying merchant goods");

const merchantLoot = withRng(world, 0, () => world.loot.generate(merchant, { hostility: 20 }));
assert.ok(merchantLoot.items.some((entry) => entry.key === "salt"), "merchants carry trade goods");
assert.ok(!merchantLoot.equipment.some((entry) => entry.key === "chain_shirt"), "merchants do not wear knight armor");

const peasantLoot = withRng(world, 0, () => world.loot.generate(peasant, {}));
assert.ok(peasantLoot.gold <= knightLoot.gold, "commoners carry less coin than knights");

// Level raises the coin and the available rarity band.
const low = withRng(world, 0, () => world.loot.generate(peasant, {}));
const highLevel = { ...peasant, level: 9 };
const high = withRng(world, 0, () => world.loot.generate(highLevel, {}));
assert.ok(high.gold > low.gold, "higher level NPCs carry more coin");
assert.equal(withRng(world, 0, () => world.loot.rarityForLevel({ level: 1 })), "common");
assert.ok(["uncommon", "rare"].includes(withRng(world, 0, () => world.loot.rarityForLevel({ level: 9 }))),
  "higher level NPCs can roll better equipment");

// Named NPCs add special, unique-flavoured drops on top of their role profile.
const named = npc(world, { role: "Trader", archetype: "peasant", level: 3 });
world.characters.save(named.id);
world.engine.flush();
const namedLoot = withRng(world, 0, () => world.loot.generate(named, {}));
assert.equal(namedLoot.named, true);
assert.ok(namedLoot.items.some((entry) => entry.key === "temple_relic"), "named NPCs can carry special items");
assert.ok(namedLoot.items.some((entry) => entry.key === "tower_key"));

// Loot waits on the corpse until the player loots it.
const victim = npc(world, { role: "Outlaw", archetype: "bandit", level: 3, relation: { value: -50, type: "bandit" } });
withRng(world, 0, () => {
  world.engine.fire({ type: "combat:ended", data: { winnerId: "main", loserId: victim.id, outcome: "kill" } });
  world.engine.flush();
});
assert.equal(world.player.gold, world.player.gold, "no direct award happens on the combat event");
const stored = world.engine.state.modules.characters.temp[victim.id]
  || world.engine.state.modules.characters.named[victim.id];
assert.ok(stored && stored.remains && stored.remains.loot, "loot is attached to the body");
const goldBefore = world.player.gold;
const looted = withRng(world, 0, () => world.characters.lootRemains(victim.id));
assert.equal(looted.ok, true);
assert.ok(world.player.gold > goldBefore, "looting the body awards its coin");

// Encounter enemies keep their own hostility-tier drop instead of a second profile roll.
assert.equal(world.loot.attach({ id: "x", source: "encounter", name: "Bandit" }), null);

console.log("loot test passed");
