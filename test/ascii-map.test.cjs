/* Node tests for the authored ASCII Greywatch map. Run: node test/ascii-map.test.cjs */
const assert = require("node:assert/strict");

global.window = global;
require("../engine.js");
require("../locations/data.js");
require("../locations/locations.js");
require("../map/data.js");
require("../map/ascii.js");
require("../map/map.js");

const engine = new Engine({ seed: 20261205, tickMinutes: 10 });
const locations = createLocationsModule();
const map = createMapModule();
engine.register(locations);
engine.register(map);
engine.fire({ type: "map:load" });
engine.flush();

assert.ok(MapAsciiData, "map/ascii.js defines MapAsciiData");
assert.equal(MapAsciiData.region, "greywatch");
assert.ok(MapAsciiData.title, "the region has a title");
assert.ok(Array.isArray(MapAsciiData.grid) && MapAsciiData.grid.length >= 10, "the map has rows");
assert.ok(Array.isArray(MapAsciiData.points) && MapAsciiData.points.length >= 5, "the map has places");

const siteKeys = new Set(MapData.world.locations.map((site) => site.key));
const glyphs = new Set();
for (const point of MapAsciiData.points) {
  assert.ok(point.glyph && /^[A-Za-z]$/.test(point.glyph), `${point.site} has a one-letter glyph`);
  assert.equal(glyphs.has(point.glyph), false, `glyph ${point.glyph} is unique`);
  glyphs.add(point.glyph);
  assert.ok(siteKeys.has(point.site), `${point.site} is a real map site`);
  assert.ok(point.label, `${point.site} has a label`);
}

const ascii = map.asciiMap();
assert.ok(ascii, "the map module exposes the ASCII map");
assert.equal(ascii.title, "Greywatch");
assert.ok(ascii.width >= 40 && ascii.height >= 10, "the grid is big enough to draw");
assert.equal(ascii.rows.length, ascii.height);
for (const row of ascii.rows) {
  assert.equal(row.length, ascii.width, "every row is padded to one width");
}
assert.equal(ascii.points.length, MapAsciiData.points.length);
for (const point of ascii.points) {
  assert.ok(point.id, `${point.site} resolves to a location id after map:load`);
  assert.equal(point.present, true, `${point.site} has a [${point.glyph}] token in the grid`);
  assert.ok(ascii.rows.some((row) => row.includes(`[${point.glyph}]`)), `the grid contains [${point.glyph}]`);
}
assert.equal(ascii.rows.some((row) => row.includes("[@]")), false, "the current-position marker is added by the UI, not the data");

// Every place is reachable from the starting village along the authored graph.
const start = ascii.points.find((point) => point.site === MapData.world.start);
assert.ok(start && start.id, "the starting site is on the ASCII map");
const routes = locations.connectionsFor(start.id);
for (const point of ascii.points) {
  if (point.site === start.site) continue;
  assert.ok(routes.some((route) => route.id === point.id),
    `${point.site} has a direct road from the starting village`);
}

for (const point of ascii.points) {
  const site = MapData.world.locations.find((entry) => entry.key === point.site);
  assert.ok(site, `${point.site} exists in map/data.js`);
}

console.log("ascii map test passed");
