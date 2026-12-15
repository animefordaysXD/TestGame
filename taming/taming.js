/* Taming module v0.2 — calm and keep beasts.
   Only creatures with `nature: "beast"` and `tameable: true` can be tamed. Races are never
   tameable; they use the town/dialogue/faction recruitment path instead.
   The module owns the `taming` slice and never edits another module's slice directly. */
(function (global) {
  "use strict";
  const D = global.TamingData || {};
  const SET = D.settings || {};
  const ROLES = D.roles && typeof D.roles === "object" ? D.roles : {};
  const TRICKS = Array.isArray(D.tricks) ? D.tricks.map((trick) => String(trick)) : [];

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const num = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";

  const HP_THRESHOLD = clamp(int(SET.hpThresholdPercent, 30), 1, 100);
  const BASE_CHANCE = num(SET.baseChance, 45);
  const SKILL_WEIGHT = num(SET.skillWeight, 1.5);
  const CUNNING_WEIGHT = num(SET.cunningWeight, 0.5);
  const DIFFICULTY_WEIGHT = num(SET.difficultyWeight, 1.5);
  const BAIT_BONUS = num(SET.baitBonus, 8);
  const LOW_HP_BONUS = num(SET.lowHpBonus, 5);
  const NONCOMBAT_PENALTY = Math.max(0, num(SET.nonCombatChancePenalty, 20));
  const MIN_CHANCE = clamp(num(SET.minChance, 5), 0, 100);
  const MAX_CHANCE = clamp(num(SET.maxChance, 95), 0, 100);
  const COOLDOWN_TICKS = Math.max(0, int(SET.cooldownTicks, 120));
  const FEED_ITEM = text(SET.feedItem) || "meat";
  const FALLBACK_FEED_ITEM = text(SET.fallbackFeedItem) || "bait";
  const FEED_BOND = num(SET.feedBond, 8);
  const FEED_MORALE = num(SET.feedMorale, 10);
  const FEED_HUNGER = num(SET.feedHunger, 35);
  const TRAIN_MIN_BOND = clamp(num(SET.trainMinBond, 30), 0, 100);
  const ACTIVE_ARMOR_BONUS = Math.max(0, num(SET.activeArmorBonus, 1));
  const XP_PER_TAME = Math.max(0, int(SET.xpPerTame, 10));
  const TRAIT_EFFECTS = D.traitEffects && typeof D.traitEffects === "object" ? D.traitEffects : {};
  const TRAIT_BY_NAME = new Map(Object.entries(TRAIT_EFFECTS).map(([key, value]) => [key.toLowerCase(), value || {}]));

  const traitList = (entity) => Array.isArray(entity && entity.traits)
    ? entity.traits.map(text).filter(Boolean) : [];
  const traitEffects = (entity) => {
    const total = { tameChance: 0, bond: 0, loyalty: 0, morale: 0, trainBond: 0, feedBond: 0 };
    for (const trait of traitList(entity)) {
      const effect = TRAIT_BY_NAME.get(trait.toLowerCase());
      if (!effect) continue;
      for (const key of Object.keys(total)) {
        const value = Number(effect[key]);
        if (Number.isFinite(value)) total[key] += value;
      }
    }
    return total;
  };
  const trainBondFor = (entity) => clamp(TRAIN_MIN_BOND + traitEffects(entity).trainBond, 0, 100);

  function createTamingModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.taming;
    const main = () => engine.modules.get("mainCharacter");
    const items = () => engine.modules.get("items");
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };

    const defaults = () => ({
      companions: {},
      activeId: "",
      attempts: {},
      lastResult: null,
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("taming", defaults());
      if (!s.companions || typeof s.companions !== "object" || Array.isArray(s.companions)) s.companions = {};
      if (!s.attempts || typeof s.attempts !== "object" || Array.isArray(s.attempts)) s.attempts = {};
      s.activeId = text(s.activeId);
      for (const [id, companion] of Object.entries(s.companions)) {
        if (!companion || typeof companion !== "object") { delete s.companions[id]; continue; }
        companion.id = id;
        companion.name = text(companion.name) || id;
        companion.species = text(companion.species);
        companion.mobKey = text(companion.mobKey);
        companion.role = text(companion.role) || "guard";
        companion.level = Math.max(1, int(companion.level, 1));
        companion.bond = clamp(int(companion.bond, 45), 0, 100);
        companion.loyalty = clamp(int(companion.loyalty, 50), 0, 100);
        companion.morale = clamp(int(companion.morale, 70), 0, 100);
        companion.hunger = clamp(int(companion.hunger, 60), 0, 100);
        companion.injured = companion.injured === true;
        companion.mountable = companion.mountable === true;
        if (!Array.isArray(companion.tricks)) companion.tricks = [];
        companion.tricks = companion.tricks.map(text).filter(Boolean);
      }
      if (s.activeId && !s.companions[s.activeId]) s.activeId = "";
      for (const [id, attempt] of Object.entries(s.attempts)) {
        if (!attempt || typeof attempt !== "object") { delete s.attempts[id]; continue; }
        attempt.tick = Math.max(0, int(attempt.tick, 0));
        attempt.count = Math.max(0, int(attempt.count, 0));
      }
      if (!s.lastResult || typeof s.lastResult !== "object") s.lastResult = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const beastFor = (id) => {
      const key = text(id);
      const state = characters();
      return state.temp[key] || state.named[key] || null;
    };

    const hpPercent = (beast) => {
      const stats = beast && beast.stats ? beast.stats : {};
      const max = Math.max(1, num(stats.hpMax, 1));
      const current = clamp(num(stats.hpCurrent, max), 0, max);
      return Math.round((current / max) * 100);
    };

    const companionList = () => Object.values(normalize().companions);
    const active = () => {
      const s = normalize();
      return s.activeId ? s.companions[s.activeId] || null : null;
    };

    const canTame = (beastId, options = {}) => {
      const noncombat = options && options.noncombat === true;
      const beast = beastFor(beastId);
      if (!beast) return { ok: false, reason: "missing" };
      if (text(beast.nature) !== "beast") return { ok: false, reason: "race", nature: text(beast.nature) };
      if (beast.tameable !== true) return { ok: false, reason: "not_tameable" };
      const hp = hpPercent(beast);
      if (!noncombat && hp > HP_THRESHOLD) return { ok: false, reason: "hp", hpPercent: hp, threshold: HP_THRESHOLD };
      const s = normalize();
      const attempt = s.attempts[beast.id];
      if (attempt && attempt.tick + COOLDOWN_TICKS > engine.now.tick) {
        return { ok: false, reason: "cooldown", waitTicks: attempt.tick + COOLDOWN_TICKS - engine.now.tick };
      }
      const character = (engine.state.modules.mainCharacter || {}).character;
      const skill = character && character.skills ? Math.max(0, num(character.skills.animal_handling, 0)) : 0;
      const cunning = character && character.stats ? Math.max(0, num(character.stats.cun, 0)) : 0;
      const difficulty = Math.max(0, num(beast.tameDifficulty, 12));
      const traits = traitList(beast);
      const effects = traitEffects(beast);
      const bag = items();
      const hasBait = !!bag && typeof bag.count === "function" && bag.count("bait") > 0;
      let chance = BASE_CHANCE + skill * SKILL_WEIGHT + cunning * CUNNING_WEIGHT - difficulty * DIFFICULTY_WEIGHT + effects.tameChance;
      if (noncombat) chance -= NONCOMBAT_PENALTY;
      if (hasBait) chance += BAIT_BONUS;
      if (hp <= 10) chance += LOW_HP_BONUS;
      chance = Math.round(clamp(chance, MIN_CHANCE, MAX_CHANCE));
      return {
        ok: true, chance, difficulty, hpPercent: hp, threshold: HP_THRESHOLD,
        skill, cunning, hasBait, beast, traits, effects, trainBond: trainBondFor(beast), noncombat
      };
    };

    const tame = (beastId, options = {}, depth = 0) => {
      const check = canTame(beastId, options);
      if (!check.ok) return { ...check, success: false };
      const beast = check.beast;
      const bag = items();
      const useBait = options.bait !== false && check.hasBait;
      const method = text(options && options.method) || "combat";
      if (method === "noncombat" && options.classAllowed !== true) {
        return { ok: false, reason: "class", success: false };
      }
      if (useBait && bag && typeof bag.consume === "function") bag.consume("bait", 1, depth + 1);
      const roll = Math.round(engine.rng.next() * 1000) / 10;
      const success = roll < check.chance;
      const s = normalize();
      s.lastResult = {
        beastId: beast.id, name: beast.name, chance: check.chance, roll,
        success, bait: useBait, method, atTick: engine.now.tick
      };
      if (success) {
        const species = text(beast.species) || text(beast.race);
        const effects = check.effects || traitEffects(beast);
        s.companions[beast.id] = {
          id: beast.id,
          name: text(beast.name) || species || "Beast",
          species,
          mobKey: text(beast.mobKey),
          traits: traitList(beast),
          personality: beast.personality && typeof beast.personality === "object" ? { ...beast.personality } : null,
          role: text(ROLES[species]) || "guard",
          level: Math.max(1, int(beast.level, 1)),
          bond: clamp(45 + num(effects.bond, 0), 0, 100),
          loyalty: clamp(50 + num(effects.loyalty, 0), 0, 100),
          morale: clamp(70 + num(effects.morale, 0), 0, 100),
          hunger: 60,
          injured: false,
          mountable: false,
          tricks: [],
          tamedAtTick: engine.now.tick,
          tamedAt: engine.now.text
        };
        if (!s.activeId) s.activeId = beast.id;
        delete s.attempts[beast.id];
        s.updatedAtTick = engine.now.tick;
        const character = main();
        if (character && typeof character.addXp === "function") character.addXp(XP_PER_TAME, "taming", depth + 1);
        engine.fire({
          type: "taming:tamed",
          text: `${beast.name} yields and follows you.`,
          data: { id: beast.id, name: beast.name, species, role: s.companions[beast.id].role, chance: check.chance, roll, method }
        }, depth);
        engine.fire({ type: "combat:subdue", text: `${beast.name} is calmed.`, data: { beastId: beast.id } }, depth);
        engine.fire({ type: "character:clearTemp", text: "", data: { ids: [beast.id] } }, depth + 1);
        return { ok: true, success: true, companion: { ...s.companions[beast.id] }, chance: check.chance, roll };
      }
      s.attempts[beast.id] = { tick: engine.now.tick, count: int((s.attempts[beast.id] || {}).count, 0) + 1 };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "taming:failed",
        text: `${beast.name} refuses you and pulls away.`,
        data: { id: beast.id, name: beast.name, chance: check.chance, roll }
      }, depth);
      return { ok: true, success: false, chance: check.chance, roll, reason: "refused" };
    };

    const feed = (id, depth = 0) => {
      const s = normalize();
      const companion = s.companions[text(id)];
      if (!companion) return { ok: false, reason: "missing" };
      const bag = items();
      if (!bag || typeof bag.count !== "function" || typeof bag.consume !== "function")
        return { ok: false, reason: "no_items" };
      const itemKey = bag.count(FEED_ITEM) > 0 ? FEED_ITEM : (bag.count(FALLBACK_FEED_ITEM) > 0 ? FALLBACK_FEED_ITEM : "");
      if (!itemKey) return { ok: false, reason: "food" };
      bag.consume(itemKey, 1, depth + 1);
      const effects = traitEffects(companion);
      companion.bond = clamp(companion.bond + FEED_BOND + num(effects.feedBond, 0), 0, 100);
      companion.morale = clamp(companion.morale + FEED_MORALE, 0, 100);
      companion.hunger = clamp(companion.hunger + FEED_HUNGER, 0, 100);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "taming:fed",
        text: `You feed ${companion.name}. Bond ${companion.bond}/100.`,
        data: { id: companion.id, name: companion.name, item: itemKey, bond: companion.bond, morale: companion.morale, hunger: companion.hunger }
      }, depth);
      return { ok: true, companion: { ...companion }, item: itemKey };
    };

    const train = (id, trick, depth = 0) => {
      const s = normalize();
      const companion = s.companions[text(id)];
      if (!companion) return { ok: false, reason: "missing" };
      const name = text(trick);
      if (!name) return { ok: false, reason: "trick" };
      const needed = trainBondFor(companion);
      if (companion.bond < needed) return { ok: false, reason: "bond", needed, bond: companion.bond };
      if (companion.tricks.includes(name)) return { ok: false, reason: "known" };
      companion.tricks.push(name);
      companion.bond = clamp(companion.bond - 2, 0, 100);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "taming:trained",
        text: `${companion.name} learns ${name}.`,
        data: { id: companion.id, name: companion.name, trick: name, tricks: companion.tricks.slice() }
      }, depth);
      return { ok: true, companion: { ...companion } };
    };

    const setActive = (id, depth = 0) => {
      const s = normalize();
      const key = text(id);
      if (!s.companions[key]) return { ok: false, reason: "missing" };
      s.activeId = key;
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "taming:activeChanged", text: `${s.companions[key].name} is now your active companion.`, data: { id: key } }, depth);
      return { ok: true, companion: { ...s.companions[key] } };
    };

    const stable = (id, depth = 0) => {
      const s = normalize();
      const key = text(id);
      if (!s.companions[key]) return { ok: false, reason: "missing" };
      if (s.activeId === key) s.activeId = "";
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "taming:stabled", text: `${s.companions[key].name} waits at camp.`, data: { id: key } }, depth);
      return { ok: true };
    };

    const release = (id, depth = 0) => {
      const s = normalize();
      const key = text(id);
      const companion = s.companions[key];
      if (!companion) return { ok: false, reason: "missing" };
      delete s.companions[key];
      if (s.activeId === key) s.activeId = "";
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "taming:released", text: `${companion.name} returns to the wild.`, data: { id: key, name: companion.name } }, depth);
      return { ok: true };
    };

    const companionBonus = () => {
      const companion = active();
      return companion && companion.role === "guard" ? ACTIVE_ARMOR_BONUS : 0;
    };

    const mod = {
      name: "taming", depends: ["mainCharacter", "items", "characters"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:taming:tame", (e) => mod.tame(e.data && e.data.beastId, e.data || {}, e.depth + 1));
        engine.on("event:taming:feed", (e) => mod.feed(e.data && e.data.id, e.depth + 1));
        engine.on("event:taming:train", (e) => mod.train(e.data && e.data.id, e.data && e.data.trick, e.depth + 1));
        engine.on("event:taming:stable", (e) => mod.stable(e.data && e.data.id, e.depth + 1));
        engine.on("event:taming:release", (e) => mod.release(e.data && e.data.id, e.depth + 1));
        engine.on("event:taming:setActive", (e) => mod.setActive(e.data && e.data.id, e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      onTick() {
        if (engine.now.tick % 60 !== 0) return;
        const s = normalize();
        for (const companion of Object.values(s.companions)) {
          companion.hunger = clamp(companion.hunger - 1, 0, 100);
          if (companion.hunger <= 0) companion.morale = clamp(companion.morale - 1, 0, 100);
          if (companion.morale <= 0) companion.loyalty = clamp(companion.loyalty - 1, 0, 100);
        }
      },

      canTame,
      tame,
      feed,
      train,
      setActive,
      stable,
      release,
      companionBonus,
      companions: () => companionList().map((companion) => ({ ...companion, trainBond: trainBondFor(companion) })),
      active: () => active() ? { ...active() } : null,
      tricks: () => TRICKS.slice(),
      status() {
        const s = normalize();
        return {
          companions: companionList().map((companion) => ({ ...companion, trainBond: trainBondFor(companion) })),
          activeId: s.activeId,
          active: s.activeId ? { ...s.companions[s.activeId] } : null,
          attempts: JSON.parse(JSON.stringify(s.attempts)),
          lastResult: s.lastResult ? { ...s.lastResult } : null,
          updatedAtTick: s.updatedAtTick
        };
      }
    };

    return mod;
  }

  global.createTamingModule = createTamingModule;
})(typeof window !== "undefined" ? window : globalThis);
