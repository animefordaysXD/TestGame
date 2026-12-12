/* Shared weighted behavioral-tendency builder.
   Occupation, stat archetype, personality traits and behavior axes each contribute; the
   result is a 0..1 map. It never replaces the stat archetype or personality record. */
(function (root) {
  "use strict";
  const D = root.CharacterBehaviorData || {};
  const SET = D.settings || {};
  const ARCHETYPES = Array.isArray(D.archetypes) ? D.archetypes.map((entry) => entry.key) : [];
  const OCCUPATION_MAP = D.occupationMap && typeof D.occupationMap === "object" ? D.occupationMap : {};
  const OCCUPATION_WEIGHTS = D.occupationWeights && typeof D.occupationWeights === "object" ? D.occupationWeights : {};
  const ARCHETYPE_WEIGHTS = D.archetypeWeights && typeof D.archetypeWeights === "object" ? D.archetypeWeights : {};
  const TRAIT_WEIGHTS = D.traitWeights && typeof D.traitWeights === "object" ? D.traitWeights : {};
  const AXIS_WEIGHTS = D.axisWeights && typeof D.axisWeights === "object" ? D.axisWeights : {};
  const JITTER = Math.max(0, Number(SET.jitter) || 0);
  const MIN = Math.max(0, Number(SET.minimum) || 0);
  const ROUND = Math.max(0, Math.round(Number(SET.rounding) || 2));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const round = (n) => Math.round(n * Math.pow(10, ROUND)) / Math.pow(10, ROUND);

  function empty() {
    const out = {};
    for (const key of ARCHETYPES) out[key] = 0;
    return out;
  }

  function add(target, source, factor = 1) {
    if (!source || typeof source !== "object") return target;
    for (const [key, value] of Object.entries(source)) {
      if (!(key in target)) continue;
      const n = Number(value);
      if (Number.isFinite(n)) target[key] += n * factor;
    }
    return target;
  }

  function occupationFor(role, archetype, explicit) {
    const given = text(explicit);
    if (given) return given.toLowerCase();
    const roleText = text(role);
    if (roleText && OCCUPATION_MAP[roleText]) return OCCUPATION_MAP[roleText];
    const lower = roleText.toLowerCase();
    if (OCCUPATION_WEIGHTS[lower]) return lower;
    const archetypeKey = text(archetype && archetype.key ? archetype.key : archetype).toLowerCase();
    if (OCCUPATION_WEIGHTS[archetypeKey]) return archetypeKey;
    return "default";
  }

  function weightsFor(character = {}, rng = null) {
    const weights = empty();
    const occupation = occupationFor(character.role || character.title, character.archetype, character.occupation);
    add(weights, OCCUPATION_WEIGHTS[occupation] || OCCUPATION_WEIGHTS.default);
    const archetypeKey = text(character.archetype && character.archetype.key ? character.archetype.key : character.archetype).toLowerCase();
    add(weights, ARCHETYPE_WEIGHTS[archetypeKey]);
    const traits = Array.isArray(character.traits) ? character.traits : [];
    for (const trait of traits) add(weights, TRAIT_WEIGHTS[text(trait).toLowerCase()]);
    const behavior = character.behavior && typeof character.behavior === "object" ? character.behavior : {};
    for (const [axis, rule] of Object.entries(AXIS_WEIGHTS)) {
      const value = Number(behavior[axis]);
      if (!Number.isFinite(value)) continue;
      if (Number.isFinite(Number(rule.high)) && value >= Number(rule.high)) add(weights, rule.weights);
      if (Number.isFinite(Number(rule.low)) && value <= Number(rule.low)) add(weights, rule.lowWeights);
    }
    for (const key of ARCHETYPES) {
      let value = clamp(weights[key], 0, 1);
      if (rng && JITTER > 0) value = clamp(value + (rng.next() * 2 - 1) * JITTER, 0, 1);
      weights[key] = round(value);
    }
    // Keep at least a faint tendency so unusual combinations remain playable.
    if (!Object.values(weights).some((value) => value >= MIN)) weights[ARCHETYPES[0] || "friendly"] = MIN;
    return weights;
  }

  function value(weights, key) {
    const n = Number(weights && weights[text(key)]);
    return Number.isFinite(n) ? clamp(n, 0, 1) : 0;
  }

  function top(weights, count = 3) {
    return Object.entries(weights || {})
      .map(([key, weight]) => ({ key, weight: Number(weight) || 0 }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, Math.max(1, count));
  }

  function labelFor(weights) {
    return top(weights, 2).map((entry) => entry.key).join(" / ");
  }

  root.CharacterBehavior = {
    archetypes: ARCHETYPES.slice(),
    occupationMap: { ...OCCUPATION_MAP },
    occupationFor,
    weightsFor,
    value,
    top,
    labelFor
  };
})(typeof window !== "undefined" ? window : globalThis);
