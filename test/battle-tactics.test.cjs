/* Tests for tactical commands, previews, items, retreat, surrender and morale.
   Run: node test/battle-tactics.test.cjs */
const assert = require("node:assert/strict");
const { build, stub } = require("./world-harness.cjs");

const ZERO = Array(10000).fill(0);
const HIGH = Array(10000).fill(0.99);

function snap(character, options = {}) {
  return {
    id: character.id, name: character.name,
    hp: options.hp !== undefined ? options.hp : character.stats.hpCurrent,
    hpMax: options.hpMax !== undefined ? options.hpMax : character.stats.hpMax,
    str: options.str !== undefined ? options.str : character.stats.str,
    dex: options.dex !== undefined ? options.dex : character.stats.dex,
    armor: options.armor || 0,
    body: character.body ? JSON.parse(JSON.stringify(character.body)) : null,
    race: character.race || "human", species: character.species || character.race,
    nature: options.nature || character.nature || "",
    role: options.role !== undefined ? options.role : (character.role || ""),
    mobKey: options.mobKey || "",
    archetype: character.archetype && character.archetype.key ? character.archetype.key : character.archetype,
    traits: character.traits || [], behavior: options.behavior || character.behavior || {},
    skills: options.skills || character.skills || {},
    items: options.items || {},
    formation: options.formation || "front",
    weapon: options.weapon !== undefined ? options.weapon : null
  };
}

const sword = { key: "sword", name: "Sword", damage: 6, strength: 1, armorPiercing: 0, weaponType: "sword", range: 2, damageType: "lethal" };
const bow = { key: "bow", name: "Bow", damage: 5, strength: 1, armorPiercing: 0, weaponType: "bow", range: 5, damageType: "lethal" };

// ---------------------------------------------------------------------------
// 1. Default weapons come from role and mob data when a snapshot has none.

