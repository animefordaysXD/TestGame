/* Node tests for the trade module. Run: node test/trade.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../equipment/data.js");
require("../equipment/equipment.js");
require("../survival/data.js");
require("../survival/survival.js");
require("../items/data.js");
require("../items/items.js");
require("../trade/data.js");
require("../trade/trade.js");

function buildEngine(seed = 20261206) {
  const engine = new Engine({ seed, tickMinutes: 10 });
  const main = createMainCharacterModule();
  const equipment = createEquipmentModule();
  const survival = createSurvivalModule();
  const items = createItemsModule();
  const trade = createTradeModule();
  engine.register(main);
  engine.register(equipment);
  engine.register(survival);
  engine.register(items);
  engine.register(trade);
  const character = main.save({ name: "Trader", gender: "female", age: 30 });
  engine.flush();
  return { engine, main, equipment, survival, items, trade, character };
}

const world = buildEngine();
const npc = { id: "npc_peddler", name: "Oren the Peddler", title: "Peddler", level: 2, voice: "sly" };
const opened = world.trade.open(npc);
world.engine.flush();
assert.ok(opened, "trade opens");
assert.ok(opened.offers.length >= 3, "the peddler has offers");
assert.ok(opened.offers.some((offer) => offer.kind === "supply"), "supplies are always stocked");
assert.ok(opened.offers.some((offer) => offer.kind === "item"), "gear is stocked");
assert.equal(world.trade.active(), true);
assert.equal(world.trade.current().npc.name, npc.name);

const supply = opened.offers.find((offer) => offer.kind === "supply" && offer.supply === "rations");
const rationsBefore = world.survival.values().rations;
const goldBefore = world.character.gold;
const boughtSupply = world.trade.buy(supply.id);
world.engine.flush();
assert.equal(boughtSupply.ok, true);
assert.equal(world.character.gold, goldBefore - supply.price, "buying spends gold");
assert.equal(world.survival.values().rations, rationsBefore + 1, "rations are delivered to survival");

const gear = opened.offers.find((offer) => offer.kind === "item" && world.character.gold >= offer.price);
if (!gear) {
  // Give the character enough for any offer and reopen so the offer still exists.
  world.character.gold = 500;
  world.engine.flush();
}
const target = gear || world.trade.current().offers.find((offer) => offer.kind === "item");
const itemsBefore = Object.keys(world.engine.state.modules.equipment.items).length;
const bought = world.trade.buy(target.id);
world.engine.flush();
assert.equal(bought.ok, true, "a gear purchase succeeds");
assert.equal(Object.keys(world.engine.state.modules.equipment.items).length, itemsBefore + 1,
  "the purchased item enters the inventory");

const purchased = Object.values(world.engine.state.modules.equipment.items).at(-1);
const goldAfterBuy = world.character.gold;
const sold = world.trade.sell({ itemId: purchased.id, key: purchased.key, name: purchased.name, rarity: purchased.rarity });
world.engine.flush();
assert.equal(sold.ok, true);
assert.ok(world.character.gold > goldAfterBuy, "selling pays gold");
assert.equal(world.engine.state.modules.equipment.items[purchased.id], undefined, "the sold item leaves the inventory");

// Materials can be sold from the stackable inventory.
world.items.add("wolf_pelt", 3, "test");
world.engine.flush();
const materialGold = world.character.gold;
const unit = world.trade.materialPriceFor("wolf_pelt");
assert.ok(unit >= 1, "materials have a sell price");
const materialSale = world.trade.sellMaterial("wolf_pelt", 2);
world.engine.flush();
assert.equal(materialSale.ok, true, "selling materials succeeds");
assert.equal(world.items.count("wolf_pelt"), 1, "selling consumes the right amount");
assert.ok(world.character.gold > materialGold, "selling materials pays gold");
assert.equal(materialSale.price, unit * 2, "the sale pays the unit price times quantity");
const tooMany = world.trade.sellMaterial("wolf_pelt", 99);
world.engine.flush();
assert.equal(tooMany.ok, true);
assert.equal(world.items.count("wolf_pelt"), 0, "selling all clamps to the carried amount");

// Insufficient funds are refused.
world.character.gold = 0;
world.engine.flush();
const expensive = world.trade.current().offers.find((offer) => offer.kind === "item");
if (expensive) {
  const refused = world.trade.buy(expensive.id);
  world.engine.flush();
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, "gold");
  assert.equal(world.character.gold, 0);
}

world.trade.close();
world.engine.flush();
assert.equal(world.trade.active(), false);

// Save/load keeps an open trade session.
const second = buildEngine(3030);
second.trade.open(npc);
second.engine.flush();
const saved = second.engine.serialize();
const third = buildEngine(4040);
third.engine.load(saved);
third.engine.flush();
assert.equal(third.trade.active(), true);
assert.equal(third.trade.current().offers.length, second.trade.current().offers.length);

for (const file of ["../trade/trade.js", "../trade/data.js"]) {
  const text = fs.readFileSync(path.join(__dirname, file), "utf8");
  assert.ok(!/Math\.random/.test(text), `${file} must not use Math.random`);
}

console.log("trade test passed");
