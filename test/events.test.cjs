/* Node tests for the choice-event module and the first event batch.
   Run: node test/events.test.cjs */
const assert = require("node:assert/strict");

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
require("../items/data.js");
require("../items/items.js");
require("../locations/data.js");
require("../locations/locations.js");
require("../map/data.js");
require("../map/map.js");
require("../events/data.js");
require("../events/events.js");

const EVENT_COUNT = EventData.events.length;
const EVENT_IDS = new Set();
for (const event of EventData.events) {
  if (EVENT_IDS.has(event.id)) throw new Error("duplicate event id " + event.id);
  EVENT_IDS.add(event.id);
  if (!Array.isArray(event.choices) || event.choices.length < 2) throw new Error("event needs at least two choices: " + event.id);
}
assert.ok(EVENT_COUNT >= 120 && EVENT_COUNT <= 130, "the catalog contains about 125 events");
const itemKeys = new Set(ItemsData.items.map((item) => item.key));
const effectStats = new Set(["hpCurrent", "str", "dex", "int", "cun", "cha", "wil", "fatigue"]);
for (const event of EventData.events) {
  for (const choice of event.choices) {
    const outcomes = [choice.outcome, choice.success, choice.failure].filter(Boolean);
    assert.ok(outcomes.length, "event " + event.id + "/" + choice.id + " has an outcome");
    for (const outcome of outcomes) {
      for (const effect of outcome.effects || []) assert.ok(effectStats.has(effect.stat), "event " + event.id + ": known stat " + effect.stat);
      for (const item of outcome.items || []) assert.ok(itemKeys.has(item.key), "event " + event.id + ": known item " + item.key);
      assert.ok(outcome.text, "event " + event.id + "/" + choice.id + ": outcome text");
    }
  }
}
assert.ok(EventData.events.some((event) => (event.sources || []).includes("action")), "camp/action events exist");
assert.ok(EventData.events.some((event) => (event.sources || []).includes("aftermath")), "aftermath events exist");

function makeWorld(seed = 20261210) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const characters = createCharactersModule();
  const items = createItemsModule();
  const locations = createLocationsModule();
  const map = createMapModule();
  const events = createEventsModule();
  for (const mod of [main, characters, items, locations, map, events]) engine.register(mod);
  main.save({ name: "Event Tester", gender: "female", age: 28 });
  engine.flush();
  return { engine, main, characters, items, locations, map, events };
}

// ----- triggers, choices and an effect-only outcome -------------------------
{
  const world = makeWorld(1101);
  const beforeHp = world.engine.state.modules.mainCharacter.character.stats.hpCurrent;
  world.main.spendGold(25, "test");
  assert.equal(world.main.gold(), 0);
  const started = world.events.trigger({
    source: "location",
    eventId: "forest_wolf_pack",
    context: { biomeKey: "forest", siteKey: "whispering_wood", hostility: 40 }
  });
  assert.equal(started, true, "a matching event can start");
  world.engine.flush();
  const status = world.events.status();
  assert.equal(status.active, true);
  assert.equal(status.phase, "choice");
  assert.equal(status.eventId, "forest_wolf_pack");
  assert.equal(status.choices.length, 3);
  const offer = status.choices.find((choice) => choice.id === "offer");
  assert.equal(offer.available, false, "a gold requirement can disable a choice");
  assert.match(offer.requirements[0].reason, /gold/);
  assert.equal(world.events.choose("offer"), false, "an unmet requirement is rejected");
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "event:blocked"), "event:blocked is emitted");

  assert.equal(world.events.choose("stand"), true);
  world.engine.flush();
  const result = world.events.status();
  assert.equal(result.phase, "result");
  assert.ok(result.lastResult);
  assert.equal(world.engine.state.modules.mainCharacter.character.stats.hpCurrent, beforeHp - 6, "effects apply to the player");
  assert.equal(world.items.count("wolf_pelt"), 1, "items are granted");
  assert.ok(result.lastResult.effects.some((line) => line.includes("HP")), "result lists effects");
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "event:resolved"), "event:resolved is emitted");

  world.events.close();
  assert.equal(world.events.status().active, false);
}

