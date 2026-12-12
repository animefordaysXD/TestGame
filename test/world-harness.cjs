/* Shared Node harness for the living-world tests. Not a test file. */
global.window = global;

require("../engine.js");
require("../characters/statsData.js");
require("../characters/stats.js");
require("../characters/bodyData.js");
require("../characters/body.js");
require("../characters/behaviorData.js");
require("../characters/behavior.js");
require("../characters/data.js");
require("../characters/characters.js");
require("../characters/mainCharacterData.js");
require("../characters/mainCharacter.js");
require("../items/data.js");
require("../items/items.js");
require("../equipment/data.js");
require("../equipment/equipment.js");
require("../bestiary/data.js");
require("../bestiary/bestiary.js");
require("../attraction/data.js");
require("../attraction/attraction.js");
require("../town/data.js");
require("../town/town.js");
require("../factions/data.js");
require("../factions/factions.js");
require("../dialogue/data.js");
require("../dialogue/dialogue.js");
require("../world/data.js");
require("../world/world.js");
require("../ledger/data.js");
require("../ledger/ledger.js");
require("../party/data.js");
require("../party/party.js");
require("../summons/data.js");
require("../summons/summons.js");
require("../battle/data.js");
require("../battle/battle.js");
require("../travel/data.js");
require("../travel/travel.js");

function build(options = {}) {
  const sites = {
    loc_village: { key: "greywatch_village", name: "Greywatch Village" },
    loc_castle: { key: "greywatch_castle", name: "Greywatch Castle" },
    loc_market: { key: "greywatch_market", name: "Greywatch Market" },
    loc_wood: { key: "whispering_wood", name: "Whispering Wood" },
    loc_road: { key: "old_stone_road", name: "Old Stone Road" },
    loc_reed: { key: "reedwater_ford", name: "Reedwater Ford" },
    ...(options.sites || {})
  };
  const map = {
    name: "map", depends: [],
    init() {},
    siteForLocation(id) {
      const site = sites[id];
      return site ? { ...site } : null;
    },
    siteFor(key) {
      const entry = Object.entries(sites).find(([, site]) => site.key === key);
      return entry ? { key, id: entry[0] } : null;
    }
  };
  const engine = new Engine({ seed: options.seed || 9001, tickMinutes: 10 });
  engine.register(map);
  const characters = createCharactersModule();
  const main = createMainCharacterModule();
  const items = createItemsModule();
  const equipment = createEquipmentModule();
  const bestiary = createBestiaryModule();
  const attraction = createAttractionModule();
  const town = createTownModule();
  const factions = createFactionsModule();
  const dialogue = createDialogueModule();
  const world = createWorldModule();
  const ledger = createLedgerModule();
  const party = createPartyModule();
  const summons = createSummonsModule();
  const battle = createBattleModule();
  const travel = createTravelModule();
  engine.register(characters);
  engine.register(main);
  engine.register(items);
  engine.register(equipment);
  engine.register(bestiary);
  engine.register(attraction);
  if (options.town) engine.register(town);
  engine.register(factions);
  engine.register(dialogue);
  engine.register(world);
  engine.register(ledger);
  engine.register(party);
  engine.register(summons);
  engine.register(battle);
  engine.register(travel);
  const player = main.save({ name: "World Tester", gender: "female", age: 29 });
  engine.flush();
  engine.state.modules.locations = {
    currentId: options.currentId || "",
    locations: {
      loc_village: { id: "loc_village", key: "greywatch_village", name: "Greywatch Village", biomeKey: "grassland", hostility: 20, level: 1 },
      loc_castle: { id: "loc_castle", key: "greywatch_castle", name: "Greywatch Castle", biomeKey: "landmark", hostility: 10, level: 2 },
      loc_market: { id: "loc_market", key: "greywatch_market", name: "Greywatch Market", biomeKey: "landmark", hostility: 10, level: 1 },
      loc_wood: { id: "loc_wood", key: "whispering_wood", name: "Whispering Wood", biomeKey: "forest", hostility: 70, level: 2 },
      loc_road: { id: "loc_road", key: "old_stone_road", name: "Old Stone Road", biomeKey: "grassland", hostility: 55, level: 2 },
      loc_reed: { id: "loc_reed", key: "reedwater_ford", name: "Reedwater Ford", biomeKey: "swamp", hostility: 60, level: 2 }
    }
  };
  return { engine, map, characters, main, items, equipment, bestiary, attraction, town, factions, dialogue, world, ledger, party, summons, battle, travel, player, sites };
}

function stub(engine, values) {
  const original = engine.rng.next;
  const queue = values.slice();
  engine.rng.next = () => (queue.length ? queue.shift() : 0);
  return () => { engine.rng.next = original; };
}

module.exports = { build, stub };
