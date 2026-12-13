/* Node tests for body-part HP, blood, statuses and capture/kill estimates.
   Run: node test/health.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../characters/bodyData.js");
require("../characters/body.js");

const B = CharacterBody;
const body = B.create();

assert.ok(body.parts.neck, "the body includes a neck");
assert.equal(body.blood, 100);
assert.ok(body.parts.head.hpMax >= 20, "the head has local HP");
assert.ok(body.parts.leftArm.hpMax >= 20, "the left arm has local HP");

// Part damage and loss.
const hit = B.damagePart(body, "leftArm", 999, { permanent: true });
assert.equal(hit.lostNow, true);
assert.equal(body.parts.leftArm.lost, true);
assert.equal(body.parts.leftArm.permanent, true);
assert.equal(body.parts.leftArm.hp, 0);

let pen = B.penalties(body);
assert.equal(pen.leftArmLost, true);
assert.ok(pen.missChance > 0, "a missing arm adds a miss chance");
assert.equal(pen.canUseArm("left"), false);
assert.equal(pen.canUseArm("right"), true);
assert.equal(pen.canUseTwoHanded, false, "one lost arm is not enough to wield a two-handed weapon");

B.damagePart(body, "rightArm", 999, { permanent: true });
pen = B.penalties(body);
assert.equal(pen.canUseTwoHanded, false, "both arms missing blocks two-handed attacks");

B.damagePart(body, "leftLeg", 999, { permanent: true });
pen = B.penalties(body);
assert.equal(pen.missingLegs, 1);
assert.ok(pen.dodgePenalty > 0, "a missing leg penalizes dodging");
assert.equal(pen.canMove, true);

B.damagePart(body, "rightLeg", 999, { permanent: true });
pen = B.penalties(body);
assert.equal(pen.missingLegs, 2);
assert.equal(pen.canMove, false, "two missing legs block movement");
assert.equal(pen.canDodge, false, "two missing legs block dodging");

// Neck/head loss is instant death.
B.damagePart(body, "neck", 999, { permanent: true });
pen = B.penalties(body);
assert.equal(pen.instantDeath, true);

// Blood loss and status effects.
const fresh = B.create();
B.applyBlood(fresh, 40);
assert.equal(fresh.blood, 60);
B.addStatus(fresh, "bleed", { damage: 3, turns: 2 });
B.addStatus(fresh, "poison", { turns: 3, potency: 0.2 });
B.addStatus(fresh, "stun", { turns: 1 });
const mods = B.statusModifiers(fresh);
assert.ok(mods.attackMultiplier < 1, "poison weakens attacks");
assert.ok(mods.dodgePenalty > 0, "poison reduces dodging");
assert.equal(mods.healingMultiplier, 0.5, "poison halves healing");
const tick = B.tickStatuses(fresh);
assert.equal(tick.bleedDamage, 3);
assert.equal(tick.stunned, true);
assert.equal(fresh.statuses.bleed.turns, 1);
assert.equal(fresh.statuses.stun, null, "one-turn stun expires after the tick");

// Capture chance rises when legs are lost; head/neck loss raises the kill chance.
const runner = B.create();
const caught = B.create();
B.damagePart(caught, "leftLeg", 999, { permanent: true });
B.damagePart(caught, "rightLeg", 999, { permanent: true });
B.applyBlood(caught, 40);
assert.ok(B.captureKillChance(caught).captureChance > B.captureKillChance(runner).captureChance,
  "a character who cannot run is easier to capture");
B.damagePart(caught, "head", 999, { permanent: true });
assert.ok(B.captureKillChance(caught).killChance > 0.9, "head loss makes a kill near-certain");

// Healing restores HP, blood, statuses and lost parts.
B.healPart(caught, "leftLeg", 10, { restoreLost: true });
assert.equal(caught.parts.leftLeg.lost, false);
B.restoreAll(caught);
assert.equal(caught.blood, 100);
assert.equal(caught.parts.head.lost, false);
assert.equal(caught.parts.head.hp, caught.parts.head.hpMax);
assert.deepEqual(caught.statuses, { bleed: null, stun: null, poison: null });

// Summary is JSON-safe.
const summary = B.summary(caught);
assert.ok(Array.isArray(summary.parts) && summary.parts.length >= 11);
assert.equal(summary.blood, 100);
assert.doesNotThrow(() => JSON.parse(JSON.stringify(summary)));

for (const file of ["../characters/body.js", "../characters/bodyData.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("health test passed");