// ----- checks, site conditions and cooldowns -------------------------------
{
  const world = makeWorld(1102);
  assert.equal(world.events.trigger({
    source: "location", eventId: "town_beggar", context: { siteKey: "old_stone_road" }
  }), false, "site conditions are enforced");
  assert.equal(world.events.trigger({
    source: "location", eventId: "town_beggar", context: { siteKey: "greywatch_village" }
  }), true);
  world.events.close();
  assert.equal(world.events.trigger({
    source: "location", eventId: "forest_old_shrine", context: { biomeKey: "forest" }
  }), true);
  assert.equal(world.events.choose("desecrate"), true);
  const resolved = world.events.status();
  assert.ok(resolved.lastResult.flags.includes("desecrated_forest_shrine"));
  assert.equal(world.events.flags().desecrated_forest_shrine, true);
  world.events.close();
  assert.equal(world.events.trigger({
    source: "location", eventId: "forest_old_shrine", context: { biomeKey: "forest" }
  }), false, "the event cooldown blocks an immediate repeat");

  world.engine.step(91);
  assert.equal(world.events.trigger({
    source: "location", eventId: "forest_old_shrine", context: { biomeKey: "forest" }
  }), true, "the event is available after its cooldown");
  world.events.close();
}

// ----- stat checks report their roll ---------------------------------------
{
  const world = makeWorld(1103);
  world.events.trigger({ source: "location", eventId: "wood_goblin_trap", context: { siteKey: "whispering_wood" } });
  assert.equal(world.events.choose("disarm"), true);
  const result = world.events.status().lastResult;
  assert.ok(result.check, "a check is recorded");
  assert.ok(result.check.roll >= 1 && result.check.roll <= 20, "the d20 roll is in range");
  assert.equal(result.check.total, result.check.value + result.check.roll);
  assert.equal(typeof result.check.success, "boolean");
  world.events.close();
}

// ----- once events ---------------------------------------------------------
{
  const world = makeWorld(1104);
  assert.equal(world.events.trigger({
    source: "location", eventId: "road_deserter", context: { biomeKey: "grassland" }
  }), true);
  assert.equal(world.events.choose("question"), true);
  world.events.close();
  assert.equal(world.events.trigger({
    source: "location", eventId: "road_deserter", context: { biomeKey: "grassland" }
  }), false, "once events do not repeat");
}

// ----- location visits can start an event ----------------------------------
{
  const world = makeWorld(1105);
  world.engine.step(1);
  world.engine.rng.next = () => 0;
  world.engine.fire({
    type: "location:visited",
    data: { id: "loc_test", name: "Whispering Wood", biome: "Forest", biomeKey: "forest", weather: "Mist", hostility: 45, level: 2 }
  });
  world.engine.flush();
  assert.equal(world.events.status().active, true, "a location visit can trigger a choice event");
  world.events.close();
}

// ----- active events survive save/load -------------------------------------
{
  const world = makeWorld(1106);
  world.events.trigger({
    source: "location", eventId: "forest_wolf_pack", context: { biomeKey: "forest", siteKey: "whispering_wood" }
  });
  const saved = world.engine.serialize();
  const other = makeWorld(1);
  other.engine.load(saved);
  other.engine.flush();
  const loaded = other.events.status();
  assert.equal(loaded.active, true);
  assert.equal(loaded.eventId, "forest_wolf_pack");
  assert.equal(loaded.choices.length, 3);
  assert.equal(other.events.choose("stand"), true, "a loaded event still resolves");
  other.engine.flush();
  assert.equal(other.events.status().phase, "result");
}

// ----- action and aftermath triggers --------------------------------------
{
  const world = makeWorld(1108);
  world.engine.rng.next = () => 0;
  world.engine.fire({ type: "action:resolved", data: { actionId: "scout", actionName: "Scout" } });
  world.engine.flush();
  assert.equal(world.events.status().active, true, "an action can trigger a camp event");
  assert.equal(world.events.status().source, "action");
  world.events.close();

  world.engine.fire({ type: "combat:ended", data: { winnerId: "main", loserId: "npc_test" } });
  world.engine.flush();
  assert.equal(world.events.status().active, true, "a win can trigger an aftermath event");
  assert.equal(world.events.status().source, "aftermath");
  world.events.close();
}

// ----- clear ---------------------------------------------------------------
{
  const world = makeWorld(1107);
  world.events.trigger({ source: "location", eventId: "town_beggar", context: { siteKey: "greywatch_village" } });
  world.events.clear();
  assert.equal(world.events.status().active, false);
  assert.equal(world.events.status().eventId, "");
}

// ----- recency weighting ---------------------------------------------------
{
  const world = makeWorld(9001);
  assert.equal(world.events.weightFor("forest_wolf_pack"), 3, "an unseen event keeps its weight");
  world.engine.state.modules.events.history = ["forest_wolf_pack"];
  assert.equal(world.events.weightFor("forest_wolf_pack"), 0.75, "a recent event is heavily down-weighted");
  assert.equal(world.events.weightFor("forest_herb_cache"), 2, "a different event keeps its weight");
}

console.log("events test passed");
