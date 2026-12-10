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

  const defaults = () => ({
    active: false,
    round: 0,
    turn: null,             // "player" while waiting for the player, otherwise null
    player: null,           // snapshot: { id, name, hp, hpMax, str, dex, armor, weapon }
    enemy: null,
    defending: false,       // set by Block, consumed by the next enemy attack
    dodging: false,         // set by Dodge, consumed by the next enemy attack
    cooldowns: {},          // player skill id -> rounds until ready
    winnerId: null,
    winnerName: "",
    loserId: null,
    loserName: "",
    startedAtTick: null,
    startedAt: "",
    endedAtTick: null,
    endedAt: "",
    log: []
  });

  function cleanWeapon(raw) {
    if (!raw || typeof raw !== "object") return null;
    const damage = Math.max(0, Math.round(Number(raw.damage) || 0));
    if (!damage) return null;
    return {
      key: String(raw.key || ""),
      name: String(raw.name || raw.key || "weapon"),
      damage,
      strength: clamp(Math.round(Number(raw.strength) || 1), 1, 100),
      armorPiercing: clamp(Math.round(Number(raw.armorPiercing) || 0), 0, 100),
      rarity: String(raw.rarity || ""),
      ...(raw.weaponType ? { weaponType: String(raw.weaponType) } : {})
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
    return {
      id, name: String(raw.name || fallbackName || id), hp, hpMax, str, dex, armor,
      skills, items,
      weapon: cleanWeapon(raw.weapon)
    };
  }

  // A weapon only works when its owner is strong enough to swing it.
  const weaponInHand = (combatant) =>
    combatant.weapon && combatant.str >= combatant.weapon.strength ? combatant.weapon : null;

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

  const critChance = (dex) => clamp((dex - DEX_BASE) * CRIT_PER_POINT, 0, CRIT_CAP) / 100;
  const dodgeChance = (dex) => clamp((dex - DEX_BASE) * DODGE_PER_POINT, 0, DODGE_CAP) / 100;
  const dodgeMoveChance = (combatant) =>
    clamp(DODGE_MOVE_BASE + Math.max(0, (Number(combatant && combatant.dex) || DEFAULT_DEX) - DEX_BASE) * DODGE_MOVE_PER_POINT, 0, DODGE_MOVE_CAP) / 100;

  function attackDamage(attacker) {
    const stat = Number(attacker[ATTACK_STAT]);
    const weapon = weaponInHand(attacker);
    const personal = Math.round((Number.isFinite(stat) ? stat : 1) * ATTACK_MULTIPLIER);
    return Math.max(MIN_DAMAGE, personal + (weapon ? weapon.damage : 0));
  }

  // Resolve one hit: dodge, crit, base damage, the armor left after piercing, and the loss.
  function resolveHit(attacker, defender, defending, random) {
    const dodge = dodgeChance(defender.dex);
    if (dodge > 0 && random() < dodge) {
      return {
        dodged: true, crit: false, base: 0, amount: 0, reduction: 0,
        armor: defender.armor, effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
        weapon: weaponInHand(attacker), weaponDamage: 0,
        tooHeavy: !!attacker.weapon && !weaponInHand(attacker),
        dodgeChance: dodge, critChance: critChance(attacker.dex)
      };
    }

    const weapon = weaponInHand(attacker);
    const rawBase = attackDamage(attacker);
    const crit = critChance(attacker.dex);
    const critical = crit > 0 && random() < crit;
    const base = critical ? Math.round(rawBase * CRIT_MULTIPLIER) : rawBase;

    const armor = Math.max(0, Math.round(Number(defender.armor) || 0));
    const armorPiercing = weapon ? weapon.armorPiercing : 0;
    const effectiveArmor = Math.max(0, Math.round(armor * (100 - armorPiercing) / 100));
    const armorMultiplier = defending ? ARMOR_MULTIPLIER : 1;
    const reduction = Math.min(base, Math.round(effectiveArmor * armorMultiplier));
    return {
      dodged: false,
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
      critChance: crit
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
      s.endedAtTick = engine.now.tick;
      s.endedAt = engine.now.text;

      const line = `${s.loserName} is defeated. ${s.winnerName} wins after ${s.round} round${s.round === 1 ? "" : "s"}.`;
      pushLog(s, line);
      engine.fire({
        type: "combat:ended",
        text: line,
        data: {
          winnerId: s.winnerId, winnerName: s.winnerName,
          loserId: s.loserId, loserName: s.loserName, rounds: s.round
        }
      }, depth);
    };

    const damageText = (attacker, defender, hit, after, hpMax) => {
      if (hit.dodged) return `${defender.name} dodges ${attacker.name}'s attack.`;
      const weapon = hit.weapon && !hit.skill ? ` with ${hit.weapon.name}` : "";
      const crit = hit.crit ? " Critical hit!" : "";
      const blocked = hit.reduction ? ` (${hit.reduction} blocked by armor)` : "";
      const heavy = hit.tooHeavy
        ? ` — ${attacker.name}'s ${attacker.weapon.name} is too heavy (STR ${attacker.str}/${attacker.weapon.strength})`
        : "";
      const verb = hit.skill ? `uses ${hit.skill.name} on ${defender.name}` : `attacks ${defender.name}${weapon}`;
      return `${attacker.name} ${verb} for ${hit.amount} damage${crit}${blocked} (${after}/${hpMax} HP)${heavy}.`;
    };

    const damageData = (attacker, defender, hit, before, after, defended) => ({
      action: hit.skill ? "skill" : (hit.item ? "item" : "attack"),
      sourceId: attacker.id, sourceName: attacker.name,
      targetId: defender.id, targetName: defender.name,
      amount: hit.amount, base: hit.base, hpBefore: before, hpAfter: after, hpMax: defender.hpMax,
      defended,
      dodged: !!hit.dodged, crit: !!hit.crit, dodgeMove: !!hit.dodgeMove,
      skill: hit.skill ? { id: hit.skill.id, name: hit.skill.name } : null,
      item: hit.item ? { ...hit.item } : null,
      dodgeChance: hit.dodgeChance, critChance: hit.critChance,
      armor: hit.armor, effectiveArmor: hit.effectiveArmor, armorMultiplier: hit.armorMultiplier,
      reduction: hit.reduction, armorPiercing: hit.armorPiercing,
      str: attacker.str, dex: attacker.dex,
      weapon: hit.weapon ? { ...hit.weapon } : null,
      weaponDamage: hit.weaponDamage, tooHeavy: hit.tooHeavy
    });

    const random = () => {
      const value = Number(engine.rng.next());
      return Number.isFinite(value) ? value : 1;
    };

    const enemyTurn = (depth) => {
      const s = S();
      if (!s.active) return;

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
          s.turn = "player";
          return;
        }
      }

      const defended = s.defending;
      const hit = resolveHit(s.enemy, s.player, defended, random);
      const before = s.player.hp;
      const after = clamp(before - hit.amount, 0, s.player.hpMax);
      hit.amount = before - after;   // HP cannot drop below 0, so the event shows the real loss
      s.player.hp = after;
      s.defending = false;

      const line = damageText(s.enemy, s.player, hit, after, s.player.hpMax);
      pushLog(s, line);
      engine.fire({
        type: hit.dodged ? "combat:dodged" : "combat:damage",
        text: line,
        data: damageData(s.enemy, s.player, hit, before, after, defended)
      }, depth);

      if (after <= 0) {
        finish("enemy", depth + 1);
        return;
      }

      tickCooldowns(s);
      s.round += 1;
      s.turn = "player";
    };

    const playerAttack = (depth) => {
      const s = S();
      s.defending = false;
      const hit = resolveHit(s.player, s.enemy, false, random);
      const before = s.enemy.hp;
      const after = clamp(before - hit.amount, 0, s.enemy.hpMax);
      hit.amount = before - after;
      s.enemy.hp = after;

      const line = damageText(s.player, s.enemy, hit, after, s.enemy.hpMax);
      pushLog(s, line);
      engine.fire({
        type: hit.dodged ? "combat:dodged" : "combat:damage",
        text: line,
        data: damageData(s.player, s.enemy, hit, before, after, false)
      }, depth);

      if (after <= 0) {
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

    const resolveSkillHit = (attacker, defender, skill, random) => {
      const dodge = dodgeChance(defender.dex);
      if (dodge > 0 && random() < dodge) {
        return {
          dodged: true, crit: false, base: 0, amount: 0, reduction: 0,
          armor: defender.armor, effectiveArmor: 0, armorPiercing: 0, armorMultiplier: 1,
          weapon: weaponInHand(attacker), weaponDamage: 0, tooHeavy: false,
          dodgeChance: dodge, critChance: critChance(attacker.dex), skill
        };
      }
      const weapon = weaponInHand(attacker);
      const rawBase = Math.max(MIN_DAMAGE, Math.round(attacker.str * Number(skill.multiplier || 1)) + (weapon ? weapon.damage : 0));
      const crit = critChance(attacker.dex);
      const critical = crit > 0 && random() < crit;
      const base = critical ? Math.round(rawBase * CRIT_MULTIPLIER) : rawBase;
      const armor = Math.max(0, Math.round(Number(defender.armor) || 0));
      const armorPiercing = clamp((weapon ? weapon.armorPiercing : 0) + Number(skill.armorPiercing || 0), 0, 100);
      const effectiveArmor = Math.max(0, Math.round(armor * (100 - armorPiercing) / 100));
      const reduction = Math.min(base, effectiveArmor);
      return {
        dodged: false, crit: critical, base, amount: Math.max(0, base - reduction),
        reduction, armor, effectiveArmor, armorPiercing, armorMultiplier: 1,
        weapon, weaponDamage: weapon ? weapon.damage : 0, tooHeavy: false,
        dodgeChance: dodge, critChance: crit, skill
      };
    };

    const playerSkill = (skillId, depth) => {
      const s = S();
      const skill = SKILL_BY_ID.get(text(skillId));
      if (!skill) return false;
      const value = Number(s.player.skills && s.player.skills[skill.skill]) || 0;
      if (value < Number(skill.minSkill || 0)) return false;
      if ((Number(s.cooldowns[skill.id]) || 0) > 0) return false;
      s.defending = false;
      s.dodging = false;
      s.cooldowns[skill.id] = Math.max(1, Number(skill.cooldown) || 1);

      const hit = resolveSkillHit(s.player, s.enemy, skill, random);
      const before = s.enemy.hp;
      if (hit.dodged) {
        const line = `${s.enemy.name} dodges ${s.player.name}'s ${skill.name}.`;
        pushLog(s, line);
        engine.fire({ type: "combat:dodged", text: line, data: damageData(s.player, s.enemy, hit, before, before, false) }, depth);
        enemyTurn(depth + 1);
        return true;
      }
      const after = clamp(before - hit.amount, 0, s.enemy.hpMax);
      hit.amount = before - after;
      s.enemy.hp = after;
      const line = damageText(s.player, s.enemy, hit, after, s.enemy.hpMax);
      pushLog(s, line);
      engine.fire({ type: "combat:damage", text: line, data: damageData(s.player, s.enemy, hit, before, after, false) }, depth);
      if (after <= 0) { finish("player", depth + 1); return true; }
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
        const amount = Math.max(0, Math.round(Number(effect.heal) || 0));
        const before = s.player.hp;
        s.player.hp = clamp(before + amount, 0, s.player.hpMax);
        const healed = s.player.hp - before;
        const line = `${s.player.name} uses ${name} and recovers ${healed} HP (${s.player.hp}/${s.player.hpMax}).`;
        pushLog(s, line);
        engine.fire({ type: "combat:heal", text: line, data: { targetId: s.player.id, amount: healed, source: "item", key, name } }, depth);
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
        if (bound) return; bound = true;   // init runs again on reset: subscribe only once
        engine.on("event:combat:start", (e) => mod.start(e.data || {}, e.depth + 1));
        engine.on("event:combat:action", (e) => mod.action(e.data || {}, e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        engine.slice("combat", defaults());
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
        const playerFirst = player.dex >= enemy.dex;
        fresh.turn = playerFirst ? "player" : "enemy";
        fresh.player = player;
        fresh.enemy = enemy;
        fresh.startedAtTick = engine.now.tick;
        fresh.startedAt = engine.now.text;
        fresh.log = [playerFirst
          ? `${player.name} faces ${enemy.name}. You move first.`
          : `${player.name} faces ${enemy.name}. ${enemy.name} is quicker and moves first.`];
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
        else if (action.id === "skills") {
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

      availableItems() {
        return usableItems(S().player);
      },

      // Exposed for tests and future UI: the chance tables DEX produces.
      critChance,
      dodgeChance,
      dodgeMoveChance,
      skills: SKILLS.map((skill) => ({ ...skill }))
    };
    return mod;
  }

  global.createCombatModule = createCombatModule;
})(window);
