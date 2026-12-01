/* Node tests for the character creator module. Run: node test/creator.test.cjs */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/creatorData.js");
require("../characters/mainCharacter.js");
require("../equipment/data.js");
require("../equipment/equipment.js");
require("../characters/creator.js");

const act = (engine, type, data) => { engine.fire({ type, data }); engine.flush(); };

function buildEngine(seed = 20261123) {
  const engine = new Engine({ startDate: "1000-01-01T06:00:00Z", tickMinutes: 10, seed });
  engine.register(createMainCharacterModule());
  engine.register(createEquipmentModule());
  engine.register(createCreatorModule());
  return engine;
}

// ----- content -----
assert.ok(CharacterCreatorData.backgrounds.length >= 4, "several backgrounds exist");
assert.ok(CharacterCreatorData.origins.length >= 3, "several origins exist");
assert.ok(CharacterCreatorData.focuses.length >= 3, "several focuses exist");
for (const field of ["backgrounds", "origins", "focuses"]) {
  const keys = CharacterCreatorData[field].map((entry) => entry.key);
  assert.equal(new Set(keys).size, keys.length, `${field} keys are unique`);
}
assert.equal(new Set(CharacterCreatorData.backgrounds.map((entry) => entry.name)).size,
  CharacterCreatorData.backgrounds.length, "background names are unique");

// ----- preview -----
const engine = buildEngine();
const creator = engine.modules.get("creator");
const mainCharacter = engine.modules.get("mainCharacter");
const equipment = engine.modules.get("equipment");
const draft = {
  name: "Aria Vale", gender: "female", age: 27,
  background: "soldier", origin: "frontier", focus: "blade"
};
const preview = creator.preview(draft);
assert.equal(preview.background.key, "soldier");
assert.equal(preview.origin.key, "frontier");
assert.equal(preview.focus.key, "blade");
assert.equal(preview.stats.hp, 6, "soldier +1 and the human base 5");
assert.equal(preview.stats.hpMax, 160, "Max HP = base 100 + 6 HP points x 10");
assert.equal(preview.stats.hpCurrent, 160, "a new character starts at full health");
assert.equal(preview.stats.str, 9, "soldier +2 and blade +2 apply");
assert.equal(preview.stats.dex, 7, "frontier +1 and blade +1 apply");
assert.equal(preview.stats.int, 5);
assert.equal(preview.stats.cun, 5);
assert.equal(preview.stats.cha, 4, "soldier -1 CHA applies");
assert.equal(preview.stats.wil, 7, "soldier +1 and frontier +1 apply");
assert.equal(preview.stats.armor, 0, "armor is derived, not a starting stat");
assert.equal(preview.skills.swords, 20, "soldier 12 + blade 8");
assert.equal(preview.skills.shield, 12, "soldier 8 + blade 4");
assert.equal(preview.skills.bow, 5, "frontier trains the bow");
assert.equal(preview.skills.farming, 4, "frontier trains farming");
assert.equal(preview.skills.spears, 0, "untrained skills start at 0");
assert.deepEqual(preview.equipment, ["chain_shirt", "iron_shortsword", "leather_cap"],
  "background and origin equipment are combined in order");
assert.equal(engine.state.modules.mainCharacter.character, null, "preview creates no character");
assert.equal(Object.keys(engine.state.modules.equipment.items).length, 0, "preview grants no equipment");

// Every shipped combination produces valid, JSON-safe stats and skills.
for (const background of CharacterCreatorData.backgrounds)
  for (const origin of CharacterCreatorData.origins)
    for (const focus of CharacterCreatorData.focuses) {
      const p = creator.preview({ background: background.key, origin: origin.key, focus: focus.key });
      for (const def of CharacterStats.spendableDefs) {
        const value = p.stats[def.key];
        assert.ok(Number.isInteger(value), `${background.key}/${origin.key}/${focus.key}: ${def.key} is an integer`);
        assert.ok(value >= def.min && value <= def.max, `${background.key}/${origin.key}/${focus.key}: ${def.key} stays in range`);
      }
      assert.equal(p.stats.hpMax, 100 + p.stats.hp * 10, "derived Max HP follows the formula");
      for (const def of CharacterStats.skills) {
        const value = p.skills[def.key];
        assert.ok(Number.isInteger(value) && value >= 0 && value <= 100,
          `${background.key}/${origin.key}/${focus.key}: skill ${def.key} stays 0-100`);
      }
      assert.ok(p.equipment.length <= CharacterCreatorData.settings.maxStartingItems, "the starting kit stays under the cap");
    }

