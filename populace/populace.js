/* Populace module v1.0 — procedural people at the three playable locations.
   On location:visited it clears the previous populace spawns, looks up the site table and
   asks the characters module for 1-3 NPCs with a role, archetype, level and starting
   relation. The characters slice remains the source of truth; this module only schedules
   the spawns. Content lives in populace/data.js. */
(function (global) {
  "use strict";
  const D = global.PopulaceData;

  if (!D || !D.sites || typeof D.sites !== "object")
    throw new Error("populace/data.js must define PopulaceData.sites");

  const SETTINGS = D.settings || {};
  const SOURCE = typeof SETTINGS.source === "string" && SETTINGS.source ? SETTINGS.source : "populace";
  const MAX_PEOPLE = Math.max(1, Math.round(Number(SETTINGS.maxPeople) || 3));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";

  function weightedPick(rng, list) {
    const total = list.reduce((sum, entry) => sum + Math.max(0, Number(entry.weight) || 1), 0);
    if (total <= 0) return list[0] || null;
    let roll = rng.next() * total;
    for (const entry of list) {
      roll -= Math.max(0, Number(entry.weight) || 1);
      if (roll < 0) return entry;
    }
    return list[list.length - 1];
  }

  function createPopulaceModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.populace;   // never cache: load() replaces state
    const mapModule = () => engine.modules.get("map");

    const defaults = () => ({ lastVisit: null });
    const normalize = () => {
      const s = engine.slice("populace", defaults());
      if (!s.lastVisit || typeof s.lastVisit !== "object") s.lastVisit = null;
      return s;
    };

    const siteKeyFor = (locationId) => {
      const map = mapModule();
      const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(locationId) : null;
      return site ? site.key : "";
    };

    const spawnAt = (data, depth = 0) => {
      const map = mapModule();
      const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(data.id) : null;
      const key = site ? site.key : "";
      const table = key ? D.sites[key] : null;
      const s = normalize();
      s.lastVisit = { locationId: data.id, site: key, spawned: 0, chancePercent: 0, roll: null };
      if (!table) return s.lastVisit;

      const chance = clamp(Number(table.chancePercent) || 0, 0, 100);
      const roll = engine.rng.next();
      s.lastVisit.chancePercent = chance;
      s.lastVisit.roll = Math.round(roll * 1000) / 1000;
      if (roll * 100 >= chance) return s.lastVisit;

      const minCount = Math.max(1, int(table.minCount, 1));
      const maxCount = Math.max(minCount, int(table.maxCount, minCount));
      const count = clamp(minCount + Math.floor(engine.rng.next() * (maxCount - minCount + 1)), 1, MAX_PEOPLE);
      const roles = Array.isArray(table.roles) ? table.roles.filter((role) => role && role.role) : [];
      if (!roles.length) return s.lastVisit;
      const levelRange = Array.isArray(table.levelRange) ? table.levelRange : [1, 1];
      const levelMin = Math.max(1, int(levelRange[0], 1));
      const levelMax = Math.max(levelMin, int(levelRange[1], levelMin));
      const siteLevel = Math.max(1, int(data.level, site && site.level ? site.level : 1));

      for (let i = 0; i < count; i++) {
        const role = weightedPick(engine.rng, roles);
        if (!role) continue;
        const relationRange = Array.isArray(role.relation) ? role.relation : [0, 0];
        const relMin = clamp(int(relationRange[0], 0), -100, 100);
        const relMax = clamp(int(relationRange[1], relMin), relMin, 100);
        const relation = relMin + Math.floor(engine.rng.next() * (relMax - relMin + 1));
        const level = clamp(siteLevel + (levelMin + Math.floor(engine.rng.next() * (levelMax - levelMin + 1))) - 1, 1, 100);
        engine.fire({
          type: "character:spawn",
          text: `${role.role} ${i === 0 ? "appears" : "appears too"}.`,
          data: {
            source: SOURCE,
            role: text(role.role),
            archetype: text(role.archetype) || "peasant",
            level,
            relation: { value: relation, type: text(role.relationType) || "neutral" },
            locationId: data.id,
            locationName: data.name
          }
        }, depth + 1);
        s.lastVisit.spawned += 1;
      }

      engine.fire({
        type: "populace:spawned",
        text: `${s.lastVisit.spawned} local${s.lastVisit.spawned === 1 ? "" : "s"} ${s.lastVisit.spawned === 1 ? "appears" : "appear"} at ${data.name}.`,
        data: { locationId: data.id, site: key, count: s.lastVisit.spawned }
      }, depth + 1);
      return s.lastVisit;
    };

    const mod = {
      name: "populace", depends: ["map"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          if (!data.id) return;
          engine.fire({ type: "character:clearTemp", data: { source: SOURCE } }, e.depth + 1);
          spawnAt(data, e.depth + 1);
        });
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      source: SOURCE,
      lastVisit: () => normalize().lastVisit,
      status() {
        const s = normalize();
        return { lastVisit: s.lastVisit ? { ...s.lastVisit } : null };
      }
    };

    return mod;
  }

  global.createPopulaceModule = createPopulaceModule;
})(typeof window !== "undefined" ? window : globalThis);
