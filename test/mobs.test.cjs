/* Tests for the beast / intelligent-race split in generated details.
   Run: node test/mobs.test.cjs */
const assert = require("node:assert/strict");
const { build } = require("./world-harness.cjs");

const MOB_IDS = new Set((CharacterData.mobPersonalities || []).map((profile) => profile.id));
const MOB_TRAITS = new Set((CharacterData.mobPersonalities || []).flatMap((profile) => profile.traits));
const MOB_AXES = new Set(CharacterData.mobBehaviorAxes || []);

function spawn(world, options) {
  const npc = world.characters.spawn(0, {
    source: "mob", locationId: "loc_wood", level: 2, ...options
  });
  world.engine.flush();
  return npc;
}

// ----- animals get animal details ------------------------------------------
{
  const world = build({ seed: 601 });
  const boar = spawn(world, { name: "Wild Boar", role: "Wild Boar", race: "boar", species: "boar", nature: "beast", tameable: true });
  assert.equal(boar.nature, "beast");
  assert.ok(boar.age >= 1 && boar.age <= 8, `a boar age is animal-scale, got ${boar.age}`);
  assert.ok(MOB_IDS.has(boar.personality.id), "a beast uses a mob personality");
  assert.ok(boar.traits.length >= 1 && boar.traits.length <= 2, "a beast has a short trait list");
  for (const trait of boar.traits) assert.ok(MOB_TRAITS.has(trait), `${trait} is a mob trait`);
  assert.equal(boar.traits.includes("Kind"), false);
  assert.equal(boar.traits.includes("Cruel"), false);
  for (const axis of Object.keys(boar.behavior)) assert.ok(MOB_AXES.has(axis), `beast behavior uses only ${axis}`);

  const wolf = spawn(world, { name: "Grey Wolf", role: "Grey Wolf", race: "wolf", species: "wolf", nature: "beast" });
  assert.ok(wolf.age >= 1 && wolf.age <= 10, `a wolf age is animal-scale, got ${wolf.age}`);
  assert.ok(MOB_TRAITS.has(wolf.traits[0]));

  // A beast race with no explicit nature is still recognised as a beast.
  const spider = spawn(world, { name: "Giant Spider", role: "Giant Spider", race: "giant_spider", species: "giant_spider" });
  assert.equal(spider.nature, "beast");
  assert.ok(spider.age >= 1 && spider.age <= 5);
}

// ----- intelligent races keep people details --------------------------------
{
  const world = build({ seed: 602 });
  const goblin = spawn(world, { name: "Goblin Raider", role: "Goblin Raider", race: "goblin", species: "goblin", nature: "race" });
  assert.equal(goblin.nature, "race");
  assert.ok(goblin.age >= CharacterData.ageRange[0] && goblin.age <= CharacterData.ageRange[1]);
  assert.equal(MOB_IDS.has(goblin.personality.id), false, "intelligent races use the people personality list");
  assert.equal(goblin.traits.length, 5);
}

// ----- old saves are repaired ----------------------------------------------
{
  const world = build({ seed: 603 });
  const boar = spawn(world, { name: "Old Boar", role: "Old Boar", race: "boar", species: "boar", nature: "beast" });
  boar.age = 53;
  boar.traits = ["Kind", "Cruel", "Loyal"];
  boar.personality = { id: "kind_healer", name: "Kind Healer" };
  const saved = world.engine.serialize();

  const loaded = build({ seed: 604 });
  loaded.engine.load(saved);
  loaded.engine.flush();
  const repaired = loaded.engine.state.modules.characters.temp[boar.id];
  assert.ok(repaired, "the boar survives save/load");
  assert.ok(repaired.age >= 1 && repaired.age <= 8, `the loaded boar age is clamped, got ${repaired.age}`);
  assert.ok(MOB_IDS.has(repaired.personality.id), "the loaded boar gets a mob personality");
  assert.ok(repaired.traits.every((trait) => MOB_TRAITS.has(trait)), "human traits are replaced on a beast");
  for (const axis of Object.keys(repaired.behavior)) assert.ok(MOB_AXES.has(axis), "loaded beast behavior is simplified");
}

console.log("mobs test passed");
