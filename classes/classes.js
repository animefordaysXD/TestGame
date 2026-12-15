/* Class module v0.1 — unlocked player classes and the selected class.
   The achievement module records accomplishments; this module records what those
   accomplishments unlocked. It owns one JSON-safe slice and never edits achievements. */
(function (global) {
  "use strict";
  const D = global.ClassData || {};
  const DEFS = Array.isArray(D.classes) ? D.classes : [];
  const SET = D.settings || {};
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  function cleanDefinition(raw) {
    if (!raw || typeof raw !== "object") return null;
    const key = text(raw.key);
    if (!key) return null;
    return {
      key,
      name: text(raw.name) || key,
      achievement: text(raw.achievement),
      description: text(raw.description),
      abilities: Array.isArray(raw.abilities) ? raw.abilities.map(String) : [],
      passives: Array.isArray(raw.passives) ? raw.passives.map(String) : [],
      branches: Array.isArray(raw.branches) ? raw.branches.map(String) : []
    };
  }

  const DEFINITIONS = DEFS.map(cleanDefinition).filter(Boolean);
  if (!DEFINITIONS.length) throw new Error("classes/data.js must define at least one class");

  function createClassesModule() {
    let engine = null, bound = false;
    const defs = [];
    const S = () => engine.state.modules.classes;

    const defaults = () => ({
      unlocked: {}, selected: "", levels: {}, xp: {}, points: {}, updatedAtTick: null
    });
    const normalize = () => {
      const s = engine.slice("classes", defaults());
      if (!s.unlocked || typeof s.unlocked !== "object" || Array.isArray(s.unlocked)) s.unlocked = {};
      if (!s.levels || typeof s.levels !== "object" || Array.isArray(s.levels)) s.levels = {};
      if (!s.xp || typeof s.xp !== "object" || Array.isArray(s.xp)) s.xp = {};
      if (!s.points || typeof s.points !== "object" || Array.isArray(s.points)) s.points = {};
      for (const def of defs) {
        s.unlocked[def.key] = s.unlocked[def.key] === true;
        s.levels[def.key] = Math.max(1, int(s.levels[def.key], 1));
        s.xp[def.key] = Math.max(0, int(s.xp[def.key], 0));
        s.points[def.key] = Math.max(0, int(s.points[def.key], 0));
      }
      if (text(s.selected) && !s.unlocked[text(s.selected)]) s.selected = "";
      if (!text(s.selected) && SET.autoSelectFirst === true) {
        const first = defs.find((def) => s.unlocked[def.key]);
        if (first) s.selected = first.key;
      }
      if (!Number.isFinite(s.updatedAtTick)) s.updatedAtTick = null;
      return s;
    };

    const definition = (key) => defs.find((def) => def.key === text(key)) || null;
    const unlock = (key, reason = "", depth = 0) => {
      const def = definition(key);
      if (!def) return { ok: false, reason: "missing" };
      const s = normalize();
      if (s.unlocked[def.key]) return { ok: true, already: true, class: { ...def } };
      s.unlocked[def.key] = true;
      s.updatedAtTick = engine.now.tick;
      if (!s.selected) s.selected = def.key;
      engine.fire({
        type: "class:unlocked",
        text: `Class unlocked: ${def.name}.`,
        data: { key: def.key, name: def.name, selected: s.selected, reason }
      }, depth + 1);
      return { ok: true, class: { ...def }, selected: s.selected };
    };

    const select = (key, depth = 0) => {
      const def = definition(key);
      if (!def) return { ok: false, reason: "missing" };
      const s = normalize();
      if (!s.unlocked[def.key]) return { ok: false, reason: "locked" };
      if (s.selected === def.key) return { ok: true, selected: def.key, class: { ...def } };
      s.selected = def.key;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "class:selected",
        text: `Class selected: ${def.name}.`,
        data: { key: def.key, name: def.name }
      }, depth + 1);
      return { ok: true, selected: def.key, class: { ...def } };
    };

    const view = (def, s = normalize()) => ({
      key: def.key, name: def.name, description: def.description,
      achievement: def.achievement, unlocked: !!s.unlocked[def.key],
      selected: s.selected === def.key, level: s.levels[def.key] || 1,
      xp: s.xp[def.key] || 0, points: s.points[def.key] || 0,
      abilities: def.abilities.slice(), passives: def.passives.slice(), branches: def.branches.slice()
    });

    const mod = {
      name: "classes", depends: [],
      init(eng) {
        engine = eng;
        defs.length = 0;
        defs.push(...DEFINITIONS.map((def) => ({
          ...def, abilities: def.abilities.slice(), passives: def.passives.slice(), branches: def.branches.slice()
        })));
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:achievement:unlocked", (e) => {
          const achievementKey = text(e.data && e.data.key);
          const matching = defs.filter((def) => def.achievement && def.achievement === achievementKey);
          for (const def of matching) unlock(def.key, `achievement:${achievementKey}`, e.depth + 1);
        });
      },
      onLoad(eng) { engine = eng; normalize(); },

      unlock,
      select,
      isUnlocked: (key) => !!normalize().unlocked[text(key)],
      isActive: (key) => normalize().selected === text(key),
      selected() {
        const s = normalize();
        const def = definition(s.selected);
        return def ? { ...def, ...view(def, s) } : null;
      },
      has(key) { return mod.isActive(key); },
      definition,
      list() {
        const s = normalize();
        return defs.map((def) => view(def, s));
      },
      status() {
        const s = normalize();
        return {
          unlocked: { ...s.unlocked }, selected: s.selected,
          levels: { ...s.levels }, xp: { ...s.xp }, points: { ...s.points },
          updatedAtTick: s.updatedAtTick
        };
      }
    };
    return mod;
  }

  global.createClassesModule = createClassesModule;
})(typeof window !== "undefined" ? window : globalThis);