const world = build({ seed: 810, currentId: "loc_wood" });
world.player.stats.dex = 99;
world.player.stats.str = 8;
const companion = world.characters.spawn(0, { source: "populace", role: "Guard", archetype: "knight", locationId: "loc_wood", level: 2 });
const hunter = world.characters.spawn(0, { source: "mob", role: "Hunter", archetype: "peasant", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
const bandit = world.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
const wolf = world.characters.spawn(0, { source: "mob", role: "Wolf", archetype: "beast", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "beast" });
world.engine.flush();

const preview = world.battle.preview({
  allies: [snap(world.player, { dex: 20 }), snap(companion, { formation: "front" })],
  enemies: [snap(hunter, { formation: "back" }), snap(bandit), snap(wolf, { mobKey: "wolf" })]
});
assert.equal(world.engine.state.modules.battle.active, false, "preview does not start a battle");
assert.equal(preview.allies[0].weapon, null, "an unarmed snapshot stays unarmed");
assert.equal(preview.enemies[0].weapon.name, "Bow", "a hunter defaults to a bow");
assert.equal(preview.enemies[1].weapon.name, "Sword", "a bandit defaults to a sword");
assert.equal(preview.enemies[2].weapon.name, "Bite", "a wolf uses a natural bite");
assert.equal(preview.enemies[0].weapon.range, 5);
assert.equal(preview.enemies[1].weapon.range, 2);

// Guard = spear (range 3), so a guard can reach the enemy front row from the back.
const guardPreview = world.battle.preview({ allies: [snap(companion, { formation: "back" })], enemies: [snap(bandit)] });
assert.equal(guardPreview.allies[0].weapon.name, "Spear");
assert.equal(guardPreview.reach[0].distance, 3);
assert.equal(guardPreview.reach[0].range, 3);
assert.equal(guardPreview.reach[0].canReach, true, "a spear reaches the enemy front from the back row");

// ---------------------------------------------------------------------------
// 2. Player commands are stored, validated and spend the player's turn.

const ally = snap(companion, { formation: "front" });
const foeA = snap(bandit, { hp: 200, hpMax: 200, armor: 100 });
const foeB = snap(hunter, { hp: 200, hpMax: 200, formation: "back" });
let restore = stub(world.engine, HIGH.slice());
let s = world.battle.start({ allies: [snap(world.player, { dex: 99, hp: 5000, hpMax: 5000 }), ally], enemies: [foeA, foeB] });
assert.ok(s && s.active);
assert.equal(s.turn, "player", "the fast main character acts first");

const orderEvents = [];
world.engine.on("event:battle:order", (event) => orderEvents.push(event));
s = world.battle.action({ action: "command", allyId: companion.id, order: "focus", targetId: hunter.id });
restore();
world.engine.flush();
assert.ok(s && s.active, "the battle continues");
assert.equal(s.orders[companion.id].type, "focus");
assert.equal(s.orders[companion.id].targetId, hunter.id, "the focused target is remembered");
assert.equal(orderEvents.length, 1, "the order is announced");
assert.match(orderEvents[0].text, /focus/i);

// Invalid orders do not consume the turn.
restore = stub(world.engine, HIGH.slice());
s = world.battle.action({ action: "command", allyId: "main", order: "focus", targetId: hunter.id });
restore();
assert.equal(s.turn, "player", "an invalid command leaves the turn with the player");

// ---------------------------------------------------------------------------
// 3. Items heal the battle snapshot, consume stock and advance the turn.

const itemWorld = build({ seed: 811, currentId: "loc_wood" });
itemWorld.player.stats.dex = 99;
const itemFoe = itemWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
itemWorld.engine.flush();
const healEvents = [];
itemWorld.engine.on("event:combat:heal", (event) => healEvents.push(event));
restore = stub(itemWorld.engine, HIGH.slice());
let itemState = itemWorld.battle.start({
  allies: [snap(itemWorld.player, { dex: 99, hp: 40, hpMax: 200, items: { bandage: 1 } })],
  enemies: [snap(itemFoe, { hp: 200, hpMax: 200, armor: 100 })]
});
assert.equal(itemState.turn, "player");
itemState = itemWorld.battle.action({ action: "item", itemKey: "bandage", name: "Linen Bandage", kind: "heal", heal: 10, partHeal: 25, parts: ["*"], stopsBleeding: true, blood: 8, part: "torso" });
restore();
itemWorld.engine.flush();
assert.ok(itemState.allies[0].hp > 40, "the bandage heals the battle snapshot");
assert.equal(itemState.allies[0].items.bandage, undefined, "the last bandage is consumed");
assert.equal(healEvents.length, 1, "combat:heal lets the real character follow the battle");
assert.equal(healEvents[0].data.source, "item");

// Damage items strike a chosen enemy without a weapon roll.
const bombWorld = build({ seed: 8112, currentId: "loc_wood" });
bombWorld.player.stats.dex = 99;
const bombFoe = bombWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
bombWorld.engine.flush();
restore = stub(bombWorld.engine, HIGH.slice());
let bombState = bombWorld.battle.start({
  allies: [snap(bombWorld.player, { dex: 99, hp: 100, hpMax: 200, items: { fire_bomb: 1 } })],
  enemies: [snap(bombFoe, { hp: 200, hpMax: 200, armor: 0 })]
});
const bombBefore = bombState.enemies[0].hp;
bombState = bombWorld.battle.action({ action: "item", itemKey: "fire_bomb", name: "Fire Bomb", kind: "damage", damage: 28, targetId: bombFoe.id });
restore();
assert.equal(bombState.enemies[0].hp, bombBefore - 28, "the bomb deals its listed damage");

// ---------------------------------------------------------------------------
// 4. Retreat ends the battle without defeat or death.

const retreatWorld = build({ seed: 812 });
retreatWorld.player.stats.dex = 99;
const retreatFoe = retreatWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
retreatWorld.engine.flush();
const retreatEvents = [];
const defeatEvents = [];
retreatWorld.engine.on("event:combat:withdrew", (event) => retreatEvents.push(event));
retreatWorld.engine.on("event:combat:ended", (event) => defeatEvents.push(event));
restore = stub(retreatWorld.engine, ZERO.slice());
let retreatState = retreatWorld.battle.start({
  allies: [snap(retreatWorld.player, { dex: 99, hp: 100, hpMax: 100 })],
  enemies: [snap(retreatFoe, { hp: 100, hpMax: 100 })]
});
retreatState = retreatWorld.battle.action({ action: "retreat" });
restore();
retreatWorld.engine.flush();
assert.equal(retreatState.active, false);
assert.equal(retreatState.result.retreat, true, "the result marks a withdrawal");
assert.equal(retreatState.result.winnerSide, "enemies", "the enemy holds the field");
assert.equal(retreatEvents.length, 1);
assert.equal(defeatEvents.length, 0, "retreating is not a defeat");
assert.equal(retreatState.allies[0].hp, 100, "the retreating main character keeps their HP");

// ---------------------------------------------------------------------------
// 5. Surrender is gated to a losing position and captures the player.

const loseWorld = build({ seed: 813 });
loseWorld.player.stats.dex = 99;
const loseFoe = loseWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
loseWorld.engine.flush();
const captured = [];
loseWorld.engine.on("event:combat:ended", (event) => captured.push(event));
restore = stub(loseWorld.engine, ZERO.slice());
let loseState = loseWorld.battle.start({
  allies: [snap(loseWorld.player, { dex: 99, hp: 10, hpMax: 100 })],
  enemies: [snap(loseFoe, { hp: 200, hpMax: 200 })]
});
assert.equal(loseState.turn, "player");
assert.equal(loseWorld.battle.canSurrender(), true, "a badly wounded party may surrender");
loseState = loseWorld.battle.action({ action: "surrender" });
restore();
loseWorld.engine.flush();
assert.equal(loseState.active, false);
assert.equal(loseState.result.winnerSide, "enemies");
assert.ok(captured.some((event) => event.data && event.data.outcome === "captured"), "surrender yields a capture outcome");

const strongWorld = build({ seed: 814 });
strongWorld.player.stats.dex = 99;
const strongFoe = strongWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
strongWorld.engine.flush();
restore = stub(strongWorld.engine, ZERO.slice());
strongWorld.battle.start({
  allies: [snap(strongWorld.player, { dex: 99, hp: 100, hpMax: 100 })],
  enemies: [snap(strongFoe, { hp: 100, hpMax: 100 })]
});
assert.equal(strongWorld.battle.canSurrender(), false, "a healthy party cannot surrender");
const refused = strongWorld.battle.action({ action: "surrender" });
restore();
assert.equal(refused.active, true, "the refused surrender keeps the battle running");
assert.equal(refused.turn, "player");

// ---------------------------------------------------------------------------
// 6. Broken enemies can yield when morale fails.

const yieldWorld = build({ seed: 815 });
yieldWorld.player.stats.dex = 99;
const yieldFoe = yieldWorld.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 2, relation: { value: -60 }, nature: "race" });
yieldWorld.engine.flush();
const yields = [];
const ended = [];
yieldWorld.engine.on("event:battle:yield", (event) => yields.push(event));
yieldWorld.engine.on("event:combat:ended", (event) => ended.push(event));
restore = stub(yieldWorld.engine, ZERO.slice());
let yieldState = yieldWorld.battle.start({
  allies: [snap(yieldWorld.player, { dex: 99, str: 1, hp: 100, hpMax: 100, skills: {}, weapon: sword })],
  enemies: [snap(yieldFoe, { hp: 20, hpMax: 100, armor: 100, behavior: { cautious: 80, aggressive: 10 } })]
});
assert.equal(yieldState.turn, "player");
yieldState = yieldWorld.battle.action({ action: "attack", targetId: yieldFoe.id, part: "torso" });
restore();
yieldWorld.engine.flush();
assert.equal(yields.length, 1, "the broken enemy yields");
assert.equal(yieldState.result.yielded, 1);
assert.ok(ended.some((event) => event.data && event.data.outcome === "subdued"), "a yielded enemy is subdued, not killed");

