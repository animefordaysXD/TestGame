/* Pet and summon foundation. Deliberately separate from characters, party and combat.
   Current gameplay never calls create(); the API exists so a future summoner/tamer class
   can add temporary combatants without turning summons into persistent NPCs. */
(function (global) {
  "use strict";
  const D = global.SummonsData || {};
  const SET = D.settings || {};
  const TEMPLATES = new Map((Array.isArray(D.templates) ? D.templates : []).filter((entry) => entry && entry.key).map((entry) => [entry.key, entry]));
  const MAX_PER_OWNER = Math.max(1, Math.round(Number(SET.maxActivePerOwner) || 3));
  const DEFAULT_DURATION = Math.max(0, Math.round(Number(SET.defaultDurationTicks) || 24));

  function createSummonsModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.summons;
    const defaults = () => ({ active: {}, nextId: 1, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("summons", defaults());
      if (!s.active || typeof s.active !== "object" || Array.isArray(s.active)) s.active = {};
      if (!Number.isFinite(Number(s.nextId)) || Number(s.nextId) < 1) s.nextId = 1;
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const template = (key) => TEMPLATES.get(String(key || "")) || null;

    const create = (ownerId, templateKey, options = {}, depth = 0) => {
      const def = template(templateKey);
      if (!def) return null;
      const s = normalize();
      const owner = String(ownerId || "main");
      const owned = Object.values(s.active).filter((entry) => entry.ownerId === owner);
      if (owned.length >= MAX_PER_OWNER) return null;
      const id = "summon_" + String(s.nextId++).padStart(3, "0");
      const rawDuration = options.durationTicks !== undefined ? options.durationTicks : def.durationTicks;
      const duration = Number.isFinite(Number(rawDuration)) ? Math.max(0, Math.round(Number(rawDuration))) : DEFAULT_DURATION;
      s.active[id] = {
        id, key: def.key, name: String(options.name || def.name), kind: def.kind,
        creatureType: def.creatureType, ownerId: owner, level: Math.max(1, Math.round(Number(options.level || def.level) || 1)),
        state: "active", combatEligible: def.combatEligible === true,
        durationTicks: duration, createdTick: engine.now.tick,
        expiresTick: duration > 0 ? engine.now.tick + duration : null,
        template: { ...def }
      };
      s.last = { id, key: def.key, ownerId: owner, atTick: engine.now.tick };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "summons:created",
        text: `${s.active[id].name} answers the call.`,
        data: { ...s.active[id] }
      }, depth);
      return { ...s.active[id] };
    };

    const dismiss = (id, depth = 0) => {
      const s = normalize();
      const key = String(id || "");
      if (!s.active[key]) return null;
      const entry = { ...s.active[key] };
      delete s.active[key];
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "summons:dismissed",
        text: `${entry.name} is dismissed.`,
        data: entry
      }, depth);
      return entry;
    };

    const list = () => normalize().active;
    const combatants = (ownerId = "main") => Object.values(normalize().active)
      .filter((entry) => entry.ownerId === ownerId && entry.combatEligible && entry.state === "active")
      .map((entry) => ({ ...entry }));

    const mod = {
      name: "summons", depends: [],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
      },
      onLoad(eng) { engine = eng; normalize(); },
      onTick() {
        const s = normalize();
        for (const [id, entry] of Object.entries(s.active)) {
          if (entry.expiresTick !== null && engine.now.tick >= Number(entry.expiresTick)) {
            delete s.active[id];
            engine.fire({ type: "summons:expired", text: `${entry.name} fades.`, data: { ...entry } }, 0);
          }
        }
      },
      create,
      dismiss,
      list,
      combatants,
      template: (key) => {
        const def = template(key);
        return def ? { ...def } : null;
      },
      templates: () => [...TEMPLATES.values()].map((entry) => ({ ...entry })),
      status() { return { active: Object.values(list()).map((entry) => ({ ...entry })), last: normalize().last ? { ...normalize().last } : null }; }
    };
    return mod;
  }
  global.createSummonsModule = createSummonsModule;
})(typeof window !== "undefined" ? window : globalThis);
