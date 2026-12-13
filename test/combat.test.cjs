/* Node tests for the basic combat module.
   Run: node test/combat.test.cjs */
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
require("../combat/data.js");
CombatData.settings.randomEventChancePercent = 0;   // deterministic tests
CombatData.settings.statusEffects = false;
CombatData.settings.baseAccuracy = 1;          // deterministic tests
require("../combat/combat.js");

const snap = (character, weapon = null) => ({
  id: character.id,
  name: character.name,
  hp: character.stats.hpCurrent,
  hpMax: character.stats.hpMax,
  str: character.stats.str,
  dex: character.stats.dex,
  armor: character.stats.armor,
  skills: character.skills ? { ...character.skills } : {},
  items: {},
  weapon
});

const ACTION_IDS = CombatData.actions.map((action) => action.id);
assert.deepEqual(ACTION_IDS, ["attack", "weapon", "advance", "retreat", "skills", "dodge", "block", "wait", "items"], "the duel moves include range, weapon arts, a safe wait and core actions");
assert.ok(CombatData.dodge && CombatData.dodge.baseChance > 0, "the Dodge move has a chance table");
assert.ok(Array.isArray(CombatData.skills) && CombatData.skills.length >= 2, "trained combat skills are defined");
assert.ok(CombatData.range && CombatData.range.maxDistance >= 5, "the range system is defined");

function makeWorld(seed) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const chars = createCharactersModule();
  const combat = createCombatModule();
  engine.register(main);
  engine.register(chars);
  engine.register(combat);

  const player = main.save({ name: "Test Hero", gender: "female", age: 25 });
  engine.flush();
  const npc = chars.spawn();
  engine.flush();

  const events = [];
  for (const type of ["combat:started", "combat:damage", "combat:defended", "combat:dodged", "combat:prepared", "combat:unavailable", "combat:ended"])
    engine.on(`event:${type}`, (event) => events.push(event));

  return { engine, main, chars, combat, player, npc, events };
}

function prepare(world, options = {}) {
  const {
    playerHp = 100, playerArmor = 0, playerStr = 10, playerDex = 5, playerWeapon = null,
    enemyHp = 100, enemyArmor = 0, enemyStr = 8, enemyDex = 5, enemyWeapon = null
  } = options;

  world.player.stats.hpCurrent = playerHp;
  world.player.stats.hpMax = 100;
  world.player.stats.str = playerStr;
  world.player.stats.dex = playerDex;
  world.player.stats.armor = playerArmor;

  world.npc.stats.hpCurrent = enemyHp;
  world.npc.stats.hpMax = 100;
  world.npc.stats.str = enemyStr;
  world.npc.stats.dex = enemyDex;
  world.npc.stats.armor = enemyArmor;

  world.engine.fire({
    type: "combat:start",
    data: { player: snap(world.player, playerWeapon), enemy: snap(world.npc, enemyWeapon) }
  });
  world.engine.flush();
}

function state(world) { return world.engine.state.modules.combat; }

