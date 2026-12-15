/* Items module v1.0 — stackable consumables and materials.
   It owns the `items` slice. Healing uses mainCharacter.heal; battle items are resolved by
   the combat module from a snapshot and consumed here on `combat:itemUsed`. Content lives in
   items/data.js. */
(function (global) {
  "use strict";
  const D = global.ItemsData;

  if (!D || !Array.isArray(D.items))
    throw new Error("items/data.js must define ItemsData.items");

  const SETTINGS = D.settings || {};
  const MAX_STACK = Math.max(1, Math.round(Number(SETTINGS.maxStack) || 99));
  const ITEMS = D.items.filter((item) => item && typeof item.key === "string" && item.key.trim())
    .map((item) => ({
      key: item.key.trim(),
      name: typeof item.name === "string" ? item.name : item.key,
      kind: typeof item.kind === "string" ? item.kind : "material",
      category: typeof item.category === "string" ? item.category.trim() : "",
      heal: Math.max(0, Math.round(Number(item.heal) || 0)),
      partHeal: Math.max(0, Math.round(Number(item.partHeal) || 0)),
      parts: Array.isArray(item.parts) ? item.parts.filter((part) => typeof part === "string" && part.trim()).map((part) => part.trim()) : ["*"],
      stopsBleeding: item.stopsBleeding === true,
      blood: Math.max(0, Math.round(Number(item.blood) || 0)),
      restoreLost: item.restoreLost === true,
      damage: Math.max(0, Math.round(Number(item.damage) || 0)),
      price: Math.max(0, Math.round(Number(item.price) || 0)),
      battle: item.battle === true,
      description: typeof item.description === "string" ? item.description : ""
    }));
  for (const item of ITEMS) {
    if (!item.category) {
      item.category = item.kind === "tool" ? "tool"
        : ["heal", "damage", "food", "drink"].includes(item.kind) ? "consumable"
          : "material";
    }
  }
  const BY_KEY = new Map(ITEMS.map((item) => [item.key, item]));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  function createItemsModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.items;   // never cache: load() replaces state
    const main = () => engine.modules.get("mainCharacter");

    const defaults = () => {
      const counts = {};
      const starting = SETTINGS.starting && typeof SETTINGS.starting === "object" ? SETTINGS.starting : {};
      for (const item of ITEMS) {
        const value = Math.max(0, int(starting[item.key], 0));
        if (value) counts[item.key] = clamp(value, 0, MAX_STACK);
      }
      return { counts };
    };

    const normalize = () => {
      const s = engine.slice("items", defaults());
      if (!s.counts || typeof s.counts !== "object" || Array.isArray(s.counts)) s.counts = {};
      for (const key of Object.keys(s.counts)) {
        if (!BY_KEY.has(key)) { delete s.counts[key]; continue; }
        s.counts[key] = clamp(int(s.counts[key], 0), 0, MAX_STACK);
        if (!s.counts[key]) delete s.counts[key];
      }
      return s;
    };

    const count = (key) => normalize().counts[key] || 0;

    const add = (key, amount = 1, reason = "", depth = 0) => {
      const item = BY_KEY.get(String(key || ""));
      if (!item) return null;
      const s = normalize();
      const add = Math.max(0, int(amount, 1));
      if (!add) return count(item.key);
      s.counts[item.key] = clamp((s.counts[item.key] || 0) + add, 0, MAX_STACK);
      engine.fire({
        type: "items:changed",
        text: `You gain ${add} ${item.name}${add === 1 ? "" : "s"}${reason ? ` (${reason})` : ""}.`,
        data: { key: item.key, name: item.name, amount: add, count: s.counts[item.key] }
      }, depth);
      return s.counts[item.key];
    };

    const consume = (key, amount = 1, depth = 0) => {
      const item = BY_KEY.get(String(key || ""));
      if (!item) return false;
      const s = normalize();
      const cost = Math.max(0, int(amount, 1));
      if ((s.counts[item.key] || 0) < cost) return false;
      s.counts[item.key] -= cost;
      if (!s.counts[item.key]) delete s.counts[item.key];
      engine.fire({
        type: "items:changed",
        text: `You use ${item.name}.`,
        data: { key: item.key, name: item.name, amount: -cost, count: s.counts[item.key] || 0 }
      }, depth);
      return true;
    };

    const allowedParts = (item) => Array.isArray(item.parts) ? item.parts : ["*"];

    const currentCharacter = () => {
      const mod = main();
      const slice = mod && engine && engine.state ? engine.state.modules.mainCharacter : null;
      return (slice && slice.character) || (mod && mod.character) || null;
    };

    const partTargets = (item) => {
      const character = currentCharacter();
      const body = character && character.body;
      const raw = body && (Array.isArray(body.parts) ? body.parts : Object.values(body.parts || {}));
      const parts = Array.isArray(raw) ? raw : [];
      const allowed = allowedParts(item);
      const any = allowed.includes("*");
      return parts
        .filter((part) => part && (any || allowed.includes(part.key)))
        .map((part) => ({ key: part.key, label: part.label || part.key, hp: part.hp, hpMax: part.hpMax, lost: !!part.lost, status: part.status }));
    };

    const defaultPart = (item) => {
      const targets = partTargets(item).filter((part) => !part.lost);
      if (!targets.length) return null;
      return targets.slice().sort((a, b) => (a.hp / Math.max(1, a.hpMax)) - (b.hp / Math.max(1, b.hpMax)))[0];
    };

    const use = (key, options = {}, depth = 0) => {
      const item = BY_KEY.get(String(key || ""));
      if (!item || item.kind !== "heal") return false;
      if ((normalize().counts[item.key] || 0) <= 0) return false;
      const character = currentCharacter();
      if (!character) return false;
      if (character.state && !["alive", "injured"].includes(character.state)) return false;
      const allowed = partTargets(item);
      if (!allowed.length) return false;
      const requested = typeof options === "string" ? options : options && options.part;
      const target = (requested ? allowed.find((part) => part.key === requested) : null) || defaultPart(item);
      if (!target) return false;
      consume(item.key, 1, depth);
      const module = main();
      if (module && typeof module.healPart === "function" && Number(item.partHeal) > 0) {
        module.healPart(target.key, item.partHeal, {
          stopBleeding: item.stopsBleeding === true,
          blood: item.blood,
          restoreLost: item.restoreLost === true
        }, depth);
      }
      if (module && typeof module.heal === "function" && Number(item.heal) > 0) module.heal(item.heal, item.name, depth);
      return true;
    };

    const useTool = (key) => {
      const item = BY_KEY.get(String(key || ""));
      if (!item || item.category !== "tool") return { ok: false, reason: "not_tool" };
      if (count(item.key) <= 0) return { ok: false, reason: "missing", item };
      return { ok: true, item: { ...item }, count: count(item.key) };
    };

    const list = () => {
      const s = normalize();
      return ITEMS.map((item) => ({ ...item, count: s.counts[item.key] || 0 }));
    };

    const battleItems = () => list().filter((item) => item.battle && item.count > 0);

    const mod = {
      name: "items", depends: [],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:items:add", (e) => mod.add(e.data && e.data.key, e.data && e.data.amount, e.data && e.data.reason, e.depth + 1));
        engine.on("event:combat:itemUsed", (e) => mod.consume(e.data && e.data.key, 1, e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      add,
      consume,
      use,
      useTool,
      partTargets,
      defaultPart,
      count,
      list,
      battleItems,
      isTool: (key) => { const item = BY_KEY.get(String(key || "")); return !!item && item.category === "tool"; },
      isConsumable: (key) => { const item = BY_KEY.get(String(key || "")); return !!item && item.category === "consumable"; },
      category: (key) => { const item = BY_KEY.get(String(key || "")); return item ? item.category : ""; },
      items: () => list(),

      status() {
        return { counts: { ...normalize().counts } };
      }
    };

    return mod;
  }

  global.createItemsModule = createItemsModule;
})(typeof window !== "undefined" ? window : globalThis);
