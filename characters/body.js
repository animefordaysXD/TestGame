/* Shared body/health helper — creates and normalises a creature-specific anatomy.
   Adds per-part HP, hit weights, called-shot accuracy, natural armor, blood, statuses,
   injuries and capture/kill estimates. No state, no events and no DOM; the character
   modules and combat module use it. Anatomy content lives in characters/bodyData.js. */
(function (root) {
  "use strict";
  const D = root.CharacterBodyData;
  if (!D || !D.anatomies)
    throw new Error("characters/bodyData.js must define CharacterBodyData.anatomies");
  if (!Array.isArray(D.parts)) D.parts = D.anatomies[D.defaultAnatomy || "human"].parts;
  if (!Array.isArray(D.parts) || !D.parts.length)
    throw new Error("characters/bodyData.js must define a human anatomy");

  const DEFAULT_STATUS = typeof D.defaultStatus === "string" && D.defaultStatus ? D.defaultStatus : "intact";
  const DEFAULT_ANATOMY = typeof D.defaultAnatomy === "string" && D.defaultAnatomy ? D.defaultAnatomy : "human";
  const ANATOMIES = D.anatomies && typeof D.anatomies === "object" ? D.anatomies : { human: { parts: D.parts } };
  const SPECIES = D.speciesAnatomies && typeof D.speciesAnatomies === "object" ? D.speciesAnatomies : {};
  const isObj = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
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
  const LOST_STATUSES = new Set(["lost", "severed", "missing", "destroyed"]);

  function anatomyParts(key) {
    const anatomy = ANATOMIES[key] || ANATOMIES[DEFAULT_ANATOMY] || ANATOMIES.human;
    const base = anatomy && anatomy.extends && ANATOMIES[anatomy.extends]
      ? anatomyParts(anatomy.extends)
      : [];
    const overrides = new Map((Array.isArray(anatomy && anatomy.parts) ? anatomy.parts : []).map((part) => [part.key, part]));
    const merged = new Map(base.map((part) => [part.key, { ...part }]));
    for (const [partKey, part] of overrides) {
      merged.set(partKey, { ...(merged.get(partKey) || {}), ...part });
    }
    return [...merged.values()];
  }

  function anatomyFor(species) {
    const key = String(species || "").trim();
    const mapped = SPECIES[key] || key;
    return ANATOMIES[mapped] ? mapped : DEFAULT_ANATOMY;
  }

  const makePart = (def, saved) => {
    const hpMax = Math.max(1, int(def.hpMax, 20));
    const part = {
      key: def.key,
      label: def.label || def.key,
      kind: def.kind || "part",
      side: def.side || "center",
      parent: def.parent ?? null,
      vital: !!def.vital,
      status: DEFAULT_STATUS,
      hpMax,
      hp: hpMax,
      lost: false,
      permanent: false,
      hitWeight: Math.max(0, num(def.hitWeight, 1)),
      accuracy: clamp(num(def.accuracy, 1), 0.05, 1),
      armor: Math.max(0, int(def.armor, 0)),
      disabled: typeof def.disabled === "string" ? def.disabled : ""
    };
    if (isObj(saved)) {
      for (const key of Object.keys(saved)) {
        if (["status", "hp", "hpMax", "lost", "permanent", "hitWeight", "accuracy", "armor", "disabled"].includes(key)) continue;
        if (!(key in part)) part[key] = copy(saved[key]);
      }
      if (typeof saved.status === "string" && saved.status.trim()) part.status = saved.status.trim();
      if (Number.isFinite(Number(saved.hpMax))) part.hpMax = Math.max(1, int(saved.hpMax, part.hpMax));
      if (Number.isFinite(Number(saved.hp))) part.hp = clamp(int(saved.hp, part.hpMax), 0, part.hpMax);
      part.lost = saved.lost === true || LOST_STATUSES.has(part.status);
      part.permanent = saved.permanent === true;
      if (Number.isFinite(Number(saved.hitWeight))) part.hitWeight = Math.max(0, num(saved.hitWeight, part.hitWeight));
      if (Number.isFinite(Number(saved.accuracy))) part.accuracy = clamp(num(saved.accuracy, part.accuracy), 0.05, 1);
      if (Number.isFinite(Number(saved.armor))) part.armor = Math.max(0, int(saved.armor, part.armor));
      if (typeof saved.disabled === "string") part.disabled = saved.disabled;
      if (part.lost) {
        part.hp = 0;
        part.status = part.permanent ? "severed" : "lost";
      }
      if (!part.lost && part.hp <= 0) {
        part.lost = true;
        part.status = "lost";
      }
    }
    return part;
  };

  const emptyStatuses = () => ({ bleed: null, stun: null, poison: null });

  const normaliseStatuses = (raw) => {
    const statuses = emptyStatuses();
    if (!isObj(raw)) return statuses;
    if (isObj(raw.bleed)) {
      const turns = Math.max(0, int(raw.bleed.turns, 0));
      const damage = Math.max(0, int(raw.bleed.damage, 0));
      if (turns > 0 && damage > 0) statuses.bleed = { turns, damage };
    }
    if (isObj(raw.stun)) {
      const turns = Math.max(0, int(raw.stun.turns, 0));
      if (turns > 0) statuses.stun = { turns };
    }
    if (isObj(raw.poison)) {
      const turns = Math.max(0, int(raw.poison.turns, 0));
      if (turns > 0) statuses.poison = { turns, potency: clamp(num(raw.poison.potency, 0.2), 0, 1) };
    }
    return statuses;
  };

  // Build the full body from the chosen anatomy. Saved parts keep HP/status and unknown
  // fields; missing anatomy parts are restored, so old saves gain a complete body.
  function normalise(body, species) {
    const source = isObj(body) && isObj(body.parts) ? body.parts : {};
    const anatomy = isObj(body) && body.anatomy && ANATOMIES[body.anatomy]
      ? body.anatomy
      : anatomyFor(species || (isObj(body) && body.species));
    const defs = anatomyParts(anatomy);
    const parts = {};
    for (const def of defs) parts[def.key] = makePart(def, source[def.key]);
    for (const key of Object.keys(source)) {
      if (!parts[key] && isObj(source[key])) parts[key] = copy(source[key]);
    }
    const blood = clamp(int(body && body.blood, 100), 0, 100);
    return {
      anatomy,
      parts,
      blood,
      statuses: normaliseStatuses(body && body.statuses)
    };
  }

  const create = (species) => normalise(null, species);

  const partList = (body) => Object.values(normalise(body, body && body.anatomy).parts);
  const partOf = (body, key) => normalise(body).parts[String(key || "")] || null;

  const partsByKind = (body, kinds) => {
    const set = new Set(Array.isArray(kinds) ? kinds : [kinds]);
    return partList(body).filter((part) => set.has(part.kind));
  };

  const missingParts = (body) => partList(body).filter((part) => part.lost).map((part) => part.key);

  const penalties = (body) => {
    const normal = normalise(body, body && body.anatomy);
    const parts = Object.values(normal.parts);
    const armParts = parts.filter((part) => part.kind === "arm" || part.kind === "hand");
    const legParts = parts.filter((part) => part.kind === "leg" || part.kind === "foot");
    const wingParts = parts.filter((part) => part.kind === "wing");
    const limbGroup = (part) => (part.kind === "foot" || part.kind === "hand") && part.parent ? part.parent : part.key;
    const groups = (list) => {
      const map = new Map();
      for (const part of list) {
        const key = limbGroup(part);
        if (!map.has(key)) map.set(key, { key, side: part.side, parts: [] });
        map.get(key).parts.push(part);
      }
      return [...map.values()];
    };
    const armGroups = groups(armParts);
    const legGroups = groups(legParts);
    const wingGroups = groups(wingParts);
    const missing = (list) => list.filter((group) => group.parts.some((part) => part.lost)).length;
    const missingArms = missing(armGroups);
    const missingLegs = missing(legGroups);
    const missingWings = missing(wingGroups);
    const armCount = Math.max(1, armGroups.length);
    const legCount = Math.max(1, legGroups.length);
    const wingCount = Math.max(0, wingGroups.length);
    const deathPart = parts.some((part) => part.lost && part.disabled === "death");
    const incapPart = parts.some((part) => part.lost && part.disabled === "incapacitated");
    const legThreshold = Math.max(1, Math.ceil(legCount / 2));
    return {
      missingArms, missingLegs, missingWings,
      armCount, legCount, wingCount,
      leftArmLost: armGroups.some((group) => group.side === "left" && group.parts.some((part) => part.lost)),
      rightArmLost: armGroups.some((group) => group.side === "right" && group.parts.some((part) => part.lost)),
      leftLegLost: legGroups.some((group) => group.side === "left" && group.parts.some((part) => part.lost)),
      rightLegLost: legGroups.some((group) => group.side === "right" && group.parts.some((part) => part.lost)),
      missChance: clamp(missingArms / armCount * 0.4, 0, 0.5),
      dodgePenalty: clamp(missingLegs / legCount * 0.45, 0, 0.55),
      canMove: missingLegs < legCount,
      canDodge: missingLegs < legCount,
      consecutiveMoveBlocked: missingLegs >= legThreshold,
      canUseTwoHanded: (armCount - missingArms) >= Math.min(2, armCount),
      canUseArm: (side) => !armGroups.some((group) => group.side === side && group.parts.some((part) => part.lost)),
      canFly: wingCount === 0 || missingWings < wingCount,
      balanceLost: parts.some((part) => part.kind === "tail" && part.lost),
      instantDeath: deathPart,
      incapacitated: incapPart
    };
  };

  const healthRatio = (body) => {
    const normal = normalise(body, body && body.anatomy);
    let hp = 0, max = 0;
    for (const part of Object.values(normal.parts)) {
      if (!part || !Number.isFinite(Number(part.hpMax))) continue;
      max += Math.max(0, Number(part.hpMax) || 0);
      hp += Math.max(0, Number(part.hp) || 0);
    }
    return max > 0 ? clamp(hp / max, 0, 1) : 1;
  };

  const captureKillChance = (body) => {
    const normal = normalise(body, body && body.anatomy);
    const pen = penalties(normal);
    const ratio = healthRatio(normal);
    const bloodLoss = (100 - normal.blood) / 100;
    const legRatio = pen.legCount > 0 ? pen.missingLegs / pen.legCount : 0;
    const armRatio = pen.armCount > 0 ? pen.missingArms / pen.armCount : 0;
    const capture = clamp(
      0.05 + legRatio * 0.45 + armRatio * 0.15 + bloodLoss * 0.45 + (1 - ratio) * 0.12,
      0.05, 0.95
    );
    const kill = clamp(
      0.45 + (pen.instantDeath ? 0.5 : 0) + bloodLoss * 0.35 - legRatio * 0.05,
      0.05, 0.98
    );
    return { captureChance: Math.round(capture * 100) / 100, killChance: Math.round(kill * 100) / 100 };
  };

  function damagePart(body, key, amount, options = {}) {
    const normal = normalise(body, body && body.anatomy);
    const part = normal.parts[String(key || "")];
    if (!part) return null;
    const damage = Math.max(0, int(amount, 0));
    if (!damage || part.lost) return { key: part.key, damage: 0, lostNow: false, part };
    part.hp = clamp(part.hp - damage, 0, part.hpMax);
    let lostNow = false;
    if (part.hp <= 0) {
      lostNow = true;
      part.lost = true;
      part.permanent = options.permanent === true;
      part.status = part.permanent ? "severed" : "lost";
    } else if (part.hp <= part.hpMax * 0.5) {
      part.status = "wounded";
    } else if (part.status === DEFAULT_STATUS) {
      part.status = "bruised";
    }
    if (body && isObj(body)) {
      body.parts = normal.parts;
      body.blood = normal.blood;
      body.statuses = normal.statuses;
    }
    return {
      key: part.key, label: part.label, damage, hp: part.hp, hpMax: part.hpMax,
      lostNow, lost: part.lost, permanent: part.permanent, vital: part.vital,
      disabled: part.disabled, status: part.status
    };
  }

  function healPart(body, key, amount, options = {}) {
    const normal = normalise(body, body && body.anatomy);
    const part = normal.parts[String(key || "")];
    if (!part) return null;
    if (part.lost && options.restoreLost !== true) return { key: part.key, healed: 0, part };
    if (part.lost && options.restoreLost === true) {
      part.lost = false;
      part.permanent = false;
      part.hp = Math.min(part.hpMax, Math.max(1, int(amount, 1)));
      part.status = "scarred";
    } else {
      part.hp = clamp(part.hp + Math.max(0, int(amount, 0)), 0, part.hpMax);
      if (part.hp >= part.hpMax) part.status = DEFAULT_STATUS;
      else if (part.status === "lost") part.status = "wounded";
    }
    if (body && isObj(body)) {
      body.parts = normal.parts;
      body.blood = normal.blood;
      body.statuses = normal.statuses;
    }
    return { key: part.key, healed: part.hp, part };
  }

  function applyBlood(body, amount) {
    const normal = normalise(body, body && body.anatomy);
    normal.blood = clamp(normal.blood - Math.max(0, num(amount, 0)), 0, 100);
    if (body && isObj(body)) body.blood = normal.blood;
    return normal.blood;
  }

  function restoreBlood(body, amount = 100) {
    const normal = normalise(body, body && body.anatomy);
    normal.blood = clamp(normal.blood + Math.max(0, num(amount, 0)), 0, 100);
    if (body && isObj(body)) body.blood = normal.blood;
    return normal.blood;
  }

  function addStatus(body, key, data = {}) {
    const normal = normalise(body, body && body.anatomy);
    const name = String(key || "");
    if (name === "bleed") {
      const current = normal.statuses.bleed || { turns: 0, damage: 0 };
      normal.statuses.bleed = {
        turns: Math.max(current.turns, Math.max(0, int(data.turns, 2))),
        damage: Math.max(current.damage, Math.max(1, int(data.damage, 2)))
      };
    } else if (name === "stun") {
      const current = normal.statuses.stun || { turns: 0 };
      normal.statuses.stun = { turns: Math.max(current.turns, Math.max(1, int(data.turns, 1))) };
    } else if (name === "poison") {
      const current = normal.statuses.poison || { turns: 0, potency: 0.2 };
      normal.statuses.poison = {
        turns: Math.max(current.turns, Math.max(1, int(data.turns, 3))),
        potency: Math.max(current.potency, clamp(num(data.potency, 0.2), 0, 1))
      };
    }
    if (body && isObj(body)) body.statuses = normal.statuses;
    return normal.statuses;
  }

  function clearStatus(body, key) {
    const normal = normalise(body, body && body.anatomy);
    const name = String(key || "");
    if (name && normal.statuses[name] !== undefined) normal.statuses[name] = null;
    if (body && isObj(body)) body.statuses = normal.statuses;
    return normal.statuses;
  }

  function tickStatuses(body) {
    const normal = normalise(body, body && body.anatomy);
    const statuses = normal.statuses;
    let bleedDamage = 0;
    let stunned = false;
    if (statuses.bleed) {
      bleedDamage = statuses.bleed.damage;
      statuses.bleed.turns -= 1;
      if (statuses.bleed.turns <= 0) statuses.bleed = null;
    }
    if (statuses.stun) {
      stunned = true;
      statuses.stun.turns -= 1;
      if (statuses.stun.turns <= 0) statuses.stun = null;
    }
    if (statuses.poison) {
      statuses.poison.turns -= 1;
      if (statuses.poison.turns <= 0) statuses.poison = null;
    }
    if (body && isObj(body)) body.statuses = statuses;
    return { bleedDamage, stunned, statuses };
  }

  const statusModifiers = (body) => {
    const normal = normalise(body, body && body.anatomy);
    const poison = normal.statuses.poison;
    return {
      attackMultiplier: poison ? clamp(1 - poison.potency, 0.5, 1) : 1,
      dodgePenalty: poison ? 0.1 : 0,
      healingMultiplier: poison ? 0.5 : 1,
      poisoned: !!poison,
      bleeding: !!normal.statuses.bleed,
      stunned: !!normal.statuses.stun
    };
  };

  function restoreAll(body) {
    const normal = normalise(body, body && body.anatomy);
    for (const part of Object.values(normal.parts)) {
      if (!part || !part.hpMax) continue;
      part.hp = part.hpMax;
      part.lost = false;
      part.permanent = false;
      part.status = DEFAULT_STATUS;
    }
    normal.blood = 100;
    normal.statuses = emptyStatuses();
    if (body && isObj(body)) {
      body.parts = normal.parts;
      body.blood = normal.blood;
      body.statuses = normal.statuses;
    }
    return normal;
  }

  function summary(body) {
    const normal = normalise(body, body && body.anatomy);
    const pen = penalties(normal);
    const chances = captureKillChance(normal);
    const totalWeight = Object.values(normal.parts).reduce((sum, part) => sum + Math.max(0, Number(part.hitWeight) || 0), 0);
    return {
      anatomy: normal.anatomy,
      parts: Object.values(normal.parts).map((part) => ({
        key: part.key, label: part.label, kind: part.kind, side: part.side, vital: part.vital,
        hp: part.hp, hpMax: part.hpMax, lost: part.lost, permanent: part.permanent, status: part.status,
        hitWeight: part.hitWeight, accuracy: part.accuracy, armor: part.armor, disabled: part.disabled,
        hitShare: totalWeight > 0 ? Math.round((part.hitWeight / totalWeight) * 1000) / 10 : 0
      })),
      blood: normal.blood,
      bloodLoss: 100 - normal.blood,
      statuses: copy(normal.statuses),
      missing: missingParts(normal),
      penalties: pen,
      healthRatio: Math.round(healthRatio(normal) * 100) / 100,
      captureChance: chances.captureChance,
      killChance: chances.killChance
    };
  }

  root.CharacterBody = {
    create, normalise, parts: D.parts, defaultStatus: DEFAULT_STATUS,
    anatomies: ANATOMIES, anatomyFor, anatomyParts,
    defs: (() => {
      const all = new Map();
      for (const anatomy of Object.values(ANATOMIES)) {
        for (const part of (anatomy && Array.isArray(anatomy.parts) ? anatomy.parts : [])) {
          if (part && part.key) all.set(part.key, { ...part });
        }
      }
      for (const part of D.parts) all.set(part.key, { ...part });
      return all;
    })(),
    partOf, partList, missingParts, penalties, healthRatio, captureKillChance,
    damagePart, healPart, applyBlood, restoreBlood, addStatus, clearStatus, tickStatuses,
    statusModifiers, restoreAll, summary
  };
})(window);