(async () => {
  // Basic round: player attacks first, then the enemy counterattacks.
  const world = makeWorld(1001);
  prepare(world);
  const s = state(world);

  assert.equal(s.active, true);
  assert.equal(s.round, 1);
  assert.equal(s.turn, "player", "equal DEX keeps the player first");
  assert.equal(world.events.filter((event) => event.type === "combat:started").length, 1);
  assert.equal(world.events[0].depth, 1);

  world.engine.fire({ type: "combat:action", data: { action: "attack" } });
  world.engine.flush();

  assert.equal(s.enemy.hp, 90, "player damage equals Personal Combat");
  assert.equal(world.npc.stats.hpCurrent, 90, "the NPC slice receives the damage");
  assert.equal(s.player.hp, 92, "the enemy counterattacks with its Personal Combat");
  assert.equal(world.player.stats.hpCurrent, 92, "the main character slice receives the damage");
  assert.equal(s.round, 2);
  assert.equal(s.turn, "player");

  const damage = world.events.filter((event) => event.type === "combat:damage");
  assert.equal(damage.length, 2);
  assert.equal(damage[0].data.amount, 10);
  assert.equal(damage[0].data.targetId, world.npc.id);
  assert.equal(damage[0].depth, 1);
  assert.equal(damage[1].data.amount, 8);
  assert.equal(damage[1].data.targetId, "main");
  assert.equal(damage[1].depth, 2);

  // Defend consumes the next enemy attack; with armor 0 it reduces nothing.
  const hpBeforeDefend = world.player.stats.hpCurrent;
  world.engine.fire({ type: "combat:action", data: { action: "defend" } });
  world.engine.flush();
  assert.equal(world.player.stats.hpCurrent, hpBeforeDefend - 8);
  assert.equal(s.round, 3);
  assert.equal(s.turn, "player");
  assert.equal(s.defending, false);
  assert.equal(world.events.filter((event) => event.type === "combat:defended").length, 1);

  // The provisional defend formula: damage - armor * 2, clamped at zero.
  const armored = makeWorld(1002);
  prepare(armored, { playerArmor: 3, enemyStr: 8 });
  armored.engine.fire({ type: "combat:action", data: { action: "defend" } });
  armored.engine.flush();
  assert.equal(armored.player.stats.hpCurrent, 98, "3 armor blocks 6 of 8 damage");
  const armoredHit = armored.events.filter((event) => event.type === "combat:damage").at(-1);
  assert.equal(armoredHit.data.amount, 2);
  assert.equal(armoredHit.data.reduction, 6);
  assert.equal(armoredHit.data.defended, true);

  // Armor reduces a normal hit too, not only Defend.
  const plated = makeWorld(1010);
  prepare(plated, { enemyArmor: 5 });
  plated.engine.fire({ type: "combat:action", data: { action: "attack" } });
  plated.engine.flush();
  assert.equal(plated.npc.stats.hpCurrent, 95, "10 damage - 5 armor on a normal hit");
  const platedHit = plated.events.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === plated.npc.id);
  assert.equal(platedHit.data.amount, 5);
  assert.equal(platedHit.data.effectiveArmor, 5);
  assert.equal(platedHit.data.reduction, 5);

  // Block is the same bracing rule under its new name.
  const blockWorld = makeWorld(1025);
  prepare(blockWorld, { playerArmor: 3, enemyStr: 8 });
  blockWorld.engine.fire({ type: "combat:action", data: { action: "block" } });
  blockWorld.engine.flush();
  assert.equal(blockWorld.player.stats.hpCurrent, 98, "Block doubles the 3 armor reduction");
  const blockHit = blockWorld.events.filter((event) => event.type === "combat:damage").at(-1);
  assert.equal(blockHit.data.defended, true);
  assert.equal(blockHit.data.reduction, 6);

  // Dodge is a deliberate stance: a successful roll avoids the next attack.
  const dodged = makeWorld(1026);
  prepare(dodged, { playerDex: 15, enemyStr: 8 });
  assert.equal(dodged.combat.dodgeMoveChance(state(dodged).player), 0.65, "15 DEX gives a 65% Dodge move");
  const dodgeOriginal = dodged.engine.rng.next;
  dodged.engine.rng.next = () => 0.01;
  dodged.engine.fire({ type: "combat:action", data: { action: "dodge" } });
  dodged.engine.flush();
  dodged.engine.rng.next = dodgeOriginal;
  assert.equal(dodged.player.stats.hpCurrent, 100, "a successful Dodge takes no damage");
  assert.equal(state(dodged).dodging, false, "the Dodge stance is consumed");
  assert.equal(state(dodged).round, 2);
  assert.equal(state(dodged).turn, "player");
  const dodgeEvent = dodged.events.filter((event) => event.type === "combat:dodged").at(-1);
  assert.ok(dodgeEvent && dodgeEvent.data.dodgeMove, "the dodge is announced with a flag");
  assert.equal(dodgeEvent.data.amount, 0);

  // A failed Dodge lets the attack land.
  const failedDodge = makeWorld(1027);
  prepare(failedDodge, { playerDex: 5, enemyStr: 8 });
  const failOriginal = failedDodge.engine.rng.next;
  failedDodge.engine.rng.next = () => 0.99;
  failedDodge.engine.fire({ type: "combat:action", data: { action: "dodge" } });
  failedDodge.engine.flush();
  failedDodge.engine.rng.next = failOriginal;
  assert.equal(failedDodge.player.stats.hpCurrent, 92, "8 damage lands when the dodge fails");

  // A trained skill spends the turn, deals boosted damage and goes on cooldown.
  const skilled = makeWorld(1029);
  skilled.player.skills.swords = 20;
  prepare(skilled, { enemyHp: 100, enemyPc: 8 });
  skilled.engine.fire({ type: "combat:action", data: { action: "skills", skillId: "power_strike" } });
  skilled.engine.flush();
  assert.ok(skilled.npc.stats.hpCurrent < 90, "Power Strike deals more than a normal attack");
  const skillHit = skilled.events.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === skilled.npc.id);
  assert.equal(skillHit.data.skill.id, "power_strike");
  assert.ok(state(skilled).cooldowns.power_strike > 0, "the skill is on cooldown");
  assert.equal(state(skilled).round, 2);

  // Untrained skills are rejected and do not spend the turn.
  const untrained = makeWorld(1030);
  prepare(untrained);
  untrained.engine.fire({ type: "combat:action", data: { action: "skills", skillId: "power_strike" } });
  untrained.engine.flush();
  assert.equal(state(untrained).round, 1, "an untrained skill does not spend the turn");

  // Skills and Items are empty placeholders and do not spend the turn.
  const idle = makeWorld(1028);
  prepare(idle);
  const idleRound = state(idle).round;
  idle.engine.fire({ type: "combat:action", data: { action: "skills" } });
  idle.engine.flush();
  assert.equal(state(idle).round, idleRound, "Skills does not advance the round");
  assert.equal(state(idle).turn, "player");
  assert.match(state(idle).log.at(-1), /no skills ready/);
  idle.engine.fire({ type: "combat:action", data: { action: "items" } });
  idle.engine.flush();
  assert.equal(state(idle).round, idleRound, "Items does not advance the round");
  assert.match(state(idle).log.at(-1), /no items ready/);
  assert.equal(idle.events.filter((event) => event.type === "combat:unavailable").length, 2);

  // A usable weapon adds damage and its armor piercing cuts the target's armor.
  const longsword = {
    key: "tempered_longsword", name: "Tempered Longsword", rarity: "uncommon",
    damage: 6, strength: 6, armorPiercing: 16
  };
  const armed = makeWorld(1011);
  prepare(armed, { enemyArmor: 4, playerWeapon: longsword });
  armed.engine.fire({ type: "combat:action", data: { action: "attack" } });
  armed.engine.flush();
  assert.equal(armed.npc.stats.hpCurrent, 87, "10 + 6 damage; 4 armor with 16% piercing rounds to 3");
  const armedHit = armed.events.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === armed.npc.id);
  assert.equal(armedHit.data.base, 16);
  assert.equal(armedHit.data.weaponDamage, 6);
  assert.equal(armedHit.data.armorPiercing, 16);
  assert.equal(armedHit.data.effectiveArmor, 3);
  assert.equal(armedHit.data.reduction, 3);
  assert.equal(armedHit.data.tooHeavy, false);
  assert.equal(armedHit.data.weapon.key, "tempered_longsword");
  assert.match(armedHit.text, /Tempered Longsword/);

  // Below the Strength requirement the weapon is too heavy: no damage, no piercing.
  const heavy = makeWorld(1012);
  prepare(heavy, { playerStr: 5, enemyArmor: 4, playerWeapon: longsword });
  heavy.engine.fire({ type: "combat:action", data: { action: "attack" } });
  heavy.engine.flush();
  assert.equal(heavy.npc.stats.hpCurrent, 99, "a too-heavy weapon adds nothing; 4 armor blocks 4 of 5 STR");
  const heavyHit = heavy.events.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === heavy.npc.id);
  assert.equal(heavyHit.data.weapon, null);
  assert.equal(heavyHit.data.weaponDamage, 0);
  assert.equal(heavyHit.data.armorPiercing, 0);
  assert.equal(heavyHit.data.tooHeavy, true);
  assert.match(heavyHit.text, /too heavy/);

  // The enemy's weapon works the same way on the counterattack.
  const enemyArmed = makeWorld(1013);
  prepare(enemyArmed, {
    enemyStr: 8,
    enemyWeapon: { key: "iron_shortsword", name: "Iron Shortsword", rarity: "common", damage: 3, strength: 4, armorPiercing: 6 }
  });
  enemyArmed.engine.fire({ type: "combat:action", data: { action: "attack" } });
  enemyArmed.engine.flush();
  assert.equal(enemyArmed.player.stats.hpCurrent, 89, "8 + 3 enemy damage");
  const counter = enemyArmed.events.filter((event) => event.type === "combat:damage")
    .find((event) => event.data.targetId === "main");
  assert.equal(counter.data.weapon.key, "iron_shortsword");
  assert.equal(counter.data.weaponDamage, 3);


  const lethal = makeWorld(1003);
  prepare(lethal, { enemyHp: 10, enemyStr: 8 });
  const playerHpBeforeKill = lethal.player.stats.hpCurrent;
  lethal.engine.fire({ type: "combat:action", data: { action: "attack" } });
  lethal.engine.flush();
  assert.equal(lethal.npc.stats.hpCurrent, 0);
  assert.equal(lethal.player.stats.hpCurrent, playerHpBeforeKill, "a dead enemy does not counterattack");
  assert.equal(state(lethal).active, false);
  assert.equal(state(lethal).winnerId, "main");
  assert.equal(state(lethal).round, 1);
  assert.equal(lethal.events.filter((event) => event.type === "combat:ended").length, 1);

  // Enemy lethal hit ends combat with the NPC as winner.
  const defeat = makeWorld(1004);
  prepare(defeat, { playerHp: 5, enemyStr: 8, enemyHp: 100 });
  defeat.engine.fire({ type: "combat:action", data: { action: "attack" } });
  defeat.engine.flush();
  assert.equal(defeat.player.stats.hpCurrent, 0);
  assert.equal(state(defeat).active, false);
  assert.equal(state(defeat).winnerId, defeat.npc.id);
  assert.equal(state(defeat).winnerName, defeat.npc.name);

  // DEX is a scaling factor: only points above the baseline matter.
  assert.equal(world.combat.critChance(5), 0, "a starting human has no crit chance");
  assert.equal(world.combat.dodgeChance(5), 0, "a starting human has no dodge chance");
  assert.equal(world.combat.critChance(15), 0.2, "10 DEX above baseline is 20% crit");
  assert.ok(Math.abs(world.combat.dodgeChance(20) - 0.225) < 1e-9, "15 DEX above baseline is 22.5% dodge");

  // A quicker enemy takes the first turn.
  const quick = makeWorld(1020);
  prepare(quick, { enemyDex: 20, playerDex: 5 });
  assert.equal(quick.player.stats.hpCurrent, 92, "the quick enemy attacks before the player");
  assert.equal(state(quick).round, 2, "the enemy's first turn completes a round");
  assert.equal(state(quick).turn, "player");

  // Invalid starts and actions are ignored.
  const invalid = makeWorld(1005);
  const beforeInvalid = invalid.events.length;
  invalid.engine.fire({ type: "combat:action", data: { action: "attack" } });
  invalid.engine.flush();
  assert.equal(invalid.events.length, beforeInvalid, "actions before combat are ignored");

  invalid.player.stats.hpCurrent = 0;
  invalid.engine.fire({
    type: "combat:start",
    data: { player: snap(invalid.player), enemy: snap(invalid.npc) }
  });
  invalid.engine.flush();
  assert.equal(state(invalid).active, false, "a dead combatant cannot start a fight");

  prepare(invalid);
  const roundBeforeRepeat = state(invalid).round;
  invalid.engine.fire({
    type: "combat:start",
    data: { player: snap(invalid.player), enemy: snap(invalid.npc) }
  });
  invalid.engine.flush();
  assert.equal(state(invalid).round, roundBeforeRepeat, "starting again mid-combat is ignored");

  const enemyHpBeforeUnknown = state(invalid).enemy.hp;
  invalid.engine.fire({ type: "combat:action", data: { action: "flee" } });
  invalid.engine.flush();
  assert.equal(state(invalid).enemy.hp, enemyHpBeforeUnknown, "unknown actions are ignored");

  // Combat state survives save/load, and damage still reaches loaded characters.
  const loaded = makeWorld(1006);
  prepare(loaded, { enemyHp: 30, enemyStr: 8 });
  loaded.engine.fire({ type: "combat:action", data: { action: "attack" } });
  loaded.engine.flush();

  const saved = loaded.engine.serialize();
  const reloaded = makeWorld(1007);
  reloaded.engine.load(saved);
  const loadedState = reloaded.engine.state;
  assert.equal(loadedState.modules.combat.active, true);
  assert.equal(loadedState.modules.combat.player.hp, 92);
  assert.equal(loadedState.modules.combat.enemy.hp, 20);
  const loadedNpc = Object.values(loadedState.modules.characters.temp)[0];
  assert.equal(loadedNpc.stats.hpCurrent, 20);

  reloaded.engine.fire({ type: "combat:action", data: { action: "attack" } });
  reloaded.engine.flush();
  assert.equal(loadedState.modules.combat.enemy.hp, 10);
  assert.equal(loadedNpc.stats.hpCurrent, 10);

  // ----- range, movement and weapon arts --------------------------------------------
  {
    const sword = { key: "iron_shortsword", name: "Iron Shortsword", rarity: "common", weaponType: "sword", damage: 3, strength: 4, armorPiercing: 6 };
    const rangeWorld = makeWorld(1100);
    prepare(rangeWorld, { playerWeapon: sword, enemyWeapon: sword });
    let info = rangeWorld.combat.rangeInfo();
    assert.equal(info.distance, 2, "two swords start at their reach");
    assert.equal(info.playerRange, 2);
    assert.equal(info.canReach, true);
    rangeWorld.engine.fire({ type: "combat:action", data: { action: "retreat" } });
    rangeWorld.engine.flush();
    assert.ok(state(rangeWorld).distance >= 2, "retreat opens distance");
    rangeWorld.engine.fire({ type: "combat:action", data: { action: "weapon", attackId: "slash" } });
    rangeWorld.engine.flush();
    const art = rangeWorld.events.filter((event) => event.type === "combat:damage")
      .find((event) => event.data.skill && event.data.skill.id === "slash");
    assert.ok(art, "a weapon art deals damage and reports its id");
  }

  {
    const sword = { key: "iron_shortsword", name: "Iron Shortsword", rarity: "common", weaponType: "sword", damage: 3, strength: 4, armorPiercing: 6 };
    const outWorld = makeWorld(1101);
    prepare(outWorld, { playerWeapon: sword, enemyWeapon: sword });
    state(outWorld).distance = 5;
    const hpBefore = outWorld.npc.stats.hpCurrent;
    outWorld.engine.fire({ type: "combat:action", data: { action: "attack" } });
    outWorld.engine.flush();
    assert.equal(outWorld.npc.stats.hpCurrent, hpBefore, "an out-of-reach attack does not deal damage");
    assert.ok(outWorld.events.some((event) => event.type === "combat:unavailable"), "the game explains the range problem");
    outWorld.engine.fire({ type: "combat:action", data: { action: "advance" } });
    outWorld.engine.flush();
    assert.ok(state(outWorld).distance < 5, "advance closes the distance");
  }

  // Reset clears combat and does not duplicate subscriptions.
  const beforeResetDamage = reloaded.events.filter((event) => event.type === "combat:damage").length;
  reloaded.engine.reset(777);
  assert.deepEqual(reloaded.engine.state.modules.combat, {
    active: false, round: 0, turn: null, player: null, enemy: null, defending: false, dodging: false, cooldowns: {},
    distance: 3, maxDistance: 6, retreatsLeft: 3, maxRetreats: 3, lastPlayerMoveRound: -1, targetPart: "torso",
    modifiers: {}, lastEvent: null, outcome: "", captureChance: 0, killChance: 0,
    winnerId: null, winnerName: "", loserId: null, loserName: "", subdued: false,
    startedAtTick: null, startedAt: "", endedAtTick: null, endedAt: "", log: []
  });
  assert.equal(reloaded.engine.state.modules.mainCharacter.character, null, "reset clears the main character");
  assert.deepEqual(reloaded.engine.state.modules.characters.temp, {}, "reset clears temporary NPCs");

  const resetPlayer = reloaded.main.save({ name: "After Reset", gender: "female", age: 25 });
  reloaded.engine.flush();
  const resetNpc = reloaded.chars.spawn();
  reloaded.engine.flush();
  reloaded.player = resetPlayer;
  reloaded.npc = resetNpc;

  prepare(reloaded, { enemyHp: 100, enemyStr: 8 });
  reloaded.engine.fire({ type: "combat:action", data: { action: "attack" } });
  reloaded.engine.flush();
  assert.equal(state(reloaded).enemy.hp, 90, "combat resolves once after reset");
  assert.equal(resetNpc.stats.hpCurrent, 90, "damage reaches the new NPC");
  assert.equal(reloaded.events.filter((event) => event.type === "combat:damage").length,
    beforeResetDamage + 2, "one player attack and one enemy counter after reset");

  for (const file of ["../combat/combat.js", "../combat/data.js"]) {
    const text = fs.readFileSync(path.join(__dirname, file), "utf8");
    assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
  }

  console.log("combat test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
