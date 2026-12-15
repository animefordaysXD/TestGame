/* Node tests for stackable items, healing, and battle item use.
   Run: node test/items.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../combat/data.js");
CombatData.settings.randomEventChancePercent = 0;   // deterministic tests
CombatData.settings.statusEffects = false;
CombatData.settings.baseAccuracy = 1;          // deterministic tests
require("../combat/combat.js");
require("../items/data.js");
require("../items/items.js");

const engine = new Engine({ seed: 20261207, tickMinutes: 10 });
const main = createMainCharacterModule();
const items = createItemsModule();
const characters = createCharactersModule();
const combat = createCombatModule();
engine.register(main);
engine.register(items);
engine.register(characters);
engine.register(combat);
const player = main.save({ name: "Item Tester", gender: "female", age: 26 });
engine.flush();

assert.equal(items.count("bandage"), 2, "a new character starts with bandages");
assert.equal(items.count("fire_bomb"), 0);
items.add("fire_bomb", 2, "test");
engine.flush();
assert.equal(items.count("fire_bomb"), 2);

const hpBefore = player.stats.hpCurrent;
player.stats.hpCurrent = 40;
CharacterBody.damagePart(player.body, "torso", 30);
const torsoBefore = CharacterBody.partOf(player.body, "torso").hp;
const used = items.use("bandage", { part: "torso" });
engine.flush();
assert.equal(used, true);
assert.equal(items.count("bandage"), 1, "using a bandage consumes one");
assert.ok(CharacterBody.partOf(player.body, "torso").hp > torsoBefore, "the bandage treats the selected body part");
assert.ok(player.stats.hpCurrent > 40, "treating a part also restores overall HP");
assert.equal(items.use("bandage"), true);
assert.equal(items.use("bandage"), false, "no bandages left");

// Tools and consumables are distinct.
items.add("rope", 1, "test");
assert.equal(items.category("rope"), "tool");
assert.equal(items.category("bandage"), "consumable");
assert.equal(items.category("wolf_pelt"), "material");
assert.equal(items.useTool("rope").ok, true, "a tool is usable");
assert.equal(items.count("rope"), 1, "using a tool does not consume it");
assert.equal(items.use("rope"), false, "tools are not healing consumables");
assert.equal(items.count("rope"), 1, "a rejected tool use does not consume it");
assert.equal(items.useTool("bandage").ok, false, "a consumable is not a tool");

// Battle item: use a fire bomb and a bandage in a duel.
const npc = characters.spawn(0, { level: 1 });
engine.flush();
const snapshot = (character) => ({
  id: character.id, name: character.name,
  hp: character.stats.hpCurrent, hpMax: character.stats.hpMax,
  str: character.stats.str, dex: character.stats.dex, armor: character.stats.armor,
  skills: { ...character.skills }, items: {}
});
player.stats.hpCurrent = 60;
player.stats.hpMax = 100;
engine.fire({
  type: "combat:start",
  data: {
    player: { ...snapshot(player), items: { bandage: 1, fire_bomb: 1 } },
    enemy: snapshot(npc)
  }
});
engine.flush();
let state = engine.state.modules.combat;
assert.equal(state.active, true);
assert.deepEqual(state.player.items, { bandage: 1, fire_bomb: 1 });

engine.fire({
  type: "combat:action",
  data: { action: "items", itemId: "bandage", effect: { kind: "heal", heal: 25, name: "Linen Bandage" } }
});
engine.flush();
state = engine.state.modules.combat;
assert.equal(state.player.items.bandage, undefined, "the battle snapshot consumes the bandage");
assert.equal(state.player.hp, 80, "the bandage heals 25, then the enemy hits for 5");
assert.equal(player.stats.hpCurrent, 80, "the real character is healed then hit");
assert.equal(items.count("bandage"), 0, "the item module consumes the battle item");
assert.equal(state.round, 2, "using an item spends the turn and the enemy counterattacks");

const enemyBefore = engine.state.modules.combat.enemy.hp;
engine.fire({
  type: "combat:action",
  data: { action: "items", itemId: "fire_bomb", effect: { kind: "damage", damage: 28, name: "Fire Bomb" } }
});
engine.flush();
state = engine.state.modules.combat;
assert.ok(state.enemy.hp < enemyBefore || !state.active, "the bomb deals damage");
assert.equal(state.player.items.fire_bomb, undefined);
assert.equal(items.count("fire_bomb"), 1);

// The module rejects an item that is not in the snapshot.
const beforeCount = state.player.items && Object.keys(state.player.items).length;
if (state.active) {
  engine.fire({ type: "combat:action", data: { action: "items", itemId: "bandage", effect: { kind: "heal", heal: 25 } } });
  engine.flush();
  state = engine.state.modules.combat;
  assert.equal(state.player.items && Object.keys(state.player.items).length, beforeCount);
}

// Save/load keeps item counts.
const saved = engine.serialize();
const other = new Engine({ seed: 1, tickMinutes: 10 });
const main2 = createMainCharacterModule();
const items2 = createItemsModule();
other.register(main2);
other.register(items2);
other.load(saved);
other.flush();
assert.equal(items2.count("fire_bomb"), 1);
assert.equal(items2.count("bandage"), 0);

console.log("items test passed");
