/* Node tests for beast taming. Run: node test/taming.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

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
require("../taming/data.js");
require("../taming/taming.js");

function buildEngine(seed = 20261212) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const characters = createCharactersModule();
  const items = createItemsModule();
  const taming = createTamingModule();
  engine.register(main);
  engine.register(characters);
  engine.register(items);
  engine.register(taming);
  const character = main.save({ name: "Beast Tester", gender: "female", age: 27 });
  engine.flush();
  return { engine, main, characters, items, taming, character };
}

function spawnBeast(world, overrides = {}) {
  const before = new Set(Object.keys(world.engine.state.modules.characters.temp));
  world.characters.spawn(0, {
    source: "mob", name: "Grey Wolf", race: "wolf", species: "wolf",
    nature: "beast", tameable: true, tameDifficulty: 12, level: 1,
    locationId: "loc_test", ...overrides
  });
  world.engine.flush();
  return Object.keys(world.engine.state.modules.characters.temp).find((id) => !before.has(id));
}

// ----- nature split ---------------------------------------------------------
{
  const world = buildEngine(1);
  const orc = spawnBeast(world, { name: "Orc Raider", race: "orc", species: "orc", nature: "race", tameable: false, tameDifficulty: 0 });
  assert.equal(world.taming.canTame(orc).ok, false);
  assert.equal(world.taming.canTame(orc).reason, "race", "intelligent races cannot be tamed");

  const wolf = spawnBeast(world);
  assert.equal(world.taming.canTame(wolf).reason, "hp", "a healthy beast is not ready to tame");
  world.engine.state.modules.characters.temp[wolf].stats.hpCurrent = 1;
  const check = world.taming.canTame(wolf);
  assert.equal(check.ok, true, "a wounded beast can be calmed");
  assert.ok(check.chance >= 5 && check.chance <= 95, "the tame chance is bounded");
}

// ----- success, companion state and feeding --------------------------------
{
  const world = buildEngine(2);
  const wolf = spawnBeast(world);
  world.engine.state.modules.characters.temp[wolf].stats.hpCurrent = 1;
  world.items.add("bait", 2, "test");
  world.engine.rng.next = () => 0;
  const result = world.taming.tame(wolf);
  world.engine.flush();
  assert.equal(result.success, true, "a low roll tames the beast");
  assert.equal(world.engine.state.modules.characters.temp[wolf], undefined, "the wild spawn is removed");
  const companions = world.taming.companions();
  assert.equal(companions.length, 1);
  assert.equal(companions[0].species, "wolf");
  assert.equal(world.taming.active().id, wolf, "the first beast becomes active");
  assert.equal(world.taming.companionBonus(), 1, "a guard beast grants armor");

  const bondBefore = world.taming.companions()[0].bond;
  world.items.add("meat", 1, "test");
  const fed = world.taming.feed(wolf);
  world.engine.flush();
  assert.equal(fed.ok, true, "feeding works");
  assert.equal(world.items.count("meat"), 0, "feeding consumes meat");
  assert.ok(world.taming.companions()[0].bond > bondBefore, "feeding raises bond");

  world.taming.train(wolf, "guard");
  world.engine.flush();
  assert.ok(world.taming.companions()[0].tricks.includes("guard"), "training teaches a trick");

  const saved = world.engine.serialize();
  const other = buildEngine(3);
  other.engine.load(saved);
  other.engine.flush();
  assert.equal(other.taming.companions().length, 1, "companions survive save/load");
  assert.equal(other.taming.active().id, wolf, "the active companion survives save/load");
}

// ----- mob traits shape taming ---------------------------------------------
{
  const world = buildEngine(6);
  const loyal = spawnBeast(world, { name: "Loyal Wolf" });
  const stubborn = spawnBeast(world, { name: "Stubborn Boar", race: "boar", species: "boar" });
  const loyalBeast = world.engine.state.modules.characters.temp[loyal];
  const stubbornBeast = world.engine.state.modules.characters.temp[stubborn];
  loyalBeast.traits = ["Loyal"];
  stubbornBeast.traits = ["Stubborn"];
  loyalBeast.stats.hpCurrent = 1;
  stubbornBeast.stats.hpCurrent = 1;
  const loyalCheck = world.taming.canTame(loyal);
  const stubbornCheck = world.taming.canTame(stubborn);
  assert.ok(loyalCheck.chance > stubbornCheck.chance, "loyalty improves the tame chance; stubbornness lowers it");
  assert.deepEqual(loyalCheck.traits, ["Loyal"]);
  assert.ok(loyalCheck.trainBond < stubbornCheck.trainBond, "loyal beasts train at a lower bond");

  world.engine.rng.next = () => 0;
  const tamedLoyal = world.taming.tame(loyal);
  const tamedStubborn = world.taming.tame(stubborn);
  world.engine.flush();
  assert.equal(tamedLoyal.success, true);
  assert.equal(tamedStubborn.success, true);
  const loyalCompanion = world.taming.companions().find((entry) => entry.id === loyal);
  const stubbornCompanion = world.taming.companions().find((entry) => entry.id === stubborn);
  assert.deepEqual(loyalCompanion.traits, ["Loyal"], "tamed companions keep their mob traits");
  assert.ok(loyalCompanion.bond > 45, "loyal beasts start with a stronger bond");
  assert.ok(stubbornCompanion.loyalty >= 50, "stubborn beasts are still loyal once tamed");

  loyalCompanion.bond = 35;
  stubbornCompanion.bond = 35;
  world.engine.state.modules.taming.companions[loyal].bond = 35;
  world.engine.state.modules.taming.companions[stubborn].bond = 35;
  const trainLoyal = world.taming.train(loyal, "stay");
  const trainStubborn = world.taming.train(stubborn, "stay");
  assert.equal(trainLoyal.ok, true, "a loyal beast trains at bond 35");
  assert.equal(trainStubborn.ok, false, "a stubborn beast needs a higher bond");
  assert.equal(trainStubborn.reason, "bond");
}

// ----- non-combat taming ------------------------------------------------
{
  const world = buildEngine(7);
  const wolf = spawnBeast(world);
  const healthy = world.taming.canTame(wolf);
  assert.equal(healthy.reason, "hp", "combat taming still needs a wounded target");
  const calm = world.taming.canTame(wolf, { noncombat: true });
  assert.equal(world.taming.tame(wolf, { method: "noncombat", noncombat: true }).reason, "class", "Beast Tamer is required");
  assert.equal(calm.ok, true, "non-combat taming can approach a healthy beast");
  assert.equal(calm.noncombat, true);
  assert.ok(calm.chance >= 5 && calm.chance <= 95);
  world.engine.state.modules.characters.temp[wolf].stats.hpCurrent = 1;
  const combat = world.taming.canTame(wolf);
  assert.ok(calm.chance < combat.chance, "non-combat approach is harder than a wounded combat tame");
  world.engine.rng.next = () => 0;
  const result = world.taming.tame(wolf, { method: "noncombat", noncombat: true, classAllowed: true });
  world.engine.flush();
  assert.equal(result.success, true);
  assert.equal(world.engine.state.modules.taming.lastResult.method, "noncombat");
}

// ----- failure and cooldown ------------------------------------------------
{
  const world = buildEngine(4);
  const wolf = spawnBeast(world);
  world.engine.state.modules.characters.temp[wolf].stats.hpCurrent = 1;
  world.engine.rng.next = () => 0.99;
  const result = world.taming.tame(wolf);
  world.engine.flush();
  assert.equal(result.success, false, "a high roll fails");
  assert.equal(world.taming.companions().length, 0);
  const retry = world.taming.canTame(wolf);
  assert.equal(retry.ok, false);
  assert.equal(retry.reason, "cooldown", "a failed attempt starts a cooldown");
}

// ----- release and stable --------------------------------------------------
{
  const world = buildEngine(5);
  const wolf = spawnBeast(world);
  world.engine.state.modules.characters.temp[wolf].stats.hpCurrent = 1;
  world.engine.rng.next = () => 0;
  world.taming.tame(wolf);
  world.engine.flush();
  world.taming.stable(wolf);
  assert.equal(world.taming.active(), null, "a stabled beast is not active");
  world.taming.setActive(wolf);
  assert.equal(world.taming.active().id, wolf);
  world.taming.release(wolf);
  world.engine.flush();
  assert.equal(world.taming.companions().length, 0, "releasing removes the companion");
}

for (const file of ["../taming/taming.js", "../taming/data.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("taming test passed");
