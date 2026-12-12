/* Ambush module.
   `resolve()` separates detection/counter-ambush from consequences. The UI applies the
   returned damage before combat starts and passes `initiative` to the combat module. */
(function (global) {
  "use strict";
  const D = global.AmbushData || {};
  const SET = D.settings || {};
  const PROFILES = D.profiles && typeof D.profiles === "object" ? D.profiles : {};

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const num = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  function createAmbushModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.ambush;
    const equipment = () => engine.modules.get("equipment");
    const survival = () => engine.modules.get("survival");
    const body = () => global.CharacterBody;

    const defaults = () => ({ last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("ambush", defaults());
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const profileFor = (enemy) => {
      if (!enemy) return null;
      const archetype = enemy.archetype && enemy.archetype.key ? enemy.archetype.key : enemy.archetype;
      for (const key of [enemy.mobKey, enemy.species, enemy.race, archetype, enemy.role]) {
        const profile = PROFILES[text(key)];
        if (profile) return profile;
      }
      return null;
    };

    const awarenessFor = (player) => {
      if (!player) return 0;
      const stats = player.stats || {};
      const skills = player.skills || {};
      let awareness = num(stats.cun, 5) * 1.5 + num(stats.dex, 5) * 0.5 + num(stats.wil, 5) * 0.25;
      awareness += num(skills.hunting, 0) * 0.5 + num(skills.bow, 0) * 0.25;
      const surv = survival();
      if (surv && typeof surv.combatModifiers === "function") {
        const mods = surv.combatModifiers();
        awareness += num(mods.dodgeBonus, 0) * 100;
        awareness -= num(mods.movePenalty, 0) * 10;
      }
      if (body() && player.body && typeof body().penalties === "function") {
        awareness -= body().penalties(player.body).dodgePenalty * 10;
      }
      return Math.max(0, awareness);
    };

    const resolve = (enemy, player, context = {}) => {
      const s = normalize();
      const profile = profileFor(enemy);
      if (!profile || SET.enabled === false) {
        s.last = { outcome: "none", reason: "profile", enemyName: enemy ? enemy.name : "", atTick: engine.now.tick };
        return { ...s.last };
      }
      const awareness = awarenessFor(player);
      const ambushChance = clamp(
        num(profile.chance, 0.3) - awareness * num(SET.awarenessScale, 0.006),
        num(SET.minChance, 0.05),
        num(SET.maxChance, 0.8)
      );
      const counterChance = clamp(
        num(SET.counterBase, 0.1) + awareness * num(SET.counterScale, 0.012),
        0,
        num(SET.counterCap, 0.8)
      );
      const roll = Number(engine.rng.next());
      const enemyStr = num(enemy.stats && enemy.stats.str, 5);
      const playerStr = num(player && player.stats && player.stats.str, 5);
      const weapon = player && player.id === "main" && equipment() && typeof equipment().weaponFor === "function"
        ? equipment().weaponFor("main") : null;
      const condition = survival() && typeof survival().combatModifiers === "function"
        ? num(survival().combatModifiers().attackMultiplier, 1) : 1;
      let outcome = "none", damage = 0, initiative = "";
      if (roll < counterChance) {
        outcome = "counter";
        initiative = "player";
        damage = Math.max(1, Math.round((playerStr * 0.6 + (weapon ? weapon.damage : 0) + num(player.stats && player.stats.dex, 5) * 0.2) * condition));
      } else if (roll < counterChance + ambushChance) {
        outcome = "ambush";
        initiative = "enemy";
        damage = Math.max(1, Math.round(enemyStr * num(profile.opening, 1)));
      }
      s.last = {
        outcome, initiative, damage, awareness,
        ambushChance: Math.round(ambushChance * 1000) / 1000,
        counterChance: Math.round(counterChance * 1000) / 1000,
        roll: Math.round(roll * 1000) / 1000,
        enemyName: enemy.name || enemy.id || "",
        atTick: engine.now.tick, at: engine.now.text
      };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "ambush:resolved",
        text: outcome === "counter" ? `${player.name} spots the ambush and strikes first.`
          : outcome === "ambush" ? `${enemy.name} ambushes ${player.name}.`
            : "No ambush.",
        data: { ...s.last }
      }, 0);
      return { ...s.last };
    };

    const mod = {
      name: "ambush", depends: [],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
      },
      onLoad(eng) { engine = eng; normalize(); },
      resolve,
      profileFor,
      awarenessFor,
      last: () => normalize().last ? { ...normalize().last } : null,
      status() { return { last: normalize().last ? { ...normalize().last } : null }; }
    };
    return mod;
  }
  global.createAmbushModule = createAmbushModule;
})(typeof window !== "undefined" ? window : globalThis);
