/* Node tests for the main character module and its characters/mainChar/ mirror.
   Run: node test/main-character.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");

const BODY_PARTS = CharacterBodyData.parts;
assert.deepEqual(BODY_PARTS.map((part) => part.key), [
  "head", "neck", "torso", "leftLeg", "rightLeg", "leftArm", "rightArm",
  "leftHand", "rightHand", "leftFoot", "rightFoot"
], "the shared body layout has every expected part");

function assertBody(body, label, statuses = {}) {
  assert.ok(body && body.parts && typeof body.parts === "object", `${label} has a body`);
  assert.equal(Object.keys(body.parts).length, BODY_PARTS.length, `${label} has every body part`);
  for (const def of BODY_PARTS) {
    const part = body.parts[def.key];
    assert.ok(part, `${label} has ${def.key}`);
    assert.equal(part.key, def.key, `${label} ${def.key} key`);
    assert.equal(part.label, def.label, `${label} ${def.key} label`);
    assert.equal(part.kind, def.kind, `${label} ${def.key} kind`);
    assert.equal(part.side, def.side, `${label} ${def.key} side`);
    assert.equal(part.parent, def.parent, `${label} ${def.key} parent`);
    assert.equal(part.vital, !!def.vital, `${label} ${def.key} vital flag`);
    assert.equal(part.status, statuses[def.key] || CharacterBodyData.defaultStatus,
      `${label} ${def.key} status`);
  }
}

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nGQAAAAASUVORK5CYII=";

function makeFileHandle(name, entry) {
  return {
    kind: "file",
    name,
    async getFile() {
      const data = entry.data;
      return {
        text: async () => (typeof data === "string" ? data : ""),
        size: typeof data === "string" ? data.length : (data && data.size) || 0
      };
    },
    async createWritable() {
      return {
        write: async (value) => { entry.data = value; },
        close: async () => {}
      };
    }
  };
}

function makeDir(name) {
  const entries = new Map();
  return {
    kind: "directory",
    name,
    entries,
    async getDirectoryHandle(child, options = {}) {
      let entry = entries.get(child);
      if (!entry) {
        if (!options.create) throw new Error(`Directory not found: ${child}`);
        entry = { kind: "directory", handle: makeDir(child) };
        entries.set(child, entry);
      }
      if (entry.kind !== "directory") throw new Error(`Not a directory: ${child}`);
      return entry.handle;
    },
    async getFileHandle(child, options = {}) {
      let entry = entries.get(child);
      if (!entry) {
        if (!options.create) throw new Error(`File not found: ${child}`);
        entry = { kind: "file", data: "" };
        entries.set(child, entry);
      }
      if (entry.kind !== "file") throw new Error(`Not a file: ${child}`);
      return makeFileHandle(child, entry);
    },
    async *entries() {
      for (const [child, entry] of entries)
        yield [child, entry.kind === "file" ? makeFileHandle(child, entry) : entry.handle];
    },
    async removeEntry(child) { entries.delete(child); }
  };
}

async function readJson(dir, name) {
  const handle = await dir.getFileHandle(name);
  const file = await handle.getFile();
  return JSON.parse(await file.text());
}

async function listNames(dir) {
  const names = [];
  for await (const [name] of dir.entries()) names.push(name);
  return names.sort();
}

(async () => {
  const engine = new Engine({ seed: 1234, tickMinutes: 10 });
  const mainCharacter = createMainCharacterModule();
  engine.register(mainCharacter);

  assert.equal(engine.generators.size, 0, "main character registers no tick generators");
  assert.equal(engine.state.modules.mainCharacter.character, null);

  const avatar = mainCharacter.defaultAvatar("Aria Vale");
  assert.ok(avatar.startsWith("data:image/svg+xml"), "default avatar is an SVG data URL");
  assert.ok(decodeURIComponent(avatar).includes("AV"), "default avatar uses initials");

  const savedEvents = [];
  engine.on("event:mainCharacter:saved", (e) => savedEvents.push(e));

  const first = mainCharacter.save({ name: "  Aria   Vale  ", gender: "female", age: "27" }, 2);
  engine.flush();
  assert.equal(first.name, "Aria Vale", "name whitespace is normalized");
  assert.equal(first.age, 27);
  assert.equal(first.imageSource, "default");
  assert.ok(first.image.startsWith("data:image/svg+xml"));
  assert.equal(first.id, "main");
  assert.deepEqual(first.stats, {
    hp: 5, str: 5, dex: 5, int: 5, cun: 5, cha: 5, wil: 5,
    hpCurrent: 150, hpMax: 150, armor: 0
  });
  assert.equal(first.race, "human");
  assert.equal(first.level, 1);
  assert.equal(first.statPointsSpent, 0);
  assert.equal(first.stats.stamina, undefined, "removed stats are gone");
  for (const def of CharacterStats.skills) assert.equal(first.skills[def.key], 0, `skills start at 0 (${def.key})`);
  assert.equal(first.hiddenStats.reputation, 0);
  assert.equal(first.hiddenStats.hiddenReputation, 0);
  assert.equal(first.hiddenStats.corruption, undefined, "corruption is NPC-only");
  assertBody(first.body, "main character");
  assert.equal(savedEvents.length, 1);
  assert.equal(savedEvents[0].depth, 2, "save uses the supplied event depth");
  assert.equal(savedEvents[0].data.name, "Aria Vale");
  assert.equal(savedEvents[0].data.image, undefined, "image stays out of the event log");
  assert.equal(JSON.stringify(engine.state.eventLog).includes("data:image"), false);

  const statEvents = [];
  engine.on("event:mainCharacter:statChanged", (e) => statEvents.push(e));
  engine.fire({
    type: "location:event",
    data: { eventId: "test_snow", effects: [{ stat: "hpCurrent", delta: -10 }] }
  });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.hpCurrent, 140);
  assert.equal(statEvents.length, 1);
  assert.equal(statEvents[0].depth, 1, "stat changes are follow-ups to location events");
  assert.equal(statEvents[0].data.value, 140);
  assert.equal(statEvents[0].data.eventId, "test_snow");

  assert.throws(() => mainCharacter.save({ name: "", gender: "female", age: 27 }), /Enter a name/);
  assert.throws(() => mainCharacter.save({ name: "Aria", gender: "robot", age: 27 }), /Choose a gender/);
  assert.throws(() => mainCharacter.save({ name: "Aria", gender: "female", age: 0 }), /Age must be/);
  assert.throws(() => mainCharacter.save({ name: "Aria", gender: "female", age: 121 }), /Age must be/);
  assert.throws(() => mainCharacter.save({ name: "x".repeat(41), gender: "female", age: 27 }), /Name must be/);

  engine.state.modules.mainCharacter.character.body.parts.head.status = "scarred";
  const custom = mainCharacter.save({ name: "Aria Vale", gender: "female", age: 27, image: PNG });
  engine.flush();
  assert.equal(custom.image, PNG);
  assert.equal(custom.imageSource, "upload");
  assert.equal(custom.stats.hpCurrent, 140, "profile saves preserve current HP");
  assertBody(custom.body, "updated main character", { head: "scarred" });
  assert.equal(custom.createdAtTick, first.createdAtTick, "updates keep createdAtTick");
  assert.equal(custom.createdAt, first.createdAt, "updates keep createdAt");

  const reused = mainCharacter.save({ name: "Aria V.", gender: "female", age: 28 });
  engine.flush();
  assert.equal(reused.image, PNG, "an uploaded image is reused on later saves");
  assert.equal(reused.imageSource, "upload");
  assert.equal(reused.stats.hpCurrent, 140);

  assert.deepEqual(JSON.parse(mainCharacter.toJSON()), reused);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(engine.state.modules.mainCharacter)));

  const saved = engine.serialize();
  const engine2 = new Engine({ seed: 99 });
  const main2 = createMainCharacterModule();
  engine2.register(main2);
  engine2.load(saved);
  assert.equal(engine2.state.modules.mainCharacter.character.name, "Aria V.");
  assert.equal(engine2.state.modules.mainCharacter.character.image, PNG);
  assert.equal(engine2.state.modules.mainCharacter.character.stats.hpCurrent, 140);
  assertBody(engine2.state.modules.mainCharacter.character.body, "loaded main character", { head: "scarred" });

  const beforeUnknown = statEvents.length;
  engine.fire({ type: "location:event", data: { effects: [{ stat: "luck", delta: -20 }] } });
  engine.flush();
  assert.equal(statEvents.length, beforeUnknown, "unknown stats are ignored");

  const armorBefore = engine.state.modules.mainCharacter.character.stats.armor;
  engine.fire({ type: "location:event", data: { effects: [{ stat: "armor", delta: 5 }] } });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.armor, armorBefore,
    "Armor is derived and cannot be changed by events");

  engine.fire({ type: "location:event", data: { effects: [{ stat: "int", delta: 2 }] } });
  engine.flush();
  assert.equal(statEvents.length, beforeUnknown + 1);
  assert.equal(engine.state.modules.mainCharacter.character.stats.int, 7, "INT is a spendable stat");

  engine.fire({ type: "location:event", data: { effects: [{ stat: "str", delta: 500 }] } });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.str, 100, "spendable stats clamp at their max");
  engine.fire({ type: "location:event", data: { effects: [{ stat: "str", delta: -500 }] } });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.str, 1, "spendable stats clamp at their min");

  const hpBeforeCombat = engine.state.modules.mainCharacter.character.stats.hpCurrent;
  const statEventsBeforeCombat = statEvents.length;
  engine.fire({ type: "combat:damage", data: { targetId: "main", amount: 5 } });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.hpCurrent, hpBeforeCombat - 5,
    "combat:damage lowers the main character's current HP");
  assert.equal(statEvents.length, statEventsBeforeCombat,
    "combat damage is announced by combat:damage, not a duplicate statChanged");

  engine.fire({ type: "location:event", data: { effects: [{ stat: "hpCurrent", delta: -500 }] } });
  engine.flush();
  assert.equal(engine.state.modules.mainCharacter.character.stats.hpCurrent, 0, "current HP clamps at zero");
  assert.equal(statEvents.at(-1).data.delta, -(hpBeforeCombat - 5));

  engine.reset(777);
  assert.equal(engine.state.modules.mainCharacter.character, null, "reset clears the main character");

  // Reset must not subscribe the location:event handler twice.
  mainCharacter.save({ name: "Reset Hero", gender: "male", age: 30 });
  engine.flush();
  const beforeResetEffect = statEvents.length;
  engine.fire({ type: "location:event", data: { effects: [{ stat: "hpCurrent", delta: -7 }] } });
  engine.flush();
  assert.equal(statEvents.length, beforeResetEffect + 1);
  assert.equal(engine.state.modules.mainCharacter.character.stats.hpCurrent, 143);

  // ----- Folder mirror -----
  const engine3 = new Engine({ seed: 5 });
  const main3 = createMainCharacterModule();
  engine3.register(main3);
  assert.equal(main3.folderConnected, false);

  const root = makeDir("root");
  global.showDirectoryPicker = async () => root;

  const connectedEmpty = await main3.connectFolder();
  assert.equal(connectedEmpty.wrote, false);
  assert.equal(main3.folderConnected, true);
  assert.equal(connectedEmpty.path, "characters/mainChar");

  const base = await root.getDirectoryHandle("characters");
  const folder = await base.getDirectoryHandle("mainChar");
  assert.deepEqual(await listNames(folder), [], "empty folder when no character is saved");

  main3.save({ name: "Borin", gender: "male", age: 44, image: PNG });
  engine3.flush();
  assert.equal(await main3.writeToFolder(), true);

  const json = await readJson(folder, "main.json");
  assert.equal(json.id, "main");
  assert.equal(json.name, "Borin");
  assert.equal(json.image, PNG);
  assert.equal(json.imageSource, "upload");
  assert.equal(json.stats.hpCurrent, 150);
  assert.equal(json.stats.hpMax, 150);
  assert.equal(json.stats.armor, 0);
  assert.equal(json.stamina, undefined, "no duplicate top-level stamina in main.json");
  assert.equal(json.stats.str, 5);
  assertBody(json.body, "main.json");
  assert.deepEqual(await listNames(folder), ["main.json", "profile.png"]);

  // Switching extension removes the old profile image.
  main3.save({ name: "Borin", gender: "male", age: 45, image: "data:image/webp;base64,AAAA" });
  engine3.flush();
  assert.equal(await main3.writeToFolder(), true);
  assert.deepEqual(await listNames(folder), ["main.json", "profile.webp"]);
  assert.equal((await readJson(folder, "main.json")).age, 45);

  // Default SVG avatars also get a mirror file, not just base64 uploads.
  const engine4 = new Engine({ seed: 6 });
  const main4 = createMainCharacterModule();
  engine4.register(main4);
  main4.save({ name: "Default One", gender: "non-binary", age: 33 });
  const root2 = makeDir("root2");
  global.showDirectoryPicker = async () => root2;
  const connected = await main4.connectFolder();
  assert.equal(connected.wrote, true);
  const folder2 = await (await root2.getDirectoryHandle("characters")).getDirectoryHandle("mainChar");
  assert.deepEqual(await listNames(folder2), ["main.json", "profile.svg"]);
  const defaultJson = await readJson(folder2, "main.json");
  assert.equal(defaultJson.imageSource, "default");
  assert.equal(defaultJson.stats.hpCurrent, 150);
  assert.ok(defaultJson.image.startsWith("data:image/svg+xml"));

  // Legacy saves used the old stat keys; loading migrates them onto the new schema.
  const legacySave = JSON.parse(engine3.serialize());
  const legacyCharacter = legacySave.modules.mainCharacter.character;
  delete legacyCharacter.body;
  legacyCharacter.stamina = 42;
  legacyCharacter.staminaMax = 80;
  legacyCharacter.stats = {
    hp: 76, hpMax: 100, stamina: 42, staminaMax: 80, mana: 30, manaMax: 50, armor: 7,
    strength: 13, war: 6, diplomacy: 9, personalCombat: 12,
    moneyManagement: 4, intrigue: 8, intelligence: 11
  };

  const engine5 = new Engine({ seed: 8 });
  const main5 = createMainCharacterModule();
  engine5.register(main5);
  engine5.load(legacySave);
  const migrated = engine5.state.modules.mainCharacter.character;
  assert.equal(migrated.stats.hpCurrent, 76, "old current HP becomes the resource HP");
  assert.equal(migrated.stats.str, 13, "old Strength maps to STR");
  assert.equal(migrated.stats.int, 11, "old Intelligence maps to INT");
  assert.equal(migrated.stats.cun, 8, "old Intrigue maps to CUN");
  assert.equal(migrated.stats.cha, 9, "old Diplomacy maps to CHA");
  assert.equal(migrated.stats.hpMax, 150, "Max HP is derived from race plus HP points");
  assert.equal(migrated.stats.armor, 7, "old armor is kept as equipped armor");
  assert.equal(migrated.stats.stamina, undefined, "stamina is removed");
  assert.equal(migrated.stamina, undefined, "top-level stamina is removed");
  assert.equal(migrated.race, "human");
  assert.equal(migrated.hiddenStats.corruption, undefined, "the player never carries corruption");
  assertBody(migrated.body, "legacy main character");

  // A partial saved body keeps known statuses and gains every missing part.
  const partialSave = JSON.parse(engine3.serialize());
  partialSave.modules.mainCharacter.character.body = { parts: { leftFoot: { status: "lost" } } };
  const engine6 = new Engine({ seed: 9 });
  const main6 = createMainCharacterModule();
  engine6.register(main6);
  engine6.load(partialSave);
  assertBody(engine6.state.modules.mainCharacter.character.body,
    "partial-body main character", { leftFoot: "lost" });

  console.log("main character test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
