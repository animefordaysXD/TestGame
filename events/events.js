/* Events module v1.0 — choice events with conditions, requirements, checks and outcomes.
   It owns the `events` slice and rolls location events. The existing biome/travel event
   systems still work; this module adds decisions and persistent flags on top. */
(function (global) {
  "use strict";

  const D = global.EventData || {};
  const SET = D.settings || {};
  const EVENTS = Array.isArray(D.events) ? D.events : [];
  const EVENT_BY_ID = new Map(EVENTS.map((event) => [event.id, event]));

  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const int = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const num = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function createEventsModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.events;
    const main = () => engine.modules.get("mainCharacter");
    const items = () => engine.modules.get("items");
    const characters = () => engine.modules.get("characters");
    const survival = () => engine.modules.get("survival");
    const map = () => engine.modules.get("map");
    const locations = () => engine.modules.get("locations");
    const character = () => (engine.state.modules.mainCharacter || {}).character || null;

    const defaults = () => ({
      active: false,
      phase: "idle",
      eventId: "",
      title: "",
      text: "",
      source: "",
      context: {},
      choices: [],
      flags: {},
      cooldowns: {},
      history: [],
      lastResult: null
    });

    const normalise = () => {
      const s = engine.slice("events", defaults());
      s.active = s.active === true;
      if (!["idle", "choice", "result"].includes(s.phase)) s.phase = s.active ? "choice" : "idle";
      s.eventId = text(s.eventId);
      s.title = text(s.title);
      s.text = text(s.text);
      s.source = text(s.source);
      if (!s.context || typeof s.context !== "object" || Array.isArray(s.context)) s.context = {};
      if (!Array.isArray(s.choices)) s.choices = [];
      if (!s.flags || typeof s.flags !== "object" || Array.isArray(s.flags)) s.flags = {};
      if (!s.cooldowns || typeof s.cooldowns !== "object" || Array.isArray(s.cooldowns)) s.cooldowns = {};
      for (const key of Object.keys(s.cooldowns)) s.cooldowns[key] = Math.max(0, int(s.cooldowns[key], 0));
      if (!Array.isArray(s.history)) s.history = [];
      s.history = s.history.map(text).filter(Boolean);
      const maxHistory = Math.max(10, int(SET.maxHistory, 60));
      if (s.history.length > maxHistory) s.history = s.history.slice(-maxHistory);
      if (!s.lastResult || typeof s.lastResult !== "object") s.lastResult = null;
      return s;
    };

    const itemName = (key) => {
      const list = items() && typeof items().list === "function" ? items().list() : [];
      const item = list.find((entry) => entry.key === key);
      return item ? item.name : key;
    };

    const statLabel = (key) => {
      if (key === "hpCurrent") return "HP";
      return String(key || "").replace(/([A-Z])/g, " $1").replace(/^./, (ch) => ch.toUpperCase());
    };

    const formatEffects = (effects) => (Array.isArray(effects) ? effects : []).map((effect) => {
      const delta = int(effect.delta, 0);
      return `${statLabel(effect.stat)} ${delta > 0 ? "+" : ""}${delta}`;
    });

    const conditionOk = (event, context, s) => {
      const ctx = context || {};
      if (event.sources && Array.isArray(event.sources) && !event.sources.includes(s.source)) return false;
      if (event.source && event.source !== s.source) return false;
      if (event.once && (s.history.includes(event.id) || s.flags["event:" + event.id])) return false;
      if (event.cooldownTicks && (s.cooldowns[event.id] || 0) > engine.now.tick) return false;
      if (event.flags && event.flags.some((flag) => !s.flags[flag])) return false;
      if (event.notFlags && event.notFlags.some((flag) => s.flags[flag])) return false;
      if (event.biomes && !event.biomes.includes(ctx.biomeKey)) return false;
      if (event.sites && !event.sites.includes(ctx.siteKey)) return false;
      if (event.minHostility !== undefined && num(ctx.hostility, 0) < num(event.minHostility, 0)) return false;
      if (event.maxHostility !== undefined && num(ctx.hostility, 0) > num(event.maxHostility, 100)) return false;
      if (event.minLevel !== undefined) {
        const c = character();
        if (!c || c.level < num(event.minLevel, 1)) return false;
      }
      if (event.maxLevel !== undefined) {
        const c = character();
        if (!c || c.level > num(event.maxLevel, 100)) return false;
      }
      return true;
    };

    const eventWeight = (event, s) => {
      const base = Math.max(0, num(event.weight, 1));
      if (!base) return 0;
      const recent = new Set(s.history.slice(-10));
      if (recent.has(event.id)) return base * 0.25;
      if (s.history.includes(event.id)) return base * 0.6;
      return base;
    };

    const locationContext = () => {
      const state = engine.state.modules.locations || {};
      const loc = state.currentId && state.locations ? state.locations[state.currentId] : null;
      if (!loc) return {};
      const site = map() && typeof map().siteForLocation === "function" ? map().siteForLocation(loc.id) : null;
      return {
        locationId: loc.id, locationName: loc.name, biomeKey: loc.biomeKey,
        biome: loc.biome, weather: loc.weather, hostility: loc.hostility,
        level: loc.level, siteKey: site ? site.key : ""
      };
    };

    const requirement = (req) => {
      if (!req || typeof req !== "object") return { met: false, label: "Unknown requirement", reason: "Unknown requirement" };
      if (req.item !== undefined) {
        const count = Math.max(0, int(req.count, 1));
        const have = items() && typeof items().count === "function" ? items().count(req.item) : 0;
        return {
          met: have >= count,
          label: `${itemName(req.item)} ×${count}`,
          reason: have >= count ? "" : `Need ${itemName(req.item)} ×${count} (have ${have})`
        };
      }
      if (req.gold !== undefined) {
        const amount = Math.max(0, int(req.gold, 0));
        const have = main() && typeof main().gold === "function" ? main().gold() : 0;
        return {
          met: have >= amount,
          label: `${amount} gold`,
          reason: have >= amount ? "" : `Need ${amount} gold (have ${have})`
        };
      }
      if (req.flag !== undefined) {
        return {
          met: !!normalise().flags[req.flag],
          label: `Flag: ${req.flag}`,
          reason: normalise().flags[req.flag] ? "" : `Needs flag ${req.flag}`
        };
      }
      if (req.skill !== undefined) {
        const def = req.skill && typeof req.skill === "object" ? req.skill : { key: req.skill, min: req.min || 1 };
        const c = character();
        const value = c && c.skills ? int(c.skills[def.key], 0) : 0;
        return {
          met: value >= num(def.min, 1),
          label: `${statLabel(def.key)} ${def.min}+`,
          reason: value >= num(def.min, 1) ? "" : `Needs ${statLabel(def.key)} ${def.min} (have ${value})`
        };
      }
      if (req.stat !== undefined) {
        const def = req.stat && typeof req.stat === "object" ? req.stat : { key: req.stat, min: req.min || 1 };
        const c = character();
        const value = c && c.stats ? int(c.stats[def.key], 0) : 0;
        return {
          met: value >= num(def.min, 1),
          label: `${statLabel(def.key)} ${def.min}+`,
          reason: value >= num(def.min, 1) ? "" : `Needs ${statLabel(def.key)} ${def.min} (have ${value})`
        };
      }
      return { met: false, label: "Unknown requirement", reason: "Unknown requirement" };
    };

    const choiceView = (choice) => {
      const requirements = (choice.requires || []).map(requirement);
      const checkLabel = choice.check
        ? `${statLabel(choice.check.stat || choice.check.skill)} check (DC ${int(choice.check.dc, 10)})`
        : "";
      return {
        id: choice.id, label: choice.label,
        available: requirements.every((req) => req.met),
        requirements, check: checkLabel || null,
        risk: choice.check ? "Check" : ""
      };
    };

    const open = (event, context) => {
      const s = normalise();
      if (s.active) return false;
      s.active = true;
      s.phase = "choice";
      s.eventId = event.id;
      s.title = text(event.title) || event.id;
      s.text = text(event.text);
      s.source = text(s.source) || "location";
      s.context = clone(context || {});
      s.choices = (event.choices || []).map(choiceView);
      s.lastResult = null;
      engine.fire({
        type: "event:started",
        text: s.title,
        data: {
          eventId: s.eventId, title: s.title, text: s.text, source: s.source,
          choices: s.choices, context: clone(s.context)
        }
      }, 0);
      return true;
    };

    const trigger = (options = {}) => {
      const s = normalise();
      if (s.active) return false;
      const combatState = engine.state.modules.combat;
      if (combatState && combatState.active === true) return false;
      s.source = text(options.source) || "location";
      const context = options.context && typeof options.context === "object" ? options.context : {};
      let candidates;
      if (options.eventId) {
        const event = EVENT_BY_ID.get(text(options.eventId));
        if (!event) return false;
        if (!options.force && !conditionOk(event, context, s)) return false;
        candidates = [event];
      } else {
        candidates = EVENTS.filter((event) => conditionOk(event, context, s));
      }
      if (!candidates.length) return false;
      // Recent repeats are possible but much less likely, so common events do not crowd out
      // the rest of the pool. `history` is newest-last.
      const total = candidates.reduce((sum, event) => sum + eventWeight(event, s), 0);
      let roll = engine.rng.next() * total;
      let picked = candidates[candidates.length - 1];
      for (const event of candidates) {
        roll -= eventWeight(event, s);
        if (roll < 0) { picked = event; break; }
      }
      return open(picked, context);
    };

    const applyOutcome = (outcome, depth) => {
      const applied = { effects: [], items: [], gold: 0, reputation: 0, flags: [], xp: 0 };
      if (!outcome || typeof outcome !== "object") return applied;
      if (Array.isArray(outcome.effects) && outcome.effects.length) {
        const characterEffects = [];
        for (const effect of outcome.effects) {
          if (effect && effect.stat === "fatigue" && survival() && typeof survival().adjustFatigue === "function") {
            survival().adjustFatigue(effect.delta, "event", depth);
          } else {
            characterEffects.push(effect);
          }
        }
        const characterModule = main();
        if (characterEffects.length && characterModule && typeof characterModule.applyEffects === "function")
          characterModule.applyEffects(depth, characterEffects, normalise().eventId);
        applied.effects = formatEffects(outcome.effects);
      }
      if (Array.isArray(outcome.items)) {
        for (const entry of outcome.items) {
          const key = text(entry.key);
          const amount = int(entry.amount, 1);
          if (!key || !amount) continue;
          const itemsModule = items();
          if (amount > 0 && itemsModule && typeof itemsModule.add === "function") itemsModule.add(key, amount, "event", depth);
          if (amount < 0 && itemsModule && typeof itemsModule.consume === "function") itemsModule.consume(key, -amount, depth);
          applied.items.push(`${itemName(key)} ${amount > 0 ? "+" : ""}${amount}`);
        }
      }
      if (outcome.gold) {
        const characterModule = main();
        const amount = int(outcome.gold, 0);
        const before = characterModule && typeof characterModule.gold === "function" ? characterModule.gold() : 0;
        if (amount && characterModule && typeof characterModule.addGold === "function")
          characterModule.addGold(amount, "event", depth);
        const after = characterModule && typeof characterModule.gold === "function" ? characterModule.gold() : before;
        applied.gold = after - before;
      }
      if (outcome.reputation) {
        const characterModule = main();
        if (characterModule && typeof characterModule.adjustReputation === "function")
          characterModule.adjustReputation(outcome.reputation, "event", depth);
        applied.reputation = int(outcome.reputation, 0);
      }
      if (outcome.xp) {
        const characterModule = main();
        if (characterModule && typeof characterModule.addXp === "function")
          characterModule.addXp(outcome.xp, "event", depth);
        applied.xp = int(outcome.xp, 0);
      }
      if (Array.isArray(outcome.flags)) {
        for (const flag of outcome.flags) {
          if (!text(flag)) continue;
          normalise().flags[flag] = true;
          applied.flags.push(flag);
        }
      }
      return applied;
    };

    const choose = (choiceId) => {
      const s = normalise();
      if (!s.active || s.phase !== "choice") return false;
      const event = EVENT_BY_ID.get(s.eventId);
      const choice = event && (event.choices || []).find((entry) => entry.id === choiceId);
      if (!choice) return false;
      const view = choiceView(choice);
      if (!view.available) {
        engine.fire({
          type: "event:blocked",
          text: view.requirements.find((req) => !req.met)?.reason || "You cannot do that.",
          data: { eventId: s.eventId, choiceId, requirements: view.requirements }
        }, 0);
        return false;
      }

      let outcome = choice.outcome;
      let check = null;
      if (choice.check) {
        const c = character();
        const key = choice.check.stat || choice.check.skill;
        const value = choice.check.skill
          ? int(c && c.skills ? c.skills[key] : 0, 0)
          : int(c && c.stats ? c.stats[key] : 0, 0);
        const roll = 1 + Math.floor(engine.rng.next() * 20);
        const total = value + roll;
        const success = total >= int(choice.check.dc, 10);
        outcome = success ? choice.success : choice.failure;
        check = { value, roll, total, dc: int(choice.check.dc, 10), success, key };
      }
      outcome = outcome || { text: "Nothing happens.", effects: [] };
      const applied = applyOutcome(outcome, 0);

      s.active = true;
      s.phase = "result";
      s.choices = [];
      s.lastResult = {
        eventId: s.eventId,
        title: s.title,
        text: text(outcome.text) || "The moment passes.",
        check,
        effects: applied.effects,
        items: applied.items,
        gold: applied.gold,
        reputation: applied.reputation,
        xp: applied.xp,
        flags: applied.flags
      };
      if (!s.history.includes(s.eventId)) s.history.push(s.eventId);
      if (event && event.once) s.flags["event:" + s.eventId] = true;
      if (event && event.cooldownTicks) s.cooldowns[s.eventId] = engine.now.tick + Math.max(1, int(event.cooldownTicks, 1));
      engine.fire({
        type: "event:resolved",
        text: s.lastResult.text,
        data: {
          eventId: s.eventId, choiceId, title: s.title, result: clone(s.lastResult)
        }
      }, 0);
      return true;
    };

    const close = () => {
      const s = normalise();
      if (!s.active) return false;
      const eventId = s.eventId;
      s.active = false;
      s.phase = "idle";
      s.choices = [];
      engine.fire({ type: "event:closed", text: "", data: { eventId } }, 0);
      return true;
    };

    const status = () => {
      const s = normalise();
      return {
        active: s.active,
        phase: s.phase,
        eventId: s.eventId,
        title: s.title,
        text: s.text,
        source: s.source,
        context: clone(s.context),
        choices: s.choices.map((choice) => ({ ...choice, requirements: choice.requirements.map((req) => ({ ...req })) })),
        lastResult: s.lastResult ? clone(s.lastResult) : null,
        flags: { ...s.flags }
      };
    };

    const mod = {
      name: "events",
      depends: ["mainCharacter", "items", "characters", "map", "locations"],

      init(eng) {
        engine = eng;
        normalise();
        if (bound) return;
        bound = true;
        engine.on("event:location:visited", (e) => {
          const s = normalise();
          if (s.active) return;
          if (engine.now.tick === 0) return;
          const chance = clamp(num(SET.locationChancePercent, 0), 0, 100);
          if (engine.rng.next() * 100 >= chance) return;
          const data = e.data || {};
          const context = { ...locationContext(), ...data };
          if (!context.locationName && data.name) context.locationName = data.name;
          mod.trigger({ source: "location", context });
        });
        engine.on("event:action:resolved", (e) => {
          const s = normalise();
          if (s.active) return;
          const data = e.data || {};
          if (data.actionId === "travel") return;
          const chance = clamp(num(SET.actionChancePercent, 0), 0, 100);
          if (engine.rng.next() * 100 >= chance) return;
          mod.trigger({ source: "action", context: locationContext() });
        });
        engine.on("event:combat:ended", (e) => {
          const s = normalise();
          if (s.active) return;
          if (!e.data || e.data.winnerId !== "main") return;
          const chance = clamp(num(SET.aftermathChancePercent, 0), 0, 100);
          if (engine.rng.next() * 100 >= chance) return;
          mod.trigger({ source: "aftermath", context: locationContext() });
        });
      },

      onLoad(eng) {
        engine = eng;
        normalise();
      },

      trigger, choose, close, status,
      current: status,
      weightFor: (eventId) => {
        const event = EVENT_BY_ID.get(text(eventId));
        return event ? eventWeight(event, normalise()) : 0;
      },
      events: () => EVENTS.map((event) => ({ ...event })),
      flags: () => ({ ...normalise().flags }),
      clear() {
        engine.state.modules.events = defaults();
        engine.fire({ type: "event:closed", text: "", data: { eventId: "" } }, 0);
        return status();
      }
    };

    return mod;
  }

  global.createEventsModule = createEventsModule;
})(typeof window !== "undefined" ? window : globalThis);
