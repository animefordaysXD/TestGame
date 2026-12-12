/* Node tests for localized body-part healing items.
   Run: node test/healing.test.cjs */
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
require("../items/data.js");
require("../items/items.js");

const engine = new Engine({ seed: 5511, tickMinutes: 10 });
const main = createMainCharacterModule();
const characters = createCharactersModule();
const items = createItemsModule();
engine.register(main);
engine.register(characters);
engine.register(items);
const player = main.save({ name: "Healer Tester", gender: "male", age: 33 });
engine.flush();

const bandage = ItemsData.items.find((item) => item.key === "bandage");
const tank = CharacterBody;
CharacterBody.damagePart(player.body, "torso", 35);
CharacterBody.damagePart(player.body, "leftArm", 20);
CharacterBody.addStatus(player.body, "bleed", { turns: 3, damage: 4 });
player.stats.hpCurrent = 30;

const targets = items.partTargets(bandage);
assert.ok(targets.length >= 10, "bandages list every body part as a target");
assert.ok(targets.some((part) => part.key === "torso"));
const preferred = items.defaultPart(bandage);
assert.equal(preferred.key, "leftArm", "the default target is the most damaged part");

const armBefore = CharacterBody.partOf(player.body, "torso").hp;
const hpBefore = player.stats.hpCurrent;
const bleedBefore = !!player.body.statuses.bleed;
const used = items.use("bandage", { part: "torso" });
engine.flush();
assert.equal(used, true);
assert.ok(CharacterBody.partOf(player.body, "torso").hp > armBefore, "the selected torso is treated");
assert.ok(player.stats.hpCurrent > hpBefore, "overall HP rises with the treated part");
assert.equal(bleedBefore, true);
assert.equal(!!player.body.statuses.bleed, false, "a bandage stops bleeding");
assert.equal(player.body.blood >= 1, true, "a bandage restores a little blood");

// A healing draught can treat a chosen part and cannot be used once dead.
CharacterBody.damagePart(player.body, "head", 15);
items.add("healing_draught", 1, "test");
const headBefore = CharacterBody.partOf(player.body, "head").hp;
assert.equal(items.use("healing_draught", { part: "head" }), true);
engine.flush();
assert.ok(CharacterBody.partOf(player.body, "head").hp >= headBefore, "the draught treats the head");
assert.equal(items.count("healing_draught"), 0);

// A medicine kit restores blood and closes bleeding.
CharacterBody.applyBlood(player.body, 40);
CharacterBody.addStatus(player.body, "bleed", { turns: 3, damage: 4 });
items.add("medicine_kit", 1, "test");
assert.equal(items.use("medicine_kit", { part: "torso" }), true);
engine.flush();
assert.ok(player.body.blood > 60, "the kit restores blood");
assert.equal(!!player.body.statuses.bleed, false, "the kit closes bleeding");

// A specialist item is limited to a body region.
items.add("splint", 1, "test");
const splint = ItemsData.items.find((item) => item.key === "splint");
const splintTargets = items.partTargets(splint).map((part) => part.key);
assert.ok(splintTargets.includes("leftLeg") && splintTargets.includes("rightArm"));
assert.ok(!splintTargets.includes("head") && !splintTargets.includes("torso"), "a splint only treats limbs");
CharacterBody.damagePart(player.body, "leftLeg", 18);
assert.equal(items.use("splint", { part: "leftLeg" }), true, "the splint treats the selected limb");
engine.flush();
assert.ok(CharacterBody.partOf(player.body, "leftLeg").hp > 12, "the splint helps the damaged leg");
items.add("splint", 1, "test");
assert.equal(items.use("splint", { part: "head" }), true, "an invalid part falls back to a treated limb");
engine.flush();
assert.ok(CharacterBody.partOf(player.body, "leftArm").hp > 5, "the fallback treats the most damaged limb");

// Healing cannot revive the dead or bypass capture/incapacitation.
items.add("bandage", 3, "test");
main.setDefeat("dead", { cause: "test" });
engine.flush();
assert.equal(items.use("bandage"), false, "dead characters cannot use healing items");
main.setDefeat("incapacitated");
engine.flush();
assert.equal(items.use("bandage"), false, "incapacitation is not bypassed by a bandage");
main.revive();
engine.flush();
assert.equal(main.state(), "alive");
assert.equal(items.use("bandage", { part: "torso" }), true);

// Invalid part requests fall back to the item's automatic target, while unknown items fail.
assert.equal(items.use("bandage", { part: "not_a_part" }), true);
assert.equal(items.use("not_an_item"), false);
assert.equal(items.use("wolf_pelt"), false, "materials are not healing items");

console.log("healing test passed");
