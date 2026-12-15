/* Bestiary module v1.1 — wolves, goblins and other wild mobs.
   On location:visited it clears previous `source: "mob"` spawns, rolls the site table and
   fires character:spawn with a race/name/archetype. On a player win it awards gold and a
   material or equipment drop. XP is handled by the progression module from the race baseXp. */
(function (global) {
  "use strict";
  const D = global.BestiaryData;

  if (!D || !Array.isArray(D.sites) || !Array.isArray(D.mobs))
    throw new Error("bestiary/data.js must define BestiaryData.sites and .mobs arrays");

  const MOBS = new Map((D.mobs || []).map((mob) => [mob.key, mob]));
  const SITES = new Map((D.sites || []).map((site) => [site.key, site]));

  const SOURCE = text((D.settings && D.settings.source) || "mob");
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  function text(value) { return typeof value === "string" ? value.trim() : ""; }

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

  function createBestiaryModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.bestiary;
    const mapModule = () => engine.modules.get("map");
    const main = () => engine.modules.get("mainCharacter");

    const defaults = () => ({ lastVisit: null, mobs: {} });
    const normalize = () => {
      const s = engine.slice("bestiary", defaults());
      if (!s.mobs || typeof s.mobs !== "object" || Array.isArray(s.mobs)) s.mobs = {};
      if (!s.lastVisit || typeof s.lastVisit !== "object") s.lastVisit = null;
      return s;
    };

    const spawnAt = (data, depth = 0) => {
      const map = mapModule();
      const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(data.id) : null;
      const key = site ? site.key : "";
      const table = key ? SITES.get(key) || null : null;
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
      const count = minCount + Math.floor(engine.rng.next() * (maxCount - minCount + 1));
      const entries = Array.isArray(table.mobs) ? table.mobs.filter((entry) => MOBS.has(entry.key)) : [];
      const siteLevel = Math.max(1, int(data.level, 1));
      for (let i = 0; i < count && entries.length; i++) {
        const entry = weightedPick(engine.rng, entries);
        const def = MOBS.get(entry.key);
        const range = Array.isArray(def.levelRange) ? def.levelRange : [1, 1];
        const lo = Math.max(1, int(range[0], 1));
        const hi = Math.max(lo, int(range[1], lo));
        const level = clamp(siteLevel + lo + Math.floor(engine.rng.next() * (hi - lo + 1)) - 1, 1, 100);
        const rel = Array.isArray(def.relation) ? def.relation : [-50, -30];
        const relMin = clamp(int(rel[0], -50), -100, 100);
        const relMax = clamp(int(rel[1], relMin), relMin, 100);
        const relation = relMin + Math.floor(engine.rng.next() * (relMax - relMin + 1));
        engine.fire({
          type: "character:spawn",
          text: `${def.name} appears.`,
          data: {
            source: SOURCE,
            name: def.name,
            role: def.name,
            race: def.race,
            species: text(def.race),
            nature: text(def.nature) || "beast",
            tameable: def.tameable === true,
            tameDifficulty: Math.max(0, int(def.tameDifficulty, 0)),
            ageRange: Array.isArray(def.ageRange) ? def.ageRange.slice() : null,
            bounty: Number(def.bounty) > 0 ? { amount: Math.max(0, int(def.bounty, 0)), source: "bestiary" } : null,
            archetype: def.archetype,
            level,
            relation: { value: relation, type: text(def.relationType) || "beast" },
            locationId: data.id,
            locationName: data.name,
            mobKey: entry.key
          }
        }, depth + 1);
        s.lastVisit.spawned += 1;
      }
      engine.fire({
        type: "bestiary:spawned",
        text: `${s.lastVisit.spawned} wild creature${s.lastVisit.spawned === 1 ? "" : "s"} stir in ${data.name}.`,
        data: { locationId: data.id, site: key, count: s.lastVisit.spawned }
      }, depth + 1);
      return s.lastVisit;
    };

    const remember = (data) => {
      const id = text(data && data.id);
      if (!id) return;
      const def = MOBS.get(text(data && data.mobKey));
      const s = normalize();
      s.mobs[id] = {
        id, name: text(data.name), mobKey: text(data.mobKey),
        nature: text(data.nature) || text(def && def.nature) || "beast",
        species: text(data.species) || text(data.race) || text(def && def.race),
        tameable: data.tameable === true || (!!def && def.tameable === true),
        level: Math.max(1, int(data.level, 1)),
        locationId: text(data.locationId)
      };
    };

    const loot = (mob, depth, outcome = "kill") => {
      if (!mob) return null;
      const def = MOBS.get(mob.mobKey);
      if (!def) return null;
      const character = main();
      const kill = outcome === "kill" || !outcome;
      const gold = Array.isArray(def.gold)
        ? int(def.gold[0], 0) + Math.floor(engine.rng.next() * (int(def.gold[1], 0) - int(def.gold[0], 0) + 1))
        : 0;
      if (kill && gold > 0) {
        if (character && typeof character.addGold === "function") character.addGold(gold, `loot from ${mob.name}`, depth);
        else engine.fire({ type: "mainCharacter:addGold", data: { amount: gold, reason: `loot from ${mob.name}` } }, depth);
      }
      const loot = { gold: kill ? 0 : gold, items: [], equipment: [] };
      const table = Array.isArray(def.loot) ? def.loot : [];
      for (const entry of table) {
        const key = text(entry.key);
        if (!key) continue;
        const chance = clamp(Number(entry.chance) || 0, 0, 100);
        if (engine.rng.next() * 100 >= chance) continue;
        const min = Math.max(1, int(entry.min, 1));
        const max = Math.max(min, int(entry.max, min));
        const amount = min + Math.floor(engine.rng.next() * (max - min + 1));
        loot.items.push({ key, amount });
      }
      if (!table.length && def.material && engine.rng.next() * 100 < (Number(def.materialChancePercent) || 0)) {
        loot.items.push({ key: def.material, amount: 1 });
      }
      if (engine.rng.next() * 100 < (Number(def.gearChancePercent) || 0)) {
        loot.equipment.push({ kind: engine.rng.next() < 0.5 ? "weapon" : "armor", rarity: mob.level >= 3 ? "uncommon" : "common" });
      }
      const chars = engine.modules.get("characters");
      if (chars && typeof chars.attachRemains === "function") {
        chars.attachRemains(mob.id, { loot, harvest: def.harvest || null, looted: false, harvested: false });
      }
      engine.fire({
        type: "bestiary:kill",
        text: `${mob.name} falls.`,
        data: { id: mob.id, name: mob.name, mobKey: mob.mobKey, level: mob.level, gold, outcome, loot }
      }, depth + 1);
      return loot;
    };

    const mod = {
      name: "bestiary", depends: ["map"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          if (!data.id) return;
          engine.fire({ type: "character:clearTemp", data: { source: SOURCE } }, e.depth + 1);
          spawnAt(data, e.depth + 1);
        });
        engine.on("event:character:spawned", (e) => {
          const data = e.data || {};
          if (["mob", "attraction", "corpse_event"].includes(data.source) && data.mobKey) remember(data);
        });
        engine.on("event:character:tempCleared", (e) => {
          const ids = Array.isArray(e.data && e.data.ids) ? e.data.ids : [];
          const s = normalize();
          for (const id of ids) delete s.mobs[id];
        });
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.subdued) return;
          const outcome = data.outcome || "kill";
          if (!["kill", "knockout", "incapacitated", "capture"].includes(outcome)) return;
          const s = normalize();
          const mob = s.mobs[data.loserId];
          if (!mob) return;
          loot(mob, e.depth + 1, outcome);
          delete s.mobs[data.loserId];
        });
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      lastVisit: () => normalize().lastVisit,
      source: SOURCE,
      mobs: () => (D.mobs || []).map((mob) => ({ ...mob })),
      mobFor: (key) => {
        const def = MOBS.get(text(key));
        return def ? { ...def } : null;
      },
      isBeast: (key) => {
        const def = MOBS.get(text(key));
        return !!def && text(def.nature) === "beast";
      },
      tameableMobs: () => (D.mobs || []).filter((mob) => text(mob.nature) === "beast" && mob.tameable !== false).map((mob) => ({ ...mob })),
      tamingAt: (locationId) => {
        const map = mapModule();
        const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(locationId) : null;
        const table = site ? SITES.get(site.key) : null;
        if (!table) return [];
        const seen = new Set();
        return (table.mobs || []).map((entry) => MOBS.get(entry.key)).filter((def) => {
          if (!def || seen.has(def.key)) return false;
          if (text(def.nature) !== "beast" || def.tameable === false) return false;
          seen.add(def.key);
          return true;
        }).map((def) => ({ ...def }));
      },
      status() {
        const s = normalize();
        return { lastVisit: s.lastVisit ? { ...s.lastVisit } : null, mobs: Object.keys(s.mobs).length };
      }
    };

    return mod;
  }

  global.createBestiaryModule = createBestiaryModule;
})(typeof window !== "undefined" ? window : globalThis);
