/* Combat module v0.3 — turn-based duels between the main character and one NPC.
   The UI sends combatant snapshots in combat:start and an action in combat:action.
   This module owns the combat slice and emits combat:started / combat:damage /
   combat:defended / combat:ended (plus combat:dodged). The mainCharacter and characters
   modules apply combat:damage to their own slices, so the real characters keep the
   resulting HP.

   A snapshot carries str, dex, armor and an optional equipped weapon
   ({ key, name, damage, strength, armorPiercing, rarity, weaponType? }).
   - STR sets melee damage: damage = max(minDamage, str * multiplier) + weapon.damage.
   - A weapon only contributes when the attacker's STR meets weapon.strength; otherwise it
     is "too heavy" and contributes nothing.
   - DEX is a scaling factor, never a flat bonus: the points above `dex.baseline` add crit
     chance and dodge chance, and higher DEX acts first. Starting humans sit at the
     baseline, so they have no crit or dodge until they train DEX.
   - Armor reduces every hit, and Defend doubles that reduction.
   See ENGINE_SPEC.md and combat/README.md. */
(function (global) {
  "use strict";
  const D = global.CombatData;

  if (!D || !Array.isArray(D.actions) || !D.actions.length)
    throw new Error("combat/data.js must define CombatData.actions");

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const ACTIONS = new Map(D.actions.map((action) => [action.id, action]));
  const ATTACK = D.attack || {};
  const BLOCK = D.block || D.defend || {};
  const DEX = D.dex || {};
  const DODGE = D.dodge || {};
  const ATTACK_STAT = ATTACK.stat || "str";
  const ATTACK_MULTIPLIER = Number(ATTACK.multiplier) || 1;
  const MIN_DAMAGE = Math.max(1, Math.round(Number(ATTACK.minDamage) || 1));
  const ARMOR_MULTIPLIER = Math.max(1, Number(BLOCK.armorMultiplier) || 2);
  const DEFAULT_STR = 5;
  const DEFAULT_DEX = 5;
  const DEX_BASE = Math.round(Number(DEX.baseline) || DEFAULT_DEX);
  const CRIT_PER_POINT = Math.max(0, Number(DEX.critPerPoint) || 0);
  const CRIT_CAP = clamp(Number(DEX.critCap) || 0, 0, 100);
  const CRIT_MULTIPLIER = Math.max(1, Number(DEX.critMultiplier) || 1.5);
  const DODGE_PER_POINT = Math.max(0, Number(DEX.dodgePerPoint) || 0);
  const DODGE_CAP = clamp(Number(DEX.dodgeCap) || 0, 0, 100);
  const DODGE_MOVE_BASE = clamp(Number(DODGE.baseChance) || 0, 0, 100);
  const DODGE_MOVE_PER_POINT = Math.max(0, Number(DODGE.dexPerPoint) || 0);
  const DODGE_MOVE_CAP = clamp(Number(DODGE.cap) || 0, 0, 100);
  const SKILLS = (Array.isArray(D.skills) ? D.skills : []).filter((skill) => skill && skill.id);
  const SKILL_BY_ID = new Map(SKILLS.map((skill) => [skill.id, skill]));
  const LOG_LIMIT = Math.max(1, Math.round(Number(D.logLimit) || 20));
  const RANGE = D.range || {};
  const WEAPON_RANGES = RANGE.weaponRanges && typeof RANGE.weaponRanges === "object" ? RANGE.weaponRanges : {};
  const START_DISTANCE = Math.max(1, Math.round(Number(RANGE.startDistance) || 3));
  const MAX_DISTANCE = Math.max(START_DISTANCE, Math.round(Number(RANGE.maxDistance) || 6));
  const UNARMED_RANGE = Math.max(1, Math.round(Number(RANGE.unarmedRange) || 1));
  const DEFAULT_WEAPON_RANGE = Math.max(1, Math.round(Number(RANGE.defaultWeaponRange) || 2));
  const WEAPON_ATTACKS = D.weaponAttacks && typeof D.weaponAttacks === "object" ? D.weaponAttacks : {};
  const EVENTS = (Array.isArray(D.events) ? D.events : []).filter((event) => event && event.id);
  const EVENT_CHANCE = clamp(Number(D.settings && D.settings.randomEventChancePercent) || 0, 0, 100) / 100;
  const B = global.CharacterBody;
  const TARGETING = D.targeting || {};
  const TARGET_PENALTY = TARGETING.calledShotPenalty && typeof TARGETING.calledShotPenalty === "object" ? TARGETING.calledShotPenalty : {};
  const TARGET_PROFILES = TARGETING.profiles && typeof TARGETING.profiles === "object" ? TARGETING.profiles : {};
  const DEFAULT_TARGET = text(TARGETING.playerDefault) || "torso";
  const STATUS_TUNING = D.statuses && typeof D.statuses === "object" ? D.statuses : {};
  const MAX_RETREATS = Math.max(0, Math.round(Number(RANGE.maxRetreats) || 3));
  const BASE_ACCURACY = clamp(Number(D.settings && D.settings.baseAccuracy) || 0.9, 0.2, 1);
  const DEFEAT_POLICIES = D.defeatPolicies && typeof D.defeatPolicies === "object" ? D.defeatPolicies : {};

  const defaults = () => ({
    active: false,
    round: 0,
    turn: null,             // "player" while waiting for the player, otherwise null
    player: null,           // snapshot: { id, name, hp, hpMax, str, dex, armor, weapon }
    enemy: null,
    defending: false,       // set by Block, consumed by the next enemy attack
    dodging: false,         // set by Dodge, consumed by the next enemy attack
    distance: START_DISTANCE,
    maxDistance: MAX_DISTANCE,
    retreatsLeft: MAX_RETREATS,
    maxRetreats: MAX_RETREATS,
    lastPlayerMoveRound: -1,
    targetPart: DEFAULT_TARGET,
    modifiers: {},          // random-event bonuses for the current exchange
    lastEvent: null,
    cooldowns: {},          // player skill/weapon-art id -> rounds until ready
    winnerId: null,
    winnerName: "",
    loserId: null,
    loserName: "",
    subdued: false,         // true when the player calms a tameable beast instead of killing it
    outcome: "",            // kill, knockout, capture or incapacitated
    captureChance: 0,
    killChance: 0,
    startedAtTick: null,
    startedAt: "",
    endedAtTick: null,
    endedAt: "",
    log: []
  });

  function normaliseCombat(state) {
    if (!state || typeof state !== "object") return;
    if (!Number.isFinite(Number(state.distance))) state.distance = START_DISTANCE;
    state.distance = clamp(Math.round(Number(state.distance) || START_DISTANCE), 1, MAX_DISTANCE);
    state.maxDistance = clamp(Math.round(Number(state.maxDistance) || MAX_DISTANCE), 1, MAX_DISTANCE);
    state.maxRetreats = clamp(Math.round(Number(state.maxRetreats) || MAX_RETREATS), 0, MAX_RETREATS);
    state.retreatsLeft = clamp(Math.round(Number(state.retreatsLeft) || state.maxRetreats), 0, state.maxRetreats);
    state.lastPlayerMoveRound = Number.isFinite(Number(state.lastPlayerMoveRound)) ? Math.round(Number(state.lastPlayerMoveRound)) : -1;
    state.targetPart = text(state.targetPart) || DEFAULT_TARGET;
    if (!state.modifiers || typeof state.modifiers !== "object" || Array.isArray(state.modifiers)) state.modifiers = {};
    if (!state.lastEvent || typeof state.lastEvent !== "object") state.lastEvent = null;
    if (!["", "kill", "knockout", "capture", "incapacitated", "subdued"].includes(text(state.outcome))) state.outcome = "";
    state.captureChance = clamp(Number(state.captureChance) || 0, 0, 1);
    state.killChance = clamp(Number(state.killChance) || 0, 0, 1);
    if (!Array.isArray(state.log)) state.log = [];
    if (!state.cooldowns || typeof state.cooldowns !== "object" || Array.isArray(state.cooldowns)) state.cooldowns = {};
  }
  function cleanWeapon(raw) {
    if (!raw || typeof raw !== "object") return null;
    const damage = Math.max(0, Math.round(Number(raw.damage) || 0));
    if (!damage) return null;
    const weaponType = raw.weaponType ? String(raw.weaponType) : "";
    const range = Math.max(1, Math.round(Number(raw.range) || WEAPON_RANGES[weaponType] || DEFAULT_WEAPON_RANGE));
    const damageType = text(raw.damageType) || (weaponType === "mace" ? "blunt" : weaponType === "training" ? "training" : "lethal");
    return {
      key: String(raw.key || ""),
      name: String(raw.name || raw.key || "weapon"),
      damage,
      strength: clamp(Math.round(Number(raw.strength) || 1), 1, 100),
      armorPiercing: clamp(Math.round(Number(raw.armorPiercing) || 0), 0, 100),
      rarity: String(raw.rarity || ""),
      range,
      damageType,
      ...(weaponType ? { weaponType } : {})
    };
  }

  function cleanCombatant(raw, fallbackName) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || "").trim();
    if (!id) return null;

    const hpMax = Math.max(1, Math.round(Number(raw.hpMax) || 1));
    const hpRaw = Number(raw.hp);
    const hp = Number.isFinite(hpRaw) ? clamp(Math.round(hpRaw), 0, hpMax) : hpMax;
    if (hp <= 0) return null;

    // personalCombat is accepted only so old callers keep working during the migration.
    const str = clamp(Math.round(Number(raw.str ?? raw.personalCombat) || DEFAULT_STR), 1, 100);
    const dex = clamp(Math.round(Number(raw.dex) || DEFAULT_DEX), 1, 100);
    const armor = Math.max(0, Math.round(Number(raw.armor) || 0));
    const skills = {};
    if (raw.skills && typeof raw.skills === "object") {
      for (const key of Object.keys(raw.skills)) skills[key] = clamp(Math.round(Number(raw.skills[key]) || 0), 0, 100);
    }
    const items = {};
    if (raw.items && typeof raw.items === "object") {
      for (const key of Object.keys(raw.items)) {
        const count = Math.max(0, Math.round(Number(raw.items[key]) || 0));
        if (count) items[key] = count;
      }
    }
    const armorByPart = {};
    if (raw.armorByPart && typeof raw.armorByPart === "object") {
      for (const [part, value] of Object.entries(raw.armorByPart)) {
        const amount = Math.max(0, Math.round(Number(value) || 0));
        if (amount) armorByPart[part] = amount;
      }
    }
    return {
      id, name: String(raw.name || fallbackName || id), hp, hpMax, str, dex, armor,
      armorByPart,
      encumbrance: raw.encumbrance && typeof raw.encumbrance === "object" ? {
        total: Math.max(0, Number(raw.encumbrance.total) || 0),
        capacity: Math.max(1, Number(raw.encumbrance.capacity) || 1),
        ratio: Math.max(0, Number(raw.encumbrance.ratio) || 0),
        dodgePenalty: clamp(Number(raw.encumbrance.dodgePenalty) || 0, 0, 0.5),
        movePenalty: clamp(Number(raw.encumbrance.movePenalty) || 0, 0, 1)
      } : { total: 0, capacity: 1, ratio: 0, dodgePenalty: 0, movePenalty: 0 },
      survival: raw.survival && typeof raw.survival === "object" ? {
        attackMultiplier: clamp(Number(raw.survival.attackMultiplier) || 1, 0.5, 1.2),
        dodgeBonus: clamp(Number(raw.survival.dodgeBonus) || 0, -0.3, 0.1),
        movePenalty: clamp(Number(raw.survival.movePenalty) || 0, 0, 1),
        label: String(raw.survival.label || "")
      } : { attackMultiplier: 1, dodgeBonus: 0, movePenalty: 0, label: "" },
      baseDodge: clamp(Math.round(Number(raw.baseDodge) || 0), 0, 60),
      race: String(raw.race || ""),
      species: String(raw.species || raw.race || ""),
      nature: String(raw.nature || ""),
      archetype: String(raw.archetype || ""),
      role: String(raw.role || ""),
      traits: Array.isArray(raw.traits) ? raw.traits.map((trait) => String(trait)) : [],
      behavior: raw.behavior && typeof raw.behavior === "object" ? { ...raw.behavior } : null,
      tameable: raw.tameable === true,
      tameDifficulty: Math.max(0, Math.round(Number(raw.tameDifficulty) || 0)),
      venom: raw.venom === true,
      body: B && typeof B.normalise === "function" ? B.normalise(raw.body, raw.species || raw.race) : null,
      skills, items,
      weapon: cleanWeapon(raw.weapon)
    };
  }

  // A weapon only works when its owner is strong enough to swing it.
  const weaponInHand = (combatant) =>
    combatant.weapon && combatant.str >= combatant.weapon.strength ? combatant.weapon : null;

  const weaponRange = (combatant) => {
    const weapon = combatant && combatant.weapon;
    return weapon ? Math.max(1, Math.round(Number(weapon.range) || DEFAULT_WEAPON_RANGE)) : UNARMED_RANGE;
  };
  const inReach = (combatant, distance) => distance <= weaponRange(combatant);
  const weaponTypeOf = (combatant) => (combatant && combatant.weapon && combatant.weapon.weaponType) || "unarmed";
  const attacksFor = (combatant) => {
    const list = WEAPON_ATTACKS[weaponTypeOf(combatant)] || WEAPON_ATTACKS.unarmed || [];
    return list.map((attack) => ({
      ...attack,
      range: Math.max(1, Math.round(Number(attack.range) || weaponRange(combatant)))
    }));
  };

  function usableSkills(combatant, cooldowns = {}) {
    if (!combatant) return [];
    return SKILLS.filter((skill) => {
      const value = Number(combatant.skills && combatant.skills[skill.skill]);
      return Number.isFinite(value) && value >= Number(skill.minSkill || 0) && (Number(cooldowns[skill.id]) || 0) <= 0;
    });
  }

  function usableItems(combatant) {
    if (!combatant || !combatant.items) return [];
    return Object.keys(combatant.items).map((key) => ({ key, count: combatant.items[key] }));
  }

  function usableAttacks(combatant, cooldowns = {}) {
    return attacksFor(combatant).filter((attack) => (Number(cooldowns[attack.id]) || 0) <= 0);
  }

  const critChance = (dex) => clamp((dex - DEX_BASE) * CRIT_PER_POINT, 0, CRIT_CAP) / 100;
  const dodgeChance = (dex, baseDodge = 0) => clamp((Number(baseDodge) || 0) + (dex - DEX_BASE) * DODGE_PER_POINT, 0, 75) / 100;
  const dodgeMoveChance = (combatant) =>
    clamp(DODGE_MOVE_BASE + Math.max(0, (Number(combatant && combatant.dex) || DEFAULT_DEX) - DEX_BASE) * DODGE_MOVE_PER_POINT, 0, DODGE_MOVE_CAP) / 100;

  const bodyPenalties = (combatant) => {
    if (!B || typeof B.penalties !== "function" || !combatant || !combatant.body) {
      return { missChance: 0, dodgePenalty: 0, canMove: true, canDodge: true, canUseTwoHanded: true, instantDeath: false, missingArms: 0, missingLegs: 0 };
    }
    return B.penalties(combatant.body);
  };

  const statusModifiers = (combatant) => {
    if (!B || typeof B.statusModifiers !== "function" || !combatant || !combatant.body)
      return { attackMultiplier: 1, dodgePenalty: 0, healingMultiplier: 1 };
    return B.statusModifiers(combatant.body);
  };

  const bodyPart = (combatant, key) => combatant && combatant.body && combatant.body.parts
    ? combatant.body.parts[String(key || "")] || null : null;
  const partArmor = (combatant, part) => {
    const natural = bodyPart(combatant, part);
    const bodyArmor = natural ? Math.max(0, Number(natural.armor) || 0) : 0;
    const gear = combatant && combatant.armorByPart ? Math.max(0, Number(combatant.armorByPart[part]) || 0) : 0;
    const armor = bodyArmor + gear;
    if (armor > 0) return armor;
    // Backward compatibility for old callers that only send a single armor total. When the
    // snapshot carries per-part armor, an unarmored part stays unarmored.
    const hasPartArmor = !!(combatant && combatant.armorByPart && Object.keys(combatant.armorByPart).length);
    return hasPartArmor ? 0 : Math.max(0, Number(combatant && combatant.armor) || 0);
  };
  const partAccuracy = (combatant, part) => {
    const def = bodyPart(combatant, part);
    if (def && Number.isFinite(Number(def.accuracy))) return clamp(Number(def.accuracy), 0.05, 1);
    return clamp(1 - (Number(TARGET_PENALTY[part]) || 0) / 100, 0.05, 1);
  };
  const baseAttackAccuracy = (combatant) => {
    const survival = combatant && combatant.survival ? combatant.survival : {};
    const enc = combatant && combatant.encumbrance ? combatant.encumbrance : {};
    return clamp(BASE_ACCURACY * (Number(survival.attackMultiplier) || 1) * (1 - (Number(enc.dodgePenalty) || 0) * 0.4), 0.35, 1);
  };
  const accuracyFor = (attacker, defender, part) =>
    clamp(baseAttackAccuracy(attacker) * partAccuracy(defender, part), 0.05, 1);
  const dodgeFor = (defender) => {
    const pen = bodyPenalties(defender);
    const status = statusModifiers(defender);
    const enc = defender && defender.encumbrance ? defender.encumbrance : {};
    const survival = defender && defender.survival ? defender.survival : {};
    return clamp(
      dodgeChance(defender.dex, defender.baseDodge)
      + pen.dodgePenalty
      + status.dodgePenalty
      + (Number(enc.dodgePenalty) || 0)
      + (Number(survival.dodgeBonus) || 0),
      0, 0.95
    );
  };
  const hitChanceFor = (attacker, defender, part) => {
    const attackerPen = bodyPenalties(attacker);
    return clamp(accuracyFor(attacker, defender, part) - dodgeFor(defender) - attackerPen.missChance, 0.03, 0.97);
  };

  function attackDamage(attacker) {
    const stat = Number(attacker[ATTACK_STAT]);
    const weapon = weaponInHand(attacker);
    const personal = Math.round((Number.isFinite(stat) ? stat : 1) * ATTACK_MULTIPLIER);
    return Math.max(MIN_DAMAGE, personal + (weapon ? weapon.damage : 0));
  }

  // Resolve one hit: called-shot/missing-limb miss, dodge, crit, base damage, armor and loss.
  function resolveHit(attacker, defender, defending, random, options = {}) {
    const targetPart = text(options.targetPart) || DEFAULT_TARGET;
    const attackerPen = bodyPenalties(attacker);
    const attackStatus = statusModifiers(attacker);
    const accuracy = accuracyFor(attacker, defender, targetPart);
    const missChance = clamp(1 - accuracy + attackerPen.missChance, 0, 0.95);
    if (missChance > 0 && random() < missChance) {
      return {
        missed: true, dodged: false, crit: false, base: 0, amount: 0, reduction: 0,
        armor: partArmor(defender, targetPart), effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
        weapon: weaponInHand(attacker), weaponDamage: 0,
        tooHeavy: !!attacker.weapon && !weaponInHand(attacker),
        dodgeChance: 0, critChance: 0, part: targetPart, missChance
      };
    }
    const dodge = clamp(dodgeFor(defender) + (Number(options.dodgeBonus) || 0) / 100, 0, 0.95);
    if (dodge > 0 && random() < dodge) {
      return {
        dodged: true, missed: false, crit: false, base: 0, amount: 0, reduction: 0,
        armor: partArmor(defender, targetPart), effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
        weapon: weaponInHand(attacker), weaponDamage: 0,
        tooHeavy: !!attacker.weapon && !weaponInHand(attacker),
        dodgeChance: dodge, critChance: critChance(attacker.dex), part: targetPart, missChance
      };
    }

    const weapon = weaponInHand(attacker);
    const survivalAttack = attacker.survival && Number.isFinite(Number(attacker.survival.attackMultiplier))
      ? Number(attacker.survival.attackMultiplier) : 1;
    const rawBase = Math.max(MIN_DAMAGE, Math.round((attackDamage(attacker) + (Number(options.attackBonus) || 0)) * attackStatus.attackMultiplier * survivalAttack));
    const crit = critChance(attacker.dex);
    const critical = crit > 0 && random() < crit;
    const base = critical ? Math.round(rawBase * CRIT_MULTIPLIER) : rawBase;

    const armor = partArmor(defender, targetPart);
    const armorPiercing = weapon ? weapon.armorPiercing : 0;
    const effectiveArmor = Math.max(0, Math.round(armor * (100 - armorPiercing) / 100));
    const armorMultiplier = defending ? ARMOR_MULTIPLIER : 1;
    const reduction = Math.min(base, Math.round(effectiveArmor * armorMultiplier));
    return {
      dodged: false,
      missed: false,
      crit: critical,
      base,
      amount: Math.max(0, base - reduction),
      reduction,
      armor,
      effectiveArmor,
      armorPiercing,
      armorMultiplier,
      weapon,
      weaponDamage: weapon ? weapon.damage : 0,
      tooHeavy: !!attacker.weapon && !weapon,
      dodgeChance: dodge,
      critChance: crit,
      part: targetPart,
      missChance
    };
  }

  function pushLog(state, line) {
    state.log.push(String(line));
    if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
  }

  function tickCooldowns(state) {
    if (!state.cooldowns || typeof state.cooldowns !== "object") return;
    for (const key of Object.keys(state.cooldowns)) {
      state.cooldowns[key] = Math.max(0, (Number(state.cooldowns[key]) || 0) - 1);
      if (!state.cooldowns[key]) delete state.cooldowns[key];
    }
  }

  function createCombatModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.combat;   // never cache: load() replaces state

    // The winner's intent decides what happens to a defeated character. Archetype supplies
    // the default policy; traits and behavior axes can override it, so a kind guard still
    // captures while a cruel guard may kill, and a merciful bandit may knock the player out.
    const chooseDefeatOutcome = (winner, context = {}) => {
      if (!winner) return "kill";
      const traits = Array.isArray(winner.traits) ? winner.traits.map((trait) => String(trait).toLowerCase()) : [];
      const behavior = winner.behavior && typeof winner.behavior === "object" ? winner.behavior : {};
      const aggression = Number(behavior.aggression);
      const generosity = Number(behavior.generosity);
      const cruel = traits.includes("cruel") || (Number.isFinite(aggression) && aggression >= 90 && Number.isFinite(generosity) && generosity <= 20);
      const merciful = context.merciful === true || traits.includes("kind") || traits.includes("merciful")
        || (Number.isFinite(generosity) && generosity >= 70 && Number.isFinite(aggression) && aggression <= 30);
      if (winner.nature === "beast") return "kill";
      const archetype = text(winner.archetype && winner.archetype.key ? winner.archetype.key : winner.archetype);
      const policy = DEFEAT_POLICIES[archetype] || DEFEAT_POLICIES.default || "kill";
      const safe = ["kill", "knockout", "capture", "incapacitated"].includes(policy) ? policy : "kill";
      if (safe === "capture") return cruel ? "kill" : "capture";
      if (safe === "knockout") return cruel ? "kill" : "knockout";
      if (safe === "incapacitated") return "incapacitated";
      return merciful ? "knockout" : "kill";
    };

    const finish = (winner, depth) => {
      const s = S();
      const playerWon = winner === "player";
      s.active = false;
      s.turn = null;
      s.defending = false;
      s.dodging = false;
      s.winnerId = playerWon ? s.player.id : s.enemy.id;
      s.winnerName = playerWon ? s.player.name : s.enemy.name;
      s.loserId = playerWon ? s.enemy.id : s.player.id;
      s.loserName = playerWon ? s.enemy.name : s.player.name;
      s.subdued = false;
      s.modifiers = {};
      s.lastEvent = null;
      s.endedAtTick = engine.now.tick;
      s.endedAt = engine.now.text;

      const loser = playerWon ? s.enemy : s.player;
      const winnerCombatant = playerWon ? s.player : s.enemy;
      const damageType = winnerCombatant.weapon ? winnerCombatant.weapon.damageType : "lethal";
      const chances = B && loser.body ? B.captureKillChance(loser.body) : { captureChance: 0, killChance: 1 };
      const instantDeath = B && loser.body ? B.penalties(loser.body).instantDeath : false;
      let outcome = "kill";
      if (playerWon) {
        const traits = Array.isArray(loser.traits) ? loser.traits.map((trait) => String(trait).toLowerCase()) : [];
        const behavior = loser.behavior && typeof loser.behavior === "object" ? loser.behavior : {};
        const merciful = traits.includes("kind") || traits.includes("merciful")
          || (Number(behavior.generosity) >= 70 && Number(behavior.aggression) <= 30);
        if (instantDeath) outcome = "kill";
        else if (damageType === "training") outcome = "incapacitated";
        else if (damageType === "blunt") outcome = "knockout";
        else if (merciful) outcome = "knockout";
        else if (loser.nature !== "beast" && random() < chances.captureChance) outcome = "capture";
      } else {
        const crime = engine.modules.get("crime");
        outcome = chooseDefeatOutcome(winnerCombatant, {
          crimeKnown: !!(crime && typeof crime.authoritiesAware === "function" && crime.authoritiesAware())
        });
      }
      s.outcome = outcome;
      s.captureChance = chances.captureChance;
      s.killChance = chances.killChance;
      const outcomeText = outcome === "knockout" ? "is knocked out"
        : outcome === "capture" ? "is captured"
          : outcome === "incapacitated" ? "is incapacitated"
            : outcome === "kill" ? "is killed"
              : "is defeated";
      const line = `${s.loserName} ${outcomeText}. ${s.winnerName} wins after ${s.round} round${s.round === 1 ? "" : "s"}.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:ended",
        text: line,
        data: {
          winnerId: s.winnerId, winnerName: s.winnerName,
          loserId: s.loserId, loserName: s.loserName, rounds: s.round,
          outcome, damageType, captureChance: chances.captureChance, killChance: chances.killChance,
          initiative: s.initiative || "",
          body: B && loser.body && B.summary ? B.summary(loser.body) : null
        }
      }, depth);
      if (!playerWon) {
        const main = engine.modules.get("mainCharacter");
        if (main && typeof main.setDefeat === "function") {
          main.setDefeat(outcome, { cause: s.enemy.name, captor: s.enemy.name, site: "" }, depth + 1);
        }
      }
    };

    // A tameable beast can yield instead of dying. This ends the duel with a subdued result
    // so bestiary loot and kill XP do not fire.
    const subdue = (depth = 0) => {
      const s = S();
      if (!s.active || !s.player || !s.enemy) return null;
      s.active = false;
      s.turn = null;
      s.defending = false;
      s.dodging = false;
      s.subdued = true;
      s.outcome = "subdued";
      s.winnerId = s.player.id;
      s.winnerName = s.player.name;
      s.loserId = s.enemy.id;
      s.loserName = s.enemy.name;
      s.modifiers = {};
      s.lastEvent = null;
      s.endedAtTick = engine.now.tick;
      s.endedAt = engine.now.text;
      const line = `${s.enemy.name} is calmed and yields to ${s.player.name}.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:ended",
        text: line,
        data: {
          winnerId: s.winnerId, winnerName: s.winnerName,
          loserId: s.loserId, loserName: s.loserName,
          rounds: s.round, subdued: true, outcome: "subdued",
          body: B && s.enemy.body && B.summary ? B.summary(s.enemy.body) : null
        }
      }, depth);
      return s;
    };

    const partLabel = (key) => {
      const def = B && B.defs ? B.defs.get(key) : null;
      return def ? def.label.toLowerCase() : text(key) || "body";
    };

    const damageText = (attacker, defender, hit, after, hpMax) => {
      if (hit.missed) return `${attacker.name} misses ${defender.name}'s ${partLabel(hit.part)}.`;
      if (hit.dodged) return `${defender.name} dodges ${attacker.name}'s attack.`;
      const weapon = hit.weapon && !hit.skill ? ` with ${hit.weapon.name}` : "";
      const crit = hit.crit ? " Critical hit!" : "";
      const blocked = hit.reduction ? ` (${hit.reduction} blocked by armor)` : "";
      const heavy = hit.tooHeavy
        ? ` — ${attacker.name}'s ${attacker.weapon.name} is too heavy (STR ${attacker.str}/${attacker.weapon.strength})`
        : "";
      const part = hit.part ? ` to the ${partLabel(hit.part)}` : "";
      const verb = hit.skill ? `uses ${hit.skill.name} on ${defender.name}` : `attacks ${defender.name}${weapon}`;
      return `${attacker.name} ${verb}${part} for ${hit.amount} damage${crit}${blocked} (${after}/${hpMax} HP)${heavy}.`;
    };

    const damageData = (attacker, defender, hit, before, after, defended) => ({
      action: hit.skill ? "skill" : (hit.item ? "item" : "attack"),
      sourceId: attacker.id, sourceName: attacker.name,
      targetId: defender.id, targetName: defender.name,
      amount: hit.amount, base: hit.base, hpBefore: before, hpAfter: after, hpMax: defender.hpMax,
      defended,
      dodged: !!hit.dodged, missed: !!hit.missed, crit: !!hit.crit, dodgeMove: !!hit.dodgeMove,
      part: hit.part || "",
      partAmount: hit.bodyInfo ? hit.bodyInfo.partAmount : 0,
      bloodLoss: hit.bodyInfo ? hit.bodyInfo.bloodLoss : 0,
      permanent: !!(hit.bodyInfo && hit.bodyInfo.permanent),
      status: hit.bodyInfo ? hit.bodyInfo.status : null,
      statusData: hit.bodyInfo ? hit.bodyInfo.statusData : null,
      missChance: hit.missChance || 0,
      body: hit.bodyInfo ? { ...hit.bodyInfo } : null,
      skill: hit.skill ? { id: hit.skill.id, name: hit.skill.name } : null,
      item: hit.item ? { ...hit.item } : null,
      dodgeChance: hit.dodgeChance, critChance: hit.critChance,
      armor: hit.armor, effectiveArmor: hit.effectiveArmor, armorMultiplier: hit.armorMultiplier,
      reduction: hit.reduction, armorPiercing: hit.armorPiercing,
      str: attacker.str, dex: attacker.dex,
      weapon: hit.weapon ? { ...hit.weapon } : null,
      weaponDamage: hit.weaponDamage, tooHeavy: hit.tooHeavy
    });

    const TWO_HANDED_TYPES = ["axe", "mace", "spear", "polearm", "bow", "crossbow", "staff", "magic"];
    const twoHandedWeapon = (combatant) => TWO_HANDED_TYPES.includes(weaponTypeOf(combatant));
    const usableArm = (combatant, side) => {
      const pen = bodyPenalties(combatant);
      return pen.canUseArm ? pen.canUseArm(side) : true;
    };
    const hasAnyArm = (combatant) => usableArm(combatant, "right") || usableArm(combatant, "left");

    const bodyRequirementFor = (attacker, attack) => {
      if (attack && attack.bodyPart) return text(attack.bodyPart);
      return twoHandedWeapon(attacker) ? "bothArms" : "rightArm";
    };

    const canUseBodyPart = (combatant, part) => {
      const pen = bodyPenalties(combatant);
      // A lost dominant arm is not a death sentence: one-handed attacks fall back
      // to the surviving arm. Two-handed weapons still need both.
      if (part === "bothArms") return pen.canUseTwoHanded;
      if (part === "rightArm" || part === "leftArm" || part === "arms") return hasAnyArm(combatant);
      if (part === "legs") return pen.canMove;
      return true;
    };

    const bodyUnavailable = (combatant, part, depth) => {
      const s = S();
      const reason = part === "bothArms" ? "a two-handed weapon without both arms"
        : part === "legs" ? "their legs"
          : "a weapon without a usable arm";
      const line = `${combatant.name} cannot use ${reason}.`;
      pushLog(s, line);
      engine.fire({ type: "combat:unavailable", text: line, data: { action: "body", id: combatant.id, name: combatant.name, part } }, depth);
      return false;
    };

    const chooseEnemyTarget = (enemy, player) => {
      let profile = "default";
      if (enemy.nature === "beast" || ["wolf", "direwolf", "boar", "cave_bear", "giant_spider", "young_dragon"].includes(enemy.species)) profile = "beast";
      else if (enemy.archetype === "knight") profile = "knight";
      else if (["bandit", "raider"].includes(enemy.archetype) || /outlaw|bandit|raider/i.test(enemy.name)) profile = "outlaw";
      else if (/guard|watch|knight/i.test(enemy.name)) profile = "guard";
      const table = TARGET_PROFILES[profile] || TARGET_PROFILES.default || {};
      const candidates = [];
      for (const part of Object.values(player.body && player.body.parts ? player.body.parts : {})) {
        if (!part || part.lost) continue;
        const chance = hitChanceFor(enemy, player, part.key);
        const preference = Math.max(0, Number(table[part.key]) || 0.3);
        // Hit probability is squared so a very difficult neck shot cannot beat a reliable
        // torso just because the creature prefers necks. Preference still breaks close calls.
        candidates.push({ part: part.key, score: Math.pow(chance, 2) * preference, chance });
      }
      if (!candidates.length) return "torso";
      const total = candidates.reduce((sum, entry) => sum + entry.score, 0);
      if (total <= 0) return candidates.sort((a, b) => b.chance - a.chance)[0].part;
      let roll = random() * total;
      for (const entry of candidates) {
        roll -= entry.score;
        if (roll < 0) return entry.part;
      }
      return candidates[candidates.length - 1].part;
    };

    const applyBodyDamage = (attacker, defender, hit, depth) => {
      if (!B || typeof B.damagePart !== "function" || !defender || !defender.body) return null;
      const part = hit.part || DEFAULT_TARGET;
      const amount = Math.max(0, Math.round(Number(hit.amount) || 0));
      if (!amount) return null;
      const bloodBefore = defender.body.blood;
      const permanentChance = clamp(0.12 + (100 - bloodBefore) / 200 + (hit.crit ? 0.1 : 0) + (part === "head" || part === "neck" ? 0.08 : 0), 0.05, 0.85);
      const permanent = random() < permanentChance;
      const result = B.damagePart(defender.body, part, amount, { permanent });
      const bloodLoss = amount * 0.35 + (result && result.lostNow ? 12 : 0);
      B.applyBlood(defender.body, bloodLoss);
      let status = null, statusData = null;
      const damageType = hit.weapon ? hit.weapon.damageType : "lethal";
      const statusEnabled = !(D.settings && D.settings.statusEffects === false);
      if (statusEnabled && damageType === "lethal" && random() < (STATUS_TUNING.bleed && STATUS_TUNING.bleed.chance || 0.22)) {
        status = "bleed";
        statusData = { turns: STATUS_TUNING.bleed && STATUS_TUNING.bleed.turns || 3, damage: STATUS_TUNING.bleed && STATUS_TUNING.bleed.damage || 2 };
      } else if (statusEnabled && damageType === "blunt" && random() < (STATUS_TUNING.stun && STATUS_TUNING.stun.chance || 0.18)) {
        status = "stun";
        statusData = { turns: STATUS_TUNING.stun && STATUS_TUNING.stun.turns || 1 };
      }
      if (statusEnabled && attacker.venom && random() < (STATUS_TUNING.poison && STATUS_TUNING.poison.chance || 0.25)) {
        status = "poison";
        statusData = { turns: STATUS_TUNING.poison && STATUS_TUNING.poison.turns || 3, potency: STATUS_TUNING.poison && STATUS_TUNING.poison.potency || 0.2 };
      }
      if (status && statusData) B.addStatus(defender.body, status, statusData);
      if (result && result.lostNow && result.vital) defender.hp = 0;
      if (defender.body.blood <= 0) defender.hp = 0;
      if (result && result.lostNow) {
        engine.fire({
          type: "combat:partLost",
          text: `${defender.name}'s ${partLabel(part)} is lost${result.permanent ? " permanently" : ""}.`,
          data: { id: defender.id, name: defender.name, part, permanent: result.permanent, vital: result.vital }
        }, depth);
      }
      return {
        part, partAmount: amount, partHp: result ? result.hp : 0, partMax: result ? result.hpMax : 0,
        lostNow: !!(result && result.lostNow), permanent: !!(result && result.permanent),
        vital: !!(result && result.vital), blood: defender.body.blood,
        bloodLoss, status, statusData
      };
    };

    const random = () => {
      const value = Number(engine.rng.next());
      return Number.isFinite(value) ? value : 1;
    };

    const applyCombatEvent = (event, depth) => {
      const s = S();
      const effect = event.effect && typeof event.effect === "object" ? event.effect : {};
      s.lastEvent = { id: event.id, name: event.name || event.id, text: event.text || "" };
      if (effect.healPlayer) s.player.hp = clamp(s.player.hp + Math.round(Number(effect.healPlayer) || 0), 0, s.player.hpMax);
      if (effect.healEnemy) s.enemy.hp = clamp(s.enemy.hp + Math.round(Number(effect.healEnemy) || 0), 0, s.enemy.hpMax);
      if (effect.distance) s.distance = clamp(s.distance + Math.round(Number(effect.distance) || 0), 1, s.maxDistance);
      for (const key of ["playerAttackBonus", "enemyAttackBonus", "playerDodgeBonus", "enemyDodgeBonus"]) {
        if (effect[key]) s.modifiers[key] = (Number(s.modifiers[key]) || 0) + Number(effect[key]);
      }
      if (effect.enemyMiss) s.modifiers.enemyMiss = true;
      pushLog(s, `${event.name || "The fight shifts"}: ${event.text || ""}`.trim());
      engine.fire({
        type: "combat:event",
        text: event.text || event.name || "",
        data: {
          id: event.id, name: event.name || event.id,
          text: event.text || "", effect: { ...effect },
          distance: s.distance, modifiers: { ...s.modifiers }
        }
      }, depth);
      return true;
    };

    const rollCombatEvent = (depth) => {
      if (!EVENTS.length || EVENT_CHANCE <= 0) return false;
      if (random() >= EVENT_CHANCE) return false;
      const total = EVENTS.reduce((sum, event) => sum + Math.max(0, Number(event.weight) || 1), 0);
      let roll = random() * total;
      let picked = EVENTS[EVENTS.length - 1];
      for (const event of EVENTS) {
        roll -= Math.max(0, Number(event.weight) || 1);
        if (roll < 0) { picked = event; break; }
      }
      return applyCombatEvent(picked, depth);
    };

    const beginPlayerTurn = (depth) => {
      const s = S();
      if (B && s.player.body) {
        const tick = B.tickStatuses(s.player.body);
        if (tick.bleedDamage > 0) {
          const before = s.player.hp;
          s.player.hp = clamp(before - tick.bleedDamage, 0, s.player.hpMax);
          B.applyBlood(s.player.body, tick.bleedDamage * 0.5);
          const line = `${s.player.name} bleeds for ${tick.bleedDamage} damage.`;
          pushLog(s, line);
          engine.fire({ type: "combat:damage", text: line, data: { action: "status", sourceId: "bleed", sourceName: "Bleed", targetId: s.player.id, targetName: s.player.name, amount: tick.bleedDamage, bloodLoss: tick.bleedDamage * 0.5, status: "bleed" } }, depth);
          engine.fire({ type: "combat:statusDamage", text: line, data: { id: s.player.id, status: "bleed", amount: tick.bleedDamage, hp: s.player.hp } }, depth);
          if (s.player.hp <= 0) { finish("enemy", depth + 1); return; }
        }
        if (tick.stunned) {
          const line = `${s.player.name} is stunned and loses the turn.`;
          pushLog(s, line);
          engine.fire({ type: "combat:stunned", text: line, data: { id: s.player.id, name: s.player.name } }, depth);
          enemyTurn(depth + 1);
          return;
        }
      }
      s.modifiers = {};
      s.lastEvent = null;
      s.turn = "player";
      rollCombatEvent(depth);
    };

    const moveDistance = (delta, depth) => {
      const s = S();
      const pen = bodyPenalties(s.player);
      if (!pen.canMove) {
        const line = `${s.player.name}'s legs cannot carry them.`;
        pushLog(s, line);
        engine.fire({ type: "combat:move", text: line, data: { id: s.player.id, name: s.player.name, before: s.distance, after: s.distance, blocked: true, reason: "legs" } }, depth);
        return false;
      }
      if (delta > 0 && s.retreatsLeft <= 0) {
        const line = `${s.player.name} has no energy left to give ground.`;
        pushLog(s, line);
        engine.fire({ type: "combat:move", text: line, data: { id: s.player.id, name: s.player.name, before: s.distance, after: s.distance, blocked: true, reason: "retreats" } }, depth);
        return false;
      }
      if (pen.missingLegs === 1 && s.round - Number(s.lastPlayerMoveRound) <= 1) {
        const line = `${s.player.name}'s injured leg will not move twice in a row.`;
        pushLog(s, line);
        engine.fire({ type: "combat:move", text: line, data: { id: s.player.id, name: s.player.name, before: s.distance, after: s.distance, blocked: true, reason: "leg" } }, depth);
        return false;
      }
      const before = s.distance;
      const after = clamp(before + delta, 1, s.maxDistance);
      if (after === before) {
        const line = delta > 0
          ? `${s.player.name} has no room left to retreat.`
          : `${s.player.name} is already at close quarters.`;
        pushLog(s, line);
        engine.fire({ type: "combat:move", text: line, data: { id: s.player.id, name: s.player.name, before, after, blocked: true } }, depth);
        return false;
      }
      if (delta > 0) s.retreatsLeft = Math.max(0, s.retreatsLeft - 1);
      s.lastPlayerMoveRound = s.round;
      s.distance = after;
      s.defending = false;
      s.dodging = false;
      const line = delta > 0
        ? `${s.player.name} retreats to distance ${after} (${s.retreatsLeft} retreat${s.retreatsLeft === 1 ? "" : "s"} left).`
        : `${s.player.name} advances to distance ${after}.`;
      pushLog(s, line);
      engine.fire({ type: "combat:move", text: line, data: { id: s.player.id, name: s.player.name, before, after, retreatsLeft: s.retreatsLeft } }, depth);
      enemyTurn(depth + 1);
      return true;
    };

    const enemyTurn = (depth) => {
      const s = S();
      if (!s.active) return;

      // Tick the enemy's statuses at the start of its turn.
      if (B && s.enemy.body) {
        const tick = B.tickStatuses(s.enemy.body);
        if (tick.bleedDamage > 0) {
          const before = s.enemy.hp;
          s.enemy.hp = clamp(before - tick.bleedDamage, 0, s.enemy.hpMax);
          B.applyBlood(s.enemy.body, tick.bleedDamage * 0.5);
          const line = `${s.enemy.name} bleeds for ${tick.bleedDamage} damage.`;
          pushLog(s, line);
          engine.fire({ type: "combat:damage", text: line, data: { action: "status", sourceId: "bleed", sourceName: "Bleed", targetId: s.enemy.id, targetName: s.enemy.name, amount: tick.bleedDamage, bloodLoss: tick.bleedDamage * 0.5, status: "bleed" } }, depth);
          engine.fire({ type: "combat:statusDamage", text: line, data: { id: s.enemy.id, status: "bleed", amount: tick.bleedDamage, hp: s.enemy.hp } }, depth);
          if (s.enemy.hp <= 0) { finish("player", depth + 1); return; }
        }
        if (tick.stunned) {
          const line = `${s.enemy.name} is stunned and loses the turn.`;
          pushLog(s, line);
          engine.fire({ type: "combat:stunned", text: line, data: { id: s.enemy.id, name: s.enemy.name } }, depth);
          tickCooldowns(s);
          s.round += 1;
          beginPlayerTurn(depth + 1);
          return;
        }
      }

      const enemyReach = weaponRange(s.enemy);
      const playerReach = weaponRange(s.player);
      // If the enemy cannot reach, it closes one step instead of attacking.
      if (!inReach(s.enemy, s.distance)) {
        const before = s.distance;
        s.distance = clamp(s.distance - 1, 1, s.maxDistance);
        const line = `${s.enemy.name} closes to distance ${s.distance}.`;
        pushLog(s, line);
        engine.fire({ type: "combat:move", text: line, data: { id: s.enemy.id, name: s.enemy.name, before, after: s.distance } }, depth);
        tickCooldowns(s);
        s.round += 1;
        beginPlayerTurn(depth + 1);
        return;
      }
      // A ranged enemy with a longer reach may give ground to keep the advantage.
      if (enemyReach > playerReach && s.distance < enemyReach && random() < 0.3) {
        const before = s.distance;
        s.distance = clamp(s.distance + 1, 1, s.maxDistance);
        if (s.distance !== before) {
          const line = `${s.enemy.name} gives ground to distance ${s.distance}.`;
          pushLog(s, line);
          engine.fire({ type: "combat:move", text: line, data: { id: s.enemy.id, name: s.enemy.name, before, after: s.distance } }, depth);
          tickCooldowns(s);
          s.round += 1;
          beginPlayerTurn(depth + 1);
          return;
        }
      }
      if (s.modifiers.enemyMiss) {
        s.modifiers.enemyMiss = false;
        const line = `${s.enemy.name} swings through the dust and misses.`;
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: { sourceId: s.enemy.id, sourceName: s.enemy.name, targetId: s.player.id, targetName: s.player.name, dodged: true } }, depth);
        tickCooldowns(s);
        s.round += 1;
        beginPlayerTurn(depth + 1);
        return;
      }

      const required = bodyRequirementFor(s.enemy, null);
      if (!canUseBodyPart(s.enemy, required)) {
        const line = `${s.enemy.name} cannot bring a weapon to bear.`;
        pushLog(s, line);
        engine.fire({ type: "combat:unavailable", text: line, data: { id: s.enemy.id, name: s.enemy.name, reason: "arms" } }, depth);
        tickCooldowns(s);
        s.round += 1;
        beginPlayerTurn(depth + 1);
        return;
      }

      // A deliberate Dodge avoids the whole attack when the roll succeeds.
      if (s.dodging) {
        s.dodging = false;
        const chance = dodgeMoveChance(s.player);
        if (chance > 0 && random() < chance) {
          const before = s.player.hp;
          const hit = {
            dodged: true, crit: false, dodgeMove: true, base: 0, amount: 0, reduction: 0,
            armor: s.player.armor, effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
            weapon: weaponInHand(s.enemy), weaponDamage: 0, tooHeavy: false,
            dodgeChance: chance, critChance: 0
          };
          const line = `${s.enemy.name} attacks ${s.player.name}. ${s.player.name} slips aside.`;
          pushLog(s, line);
          engine.fire({ type: "combat:dodged", text: line, data: damageData(s.enemy, s.player, hit, before, before, false) }, depth);
          tickCooldowns(s);
          s.round += 1;
          beginPlayerTurn(depth + 1);
          return;
        }
      }

      const defended = s.defending;
      const targetPart = chooseEnemyTarget(s.enemy, s.player);
      const hit = resolveHit(s.enemy, s.player, defended, random, {
        attackBonus: s.modifiers.enemyAttackBonus,
        dodgeBonus: s.modifiers.playerDodgeBonus,
        targetPart
      });
      const before = s.player.hp;
      if (hit.missed) {
        const line = damageText(s.enemy, s.player, hit, before, s.player.hpMax);
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: damageData(s.enemy, s.player, hit, before, before, defended) }, depth);
        tickCooldowns(s);
        s.round += 1;
        beginPlayerTurn(depth + 1);
        return;
      }
      const after = clamp(before - hit.amount, 0, s.player.hpMax);
      hit.amount = before - after;   // HP cannot drop below 0, so the event shows the real loss
      s.player.hp = after;
      s.defending = false;
      hit.bodyInfo = applyBodyDamage(s.enemy, s.player, hit, depth + 1);

      const line = damageText(s.enemy, s.player, hit, s.player.hp, s.player.hpMax);
      pushLog(s, line);
      engine.fire({
        type: hit.dodged ? "combat:dodged" : "combat:damage",
        text: line,
        data: damageData(s.enemy, s.player, hit, before, s.player.hp, defended)
      }, depth);

      if (s.player.hp <= 0) {
        finish("enemy", depth + 1);
        return;
      }

      tickCooldowns(s);
      s.round += 1;
      beginPlayerTurn(depth + 1);
    };

    const outOfReach = (combatant, depth) => {
      const s = S();
      const line = `${combatant.name} cannot reach at distance ${s.distance} (reach ${weaponRange(combatant)}). Advance first.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:unavailable",
        text: line,
        data: { action: "range", id: combatant.id, name: combatant.name, distance: s.distance, range: weaponRange(combatant) }
      }, depth);
      return false;
    };

    const playerAttack = (depth) => {
      const s = S();
      if (!inReach(s.player, s.distance)) return outOfReach(s.player, depth);
      const required = bodyRequirementFor(s.player, null);
      if (!canUseBodyPart(s.player, required)) return bodyUnavailable(s.player, required, depth);
      s.defending = false;
      const hit = resolveHit(s.player, s.enemy, false, random, {
        attackBonus: s.modifiers.playerAttackBonus,
        dodgeBonus: s.modifiers.enemyDodgeBonus,
        targetPart: s.targetPart
      });
      const before = s.enemy.hp;
      if (hit.missed) {
        const line = damageText(s.player, s.enemy, hit, before, s.enemy.hpMax);
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: damageData(s.player, s.enemy, hit, before, before, false) }, depth);
        enemyTurn(depth + 1);
        return;
      }
      const after = clamp(before - hit.amount, 0, s.enemy.hpMax);
      hit.amount = before - after;
      s.enemy.hp = after;
      hit.bodyInfo = applyBodyDamage(s.player, s.enemy, hit, depth + 1);

      const line = damageText(s.player, s.enemy, hit, s.enemy.hp, s.enemy.hpMax);
      pushLog(s, line);
      engine.fire({
        type: hit.dodged ? "combat:dodged" : "combat:damage",
        text: line,
        data: damageData(s.player, s.enemy, hit, before, s.enemy.hp, false)
      }, depth);

      if (s.enemy.hp <= 0) {
        finish("player", depth + 1);
        return;
      }
      enemyTurn(depth + 1);
    };

    const playerBlock = (depth) => {
      const s = S();
      s.dodging = false;
      s.defending = true;
      const reduction = Math.round(s.player.armor * ARMOR_MULTIPLIER);
      const line = `${s.player.name} braces for the next attack.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:defended",
        text: line,
        data: {
          id: s.player.id, name: s.player.name,
          armor: s.player.armor, reduction
        }
      }, depth);
      enemyTurn(depth + 1);
    };

    const playerDodge = (depth) => {
      const s = S();
      const pen = bodyPenalties(s.player);
      if (!pen.canDodge) {
        const line = `${s.player.name} cannot dodge without both legs.`;
        pushLog(s, line);
        engine.fire({ type: "combat:unavailable", text: line, data: { action: "dodge", id: s.player.id, reason: "legs" } }, depth);
        return false;
      }
      s.defending = false;
      s.dodging = true;
      const chance = dodgeMoveChance(s.player);
      const line = `${s.player.name} readies to dodge.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:prepared",
        text: line,
        data: { action: "dodge", id: s.player.id, name: s.player.name, chancePercent: Math.round(chance * 100) }
      }, depth);
      enemyTurn(depth + 1);
    };

    // Always-available fallback so a crippled combatant can still let the fight
    // progress instead of being stuck on an action that cannot be performed.
    const playerWait = (depth) => {
      const s = S();
      s.defending = false;
      s.dodging = false;
      const line = `${s.player.name} holds position and waits for an opening.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:waited",
        text: line,
        data: { action: "wait", id: s.player.id, name: s.player.name }
      }, depth);
      enemyTurn(depth + 1);
    };

    const resolveSkillHit = (attacker, defender, skill, random, options = {}) => {
      const targetPart = text(options.targetPart) || DEFAULT_TARGET;
      const attackerPen = bodyPenalties(attacker);
      const attackStatus = statusModifiers(attacker);
      const accuracy = accuracyFor(attacker, defender, targetPart);
      const missChance = clamp(1 - accuracy + attackerPen.missChance, 0, 0.95);
      if (missChance > 0 && random() < missChance) {
        return {
          missed: true, dodged: false, crit: false, base: 0, amount: 0, reduction: 0,
          armor: partArmor(defender, targetPart), effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
          weapon: weaponInHand(attacker), weaponDamage: 0, tooHeavy: false,
          dodgeChance: 0, critChance: 0, part: targetPart, missChance, skill
        };
      }
      const dodge = clamp(dodgeFor(defender) + (Number(options.dodgeBonus) || 0) / 100, 0, 0.95);
      if (dodge > 0 && random() < dodge) {
        return {
          dodged: true, missed: false, crit: false, base: 0, amount: 0, reduction: 0,
          armor: partArmor(defender, targetPart), effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
          weapon: weaponInHand(attacker), weaponDamage: 0, tooHeavy: false,
          dodgeChance: dodge, critChance: critChance(attacker.dex), part: targetPart, missChance, skill
        };
      }
      const weapon = weaponInHand(attacker);
      const survivalAttack = attacker.survival && Number.isFinite(Number(attacker.survival.attackMultiplier))
        ? Number(attacker.survival.attackMultiplier) : 1;
      const rawBase = Math.max(MIN_DAMAGE, Math.round((attacker.str * Number(skill.multiplier || 1) + (weapon ? weapon.damage : 0) + (Number(options.attackBonus) || 0)) * attackStatus.attackMultiplier * survivalAttack));
      const crit = critChance(attacker.dex);
      const critical = crit > 0 && random() < crit;
      const base = critical ? Math.round(rawBase * CRIT_MULTIPLIER) : rawBase;
      const armor = partArmor(defender, targetPart);
      const armorPiercing = clamp((weapon ? weapon.armorPiercing : 0) + Number(skill.armorPiercing || 0), 0, 100);
      const effectiveArmor = Math.max(0, Math.round(armor * (100 - armorPiercing) / 100));
      const reduction = Math.min(base, effectiveArmor);
      return {
        dodged: false, missed: false, crit: critical, base, amount: Math.max(0, base - reduction),
        reduction, armor, effectiveArmor, armorPiercing, armorMultiplier: 1,
        weapon, weaponDamage: weapon ? weapon.damage : 0, tooHeavy: false,
        dodgeChance: dodge, critChance: crit, part: targetPart, missChance, skill
      };
    };

    const playerSkill = (skillId, depth) => {
      const s = S();
      const skill = SKILL_BY_ID.get(text(skillId));
      if (!skill) return false;
      const value = Number(s.player.skills && s.player.skills[skill.skill]) || 0;
      if (value < Number(skill.minSkill || 0)) return false;
      if ((Number(s.cooldowns[skill.id]) || 0) > 0) return false;
      if (!inReach(s.player, s.distance)) return outOfReach(s.player, depth);
      const required = bodyRequirementFor(s.player, skill);
      if (!canUseBodyPart(s.player, required)) return bodyUnavailable(s.player, required, depth);
      s.defending = false;
      s.dodging = false;
      s.cooldowns[skill.id] = Math.max(1, Number(skill.cooldown) || 1);

      const hit = resolveSkillHit(s.player, s.enemy, skill, random, {
        attackBonus: s.modifiers.playerAttackBonus,
        dodgeBonus: s.modifiers.enemyDodgeBonus,
        targetPart: s.targetPart
      });
      const before = s.enemy.hp;
      if (hit.missed || hit.dodged) {
        const line = hit.missed
          ? damageText(s.player, s.enemy, hit, before, s.enemy.hpMax)
          : `${s.enemy.name} dodges ${s.player.name}'s ${skill.name}.`;
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: damageData(s.player, s.enemy, hit, before, before, false) }, depth);
        enemyTurn(depth + 1);
        return true;
      }
      const after = clamp(before - hit.amount, 0, s.enemy.hpMax);
      hit.amount = before - after;
      s.enemy.hp = after;
      hit.bodyInfo = applyBodyDamage(s.player, s.enemy, hit, depth + 1);
      const line = damageText(s.player, s.enemy, hit, s.enemy.hp, s.enemy.hpMax);
      pushLog(s, line);
      engine.fire({ type: "combat:damage", text: line, data: damageData(s.player, s.enemy, hit, before, s.enemy.hp, false) }, depth);
      if (s.enemy.hp <= 0) { finish("player", depth + 1); return true; }
      enemyTurn(depth + 1);
      return true;
    };

    const playerWeaponAttack = (attackId, depth) => {
      const s = S();
      const attack = attacksFor(s.player).find((entry) => entry.id === text(attackId));
      if (!attack) return false;
      if ((Number(s.cooldowns[attack.id]) || 0) > 0) return false;
      if (s.distance > Math.max(1, Number(attack.range) || weaponRange(s.player))) return outOfReach(s.player, depth);
      const required = bodyRequirementFor(s.player, attack);
      if (!canUseBodyPart(s.player, required)) return bodyUnavailable(s.player, required, depth);
      s.defending = false;
      s.dodging = false;
      if (Number(attack.cooldown) > 0) s.cooldowns[attack.id] = Math.max(1, Number(attack.cooldown) || 1);

      const hit = resolveSkillHit(s.player, s.enemy, attack, random, {
        attackBonus: s.modifiers.playerAttackBonus,
        dodgeBonus: s.modifiers.enemyDodgeBonus,
        targetPart: s.targetPart
      });
      const before = s.enemy.hp;
      if (hit.missed || hit.dodged) {
        const line = hit.missed
          ? damageText(s.player, s.enemy, hit, before, s.enemy.hpMax)
          : `${s.enemy.name} dodges ${s.player.name}'s ${attack.name}.`;
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: damageData(s.player, s.enemy, hit, before, before, false) }, depth);
        enemyTurn(depth + 1);
        return true;
      }
      const after = clamp(before - hit.amount, 0, s.enemy.hpMax);
      hit.amount = before - after;
      s.enemy.hp = after;
      hit.bodyInfo = applyBodyDamage(s.player, s.enemy, hit, depth + 1);
      const line = damageText(s.player, s.enemy, hit, s.enemy.hp, s.enemy.hpMax);
      pushLog(s, line);
      engine.fire({ type: "combat:damage", text: line, data: damageData(s.player, s.enemy, hit, before, s.enemy.hp, false) }, depth);
      if (s.enemy.hp <= 0) { finish("player", depth + 1); return true; }
      enemyTurn(depth + 1);
      return true;
    };

    const playerItem = (data, depth) => {
      const s = S();
      const key = text(data && data.itemId);
      if (!key || !s.player.items || !(s.player.items[key] > 0)) return false;
      const effect = data.effect && typeof data.effect === "object" ? data.effect : {};
      const name = text(effect.name) || key;
      s.player.items[key] -= 1;
      if (!s.player.items[key]) delete s.player.items[key];
      s.defending = false;
      s.dodging = false;
      engine.fire({ type: "combat:itemUsed", text: `${s.player.name} uses ${name}.`, data: { key, name, id: s.player.id } }, depth);

      if (effect.kind === "heal") {
        const rawAmount = Math.max(0, Math.round(Number(effect.heal) || 0));
        const partAmount = Math.max(0, Math.round(Number(effect.healPart) || rawAmount));
        const amount = Math.max(0, Math.round(partAmount * statusModifiers(s.player).healingMultiplier));
        const parts = B && s.player.body && s.player.body.parts ? Object.values(s.player.body.parts) : [];
        const allowed = Array.isArray(effect.parts) && effect.parts.includes("*")
          ? parts
          : parts.filter((part) => !Array.isArray(effect.parts) || effect.parts.includes(part.key));
        const target = (Array.isArray(effect.parts) && effect.parts.length)
          ? allowed.filter((part) => !part.lost).sort((a, b) => (a.hp / Math.max(1, a.hpMax)) - (b.hp / Math.max(1, b.hpMax)))[0]
          : null;
        let healed = 0;
        if (target && B && B.healPart) {
          const before = target.hp;
          B.healPart(s.player.body, target.key, amount);
          healed = Math.max(0, target.hp - before);
          if (effect.stopsBleeding === true && B.clearStatus) B.clearStatus(s.player.body, "bleed");
          if (Number(effect.blood) > 0 && B.restoreBlood) B.restoreBlood(s.player.body, effect.blood);
        }
        const beforeHp = s.player.hp;
        s.player.hp = clamp(beforeHp + Math.max(healed, amount), 0, s.player.hpMax);
        const totalHealed = s.player.hp - beforeHp;
        const where = target ? `, treating the ${target.label.toLowerCase()}` : "";
        const line = `${s.player.name} uses ${name} and recovers ${totalHealed} HP${where} (${s.player.hp}/${s.player.hpMax}).`;
        pushLog(s, line);
        engine.fire({
          type: "combat:heal",
          text: line,
          data: {
            targetId: s.player.id, amount: totalHealed, source: "item", key, name,
            part: target ? target.key : "", partAmount: healed,
            stopBleeding: effect.stopsBleeding === true, blood: effect.blood
          }
        }, depth);
        enemyTurn(depth + 1);
        return true;
      }

      const amount = Math.max(0, Math.round(Number(effect.damage) || 0));
      if (!amount) return false;
      const before = s.enemy.hp;
      const after = clamp(before - amount, 0, s.enemy.hpMax);
      const dealt = before - after;
      s.enemy.hp = after;
      const hit = { dodged: false, crit: false, base: amount, amount: dealt, reduction: 0, armor: s.enemy.armor, effectiveArmor: 0, armorPiercing: 100, armorMultiplier: 1, weapon: null, weaponDamage: 0, tooHeavy: false, dodgeChance: 0, critChance: 0, item: { key, name } };
      const line = `${s.player.name} uses ${name}. ${s.enemy.name} takes ${dealt} damage (${after}/${s.enemy.hpMax} HP).`;
      pushLog(s, line);
      engine.fire({ type: "combat:damage", text: line, data: damageData(s.player, s.enemy, hit, before, after, false) }, depth);
      if (after <= 0) { finish("player", depth + 1); return true; }
      enemyTurn(depth + 1);
      return true;
    };

    const playerUnavailable = (action, depth) => {
      const s = S();
      const line = `${s.player.name} has no ${action.name.toLowerCase()} ready in this duel.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:unavailable",
        text: line,
        data: { action: action.id, id: s.player.id, name: s.player.name }
      }, depth);
      return false;
    };

    const mod = {
      name: "combat", depends: [],

      init(eng) {
        engine = eng;
        engine.slice("combat", defaults());
        normaliseCombat(engine.state.modules.combat);
        if (bound) return; bound = true;   // init runs again on reset: subscribe only once
        engine.on("event:combat:start", (e) => mod.start(e.data || {}, e.depth + 1));
        engine.on("event:combat:action", (e) => mod.action(e.data || {}, e.depth + 1));
        engine.on("event:combat:subdue", (e) => mod.subdue(e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        engine.slice("combat", defaults());
        normaliseCombat(engine.state.modules.combat);
      },

      // Snapshots come from the UI so this module never reads another module's slice.
      start(data = {}, depth = 0) {
        const s = S();
        if (s.active) return null;

        const player = cleanCombatant(data.player, "Player");
        const enemy = cleanCombatant(data.enemy, "Enemy");
        if (!player || !enemy || player.id === enemy.id) return null;

        const fresh = defaults();
        fresh.active = true;
        fresh.round = 1;
        const startDistance = clamp(Math.min(START_DISTANCE, weaponRange(player), weaponRange(enemy)), 1, MAX_DISTANCE);
        fresh.distance = startDistance;
        fresh.maxDistance = MAX_DISTANCE;
        const forced = data.initiative === "enemy" ? "enemy" : data.initiative === "player" ? "player" : "";
        const playerFirst = forced ? forced === "player" : player.dex >= enemy.dex;
        fresh.turn = playerFirst ? "player" : "enemy";
        fresh.player = player;
        fresh.enemy = enemy;
        fresh.initiative = text(data.initiative);
        fresh.startedAtTick = engine.now.tick;
        fresh.startedAt = engine.now.text;
        fresh.log = [playerFirst
          ? `${player.name} faces ${enemy.name} at distance ${fresh.distance}. You move first.`
          : `${player.name} faces ${enemy.name} at distance ${fresh.distance}. ${enemy.name} is quicker and moves first.`];
        Object.assign(s, fresh);

        engine.fire({
          type: "combat:started",
          text: fresh.log[0],
          data: {
            playerId: player.id, playerName: player.name,
            enemyId: enemy.id, enemyName: enemy.name,
            playerFirst,
            playerWeapon: player.weapon ? { ...player.weapon } : null,
            enemyWeapon: enemy.weapon ? { ...enemy.weapon } : null
          }
        }, depth);

        if (!playerFirst) enemyTurn(depth + 1);
        else beginPlayerTurn(depth + 1);
        return s;
      },

      action(data = {}, depth = 0) {
        const s = S();
        if (!s.active || s.turn !== "player") return null;
        const requested = String(data.action || "");
        const action = ACTIONS.get(requested) || (requested === "defend" ? ACTIONS.get("block") : null);
        if (!action) return null;

        if (action.id === "attack") playerAttack(depth);
        else if (action.id === "block" || action.id === "defend") playerBlock(depth);
        else if (action.id === "dodge") playerDodge(depth);
        else if (action.id === "wait") playerWait(depth);
        else if (action.id === "advance") moveDistance(-1, depth);
        else if (action.id === "retreat") moveDistance(1, depth);
        else if (action.id === "weapon") {
          if (data.attackId) playerWeaponAttack(data.attackId, depth);
          else playerUnavailable(action, depth);
        } else if (action.id === "skills") {
          if (data.skillId) playerSkill(data.skillId, depth);
          else playerUnavailable(action, depth);
        } else if (action.id === "items") {
          if (data.itemId) playerItem(data, depth);
          else playerUnavailable(action, depth);
        } else return null;
        return s;
      },

      availableSkills() {
        const s = S();
        return usableSkills(s.player, s.cooldowns).map((skill) => ({ ...skill }));
      },

      availableAttacks() {
        const s = S();
        return usableAttacks(s.player, s.cooldowns).map((attack) => ({ ...attack }));
      },

      rangeInfo() {
        const s = S();
        const playerBody = B && B.summary ? B.summary(s.player.body) : null;
        const enemyBody = B && B.summary ? B.summary(s.enemy.body) : null;
        if (playerBody) playerBody.parts = playerBody.parts.map((part) => ({ ...part, hitChance: hitChanceFor(s.enemy, s.player, part.key) }));
        if (enemyBody) enemyBody.parts = enemyBody.parts.map((part) => ({ ...part, hitChance: hitChanceFor(s.player, s.enemy, part.key) }));
        const pen = bodyPenalties(s.player);
        const rightArm = usableArm(s.player, "right");
        const leftArm = usableArm(s.player, "left");
        const needsTwoHands = twoHandedWeapon(s.player);
        const canAttack = needsTwoHands ? (rightArm && leftArm) : (rightArm || leftArm);
        return {
          distance: s.distance,
          maxDistance: s.maxDistance,
          retreatsLeft: s.retreatsLeft,
          maxRetreats: s.maxRetreats,
          targetPart: s.targetPart,
          playerRange: weaponRange(s.player),
          enemyRange: weaponRange(s.enemy),
          playerWeaponType: weaponTypeOf(s.player),
          enemyWeaponType: weaponTypeOf(s.enemy),
          canReach: inReach(s.player, s.distance),
          enemyCanReach: inReach(s.enemy, s.distance),
          playerBody,
          enemyBody,
          body: {
            canAttack,
            needsTwoHands,
            rightArm,
            leftArm,
            anyArm: rightArm || leftArm,
            bothArms: rightArm && leftArm,
            canMove: pen.canMove,
            canDodge: pen.canDodge,
            missingArms: pen.missingArms || 0,
            missingLegs: pen.missingLegs || 0
          },
          encumbrance: { ...(s.player.encumbrance || {}) },
          survival: { ...(s.player.survival || {}) },
          modifiers: { ...s.modifiers },
          lastEvent: s.lastEvent
        };
      },

      availableItems() {
        return usableItems(S().player);
      },

      setTarget(part) {
        const key = text(part);
        if (!B || !B.defs || !B.defs.has(key)) return false;
        const s = S();
        s.targetPart = key;
        engine.fire({ type: "combat:target", text: `Targeting the ${partLabel(key)}.`, data: { part: key } }, 0);
        return true;
      },

      subdue,

      // Exposed for tests and future UI: the chance tables DEX produces.
      critChance,
      dodgeChance,
      dodgeMoveChance,
      hitChanceFor,
      partArmor,
      partAccuracy,
      chooseEnemyTarget,
      chooseDefeatOutcome,
      skills: SKILLS.map((skill) => ({ ...skill }))
    };
    return mod;
  }

  global.createCombatModule = createCombatModule;
})(window);
