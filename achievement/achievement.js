/* Achievement module v0.1 — event-driven progress and unlocks.
   It owns one JSON-safe slice and listens to authoritative domain events. It never changes
   game state beyond its own slice. Definitions live in achievement/data.js. */
(function (global) {
  "use strict";
  const D = global.AchievementData || {};
  const DEFINITIONS = Array.isArray(D.achievements) ? D.achievements : [];
  const SET = D.settings || {};

  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function cleanDefinition(raw) {
    if (!raw || typeof raw !== "object") return null;
    const key = text(raw.key);
    const name = text(raw.name) || key;
    const event = text(raw.event);
    const metric = text(raw.metric);
    if (!key || (!event && !metric)) return null;
    const target = Math.max(1, int(raw.target, 1));
    return {
      key, name,
      description: text(raw.description),
      category: text(raw.category) || "General",
      event, metric,
      amountField: text(raw.amountField),
      target,
      match: raw.match && typeof raw.match === "object" && !Array.isArray(raw.match)
        ? { ...raw.match } : {}
    };
  }

  const DEFAULT_DEFS = DEFINITIONS.map(cleanDefinition).filter(Boolean);
  if (!DEFAULT_DEFS.length) throw new Error("achievement/data.js must define at least one achievement");

  function createAchievementModule() {
    let engine = null, bound = false;
    const defs = [];
    const subscribed = new Set();
    const S = () => engine.state.modules.achievement;

    const defaults = () => ({ progress: {}, unlocked: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("achievement", defaults());
      if (!s.progress || typeof s.progress !== "object" || Array.isArray(s.progress)) s.progress = {};
      if (!s.unlocked || typeof s.unlocked !== "object" || Array.isArray(s.unlocked)) s.unlocked = {};
      for (const def of defs) {
        s.progress[def.key] = clamp(int(s.progress[def.key], 0), 0, def.target);
        s.unlocked[def.key] = s.unlocked[def.key] === true;
        if (s.unlocked[def.key]) s.progress[def.key] = def.target;
      }
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(s.updatedAtTick)) s.updatedAtTick = null;
      return s;
    };

    const byMetric = (metric) => defs.filter((def) => def.metric === metric);
    const enrich = (eventName, raw) => {
      const data = raw && typeof raw === "object" ? { ...raw } : {};
      if (eventName === "combat:ended") {
        const chars = engine.state.modules.characters || { temp: {}, named: {} };
        const loser = (chars.temp || {})[data.loserId] || (chars.named || {})[data.loserId] || null;
        const relation = loser && loser.relation ? Number(loser.relation.value) : 0;
        data.duel = data.battle !== true;
        data.innocent = !!loser && text(loser.nature) !== "beast" && relation > -31;
      }
      if (eventName === "taming:tamed" && !text(data.method)) data.method = "combat";
      return data;
    };

    const matches = (def, data) => {
      for (const [key, expected] of Object.entries(def.match || {})) {
        if (data[key] !== expected) return false;
      }
      return true;
    };

    const process = (eventName, raw, depth = 0) => {
      const data = enrich(eventName, raw);
      const s = normalize();
      const name = text(data.metric);
      let changed = false;
      for (const def of defs) {
        const byEvent = def.event && def.event === eventName;
        const byReport = eventName === "achievement:event" && def.metric && def.metric === name;
        if (!byEvent && !byReport) continue;
        if (!matches(def, data)) continue;
        const amount = def.amountField
          ? Math.max(0, int(data[def.amountField], 0))
          : Math.max(0, int(data.amount, 1));
        if (!amount) continue;
        const before = s.progress[def.key] || 0;
        const after = clamp(before + amount, 0, def.target);
        if (after === before) continue;
        s.progress[def.key] = after;
        s.updatedAtTick = engine.now.tick;
        s.last = { key: def.key, name: def.name, value: after, target: def.target, atTick: engine.now.tick };
        engine.fire({
          type: "achievement:progress",
          text: `${def.name}: ${after}/${def.target}.`,
          data: { key: def.key, name: def.name, value: after, target: def.target, complete: after >= def.target }
        }, depth + 1);
        changed = true;
        if (after >= def.target && !s.unlocked[def.key]) {
          s.unlocked[def.key] = true;
          engine.fire({
            type: "achievement:unlocked",
            text: `Achievement unlocked: ${def.name}.`,
            data: { key: def.key, name: def.name, category: def.category, target: def.target }
          }, depth + 1);
        }
      }
      return changed;
    };

    const subscribe = (eventName) => {
      const name = text(eventName);
      if (!name || subscribed.has(name)) return;
      subscribed.add(name);
      engine.on(`event:${name}`, (e) => process(name, e.data || {}, e.depth + 1));
    };

    const register = (raw) => {
      const def = cleanDefinition(raw);
      if (!def || defs.some((entry) => entry.key === def.key)) return null;
      defs.push(def);
      if (engine) {
        normalize();
        if (def.event) subscribe(def.event);
      }
      return { ...def };
    };

    const view = (def, s = normalize()) => ({
      key: def.key, name: def.name, description: def.description, category: def.category,
      value: s.progress[def.key] || 0, target: def.target,
      complete: !!s.unlocked[def.key]
    });

    const mod = {
      name: "achievement", depends: [],
      init(eng) {
        engine = eng;
        defs.length = 0;
        defs.push(...DEFAULT_DEFS.map((def) => ({ ...def, match: { ...def.match } })));
        normalize();
        if (bound) return;
        bound = true;
        for (const def of defs) if (def.event) subscribe(def.event);
        subscribe("achievement:event");
      },
      onLoad(eng) { engine = eng; normalize(); },

      register,
      list() {
        const s = normalize();
        return defs.map((def) => view(def, s));
      },
      progress(key) {
        const def = defs.find((entry) => entry.key === text(key));
        return def ? view(def) : null;
      },
      isUnlocked(key) {
        return !!normalize().unlocked[text(key)];
      },
      report(metric, amount = 1, data = {}, depth = 0) {
        if (!engine) return null;
        const name = text(metric);
        if (!name || !byMetric(name).length) return null;
        engine.fire({
          type: "achievement:event",
          text: "",
          data: { ...(data && typeof data === "object" ? data : {}), metric: name, amount: Math.max(0, int(amount, 0)) }
        }, depth);
        return true;
      },
      status() {
        const s = normalize();
        return {
          progress: { ...s.progress }, unlocked: { ...s.unlocked },
          last: s.last ? { ...s.last } : null, updatedAtTick: s.updatedAtTick
        };
      }
    };
    return mod;
  }

  global.createAchievementModule = createAchievementModule;
})(typeof window !== "undefined" ? window : globalThis);
