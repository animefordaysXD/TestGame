/* Node tests for the town module: gold, room rental, sleep, dialogue and quests.
   Run: node test/town.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/data.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../characters/characters.js");
require("../locations/data.js");
require("../locations/locations.js");
require("../map/data.js");
require("../map/map.js");
require("../town/data.js");
require("../town/town.js");
require("../survival/data.js");
require("../survival/survival.js");
require("../items/data.js");
require("../items/items.js");

const sites = MapData.world.locations;
const siteKeys = new Set(sites.map((site) => site.key));

// The locations module fetches event JSON relative to the project root.
global.fetch = async (url) => {
  const text = await fs.promises.readFile(path.join(__dirname, "..", url), "utf8");
  return { ok: true, status: 200, json: async () => JSON.parse(text) };
};

// ----- content sanity -------------------------------------------------------------------
assert.ok(TownData.venues.length >= 3, "the town has a tavern, guild and backstreets");
assert.ok(TownData.npcs.length >= 3, "several townsfolk have dialogue");
assert.ok(TownData.quests.length >= 2, "at least two quests are offered");
const npcIds = new Set(TownData.npcs.map((npc) => npc.id));
for (const venue of TownData.venues) {
  assert.ok(siteKeys.has(venue.site), `${venue.key} points at a real map site`);
  for (const id of venue.npcs) assert.ok(npcIds.has(id), `${venue.key} lists a known NPC`);
  for (const id of venue.quests) assert.ok(TownData.quests.some((quest) => quest.id === id), `${venue.key} lists a known quest`);
  for (const id of venue.services) assert.ok(TownData.services[id], `${venue.key} lists a known service`);
}
for (const npc of TownData.npcs) {
  assert.ok(npc.greeting && npc.topics.length, `${npc.id} has a greeting and topics`);
  assert.ok(siteKeys.has(npc.site), `${npc.id} stands at a real site`);
}
for (const quest of TownData.quests) {
  assert.ok(siteKeys.has(quest.site), `${quest.id} is turned in at a real site`);
  assert.ok(npcIds.has(quest.giver), `${quest.id} has a known giver`);
  assert.ok(quest.objectives.length, `${quest.id} has objectives`);
  for (const objective of quest.objectives) {
    assert.ok(["kill", "visit", "talk", "item"].includes(objective.type));
    if (objective.type === "item") assert.ok(objective.item, `${quest.id} item objective names an item`);
  }
  if (quest.rewards.skill) {
    assert.ok(CharacterStats.skills.some((skill) => skill.key === quest.rewards.skill.key),
      `${quest.id} rewards a real skill`);
  }
}

function buildEngine(seed = 20261201) {
  const engine = new Engine({ startDate: "1000-01-01T06:00:00Z", tickMinutes: 10, seed });
  const main = createMainCharacterModule();
  const characters = createCharactersModule();
  const locations = createLocationsModule();
  const map = createMapModule();
  const town = createTownModule();
  engine.register(main);
  engine.register(characters);
  engine.register(locations);
  engine.register(map);
  engine.register(town);
  engine.register(createSurvivalModule());
  engine.register(createItemsModule());
  engine.fire({ type: "map:load" });
  engine.flush();
  const character = main.save({ name: "Town Tester", gender: "female", age: 26 });
  engine.flush();
  return { engine, main, characters, locations, map, town, character };
}

async function visit(world, siteKey) {
  const id = world.engine.state.modules.map.sites[siteKey];
  assert.ok(id, `the map knows ${siteKey}`);
  await world.locations.visit(id);
  world.engine.flush();
}

(async () => {
  // ----- gold ------------------------------------------------------------------------
  {
    const world = buildEngine();
    assert.equal(world.character.gold, 25, "a new character starts with 25 gold");
    const events = [];
    world.engine.on("event:mainCharacter:goldChanged", (e) => events.push(e));
    world.main.addGold(5, "test");
    world.engine.flush();
    assert.equal(world.character.gold, 30);
    assert.equal(events.length, 1);
    assert.equal(events[0].data.amount, 5);
    assert.equal(world.main.spendGold(12, "test"), true);
    world.engine.flush();
    assert.equal(world.character.gold, 18);
    assert.equal(world.main.spendGold(999, "test"), false, "you cannot spend gold you do not have");
    world.engine.flush();
    assert.equal(world.character.gold, 18);
  }

  // ----- rent a room and sleep -------------------------------------------------------
  {
    const world = buildEngine(100);
    await visit(world, "broken_wheel");
    assert.equal(world.town.venueView("broken_wheel").name, "The Broken Wheel");
    world.character.stats.hpCurrent = 40;
    const minutesBefore = world.engine.now.minutes;
    const rented = [];
    world.engine.on("event:town:roomRented", (e) => rented.push(e));
    const rent = world.town.service("broken_wheel", "rent_room");
    world.engine.flush();
    assert.equal(rent.ok, true);
    assert.equal(world.character.gold, 15, "a room costs 10 gold");
    assert.equal(world.town.roomRented(), true);
    assert.equal(rented.length, 1);

    const slept = [];
    world.engine.on("event:town:slept", (e) => slept.push(e));
    const info = world.town.sleepOptions("broken_wheel");
    assert.equal(info.ok, true);
    assert.equal(info.maxUntilHour, 8, "tavern sleep is capped at 8:00 AM");
    assert.equal(info.maxHours, 2, "at 06:00 only two hours remain");
    world.character.body.blood = 40;
    const sleep = world.town.service("broken_wheel", "sleep", 0, { hours: 8 });
    world.engine.flush();
    assert.equal(sleep.ok, true);
    assert.equal(sleep.hours, 2, "a requested 8 hours is capped to the tavern limit");
    assert.equal(world.town.roomRented(), false, "sleeping uses the room");
    assert.ok(world.character.stats.hpCurrent > 40, "sleep restores some HP");
    assert.ok(world.character.stats.hpCurrent <= world.character.stats.hpMax, "sleep never exceeds max HP");
    assert.ok(world.character.body.blood > 40, "sleep restores blood");
    assert.equal(world.engine.now.minutes - minutesBefore, 120, "sleeping stops at 8:00 AM");
    assert.equal(slept.length, 1);
    assert.equal(slept[0].data.hours, 2);
    assert.ok(slept[0].data.after > slept[0].data.before);
  }

  // ----- sleep duration, recovery and hunger/thirst scaling ---------------------------
  {
    const world = buildEngine(102);
    world.engine.state.time.startDate = "1000-01-01T22:00:00Z";
    world.engine.state.time.minutes = 0;
    await visit(world, "broken_wheel");
    world.town.service("broken_wheel", "rent_room");
    world.character.stats.hpCurrent = Math.max(1, Math.round(world.character.stats.hpMax * 0.25));
    CharacterBody.damagePart(world.character.body, "torso", 30);
    const torsoBeforeSleep = CharacterBody.partOf(world.character.body, "torso").hp;
    world.character.body.blood = 30;
    const hungerBefore = world.engine.state.modules.survival.hunger;
    const thirstBefore = world.engine.state.modules.survival.thirst;
    const before = world.engine.now.minutes;
    const slept = world.town.service("broken_wheel", "sleep", 0, { hours: 4 });
    world.engine.flush();
    assert.equal(slept.hours, 4);
    assert.equal(world.engine.now.minutes - before, 240, "four hours advance the clock by four hours");
    assert.ok(world.character.stats.hpCurrent > Math.round(world.character.stats.hpMax * 0.25), "sleep restores HP");
    assert.ok(CharacterBody.partOf(world.character.body, "torso").hp > torsoBeforeSleep, "sleep restores body-part health");
    assert.ok(world.character.body.blood > 30, "sleep restores blood");
    assert.ok(Math.abs((hungerBefore - world.engine.state.modules.survival.hunger) - 5) < 0.6, "four hours costs about five hunger");
    assert.ok(Math.abs((thirstBefore - world.engine.state.modules.survival.thirst) - 5) < 0.6, "four hours costs about five thirst");
    assert.equal(world.town.sleepOptions("broken_wheel").maxHours, 6, "after four hours of sleep, six hours remain until 08:00");
  }

  {
    const world = buildEngine(103);
    world.engine.state.time.startDate = "1000-01-01T22:00:00Z";
    world.engine.state.time.minutes = 0;
    await visit(world, "broken_wheel");
    world.town.service("broken_wheel", "rent_room");
    world.character.stats.hpCurrent = 1;
    world.character.body.blood = 1;
    const hungerBefore = world.engine.state.modules.survival.hunger;
    const thirstBefore = world.engine.state.modules.survival.thirst;
    const slept = world.town.service("broken_wheel", "sleep", 0, { hours: 8 });
    world.engine.flush();
    assert.equal(slept.hours, 8);
    assert.ok(world.character.stats.hpCurrent <= world.character.stats.hpMax, "eight hours never exceed max HP");
    assert.ok(world.character.body.blood <= 100, "blood never exceeds its maximum");
    assert.ok(Math.abs((hungerBefore - world.engine.state.modules.survival.hunger) - 10) < 0.6, "eight hours costs about ten hunger");
    assert.ok(Math.abs((thirstBefore - world.engine.state.modules.survival.thirst) - 10) < 0.6, "eight hours costs about ten thirst");
  }

  // ----- casino service emits an authoritative win -----------------------------------
  {
    const world = buildEngine(104);
    await visit(world, "broken_wheel");
    world.character.gold = 20;
    const wins = [];
    world.engine.on("event:casino:won", (e) => wins.push(e));
    const original = world.engine.rng.next;
    world.engine.rng.next = () => 0;
    const result = world.town.service("broken_wheel", "gamble");
    world.engine.rng.next = original;
    world.engine.flush();
    assert.equal(result.ok, true);
    assert.equal(result.win, true);
    assert.equal(result.payout, 30);
    assert.equal(world.character.gold, 40, "bet 10, win 30");
    assert.equal(wins.length, 1);
    assert.equal(wins[0].data.amount, 30);
  }

  // ----- no room, no sleep; no gold, no room -----------------------------------------
  {
    const world = buildEngine(101);
    await visit(world, "broken_wheel");
    const early = world.town.service("broken_wheel", "sleep");
    assert.equal(early.ok, false);
    assert.equal(early.reason, "no_room");

    world.character.gold = 5;
    const poor = world.town.service("broken_wheel", "rent_room");
    world.engine.flush();
    assert.equal(poor.ok, false);
    assert.equal(poor.reason, "gold");
    assert.equal(world.town.roomRented(), false);
    assert.equal(world.character.gold, 5, "a failed rent spends nothing");
  }

  // ----- backstreet trouble and the bandit bounty ------------------------------------
  {
    const world = buildEngine(202);
    await visit(world, "broken_wheel");
    const accepted = world.town.acceptQuest("bandit_bounty");
    world.engine.flush();
    assert.equal(accepted.status, "active");
    await visit(world, "greywatch_backstreets");

    const trouble = world.town.service("greywatch_backstreets", "look_for_trouble");
    world.engine.flush();
    assert.equal(trouble.ok, true);
    assert.ok(trouble.count >= 1, "at least one bandit appears");
    let enemies = world.town.enemiesFor("greywatch_backstreets");
    assert.ok(enemies.length >= 1, "the spawned bandits are tracked at the site");
    for (const enemy of enemies) {
      const npc = world.engine.state.modules.characters.temp[enemy.id];
      assert.ok(npc, "the bandit exists in Temporary Spawn");
      assert.equal(npc.source, "backstreets");
      assert.ok(npc.level >= 1 && npc.level <= 2, "backstreet bandits are weak");
      assert.equal(npc.archetype.key, "bandit");
    }

    let guard = 0;
    while (world.town.questView("bandit_bounty").status === "active" && guard++ < 6) {
      for (const enemy of world.town.enemiesFor("greywatch_backstreets")) {
        world.engine.fire({
          type: "combat:ended",
          data: { winnerId: "main", winnerName: "Town Tester", loserId: enemy.id, loserName: enemy.name, rounds: 2 }
        });
        world.engine.flush();
      }
      if (world.town.questView("bandit_bounty").status === "active") {
        world.town.service("greywatch_backstreets", "look_for_trouble");
        world.engine.flush();
      }
    }
    assert.equal(world.town.questView("bandit_bounty").status, "ready", "two kills finish the bounty");
    await visit(world, "broken_wheel");

    const goldBefore = world.character.gold;
    const skillBefore = world.character.skills.swords;
    const done = world.town.turnInQuest("bandit_bounty");
    world.engine.flush();
    assert.equal(done.status, "done");
    assert.equal(world.character.gold, goldBefore + 30, "the bounty pays 30 gold");
    assert.ok(world.character.skills.swords > skillBefore, "the bounty trains swords");
    assert.equal(world.town.activeQuests().some((quest) => quest.id === "bandit_bounty"), false);
  }

  // ----- dialogue and the cross-venue errand -----------------------------------------
  {
    const world = buildEngine(303);
    await visit(world, "greywatch_backstreets");
    world.town.acceptQuest("backstreet_rumour");
    world.engine.flush();

    const dialogue = world.town.talk("nell");
    world.engine.flush();
    assert.ok(dialogue && dialogue.name === "Nell");
    assert.ok(dialogue.options.length >= 2);
    const topic = world.town.topic("nell", "errand");
    world.engine.flush();
    assert.match(topic.text, /Garrick/);
    assert.equal(topic.questId, "backstreet_rumour");

    await visit(world, "hunters_guild");
    const garrick = world.town.talk("garrick");
    world.engine.flush();
    assert.ok(garrick && garrick.name === "Garrick Thorne");
    assert.equal(world.town.questView("backstreet_rumour").status, "active", "a greeting alone does not complete the errand");
    world.town.topic("garrick", "tunnels");
    world.engine.flush();
    assert.equal(world.town.questView("backstreet_rumour").status, "ready", "asking about the old tunnels completes the errand");

    await visit(world, "greywatch_backstreets");
    const goldBefore = world.character.gold;
    world.town.turnInQuest("backstreet_rumour");
    world.engine.flush();
    assert.equal(world.character.gold, goldBefore + 10);
  }

  // ----- save/load keeps the town state ----------------------------------------------
  {
    const world = buildEngine(404);
    await visit(world, "broken_wheel");
    world.town.service("broken_wheel", "rent_room");
    world.town.acceptQuest("bandit_bounty");
    await visit(world, "greywatch_backstreets");
    world.engine.flush();
    const saved = world.engine.serialize();
    const gold = world.character.gold;

    const other = buildEngine(505);
    other.engine.load(saved);
    other.engine.flush();
    const loadedCharacter = other.engine.state.modules.mainCharacter.character;
    assert.equal(loadedCharacter.gold, gold, "gold survives the save");
    assert.equal(other.town.roomRented(), true, "a rented room survives the save");
    assert.equal(other.town.questView("bandit_bounty").status, "active", "accepted quests survive the save");
    assert.equal(other.town.talkedTo("mara"), false);
  }

  // ----- living world: factions, relations and companions ----------------------------
  {
    const world = buildEngine(606);
    await visit(world, "hunters_guild");
    assert.equal(world.town.factionValue("guild"), 0, "faction standing starts neutral");
    const relationBefore = world.town.npcRelation("garrick");
    world.town.adjustNpcRelation("garrick", 50, "test");
    world.engine.flush();
    assert.equal(world.town.npcRelation("garrick"), relationBefore + 50, "NPC relations rise");
    assert.ok(world.town.npcActivity("garrick").activity, "NPCs have a visible activity");

    const firstRecruit = world.town.recruitCompanion("garrick");
    assert.equal(firstRecruit.ok, false, "town allies do not join on the first ask");
    assert.equal(firstRecruit.reason, "consider");
    assert.equal(world.town.recruitCompanion("garrick").reason, "cooldown", "asking again immediately is rejected");
    world.engine.state.modules.town.companionOffers.garrick.lastTick = world.engine.now.tick - 1000;
    const recruit = world.town.recruitCompanion("garrick");
    world.engine.flush();
    assert.equal(recruit.ok, true, "a trusted NPC can be recruited after considering");
    assert.equal(world.town.companionBonus(), 1, "a companion grants a small combat bonus");
    assert.ok(world.town.companions().some((companion) => companion.id === "garrick"));

    world.town.acceptQuest("hunters_trial");
    world.engine.flush();
    const woodId = world.engine.state.modules.map.sites.whispering_wood;
    for (const id of ["mob_a", "mob_b"]) {
      world.engine.fire({
        type: "character:spawned",
        data: { id, name: "Grey Wolf", source: "mob", locationId: woodId, level: 1, race: "wolf" }
      });
      world.engine.flush();
      world.engine.fire({ type: "combat:ended", data: { winnerId: "main", loserId: id } });
      world.engine.flush();
    }
    assert.equal(world.town.questView("hunters_trial").status, "ready", "the hunt is ready after two mob kills");
    const factionBefore = world.town.factionValue("guild");
    world.town.turnInQuest("hunters_trial");
    world.engine.flush();
    assert.equal(world.town.factionValue("guild"), factionBefore + 1, "turning in a guild quest raises guild standing");

    const saved = world.engine.serialize();
    const other = buildEngine(909);
    other.engine.load(saved);
    other.engine.flush();
    assert.equal(other.town.factionValue("guild"), factionBefore + 1, "faction standing survives save/load");
    assert.ok(other.town.npcRelation("garrick") >= relationBefore + 50, "NPC relations survive save/load");
    assert.ok(other.town.companions().some((companion) => companion.id === "garrick"), "companions survive save/load");

    const dismiss = world.town.dismissCompanion("garrick");
    world.engine.flush();
    assert.equal(dismiss.ok, true, "companions can be dismissed");
    assert.equal(world.town.companionBonus(), 0);
  }

  // ----- item objectives and turn-ins ------------------------------------------------
  {
    const world = buildEngine(808);
    const bag = world.engine.modules.get("items");
    await visit(world, "greywatch_market");
    world.town.acceptQuest("market_pelts");
    world.engine.flush();
    assert.equal(world.town.questView("market_pelts").status, "active");
    bag.add("wolf_pelt", 2, "test");
    world.engine.flush();
    assert.equal(world.town.questView("market_pelts").status, "ready", "enough pelts make the quest ready");
    const goldBefore = world.character.gold;
    world.town.turnInQuest("market_pelts");
    world.engine.flush();
    assert.equal(world.town.questView("market_pelts").status, "done");
    assert.equal(bag.count("wolf_pelt"), 0, "turn-in consumes the required items");
    assert.equal(world.character.gold, goldBefore + 22, "item quests pay their gold reward");
  }

  // ----- camp actions -----------------------------------------------------------------
  {
    const world = buildEngine(707);
    await visit(world, "wanderers_camp");
    assert.ok(world.town.venueView("wanderers_camp"), "the wanderer's camp offers services");
    world.character.stats.hpCurrent = 40;
    const hpBefore = world.character.stats.hpCurrent;
    const tend = world.town.service("wanderers_camp", "camp_tend");
    world.engine.flush();
    assert.equal(tend.ok, true, "tending wounds works at camp");
    assert.ok(world.character.stats.hpCurrent > hpBefore, "camp healing restores HP");

    const rationsBefore = world.engine.state.modules.survival.rations;
    const cook = world.town.service("wanderers_camp", "camp_cook");
    world.engine.flush();
    assert.equal(cook.ok, true, "cooking works at camp");
    assert.equal(world.engine.state.modules.survival.rations, rationsBefore - 1, "cooking consumes a ration");

    const fatigueBefore = world.engine.state.modules.survival.fatigue;
    world.engine.state.modules.survival.fatigue = 20;
    const rest = world.town.service("wanderers_camp", "camp_rest");
    world.engine.flush();
    assert.equal(rest.ok, true, "making camp works");
    assert.ok(world.engine.state.modules.survival.fatigue > 20, "camp rest restores fatigue");

    const skillBefore = world.character.skills.animal_handling || 0;
    const goldBefore = world.character.gold;
    const train = world.town.service("wanderers_camp", "camp_train");
    world.engine.flush();
    assert.equal(train.ok, true, "camp training works");
    assert.ok(world.character.gold < goldBefore, "camp training costs gold");
    assert.ok((world.character.skills.animal_handling || 0) > skillBefore, "camp training raises Animal Handling");
  }

  // ----- healer restores HP, blood and lost parts -----------------------------------
  {
    const world = buildEngine(909);
    await visit(world, "greywatch_temple");
    assert.ok(world.town.venueView("greywatch_temple"), "the chapel is a venue");
    assert.ok(world.town.venueView("greywatch_temple").npcs.some((npc) => npc.id === "sera"), "Sera the healer is present");
    world.character.gold = 200;
    CharacterBody.damagePart(world.character.body, "leftArm", 999, { permanent: true });
    CharacterBody.applyBlood(world.character.body, 40);
    world.character.stats.hpCurrent = 30;
    const goldBefore = world.character.gold;
    const healed = world.town.service("greywatch_temple", "heal_wounds");
    world.engine.flush();
    assert.equal(healed.ok, true, "the healer treats the character");
    assert.equal(world.character.stats.hpCurrent, world.character.stats.hpMax, "HP is restored");
    assert.equal(world.character.body.parts.leftArm.lost, false, "the lost arm is restored");
    assert.equal(world.character.body.blood, 100, "blood is restored");
    assert.ok(world.character.gold < goldBefore, "healing costs gold");
  }

  for (const file of ["../town/town.js", "../town/data.js"]) {
    const text = fs.readFileSync(path.join(__dirname, file), "utf8");
    assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
  }

  console.log("town test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
