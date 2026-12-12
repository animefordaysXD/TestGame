/* Character stat rules — equations, skills, hidden stats and level growth.
   Data lives in characters/statsData.js; this file is the only place that reads it to
   build or recalculate a character. characters.js (NPCs), mainCharacter.js and creator.js
   all call these helpers so they can never disagree about the schema.

   Public API (window.CharacterStats):
     spendableDefs / derivedDefs / resourceDefs / statDefs / skills / hiddenDefs
     raceFor(key), archetypeFor(key)
     createBase(raceKey, { npc })
     startingSkills(archetypeKey)
     hiddenStatsFor(npc)
     maxHpFor(character), armorFor(character, equippedArmor)
     applyDerived(character), applyEquipmentArmor(character, totalArmor)
     skillTier(value), skillTierLabel(value), skillEntries(skills)
     diminishingGain(value, points), addSkillPoints(character, key, points)
     levelBudget(level), allocatePoints(stats, points, archetypeKey)
     levelCharacter(character, level, archetypeKey, options)
     normalise(character, { npc, equippedArmor })
     isLegacyStats(stats)
*/
(function (global) {
  "use strict";

  const SD = global.CharacterStatsData;
  if (!SD || !Array.isArray(SD.stats) || !SD.stats.length)
    throw new Error("characters/statsData.js must define CharacterStatsData.stats");
  if (!Array.isArray(SD.races) || !SD.races.length)
    throw new Error("characters/statsData.js must define CharacterStatsData.races");
  if (!Array.isArray(SD.skillTiers) || !SD.skillTiers.length)
    throw new Error("characters/statsData.js must define CharacterStatsData.skillTiers");

  const SETTINGS = SD.settings || {};
  const HP_PER_POINT = positiveInt(SETTINGS.hpPerPoint, 10);
  const LEVEL_POINTS = positiveInt(SETTINGS.levelStatPoints, 3);
  const SKILL_MAX = clampInt(positiveInt(SETTINGS.skillMax, 100), 1, 100000);
  const XP_SETTINGS = SETTINGS.xp && typeof SETTINGS.xp === "object" ? SETTINGS.xp : {};
  const XP_BASE = Math.max(1, Math.round(Number(XP_SETTINGS.base) || 100));
  const XP_EXPONENT = Math.max(1, Number(XP_SETTINGS.exponent) || 1.25);
  const XP_MAX_LEVEL = clampInt(positiveInt(XP_SETTINGS.maxLevel, 100), 1, 100000);
  const RANKS = (Array.isArray(SD.ranks) ? SD.ranks : [])
    .map((rank, index) => ({
      key: String(rank.key || ""),
      label: String(rank.label || rank.key || ""),
      min: Math.max(1, Math.round(Number(rank.min) || 1)),
      max: Math.max(1, Math.round(Number(rank.max) || 1)),
      xpMultiplier: Math.max(0.01, Math.min(1, Number(rank.xpMultiplier) || 1)),
      index
    }))
    .filter((rank) => rank.key)
    .sort((a, b) => a.min - b.min);
  const DEFAULT_RANK = RANKS.length ? RANKS[0] : { key: "F", label: "F", min: 1, max: 10, xpMultiplier: 1, index: 0 };
  const GAIN = SETTINGS.skillGain && typeof SETTINGS.skillGain === "object" ? SETTINGS.skillGain : {};
  const GAIN_BASE = Math.max(1, Math.round(Number(GAIN.base) || 10));
  const GAIN_EXPONENT = Math.max(0.1, Number(GAIN.exponent) || 1.2);
  const GAIN_MINIMUM = Math.max(1, Math.round(Number(GAIN.minimum) || 1));

  const STATS = SD.stats;
  const STAT_BY_KEY = new Map(STATS.map((def) => [def.key, def]));
  const SPENDABLE = STATS.filter((def) => def.kind === "spendable");
  const DERIVED = STATS.filter((def) => def.kind === "derived");
  const RESOURCES = STATS.filter((def) => def.kind === "resource");
  const SPENDABLE_KEYS = SPENDABLE.map((def) => def.key);

  const SKILLS = Array.isArray(SD.skills) ? SD.skills : [];
  const SKILL_BY_KEY = new Map(SKILLS.map((def) => [def.key, def]));
  const TIERS = SD.skillTiers
    .map((tier) => ({ ...tier, min: Math.round(Number(tier.min) || 0), max: Math.round(Number(tier.max) || 0) }))
    .sort((a, b) => a.min - b.min);

  const HIDDEN = Array.isArray(SD.hiddenStats) ? SD.hiddenStats : [];
  const HIDDEN_BY_KEY = new Map(HIDDEN.map((def) => [def.key, def]));

  const RACES = SD.races;
  const RACE_BY_KEY = new Map(RACES.map((race) => [race.key, race]));
  const DEFAULT_RACE = RACE_BY_KEY.has(SETTINGS.defaultRace) ? SETTINGS.defaultRace : RACES[0].key;

  const ARCHETYPES = Array.isArray(SD.npcArchetypes) ? SD.npcArchetypes : [];
  const ARCHETYPE_BY_KEY = new Map(ARCHETYPES.map((entry) => [entry.key, entry]));
  const DEFAULT_ARCHETYPE = ARCHETYPES.length ? ARCHETYPES[0].key : null;

  const LEVEL_MIN = 1;
  const LEVEL_MAX = 100;

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  function clampInt(value, lo, hi) {
    const n = Math.round(Number(value));
    const safe = Number.isFinite(n) ? n : lo;
    return Math.max(lo, Math.min(hi, safe));
  }
  function positiveInt(value, fallback) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }
  function hasOwn(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }

  function raceFor(key) {
    return RACE_BY_KEY.get(typeof key === "string" ? key : "") || RACE_BY_KEY.get(DEFAULT_RACE);
  }

  function startingStats(raceKey) {
    const race = raceFor(raceKey);
    const stats = {};
    for (const def of SPENDABLE) {
      const raw = race.startingStats && race.startingStats[def.key];
      stats[def.key] = clampInt(Number.isFinite(Number(raw)) ? Number(raw) : def.start, def.min, def.max);
    }
    return stats;
  }

  function archetypeFor(key) {
    if (ARCHETYPE_BY_KEY.has(key)) return ARCHETYPE_BY_KEY.get(key);
    return DEFAULT_ARCHETYPE ? ARCHETYPE_BY_KEY.get(DEFAULT_ARCHETYPE) : null;
  }

  function hiddenStatsFor(npc) {
    const hidden = {};
    for (const def of HIDDEN) {
      if (def.npcOnly && !npc) continue;
      hidden[def.key] = clampInt(def.default, def.min, def.max);
    }
    return hidden;
  }

  function startingSkills(archetypeKey) {
    const skills = {};
    for (const def of SKILLS) skills[def.key] = 0;
    const archetype = archetypeKey ? archetypeFor(archetypeKey) : null;
    if (archetype && archetype.skills && typeof archetype.skills === "object") {
      for (const key of Object.keys(archetype.skills)) {
        if (SKILL_BY_KEY.has(key)) skills[key] = clampInt(archetype.skills[key], 0, SKILL_MAX);
      }
    }
    return skills;
  }

  // A fresh, fully derived stat block. New NPCs add level points on top of this.
  function createBase(raceKey, options = {}) {
    const race = raceFor(raceKey);
    const stats = startingStats(race.key);
    const character = { race: race.key, level: 1, statPointsSpent: 0, stats, skills: {}, hiddenStats: {} };
    for (const def of SKILLS) character.skills[def.key] = 0;
    character.hiddenStats = hiddenStatsFor(!!options.npc);
    character.equippedArmor = 0;
    applyDerived(character);
    character.stats.hpCurrent = character.stats.hpMax;
    return character;
  }

  function maxHpFor(character) {
    const race = raceFor(character && character.race);
    const stats = (character && character.stats) || {};
    const points = clampInt(stats.hp, 1, 1000);
    return Math.max(1, Math.round(race.baseHp) + points * HP_PER_POINT);
  }

  function armorFor(character, equippedArmor) {
    const race = raceFor(character && character.race);
    const base = Math.max(0, Math.round(Number(race.baseArmor) || 0));
    const raw = equippedArmor === undefined ? Number(character && character.equippedArmor) : Number(equippedArmor);
    return Math.max(0, base + (Number.isFinite(raw) ? Math.round(raw) : 0));
  }

  function applyDerived(character) {
    if (!character || typeof character !== "object") return null;
    if (!character.stats || typeof character.stats !== "object") character.stats = startingStats(character.race);
    const race = raceFor(character.race);
    character.race = race.key;
    character.stats.hpMax = maxHpFor(character);
    character.stats.armor = armorFor(character);
    const max = character.stats.hpMax;
    character.stats.hpCurrent = clampInt(character.stats.hpCurrent, 0, max);
    return character.stats;
  }

  function applyEquipmentArmor(character, totalArmor) {
    if (!character) return null;
    character.equippedArmor = Math.max(0, Math.round(Number(totalArmor) || 0));
    return applyDerived(character);
  }

  // ---- skills ---------------------------------------------------------------------------
  function skillTier(value) {
    const points = clampInt(value, 0, SKILL_MAX);
    const tier = TIERS.find((entry) => points >= entry.min && points <= entry.max) || TIERS[TIERS.length - 1];
    return { key: tier.key, label: tier.label, min: tier.min, max: tier.max, value: points };
  }

  function skillTierLabel(value) {
    return skillTier(value).label;
  }

  function skillEntries(skills = {}) {
    return SKILLS.map((def) => {
      const value = clampInt(skills[def.key], 0, SKILL_MAX);
      return { key: def.key, label: def.label, short: def.short || def.label, group: def.group || "", value, tier: skillTier(value) };
    });
  }

  // Diminishing returns: a gain near 0 is almost the full base, a gain near 100 is nearly
  // impossible. The result is always at least `minimum` while there is room to grow.
  function diminishingGain(value, points) {
    const current = clampInt(value, 0, SKILL_MAX);
    const requested = Math.max(0, Math.round(Number(points) || 0));
    if (current >= SKILL_MAX || requested <= 0) return 0;
    const room = (SKILL_MAX - current) / SKILL_MAX;
    const scaled = Math.round(requested * Math.pow(room, GAIN_EXPONENT));
    return Math.max(Math.min(GAIN_MINIMUM, SKILL_MAX - current), Math.min(scaled, SKILL_MAX - current));
  }

  function addSkillPoints(character, key, points) {
    if (!character || !SKILL_BY_KEY.has(key)) return null;
    if (!character.skills || typeof character.skills !== "object") character.skills = startingSkills();
    const before = clampInt(character.skills[key], 0, SKILL_MAX);
    const gained = diminishingGain(before, points);
    const after = clampInt(before + gained, 0, SKILL_MAX);
    character.skills[key] = after;
    return { key, before, after, gained, tier: skillTier(after), previousTier: skillTier(before) };
  }

  // The base gain a single successful practice roll applies before diminishing returns.
  function skillPractice(character, key, multiplier = 1) {
    return addSkillPoints(character, key, Math.max(1, Math.round(GAIN_BASE * Math.max(0, Number(multiplier) || 1))));
  }

  // ---- level growth ---------------------------------------------------------------------
  function levelValue(raw) {
    return clampInt(Number.isFinite(Number(raw)) ? Number(raw) : LEVEL_MIN, LEVEL_MIN, LEVEL_MAX);
  }

  function levelBudget(level) {
    return Math.max(0, (levelValue(level) - 1) * LEVEL_POINTS);
  }

  function rankFor(level) {
    const value = levelValue(level);
    return RANKS.find((rank) => value >= rank.min && value <= rank.max) || RANKS[RANKS.length - 1] || DEFAULT_RANK;
  }

  function rankMultiplier(level) {
    return rankFor(level).xpMultiplier;
  }

  function xpToNext(level) {
    const value = Math.min(XP_MAX_LEVEL, levelValue(level));
    return Math.max(1, Math.round(XP_BASE * Math.pow(value, XP_EXPONENT)));
  }

  // The requested formula: (entity level - player level) * base XP, with the gap floored
  // at 1, then the entity's rank malus (F = 1 … S = 0.1).
  function xpForKill(playerLevel, entityLevel, baseXp) {
    const gap = Math.max(1, levelValue(entityLevel) - levelValue(playerLevel));
    const base = Math.max(0, Number(baseXp) || 0);
    const rank = rankFor(entityLevel);
    return Math.max(0, Math.round(base * gap * rank.xpMultiplier));
  }

  function baseXpFor(raceKey) {
    const race = raceFor(raceKey);
    return Math.max(0, Math.round(Number(race.baseXp) || 0));
  }

  function baseDodgeFor(raceKey) {
    const race = raceFor(raceKey);
    return Math.max(0, Math.round(Number(race.baseDodge) || 5));
  }

  const DEFAULT_WEIGHTS = SPENDABLE.filter((def) => def.key !== "hp").map((def) => ({ key: def.key, weight: 1 }));

  function archetypeWeights(archetypeKey) {
    const archetype = archetypeKey ? archetypeFor(archetypeKey) : null;
    const table = archetype && archetype.weights && typeof archetype.weights === "object" ? archetype.weights : {};
    const weighted = SPENDABLE
      .map((def, index) => ({ key: def.key, weight: Number(table[def.key]), index }))
      .filter((entry) => Number.isFinite(entry.weight) && entry.weight > 0);
    return weighted.length ? weighted : DEFAULT_WEIGHTS.map((entry, index) => ({ ...entry, index }));
  }

  // Deterministic largest-remainder split, so an archetype always spends its exact budget
  // and its focus stats always receive the most points.
  function allocatePoints(stats, points, archetypeKey) {
    const total = Math.max(0, Math.round(Number(points) || 0));
    const allocation = {};
    for (const def of SPENDABLE) allocation[def.key] = 0;
    if (!total) return allocation;

    const weights = archetypeWeights(archetypeKey);
    const weightSum = weights.reduce((sum, entry) => sum + entry.weight, 0);
    const shares = weights.map((entry) => {
      const exact = (total * entry.weight) / weightSum;
      return { key: entry.key, index: entry.index, base: Math.floor(exact), rest: exact - Math.floor(exact) };
    });
    let assigned = shares.reduce((sum, share) => sum + share.base, 0);
    shares.sort((a, b) => (b.rest - a.rest) || (a.index - b.index));
    for (let i = 0; assigned < total; i = (i + 1) % shares.length) {
      shares[i].base += 1;
      assigned += 1;
    }
    for (const share of shares) {
      const def = STAT_BY_KEY.get(share.key);
      allocation[share.key] = share.base;
      if (stats) {
        const current = Number(stats[share.key]);
        const from = Number.isFinite(current) ? current : def.start;
        stats[share.key] = clampInt(from + share.base, def.min, def.max);
      }
    }
    return allocation;
  }

  // Apply a target level to a character. Levels never spend points already marked spent, so
  // calling this again for the same level adds nothing. Armor is never allocated.
  function levelCharacter(character, level, archetypeKey, options = {}) {
    if (!character) return null;
    const target = levelValue(level);
    character.level = target;

    const key = archetypeKey || (character.archetype && character.archetype.key);
    const archetype = key ? archetypeFor(key) : null;
    if (archetype) character.archetype = { key: archetype.key, label: archetype.label };

    if (options.allocate !== false) {
      if (!character.stats || typeof character.stats !== "object") character.stats = startingStats(character.race);
      const budget = levelBudget(target);
      const spent = Math.max(0, Math.round(Number(character.statPointsSpent) || 0));
      const gain = budget - spent;
      if (gain > 0) allocatePoints(character.stats, gain, archetype ? archetype.key : null);
      character.statPointsSpent = Math.max(spent, budget);
      applyDerived(character);
    }
    return character;
  }

  function allocateLevelPoints(character, archetypeKey) {
    return allocatePoints(character.stats, LEVEL_POINTS, archetypeKey || (character.archetype && character.archetype.key));
  }

  // ---- normalisation / migration --------------------------------------------------------
  function isLegacyStats(stats) {
    if (!stats || typeof stats !== "object") return false;
    // `hp` existed in the old schema as current HP, so it cannot identify the format.
    const newKeys = SPENDABLE_KEYS.filter((key) => key !== "hp" && hasOwn(stats, key));
    return newKeys.length === 0 && (hasOwn(stats, "strength") || hasOwn(stats, "personalCombat") ||
      hasOwn(stats, "war") || hasOwn(stats, "intelligence") || hasOwn(stats, "diplomacy") ||
      hasOwn(stats, "intrigue") || hasOwn(stats, "stamina") || hasOwn(stats, "mana"));
  }

  function pickLegacy(source, keys, fallback) {
    for (const key of keys) {
      const value = Number(source[key]);
      if (Number.isFinite(value)) return value;
    }
    return fallback;
  }

  function normaliseHidden(character, npc) {
    const source = character.hiddenStats && typeof character.hiddenStats === "object" ? character.hiddenStats : {};
    const hidden = {};
    for (const def of HIDDEN) {
      if (def.npcOnly && !npc) continue;
      const raw = source[def.key];
      const value = Number(raw);
      hidden[def.key] = clampInt(Number.isFinite(value) ? value : def.default, def.min, def.max);
    }
    character.hiddenStats = hidden;
    return character;
  }

  function normaliseSkills(character) {
    const source = character.skills && typeof character.skills === "object" ? character.skills : {};
    const skills = {};
    for (const def of SKILLS) {
      const value = Number(source[def.key]);
      skills[def.key] = clampInt(Number.isFinite(value) ? value : 0, 0, SKILL_MAX);
    }
    character.skills = skills;
    return character;
  }

  function normalise(character, options = {}) {
    if (!character || typeof character !== "object") return null;
    const npc = !!options.npc;
    const race = raceFor(character.race);
    character.race = race.key;

    const source = character.stats && typeof character.stats === "object" ? character.stats : null;
    const legacy = isLegacyStats(source);
    const stats = startingStats(race.key);

    if (source && !legacy) {
      for (const def of SPENDABLE) {
        const raw = Number(source[def.key]);
        stats[def.key] = clampInt(Number.isFinite(raw) ? raw : stats[def.key], def.min, def.max);
      }
    } else if (legacy) {
      stats.str = clampInt(pickLegacy(source, ["strength", "personalCombat", "war"], stats.str), 1, 100);
      stats.int = clampInt(pickLegacy(source, ["intelligence", "moneyManagement"], stats.int), 1, 100);
      stats.cun = clampInt(pickLegacy(source, ["intrigue"], stats.cun), 1, 100);
      stats.cha = clampInt(pickLegacy(source, ["diplomacy"], stats.cha), 1, 100);
    }
    character.stats = stats;

    character.level = levelValue(character.level);
    const archetype = character.archetype && ARCHETYPE_BY_KEY.has(character.archetype.key)
      ? character.archetype.key
      : (npc ? DEFAULT_ARCHETYPE : null);
    if (archetype) {
      const def = archetypeFor(archetype);
      character.archetype = { key: def.key, label: def.label };
    }

    const budget = levelBudget(character.level);
    if (legacy) {
      const gain = Math.max(0, budget - Math.max(0, Math.round(Number(character.statPointsSpent) || 0)));
      if (gain > 0) allocatePoints(stats, gain, archetype);
      character.statPointsSpent = budget;
    } else if (!Number.isFinite(Number(character.statPointsSpent))) {
      // A current-format save already carries its allocation in the stats.
      character.statPointsSpent = budget;
    } else {
      character.statPointsSpent = clampInt(character.statPointsSpent, 0, 100000);
    }

    const legacyArmor = source && Number.isFinite(Number(source.armor)) ? Number(source.armor) : NaN;
    const storedArmor = Number(character.equippedArmor);
    let equippedRaw;
    if (options.equippedArmor !== undefined) equippedRaw = Number(options.equippedArmor);
    else if (legacy && Number.isFinite(legacyArmor)) equippedRaw = legacyArmor;
    else if (Number.isFinite(storedArmor)) equippedRaw = storedArmor;
    else equippedRaw = Number.isFinite(legacyArmor) ? legacyArmor : 0;
    character.equippedArmor = Math.max(0, Math.round(Number.isFinite(equippedRaw) ? equippedRaw : 0));

    applyDerived(character);

    const hpRaw = source && Number.isFinite(Number(source.hpCurrent)) ? Number(source.hpCurrent)
      : legacy && source && Number.isFinite(Number(source.hp)) ? Number(source.hp)
        : character.stats.hpMax;
    character.stats.hpCurrent = clampInt(hpRaw, 0, character.stats.hpMax);

    normaliseSkills(character);
    if (legacy && npc && archetype) {
      const seedSkills = startingSkills(archetype);
      for (const def of SKILLS) if (character.skills[def.key] === 0) character.skills[def.key] = seedSkills[def.key];
    }
    normaliseHidden(character, npc);
    return character;
  }

  function hiddenValue(character, key) {
    const def = HIDDEN_BY_KEY.get(key);
    if (!def || !character || !character.hiddenStats) return 0;
    return clampInt(character.hiddenStats[key], def.min, def.max);
  }

  const CharacterStats = {
    settings: { hpPerPoint: HP_PER_POINT, levelStatPoints: LEVEL_POINTS, skillMax: SKILL_MAX, xpMaxLevel: XP_MAX_LEVEL, xpBase: XP_BASE, xpExponent: XP_EXPONENT },
    statDefs: STATS,
    spendableDefs: SPENDABLE,
    derivedDefs: DERIVED,
    resourceDefs: RESOURCES,
    spendableKeys: SPENDABLE_KEYS.slice(),
    hiddenDefs: HIDDEN,
    skills: SKILLS,
    skillTiers: TIERS,
    races: RACES,
    archetypes: ARCHETYPES,
    raceFor,
    archetypeFor,
    createBase,
    startingStats,
    startingSkills,
    hiddenStatsFor,
    maxHpFor,
    armorFor,
    applyDerived,
    applyEquipmentArmor,
    skillTier,
    skillTierLabel,
    skillEntries,
    diminishingGain,
    addSkillPoints,
    skillPractice,
    levelValue,
    levelBudget,
    ranks: RANKS,
    rankFor,
    rankMultiplier,
    xpToNext,
    xpForKill,
    baseXpFor,
    baseDodgeFor,
    archetypeWeights,
    allocatePoints,
    allocateLevelPoints,
    levelCharacter,
    isLegacyStats,
    normalise,
    hiddenValue
  };

  global.CharacterStats = CharacterStats;
})(typeof window !== "undefined" ? window : globalThis);