// ---------------------------------------------------------------------------
// 7. Weapon skill adds damage to otherwise identical attacks.

function damageWithSkill(skillValue) {
  const w = build({ seed: 820 + skillValue });
  w.player.stats.dex = 10;
  const enemy = w.characters.spawn(0, { source: "mob", role: "Bandit", archetype: "bandit", locationId: "loc_wood", level: 1, relation: { value: -60 }, nature: "race" });
  w.engine.flush();
  const hits = [];
  w.engine.on("event:combat:damage", (event) => hits.push(event));
  const restoreRng = stub(w.engine, ZERO.slice());
  const state = w.battle.start({
    allies: [snap(w.player, { dex: 99, str: 5, hp: 100, hpMax: 100, weapon: sword, skills: { swords: skillValue } })],
    enemies: [snap(enemy, { hp: 500, hpMax: 500, armor: 0 })]
  });
  assert.equal(state.turn, "player");
  w.battle.action({ action: "attack", targetId: enemy.id, part: "torso" });
  restoreRng();
  w.engine.flush();
  return hits.length ? hits[0].data.amount : 0;
}

const unskilledDamage = damageWithSkill(0);
const skilledDamage = damageWithSkill(100);
assert.ok(skilledDamage > unskilledDamage, "weapon skill improves damage");

console.log("battle tactics test passed");
