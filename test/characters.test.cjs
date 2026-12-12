/* Node tests for NPC generation and shared base stats.
   Run: node test/characters.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/data.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/characters.js");

const STAT_DEFS = CharacterStatsData.stats;
assert.equal(STAT_DEFS.length, 10, "seven spendable stats, one resource and two derived stats are defined");
assert.equal(new Set(STAT_DEFS.map((def) => def.key)).size, 10, "stat keys are unique");
assert.equal(CharacterStats.spendableKeys.length, 7, "seven spendable main stats");
assert.deepEqual(CharacterStats.spendableKeys, ["hp", "str", "dex", "int", "cun", "cha", "wil"]);
assert.equal(CharacterStats.statDefs.filter((def) => def.kind === "derived").length, 2, "Max HP and Armor are derived");
assert.ok(CharacterStats.skills.length >= 9, "the starting skills are defined, including animal handling");
assert.equal(CharacterStats.skillTiers.length, 7, "seven display tiers are defined");
assert.ok(CharacterStats.archetypes.length >= 4, "NPC archetypes are defined, including beast and raider");
assert.ok(CharacterStats.races.length >= 3, "human, wolf and goblin races are defined");
assert.ok(CharacterStats.races.some((race) => race.key === "direwolf" && race.nature === "beast"), "direwolves are beasts");
assert.ok(CharacterStats.races.some((race) => race.key === "orc" && race.nature === "race"), "orcs are an intelligent race");

const BODY_PARTS = CharacterBodyData.parts;
assert.deepEqual(BODY_PARTS.map((part) => part.key), [
  "head", "neck", "torso", "leftLeg", "rightLeg", "leftArm", "rightArm",
  "leftHand", "rightHand", "leftFoot", "rightFoot"
], "the body is divided into head, neck, torso, paired legs, arms, hands and feet");
assert.equal(new Set(BODY_PARTS.map((part) => part.key)).size, BODY_PARTS.length, "body part keys are unique");
for (const part of BODY_PARTS) {
  assert.ok(part.label, `${part.key} has a label`);
  assert.ok(["head", "neck", "torso", "leg", "arm", "hand", "foot"].includes(part.kind), `${part.key} has a known kind`);
  assert.ok(["center", "left", "right"].includes(part.side), `${part.key} has a known side`);
  assert.ok(part.parent === null || BODY_PARTS.some((other) => other.key === part.parent),
    `${part.key} parent is a body part or null`);
}

const PERSONALITIES = CharacterData.personalities;
const AXES = CharacterData.behaviorAxes;
const RELATIONS = CharacterData.relations;
assert.equal(RELATIONS.bands.length, 6, "relation bands are defined");
assert.ok(RELATIONS.types.some((type) => type.key === "neutral"), "a default relation type exists");
assert.equal(CharacterData.levels.default, 1);
assert.equal(PERSONALITIES.length, 30, "30 NPC personality archetypes are defined");
assert.equal(new Set(PERSONALITIES.map((profile) => profile.id)).size, 30, "personality ids are unique");
assert.equal(new Set(PERSONALITIES.map((profile) => profile.name)).size, 30, "personality names are unique");
assert.ok(Array.isArray(AXES) && AXES.length > 0, "behavior axes are defined");

for (const profile of PERSONALITIES) {
  assert.equal(profile.traits.length, 5, `${profile.id} has five traits`);
  assert.equal(new Set(profile.traits).size, 5, `${profile.id} traits are unique`);
  for (const trait of profile.traits) {
    assert.ok(CharacterData.traits.includes(trait), `${profile.id} trait ${trait} is in the trait pool`);
  }
  for (const [a, b] of CharacterData.opposites) {
    assert.ok(!(profile.traits.includes(a) && profile.traits.includes(b)),
      `${profile.id} does not combine ${a} and ${b}`);
  }
  for (const axis of AXES) {
    const value = profile.behavior[axis.key];
    assert.ok(Number.isInteger(value) && value >= 0 && value <= 100,
      `${profile.id} ${axis.key} is an integer 0-100`);
  }
}

function assertStats(stats, label) {
  assert.ok(stats && typeof stats === "object", `${label} has a stats block`);
  for (const def of STAT_DEFS) {
    const value = stats[def.key];
    assert.ok(Number.isInteger(value), `${label} ${def.key} is an integer`);
    if (def.kind === "spendable") {
      assert.ok(value >= def.min && value <= def.max, `${label} ${def.key} is in range`);
    } else if (def.kind === "resource") {
      assert.ok(value >= 0 && value <= stats.hpMax, `${label} ${def.key} is inside Max HP`);
    } else {
      assert.ok(value >= def.min, `${label} ${def.key} is at or above its minimum`);
    }
  }
  assert.equal(stats.hpMax, 100 + stats.hp * 10, `${label} Max HP follows base 100 + HP x 10`);
}

function assertSkills(character, label) {
  for (const def of CharacterStats.skills) {
    const value = character.skills[def.key];
    assert.ok(Number.isInteger(value), `${label} skill ${def.key} is an integer`);
    assert.ok(value >= 0 && value <= 100, `${label} skill ${def.key} is 0-100`);
    assert.ok(CharacterStats.skillTier(value).label, `${label} skill ${def.key} resolves a tier`);
  }
  for (const def of CharacterStats.hiddenDefs) {
    assert.ok(Number.isInteger(character.hiddenStats[def.key]), `${label} hidden stat ${def.key} is an integer`);
  }
  assert.ok(character.hiddenStats.corruption !== undefined, `${label} NPCs carry corruption`);
}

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

function makeEngine(seed) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const characters = createCharactersModule();
  engine.register(characters);
  return { engine, characters };
}

(async () => {
  const { engine, characters } = makeEngine(4242);
  assert.equal(engine.generators.size, 0, "characters registers no tick generators");
  assert.deepEqual(engine.state.modules.characters, { nextId: 1, named: {}, temp: {} });

  const spawnedEvents = [];
  engine.on("event:character:spawned", (event) => spawnedEvents.push(event));

  const first = characters.spawn();
  engine.flush();
  assert.equal(first.id, "npc_0001");
  assert.equal(spawnedEvents.length, 1);
  assert.equal(spawnedEvents[0].data.id, first.id);
  assert.equal(first.traits.length, 5, "personality traits are still generated");
  assert.equal(new Set(first.traits).size, 5, "traits are unique");
  const firstProfile = PERSONALITIES.find((profile) => profile.id === first.personality.id);
  assert.ok(firstProfile, "the NPC stores a known personality id");
  assert.equal(first.personality.name, firstProfile.name);
  assert.deepEqual(first.traits, firstProfile.traits, "traits come from the personality archetype");
  for (const axis of AXES) {
    assert.ok(Number.isInteger(first.behavior[axis.key]), `NPC behavior has ${axis.key}`);
    assert.ok(first.behavior[axis.key] >= 0 && first.behavior[axis.key] <= 100,
      `NPC behavior ${axis.key} is in range`);
  }
  assertStats(first.stats, "NPC");
  assertSkills(first, "NPC");
  assertBody(first.body, "NPC");
  assert.equal(first.stats.armor, 0, "armor starts at 0");
  assert.equal(first.stats.hpCurrent, first.stats.hpMax, "NPCs start at full health");
  assert.ok(first.race === "human", "NPCs default to the human race");
  assert.ok(first.archetype && CharacterStats.archetypeFor(first.archetype.key), "NPCs store a known stat archetype");
  assert.deepEqual(first.relation, { value: 0, type: "neutral" }, "NPCs start with a neutral relation");
  assert.equal(first.level, 1, "NPCs start at level 1");
  assert.equal(spawnedEvents[0].data.level, 1);
  assert.deepEqual(spawnedEvents[0].data.relation, { value: 0, type: "neutral" });
  assert.ok(JSON.stringify(first).length > 0, "NPC state is JSON-safe");

  const second = characters.spawn();
  engine.flush();
  assert.equal(second.id, "npc_0002");
  assert.equal(engine.state.modules.characters.nextId, 3);
  assertStats(second.stats, "second NPC");
  assertBody(second.body, "second NPC");

  // A leveled NPC spends (level - 1) * 3 points through its archetype weights.
  const veteran = characters.spawn(0, { level: 6, archetype: "knight" });
  engine.flush();
  assert.equal(veteran.level, 6);
  assert.equal(veteran.statPointsSpent, 15, "level 6 has 15 spent points");
  const spent = CharacterStats.spendableKeys.reduce((sum, key) => sum + (veteran.stats[key] - 5), 0);
  assert.equal(spent, 15, "the archetype spends the whole budget");
  assert.ok(veteran.stats.str > 5 && veteran.stats.hp > 5, "a knight grows STR and HP");
  assert.equal(veteran.stats.armor, 0, "level points never buy Armor");

  const lord = characters.spawn(0, { level: 8, archetype: "scheming_lord" });
  engine.flush();
  assert.equal(lord.statPointsSpent, 21);
  assert.ok(lord.stats.int > 5 && lord.stats.cun > 5 && lord.stats.cha > 5, "a scheming lord grows INT, CUN and CHA");
  assert.ok(lord.stats.int >= lord.stats.str, "the lord's focus outgrows STR");

  // Combat damage is applied to the NPC named by the event.
  const hpBeforeCombat = second.stats.hpCurrent;
  engine.fire({ type: "combat:damage", data: { targetId: second.id, amount: 5 } });
  engine.flush();
  assert.equal(second.stats.hpCurrent, hpBeforeCombat - 5, "combat:damage lowers NPC current HP");
  engine.fire({ type: "combat:damage", data: { targetId: second.id, amount: 500 } });
  engine.flush();
  assert.equal(second.stats.hpCurrent, 0, "NPC HP clamps at zero");

  // Same seed and same calls produce the same character, including stats.
  const replay = makeEngine(4242);
  const replayFirst = replay.characters.spawn();
  replay.engine.flush();
  assert.deepEqual(replayFirst, first, "generation is deterministic for a seed");

  // Saving moves the NPC out of Temporary Spawn; clearing removes the rest.
  characters.save(first.id);
  engine.flush();
  assert.equal(engine.state.modules.characters.named[first.id], first);
  assert.equal(engine.state.modules.characters.temp[first.id], undefined);

  const third = characters.spawn();
  engine.flush();
  const cleared = [];
  engine.on("event:character:tempCleared", (event) => cleared.push(event));
  characters.clearTemp();
  engine.flush();
  assert.deepEqual(engine.state.modules.characters.temp, {});
  assert.deepEqual(cleared.at(-1).data.ids, [second.id, veteran.id, lord.id, third.id]);

  // Reset keeps one subscription and clears the slice.
  const beforeReset = spawnedEvents.length;
  engine.reset(777);
  assert.deepEqual(engine.state.modules.characters, { nextId: 1, named: {}, temp: {} });
  const afterReset = characters.spawn();
  engine.flush();
  assert.equal(spawnedEvents.length, beforeReset + 1, "spawn subscription is not duplicated");
  assert.equal(afterReset.id, "npc_0001");
  assertStats(afterReset.stats, "NPC after reset");
  assertBody(afterReset.body, "NPC after reset");

  // Legacy NPCs without stats get deterministic defaults on load.
  const legacySave = JSON.parse(engine.serialize());
  const legacyNamed = legacySave.modules.characters.named;
  const legacyTemp = legacySave.modules.characters.temp;
  const oldNpc = { ...Object.values(legacyTemp)[0] };
  oldNpc.stats = {
    hp: 80, hpMax: 100, stamina: 60, mana: 40, armor: 8,
    strength: 12, war: 9, diplomacy: 7, personalCombat: 11,
    moneyManagement: 3, intrigue: 4, intelligence: 15
  };
  oldNpc.level = 5;
  oldNpc.archetype = { key: "bandit", label: "Bandit" };
  delete oldNpc.skills;
  delete oldNpc.hiddenStats;
  legacyNamed.npc_9001 = oldNpc;
  legacyTemp.npc_9002 = {
    ...oldNpc, id: "npc_9002", name: "Old Timer",
    body: { parts: { head: { status: "scarred" } } }
  };

  const loaded = makeEngine(123);
  loaded.engine.load(legacySave);
  const migrated = loaded.engine.state.modules.characters.named.npc_9001;
  assertStats(migrated.stats, "legacy NPC");
  assertSkills(migrated, "legacy NPC");
  assertBody(migrated.body, "legacy NPC");
  assert.equal(migrated.stats.hpCurrent, 80, "old current HP becomes the resource HP");
  assert.equal(migrated.stats.str, 14, "old Strength maps to STR, then the level points apply");
  assert.equal(migrated.stats.int, 15, "old Intelligence maps to INT");
  assert.equal(migrated.stats.cun, 8, "old Intrigue maps to CUN plus the bandit allocation");
  assert.equal(migrated.stats.cha, 7, "old Diplomacy maps to CHA");
  assert.equal(migrated.stats.armor, 8, "old armor is carried into equippedArmor");
  assert.equal(migrated.stats.hpMax, 150, "Max HP is derived from the race plus HP points");
  assert.equal(migrated.level, 5, "the saved level survives");
  assert.equal(migrated.statPointsSpent, 12, "legacy levels allocate their 3 points per level");
  assert.equal(migrated.archetype.key, "bandit", "the saved archetype drives the allocation");
  assert.equal(migrated.stats.stamina, undefined, "removed stats are not kept");
  assert.equal(migrated.stats.mana, undefined, "removed stats are not kept");
  assert.equal(migrated.traits.length, 5, "legacy personality traits survive");
  assert.ok(migrated.personality && migrated.personality.id, "legacy NPCs get a personality archetype");
  assert.ok(PERSONALITIES.some((profile) => profile.id === migrated.personality.id),
    "the migrated personality id is known");
  for (const axis of AXES) {
    assert.ok(Number.isInteger(migrated.behavior[axis.key]), `legacy NPC behavior has ${axis.key}`);
  }
  assert.deepEqual(migrated.relation, { value: 0, type: "neutral" }, "legacy NPCs get the default relation");

  const partialBody = loaded.engine.state.modules.characters.temp.npc_9002;
  assertBody(partialBody.body, "partial-body NPC", { head: "scarred" });
  assert.equal(partialBody.body.parts.head.status, "scarred", "a saved part status survives migration");

  for (const file of ["../characters/characters.js", "../characters/mainCharacter.js", "../characters/statsData.js"]) {
    const text = require("node:fs").readFileSync(require("node:path").join(__dirname, file), "utf8");
    assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
  }

  console.log("characters test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
