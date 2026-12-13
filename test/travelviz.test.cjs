/* Tests for the standalone TravelViz renderer. Run: node test/travelviz.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../travelviz/data.js");
require("../travelviz/travelviz.js");

const scene = TravelViz.create({
  seed: "unit-test", origin: "Greywatch", destination: "Whispering Wood",
  biome: "forest", party: 2
});
assert.ok(scene);
assert.equal(scene.scene.width, TravelViz.settings.width);
assert.equal(scene.scene.height, TravelViz.settings.height);

const frameA = scene.frame(0.25, 0.1);
const lines = frameA.split("\n");
assert.equal(lines.length, TravelViz.settings.height);
for (const line of lines) assert.equal(line.length, TravelViz.settings.width);
assert.ok(frameA.includes("^") || frameA.includes("#"), "the scene contains forest glyphs");

// Rendering is deterministic for the same scene/progress/look.
assert.equal(scene.frame(0.25, 0.1), frameA);
assert.notEqual(scene.frame(0.6, 0.1), frameA, "progress changes the view");
assert.notEqual(scene.frame(0.25, 0.5), frameA, "looking changes the view");

// Different biomes produce different scenery.
const seen = new Set();
for (const biome of TravelViz.biomes()) {
  const view = TravelViz.create({ seed: "biome", biome: biome.key, party: 0 });
  const frame = view.frame(0.35, 0, { time: "night", weather: "clear" });
  assert.equal(frame.split("\n").length, TravelViz.settings.height);
  seen.add(frame);
}
assert.ok(seen.size >= 5, "the biome palettes produce distinct frames");
assert.ok(TravelViz.biomes().some((entry) => entry.key === "swamp"));

// The module is standalone: no game registration or index script tag.
const index = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.equal(index.includes("travelviz"), false, "TravelViz is not loaded by the game page");
assert.equal(typeof global.Engine, "undefined", "the renderer does not require the game engine");

console.log("travelviz test passed");
