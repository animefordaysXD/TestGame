/* Node tests for NPC memory and the per-NPC memory JSON mirror.
   Run: node test/memory.test.cjs */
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

function makeDir(name) {
  const files = new Map();
  const dirs = new Map();
  return {
    name, files,
    async getDirectoryHandle(child, options = {}) {
      if (!dirs.has(child)) {
        if (!options.create) throw new Error("missing dir " + child);
        dirs.set(child, makeDir(child));
      }
      return dirs.get(child);
    },
    async getFileHandle(child, options = {}) {
      if (!files.has(child)) {
        if (!options.create) throw new Error("missing file " + child);
        files.set(child, { data: "" });
      }
      const entry = files.get(child);
      return {
        async createWritable() {
          return {
            async write(value) { entry.data = typeof value === "string" ? value : String(value); },
            async close() {}
          };
        },
        async getFile() { return { text: async () => entry.data }; }
      };
    },
    async removeEntry(child) {
      if (!files.delete(child)) dirs.delete(child);
    },
    async *entries() {
      for (const [key, entry] of files) yield [key, entry];
    }
  };
}

(async () => {
  const engine = new Engine({ seed: 20261207, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const characters = createCharactersModule();
  engine.register(main);
  engine.register(characters);
  main.save({ name: "Memory Tester", gender: "female", age: 30 });
  engine.flush();

  const npc = characters.spawn(0, { level: 2, role: "Pilgrim", archetype: "peasant" });
  engine.flush();
  assert.ok(npc.memory, "an NPC carries a memory block");
  assert.equal(npc.memory.interactions.length, 0);
  assert.equal(npc.memory.counters.talks, 0);

  engine.fire({ type: "dialogue:talked", data: { npcId: npc.id, name: "Memory Tester" } });
  engine.flush();
  assert.equal(npc.memory.counters.talks, 1);
  assert.equal(npc.memory.player.name, "Memory Tester");
  assert.match(npc.memory.interactions.at(-1).summary, /Spoke/);

  engine.fire({ type: "dialogue:topic", data: { npc: { id: npc.id }, topic: "rumours", line: "A rumour." } });
  engine.fire({ type: "trade:bought", data: { npcId: npc.id, name: "Trail rations", price: 6 } });
  engine.fire({ type: "trade:sold", data: { npcId: npc.id, name: "Old Boots", price: 2 } });
  engine.fire({ type: "combat:ended", data: { winnerId: "main", winnerName: "Memory Tester", loserId: npc.id, loserName: npc.name, rounds: 3 } });
  characters.adjustRelation(npc.id, 5);
  engine.flush();
  assert.equal(npc.memory.counters.topics, 1);
  assert.equal(npc.memory.counters.trades, 2);
  assert.equal(npc.memory.counters.losses, 1);
  assert.equal(npc.memory.counters.relationChanges, 1);
  assert.ok(npc.memory.interactions.length >= 6);
  assert.ok(npc.memory.player.lastRelation >= 0);

  // Saving promotes the NPC to Named NPC; connecting the folder writes the memory mirror.
  const root = makeDir("root");
  global.showDirectoryPicker = async () => root;
  characters.save(npc.id);
  engine.flush();
  await characters.connectFolder();
  const named = await root.getDirectoryHandle("characters");
  const namedFolder = await named.getDirectoryHandle("Named NPC");
  const names = [];
  for await (const [name] of namedFolder.entries()) names.push(name);
  assert.ok(names.includes(npc.id + ".json"), "the NPC JSON is mirrored");
  assert.ok(names.includes(npc.id + ".memory.json"), "the memory JSON is mirrored");

  const handle = await namedFolder.getFileHandle(npc.id + ".memory.json");
  const file = await handle.getFile();
  const memory = JSON.parse(await file.text());
  assert.equal(memory.npcId, npc.id);
  assert.equal(memory.counters.talks, 1);
  assert.equal(memory.counters.trades, 2);
  assert.ok(Array.isArray(memory.interactions));

  // A later interaction rewrites the named memory file.
  engine.fire({ type: "dialogue:talked", data: { npcId: npc.id, name: "Memory Tester" } });
  engine.flush();
  await new Promise((resolve) => setTimeout(resolve, 10));
  const handle2 = await namedFolder.getFileHandle(npc.id + ".memory.json");
  const file2 = await handle2.getFile();
  const memory2 = JSON.parse(await file2.text());
  assert.equal(memory2.counters.talks, 2);

  console.log("memory test passed");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
