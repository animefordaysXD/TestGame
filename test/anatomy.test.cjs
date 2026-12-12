/* Node tests for creature-specific anatomy, hit shares and part durability.
   Run: node test/anatomy.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../characters/bodyData.js");
require("../characters/body.js");

const B = CharacterBody;
const human = B.create("human");
const wolf = B.create("wolf");
const dragon = B.create("dragon");

assert.equal(B.anatomyFor("human"), "human");
assert.equal(B.anatomyFor("goblin"), "human", "goblins use the humanoid anatomy");
assert.equal(B.anatomyFor("wolf"), "wolf");
assert.equal(B.anatomyFor("direwolf"), "wolf");
assert.equal(B.anatomyFor("young_dragon"), "dragon");
assert.equal(B.anatomyFor("giant_spider"), "spider");

assert.ok(human.parts.head && human.parts.neck && human.parts.leftArm && human.parts.rightLeg);
assert.ok(wolf.parts.frontLeftLeg && wolf.parts.rearRightLeg, "a wolf has four legs");
assert.ok(!wolf.parts.leftArm, "a wolf does not borrow human arms");
assert.ok(dragon.parts.leftWing && dragon.parts.rightWing, "a dragon has wings");
assert.ok(dragon.parts.tail, "a dragon has a tail");
assert.ok(dragon.parts.frontLeftLeg && dragon.parts.rearRightLeg, "a dragon has four limbs");

assert.equal(dragon.parts.neck.hpMax, 70);
assert.ok(dragon.parts.neck.hpMax > human.parts.neck.hpMax * 3, "a dragon neck is far tougher");
assert.ok(dragon.parts.torso.hpMax > human.parts.torso.hpMax, "a dragon torso is larger");
assert.ok(dragon.parts.neck.armor > human.parts.neck.armor, "a dragon neck has natural armor");

const humanSummary = B.summary(human);
const wolfSummary = B.summary(wolf);
const dragonSummary = B.summary(dragon);
const humanHead = humanSummary.parts.find((part) => part.key === "head");
const humanNeck = humanSummary.parts.find((part) => part.key === "neck");
const humanTorso = humanSummary.parts.find((part) => part.key === "torso");
assert.ok(humanTorso.hitShare > humanHead.hitShare, "the torso is a much larger target than the head");
assert.ok(humanTorso.hitShare > humanNeck.hitShare, "the torso is a much larger target than the neck");
assert.ok(humanHead.accuracy < humanTorso.accuracy, "called head shots are less accurate than torso shots");
assert.ok(humanNeck.accuracy < humanTorso.accuracy, "called neck shots are less accurate than torso shots");
assert.equal(wolfSummary.anatomy, "wolf");
assert.equal(dragonSummary.anatomy, "dragon");
assert.ok(wolfSummary.parts.some((part) => part.key === "frontLeftLeg"));
assert.ok(dragonSummary.parts.some((part) => part.key === "leftWing"));

// The same shared helpers work across anatomies.
const dragonBody = B.create("dragon");
const hit = B.damagePart(dragonBody, "leftWing", 999, { permanent: true });
assert.equal(hit.lostNow, true);
assert.equal(dragonBody.parts.leftWing.lost, true);
assert.equal(B.penalties(dragonBody).canFly, true, "one wing does not ground a dragon");
B.damagePart(dragonBody, "rightWing", 999, { permanent: true });
assert.equal(B.penalties(dragonBody).canFly, false, "two ruined wings ground a dragon");
B.damagePart(dragonBody, "neck", 999, { permanent: true });
assert.equal(B.penalties(dragonBody).instantDeath, true);

// Old save bodies gain the anatomy field without losing their parts.
const migrated = B.normalise({ parts: { head: { hp: 5, status: "wounded" }, torso: { hp: 20 } } }, "human");
assert.equal(migrated.anatomy, "human");
assert.equal(migrated.parts.head.hp, 5);
assert.equal(migrated.parts.torso.hp, 20);
assert.ok(migrated.parts.leftArm, "missing parts are filled from the anatomy");

console.log("anatomy test passed");
