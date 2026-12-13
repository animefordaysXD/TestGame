/* Node tests for defeat intent, incapacitation, capture and death.
   Run: node test/defeat.test.cjs */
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
CombatData.settings.statusEffects = false;
require("../combat/combat.js");

const engine = new Engine({ seed: 4411, tickMinutes: 10 });
const main = createMainCharacterModule();
const chars = createCharactersModule();
const combat = createCombatModule();
engine.register(main);
engine.register(chars);
engine.register(combat);
const player = main.save({ name: "Defeat Tester", gender: "male", age: 40 });
engine.flush();

const intent = (winner, context) => combat.chooseDefeatOutcome(winner, context);
const person = (overrides = {}) => ({
  id: "npc", name: "Someone", nature: "race", archetype: { key: "peasant" },
  traits: [], behavior: { aggression: 50, generosity: 50 }, ...overrides
});

// Hostile beasts and cruel bandits kill.
assert.equal(intent({ ...person({ nature: "beast" }) }), "kill");
assert.equal(intent(person({ archetype: { key: "bandit" }, traits: ["Cruel"] })), "kill");
assert.equal(intent(person({ archetype: { key: "bandit" }, behavior: { aggression: 95, generosity: 10 } })), "kill");

// Kind or generous NPCs knock the player out instead.
assert.equal(intent(person({ archetype: { key: "bandit" }, traits: ["Kind"] })), "knockout");
assert.equal(intent(person({ archetype: { key: "bandit" }, behavior: { aggression: 10, generosity: 90 } })), "knockout");
assert.equal(intent(person({ archetype: { key: "merchant" }, traits: ["Merciful"] })), "knockout");

// Guards and knights capture, but a cruel knight can still kill.
assert.equal(intent(person({ archetype: { key: "knight" } })), "capture");
assert.equal(intent(person({ archetype: { key: "guard" } })), "capture");
assert.equal(intent(person({ archetype: { key: "knight" }, traits: ["Kind"] })), "capture");
assert.equal(intent(person({ archetype: { key: "knight" }, traits: ["Cruel"] })), "kill");

// 0 HP does not automatically mean death.
const deaths = [];
const captures = [];
const defeats = [];
engine.on("event:mainCharacter:death", (e) => deaths.push(e));
engine.on("event:player:captured", (e) => captures.push(e));
engine.on("event:mainCharacter:defeated", (e) => defeats.push(e));

main.setDefeat("incapacitated", { cause: "A blunt club" });
engine.flush();
assert.equal(main.state(), "incapacitated");
assert.notEqual(main.state(), "dead", "incapacitation is not death");
assert.equal(deaths.length, 0, "incapacitation does not fire the death event");
assert.equal(defeats.at(-1).data.state, "incapacitated");

// A captured player is held, not dead. Combat reports the outcome as "capture".
main.setDefeat("capture", { cause: "The watch", captor: "Watchman" });
engine.flush();
assert.equal(main.state(), "captured");
assert.equal(deaths.length, 0);
assert.equal(captures.length, 1, "capture fires its own event");

// Real death stops revival and reports a cause. Combat reports the outcome as "kill".
main.setDefeat("kill", { cause: "A grey wolf" });
engine.flush();
assert.equal(main.state(), "dead");
assert.equal(deaths.length, 1);
assert.equal(deaths[0].data.cause, "A grey wolf");
assert.equal(main.revive(), null, "the dead cannot simply stand back up");

// The Game Over condition is exactly the dead state.
const gameOver = () => main.state() === "dead";
assert.equal(gameOver(), true);
assert.equal(main.setDefeat("incapacitated"), "incapacitated");
assert.equal(gameOver(), false, "incapacitation must not trigger Game Over");

// Closing a fight after a lost torso / knockout must recover, or every action stays locked.
assert.equal(main.recoverIfDowned(0, 0.25), "alive", "an incapacitated character stands back up");
assert.equal(main.state(), "alive");
assert.ok(player.stats.hpCurrent > 0, "recovery restores usable HP");
assert.equal(main.recoverIfDowned(0, 0.25), null, "a standing character is not revived twice");

// The reported case: a lost torso leaves 0 HP; closing the fight must still recover.
CharacterBody.damagePart(player.body, "torso", 999, { permanent: true });
main.setDefeat("incapacitated", { cause: "Lost torso" });
assert.equal(player.stats.hpCurrent, 0, "a lost torso drops the character to 0 HP");
assert.equal(main.recoverIfDowned(0, 0.25), "alive", "closing the fight recovers a lost-torso knockout");
assert.ok(player.stats.hpCurrent > 0);
assert.equal(player.body.parts.torso.lost, true, "recovery does not erase the permanent injury");

main.setDefeat("capture", { cause: "The watch" });
assert.equal(main.recoverIfDowned(0, 0.25), null, "captured characters are not freed by closing a fight");
assert.equal(main.state(), "captured");

main.setDefeat("kill", { cause: "A grey wolf" });
assert.equal(main.recoverIfDowned(0, 0.25), null, "dead characters stay dead");
assert.equal(main.state(), "dead");

console.log("defeat test passed");
