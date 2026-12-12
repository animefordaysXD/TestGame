/* Node tests for crime classification, detection, attribution, capture, fines and jail.
   Run: node test/crime.test.cjs */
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
require("../crime/data.js");
require("../crime/crime.js");

function build(seed = 3301) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const characters = createCharactersModule();
  const main = createMainCharacterModule();
  const crime = createCrimeModule();
  engine.register(characters);
  engine.register(main);
  engine.register(crime);
  const player = main.save({ name: "Crime Tester", gender: "female", age: 24 });
  engine.flush();
  return { engine, characters, main, crime, player };
}

// 1. Actions carry their own classification and severity.
{
  const world = build();
  const theft = world.crime.commit("theft", { witnessed: false, siteKey: "greywatch_market", locationId: "loc_market" });
  const murder = world.crime.commit("murder", { witnessed: true, witnessCount: 2, siteKey: "greywatch_market", locationId: "loc_market" });
  assert.equal(theft.action, "theft");
  assert.equal(theft.criminal, true);
  assert.equal(theft.severity, 1);
  assert.equal(murder.severity, 5);
  assert.ok(murder.fine > theft.fine && murder.minutes > theft.minutes, "severity drives the sentence");
  assert.equal(murder.jurisdiction, "town", "the market has a town authority");
}

// 2. Detection, reporting and attribution are separate stages.
{
  const world = build();
  const unwitnessed = world.crime.commit("assault", { witnessed: false, siteKey: "whispering_wood", locationId: "loc_wood" });
  assert.equal(unwitnessed.witnessed, false);
  assert.equal(unwitnessed.reported, false);
  assert.equal(unwitnessed.known, false, "an unseen crime is not attributed to the player");

  const witnessed = world.crime.commit("assault", { witnessed: true, witnessCount: 3, siteKey: "whispering_wood", locationId: "loc_wood" });
  assert.equal(witnessed.witnessed, true);
  assert.equal(witnessed.reported, false, "no authority is present in the wilderness to receive a report");
  assert.equal(witnessed.known, false);
  assert.equal(world.crime.authoritiesAware(), false);

  const town = world.crime.commit("assault", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  assert.equal(town.reported, true);
  assert.equal(town.known, true);
  assert.equal(world.crime.authoritiesAware(), true);
}

// 2b. The witness check can find real temporary NPCs, not only explicit test data.
{
  const world = build(3311);
  const witness = world.characters.spawn(0, {
    source: "populace", role: "Villager", archetype: "peasant",
    locationId: "loc_village", level: 1
  });
  world.engine.flush();
  const seen = world.crime.commit("assault", { siteKey: "greywatch_village", locationId: "loc_village" });
  assert.equal(seen.witnessed, true, "a living NPC at the site witnesses the assault");
  assert.equal(seen.witnessCount, 1);
  assert.equal(seen.reported, true);
  assert.equal(seen.known, true);
  world.characters.clearTemp();
  world.engine.flush();
  const unseen = world.crime.commit("theft", { siteKey: "greywatch_village", locationId: "loc_village" });
  assert.equal(unseen.witnessed, false, "clearing the only witness removes detection");
  assert.equal(unseen.known, false);
}

// 3. Guards capture a defeated player for crimes they know about.
{
  const world = build();
  world.crime.commit("murder", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  world.main.setDefeat("captured", { cause: "The Watchman", captor: "Watchman" });
  world.engine.flush();
  assert.equal(world.main.state(), "captured");
  assert.equal(world.crime.jailed(), true, "capture puts the player in jail");
  const jail = world.crime.jail();
  assert.ok(jail.crimes.some((entry) => entry.action === "murder"), "the known crime is on the jail sheet");
  assert.ok(jail.sentenceMinutes > 0 && jail.fine > 0);
}

// 4. Sentences scale with crime severity.
{
  const small = build(3302);
  small.crime.commit("theft", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  small.crime.jailPlayer({ reason: "Petty theft" });
  const smallJail = small.crime.jail();

  const large = build(3303);
  large.crime.commit("murder", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  large.crime.jailPlayer({ reason: "Murder" });
  const largeJail = large.crime.jail();

  assert.ok(largeJail.fine > smallJail.fine, "a murder fine exceeds a theft fine");
  assert.ok(largeJail.sentenceMinutes > smallJail.sentenceMinutes, "a murder sentence exceeds a theft sentence");
}

// 5. Paying a sufficient fine releases the player; insufficient funds do not.
{
  const world = build(3304);
  world.crime.commit("murder", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  world.crime.jailPlayer({ reason: "Murder" });
  const fine = world.crime.jail().fine;
  const broke = world.crime.payFine();
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, "gold");
  assert.equal(world.crime.jailed(), true, "the player stays jailed without the fine");
  world.main.addGold(fine + 5, "test");
  const paid = world.crime.payFine();
  assert.equal(paid.ok, true);
  assert.equal(world.crime.jailed(), false);
  assert.equal(world.main.state(), "alive");
  assert.equal(world.crime.knownCrimes().length, 0, "the resolved charge leaves the active record");
}

// 6. Serving time and labour reduce the sentence and release the player.
{
  const world = build(3305);
  world.crime.commit("assault", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  world.crime.jailPlayer({ reason: "Assault" });
  const start = world.crime.jail().sentenceMinutes;
  const first = world.crime.serveTime(20);
  assert.equal(first.ok, true);
  assert.equal(world.crime.jail().servedMinutes, 20);
  const second = world.crime.serveTime(9999);
  assert.equal(second.released, true);
  assert.equal(world.crime.jailed(), false, "a completed sentence releases the player");
  assert.ok(start >= 20);
}

{
  const world = build(3306);
  world.crime.commit("murder", { witnessed: true, witnessCount: 2, siteKey: "greywatch_village", locationId: "loc_village" });
  world.crime.jailPlayer({ reason: "Murder" });
  const before = world.crime.jail().servedMinutes;
  const result = world.crime.labor();
  assert.equal(result.ok, true);
  assert.ok(world.crime.jail().servedMinutes > before, "labour reduces the remaining sentence");
  assert.ok(world.crime.jail().servedMinutes <= world.crime.jail().sentenceMinutes);
}

// 7. A guard can hold a troublemaker even without a formal charge.
{
  const world = build(3307);
  world.crime.jailPlayer({ reason: "Brawling in the street" });
  const jail = world.crime.jail();
  assert.equal(world.crime.jailed(), true);
  assert.ok(jail.crimes.length >= 1, "a disturbance charge is recorded");
  assert.ok(jail.sentenceMinutes >= 10);
}

console.log("crime test passed");
