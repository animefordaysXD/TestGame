/* Node tests for the independent war module.
   Run: node test/war.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../war/data.js");
require("../war/war.js");

function makeWorld(seed = 20261207) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const war = createWarModule();
  engine.register(war);
  return { engine, war };
}

const preset = (world) => world.war.start({ battle: "old_stone_road" });
const squadOf = (status, side, unit) => status.squads.find((squad) => squad.side === side && squad.unit === unit);

// ----- deployment and setup -------------------------------------------------
{
  const world = makeWorld(1001);
  const status = preset(world);
  world.engine.flush();
  assert.equal(status.phase, "deployment", "a battle starts in deployment");
  assert.equal(status.squads.length, 9, "the preset has five player squads and four enemy squads");
  assert.equal(status.sides.player.initial, 390, "player strength is the sum of initial squads");
  assert.equal(status.sides.enemy.initial, 370, "enemy strength is the sum of initial squads");
  assert.ok(status.squads.every((squad) => squad.soldiers > 0 && squad.morale > 0));
  const started = world.engine.state.eventLog.find((event) => event.type === "war:started");
  assert.ok(started, "war:started is emitted");

  assert.throws(() => world.war.start({}), /player and enemy/, "setup needs both sides");
  assert.throws(() => world.war.start({ player: { squads: [] }, enemy: { squads: [{ unit: "militia" }] } }),
    /at least one squad/, "an empty side is rejected");
  assert.throws(() => world.war.start({
    player: { squads: [{ unit: "dragon" }] }, enemy: { squads: [{ unit: "militia" }] }
  }), /unknown unit/, "unknown units are rejected");
}

// ----- begin, orders and formation ------------------------------------------
{
  const world = makeWorld(1002);
  const status = preset(world);
  const spears = squadOf(status, "player", "spearmen");
  assert.equal(world.war.order(spears.id, "hold"), true, "hold is a valid order");
  assert.equal(world.war.order(spears.id, "volley"), false, "infantry cannot volley");
  assert.equal(world.war.order(spears.id, "nope"), false, "unknown orders are rejected");
  assert.equal(world.war.order("missing", "advance"), false, "missing squads are rejected");
  assert.equal(world.war.formation(spears.id, "square"), true, "formation changes are accepted");
  assert.equal(world.war.formation(spears.id, "wedge"), false, "unknown formations are rejected");

  assert.equal(world.war.status().phase, "deployment");
  world.war.begin();
  assert.equal(world.war.status().phase, "fighting", "begin moves to fighting");
  const afterFormation = world.war.status();
  assert.equal(squadOf(afterFormation, "player", "spearmen").formation, "square");
}

// ----- movement and ranged fire --------------------------------------------
{
  const world = makeWorld(1003);
  const custom = world.war.start({
    name: "Range Test", terrain: "plain", width: 40, height: 16,
    player: { name: "Bows", squads: [{ unit: "archers", soldiers: 80, x: 14, y: 8, formation: "loose" }] },
    enemy: { name: "Target", squads: [{ unit: "militia", soldiers: 100, x: 20, y: 8, formation: "line" }] }
  });
  const archers = squadOf(custom, "player", "archers");
  const militia = squadOf(custom, "enemy", "militia");
  const startAmmo = archers.ammo;
  const startEnemy = militia.soldiers;
  world.war.begin();
  const next = world.war.advance(1);
  const nextArchers = squadOf(next, "player", "archers");
  const nextMilitia = squadOf(next, "enemy", "militia");
  assert.ok(nextArchers.ammo < startAmmo, "archers spend ammo on a volley");
  assert.ok(nextMilitia.soldiers < startEnemy, "the volley causes casualties");
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "war:volley"), "war:volley is emitted");
}

// ----- melee, morale and a decisive result ----------------------------------
{
  const world = makeWorld(1004);
  const status = world.war.start({
    name: "Close Fight", terrain: "plain", width: 30, height: 12,
    player: { name: "Spears", squads: [{ unit: "spearmen", soldiers: 120, x: 12, y: 6, formation: "line" }] },
    enemy: { name: "Militia", squads: [{ unit: "militia", soldiers: 100, x: 13, y: 6, formation: "line" }] }
  });
  const player = squadOf(status, "player", "spearmen");
  const enemy = squadOf(status, "enemy", "militia");
  world.war.begin();
  const after = world.war.advance(3);
  const playerAfter = squadOf(after, "player", "spearmen");
  const enemyAfter = squadOf(after, "enemy", "militia");
  assert.ok(playerAfter.soldiers < player.soldiers, "the player takes melee casualties");
  assert.ok(enemyAfter.soldiers < enemy.soldiers, "the enemy takes melee casualties");
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "war:clash"), "war:clash is emitted");

  const resolved = world.war.autoResolve();
  assert.ok(resolved, "autoResolve returns a result");
  assert.equal(world.war.status().phase, "ended", "the battle ends");
  assert.ok(["player", "enemy", "draw"].includes(resolved.winner));
  assert.ok(resolved.tick > 0, "the result records the battle tick");
  assert.ok(resolved.player.lost + resolved.enemy.lost > 0, "the battle produces casualties");
}

// ----- army abilities -------------------------------------------------------
{
  const world = makeWorld(1006);
  const status = preset(world);
  const mages = squadOf(status, "player", "battle_mages");
  const orcs = status.squads.find((squad) => squad.unit === "orc_warriors");
  assert.ok(mages, "the preset includes battle mages");
  assert.ok(orcs, "the preset includes orc warriors");
  assert.ok(mages.abilities.some((ability) => ability.key === "battle_magic" && ability.ready), "mages expose battle magic");
  assert.ok(orcs.abilities.some((ability) => ability.key === "war_cry" && ability.ready), "orcs expose war cry");
  assert.equal(world.war.ability(mages.id, "battle_magic"), false, "abilities are unavailable before the battle begins");
}

{
  const world = makeWorld(1007);
  const status = world.war.start({
    name: "War Cry Test", terrain: "plain", width: 40, height: 18,
    player: {
      name: "Horde",
      squads: [
        { unit: "orc_warriors", soldiers: 110, x: 18, y: 8, formation: "line" },
        { unit: "orc_warriors", soldiers: 110, x: 22, y: 8, formation: "line" }
      ]
    },
    enemy: { name: "Target", squads: [{ unit: "militia", soldiers: 100, x: 32, y: 8, formation: "line" }] }
  });
  const first = status.squads.find((squad) => squad.unit === "orc_warriors");
  const second = status.squads.filter((squad) => squad.unit === "orc_warriors")[1];
  const moraleBefore = first.morale;
  world.war.begin();
  assert.equal(world.war.ability(first.id, "war_cry"), true, "war cry casts on nearby allies");
  const after = world.war.status();
  const firstAfter = after.squads.find((squad) => squad.id === first.id);
  const secondAfter = after.squads.find((squad) => squad.id === second.id);
  assert.equal(firstAfter.buffs.length, 1, "the caster receives the war cry buff");
  assert.equal(secondAfter.buffs.length, 1, "a nearby ally receives the war cry buff");
  assert.equal(firstAfter.buffs[0].key, "war_cry");
  assert.equal(firstAfter.buffs[0].attack, 1.25, "war cry raises attack");
  assert.ok(firstAfter.morale > moraleBefore, "war cry lifts morale");
  assert.equal(firstAfter.abilities.find((ability) => ability.key === "war_cry").remaining, 8, "war cry goes on cooldown");
  assert.equal(world.war.ability(first.id, "war_cry"), false, "war cry cannot be recast while cooling down");
  while (world.war.status().tick < 3) world.war.advance(1);
  const expired = world.war.status().squads.find((squad) => squad.id === first.id);
  assert.equal(expired.buffs.length, 0, "the buff expires after its duration");
  assert.equal(expired.abilities.find((ability) => ability.key === "war_cry").remaining, 5, "cooldown ticks down");
}

{
  const world = makeWorld(1008);
  const status = world.war.start({
    name: "Battle Magic Test", terrain: "plain", width: 44, height: 18,
    player: {
      name: "Cabal",
      squads: [
        { unit: "battle_mages", soldiers: 30, x: 12, y: 8, formation: "loose" },
        { unit: "militia", soldiers: 100, x: 13, y: 10, formation: "line" }
      ]
    },
    enemy: {
      name: "Targets",
      squads: [
        { unit: "militia", soldiers: 100, x: 20, y: 8, formation: "line" },
        { unit: "militia", soldiers: 100, x: 21, y: 9, formation: "line" },
        { unit: "militia", soldiers: 100, x: 38, y: 8, formation: "line" }
      ]
    }
  });
  const mages = status.squads.find((squad) => squad.unit === "battle_mages");
  const targets = status.squads.filter((squad) => squad.side === "enemy");
  const friendly = status.squads.find((squad) => squad.side === "player" && squad.unit === "militia");
  world.war.begin();
  assert.equal(world.war.ability(mages.id, "battle_magic", { targetId: targets[0].id }), true, "battle magic casts on an enemy");
  const after = world.war.status();
  const hitOne = after.squads.find((squad) => squad.id === targets[0].id);
  const hitTwo = after.squads.find((squad) => squad.id === targets[1].id);
  const far = after.squads.find((squad) => squad.id === targets[2].id);
  assert.ok(hitOne.soldiers < targets[0].soldiers, "the primary target takes casualties");
  assert.ok(hitTwo.soldiers < targets[1].soldiers, "a nearby enemy also takes casualties");
  assert.equal(far.soldiers, targets[2].soldiers, "a distant enemy is outside the blast");
  assert.equal(after.squads.find((squad) => squad.id === mages.id).abilities.find((ability) => ability.key === "battle_magic").remaining, 6, "battle magic goes on cooldown");
  assert.equal(world.war.ability(mages.id, "battle_magic", { targetId: targets[0].id }), false, "battle magic cannot be recast while cooling down");
  assert.equal(world.war.ability(mages.id, "battle_magic", { targetId: friendly.id }), false, "battle magic cannot target allies");
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "war:ability"), "war:ability is emitted");
}

// ----- shield wall and rally ------------------------------------------------
{
  const world = makeWorld(1010);
  const status = preset(world);
  const spears = squadOf(status, "player", "spearmen");
  const knights = status.squads.find((squad) => squad.unit === "knights");
  assert.ok(spears.abilities.some((ability) => ability.key === "shield_wall"), "spearmen expose shield wall");
  assert.ok(knights.abilities.some((ability) => ability.key === "rally"), "knights expose rally");
  world.war.begin();
  assert.equal(world.war.ability(spears.id, "shield_wall"), true);
  assert.equal(world.war.ability(knights.id, "rally"), true);
  const after = world.war.status();
  const spearAfter = after.squads.find((squad) => squad.id === spears.id);
  const knightAfter = after.squads.find((squad) => squad.id === knights.id);
  assert.equal(spearAfter.buffs[0].defense, 1.35, "shield wall raises defense");
  assert.equal(spearAfter.buffs[0].speed, 0.8, "shield wall slows the squad");
  assert.equal(knightAfter.buffs[0].attack, 1.1, "rally raises attack");
  assert.ok(knightAfter.buffs[0].remaining >= 4, "rally lasts four ticks");
}

// ----- enemy AI uses abilities ---------------------------------------------
{
  const world = makeWorld(1011);
  const status = world.war.start({
    name: "AI Ability Test", terrain: "plain", width: 30, height: 12,
    player: { name: "Line", squads: [{ unit: "militia", soldiers: 100, x: 10, y: 6, formation: "line" }] },
    enemy: { name: "Horde", squads: [{ unit: "orc_warriors", soldiers: 110, x: 20, y: 6, formation: "line" }] }
  });
  const orc = status.squads.find((squad) => squad.unit === "orc_warriors");
  world.war.begin();
  world.war.advance(1);
  world.engine.flush();
  const abilityEvent = world.engine.state.eventLog.find((event) =>
    event.type === "war:ability" && event.data && event.data.squadId === orc.id && event.data.ability === "war_cry");
  assert.ok(abilityEvent, "enemy AI uses war cry when the lines close");
}

// ----- ability state survives save/load ------------------------------------
{
  const world = makeWorld(1009);
  const status = world.war.start({
    name: "Ability Save", terrain: "plain", width: 30, height: 12,
    player: { name: "Horde", squads: [{ unit: "orc_warriors", soldiers: 110, x: 10, y: 6, formation: "line" }] },
    enemy: { name: "Target", squads: [{ unit: "militia", soldiers: 100, x: 20, y: 6, formation: "line" }] }
  });
  const orc = status.squads.find((squad) => squad.unit === "orc_warriors");
  world.war.begin();
  assert.equal(world.war.ability(orc.id, "war_cry"), true);
  const saved = world.engine.serialize();
  const other = makeWorld(1);
  other.engine.load(saved);
  other.engine.flush();
  const loaded = other.war.status().squads.find((squad) => squad.id === orc.id);
  assert.equal(loaded.buffs.length, 1, "buffs survive a save");
  assert.equal(loaded.buffs[0].key, "war_cry");
  assert.equal(loaded.abilities.find((ability) => ability.key === "war_cry").remaining, 8, "cooldowns survive a save");
}

// ----- deterministic replay and save/load ----------------------------------
{
  const a = makeWorld(4242);
  preset(a);
  a.war.begin();
  a.war.advance(4);
  const before = a.war.status();
  const saved = a.engine.serialize();

  const b = makeWorld(1);
  b.engine.load(saved);
  b.engine.flush();
  const loaded = b.war.status();
  assert.equal(loaded.tick, before.tick, "the battle tick survives a save");
  assert.equal(loaded.phase, before.phase, "the phase survives a save");
  assert.deepEqual(loaded.squads.map((squad) => [squad.id, squad.soldiers, squad.morale]),
    before.squads.map((squad) => [squad.id, squad.soldiers, squad.morale]), "squad state survives a save");

  const resultA = a.war.autoResolve();
  const resultB = b.war.autoResolve();
  assert.deepEqual(resultB, resultA, "a loaded battle continues deterministically");
}

// ----- clear ----------------------------------------------------------------
{
  const world = makeWorld(1005);
  preset(world);
  world.war.clear();
  assert.equal(world.war.status().phase, "idle", "clear returns to idle");
  assert.equal(world.war.status().squads.length, 0, "clear removes the field");
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "war:cleared"), "war:cleared is emitted");
}

console.log("war test passed");
