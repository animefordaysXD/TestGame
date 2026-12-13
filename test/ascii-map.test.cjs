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

// ----- full world map ------------------------------------------------------
assert.ok(MapAsciiData.world, "map/ascii.js defines a world drawing");
const world = map.worldAsciiMap();
assert.ok(world, "the map module exposes the world ASCII map");
assert.equal(world.region, "world");
assert.equal(world.title, MapAsciiData.world.title);
assert.ok(world.width >= 60 && world.height >= 20, "the world map is large enough for all regions");
assert.equal(world.rows.length, world.height);
for (const row of world.rows) assert.equal(row.length, world.width, "world rows are padded to one width");
assert.equal(world.points.length, siteKeys.size, "every authored site appears on the world map");
const worldGlyphs = new Set();
for (const point of world.points) {
  assert.ok(siteKeys.has(point.site), `${point.site} is a real site`);
  assert.equal(point.present, true, `${point.site} is drawn`);
  assert.ok(point.id, `${point.site} resolves to a location id`);
  assert.ok(worldGlyphs.has(point.glyph) === false, `world glyph ${point.glyph} is unique`);
  worldGlyphs.add(point.glyph);
  assert.ok(world.rows.some((row) => row.includes(`[${point.glyph}]`)), `world grid contains [${point.glyph}] for ${point.site}`);
}
assert.ok(world.rows.some((row) => /[-|+]/.test(row)), "world map draws roads");
const worldLegend = world.legend.map((entry) => entry.glyph).join("");
assert.match(worldLegend, /@/, "world legend marks the player");
assert.match(worldLegend, /\[ \]/, "world legend marks places");

// ----- local site maps ------------------------------------------------------
for (const site of ["greywatch_temple", "greywatch_docks", "wanderers_camp", "old_watchtower", "reedwater_ford", "salt_mine"]) {
  const local = map.siteAsciiMap(site);
  assert.ok(local, site + " has a local ASCII map");
  assert.ok(local.rows.length >= 8, site + " local map has rows");
  assert.ok(local.width >= 20, site + " local map has width");
  assert.equal(local.points.length, 0, site + " local map is not a travel map");
  assert.ok(local.rows.every((row) => row.length === local.width), site + " local rows are padded");
}

console.log("ascii map test passed");
