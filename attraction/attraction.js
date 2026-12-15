/* Corpse attraction module.
   A corpse is only a lure: this module decides whether a compatible creature notices it,
   then either sends an existing nearby creature to investigate or spawns one at the edge
   of the site. Spawning and detection are separate steps, and a per-corpse cooldown plus
   attraction cap prevents one body from summoning an endless stream of monsters. */
(function (global) {
  "use strict";
  const D = global.AttractionData || {};
  const SET = D.settings || {};
  const PROFILES = D.profiles && typeof D.profiles === "object" ? D.profiles : {};
  const BESTIARY = global.BestiaryData || null;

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

  function createAttractionModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.attraction;
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };
    const charModule = () => engine.modules.get("characters");
    const map = () => engine.modules.get("map");

    const defaults = () => ({ corpses: {}, sites: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("attraction", defaults());
      if (!s.corpses || typeof s.corpses !== "object" || Array.isArray(s.corpses)) s.corpses = {};
      if (!s.sites || typeof s.sites !== "object" || Array.isArray(s.sites)) s.sites = {};
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const siteKeyFor = (locationId, explicit) => {
      const given = text(explicit);
      if (given) return given;
      const m = map();
      const site = m && typeof m.siteForLocation === "function" ? m.siteForLocation(locationId) : null;
      return site ? text(site.key) : "";
    };

    const corpseType = (corpse) => {
      const stored = text(corpse && corpse.remains && corpse.remains.corpseType);
      if (stored) return stored;
      const species = text(corpse && (corpse.species || corpse.race));
      const anatomy = text(corpse && corpse.body && corpse.body.anatomy);
      if (["dragon", "young_dragon", "giant_spider"].includes(species)) return "monstrous";
      if (text(corpse && corpse.nature) === "beast") return "animal";
      if (anatomy && anatomy !== "human") return "animal";
      return "humanoid";
    };

    const freshness = (corpse) => {
      const created = Number(corpse && corpse.remains && corpse.remains.createdAtTick);
      if (!Number.isFinite(created)) return 1;
      const age = Math.max(0, Number(engine.now.tick) - created);
      const maxAge = Math.max(1, int(SET.maxCorpseAgeTicks, 432));
      const ratio = clamp(1 - age / maxAge, 0, 1);
      return clamp(num(SET.freshnessFloorPercent, 20) / 100 + ratio * (1 - num(SET.freshnessFloorPercent, 20) / 100), 0, 1);
    };

    const corpseState = (corpse) => {
      const s = normalize();
      const id = text(typeof corpse === "string" ? corpse : corpse && corpse.id);
      if (!id) return null;
      if (!s.corpses[id] || typeof s.corpses[id] !== "object") {
        s.corpses[id] = {
          id, name: text(corpse && corpse.name), locationId: text(corpse && corpse.locationId),
          type: text(corpse && corpse.type) || "humanoid", attractions: 0, investigators: 0,
          lastAtTick: null, lastChance: 0, lastRoll: null
        };
      }
      const state = s.corpses[id];
      if (corpse && typeof corpse === "object") {
        state.name = text(corpse.name) || state.name;
        state.locationId = text(corpse.locationId) || state.locationId;
        state.type = corpseType(corpse);
      }
      return state;
    };

    const mobDefs = () => {
      const list = BESTIARY && Array.isArray(BESTIARY.mobs) ? BESTIARY.mobs : [];
      return list.filter((mob) => mob && text(mob.key));
    };

    const siteMobKeys = (siteKey) => {
      if (!siteKey || !BESTIARY || !Array.isArray(BESTIARY.sites)) return null;
      const site = BESTIARY.sites.find((entry) => text(entry.key) === siteKey);
      if (!site || !Array.isArray(site.mobs)) return null;
      return new Set(site.mobs.map((entry) => text(entry.key)).filter(Boolean));
    };

    const profileForMob = (mob) => {
      const keys = [mob.key, mob.race, mob.species, mob.archetype, mob.nature];
      for (const key of keys) {
        const profile = PROFILES[text(key)];
        if (profile) return profile;
      }
      return PROFILES.default || null;
    };

    const compatible = (mob, profile, type, siteKey) => {
      if (!profile || profile.ignoreCorpses === true || profile.livingPreference === true) return false;
      const types = Array.isArray(profile.corpseTypes) ? profile.corpseTypes : [];
      if (!types.includes(type)) return false;
      if (profile.territorial === true) {
        const territory = Array.isArray(profile.territory) ? profile.territory.map(text) : [];
        if (territory.length && !territory.includes(siteKey)) return false;
      }
      const allowed = siteMobKeys(siteKey);
      if (allowed && !allowed.has(text(mob.key))) return false;
      return true;
    };

    const candidatesFor = (corpse, siteKey) => {
      const type = corpseType(corpse);
      const out = [];
      for (const mob of mobDefs()) {
        const profile = profileForMob(mob);
        if (!compatible(mob, profile, type, siteKey)) continue;
        const chance = clamp(num(profile.chancePercent, 10), 0, 100);
        if (chance <= 0) continue;
        out.push({ mob, profile, type, chance });
      }
      return out;
    };

    const weighted = (list) => {
      const total = list.reduce((sum, entry) => sum + Math.max(0, entry.chance), 0);
      if (total <= 0) return list[0] || null;
      let roll = engine.rng.next() * total;
      for (const entry of list) {
        roll -= Math.max(0, entry.chance);
        if (roll < 0) return entry;
      }
      return list[list.length - 1];
    };

    const livingAt = (locationId) => Object.values(characters().temp || {}).filter((character) =>
      character && character.locationId === locationId && character.state === "alive"
      && (!character.stats || character.stats.hpCurrent > 0));

    const spawnInvestigator = (candidate, corpse, context, depth) => {
      const mob = candidate.mob;
      const chars = characters();
      const existing = livingAt(corpse.locationId).find((character) =>
        !character.investigating
        && (text(character.mobKey) === text(mob.key) || text(character.species || character.race) === text(mob.race)));
      const investigating = {
        corpseId: text(corpse.id), corpseName: text(corpse.name),
        locationId: text(corpse.locationId), atTick: engine.now.tick
      };
      if (existing) {
        existing.investigating = { ...investigating };
        existing.distant = true;
        engine.fire({
          type: "attraction:investigating",
          text: `${existing.name} catches the scent and moves toward ${corpse.name}.`,
          data: { id: existing.id, name: existing.name, corpseId: corpse.id, corpseName: corpse.name, mobKey: text(mob.key), source: "existing" }
        }, depth);
        return { kind: "existing", id: existing.id, name: existing.name };
      }
      const levelRange = Array.isArray(mob.levelRange) ? mob.levelRange : [1, 1];
      const base = Math.max(1, int(context.level, int(levelRange[0], 1)));
      const lo = Math.max(1, int(levelRange[0], 1));
      const hi = Math.max(lo, int(levelRange[1], lo));
      const level = clamp(base + lo + Math.floor(engine.rng.next() * (hi - lo + 1)) - 1, 1, 100);
      const relation = Array.isArray(mob.relation) ? mob.relation : [-55, -35];
      const relationValue = clamp(int(relation[0], -55) + Math.floor(engine.rng.next() * (Math.max(0, int(relation[1], -35) - int(relation[0], -55)) + 1)), -100, -1);
      engine.fire({
        type: "character:spawn",
        text: `${mob.name} circles ${corpse.name} at the edge of ${context.name || "the area"}.`,
        data: {
          source: "attraction",
          name: mob.name,
          role: mob.name,
          race: mob.race,
          species: text(mob.race),
          nature: text(mob.nature) || "beast",
          tameable: mob.tameable === true,
          tameDifficulty: Math.max(0, int(mob.tameDifficulty, 0)),
          ageRange: Array.isArray(mob.ageRange) ? mob.ageRange.slice() : null,
          bounty: Number(mob.bounty) > 0 ? { amount: Math.max(0, int(mob.bounty, 0)), source: "bestiary" } : null,
          archetype: mob.archetype,
          level,
          relation: { value: relationValue, type: text(mob.relationType) || "beast" },
          locationId: corpse.locationId,
          locationName: context.name || "",
          mobKey: text(mob.key),
          investigating,
          distant: true,
          tags: ["attraction", "investigating"]
        }
      }, depth);
      charStateIncrement(corpse.id, "investigators");
      return { kind: "spawned", name: mob.name, mobKey: text(mob.key) };
    };

    const charStateIncrement = (corpseId, key) => {
      const s = normalize();
      const state = s.corpses[corpseId];
      if (state) state[key] = Math.max(0, int(state[key], 0)) + 1;
    };

    const investigatorsAt = (locationId) => livingAt(locationId).filter((character) => character.investigating);

    const processCorpse = (corpse, context, depth) => {
      const s = normalize();
      const state = corpseState(corpse);
      if (!state) return null;
      const max = Math.max(0, int(SET.maxAttractionsPerCorpse, 2));
      if (state.attractions >= max) return { skipped: "cap" };
      const cooldown = Math.max(1, int(SET.cooldownTicks, 6));
      if (state.lastAtTick !== null && engine.now.tick - int(state.lastAtTick, 0) < cooldown) return { skipped: "cooldown" };
      if (state.investigators >= Math.max(0, int(SET.maxInvestigatorsPerCorpse, 2))) return { skipped: "investigators" };
      const siteKey = siteKeyFor(corpse.locationId, context.siteKey);
      const siteState = siteKey ? s.sites[siteKey] : null;
      const siteCooldown = Math.max(1, int(SET.siteCooldownTicks, 60));
      if (siteState && siteState.lastAtTick !== null && engine.now.tick - int(siteState.lastAtTick, 0) < siteCooldown) {
        return { skipped: "site_cooldown" };
      }
      const candidates = candidatesFor(corpse, siteKey);
      if (!candidates.length) {
        engine.fire({
          type: "attraction:ignored",
          text: `Nothing nearby shows interest in ${corpse.name}.`,
          data: { corpseId: corpse.id, corpseName: corpse.name, type: state.type, siteKey }
        }, depth);
        return { skipped: "no_candidate", type: state.type };
      }
      const heading = weighted(candidates);
      const weight = num((SET.corpseWeights || {})[state.type], 60) / 100;
      const chance = clamp(heading.chance * weight * freshness(corpse) * (1 - state.attractions / Math.max(1, max)), 0, 100);
      const roll = engine.rng.next() * 100;
      state.lastChance = Math.round(chance * 10) / 10;
      state.lastRoll = Math.round(roll * 10) / 10;
      state.lastAtTick = engine.now.tick;
      if (roll >= chance) {
        engine.fire({
          type: "attraction:quiet",
          text: `${corpse.name} lies undisturbed.`,
          data: { corpseId: corpse.id, corpseName: corpse.name, type: state.type, chancePercent: state.lastChance, roll: state.lastRoll }
        }, depth);
        return { skipped: "roll", chance: state.lastChance, roll: state.lastRoll };
      }
      const atLocation = investigatorsAt(corpse.locationId).length;
      if (atLocation >= Math.max(1, int(SET.maxInvestigatorsPerLocation, 3)) && !livingAt(corpse.locationId).find((character) => !character.investigating)) {
        return { skipped: "location_cap" };
      }
      const result = spawnInvestigator(heading, corpse, context, depth + 1);
      state.attractions += 1;
      state.lastMobKey = text(heading.mob.key);
      if (siteKey) s.sites[siteKey] = { lastAtTick: engine.now.tick, corpseId: corpse.id };
      s.last = {
        corpseId: corpse.id, corpseName: corpse.name, type: state.type,
        mobKey: text(heading.mob.key), mobName: text(heading.mob.name),
        chancePercent: state.lastChance, roll: state.lastRoll,
        result: result.kind, id: result.id || "", atTick: engine.now.tick
      };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: result.kind === "existing" ? "attraction:investigating" : "attraction:spawned",
        text: result.kind === "existing" ? `${result.name} investigates ${corpse.name}.` : `${result.name} is drawn to ${corpse.name}.`,
        data: { ...s.last, corpseId: corpse.id, corpseName: corpse.name, mobKey: text(heading.mob.key), mobName: text(heading.mob.name), source: result.kind, id: result.id || "" }
      }, depth + 1);
      return { ok: true, ...s.last };
    };

    const processVisit = (locationId, context = {}, depth = 0) => {
      if (SET.enabled === false) return [];
      const id = text(locationId);
      if (!id) return [];
      const chars = charModule();
      const remains = chars && typeof chars.remainsAt === "function" ? chars.remainsAt(id) : [];
      const usable = remains.filter((corpse) => corpse && corpse.state === "dead");
      const results = [];
      for (const corpse of usable) results.push(processCorpse(corpse, {
        level: context.level, siteKey: context.siteKey, name: context.name || ""
      }, depth + 1));
      // Drop state only for missing corpses at this site; other sites keep their counters.
      const s = normalize();
      const liveIds = new Set(usable.map((corpse) => corpse.id));
      for (const [key, state] of Object.entries(s.corpses)) {
        if (state && state.locationId === id && !liveIds.has(key)) delete s.corpses[key];
      }
      return results;
    };

    // Investigating creatures may notice the player on a later visit.
    const resolveInvestigations = (locationId, depth = 0) => {
      const id = text(locationId);
      const s = normalize();
      const results = [];
      for (const character of investigatorsAt(id)) {
        const investigating = character.investigating || {};
        const corpseId = text(investigating.corpseId);
        const chars = characters();
        const stillThere = corpseId && ((chars.temp || {})[corpseId] || (chars.named || {})[corpseId]);
        if (!stillThere) {
          character.investigating = null;
          continue;
        }
        const roll = engine.rng.next() * 100;
        if (roll >= num(SET.hostileChancePercent, 45)) continue;
        character.investigating = null;
        character.distant = false;
        const current = character.relation ? Number(character.relation.value) : 0;
        character.relation = { value: Math.min(current, -60), type: (character.relation && character.relation.type) || "beast" };
        results.push({ id: character.id, name: character.name, corpseId });
        engine.fire({
          type: "attraction:confront",
          text: `${character.name} lifts its head from ${investigating.corpseName || "the corpse"} and turns toward you.`,
          data: { id: character.id, name: character.name, corpseId, corpseName: text(investigating.corpseName) }
        }, depth);
      }
      s.updatedAtTick = engine.now.tick;
      return results;
    };

    const mod = {
      name: "attraction", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          if (!data.id) return;
          resolveInvestigations(data.id, e.depth + 1);
          processVisit(data.id, data, e.depth + 1);
        });
      },
      onLoad(eng) { engine = eng; normalize(); },
      processVisit,
      processCorpse,
      resolveInvestigations,
      candidatesFor,
      corpseType,
      corpseState,
      profileForMob,
      status() {
        const s = normalize();
        return { corpses: Object.values(s.corpses).map((entry) => ({ ...entry })), last: s.last ? { ...s.last } : null };
      }
    };
    return mod;
  }
  global.createAttractionModule = createAttractionModule;
})(typeof window !== "undefined" ? window : globalThis);
