/* Tactical multi-unit battle layer. This is separate from the legacy one-on-one duel in
   combat.js but reuses CombatData, CharacterBody and the same combat:damage/combat:ended
   contracts, so body parts, armor, loot, capture and death keep working. */
(function (global) {
  "use strict";
  const D = global.BattleData || {};
  const SET = D.settings || {};
  const ROWS = D.rows && typeof D.rows === "object" ? D.rows : {};
  const DIST = D.distances && typeof D.distances === "object" ? D.distances : {};
  const RACE_SPEED = D.raceSpeed && typeof D.raceSpeed === "object" ? D.raceSpeed : {};
  const WEAPON_RANGES = D.weaponRanges && typeof D.weaponRanges === "object" ? D.weaponRanges : {};
  const WEAPONS = D.weapons && typeof D.weapons === "object" ? D.weapons : {};
  const ROLE_WEAPONS = Array.isArray(D.roleWeapons) ? D.roleWeapons : [];
  const MOB_WEAPONS = D.mobWeapons && typeof D.mobWeapons === "object" ? D.mobWeapons : {};
  const WEAPON_SKILLS = D.weaponSkills && typeof D.weaponSkills === "object" ? D.weaponSkills : {};
  const SURRENDER = SET.surrender && typeof SET.surrender === "object" ? SET.surrender : {};
  const ORDER_TYPES = new Set(["focus", "attack", "defend", "protect", "hold"]);
  const B = global.CharacterBody;
  const MAX_PER_SIDE = Math.max(1, Math.round(Number(SET.maxPerSide) || 5));
  const BASE_ACCURACY = Math.max(0.2, Math.min(1, Number(SET.baseAccuracy) || 0.9));
  const MIN_DAMAGE = Math.max(1, Math.round(Number(SET.minDamage) || 1));
  const CRIT_MULT = Math.max(1, Number(SET.critMultiplier) || 1.5);
  const BLOCK_MULT = Math.max(1, Number(SET.blockArmorMultiplier) || 2);
  const LOG_LIMIT = Math.max(1, Math.round(Number(SET.logLimit) || 40));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const num = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const YIELD_HP_RATIO = clamp(num(SURRENDER.hpRatio, 0.2), 0.05, 0.6);
  const YIELD_BASE = clamp(num(SURRENDER.baseChance, 0.12), 0, 0.6);
  const YIELD_CAUTIOUS = clamp(num(SURRENDER.cautiousBonus, 0.3), 0, 0.5);
  const YIELD_AGGRESSIVE = clamp(num(SURRENDER.aggressivePenalty, 0.25), 0, 0.5);
  const random = () => globalThis.__battleRng ? globalThis.__battleRng() : 0.5;

  function cleanWeapon(raw) {
    if (!raw || typeof raw !== "object") return null;
    const damage = Math.max(0, int(raw.damage, 0));
    if (!damage) return null;
    const type = text(raw.weaponType);
    const range = Math.max(1, int(raw.range, int(WEAPON_RANGES[type], 2)));
    return {
      key: text(raw.key), name: text(raw.name) || text(raw.key) || "weapon",
      damage, range, strength: Math.max(1, int(raw.strength, 1)),
      armorPiercing: clamp(int(raw.armorPiercing, 0), 0, 100),
      weaponType: type, damageType: text(raw.damageType) || (type === "mace" ? "blunt" : "lethal")
    };
  }

  function defaultWeaponFor(raw) {
    if (!raw || typeof raw !== "object") return null;
    const mob = text(raw.mobKey || raw.species || raw.race).toLowerCase();
    const mobKey = mob ? text(MOB_WEAPONS[mob]) : "";
    if (mobKey && WEAPONS[mobKey]) return { ...WEAPONS[mobKey] };
    const archetype = text(raw.archetype && raw.archetype.key ? raw.archetype.key : raw.archetype);
    const role = `${text(raw.role || raw.occupation || raw.title)} ${archetype}`.toLowerCase().trim();
    if (!role) return null;
    const entry = ROLE_WEAPONS.find((rule) => rule && Array.isArray(rule.match)
      && rule.match.some((word) => word && role.includes(String(word).toLowerCase())));
    return entry && WEAPONS[entry.key] ? { ...WEAPONS[entry.key] } : null;
  }

  function skillFor(fighter, weapon) {
    if (!fighter || !weapon) return 0;
    const skillKey = text(WEAPON_SKILLS[weapon.weaponType]);
    if (!skillKey) return 0;
    return clamp(num(fighter.skills && fighter.skills[skillKey], 0), 0, 100);
  }

  function cleanFighter(raw, side) {
    if (!raw || typeof raw !== "object") return null;
    const id = text(raw.id);
    if (!id) return null;
    const hpMax = Math.max(1, int(raw.hpMax, 1));
    const hp = clamp(int(raw.hp, hpMax), 0, hpMax);
    if (hp <= 0) return null;
    const body = raw.body && typeof raw.body === "object" ? JSON.parse(JSON.stringify(raw.body)) : null;
    const dex = clamp(int(raw.dex, 5), 1, 100);
    const race = text(raw.race || raw.species);
    return {
      id, name: text(raw.name) || id, side,
      hp, hpMax, str: clamp(int(raw.str, 5), 1, 100), dex,
      armor: Math.max(0, int(raw.armor, 0)),
      armorByPart: raw.armorByPart && typeof raw.armorByPart === "object" ? { ...raw.armorByPart } : {},
      weapon: cleanWeapon(raw.weapon) || cleanWeapon(defaultWeaponFor(raw))
        || (side === "allies" && id !== "main" ? cleanWeapon(WEAPONS.club) : null), body,
      formation: text(raw.formation) === "back" ? "back" : "front",
      race, nature: text(raw.nature), role: text(raw.role),
      mobKey: text(raw.mobKey),
      archetype: text(raw.archetype && raw.archetype.key ? raw.archetype.key : raw.archetype),
      traits: Array.isArray(raw.traits) ? raw.traits.slice() : [],
      behavior: raw.behavior && typeof raw.behavior === "object" ? { ...raw.behavior } : {},
      speedModifier: num(raw.speedModifier, 0),
      equipmentSpeedModifier: num(raw.equipmentSpeedModifier, 0),
      mana: Math.max(0, int(raw.mana, 0)), manaMax: Math.max(0, int(raw.manaMax, 0)),
      skills: raw.skills && typeof raw.skills === "object" ? { ...raw.skills } : {},
      survival: raw.survival && typeof raw.survival === "object" ? { ...raw.survival } : {},
      encumbrance: raw.encumbrance && typeof raw.encumbrance === "object" ? { ...raw.encumbrance } : {},
      items: raw.items && typeof raw.items === "object" ? { ...raw.items } : {},
      defending: false, dodging: false, state: "active"
    };
  }

  const speedOf = (fighter) => {
    if (!fighter) return 0;
    const race = text(fighter.race || fighter.species);
    const raceBonus = num(RACE_SPEED[race], 0);
    return fighter.dex + raceBonus + num(fighter.speedModifier, 0) + num(fighter.equipmentSpeedModifier, 0);
  };

  const rowOf = (fighter) => fighter.formation === "back" ? "back" : "front";
  const distanceBetween = (a, b) => {
    const ar = rowOf(a), br = rowOf(b);
    if (ar === "front" && br === "front") return int(DIST.frontFront, 2);
    if (ar === "back" && br === "front") return int(DIST.backFront, 3);
    if (ar === "front" && br === "back") return int(DIST.frontBack, 4);
    return int(DIST.backBack, 5);
  };
  const weaponRange = (fighter) => {
    if (fighter.weapon) return fighter.weapon.range;
    return int(WEAPON_RANGES.unarmed, 1);
  };
  const inReach = (attacker, defender) => distanceBetween(attacker, defender) <= weaponRange(attacker);

  function bodyPart(fighter, key) {
    if (!B || !fighter.body) return null;
    return B.partOf(fighter.body, text(key) || "torso");
  }
  const partArmor = (fighter, key) => {
    const part = bodyPart(fighter, key);
    return Math.max(0, Number(part && part.armor) || 0) + Math.max(0, Number(fighter.armorByPart && fighter.armorByPart[key]) || 0);
  };
  const bodyPenalties = (fighter) => B && fighter.body && B.penalties ? B.penalties(fighter.body) : { missChance: 0, dodgePenalty: 0, canMove: true, canDodge: true, instantDeath: false, incapacitated: false };
  const statusModifiers = (fighter) => B && fighter.body && B.statusModifiers ? B.statusModifiers(fighter.body) : { attackMultiplier: 1, dodgePenalty: 0, healingMultiplier: 1, poisoned: false, bleeding: false, stunned: false };

  function hitChance(attacker, defender, partKey) {
    const part = bodyPart(defender, partKey);
    const partAccuracy = clamp(num(part && part.accuracy, 0.8), 0.1, 1);
    const pen = bodyPenalties(defender);
    const enc = num(defender.encumbrance && defender.encumbrance.dodgePenalty, 0);
    const skill = skillFor(attacker, attacker.weapon);
    const dodge = 5 + Math.max(0, defender.dex - 5) * 1.2 + enc * 100 + (defender.dodging ? 15 : 0) + pen.dodgePenalty * 100;
    return clamp(BASE_ACCURACY * partAccuracy + skill * 0.0015 - dodge / 100, 0.05, 0.95);
  }

  function resolveAttack(attacker, defender, partKey) {
    const chance = hitChance(attacker, defender, partKey);
    if (random() > chance) return { hit: false, chance };
    const status = statusModifiers(attacker);
    const weapon = attacker.weapon;
    const strengthOk = !weapon || attacker.str >= weapon.strength;
    const weaponDamage = weapon && strengthOk ? weapon.damage : 0;
    const skill = skillFor(attacker, weapon);
    let base = Math.max(MIN_DAMAGE, Math.round((attacker.str + weaponDamage) * status.attackMultiplier) + Math.round(skill / 10));
    const critChance = clamp(Math.max(0, attacker.dex - 5) * 2, 0, 35) / 100;
    const crit = random() < critChance;
    if (crit) base = Math.round(base * CRIT_MULT);
    const armor = partArmor(defender, partKey);
    const piercing = weapon ? weapon.armorPiercing : 0;
    const effective = Math.max(0, Math.round(armor * (100 - piercing) / 100));
    const reduction = Math.min(base, Math.round(effective * (defender.defending ? BLOCK_MULT : 1)));
    return {
      hit: true, chance, damage: Math.max(0, base - reduction), base, reduction, crit,
      armor, effective, weapon, part: partKey, damageType: weapon ? weapon.damageType : "lethal"
    };
  }

  const partLabel = (key) => {
    const labels = { head: "head", neck: "neck", torso: "torso", leftArm: "left arm", rightArm: "right arm", leftLeg: "left leg", rightLeg: "right leg", leftHand: "left hand", rightHand: "right hand", leftFoot: "left foot", rightFoot: "right foot" };
    return labels[key] || key;
  };

  function createBattleModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.battle;

    const defaults = () => ({
      active: false, round: 0, turnIndex: -1, order: [], orders: {}, actorId: "", turn: null,
      allies: [], enemies: [], log: [], result: null, winnerSide: "",
      maxPerSide: MAX_PER_SIDE, startedAtTick: null, startedAt: "",
      endedAtTick: null, endedAt: ""
    });
    const normalize = () => {
      const s = engine.slice("battle", defaults());
      if (!Array.isArray(s.allies)) s.allies = [];
      if (!Array.isArray(s.enemies)) s.enemies = [];
      if (!Array.isArray(s.order)) s.order = [];
      if (!Array.isArray(s.log)) s.log = [];
      if (!s.orders || typeof s.orders !== "object" || Array.isArray(s.orders)) s.orders = {};
      for (const [id, order] of Object.entries(s.orders)) {
        if (!order || typeof order !== "object" || !ORDER_TYPES.has(text(order.type))) { delete s.orders[id]; continue; }
        s.orders[id] = { type: text(order.type), targetId: text(order.targetId) };
      }
      if (!s.result || typeof s.result !== "object") s.result = null;
      if (!Number.isFinite(Number(s.round))) s.round = 0;
      if (!Number.isFinite(Number(s.turnIndex))) s.turnIndex = -1;
      return s;
    };
    const engineLog = (line) => {
      const s = S();
      s.log.push(line);
      if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
    };
    const applyDamage = (attacker, defender, hit, depth) => {
      const before = defender.hp;
      defender.hp = clamp(before - hit.damage, 0, defender.hpMax);
      const dealt = before - defender.hp;
      let partAmount = dealt;
      if (B && defender.body && B.damagePart) {
        const result = B.damagePart(defender.body, hit.part, Math.max(1, Math.round(dealt * 1.2)), { permanent: hit.crit === true });
        if (result && result.lostNow) partAmount = dealt + 2;
        if (hit.damageType !== "training" && B.applyBlood) B.applyBlood(defender.body, Math.max(0, Math.round(dealt * 0.4)));
        if (result && result.lostNow && result.vital) defender.hp = 0;
      }
      const line = `${attacker.name} hits ${defender.name}'s ${partLabel(hit.part)} for ${dealt}${hit.crit ? " (critical)" : ""} (${defender.hp}/${defender.hpMax} HP).`;
      engineLog(line);
      engine.fire({
        type: "combat:damage",
        text: line,
        data: {
          action: "attack", sourceId: attacker.id, sourceName: attacker.name,
          targetId: defender.id, targetName: defender.name, amount: dealt,
          part: hit.part, partAmount, bloodLoss: Math.max(0, Math.round(dealt * 0.4)),
          damageType: hit.damageType, crit: hit.crit === true,
          before, after: defender.hp, hpMax: defender.hpMax
        }
      }, depth + 1);
      if (defender.side === "enemies" && defender.hp > 0) maybeYield(defender, depth);
      return dealt;
    };
    const find = (s, id) => [...s.allies, ...s.enemies].find((fighter) => fighter.id === id) || null;
    const living = (list) => list.filter((fighter) => fighter.hp > 0 && fighter.state === "active");
    const opponents = (s, side) => side === "allies" ? s.enemies : s.allies;

    const rebuildOrder = (s) => {
      s.order = [...s.allies, ...s.enemies]
        .filter((fighter) => fighter.hp > 0)
        .map((fighter) => ({ id: fighter.id, side: fighter.side, speed: speedOf(fighter) }))
        .sort((a, b) => b.speed - a.speed || (a.id === "main" ? -1 : b.id === "main" ? 1 : 0));
      s.turnIndex = -1;
    };

    const nextTurn = (depth) => {
      const s = S();
      if (!s.active) return;
      if (!living(s.allies).length || !living(s.enemies).length) { finishBattle(s, depth); return; }
      for (let guard = 0; guard < 40; guard++) {
        s.turnIndex += 1;
        if (s.turnIndex >= s.order.length) {
          s.round += 1;
          rebuildOrder(s);
          if (s.round > 100) { finishBattle(s, depth); return; }
        }
        const entry = s.order[s.turnIndex];
        const actor = entry && find(s, entry.id);
        if (!actor || actor.hp <= 0) continue;
        actor.defending = false;
        actor.dodging = false;
        if (B && actor.body && B.tickStatuses) {
          const tick = B.tickStatuses(actor.body);
          if (tick.bleedDamage) {
            actor.hp = clamp(actor.hp - tick.bleedDamage, 0, actor.hpMax);
            engine.fire({ type: "combat:statusDamage", text: `${actor.name} bleeds for ${tick.bleedDamage}.`, data: { targetId: actor.id, amount: tick.bleedDamage, status: "bleed" } }, depth + 1);
            if (actor.hp <= 0) { down(actor, depth + 1); continue; }
          }
          if (tick.stunned) { engineLog(`${actor.name} is stunned.`); continue; }
        }
        s.actorId = actor.id;
        if (actor.id === "main" && actor.side === "allies") {
          s.turn = "player";
          engine.fire({ type: "battle:turn", text: `${actor.name}'s turn.`, data: { actorId: actor.id, round: s.round } }, depth);
          return;
        }
        aiTurn(actor, depth);
        if (!s.active) return;
      }
    };

    const down = (fighter, depth) => {
      if (!fighter || fighter.state !== "active") return;
      fighter.hp = 0;
      fighter.state = "down";
      engineLog(`${fighter.name} goes down.`);
      if (fighter.side === "allies" && fighter.id !== "main") {
        const chars = engine.modules.get("characters");
        if (chars && typeof chars.markDefeated === "function") chars.markDefeated({ loserId: fighter.id, outcome: "incapacitated" }, depth + 1);
      }
    };

    const yieldChance = (fighter) => {
      if (!fighter || fighter.hp <= 0) return 0;
      const ratio = fighter.hp / Math.max(1, fighter.hpMax);
      if (ratio > YIELD_HP_RATIO) return 0;
      const behavior = fighter.behavior || {};
      const cautious = clamp(num(behavior.cautious, 0), 0, 100) / 100;
      const aggressive = clamp(num(behavior.aggressive, 0), 0, 100) / 100;
      const base = text(fighter.nature) === "beast" ? YIELD_BASE * 0.4 : YIELD_BASE;
      return clamp(base + cautious * YIELD_CAUTIOUS - aggressive * YIELD_AGGRESSIVE, 0.02, 0.7);
    };

    const maybeYield = (fighter, depth) => {
      if (!fighter || fighter.state !== "active" || fighter.side !== "enemies") return false;
      const chance = yieldChance(fighter);
      if (!chance || random() >= chance) return false;
      fighter.state = "yielded";
      fighter.defending = false;
      fighter.dodging = false;
      engineLog(`${fighter.name} throws down their weapon and yields.`);
      engine.fire({
        type: "battle:yield",
        text: `${fighter.name} yields.`,
        data: { id: fighter.id, name: fighter.name, hp: fighter.hp, hpMax: fighter.hpMax }
      }, depth + 1);
      return true;
    };

    const canReach = (s, actor, target) => {
      if (!actor || !target) return false;
      const sameSide = living(s[target.side] || []).filter((fighter) => fighter.formation === "front");
      const frontOpen = !sameSide.length;
      const distance = target.formation === "back" && frontOpen ? 2 : distanceBetween(actor, target);
      return distance <= weaponRange(actor);
    };

    const chooseTarget = (s, actor) => {
      const list = living(opponents(s, actor.side));
      if (!list.length) return null;
      const reachable = list.filter((target) => canReach(s, actor, target));
      const pool = reachable.length ? reachable : list;
      return pool.slice().sort((a, b) => (a.hp / a.hpMax) - (b.hp / b.hpMax))[0];
    };

    const attack = (actor, target, partKey, depth) => {
      const s = S();
      if (!target || target.hp <= 0) return false;
      if (!canReach(s, actor, target)) {
        engineLog(`${actor.name} cannot reach ${target.name} at this distance.`);
        return false;
      }
      const hit = resolveAttack(actor, target, text(partKey) || "torso");
      if (!hit.hit) {
        engineLog(`${actor.name} misses ${target.name}.`);
        engine.fire({ type: "combat:dodged", text: `${actor.name} misses ${target.name}.`, data: { sourceId: actor.id, targetId: target.id, chance: hit.chance } }, depth + 1);
        return true;
      }
      applyDamage(actor, target, hit, depth);
      if (target.hp <= 0) down(target, depth + 1);
      return true;
    };

    const move = (actor, depth) => {
      const before = actor.formation;
      actor.formation = before === "front" ? "back" : "front";
      engineLog(`${actor.name} moves to the ${actor.formation} row.`);
      engine.fire({ type: "battle:move", text: `${actor.name} moves to the ${actor.formation} row.`, data: { id: actor.id, formation: actor.formation } }, depth + 1);
      return true;
    };

    const brace = (actor) => {
      actor.defending = true;
      engineLog(`${actor.name} braces.`);
    };

    const engage = (actor, target, depth, options = {}) => {
      const s = S();
      if (!target) return false;
      if (canReach(s, actor, target)) return attack(actor, target, "torso", depth);
      if (options.allowMove !== false && actor.formation === "back") {
        move(actor, depth);
        if (canReach(s, actor, target)) return attack(actor, target, "torso", depth);
        return true;
      }
      engineLog(`${actor.name} holds position.`);
      actor.defending = true;
      return false;
    };

    const orderTargetFor = (s, order) => order && order.targetId ? find(s, order.targetId) : null;

    const aiTurn = (actor, depth) => {
      const s = S();
      const behavior = actor.behavior || {};
      const ratio = actor.hp / Math.max(1, actor.hpMax);
      const cautious = num(behavior.cautious, 0) >= 60;
      const aggressive = num(behavior.aggressive, 0) >= 60;
      const compassionate = num(behavior.compassionate, 0) >= 55;
      const order = actor.side === "allies" ? s.orders[actor.id] : null;

      if (order && order.type === "hold") {
        const target = chooseTarget(s, actor);
        if (target && canReach(s, actor, target)) attack(actor, target, "torso", depth);
        else brace(actor);
        return;
      }
      if (order && order.type === "defend") {
        const target = chooseTarget(s, actor);
        if (target && canReach(s, actor, target)) attack(actor, target, "torso", depth);
        brace(actor);
        return;
      }
      if (order && order.type === "protect") {
        const guarded = orderTargetFor(s, order);
        const threats = living(opponents(s, actor.side))
          .filter((enemy) => guarded && canReach(s, enemy, guarded));
        const target = threats.slice().sort((a, b) => (a.hp / a.hpMax) - (b.hp / b.hpMax))[0]
          || chooseTarget(s, actor);
        engage(actor, target, depth);
        return;
      }
      if (order && (order.type === "focus" || order.type === "attack")) {
        const marked = orderTargetFor(s, order);
        const target = marked && marked.hp > 0 && marked.state === "active" ? marked : chooseTarget(s, actor);
        engage(actor, target, depth);
        if (order.type === "attack") delete s.orders[actor.id];
        return;
      }

      // No order: personality drives the default choice.
      if (cautious && ratio <= 0.35) {
        brace(actor);
        return;
      }
      let target = chooseTarget(s, actor);
      if (compassionate && actor.side === "allies") {
        const main = s.allies.find((fighter) => fighter.id === "main" && fighter.hp > 0);
        if (main && main.hp / main.hpMax < 0.5) {
          const threat = living(s.enemies).find((enemy) => canReach(s, enemy, main));
          if (threat) target = threat;
        }
      }
      if (aggressive && target) {
        const reachable = living(opponents(s, actor.side)).filter((enemy) => canReach(s, actor, enemy));
        if (reachable.length) target = reachable[0];
      }
      engage(actor, target, depth);
    };

    const finishBattle = (s, depth, options = {}) => {
      if (!s.active) return;
      s.active = false;
      s.turn = null;
      s.actorId = "";
      const alliesAlive = living(s.allies).length;
      const enemiesAlive = living(s.enemies).length;
      s.winnerSide = options.forcedWinnerSide
        || (alliesAlive && !enemiesAlive ? "allies" : !alliesAlive && enemiesAlive ? "enemies" : "draw");
      s.endedAtTick = engine.now.tick;
      s.endedAt = engine.now.text;
      const combat = engine.modules.get("combat");
      if (s.winnerSide === "allies") {
        for (const enemy of s.enemies) {
          if (enemy.hp > 0 && enemy.state !== "yielded") continue;
          const outcome = enemy.state === "yielded"
            ? "subdued"
            : (options.defeatOutcome || (combat && typeof combat.chooseDefeatOutcome === "function"
              ? combat.chooseDefeatOutcome(enemy, {}) : "kill"));
          engine.fire({
            type: "combat:ended",
            text: `${enemy.name} is defeated.`,
            data: {
              winnerId: "main", winnerName: (s.allies.find((entry) => entry.id === "main") || {}).name || "You",
              loserId: enemy.id, loserName: enemy.name, rounds: s.round, outcome,
              damageType: (enemy.weapon && enemy.weapon.damageType) || "lethal",
              initiative: "", body: B && enemy.body && B.summary ? B.summary(enemy.body) : null,
              battle: true, yielded: enemy.state === "yielded"
            }
          }, depth + 1);
        }
      }
      const mainFighter = s.allies.find((entry) => entry.id === "main");
      if (mainFighter && mainFighter.hp <= 0) {
        const winner = living(s.enemies)[0] || s.enemies[0];
        const outcome = options.defeatOutcome || (combat && typeof combat.chooseDefeatOutcome === "function"
          ? combat.chooseDefeatOutcome(winner || {}, {}) : "incapacitated");
        const main = engine.modules.get("mainCharacter");
        if (main && typeof main.setDefeat === "function") main.setDefeat(outcome, { cause: winner ? winner.name : "battle", captor: winner ? winner.name : "" }, depth + 1);
        engine.fire({
          type: "combat:ended",
          text: "The party is defeated.",
          data: { winnerId: winner ? winner.id : "", loserId: "main", loserName: "You", rounds: s.round, outcome, damageType: "lethal", battle: true }
        }, depth + 1);
      } else if (s.winnerSide === "enemies" && !options.retreat) {
        const winner = living(s.enemies)[0] || s.enemies[0];
        const outcome = options.defeatOutcome || (combat && typeof combat.chooseDefeatOutcome === "function"
          ? combat.chooseDefeatOutcome(winner, {}) : "kill");
        const main = engine.modules.get("mainCharacter");
        if (main && typeof main.setDefeat === "function") main.setDefeat(outcome, { cause: winner ? winner.name : "battle", captor: winner ? winner.name : "" }, depth + 1);
        engine.fire({
          type: "combat:ended",
          text: `The party is defeated.`,
          data: {
            winnerId: winner ? winner.id : "", loserId: "main", loserName: "You",
            rounds: s.round, outcome, damageType: "lethal", battle: true
          }
        }, depth + 1);
      } else if (options.retreat) {
        engine.fire({
          type: "combat:withdrew",
          text: "The party breaks off the fight and withdraws.",
          data: { winnerId: "", loserId: "", rounds: s.round, outcome: "retreat", battle: true }
        }, depth + 1);
      } else {
        engine.fire({
          type: "combat:ended",
          text: "Both sides withdraw.",
          data: { winnerId: "", loserId: "", rounds: s.round, outcome: "draw", battle: true }
        }, depth + 1);
      }
      s.result = {
        winnerSide: s.winnerSide, alliesAlive, enemiesAlive, round: s.round,
        retreat: options.retreat === true,
        yielded: s.enemies.filter((enemy) => enemy.state === "yielded").length
      };
      engine.fire({
        type: "battle:ended",
        text: s.result.retreat ? "The party withdraws from the battle."
          : s.winnerSide === "allies" ? (s.result.yielded ? "The enemy yields." : "The party wins the battle.")
            : s.winnerSide === "enemies" ? "The party is defeated." : "The battle ends in a draw.",
        data: { ...s.result }
      }, depth);
    };

    const withdraw = (s, depth) => {
      finishBattle(s, depth, { forcedWinnerSide: "enemies", retreat: true });
    };

    const fighterView = (fighter) => ({
      id: fighter.id, name: fighter.name, hp: fighter.hp, hpMax: fighter.hpMax,
      formation: fighter.formation, state: fighter.state, role: fighter.role, nature: fighter.nature,
      weapon: fighter.weapon ? {
        name: fighter.weapon.name, range: fighter.weapon.range,
        damage: fighter.weapon.damage, weaponType: fighter.weapon.weaponType
      } : null
    });

    const canSurrender = () => {
      const s = normalize();
      const main = s.allies.find((fighter) => fighter.id === "main");
      if (!s.active || !main) return false;
      const ratio = main.hp / Math.max(1, main.hpMax);
      const alliesAlive = living(s.allies).length;
      const enemiesAlive = living(s.enemies).length;
      return ratio <= 0.35 || (alliesAlive <= 1 && enemiesAlive > alliesAlive);
    };

    const preview = (data = {}) => {
      const alliesRaw = Array.isArray(data.allies) ? data.allies.slice(0, MAX_PER_SIDE) : [data.player].filter(Boolean);
      const enemiesRaw = Array.isArray(data.enemies) ? data.enemies.slice(0, MAX_PER_SIDE) : [data.enemy].filter(Boolean);
      const allies = alliesRaw.map((raw) => cleanFighter(raw, "allies")).filter(Boolean);
      const enemies = enemiesRaw.map((raw) => cleanFighter(raw, "enemies")).filter(Boolean);
      const field = { allies, enemies };
      const reach = [];
      for (const ally of allies) {
        for (const enemy of enemies) {
          reach.push({
            allyId: ally.id, enemyId: enemy.id,
            distance: distanceBetween(ally, enemy),
            range: weaponRange(ally),
            canReach: canReach(field, ally, enemy)
          });
        }
      }
      return { allies: allies.map(fighterView), enemies: enemies.map(fighterView), reach };
    };

    const useBattleItem = (actor, data, depth) => {
      const s = S();
      const key = text(data.itemKey);
      if (!key || !actor.items || !(actor.items[key] > 0)) return false;
      const kind = text(data.kind);
      let target = null;
      let amount = 0;
      if (kind !== "heal") {
        target = find(s, text(data.targetId)) || chooseTarget(s, actor);
        amount = Math.max(0, int(data.damage, 0));
        if (!target || !amount) return false;
      }
      actor.items[key] -= 1;
      if (!actor.items[key]) delete actor.items[key];
      const name = text(data.name) || key;
      engine.fire({ type: "combat:itemUsed", text: `${actor.name} uses ${name}.`, data: { key, name, id: actor.id } }, depth + 1);
      if (kind === "heal") {
        const status = statusModifiers(actor);
        const partKey = text(data.part) || "torso";
        const part = bodyPart(actor, partKey);
        const partHeal = Math.max(0, int(data.partHeal, int(data.heal, 0)));
        const flatHeal = Math.max(0, int(data.heal, partHeal));
        const partAmountWanted = Math.max(0, Math.round(partHeal * status.healingMultiplier));
        let partAmount = 0;
        if (part && B && B.healPart) {
          const before = part.hp;
          B.healPart(actor.body, part.key, partAmountWanted, { restoreLost: data.restoreLost === true });
          partAmount = Math.max(0, part.hp - before);
        }
        const total = Math.max(partAmount, Math.round(flatHeal * status.healingMultiplier));
        const beforeHp = actor.hp;
        actor.hp = clamp(actor.hp + total, 0, actor.hpMax);
        const healed = actor.hp - beforeHp;
        const line = `${actor.name} uses ${name} and recovers ${healed} HP (${actor.hp}/${actor.hpMax}).`;
        engineLog(line);
        engine.fire({
          type: "combat:heal", text: line,
          data: {
            targetId: actor.id, amount: healed, source: "item", key, name,
            part: part ? part.key : "", partAmount,
            stopBleeding: data.stopsBleeding === true,
            blood: Math.max(0, int(data.blood, 0))
          }
        }, depth + 1);
        return true;
      }
      const before = target.hp;
      target.hp = clamp(before - amount, 0, target.hpMax);
      const dealt = before - target.hp;
      const line = `${actor.name} uses ${name}. ${target.name} takes ${dealt} damage (${target.hp}/${target.hpMax} HP).`;
      engineLog(line);
      engine.fire({
        type: "combat:damage", text: line,
        data: {
          action: "item", sourceId: actor.id, sourceName: actor.name,
          targetId: target.id, targetName: target.name, amount: dealt,
          part: "torso", partAmount: dealt, bloodLoss: 0,
          damageType: "lethal", crit: false, before, after: target.hp, hpMax: target.hpMax
        }
      }, depth + 1);
      if (target.hp <= 0) down(target, depth + 1);
      else maybeYield(target, depth);
      return true;
    };

    const commandAlly = (actor, data, depth) => {
      const s = S();
      const allyId = text(data.allyId);
      const ally = s.allies.find((fighter) => fighter.id === allyId && fighter.id !== "main" && fighter.state === "active");
      if (!ally) {
        engine.fire({
          type: "battle:unavailable",
          text: "That companion cannot take an order right now.",
          data: { actorId: actor.id, allyId, order: text(data.order), reason: "no_ally" }
        }, depth + 1);
        return false;
      }
      const type = text(data.order) || "focus";
      if (!ORDER_TYPES.has(type)) return false;
      let targetId = "";
      if (type === "protect") {
        const protectedAlly = s.allies.find((fighter) => fighter.id === text(data.targetId) && fighter.state === "active")
          || s.allies.find((fighter) => fighter.id === "main");
        if (!protectedAlly) return false;
        targetId = protectedAlly.id;
      } else if (type === "focus" || type === "attack") {
        const target = s.enemies.find((fighter) => fighter.id === text(data.targetId) && fighter.state === "active")
          || chooseTarget(s, ally);
        if (!target) {
          engine.fire({
            type: "battle:unavailable",
            text: "There is no enemy left to mark.",
            data: { actorId: actor.id, allyId: ally.id, order: type, reason: "no_target" }
          }, depth + 1);
          return false;
        }
        targetId = target.id;
      }
      s.orders[ally.id] = { type, targetId };
      const target = targetId ? find(s, targetId) : null;
      const label = type === "focus" ? `focus on ${target ? target.name : "the enemy"}`
        : type === "attack" ? `strike ${target ? target.name : "the enemy"} now`
          : type === "defend" ? "defend you"
            : type === "protect" ? `protect ${target ? target.name : "an ally"}`
              : "hold position";
      engineLog(`${actor.name} orders ${ally.name} to ${label}.`);
      engine.fire({
        type: "battle:order",
        text: `${ally.name}: ${label}.`,
        data: { allyId: ally.id, allyName: ally.name, order: type, targetId }
      }, depth + 1);
      return true;
    };

    const mod = {
      name: "battle", depends: [],
      init(eng) {
        engine = eng;
        globalThis.__battleRng = () => engine.rng.next();
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:battle:start", (e) => mod.start(e.data || {}, e.depth + 1));
        engine.on("event:battle:action", (e) => mod.action(e.data || {}, e.depth + 1));
      },
      onLoad(eng) { engine = eng; normalize(); },

      start(data = {}, depth = 0) {
        const s = S();
        globalThis.__battleRng = () => engine.rng.next();
        if (s.active) return null;
        const alliesRaw = Array.isArray(data.allies) ? data.allies.slice(0, MAX_PER_SIDE) : [data.player].filter(Boolean);
        const enemiesRaw = Array.isArray(data.enemies) ? data.enemies.slice(0, MAX_PER_SIDE) : [data.enemy].filter(Boolean);
        const allies = alliesRaw.map((raw) => cleanFighter(raw, "allies")).filter(Boolean);
        const enemies = enemiesRaw.map((raw) => cleanFighter(raw, "enemies")).filter(Boolean);
        if (!allies.length || !enemies.length) return null;
        if (!allies.some((fighter) => fighter.id === "main")) return null;
        const fresh = defaults();
        fresh.active = true;
        fresh.round = 1;
        fresh.allies = allies;
        fresh.enemies = enemies;
        fresh.maxPerSide = MAX_PER_SIDE;
        fresh.startedAtTick = engine.now.tick;
        fresh.startedAt = engine.now.text;
        fresh.log = [`${allies.map((entry) => entry.name).join(", ")} face ${enemies.map((entry) => entry.name).join(", ")}.`];
        Object.assign(s, fresh);
        rebuildOrder(s);
        engine.fire({
          type: "battle:started",
          text: fresh.log[0],
          data: { allies: allies.map((entry) => ({ id: entry.id, name: entry.name, formation: entry.formation })), enemies: enemies.map((entry) => ({ id: entry.id, name: entry.name, formation: entry.formation })) }
        }, depth);
        nextTurn(depth + 1);
        return s;
      },

      action(data = {}, depth = 0) {
        const s = S();
        if (!s.active || s.turn !== "player") return null;
        const actor = find(s, s.actorId);
        if (!actor || actor.id !== "main") return null;
        const action = text(data.action) || "attack";
        if (action === "attack") {
          const target = find(s, text(data.targetId)) || chooseTarget(s, actor);
          if (target) {
            const part = text(data.part) || "torso";
            if (!attack(actor, target, part, depth)) {
              engine.fire({ type: "battle:unavailable", text: `${target.name} is out of reach.`, data: { actorId: actor.id, targetId: target.id, distance: distanceBetween(actor, target), range: weaponRange(actor) } }, depth + 1);
              return s;
            }
          }
        } else if (action === "block") {
          actor.defending = true;
          engineLog(`${actor.name} braces.`);
        } else if (action === "dodge") {
          actor.dodging = true;
          engineLog(`${actor.name} prepares to dodge.`);
        } else if (action === "move") {
          move(actor, depth);
        } else if (action === "wait") {
          engineLog(`${actor.name} waits.`);
        } else if (action === "command") {
          if (!commandAlly(actor, data, depth)) return s;
        } else if (action === "item") {
          if (!useBattleItem(actor, data, depth)) {
            engine.fire({
              type: "battle:unavailable",
              text: "That item cannot be used right now.",
              data: { actorId: actor.id, reason: "item", itemKey: text(data.itemKey) }
            }, depth + 1);
            return s;
          }
        } else if (action === "retreat") {
          withdraw(s, depth + 1);
          return s;
        } else if (action === "surrender") {
          if (!canSurrender()) {
            engine.fire({
              type: "battle:unavailable",
              text: "You are still in a strong position. Only a losing side can surrender.",
              data: { actorId: actor.id, reason: "surrender" }
            }, depth + 1);
            return s;
          }
          finishBattle(s, depth + 1, { forcedWinnerSide: "enemies", defeatOutcome: "captured" });
          return s;
        } else {
          return null;
        }
        s.turn = null;
        s.actorId = "";
        nextTurn(depth + 1);
        return s;
      },

      turnInfo() {
        const s = S();
        const actor = s.actorId ? find(s, s.actorId) : null;
        const field = { allies: s.allies, enemies: s.enemies };
        const reach = [];
        for (const ally of s.allies) {
          for (const enemy of s.enemies) {
            if (ally.hp <= 0 || enemy.hp <= 0 || ally.state !== "active" || enemy.state !== "active") continue;
            reach.push({
              allyId: ally.id, enemyId: enemy.id,
              distance: distanceBetween(ally, enemy),
              range: weaponRange(ally),
              canReach: canReach(field, ally, enemy)
            });
          }
        }
        return {
          active: s.active, round: s.round, turn: s.turn,
          actor: actor ? { id: actor.id, name: actor.name, side: actor.side, formation: actor.formation } : null,
          order: s.order.map((entry) => ({ ...entry })),
          orders: Object.entries(s.orders).map(([id, order]) => ({ id, type: order.type, targetId: order.targetId })),
          allies: s.allies.map(fighterView),
          enemies: s.enemies.map(fighterView),
          reach,
          canSurrender: canSurrender(),
          distance: actor ? Math.min(...living(opponents(s, actor.side)).map((target) => distanceBetween(actor, target)), 99) : null,
          weaponRange: actor ? weaponRange(actor) : 0
        };
      },

      preview,
      canSurrender,
      hitChance(actorId, targetId, partKey = "torso") {
        const s = normalize();
        const actor = find(s, text(actorId));
        const target = find(s, text(targetId));
        return actor && target ? hitChance(actor, target, text(partKey) || "torso") : null;
      },

      distanceBetween,
      weaponRange,
      speedOf,
      maxPerSide: MAX_PER_SIDE,
      status() {
        const s = normalize();
        return { active: s.active, round: s.round, result: s.result ? { ...s.result } : null, turn: mod.turnInfo() };
      }
    };
    return mod;
  }

  global.createBattleModule = createBattleModule;
})(typeof window !== "undefined" ? window : globalThis);
