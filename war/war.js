/* War module v1.0 — an independent, deterministic squad-battle simulation.
   It owns the `war` slice and depends on no other module. Units are squads on a grid;
   individual soldiers are rendered by the presentation layer, never simulated one by one.
   Run advance(n) to simulate n battle ticks, or autoResolve() to fight to a result. */
(function (global) {
  "use strict";

  const D = global.WarData;
  if (!D || !Array.isArray(D.units) || !Array.isArray(D.formations) || !Array.isArray(D.terrain))
    throw new Error("war/data.js must define WarData.units, .formations and .terrain");

  const SET = D.settings || {};
  const UNITS = new Map(D.units.map((unit) => [unit.key, unit]));
  const FORMATIONS = new Map(D.formations.map((formation) => [formation.key, formation]));
  const TERRAIN = new Map(D.terrain.map((terrain) => [terrain.key, terrain]));
  const BATTLES = new Map((D.battles || []).map((battle) => [battle.key, battle]));
  const ABILITIES = new Map((D.abilities || []).map((ability) => [ability.key, ability]));
  const ORDER_TYPES = new Set(["advance", "hold", "charge", "volley", "fallback"]);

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
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function createWarModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.war;
    const unitOf = (squad) => UNITS.get(squad.unit) || UNITS.values().next().value;
    const formationOf = (squad) => FORMATIONS.get(squad.formation) || FORMATIONS.get("line");
    const terrainOf = (s) => TERRAIN.get(s.terrain) || TERRAIN.get("plain");
    const abilityOf = (key) => ABILITIES.get(key) || null;
    const buffMultiplier = (squad, key) => (Array.isArray(squad.buffs) ? squad.buffs : [])
      .reduce((value, buff) => value * (num(buff[key], 1) || 1), 1);

    const defaults = () => ({
      active: false,
      phase: "idle",
      battleKey: "",
      name: "",
      terrain: "plain",
      width: clamp(int(SET.width, 64), 20, 120),
      height: clamp(int(SET.height, 24), 10, 60),
      tickSeconds: clamp(int(SET.tickSeconds, 5), 1, 60),
      tick: 0,
      nextSquadId: 1,
      sides: {
        player: { name: "Player", morale: 100, initial: 0 },
        enemy: { name: "Enemy", morale: 100, initial: 0 }
      },
      squads: {},
      log: [],
      result: null,
      startedAtTick: null,
      endedAtTick: null
    });

    const normalise = () => {
      const s = engine.slice("war", defaults());
      s.width = clamp(int(s.width, defaults().width), 20, 120);
      s.height = clamp(int(s.height, defaults().height), 10, 60);
      s.tickSeconds = clamp(int(s.tickSeconds, defaults().tickSeconds), 1, 60);
      s.tick = Math.max(0, int(s.tick, 0));
      s.nextSquadId = Math.max(1, int(s.nextSquadId, 1));
      if (!s.sides || typeof s.sides !== "object") s.sides = defaults().sides;
      for (const side of ["player", "enemy"]) {
        if (!s.sides[side] || typeof s.sides[side] !== "object") s.sides[side] = { name: side, morale: 100, initial: 0 };
        s.sides[side].name = text(s.sides[side].name) || (side === "player" ? "Player" : "Enemy");
        s.sides[side].morale = clamp(num(s.sides[side].morale, 100), 0, 100);
        s.sides[side].initial = Math.max(0, int(s.sides[side].initial, 0));
      }
      if (!s.squads || typeof s.squads !== "object" || Array.isArray(s.squads)) s.squads = {};
      if (!Array.isArray(s.log)) s.log = [];
      if (!s.result || typeof s.result !== "object") s.result = null;
      for (const squad of Object.values(s.squads)) {
        const unit = UNITS.get(squad.unit) || UNITS.values().next().value;
        squad.unit = unit.key;
        if (!FORMATIONS.has(squad.formation)) squad.formation = "line";
        squad.soldiers = Math.max(0, int(squad.soldiers, unit.soldiers));
        squad.initialSoldiers = Math.max(1, int(squad.initialSoldiers, Math.max(1, squad.soldiers)));
        squad.morale = clamp(num(squad.morale, unit.morale), 0, 100);
        squad.fatigue = clamp(num(squad.fatigue, 0), 0, 100);
        squad.cohesion = clamp(num(squad.cohesion, 1), 0.25, 1);
        squad.ammo = Math.max(0, int(squad.ammo, unit.ammo));
        squad.reload = Math.max(0, int(squad.reload, 0));
        squad.x = clamp(num(squad.x, 1), 0, s.width - 1);
        squad.y = clamp(num(squad.y, 1), 0, s.height - 1);
        squad.facing = num(squad.facing, squad.side === "enemy" ? 180 : 0);
        if (!squad.order || typeof squad.order !== "object") squad.order = { type: "hold", x: null, y: null, targetId: null };
        if (!ORDER_TYPES.has(squad.order.type)) squad.order.type = "hold";
        if (!Array.isArray(squad.engagedWith)) squad.engagedWith = [];
        if (!["formed", "routing", "fled", "destroyed"].includes(squad.status)) squad.status = "formed";
        squad.shock = Math.max(0, num(squad.shock, 0));
        squad.charging = squad.charging === true;
        if (!squad.cooldowns || typeof squad.cooldowns !== "object" || Array.isArray(squad.cooldowns)) squad.cooldowns = {};
        for (const key of Object.keys(squad.cooldowns)) squad.cooldowns[key] = Math.max(0, int(squad.cooldowns[key], 0));
        if (!Array.isArray(squad.buffs)) squad.buffs = [];
        squad.buffs = squad.buffs
          .filter((buff) => buff && typeof buff === "object" && buff.key)
          .map((buff) => ({
            key: text(buff.key), name: text(buff.name) || text(buff.key),
            remaining: Math.max(0, int(buff.remaining, 0)),
            attack: num(buff.attack, 1), defense: num(buff.defense, 1), speed: num(buff.speed, 1)
          }))
          .filter((buff) => buff.remaining > 0);
      }
      return s;
    };

    const addLog = (message) => {
      const s = normalise();
      s.log.push({ tick: s.tick, text: message });
      const limit = Math.max(10, int(SET.logLimit, 80));
      while (s.log.length > limit) s.log.shift();
    };

    const blockSize = (squad) => {
      const unit = unitOf(squad), formation = formationOf(squad);
      const frontage = Math.max(2, unit.frontage * formation.frontageMultiplier);
      const width = clamp(Math.round(frontage / 2 + Math.sqrt(Math.max(1, squad.soldiers)) / 8), 2, 9);
      const height = clamp(Math.round(squad.soldiers / Math.max(1, frontage * 3)), 1, 6);
      return { width, height };
    };

    const reachFor = (a, b) => 1.5 + (blockSize(a).width + blockSize(b).width) / 2;

    const armyOf = (side) => Object.values(normalise().squads).filter((squad) => squad.side === side);
    const formedOf = (side) => armyOf(side).filter((squad) => squad.status === "formed");

    const nearestEnemy = (squad) => {
      let best = null, bestDistance = Infinity;
      for (const other of Object.values(normalise().squads)) {
        if (other.side === squad.side || other.status !== "formed") continue;
        const d = distance(squad, other);
        if (d < bestDistance) { best = other; bestDistance = d; }
      }
      return best;
    };

    const targetOf = (squad) => {
      const s = normalise();
      if (squad.order.targetId && s.squads[squad.order.targetId] && s.squads[squad.order.targetId].status === "formed")
        return s.squads[squad.order.targetId];
      return nearestEnemy(squad);
    };

    const effectiveDefense = (squad, attacker = null) => {
      const unit = unitOf(squad), formation = formationOf(squad), terrain = terrainOf(normalise());
      let value = unit.defense * (1 + unit.armor * 0.03) * formation.defenseMultiplier * terrain.defenseMultiplier;
      value *= 0.75 + squad.cohesion * 0.25;
      value *= buffMultiplier(squad, "defense");
      if (attacker && unitOf(attacker).category === "cavalry") value *= formation.cavalryDefense;
      return Math.max(1, value);
    };

    const effectiveRangedDefense = (squad) => {
      const formation = formationOf(squad), terrain = terrainOf(normalise());
      return effectiveDefense(squad) * formation.rangedDefense * terrain.rangedDefense;
    };

    const effectiveAttack = (squad, { charging = false, flank = false } = {}) => {
      const unit = unitOf(squad), formation = formationOf(squad);
      let value = unit.attack;
      value *= 0.55 + (squad.morale / 100) * 0.45;
      value *= 1 - squad.fatigue / 250;
      value *= 0.75 + squad.cohesion * 0.25;
      value *= buffMultiplier(squad, "attack");
      if (charging) value *= unit.charge * formation.chargeMultiplier;
      if (flank) value *= 1.55;
      return Math.max(0.5, value);
    };

    const rollCasualties = (raw) => {
      const value = Math.max(0, raw);
      const whole = Math.floor(value);
      return whole + (engine.rng.next() < value - whole ? 1 : 0);
    };

    const applyCasualties = (squad, amount) => {
      const losses = Math.min(squad.soldiers, Math.max(0, int(amount, 0)));
      squad.soldiers -= losses;
      squad.shock += losses;
      if (squad.soldiers <= 0) {
        squad.soldiers = 0;
        squad.status = "destroyed";
      }
      return losses;
    };

    const moveToward = (squad, x, y, speed) => {
      const s = normalise();
      const dx = x - squad.x, dy = y - squad.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.05 || speed <= 0) return false;
      const step = Math.min(d, speed);
      squad.x = clamp(squad.x + (dx / d) * step, 0.5, s.width - 1.5);
      squad.y = clamp(squad.y + (dy / d) * step, 0.5, s.height - 1.5);
      squad.facing = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      return true;
    };

    const isFlank = (defender, attacker) => {
      const dx = attacker.x - defender.x, dy = attacker.y - defender.y;
      const d = Math.hypot(dx, dy) || 1;
      const angle = defender.facing * Math.PI / 180;
      const dot = Math.cos(angle) * (dx / d) + Math.sin(angle) * (dy / d);
      return dot < 0.25;
    };

    const createSquad = (side, spec, index) => {
      const s = normalise();
      const unit = UNITS.get(text(spec.unit));
      if (!unit) throw new Error(`War: unknown unit "${spec.unit}"`);
      const formation = FORMATIONS.has(spec.formation) ? spec.formation : "line";
      const soldiers = clamp(int(spec.soldiers, unit.soldiers), 1, 1000);
      const sideName = s.sides[side].name;
      const x = spec.x !== null && spec.x !== undefined && Number.isFinite(Number(spec.x))
        ? Number(spec.x) : (side === "player" ? 8 + index : s.width - 8 - index);
      const y = spec.y !== null && spec.y !== undefined && Number.isFinite(Number(spec.y))
        ? Number(spec.y) : s.height / 2;
      const terrain = terrainOf(s);
      const id = `sq_${s.nextSquadId++}`;
      const initialOrder = side === "enemy"
        ? (unit.range > 0 ? "volley" : unit.category === "cavalry" ? "charge" : "advance")
        : "hold";
      const squad = {
        id, side, unit: unit.key, name: text(spec.name) || `${unit.name} ${index + 1}`,
        soldiers, initialSoldiers: soldiers,
        morale: clamp(unit.morale + terrain.moraleModifier, 1, 100),
        fatigue: 0, cohesion: 1, ammo: unit.ammo, reload: 0,
        x: clamp(x, 0.5, s.width - 1.5), y: clamp(y, 0.5, s.height - 1.5),
        facing: num(spec.facing, side === "enemy" ? 180 : 0),
        formation,
        order: { type: initialOrder, x: null, y: null, targetId: null },
        status: "formed", routing: false, charging: false,
        engagedWith: [], shock: 0, lastCasualties: 0,
        cooldowns: {}, buffs: [],
        sideName
      };
      s.squads[id] = squad;
      return squad;
    };

    const armyMorale = (side) => {
      const formed = formedOf(side);
      const total = formed.reduce((sum, squad) => sum + squad.soldiers, 0);
      if (!total) return 0;
      return formed.reduce((sum, squad) => sum + squad.morale * squad.soldiers, 0) / total;
    };

    const strength = (side) => formedOf(side).reduce((sum, squad) => sum + squad.soldiers * (0.35 + squad.morale / 100 * 0.65), 0);

    const finish = (winner, reason) => {
      const s = normalise();
      if (s.phase === "ended") return s.result;
      s.phase = "ended";
      s.active = false;
      s.endedAtTick = engine.now.tick;
      const side = (key) => {
        const squads = armyOf(key);
        const soldiers = squads.reduce((sum, squad) => sum + squad.soldiers, 0);
        return {
          name: s.sides[key].name,
          soldiers,
          initial: s.sides[key].initial,
          lost: Math.max(0, s.sides[key].initial - soldiers),
          morale: Math.round(armyMorale(key)),
          squads: squads.length
        };
      };
      s.result = {
        winner,
        reason,
        tick: s.tick,
        battleKey: s.battleKey,
        name: s.name,
        player: side("player"),
        enemy: side("enemy")
      };
      addLog(winner === "draw" ? "Both armies are spent. The field is left to the crows."
        : `${winner === "player" ? s.sides.player.name : s.sides.enemy.name} holds the field (${reason}).`);
      engine.fire({ type: "war:ended", text: s.log[s.log.length - 1].text, data: clone(s.result) }, 0);
      return s.result;
    };

    const checkEnd = () => {
      const s = normalise();
      if (s.phase !== "fighting") return false;
      const player = formedOf("player").length;
      const enemy = formedOf("enemy").length;
      if (!player && !enemy) return !!finish("draw", "both armies broken");
      if (!player) return !!finish("enemy", "the player army broke");
      if (!enemy) return !!finish("player", "the enemy army broke");
      const playerMorale = armyMorale("player");
      const enemyMorale = armyMorale("enemy");
      s.sides.player.morale = Math.round(playerMorale);
      s.sides.enemy.morale = Math.round(enemyMorale);
      if (playerMorale <= clamp(int(SET.armyRoutMorale, 10), 0, 100)) return !!finish("enemy", "the player army routed");
      if (enemyMorale <= clamp(int(SET.armyRoutMorale, 10), 0, 100)) return !!finish("player", "the enemy army routed");
      const maxTicks = clamp(int(SET.maxTicks, 240), 10, 2000);
      if (s.tick >= maxTicks) {
        const p = strength("player"), e = strength("enemy");
        if (p > e * 1.05) return !!finish("player", "the field favours the player at dusk");
        if (e > p * 1.05) return !!finish("enemy", "the field favours the enemy at dusk");
        return !!finish("draw", "neither army could break the other");
      }
      return false;
    };

    const orderFor = (squad) => squad.order && ORDER_TYPES.has(squad.order.type) ? squad.order : { type: "hold" };

    const updateMovement = (squad) => {
      const s = normalise();
      const unit = unitOf(squad), formation = formationOf(squad), terrain = terrainOf(s);
      if (squad.status === "routing") {
        const speed = unit.speed * 2.2 * s.tickSeconds;
        moveToward(squad, squad.side === "player" ? -2 : s.width + 2, squad.y, speed);
        if ((squad.side === "player" && squad.x <= 0.6) || (squad.side === "enemy" && squad.x >= s.width - 1.6)) {
          squad.status = "fled";
          addLog(`${squad.name} scatters from the field.`);
        }
        return;
      }
      if (squad.status !== "formed") return;
      const order = orderFor(squad);
      const target = targetOf(squad);
      if (!target) return;

      let destination = null;
      let speed = unit.speed * formation.speedMultiplier * terrain.speedMultiplier * (1 - squad.fatigue / 300) * s.tickSeconds;
      speed *= buffMultiplier(squad, "speed");

      if (order.type === "hold") {
        // Hold ground, but a unit already touching the enemy still fights.
        if (distance(squad, target) <= reachFor(squad, target)) return;
      } else if (order.type === "fallback") {
        const dx = squad.x - target.x, dy = squad.y - target.y;
        const d = Math.hypot(dx, dy) || 1;
        destination = { x: squad.x + (dx / d) * 8, y: squad.y + (dy / d) * 8 };
        speed *= 1.15;
      } else if (order.type === "charge") {
        if (distance(squad, target) > reachFor(squad, target)) {
          destination = { x: target.x, y: target.y };
          speed *= 1.55;
          squad.charging = true;
        }
      } else if (order.type === "volley") {
        const inRange = distance(squad, target) <= unit.range + blockSize(squad).width / 2;
        if (!inRange || squad.ammo <= 0) destination = { x: target.x, y: target.y };
      } else {
        const hasPoint = order.x !== null && order.x !== undefined && order.y !== null && order.y !== undefined
          && Number.isFinite(Number(order.x)) && Number.isFinite(Number(order.y));
        const point = hasPoint
          ? { x: Number(order.x), y: Number(order.y) }
          : { x: target.x, y: target.y };
        if (distance(squad, target) > reachFor(squad, target)) destination = point;
      }

      let moved = false;
      if (destination) moved = moveToward(squad, destination.x, destination.y, speed);
      if (moved) {
        squad.fatigue = clamp(squad.fatigue + (unit.category === "cavalry" ? 0.9 : 0.6), 0, 100);
        squad.cohesion = clamp(squad.cohesion - 0.003, 0.25, 1);
        squad.charging = order.type === "charge";
      } else {
        squad.fatigue = clamp(squad.fatigue + 0.15, 0, 100);
        squad.cohesion = clamp(squad.cohesion + 0.002, 0.25, 1);
      }
    };

    const resolveRanged = () => {
      const s = normalise();
      const volleys = [];
      for (const squad of Object.values(s.squads)) {
        if (squad.status !== "formed") continue;
        const unit = unitOf(squad);
        if (unit.range <= 0 || unit.ammo <= 0 || squad.ammo <= 0 || squad.reload > 0) continue;
        const order = orderFor(squad);
        if (order.type === "fallback") continue;
        const target = targetOf(squad);
        if (!target) continue;
        const range = unit.range + blockSize(squad).width / 2;
        const d = distance(squad, target);
        if (d > range) continue;
        const accuracy = clamp(1 - d / (unit.range * 2), 0.35, 1) * (0.8 + unit.discipline * 0.2);
        const raw = (squad.soldiers * unit.volleyDamage) / (effectiveRangedDefense(target) * 9) * accuracy * (0.8 + engine.rng.next() * 0.4);
        const casualties = rollCasualties(raw);
        applyCasualties(target, casualties);
        squad.ammo -= 1;
        squad.reload = Math.max(1, int(unit.reload, 2));
        squad.fatigue = clamp(squad.fatigue + 0.5, 0, 100);
        volleys.push({ attackerId: squad.id, attackerName: squad.name, targetId: target.id, targetName: target.name, casualties });
        if (casualties > 0) {
          engine.fire({
            type: "war:volley",
            text: `${squad.name} volleys ${target.name}: ${casualties} fall.`,
            data: { tick: s.tick, attackerId: squad.id, attackerName: squad.name, targetId: target.id, targetName: target.name, casualties, ammo: squad.ammo }
          }, 0);
        }
      }
      return volleys;
    };

    const resolveMelee = () => {
      const s = normalise();
      const attacks = [];
      const damage = {};
      for (const squad of Object.values(s.squads)) {
        if (squad.status !== "formed") continue;
        let target = null, best = Infinity;
        for (const other of Object.values(s.squads)) {
          if (other.side === squad.side || other.status !== "formed") continue;
          const d = distance(squad, other);
          if (d <= reachFor(squad, other) && d < best) { target = other; best = d; }
        }
        if (!target) continue;
        if (!squad.engagedWith.includes(target.id)) squad.engagedWith.push(target.id);
        if (!target.engagedWith.includes(squad.id)) target.engagedWith.push(squad.id);
        attacks.push({ attacker: squad, defender: target, flank: isFlank(target, squad), charging: squad.charging === true });
      }
      for (const entry of attacks) {
        const attack = effectiveAttack(entry.attacker, { charging: entry.charging, flank: entry.flank });
        const defense = effectiveDefense(entry.defender, entry.attacker) * 30;
        const raw = (entry.attacker.soldiers * attack) / defense * (0.8 + engine.rng.next() * 0.4);
        const casualties = rollCasualties(raw);
        damage[entry.defender.id] = (damage[entry.defender.id] || 0) + casualties;
      }
      let playerLosses = 0, enemyLosses = 0;
      for (const [id, amount] of Object.entries(damage)) {
        const squad = s.squads[id];
        if (!squad) continue;
        const lost = applyCasualties(squad, amount);
        if (squad.side === "player") playerLosses += lost; else enemyLosses += lost;
      }
      for (const entry of attacks) entry.attacker.charging = false;
      if (attacks.length) {
        engine.fire({
          type: "war:clash",
          text: `The lines clash. ${playerLosses} player and ${enemyLosses} enemy soldiers fall.`,
          data: { tick: s.tick, engagements: attacks.length, playerLosses, enemyLosses }
        }, 0);
      }
      return attacks.length;
    };

    const updateMorale = () => {
      const s = normalise();
      for (const squad of Object.values(s.squads)) {
        if (squad.status === "destroyed" || squad.status === "fled") { squad.shock = 0; continue; }
        if (squad.status === "routing") {
          squad.morale = clamp(squad.morale + 0.2, 0, 100);
          squad.shock = 0;
          continue;
        }
        const routedNearby = Object.values(s.squads).some((other) =>
          other.side === squad.side && other.status === "routing" && distance(squad, other) < 9);
        const shock = (squad.shock / Math.max(1, squad.initialSoldiers)) * 100 * 2.4
          + (squad.engagedWith.length > 1 ? 0.8 : 0)
          + (routedNearby ? 1.5 : 0)
          + (squad.soldiers < squad.initialSoldiers * 0.25 ? 1 : 0);
        const engaged = squad.engagedWith.length > 0;
        const recovery = engaged ? 0 : 0.4 + unitOf(squad).discipline * 0.2;
        squad.morale = clamp(squad.morale - shock + recovery, 0, 100);
        squad.shock = 0;
        if (engaged) {
          squad.fatigue = clamp(squad.fatigue + 0.9, 0, 100);
          squad.cohesion = clamp(squad.cohesion - 0.004, 0.25, 1);
        }
        const rout = clamp(int(SET.routMorale, 18), 0, 100);
        if (squad.morale <= rout && squad.status === "formed") {
          squad.status = "routing";
          squad.routing = true;
          squad.order = { type: "fallback", x: null, y: null, targetId: null };
          addLog(`${squad.name} breaks and runs.`);
          engine.fire({
            type: "war:routed",
            text: `${squad.name} breaks and runs.`,
            data: { tick: s.tick, squadId: squad.id, side: squad.side, name: squad.name }
          }, 0);
        }
      }
      s.sides.player.morale = Math.round(armyMorale("player"));
      s.sides.enemy.morale = Math.round(armyMorale("enemy"));
    };

    const aiAbilities = () => {
      const s = normalise();
      for (const squad of Object.values(s.squads)) {
        if (squad.side !== "enemy" || squad.status !== "formed") continue;
        const unit = unitOf(squad);
        for (const key of unit.abilities || []) {
          const def = abilityOf(key);
          if (!def || (squad.cooldowns[key] || 0) > 0) continue;
          const target = nearestEnemy(squad);
          if (!target) continue;
          if (def.kind === "damage") {
            if (distance(squad, target) <= num(def.range, 10)) {
              mod.ability(squad.id, key, { targetId: target.id });
              break;
            }
          } else if (distance(squad, target) < 30) {
            mod.ability(squad.id, key);
            break;
          }
        }
      }
    };

    const tickBattle = () => {
      const s = normalise();
      s.tick += 1;
      for (const squad of Object.values(s.squads)) {
        squad.shock = 0;
        squad.engagedWith = [];
        if (squad.reload > 0) squad.reload -= 1;
      }
      aiAbilities();
      for (const squad of Object.values(s.squads)) updateMovement(squad);
      resolveRanged();
      resolveMelee();
      updateMorale();
      for (const squad of Object.values(s.squads)) {
        for (const key of Object.keys(squad.cooldowns || {})) {
          if (squad.cooldowns[key] > 0) squad.cooldowns[key] -= 1;
        }
        squad.buffs = (squad.buffs || []).filter((buff) => {
          buff.remaining -= 1;
          return buff.remaining > 0;
        });
      }
      engine.fire({
        type: "war:tick",
        text: "",
        data: {
          tick: s.tick,
          playerMorale: s.sides.player.morale,
          enemyMorale: s.sides.enemy.morale
        }
      }, 0);
      checkEnd();
    };

    const status = () => {
      const s = normalise();
      return {
        active: s.active,
        phase: s.phase,
        name: s.name,
        terrain: s.terrain,
        width: s.width,
        height: s.height,
        tick: s.tick,
        tickSeconds: s.tickSeconds,
        sides: {
          player: { ...s.sides.player },
          enemy: { ...s.sides.enemy }
        },
        squads: Object.values(s.squads).map((squad) => ({
          id: squad.id, side: squad.side, unit: squad.unit, name: squad.name,
          soldiers: squad.soldiers, initialSoldiers: squad.initialSoldiers,
          morale: Math.round(squad.morale), fatigue: Math.round(squad.fatigue),
          ammo: squad.ammo, x: Math.round(squad.x * 10) / 10, y: Math.round(squad.y * 10) / 10,
          facing: Math.round(squad.facing), formation: squad.formation,
          status: squad.status, order: { ...squad.order },
          abilities: (unitOf(squad).abilities || []).map((key) => {
            const def = abilityOf(key) || {};
            return {
              key, name: def.name || key, kind: def.kind || "buff", target: def.target || "allies",
              range: num(def.range, 0), radius: num(def.radius, 0),
              cooldown: int(def.cooldown, 0), remaining: squad.cooldowns[key] || 0,
              ready: (squad.cooldowns[key] || 0) <= 0,
              description: def.description || ""
            };
          }),
          buffs: (squad.buffs || []).map((buff) => ({ ...buff })),
          block: blockSize(squad)
        })),
        log: s.log.slice(-12),
        result: s.result ? clone(s.result) : null
      };
    };

    const mod = {
      name: "war",
      depends: [],

      init(eng) {
        engine = eng;
        normalise();
        if (bound) return;
        bound = true;
      },

      onLoad(eng) {
        engine = eng;
        normalise();
      },

      start(options = {}) {
        const s = normalise();
        const source = options.battle ? BATTLES.get(text(options.battle)) : null;
        const setup = source ? clone(source) : clone(options);
        if (!setup || !setup.player || !setup.enemy)
          throw new Error("War: start needs player and enemy sides, or a known battle key.");
        if (!Array.isArray(setup.player.squads) || !setup.player.squads.length)
          throw new Error("War: the player side needs at least one squad.");
        if (!Array.isArray(setup.enemy.squads) || !setup.enemy.squads.length)
          throw new Error("War: the enemy side needs at least one squad.");

        const fresh = defaults();
        for (const key of Object.keys(fresh)) s[key] = fresh[key];
        s.active = true;
        s.phase = "deployment";
        s.battleKey = text(options.battle) || text(setup.key) || "";
        s.name = text(setup.name) || "A Battle";
        s.terrain = TERRAIN.has(setup.terrain) ? setup.terrain : "plain";
        s.width = clamp(int(setup.width, s.width), 20, 120);
        s.height = clamp(int(setup.height, s.height), 10, 60);
        s.tickSeconds = clamp(int(setup.tickSeconds, s.tickSeconds), 1, 60);
        s.sides.player.name = text(setup.player.name) || "Player";
        s.sides.enemy.name = text(setup.enemy.name) || "Enemy";

        setup.player.squads.forEach((spec, index) => createSquad("player", spec, index));
        setup.enemy.squads.forEach((spec, index) => createSquad("enemy", spec, index));
        s.sides.player.initial = armyOf("player").reduce((sum, squad) => sum + squad.initialSoldiers, 0);
        s.sides.enemy.initial = armyOf("enemy").reduce((sum, squad) => sum + squad.initialSoldiers, 0);
        s.sides.player.morale = Math.round(armyMorale("player"));
        s.sides.enemy.morale = Math.round(armyMorale("enemy"));
        s.startedAtTick = engine.now.tick;
        addLog(`${s.name}: ${s.sides.player.name} (${s.sides.player.initial}) against ${s.sides.enemy.name} (${s.sides.enemy.initial}).`);
        engine.fire({
          type: "war:started",
          text: s.name,
          data: {
            battleKey: s.battleKey, name: s.name, terrain: s.terrain,
            width: s.width, height: s.height,
            player: { ...s.sides.player }, enemy: { ...s.sides.enemy },
            squads: Object.keys(s.squads).length
          }
        }, 0);
        return status();
      },

      begin() {
        const s = normalise();
        if (s.phase !== "deployment") return status();
        s.phase = "fighting";
        addLog("The lines close.");
        engine.fire({ type: "war:began", text: s.name, data: { tick: s.tick } }, 0);
        return status();
      },

      order(squadId, type, options = {}) {
        const s = normalise();
        if (s.phase !== "fighting" && s.phase !== "deployment") return false;
        const squad = s.squads[text(squadId)];
        if (!squad || squad.status !== "formed") return false;
        if (!ORDER_TYPES.has(type)) return false;
        if (type === "volley" && unitOf(squad).range <= 0) return false;
        const target = options.targetId ? s.squads[options.targetId] : nearestEnemy(squad);
        if ((type === "charge" || type === "volley") && (!target || target.status !== "formed")) return false;
        const order = { type, x: null, y: null, targetId: null };
        if (type === "advance") {
          if (Number.isFinite(Number(options.x)) && Number.isFinite(Number(options.y))) {
            order.x = Number(options.x);
            order.y = Number(options.y);
          } else if (target) {
            order.x = target.x;
            order.y = target.y;
          }
        }
        if (type === "charge" || type === "volley") order.targetId = target.id;
        squad.order = order;
        if (type !== "charge") squad.charging = false;
        engine.fire({
          type: "war:order",
          text: `${squad.name}: ${type}${target && (type === "charge" || type === "volley") ? ` ${target.name}` : ""}.`,
          data: { tick: s.tick, squadId: squad.id, name: squad.name, order: { ...order } }
        }, 0);
        return true;
      },

      formation(squadId, key) {
        const s = normalise();
        const squad = s.squads[text(squadId)];
        if (!squad || squad.status !== "formed") return false;
        if (!FORMATIONS.has(key)) return false;
        squad.formation = key;
        engine.fire({
          type: "war:formation",
          text: `${squad.name} forms ${FORMATIONS.get(key).name.toLowerCase()}.`,
          data: { tick: s.tick, squadId: squad.id, formation: key }
        }, 0);
        return true;
      },

      ability(squadId, key, options = {}) {
        const s = normalise();
        if (s.phase !== "fighting") return false;
        const squad = s.squads[text(squadId)];
        if (!squad || squad.status !== "formed") return false;
        const def = abilityOf(text(key));
        if (!def) return false;
        const unit = unitOf(squad);
        if (!Array.isArray(unit.abilities) || !unit.abilities.includes(def.key)) return false;
        if ((squad.cooldowns[def.key] || 0) > 0) return false;

        if (def.kind === "damage") {
          const target = options.targetId ? s.squads[text(options.targetId)] : null;
          if (!target || target.side === squad.side || target.status !== "formed") return false;
          if (distance(squad, target) > num(def.range, 10)) return false;
          const radius = Math.max(0, num(def.radius, 0));
          const victims = Object.values(s.squads).filter((other) =>
            other.side !== squad.side && other.status === "formed" && distance(other, target) <= radius);
          let casualties = 0;
          for (const victim of victims) {
            const raw = num(def.damage, 0) * Math.max(1, squad.soldiers / 30) * (0.8 + engine.rng.next() * 0.4);
            const losses = applyCasualties(victim, rollCasualties(raw));
            victim.morale = clamp(victim.morale - num(def.moraleShock, 0), 0, 100);
            casualties += losses;
          }
          squad.cooldowns[def.key] = Math.max(1, int(def.cooldown, 6));
          squad.fatigue = clamp(squad.fatigue + 1.5, 0, 100);
          addLog(`${squad.name} casts ${def.name} on ${target.name}.`);
          engine.fire({
            type: "war:ability",
            text: `${squad.name} casts ${def.name}.`,
            data: {
              tick: s.tick, squadId: squad.id, name: squad.name, ability: def.key,
              abilityName: def.name, kind: def.kind, targetId: target.id,
              targetName: target.name, casualties, affected: victims.length,
              cooldown: squad.cooldowns[def.key]
            }
          }, 0);
          return true;
        }

        const radius = Math.max(0, num(def.radius, 0));
        const allies = Object.values(s.squads).filter((other) =>
          other.side === squad.side && other.status === "formed" && distance(other, squad) <= radius);
        for (const ally of allies) {
          ally.morale = clamp(ally.morale + num(def.morale, 0), 0, 100);
          const buff = {
            key: def.key, name: def.name, remaining: Math.max(1, int(def.duration, 1)),
            attack: num(def.attack, 1), defense: num(def.defense, 1), speed: num(def.speed, 1)
          };
          ally.buffs = (ally.buffs || []).filter((entry) => entry.key !== def.key);
          ally.buffs.push(buff);
        }
        squad.cooldowns[def.key] = Math.max(1, int(def.cooldown, 6));
        squad.fatigue = clamp(squad.fatigue + 0.8, 0, 100);
        addLog(`${squad.name} uses ${def.name}: ${allies.length} squad${allies.length === 1 ? "" : "s"} affected.`);
        engine.fire({
          type: "war:ability",
          text: `${squad.name} uses ${def.name}.`,
          data: {
            tick: s.tick, squadId: squad.id, name: squad.name, ability: def.key,
            abilityName: def.name, kind: def.kind, affected: allies.length,
            cooldown: squad.cooldowns[def.key]
          }
        }, 0);
        return true;
      },

      advance(ticks = 1) {
        const s = normalise();
        if (s.phase !== "fighting") return status();
        const count = clamp(int(ticks, 1), 1, 1000);
        for (let i = 0; i < count && s.phase === "fighting"; i++) tickBattle();
        return status();
      },

      autoResolve(maxTicks = null) {
        const s = normalise();
        if (s.phase === "deployment") mod.begin();
        const limit = clamp(int(maxTicks, int(SET.maxTicks, 240)), 1, 2000);
        let guard = 0;
        while (s.phase === "fighting" && guard++ < limit) tickBattle();
        if (s.phase === "fighting") finish("draw", "the battle would not end");
        return s.result ? clone(s.result) : null;
      },

      clear() {
        engine.state.modules.war = defaults();
        engine.fire({ type: "war:cleared", text: "The battlefield is empty.", data: {} }, 0);
        return status();
      },

      status,
      battle: () => clone(normalise()),
      squads: (side = null) => Object.values(normalise().squads)
        .filter((squad) => !side || squad.side === side)
        .map((squad) => ({ ...squad, order: { ...squad.order } }))
    };

    return mod;
  }

  global.createWarModule = createWarModule;
})(typeof window !== "undefined" ? window : globalThis);
