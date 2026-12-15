/* Survival module v1.0 — hunger, thirst, fatigue and basic trail supplies.
   It owns the `survival` slice and listens to the passage of time. Starvation and
   dehydration are announced as `combat:damage` on the main character, so the existing
   HP/death path is reused. Food and water are abstract counts; traders and area actions
   add them. Content lives in survival/data.js. */
(function (global) {
  "use strict";
  const D = global.SurvivalData;

  if (!D || !D.settings)
    throw new Error("survival/data.js must define SurvivalData.settings");

  const SETTINGS = D.settings;
  const START = SETTINGS.start || {};
  const DECAY = SETTINGS.decayPerHour || {};
  const STARVATION = SETTINGS.starvation || {};
  const EAT = SETTINGS.eat || {};
  const DRINK = SETTINGS.drink || {};
  const REST = SETTINGS.rest || {};
  const MAX_SUPPLIES = Math.max(1, Math.round(Number(SETTINGS.maxSupplies) || 20));
  const DAMAGE_INTERVAL = Math.max(1, Math.round(Number(STARVATION.intervalMinutes) || 30));
  const HUNGER_DAMAGE = Math.max(1, Math.round(Number(STARVATION.hungerDamage) || 2));
  const THIRST_DAMAGE = Math.max(1, Math.round(Number(STARVATION.thirstDamage) || 3));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const num = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  const START_HUNGER = clamp(int(START.hunger, 100), 0, 100);
  const START_THIRST = clamp(int(START.thirst, 100), 0, 100);
  const START_FATIGUE = clamp(int(START.fatigue, 100), 0, 100);
  const START_RATIONS = clamp(int(START.rations, 2), 0, MAX_SUPPLIES);
  const START_WATER = clamp(int(START.water, 2), 0, MAX_SUPPLIES);

  function createSurvivalModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.survival;   // never cache: load() replaces state

    const defaults = () => ({
      hunger: START_HUNGER,
      thirst: START_THIRST,
      fatigue: START_FATIGUE,
      rations: START_RATIONS,
      water: START_WATER,
      lastMinutes: 0,
      lastDamageMinute: 0,
      sleeping: false,
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("survival", defaults());
      s.hunger = clamp(num(s.hunger, START_HUNGER), 0, 100);
      s.thirst = clamp(num(s.thirst, START_THIRST), 0, 100);
      s.fatigue = clamp(num(s.fatigue, START_FATIGUE), 0, 100);
      s.rations = clamp(int(s.rations, START_RATIONS), 0, MAX_SUPPLIES);
      s.water = clamp(int(s.water, START_WATER), 0, MAX_SUPPLIES);
      s.lastMinutes = Math.max(0, int(s.lastMinutes, engine.now.minutes));
      s.lastDamageMinute = Math.max(0, int(s.lastDamageMinute, engine.now.minutes));
      s.sleeping = s.sleeping === true;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const emit = (type, text, data, depth = 0) => {
      engine.fire({ type, text, data }, depth);
    };

    const damage = (amount, cause, depth = 0) => {
      if (!amount) return;
      const characterState = (engine.state.modules.mainCharacter || {}).character;
      if (!characterState) return;
      emit("combat:damage", `${characterState.name} suffers ${amount} damage from ${cause}.`, {
        action: "survival", sourceId: "survival", sourceName: cause,
        targetId: characterState.id, targetName: characterState.name,
        amount, fromSurvival: true
      }, depth);
    };

    const tickSurvival = () => {
      const s = normalize();
      const now = engine.now.minutes;
      const elapsed = Math.max(0, now - s.lastMinutes);
      if (elapsed <= 0) return;
      s.lastMinutes = now;
      // Sleep is a safe pause: time passes, but needs do not decay and cannot kill.
      if (s.sleeping) { s.updatedAtTick = engine.now.tick; return; }

      s.hunger = clamp(s.hunger - (num(DECAY.hunger, 2) * elapsed) / 60, 0, 100);
      s.thirst = clamp(s.thirst - (num(DECAY.thirst, 2.8) * elapsed) / 60, 0, 100);
      s.fatigue = clamp(s.fatigue - (num(DECAY.fatigue, 1.5) * elapsed) / 60, 0, 100);

      let hurt = 0;
      if (s.hunger <= 0 || s.thirst <= 0) {
        const intervals = Math.floor((now - s.lastDamageMinute) / DAMAGE_INTERVAL);
        if (intervals > 0) {
          if (s.hunger <= 0) hurt += intervals * HUNGER_DAMAGE;
          if (s.thirst <= 0) hurt += intervals * THIRST_DAMAGE;
          s.lastDamageMinute += intervals * DAMAGE_INTERVAL;
        }
      } else {
        s.lastDamageMinute = now;
      }
      if (hurt > 0) {
        damage(hurt, s.thirst <= 0 && s.hunger <= 0 ? "starvation and thirst" : s.thirst <= 0 ? "thirst" : "hunger");
        engine.flush();
      }
      s.updatedAtTick = engine.now.tick;
    };

    const eat = (depth = 0) => {
      const s = normalize();
      if (s.rations <= 0) {
        emit("survival:empty", "No rations left. Hunt, scavenge or buy food.", { kind: "rations" }, depth);
        return false;
      }
      s.rations -= 1;
      s.hunger = clamp(s.hunger + num(EAT.hunger, 35), 0, 100);
      s.updatedAtTick = engine.now.tick;
      emit("survival:changed", `You eat a ration (${s.rations} left). Hunger ${Math.round(s.hunger)}/100.`, {
        kind: "eat", hunger: s.hunger, rations: s.rations
      }, depth);
      return true;
    };

    const drink = (depth = 0) => {
      const s = normalize();
      if (s.water <= 0) {
        emit("survival:empty", "No water left. Fill a waterskin or buy one.", { kind: "water" }, depth);
        return false;
      }
      s.water -= 1;
      s.thirst = clamp(s.thirst + num(DRINK.thirst, 45), 0, 100);
      s.updatedAtTick = engine.now.tick;
      emit("survival:changed", `You drink (${s.water} waterskin${s.water === 1 ? "" : "s"} left). Thirst ${Math.round(s.thirst)}/100.`, {
        kind: "drink", thirst: s.thirst, water: s.water
      }, depth);
      return true;
    };

    const rest = (depth = 0) => {
      const s = normalize();
      s.fatigue = clamp(s.fatigue + num(REST.fatigue, 30), 0, 100);
      s.updatedAtTick = engine.now.tick;
      emit("survival:changed", `You rest a moment. Fatigue ${Math.round(s.fatigue)}/100.`, {
        kind: "rest", fatigue: s.fatigue
      }, depth);
      return true;
    };

    // Event/content hook: positive adds fatigue, negative restores it.
    const adjustFatigue = (amount, reason = "", depth = 0) => {
      const s = normalize();
      const delta = Math.round(Number(amount) || 0);
      if (!delta) return s.fatigue;
      s.fatigue = clamp(s.fatigue + delta, 0, 100);
      s.updatedAtTick = engine.now.tick;
      emit("survival:changed", `${reason || "The road"} ${delta > 0 ? "wearies" : "steadies"} you. Fatigue ${Math.round(s.fatigue)}/100.`, {
        kind: "fatigue", fatigue: s.fatigue, delta
      }, depth);
      return s.fatigue;
    };

    const addSupplies = (rations = 0, water = 0, reason = "", depth = 0) => {
      const s = normalize();
      const addR = Math.max(0, int(rations, 0));
      const addW = Math.max(0, int(water, 0));
      if (!addR && !addW) return null;
      s.rations = clamp(s.rations + addR, 0, MAX_SUPPLIES);
      s.water = clamp(s.water + addW, 0, MAX_SUPPLIES);
      s.updatedAtTick = engine.now.tick;
      const bits = [];
      if (addR) bits.push(`${addR} ration${addR === 1 ? "" : "s"}`);
      if (addW) bits.push(`${addW} waterskin${addW === 1 ? "" : "s"}`);
      emit("survival:changed", `You gain ${bits.join(" and ")}${reason ? ` (${reason})` : ""}.`, {
        kind: "supplies", rations: s.rations, water: s.water
      }, depth);
      return s;
    };

    const mod = {
      name: "survival", depends: [],

      init(eng) {
        engine = eng;
        const s = normalize();
        if (s.lastMinutes === 0) s.lastMinutes = engine.now.minutes;
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:action:resolved", (e) => {
          const data = e.data || {};
          if (data.supplies) mod.addSupplies(data.supplies.rations, data.supplies.water, data.actionId, e.depth + 1);
          if (data.actionId === SETTINGS.restActionId)
            mod.restAt(e.depth + 1, num(SETTINGS.restActionFatigue, 20));
        });
        engine.on("event:town:sleepBegan", () => {
          const s = normalize();
          s.sleeping = true;
          s.lastMinutes = engine.now.minutes;
          s.lastDamageMinute = engine.now.minutes;
        });
        engine.on("event:town:slept", (e) => {
          const s = normalize();
          s.sleeping = false;
          s.lastMinutes = engine.now.minutes;
          s.lastDamageMinute = engine.now.minutes;
          const data = e.data || {};
          const hungerLoss = Math.max(0, Number(data.hungerLoss) || 0);
          const thirstLoss = Math.max(0, Number(data.thirstLoss) || 0);
          s.fatigue = 100;
          s.hunger = clamp(s.hunger - hungerLoss, 5, 100);
          s.thirst = clamp(s.thirst - thirstLoss, 5, 100);
          s.updatedAtTick = engine.now.tick;
          emit("survival:changed", `Sleep restores your fatigue. Hunger ${Math.round(s.hunger)}/100, thirst ${Math.round(s.thirst)}/100.`, { kind: "sleep", hours: Number(data.hours) || 0, fatigue: 100, hunger: s.hunger, thirst: s.thirst }, e.depth + 1);
        });
        engine.on("event:survival:supply", (e) => {
          const data = e.data || {};
          mod.addSupplies(data.rations, data.water, data.source || "supplies", e.depth + 1);
        });
        engine.on("event:survival:eat", (e) => mod.eat(e.depth + 1));
        engine.on("event:survival:drink", (e) => mod.drink(e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        const s = normalize();
        s.lastMinutes = engine.now.minutes;
        s.lastDamageMinute = engine.now.minutes;
        s.sleeping = false;
      },

      onTick() {
        tickSurvival();
      },

      eat,
      drink,
      rest,
      adjustFatigue,
      addSupplies,

      restAt(depth = 0, amount = 20) {
        const s = normalize();
        s.fatigue = clamp(s.fatigue + amount, 0, 100);
        s.updatedAtTick = engine.now.tick;
        emit("survival:changed", `You catch your breath. Fatigue ${Math.round(s.fatigue)}/100.`, { kind: "rest", fatigue: s.fatigue }, depth);
        return s.fatigue;
      },

      combatModifiers() {
        const s = normalize();
        const hungerPenalty = s.hunger < 30 ? ((30 - s.hunger) / 30) * 0.12 : 0;
        const thirstPenalty = s.thirst < 30 ? ((30 - s.thirst) / 30) * 0.15 : 0;
        const fatiguePenalty = s.fatigue < 40 ? ((40 - s.fatigue) / 40) * 0.18 : 0;
        const healthy = s.hunger >= 80 && s.thirst >= 80 && s.fatigue >= 80;
        const excellent = s.hunger >= 90 && s.thirst >= 90 && s.fatigue >= 90;
        const attackMultiplier = clamp(1 - hungerPenalty - thirstPenalty - fatiguePenalty + (healthy ? 0.02 : 0), 0.55, 1.08);
        const dodgeBonus = clamp((healthy ? 0.02 : 0) + (excellent ? 0.01 : 0) - thirstPenalty * 0.5 - fatiguePenalty * 0.8, -0.25, 0.04);
        const movePenalty = clamp(fatiguePenalty * 0.8 + thirstPenalty * 0.4, 0, 0.5);
        const label = s.fatigue < 20 ? "Exhausted"
          : s.thirst < 20 ? "Parched"
            : s.hunger < 20 ? "Starving"
              : healthy ? "Well fed" : "Steady";
        return {
          attackMultiplier: Math.round(attackMultiplier * 1000) / 1000,
          dodgeBonus: Math.round(dodgeBonus * 1000) / 1000,
          movePenalty: Math.round(movePenalty * 1000) / 1000,
          hungerPenalty, thirstPenalty, fatiguePenalty, healthy, excellent, label
        };
      },

      values() {
        const s = normalize();
        return {
          hunger: Math.round(s.hunger), thirst: Math.round(s.thirst), fatigue: Math.round(s.fatigue),
          rations: s.rations, water: s.water
        };
      },

      status() {
        const s = normalize();
        return {
          hunger: Math.round(s.hunger), thirst: Math.round(s.thirst), fatigue: Math.round(s.fatigue),
          rations: s.rations, water: s.water,
          lastMinutes: s.lastMinutes, lastDamageMinute: s.lastDamageMinute,
          updatedAtTick: s.updatedAtTick
        };
      }
    };

    return mod;
  }

  global.createSurvivalModule = createSurvivalModule;
})(typeof window !== "undefined" ? window : globalThis);
