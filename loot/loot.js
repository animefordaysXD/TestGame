/* NPC loot module. Generates identity-appropriate corpse loot from data profiles and
   attaches it to the persistent remains. Creatures are handled by the bestiary; encounter
   enemies keep their own hostility-based drop. This module owns no character state beyond
   a last-result record. */
(function (global) {
  "use strict";
  const D = global.LootData || {};
  const SET = D.settings || {};
  const PROFILES = D.profiles && typeof D.profiles === "object" ? D.profiles : {};
  const ROLE_PROFILES = D.roleProfiles && typeof D.roleProfiles === "object" ? D.roleProfiles : {};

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
  const text = (value) => typeof value === "string" ? value.trim() : "";

  function createLootModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.loot;
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };

    const defaults = () => ({ last: null, generated: 0, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("loot", defaults());
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.generated))) s.generated = 0;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const roleKey = (character) => {
      const role = text(character && (character.role || character.title));
      if (!role) return "";
      if (ROLE_PROFILES[role]) return ROLE_PROFILES[role];
      const nap = role.toLowerCase();
      if (PROFILES[nap]) return nap;
      return "";
    };

    const profileFor = (character) => {
      if (!character) return PROFILES.default || null;
      const fromRole = roleKey(character);
      if (fromRole && PROFILES[fromRole]) return PROFILES[fromRole];
      const archetype = text(character.archetype && character.archetype.key ? character.archetype.key : character.archetype);
      const fromArchetype = archetype === "raider" ? "bandit" : archetype;
      if (fromArchetype && PROFILES[fromArchetype]) return PROFILES[fromArchetype];
      const species = text(character.species || character.race);
      if (species && PROFILES[species]) return PROFILES[species];
      const nature = text(character.nature);
      if (nature && PROFILES[nature]) return PROFILES[nature];
      return PROFILES.default || null;
    };

    const level = (character) => Math.max(1, int(character && character.level, 1));
    const isNamed = (character) => {
      if (!character) return false;
      const named = characters().named || {};
      if (named[character.id]) return true;
      return character.named === true || text(character.source) === "named";
    };

    const rarityForLevel = (character) => {
      const bands = Array.isArray(SET.rarityByLevel) ? SET.rarityByLevel : [];
      const lvl = level(character);
      const band = bands.find((entry) => lvl <= int(entry.maxLevel, 100)) || bands[bands.length - 1];
      const list = band && Array.isArray(band.rarities) && band.rarities.length ? band.rarities : ["common"];
      return list[Math.floor(engine.rng.next() * list.length)];
    };

    const chanceFor = (entry, character, hostile) => {
      const base = clamp(num(entry.chance, 0), 0, 100);
      if (entry.guaranteed === true) return 100;
      const levelBonus = Math.max(0, level(character) - 1) * num(SET.levelChancePerLevel, 2.5);
      const hostilityBonus = hostile ? Math.max(0, num(entry.hostility, 0)) : 0;
      return clamp(base + levelBonus + hostilityBonus, 0, num(SET.maxLevelChance, 35) + base);
    };

    const rollCount = (entry, character) => {
      const min = Math.max(1, int(entry.min, 1));
      const max = Math.max(min, int(entry.max, min));
      const bonus = Math.floor(Math.max(0, level(character) - 1) / 4);
      return min + Math.floor(engine.rng.next() * (max - min + 1)) + bonus;
    };

    const addEntries = (list, character, hostile, target) => {
      for (const entry of Array.isArray(list) ? list : []) {
        if (!entry || typeof entry !== "object") continue;
        if (engine.rng.next() * 100 >= chanceFor(entry, character, hostile)) continue;
        const key = text(entry.key);
        if (key) target.items.push({ key, amount: rollCount(entry, character) });
      }
    };

    const addEquipment = (list, character, hostile, target) => {
      for (const entry of Array.isArray(list) ? list : []) {
        if (!entry || typeof entry !== "object") continue;
        if (engine.rng.next() * 100 >= chanceFor(entry, character, hostile)) continue;
        const key = text(entry.key);
        if (key) {
          target.equipment.push({ key });
          continue;
        }
        const drop = {};
        if (entry.kind === "weapon" || entry.kind === "armor") drop.kind = entry.kind;
        if (text(entry.weaponType)) drop.weaponType = text(entry.weaponType);
        if (text(entry.armorType)) drop.armorType = text(entry.armorType);
        drop.rarity = text(entry.rarity) || rarityForLevel(character);
        target.equipment.push(drop);
      }
    };

    // Build (but do not attach) the corpse loot. Context may supply hostility.
    const generate = (character, context = {}) => {
      const profile = profileFor(character);
      if (!profile || SET.enabled === false) return null;
      const hostile = num(context.hostility, 0) >= 60 || (character.relation && Number(character.relation.value) <= -31);
      const lvl = level(character);
      const [goldMin, goldMax] = Array.isArray(profile.gold) ? profile.gold : [0, 0];
      let gold = int(goldMin, 0) + Math.floor(engine.rng.next() * (Math.max(0, int(goldMax, 0) - int(goldMin, 0)) + 1));
      gold = Math.max(0, Math.round(gold + (lvl - 1) * num(SET.levelGoldPerLevel, 1.4)));
      if (profile.hostilityCoins && hostile) gold += Math.max(0, Math.round(num(context.hostility, 50) / 10));
      const loot = { gold, items: [], equipment: [], profile: profile.label || "", hostility: hostile, level: lvl };

      addEntries(profile.items, character, hostile, loot);
      addEquipment(profile.guaranteed, character, hostile, loot);
      addEquipment(profile.equipment, character, hostile, loot);

      if (isNamed(character)) {
        const named = PROFILES.named;
        if (named) {
          addEntries(named.special || named.items, character, hostile, loot);
          addEquipment(named.equipment, character, hostile, loot);
          loot.named = true;
          gold += 8 + lvl * 2;
          loot.gold = gold;
        }
      }

      // A guaranteed entry can also roll randomly; collapse exact duplicates but keep
      // separate rolls of stackable items.
      const seenEquipment = new Set();
      loot.equipment = loot.equipment.filter((entry) => {
        const token = entry.key || `${entry.kind}:${entry.rarity}:${entry.weaponType || entry.armorType || ""}`;
        if (seenEquipment.has(token)) return false;
        seenEquipment.add(token);
        return true;
      });
      return loot;
    };

    const attach = (character, context = {}, depth = 0) => {
      if (!character || !character.id) return null;
      if (character.mobKey) return null;                 // bestiary creatures own their loot
      if (text(character.source) === "encounter") return null; // encounters own their drop
      const chars = characters();
      const stored = (chars.temp || {})[character.id] || (chars.named || {})[character.id];
      if (!stored) return null;
      if (stored.remains && stored.remains.loot) return stored.remains.loot;
      const loot = generate(stored, context);
      if (!loot) return null;
      if (typeof engine.modules.get("characters").attachRemains === "function") {
        engine.modules.get("characters").attachRemains(stored.id, { loot });
      } else {
        stored.remains = stored.remains || {};
        stored.remains.loot = loot;
      }
      const s = normalize();
      s.last = { id: stored.id, name: stored.name, profile: loot.profile, gold: loot.gold, items: loot.items.length, equipment: loot.equipment.length };
      s.generated += 1;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "loot:generated",
        text: `${stored.name}'s belongings are left on the body.`,
        data: { id: stored.id, name: stored.name, ...loot }
      }, depth);
      return loot;
    };

    const mod = {
      name: "loot", depends: ["characters", "equipment"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.loserId === "main") return;
          if (data.subdued) return;
          if (!["kill", "knockout", "incapacitated", "capture"].includes(text(data.outcome) || "kill")) return;
          const chars = characters();
          const loser = (chars.temp || {})[data.loserId] || (chars.named || {})[data.loserId];
          if (!loser) return;
          const encounters = engine.modules.get("encounters");
          let hostility = 0;
          if (encounters && typeof encounters.enemiesFor === "function") {
            const record = (encounters.enemiesFor() || []).find((enemy) => enemy.id === loser.id);
            if (record) hostility = Number(record.hostility) || 0;
          }
          attach(loser, { hostility, outcome: data.outcome }, e.depth + 1);
        });
      },
      onLoad(eng) { engine = eng; normalize(); },
      profileFor,
      generate,
      attach,
      rarityForLevel,
      status() {
        const s = normalize();
        return { last: s.last ? { ...s.last } : null, generated: s.generated };
      }
    };
    return mod;
  }
  global.createLootModule = createLootModule;
})(typeof window !== "undefined" ? window : globalThis);
