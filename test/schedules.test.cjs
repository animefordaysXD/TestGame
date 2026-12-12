/* Tests for persistent named-NPC schedules and temporary-spawn exclusion.
   Run: node test/schedules.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

const world = build({ seed: 301 });

const make = (role, archetype, traits = [], behavior = {}) => {
  const npc = world.characters.spawn(0, { source: "populace", role, archetype, level: 2 });
  world.engine.flush();
  npc.traits = traits;
  npc.behavior = { ...npc.behavior, ...behavior };
  npc.behaviorWeights = CharacterBehavior.weightsFor({
    role, archetype: { key: archetype }, traits, behavior: npc.behavior
  });
  return npc;
};

const merchant = make("Trader", "peasant", ["Greedy"], { sociability: 70 });
const guard = make("Watchman", "knight", ["Loyal", "Patient"], { caution: 70 });
const smith = make("Smith", "peasant", ["Stubborn"], {});
const bandit = make("Outlaw", "bandit", ["Cruel"], { aggression: 80 });
for (const npc of [merchant, guard, smith, bandit]) npc.lastDeviationDay = "1000-01-02";

// 13-15. Different occupations follow different daily routines.
const merchantDay = world.world.updateSchedule(merchant, 10, "1000-01-02");
assert.equal(merchantDay.scheduleKey, "merchant");
assert.equal(merchantDay.activity, "trading with customers");
const merchantNight = world.world.updateSchedule(merchant, 23, "1000-01-02");
assert.match(merchantNight.activity, /resting/i);

const guardDay = world.world.updateSchedule(guard, 10, "1000-01-02");
assert.equal(guardDay.scheduleKey, "guard");
assert.match(guardDay.activity, /patrol/i);
const guardNight = world.world.updateSchedule(guard, 23, "1000-01-02");
assert.match(guardNight.activity, /night|watch/i);

assert.equal(world.world.updateSchedule(smith, 10, "1000-01-02").activity, "working at the anvil");
assert.equal(world.world.updateSchedule(bandit, 14, "1000-01-02").activity, "watching the road");
assert.notEqual(merchantDay.activity, guardDay.activity);
assert.notEqual(guardDay.activity, world.world.updateSchedule(smith, 10, "1000-01-02").activity);

// 16-17. Deviations are uncommon but possible, and personality changes the odds.
const curious = make("Villager", "peasant", ["Curious", "Cheerful"], { curiosity: 90, sociability: 80 });
const dutiful = make("Villager", "peasant", ["Patient", "Loyal", "Devout"], { curiosity: 10, caution: 50 });
let restore = stub(world.engine, [0.15, 0, 0, 0, 0]);
const curiousDeviation = world.world.updateSchedule(curious, 8, "1000-01-03");
restore();
restore = stub(world.engine, [0.15, 0, 0, 0, 0]);
const dutifulDeviation = world.world.updateSchedule(dutiful, 8, "1000-01-03");
restore();
assert.equal(curiousDeviation.deviation, true, "a curious NPC can deviate at a threshold");
assert.equal(dutifulDeviation.deviation, false, "a dutiful NPC is less likely to deviate");
assert.ok(curiousDeviation.deviationLabel);

// Forced deviation uses personality-weighted activities.
restore = stub(world.engine, [0, 0, 0, 0, 0, 0]);
const forced = world.world.updateSchedule(merchant, 9, "1000-01-04");
restore();
assert.equal(forced.deviation, true);
assert.ok(forced.activity);
assert.ok(forced.deviationLabel);

// 18-19. Saved named NPCs keep activity and schedule state across save/load.
world.characters.save(merchant.id);
world.characters.save(guard.id);
world.engine.flush();
assert.equal(merchant.saved, true);
world.world.updateSchedule(merchant, 10, "1000-01-05");
const savedActivity = merchant.activity.activity;
const saved = world.engine.serialize();

const world2 = build({ seed: 302 });
world2.engine.load(saved);
world2.engine.flush();
const loaded = world2.engine.state.modules.characters.named[merchant.id];
assert.ok(loaded, "the named NPC survives save/load");
assert.equal(loaded.saved, true);
assert.ok(loaded.activity);
assert.equal(loaded.activity.scheduleKey, "merchant", "the loaded named NPC keeps the merchant schedule");
assert.ok(loaded.activity.activity, "the loaded NPC resumes an appropriate activity");
assert.ok(loaded.scheduleDeviation !== undefined);
assert.equal(world2.engine.state.modules.factions !== undefined, true);

// 20. Temporary spawns are not scheduled or tracked.
const temporary = make("Villager", "peasant", [], {});
assert.equal(temporary.saved, false);
assert.equal(world.world.scheduleFor(temporary.id), null, "temporary spawns have no persistent schedule");
assert.equal(temporary.activity, null);
const before = Object.keys(world.engine.state.modules.world.corpseChecks).length;
world.world.updateAllSchedules();
assert.equal(temporary.activity, null, "the bulk schedule update ignores temporary spawns");
assert.equal(Object.keys(world.engine.state.modules.world.corpseChecks).length, before);

console.log("schedules test passed");