// ----- validation -----
assert.throws(() => creator.validate({ ...draft, name: "  " }), /Enter a name/);
assert.throws(() => creator.validate({ ...draft, gender: "unknown" }), /Choose a gender/);
assert.throws(() => creator.validate({ ...draft, age: 0 }), /Age must be/);
assert.throws(() => creator.validate({ ...draft, background: "nope" }), /valid background/);
assert.throws(() => creator.validate({ ...draft, origin: "nope" }), /valid origin/);
assert.throws(() => creator.validate({ ...draft, focus: "nope" }), /valid focus/);
const clean = creator.validate({ ...draft, name: "  Aria   Vale  ", age: "27" });
assert.equal(clean.name, "Aria Vale", "names are trimmed and spaced");
assert.equal(clean.age, 27);
assert.ok(clean.creator && clean.creator.background === "soldier");
assert.deepEqual(clean.creator.equipment, preview.equipment);

// ----- create through the event request -----
const createdEvents = [];
const savedEvents = [];
engine.on("event:creator:created", (e) => createdEvents.push(e));
engine.on("event:mainCharacter:saved", (e) => savedEvents.push(e));
act(engine, "creator:create", { draft });

const character = engine.state.modules.mainCharacter.character;
assert.ok(character, "creator:create saves the main character");
assert.equal(character.name, "Aria Vale");
assert.equal(character.stats.str, preview.stats.str, "the created character keeps the previewed stats");
assert.equal(character.stats.hpMax, preview.stats.hpMax);
assert.deepEqual(character.skills, preview.skills, "the created character keeps the previewed skills");
assert.equal(character.stats.hpCurrent, character.stats.hpMax, "the character starts at full health");
assert.equal(character.creator.background, "soldier");
assert.equal(character.creator.backgroundName, "Soldier");
assert.equal(character.creator.origin, "frontier");
assert.equal(character.creator.focus, "blade");
assert.deepEqual(character.creator.equipment, preview.equipment);
assert.equal(createdEvents.length, 1, "creator:created fires once");
assert.equal(createdEvents[0].depth, 2, "creator:created is a follow-up");
assert.equal(createdEvents[0].data.name, "Aria Vale");
assert.equal(savedEvents.length, 1, "mainCharacter:saved comes from mainCharacter:create");
assert.equal(savedEvents[0].depth, 2);

const items = Object.values(engine.state.modules.equipment.items);
assert.equal(items.length, preview.equipment.length, "every starting item is granted");
assert.deepEqual(items.map((item) => item.key).sort(), preview.equipment.slice().sort());
assert.ok(items.every((item) => item.equipped), "free starting gear auto-equips");
assert.equal(equipment.equippedWeapon().key, "iron_shortsword");
assert.equal(equipment.totalArmor(), 5, "chain shirt plus leather cap is worn");
assert.equal(character.stats.armor, 5, "equipment mirrors worn armor into the derived Armor stat");
assert.equal(character.stats.hpMax, 160, "equipment does not change Max HP");

// ----- profile edits keep the build -----
mainCharacter.save({ name: "Aria Vale", gender: "female", age: 28 });
engine.flush();
assert.equal(character.stats.str, preview.stats.str, "profile edits do not reset starting stats");
assert.deepEqual(character.skills, preview.skills, "profile edits keep the trained skills");
assert.equal(character.creator.background, "soldier", "profile edits keep creator metadata");
assert.equal(Object.keys(engine.state.modules.equipment.items).length, preview.equipment.length,
  "profile edits do not add equipment");

// ----- save/load -----
const saved = engine.serialize();
const engine2 = buildEngine(1);
engine2.load(saved);
const loaded = engine2.state.modules.mainCharacter.character;
assert.equal(loaded.stats.str, preview.stats.str);
assert.deepEqual(loaded.skills, preview.skills);
assert.equal(loaded.stats.armor, 5, "worn armor survives the save");
assert.equal(loaded.creator.focusName, "Blade");
assert.equal(engine2.state.modules.creator.lastCreated.name, "Aria Vale");
assert.equal(Object.keys(engine2.state.modules.equipment.items).length, preview.equipment.length);
assert.equal(engine2.modules.get("equipment").totalArmor(), 5);

// ----- reset and re-create without duplicate subscriptions -----
engine.reset(444);
assert.equal(engine.state.modules.creator.lastCreated, null, "reset clears the last build");
assert.equal(engine.state.modules.mainCharacter.character, null, "reset clears the character");
assert.equal(Object.keys(engine.state.modules.equipment.items).length, 0, "reset clears equipment");
const before = createdEvents.length;
act(engine, "creator:create", { draft });
assert.equal(createdEvents.length, before + 1, "one creator handler after reset");
assert.equal(engine.state.modules.mainCharacter.character.stats.str, preview.stats.str);

for (const file of ["../characters/creator.js", "../characters/creatorData.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("creator test passed");
