/* Tests for the tactical multi-unit battle layer. Run: node test/battle.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

const world = build({ seed: 701, currentId: "loc_wood" });
world.player.stats.dex = 30;
world.player.stats.str = 12;
world.player.stats.hpCurrent = 170;

function snapshot(character, formation = "front", weapon = null) {
  return {
    id: character.id, name: character.name,
    hp: character.stats.hpCurrent, hpMax: character.stats.hpMax,
    str: character.stats.str, dex: character.stats.dex,
    armor: character.stats.armor || 0,
    body: JSON.parse(JSON.stringify(character.body)),
    race: character.race || "human", species: character.species || character.race,
    nature: character.nature || "", archetype: character.archetype && character.archetype.key ? character.archetype.key : character.archetype,
    role: character.role || "", traits: character.traits || [], behavior: character.behavior || {},
    formation, weapon
  };
}

const sword = { key: "sword", name: "Sword", damage: 6, strength: 1, armorPiercing: 0, weaponType: "sword", range: 2, damageType: "lethal" };
const bow = { key: "bow", name: "Bow", damage: 5, strength: 1, armorPiercing: 0, weaponType: "bow", range: 5, damageType: "lethal" };

const companion = world.characters.spawn(0, { source: "populace", role: "Guard", archetype: "knight", locationId: "loc_wood", level: 2 });
const archer = world.characters.spawn(0, { source: "populace", role: "Hunter", archetype: "peasant", locationId: "loc_wood", level: 2 });
const enemyA = world.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60, type: "bandit" }, nature: "race" });
const enemyB = world.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60, type: "bandit" }, nature: "race" });
world.engine.flush();

const allies = [
  snapshot(world.player, "front", sword),
  snapshot(companion, "front", sword),
  snapshot(archer, "back", bow)
];
const enemies = [
  snapshot(enemyA, "front", sword),
  snapshot(enemyB, "front", sword)
];

// Speeds include DEX + race + hidden equipment modifier.
assert.equal(world.battle.speedOf({ dex: 10, race: "human", speedModifier: 0, equipmentSpeedModifier: 0 }), 10);
assert.equal(world.battle.speedOf({ dex: 10, race: "wolf", speedModifier: 0, equipmentSpeedModifier: 0 }), 12);
assert.equal(world.battle.speedOf({ dex: 10, race: "human", speedModifier: 0, equipmentSpeedModifier: 3 }), 13);

// Distances and weapon reach: back-row archer can hit the enemy front, back-row melee cannot.
const archerFighter = allies[2];
const meleeBack = { ...snapshot(companion, "back", sword) };
assert.equal(world.battle.distanceBetween(archerFighter, enemies[0]), 3);
assert.equal(world.battle.weaponRange(archerFighter), 5);
assert.equal(world.battle.weaponRange(meleeBack), 2);
assert.equal(world.battle.distanceBetween(meleeBack, enemies[0]) <= world.battle.weaponRange(meleeBack), false);

// Start a multi-unit battle. The player is faster and faces a full enemy line.
let restore = stub(world.engine, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const s = world.battle.start({ allies, enemies });
restore();
assert.ok(s && s.active, "the battle starts");
assert.equal(s.allies.length, 3);
assert.equal(s.enemies.length, 2);
assert.equal(s.turn, "player", "the fastest combatant acts first");
assert.equal(s.order[0].id, "main");
assert.equal(world.battle.maxPerSide >= 5, true);

// A front-row melee attack lands and damages a target.
const beforeHp = s.enemies[0].hp;
restore = stub(world.engine, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const acted = world.battle.action({ action: "attack", targetId: s.enemies[0].id, part: "torso" });
restore();
assert.ok(acted);
const afterEnemy = acted.enemies.find((entry) => entry.id === s.enemies[0].id);
assert.ok(afterEnemy.hp < beforeHp, "body-part damage reaches the enemy snapshot");

// A back-row melee attacker cannot attack the enemy front row from range 3.
const solo = build({ seed: 702, currentId: "loc_wood" });
solo.player.stats.dex = 99;
const m = snapshot(solo.player, "back", sword);
const e = snapshot(solo.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", relation: { value: -60 }, nature: "race" }), "front", sword);
solo.engine.flush();
const s2 = solo.battle.start({ allies: [m], enemies: [e] });
assert.equal(s2.turn, "player");
const blockTurn = solo.battle.action({ action: "attack", targetId: e.id, part: "torso" });
assert.equal(blockTurn.active, true);
assert.equal(blockTurn.turn, "player", "an out-of-range attack does not consume the turn");

// Movement changes the row and consumes the action.
const moved = solo.battle.action({ action: "move" });
assert.ok(moved);
assert.equal(moved.allies[0].formation, "front");

// Enemy AI acts and the battle can finish with victory.
restore = stub(world.engine, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
for (let i = 0; i < 30 && world.engine.state.modules.battle.active; i++) {
  const state = world.engine.state.modules.battle;
  if (state.turn === "player") {
    const target = state.enemies.find((entry) => entry.state === "active" && entry.hp > 0);
    if (!target) break;
    world.battle.action({ action: "attack", targetId: target.id, part: "torso" });
  }
}
restore();
const final = world.engine.state.modules.battle;
assert.equal(final.active, false, "the battle resolves");
assert.ok(["allies", "enemies", "draw"].includes(final.result.winnerSide));
assert.ok(final.log.length > 0);

// Battle must cap each side at five and keep the main character present.
const many = build({ seed: 703 });
const allyList = [snapshot(many.player, "front", sword)];
for (let i = 0; i < 8; i++) {
  const c = many.characters.spawn(0, { source: "populace", role: "Guard", archetype: "knight", locationId: "loc_wood", level: 1 });
  allyList.push(snapshot(c, "front", sword));
}
const enemyList = [];
for (let i = 0; i < 8; i++) {
  const c = many.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 1, relation: { value: -60 }, nature: "race" });
  enemyList.push(snapshot(c, "front", sword));
}
const capped = many.battle.start({ allies: allyList, enemies: enemyList });
assert.equal(capped.allies.length, 5);
assert.equal(capped.enemies.length, 5);

console.log("battle test passed");
