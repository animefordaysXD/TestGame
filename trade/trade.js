/* Trade module v1.0 — a small procedural merchant stock.
   It owns the `trade` slice: which NPC is open, the offers and the last purchase. Buying
   spends gold through mainCharacter and adds the item through equipment:add; supplies go
   through survival:supply. Selling removes the item through equipment:remove and pays gold.
   Content lives in trade/data.js. */
(function (global) {
  "use strict";
  const D = global.TradeData;

  if (!D || !D.settings)
    throw new Error("trade/data.js must define TradeData.settings");

  const SETTINGS = D.settings;
  const PRICES = D.rarityPrices && typeof D.rarityPrices === "object" ? D.rarityPrices : {};
  const SUPPLIES = Array.isArray(D.supplies) ? D.supplies : [];
  const MIN_OFFERS = Math.max(1, Math.round(Number(SETTINGS.minOffers) || 2));
  const MAX_OFFERS = Math.max(MIN_OFFERS, Math.round(Number(SETTINGS.maxOffers) || 4));
  const SELL_MULTIPLIER = Math.max(0.05, Math.min(1, Number(SETTINGS.sellMultiplier) || 0.5));
  const LEVEL_BONUS = Math.max(0, Number(SETTINGS.levelPriceBonus) || 0.04);

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const priceFor = (rarity, level) => {
    const base = Math.max(1, int(PRICES[rarity], PRICES.common || 14));
    return Math.max(1, Math.round(base * (0.8 + Math.max(1, level) * LEVEL_BONUS)));
  };
  const sellPriceFor = (rarity, level) => Math.max(1, Math.round(priceFor(rarity, level) * SELL_MULTIPLIER));

  function createTradeModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.trade;   // never cache: load() replaces state
    const main = () => engine.modules.get("mainCharacter");
    const itemsModule = () => engine.modules.get("items");
    const catalogue = () => global.EquipmentData && Array.isArray(global.EquipmentData.items) ? global.EquipmentData.items : [];
  const itemCatalogue = () => global.ItemsData && Array.isArray(global.ItemsData.items) ? global.ItemsData.items : [];
    const rarities = () => global.EquipmentData && Array.isArray(global.EquipmentData.rarities)
      ? global.EquipmentData.rarities.map((entry) => entry.key)
      : Object.keys(PRICES);

    const siteKey = () => {
      const locState = engine.state.modules.locations || {};
      const map = engine.modules.get("map");
      const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(locState.currentId) : null;
      return site ? text(site.key) : "";
    };

    const siteMultiplier = () => {
      const table = D.siteSellMultipliers && typeof D.siteSellMultipliers === "object" ? D.siteSellMultipliers : {};
      const fallback = Number(SETTINGS.defaultSiteSellMultiplier);
      return Math.max(0.25, Math.min(2, Number(table[siteKey()]) || (Number.isFinite(fallback) ? fallback : 1)));
    };

    const itemDef = (key) => itemCatalogue().find((item) => item && item.key === key) || null;

    const materialPriceFor = (key, level = 1) => {
      const def = itemDef(text(key));
      if (!def) return 0;
      const base = Math.max(1, int(def.price, 1));
      return Math.max(1, Math.round(base * SELL_MULTIPLIER * (0.8 + Math.max(1, level) * LEVEL_BONUS) * siteMultiplier()));
    };

    const defaults = () => ({
      active: false,
      npc: null,
      offers: [],
      lastResult: null,
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("trade", defaults());
      s.active = s.active === true && !!s.npc;
      if (!s.active) s.npc = null;
      if (!Array.isArray(s.offers)) s.offers = [];
      if (!s.npc) s.offers = [];
      if (!s.lastResult || typeof s.lastResult !== "object") s.lastResult = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const cleanNpc = (raw) => {
      if (!raw || typeof raw !== "object" || !text(raw.id)) return null;
      return {
        id: text(raw.id),
        name: text(raw.name) || text(raw.id),
        title: text(raw.title) || text(raw.role),
        role: text(raw.role),
        level: Math.max(1, int(raw.level, 1)),
        voice: text(raw.voice)
      };
    };

    const maxRarityIndex = (level) => {
      const list = rarities();
      if (!list.length) return 0;
      return clamp(1 + Math.floor(Math.max(1, level) / 3), 0, list.length - 1);
    };

    const generateOffers = (npc) => {
      const list = rarities();
      const items = catalogue().filter((item) => item && (item.kind === "weapon" || item.kind === "armor"));
      const maxIndex = maxRarityIndex(npc.level);
      const allowed = new Set(list.slice(0, maxIndex + 1));
      const pool = items.filter((item) => !item.rarity || allowed.has(item.rarity));
      const count = MIN_OFFERS + Math.floor(engine.rng.next() * (MAX_OFFERS - MIN_OFFERS + 1));
      const chosen = [];
      const used = new Set();
      for (let attempt = 0; attempt < count * 6 && chosen.length < count && pool.length; attempt++) {
        const item = pool[Math.floor(engine.rng.next() * pool.length)];
        if (!item || used.has(item.key)) continue;
        used.add(item.key);
        const price = priceFor(item.rarity, npc.level);
        chosen.push({
          id: `offer_${chosen.length + 1}`,
          kind: "item",
          itemKind: item.kind,
          key: item.key,
          name: item.name,
          rarity: item.rarity || "common",
          weaponType: item.weaponType || "",
          armorType: item.armorType || "",
          damage: item.damage || 0,
          armor: item.armor || 0,
          armorPiercing: item.armorPiercing || 0,
          strength: item.strength || 0,
          price,
          description: item.description || ""
        });
      }
      if (SETTINGS.alwaysSupplies !== false) {
        for (const supply of SUPPLIES) {
          chosen.push({
            id: `supply_${supply.id}`,
            kind: "supply",
            supply: supply.id,
            name: supply.name,
            price: Math.max(1, int(supply.price, 5)),
            rations: Math.max(0, int(supply.rations, 0)),
            water: Math.max(0, int(supply.water, 0)),
            description: supply.description || ""
          });
        }
      }
      const consumables = itemCatalogue().filter((item) => item && item.price > 0 && (item.kind === "heal" || item.kind === "damage"));
      for (const item of consumables) {
        chosen.push({
          id: `consumable_${item.key}`,
          kind: "consumable",
          key: item.key,
          name: item.name,
          price: Math.max(1, int(item.price, 5)),
          heal: Math.max(0, int(item.heal, 0)),
          damage: Math.max(0, int(item.damage, 0)),
          description: item.description || ""
        });
      }
      const tameGoods = itemCatalogue().filter((item) => item && ["bait", "meat", "survival_knife"].includes(item.key));
      for (const item of tameGoods) {
        chosen.push({
          id: `consumable_${item.key}`,
          kind: "consumable",
          key: item.key,
          itemKind: item.kind,
          name: item.name,
          price: Math.max(1, int(item.price, 3)),
          heal: 0,
          damage: 0,
          description: item.description || ""
        });
      }
      return chosen;
    };

    const open = (rawNpc, depth = 0) => {
      const npc = cleanNpc(rawNpc);
      if (!npc) return null;
      const s = normalize();
      s.active = true;
      s.npc = npc;
      s.offers = generateOffers(npc);
      s.lastResult = null;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "trade:opened",
        text: `${npc.name} lays out ${s.offers.length} thing${s.offers.length === 1 ? "" : "s"} for trade.`,
        data: { npc: { ...npc }, offers: s.offers.map((offer) => ({ ...offer })) }
      }, depth);
      return { npc: { ...npc }, offers: s.offers.map((offer) => ({ ...offer })) };
    };

    const buy = (offerId, depth = 0) => {
      const s = normalize();
      if (!s.active || !s.npc) return { ok: false, reason: "closed" };
      const offer = s.offers.find((entry) => entry.id === text(offerId));
      if (!offer) return { ok: false, reason: "missing" };
      const character = main();
      if (!character || !character.spendGold(offer.price, `bought ${offer.name} from ${s.npc.name}`, depth)) {
        engine.fire({ type: "trade:failed", text: `You cannot afford the ${offer.name}.`, data: { offerId: offer.id, price: offer.price } }, depth);
        return { ok: false, reason: "gold", price: offer.price };
      }

      if (offer.kind === "supply") {
        engine.fire({
          type: "survival:supply",
          text: `You buy ${offer.name}.`,
          data: { rations: offer.rations, water: offer.water, source: `bought from ${s.npc.name}` }
        }, depth);
      } else if (offer.kind === "consumable") {
        engine.fire({
          type: "items:add",
          text: `You buy ${offer.name} from ${s.npc.name}.`,
          data: { key: offer.key, amount: 1, reason: "trade" }
        }, depth);
      } else {
        engine.fire({
          type: "equipment:add",
          text: `You buy ${offer.name} from ${s.npc.name}.`,
          data: { key: offer.key, source: "trade" }
        }, depth);
      }
      s.offers = s.offers.filter((entry) => entry.id !== offer.id);
      s.lastResult = { action: "buy", name: offer.name, price: offer.price, npcId: s.npc.id };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "trade:bought",
        text: `You buy ${offer.name} for ${offer.price} gold.`,
        data: { ...s.lastResult, gold: character.gold ? character.gold() : null }
      }, depth);
      return { ok: true, offer: { ...offer }, gold: character.gold ? character.gold() : null };
    };

    const sell = (rawItem, depth = 0) => {
      const s = normalize();
      if (!s.active || !s.npc) return { ok: false, reason: "closed" };
      const itemId = text(rawItem && rawItem.itemId);
      const name = text(rawItem && rawItem.name) || "item";
      if (!itemId) return { ok: false, reason: "missing" };
      const price = sellPriceFor(text(rawItem.rarity) || "common", s.npc.level);
      const character = main();
      engine.fire({ type: "equipment:remove", text: `You sell ${name}.`, data: { itemId } }, depth);
      if (character) character.addGold(price, `sold ${name} to ${s.npc.name}`, depth);
      s.lastResult = { action: "sell", name, price, npcId: s.npc.id };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "trade:sold",
        text: `${s.npc.name} buys ${name} for ${price} gold.`,
        data: { ...s.lastResult, gold: character && character.gold ? character.gold() : null }
      }, depth);
      return { ok: true, price };
    };

    const sellMaterial = (key, amount = 1, depth = 0) => {
      const s = normalize();
      if (!s.active || !s.npc) return { ok: false, reason: "closed" };
      const itemKey = text(key);
      const def = itemDef(itemKey);
      const bag = itemsModule();
      if (!def || !bag || typeof bag.count !== "function" || typeof bag.consume !== "function")
        return { ok: false, reason: "missing" };
      const have = bag.count(itemKey);
      const quantity = Math.min(Math.max(1, int(amount, 1)), have);
      if (quantity <= 0) return { ok: false, reason: "none", key: itemKey };
      const unit = materialPriceFor(itemKey, s.npc.level);
      const price = Math.max(1, unit * quantity);
      const character = main();
      bag.consume(itemKey, quantity, depth);
      if (character) character.addGold(price, `sold ${quantity} ${def.name} to ${s.npc.name}`, depth);
      s.lastResult = { action: "sell", name: `${quantity} ${def.name}`, price, npcId: s.npc.id, material: itemKey, quantity };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "trade:sold",
        text: `${s.npc.name} buys ${quantity} ${def.name} for ${price} gold.`,
        data: { ...s.lastResult, gold: character && character.gold ? character.gold() : null }
      }, depth);
      return { ok: true, price, quantity, key: itemKey };
    };

    const close = (depth = 0) => {
      const s = normalize();
      if (!s.active) return null;
      const npcId = s.npc ? s.npc.id : "";
      s.active = false;
      s.npc = null;
      s.offers = [];
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "trade:closed", text: "You step away from the goods.", data: { npcId } }, depth);
      return true;
    };

    const mod = {
      name: "trade", depends: ["mainCharacter"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:trade:open", (e) => mod.open(e.data && e.data.npc, e.depth + 1));
        engine.on("event:trade:buy", (e) => mod.buy(e.data && e.data.offerId, e.depth + 1));
        engine.on("event:trade:sell", (e) => mod.sell(e.data && e.data.item, e.depth + 1));
        engine.on("event:trade:close", (e) => mod.close(e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      open,
      buy,
      sell,
      sellMaterial,
      close,
      active: () => normalize().active === true,
      current: () => {
        const s = normalize();
        return s.active ? { npc: { ...s.npc }, offers: s.offers.map((offer) => ({ ...offer })), lastResult: s.lastResult } : null;
      },
      sellPriceFor: (rarity) => sellPriceFor(text(rarity) || "common", 1),
      materialPriceFor: (key) => materialPriceFor(text(key), 1),
      materialPriceForLevel: (key, level) => materialPriceFor(text(key), level),
      siteMultiplier,
      status() {
        const s = normalize();
        return {
          active: s.active,
          npc: s.npc ? { ...s.npc } : null,
          offers: s.offers.map((offer) => ({ ...offer })),
          lastResult: s.lastResult,
          updatedAtTick: s.updatedAtTick
        };
      }
    };

    return mod;
  }

  global.createTradeModule = createTradeModule;
})(typeof window !== "undefined" ? window : globalThis);
