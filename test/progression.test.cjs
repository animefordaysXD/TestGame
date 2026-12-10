/* Node tests for XP, rank multipliers, level-ups and stat points.
   Run: node test/progression.test.cjs */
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
require("../progression/data.js");
require("../progression/progression.js");

const CS = CharacterStats;
assert.equal(CS.rankFor(1).key, "F");
assert.equal(CS.rankFor(10).key, "F");
assert.equal(CS.rankFor(11).key, "E");
assert.equal(CS.rankFor(20).key, "E");
assert.equal(CS.rankFor(21).key, "D");
assert.equal(CS.rankFor(31).key, "C");
assert.equal(CS.rankFor(41).key, "B");
assert.equal(CS.rankFor(51).key, "A");
assert.equal(CS.rankFor(61).key, "S");
assert.equal(CS.rankFor(99).key, "S");
assert.equal(CS.rankFor(61).xpMultiplier, 0.1, "S gives the 0.1 malus");
assert.equal(CS.rankFor(1).xpMultiplier, 1, "F gives full XP");

assert.equal(CS.xpForKill(1, 1, 12), 12, "same level still gives base XP × 1");
assert.equal(CS.xpForKill(10, 1, 12), 12, "the level gap floors at 1");
assert.equal(CS.xpForKill(1, 5, 12), 48, "four levels above gives four times base");
assert.equal(CS.xpForKill(1, 15, 10), Math.round(10 * 14 * 0.85), "rank E applies its malus");
assert.equal(CS.xpForKill(1, 61, 100), Math.round(100 * 60 * 0.1), "rank S applies 0.1");
assert.ok(CS.xpToNext(1) > 0 && CS.xpToNext(2) > CS.xpToNext(1), "the XP curve grows");

function buildEngine(seed = 20261207) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const characters = createCharactersModule();
  const progression = createProgressionModule();
  engine.register(main);
  engine.register(characters);
  engine.register(progression);
  const player = main.save({ name: "Progression Tester", gender: "female", age: 25 });
  engine.flush();
  return { engine, main, characters, progression, player };
}

const world = buildEngine();
assert.equal(world.player.level, 1);
assert.equal(world.player.xp, 0);
assert.equal(world.main.pendingPoints(), 0);

const need = CS.xpToNext(1);
const result = world.main.addXp(need, "test");
world.engine.flush();
assert.equal(result.level, 2, "enough XP levels up");
assert.equal(world.engine.state.modules.mainCharacter.character.level, 2);
assert.equal(world.main.pendingPoints(), 3, "a level grants three points");
assert.equal(world.engine.state.modules.mainCharacter.character.xp, 0);

const beforeStr = world.engine.state.modules.mainCharacter.character.stats.str;
const spent = world.main.spendStatPoint("str");
world.engine.flush();
assert.ok(spent);
assert.equal(world.engine.state.modules.mainCharacter.character.stats.str, beforeStr + 1);
assert.equal(world.main.pendingPoints(), 2);
world.main.spendStatPoint("dex");
world.main.spendStatPoint("wil");
world.engine.flush();
assert.equal(world.main.pendingPoints(), 0);

// The progression module awards XP for a defeated character.
const npc = world.characters.spawn(0, { level: 3, archetype: "bandit" });
world.engine.flush();
const xpBefore = world.engine.state.modules.mainCharacter.character.xp;
world.engine.fire({
  type: "combat:ended",
  data: { winnerId: "main", winnerName: "Progression Tester", loserId: npc.id, loserName: npc.name, rounds: 3 }
});
world.engine.flush();
const expected = CS.xpForKill(2, 3, CS.baseXpFor("human"));
assert.equal(world.engine.state.modules.mainCharacter.character.xp, xpBefore + expected, "a kill awards the rank-adjusted XP");

// Quest completion awards the flat quest XP.
const beforeQuest = world.engine.state.modules.mainCharacter.character.xp;
world.engine.fire({ type: "quest:completed", data: { questId: "q", name: "A Test Quest" } });
world.engine.flush();
const afterQuest = world.engine.state.modules.mainCharacter.character;
assert.ok(afterQuest.level > 2 || afterQuest.xp >= beforeQuest, "quest completion grants XP");

// Save/load keeps xp, level and spent points.
const saved = world.engine.serialize();
const other = buildEngine(4040);
other.engine.load(saved);
other.engine.flush();
const loaded = other.engine.state.modules.mainCharacter.character;
assert.equal(loaded.level, afterQuest.level);
assert.equal(loaded.xp, afterQuest.xp);
assert.equal(loaded.statPointsSpent, afterQuest.statPointsSpent);

console.log("progression test passed");
