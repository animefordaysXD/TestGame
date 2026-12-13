/* Node tests for body targeting, damage types, statuses and capture outcomes.
   Run: node test/combat-health.test.cjs */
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
require("../combat/data.js");
CombatData.settings.randomEventChancePercent = 0;
require("../combat/combat.js");

function makeWorld(seed = 20261214) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const chars = createCharactersModule();
  const combat = createCombatModule();
  engine.register(main);
  engine.register(chars);
  engine.register(combat);
  const player = main.save({ name: "Body Tester", gender: "female", age: 27 });
  engine.flush();
  const npc = chars.spawn();
  engine.flush();
  return { engine, main, chars, combat, player, npc };
}

function snap(character, overrides = {}) {
  return {
    id: character.id, name: character.name,
    hp: character.stats.hpCurrent, hpMax: character.stats.hpMax,
    str: character.stats.str, dex: character.stats.dex, armor: character.stats.armor,
    baseDodge: 0,
    body: JSON.parse(JSON.stringify(character.body)),
    skills: { ...character.skills }, items: {},
    weapon: null,
    ...overrides
  };
}

function prepare(world, options = {}) {
  const player = snap(world.player, { str: 10, dex: 5, armor: 0, ...(options.player || {}) });
  const enemy = snap(world.npc, { str: 8, dex: 5, armor: 0, ...(options.enemy || {}) });
  world.engine.fire({ type: "combat:start", data: { player, enemy } });
  world.engine.flush();
  return world.engine.state.modules.combat;
}

function sequence(values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

// Base dodge is race/DEX based.
const combatProbe = createCombatModule();
assert.equal(combatProbe.dodgeChance(5, 0), 0);
assert.ok(Math.abs(combatProbe.dodgeChance(5, 20) - 0.2) < 1e-9, "a wolf's base dodge is visible");
assert.ok(Math.abs(combatProbe.dodgeChance(15, 20) - 0.35) < 1e-9, "DEX adds to base dodge");

// The retreat budget is finite even if the enemy keeps closing.
{
  const world = makeWorld(1);
  const state = prepare(world);
  state.retreatsLeft = 0;
  world.engine.fire({ type: "combat:action", data: { action: "retreat" } });
  world.engine.flush();
  assert.equal(state.retreatsLeft, 0);
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "combat:move" && event.data.reason === "retreats"),
    "a spent retreat budget blocks giving ground");
}

// Called shots can miss; the head is harder to hit than the torso.
{
  const world = makeWorld(2);
  const state = prepare(world);
  world.combat.setTarget("head");
  world.engine.rng.next = () => 0;
  const hpBefore = state.enemy.hp;
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.equal(state.enemy.hp, hpBefore, "a called head shot can miss");
  const miss = world.engine.state.eventLog.filter((event) => event.type === "combat:dodged").at(-1);
  assert.equal(miss.data.missed, true);
}

// Part HP is reduced by the hit; targeting reports the part.
{
  const world = makeWorld(3);
  const state = prepare(world);
  state.targetPart = "torso";
  world.engine.rng.next = () => 0.99;
  const torsoBefore = state.enemy.body.parts.torso.hp;
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.ok(state.enemy.body.parts.torso.hp < torsoBefore, "the torso loses local HP");
  const hit = world.engine.state.eventLog.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === world.npc.id);
  assert.equal(hit.data.part, "torso");
  assert.ok(hit.data.partAmount > 0);
  assert.ok(hit.data.bloodLoss > 0, "damage causes blood loss");
}

// Losing the head or neck ends the fight.
{
  const world = makeWorld(4);
  const enemyBody = JSON.parse(JSON.stringify(world.npc.body));
  enemyBody.parts.head.hp = 1;
  const state = prepare(world, { enemy: { hp: 20, body: enemyBody } });
  world.combat.setTarget("head");
  world.engine.rng.next = sequence([0.99, 0.99, 0.99, 0.99, 0.99]);
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.equal(state.active, false, "a lost head ends the fight");
  assert.equal(state.outcome, "kill");
}

// Training weapons incapacitate; blunt weapons knock out.
{
  const world = makeWorld(5);
  const state = prepare(world, {
    player: { weapon: { key: "training", name: "Training Sword", damage: 5, strength: 1, armorPiercing: 0, damageType: "training" } },
    enemy: { hp: 1 }
  });
  world.engine.rng.next = sequence([0.99, 0.99, 0.99, 0.99, 0.99]);
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.equal(state.outcome, "incapacitated", "training weapons never kill");
}
{
  const world = makeWorld(6);
  const state = prepare(world, {
    player: { weapon: { key: "club", name: "Club", damage: 5, strength: 1, armorPiercing: 0, damageType: "blunt" } },
    enemy: { hp: 1 }
  });
  world.engine.rng.next = sequence([0.99, 0.99, 0.99, 0.99, 0]);
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.equal(state.outcome, "knockout", "blunt weapons prefer a knockout");
}

// A race with two ruined legs is easier to capture than to kill.
{
  const world = makeWorld(7);
  const enemyBody = JSON.parse(JSON.stringify(world.npc.body));
  CharacterBody.damagePart(enemyBody, "leftLeg", 999, { permanent: true });
  CharacterBody.damagePart(enemyBody, "rightLeg", 999, { permanent: true });
  CharacterBody.applyBlood(enemyBody, 50);
  const state = prepare(world, {
    enemy: { hp: 1, nature: "race", body: enemyBody, species: "orc", archetype: "raider" }
  });
  assert.ok(state.enemy.body.blood < 100);
  world.engine.rng.next = sequence([0.99, 0.99, 0.99, 0]);
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.equal(state.outcome, "capture", "a broken-legged race can be captured");
  assert.ok(state.captureChance > 0.1);
}

// A lost dominant arm falls back to the surviving arm for one-handed attacks.
{
  const world = makeWorld(8);
  const playerBody = JSON.parse(JSON.stringify(world.player.body));
  CharacterBody.damagePart(playerBody, "rightArm", 999, { permanent: true });
  const state = prepare(world, { player: { body: playerBody } });
  assert.equal(state.player.body.parts.rightArm.lost, true);
  assert.equal(world.combat.rangeInfo().body.canAttack, true, "unarmed attacks use the surviving arm");
  world.engine.rng.next = sequence([0.99, 0.99, 0.99, 0.99, 0.99]);
  const before = state.enemy.hp;
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.ok(state.enemy.hp < before, "the left arm can still land a blow");
  assert.equal(state.active, true);
  assert.equal(state.turn, "player", "the enemy acts and the turn comes back");
}

// A two-handed weapon still needs both arms, but Wait always lets the fight continue.
{
  const world = makeWorld(9);
  const playerBody = JSON.parse(JSON.stringify(world.player.body));
  CharacterBody.damagePart(playerBody, "leftArm", 999, { permanent: true });
  const axe = { key: "axe", name: "Axe", damage: 6, strength: 1, armorPiercing: 0, weaponType: "axe", range: 2, damageType: "lethal" };
  const state = prepare(world, { player: { body: playerBody, weapon: axe } });
  assert.equal(world.combat.rangeInfo().body.canAttack, false, "a two-handed weapon needs both arms");
  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "combat:unavailable" && event.data.part === "bothArms"));
  assert.equal(state.turn, "player", "an unavailable attack leaves the player's turn open");
  const round = state.round;
  world.engine.fire({ type: "combat:action", data: { action: "wait" } });
  world.engine.flush();
  assert.ok(state.round > round, "Wait gives the enemy a turn");
  assert.ok(world.engine.state.eventLog.some((event) => event.type === "combat:waited"));
}

console.log("combat health test passed");
