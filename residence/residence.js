/* Saved-NPC residence module v0.1.
   Houses are a view over the existing character cards and named characters; this module
   never creates a second NPC database. It owns only the house assignment map. */
(function (global) {
  "use strict";
  const D = global.ResidenceData || {};
  const SET = D.settings || {};
  const CAPACITY = Math.max(1, Math.round(Number(SET.capacity) || 20));
  const HOUSE_DEFS = Array.isArray(D.houses) ? D.houses.slice() : [];
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  function createResidenceModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.residence;
    const npcSlice = () => engine.state.modules.npc || { cards: {}, memories: {} };
    const chars = () => engine.state.modules.characters || { named: {}, temp: {} };

    const houseName = (index) => `House ${String(index).padStart(2, "0")}`;
    const defaults = () => ({ houses: {}, assignments: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("residence", defaults());
      if (!s.houses || typeof s.houses !== "object" || Array.isArray(s.houses)) s.houses = {};
      if (!s.assignments || typeof s.assignments !== "object" || Array.isArray(s.assignments)) s.assignments = {};
      for (let index = 1; index <= CAPACITY; index += 1) {
        const entry = s.houses[index];
        if (!entry || typeof entry !== "object") s.houses[index] = { index, npcId: "", assignedAtTick: null };
        else {
          entry.index = index;
          entry.npcId = text(entry.npcId);
          if (!Number.isFinite(entry.assignedAtTick)) entry.assignedAtTick = null;
        }
      }
      for (const key of Object.keys(s.houses)) {
        if (Number(key) > CAPACITY) delete s.houses[key];
      }
      const cards = npcSlice().cards || {};
      const seen = new Set();
      for (let index = 1; index <= CAPACITY; index += 1) {
        const entry = s.houses[index];
        if (entry.npcId && !cards[entry.npcId]) {
          entry.npcId = "";
          entry.assignedAtTick = null;
        }
        if (entry.npcId && seen.has(entry.npcId)) {
          entry.npcId = "";
          entry.assignedAtTick = null;
        }
        if (entry.npcId) seen.add(entry.npcId);
      }
      for (const id of Object.keys(cards)) {
        if (seen.has(id)) continue;
        const free = Array.from({ length: CAPACITY }, (_, i) => i + 1)
          .find((index) => !s.houses[index].npcId);
        if (!free) break;
        s.houses[free].npcId = id;
        s.houses[free].assignedAtTick = s.houses[free].assignedAtTick || engine.now.tick;
        seen.add(id);
      }
      s.assignments = {};
      for (let index = 1; index <= CAPACITY; index += 1) {
        const id = s.houses[index].npcId;
        if (id) s.assignments[id] = index;
      }
      if (!Number.isFinite(s.updatedAtTick)) s.updatedAtTick = null;
      return s;
    };

    const freeHouse = () => {
      const s = normalize();
      for (let index = 1; index <= CAPACITY; index += 1) {
        if (!s.houses[index].npcId) return index;
      }
      return 0;
    };

    const assign = (npcId, depth = 0) => {
      const id = text(npcId);
      if (!id) return { ok: false, reason: "missing" };
      const s = normalize();
      if (s.assignments[id]) return { ok: true, already: true, house: s.assignments[id] };
      const index = freeHouse();
      if (!index) return { ok: false, reason: "full" };
      s.houses[index].npcId = id;
      s.houses[index].assignedAtTick = engine.now.tick;
      s.assignments[id] = index;
      s.updatedAtTick = engine.now.tick;
      s.last = { house: index, npcId: id, action: "assigned", atTick: engine.now.tick };
      engine.fire({
        type: "residence:assigned",
        text: `${houseName(index)} is now home to ${(npcSlice().cards || {})[id]?.name || id}.`,
        data: { house: index, npcId: id }
      }, depth + 1);
      return { ok: true, house: index };
    };

    const release = (npcId, depth = 0) => {
      const id = text(npcId);
      const s = normalize();
      const index = s.assignments[id];
      if (!index) return { ok: false, reason: "missing" };
      s.houses[index].npcId = "";
      s.houses[index].assignedAtTick = null;
      delete s.assignments[id];
      s.updatedAtTick = engine.now.tick;
      s.last = { house: index, npcId: id, action: "released", atTick: engine.now.tick };
      engine.fire({
        type: "residence:released",
        text: `${houseName(index)} is available again.`,
        data: { house: index, npcId: id }
      }, depth + 1);
      return { ok: true, house: index };
    };

    const houseFor = (npcId) => {
      const s = normalize();
      const index = s.assignments[text(npcId)];
      return index ? { ...s.houses[index] } : null;
    };

    const npcFor = (index) => {
      const s = normalize();
      const entry = s.houses[int(index, 0)];
      if (!entry || !entry.npcId) return null;
      const card = (npcSlice().cards || {})[entry.npcId] || null;
      if (!card) return null;
      return { ...entry, card, character: (chars().named || {})[entry.npcId] || (chars().temp || {})[entry.npcId] || null };
    };

    const enter = (index, depth = 0) => {
      const entry = npcFor(index);
      if (!entry) return { ok: false, reason: "empty" };
      engine.fire({
        type: "residence:entered",
        text: `You enter ${houseName(entry.index)}.`,
        data: { house: entry.index, npcId: entry.npcId, name: entry.card.name }
      }, depth + 1);
      return { ok: true, npcId: entry.npcId, name: entry.card.name, card: entry.card, character: entry.character };
    };

    const mod = {
      name: "residence", depends: ["npc"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:npc:cardSaved", (e) => {
          const data = e.data || {};
          if (data.created === true) assign(data.id, e.depth + 1);
        });
        engine.on("event:npc:cardRemoved", (e) => release(e.data && e.data.id, e.depth + 1));
      },
      onLoad(eng) { engine = eng; normalize(); },

      assign,
      release,
      houseFor,
      npcFor,
      enter,
      capacity: CAPACITY,
      count() {
        const s = normalize();
        return Object.keys(s.assignments).length;
      },
      free() {
        const s = normalize();
        return Math.max(0, CAPACITY - Object.keys(s.assignments).length);
      },
      list() {
        normalize();
        const out = [];
        for (let index = 1; index <= CAPACITY; index += 1) {
          const entry = npcFor(index);
          out.push({
            index,
            name: houseName(index),
            npcId: entry ? entry.npcId : "",
            npcName: entry ? entry.card.name : "",
            occupied: !!entry,
            character: entry ? entry.character : null
          });
        }
        return out;
      },
      status() {
        const s = normalize();
        return { houses: JSON.parse(JSON.stringify(s.houses)), assignments: { ...s.assignments }, last: s.last ? { ...s.last } : null, updatedAtTick: s.updatedAtTick };
      }
    };
    return mod;
  }

  global.createResidenceModule = createResidenceModule;
})(typeof window !== "undefined" ? window : globalThis);
