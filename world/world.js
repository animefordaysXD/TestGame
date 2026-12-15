/* Living-world simulation: periodic corpse-triggered encounters, persistent schedules for
   named/saved NPCs, and autonomous faction incidents. Temporary spawns are never scheduled.
   This module owns only simulation state; characters, factions and town keep their own data. */
(function (global) {
  "use strict";
  const D = global.WorldData || {};
  const SET = D.settings || {};
  const CORPSE = D.corpseEncounters || {};
  const SCHEDULES = D.schedules && typeof D.schedules === "object" ? D.schedules : {};
  const DEVIATIONS = Array.isArray(D.deviations) ? D.deviations : [];
  const INCIDENTS = Array.isArray(D.incidents) ? D.incidents : [];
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
  const weightedPick = (rng, list) => {
    const total = list.reduce((sum, entry) => sum + Math.max(0, num(entry.weight, 1)), 0);
    if (!list.length || total <= 0) return list[0] || null;
    let roll = rng.next() * total;
    for (const entry of list) {
      roll -= Math.max(0, num(entry.weight, 1));
      if (roll < 0) return entry;
    }
    return list[list.length - 1];
  };
  const inRange = (hour, from, to) => from <= to ? hour >= from && hour < to : hour >= from || hour < to;

  function createWorldModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.world;
    const characters = () => engine.state.modules.characters || { named: {}, temp: {} };
    const charModule = () => engine.modules.get("characters");
    const factions = () => engine.modules.get("factions");
    const attraction = () => engine.modules.get("attraction");
    const locations = () => engine.state.modules.locations || {};
    const map = () => engine.modules.get("map");
    const mainCharacter = () => engine.state.modules.mainCharacter || {};

    const defaults = () => ({
      corpseChecks: {}, corpseCooldownUntil: null, lastCorpseEvent: null,
      incident: null, incidentCooldowns: {}, pendingAttackId: "",
      last: null, updatedAtTick: null
    });
    const normalize = () => {
      const s = engine.slice("world", defaults());
      if (!s.corpseChecks || typeof s.corpseChecks !== "object") s.corpseChecks = {};
      if (!Number.isFinite(Number(s.corpseCooldownUntil))) s.corpseCooldownUntil = null;
      if (!s.lastCorpseEvent || typeof s.lastCorpseEvent !== "object") s.lastCorpseEvent = null;
      if (!s.incident || typeof s.incident !== "object") s.incident = null;
      if (!s.incidentCooldowns || typeof s.incidentCooldowns !== "object") s.incidentCooldowns = {};
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      if (typeof s.pendingAttackId !== "string") s.pendingAttackId = "";
      return s;
    };

    const siteKeyFor = (locationId) => {
      const m = map();
      const site = m && typeof m.siteForLocation === "function" ? m.siteForLocation(locationId) : null;
      return site ? text(site.key) : "";
    };
    const currentLocationId = () => locations().currentId || "";
    const locationFor = (locationId) => {
      const state = locations();
      return state.locations && state.locations[locationId] ? state.locations[locationId] : null;
    };

    const corpseType = (corpse) => {
      const attr = attraction();
      if (attr && typeof attr.corpseType === "function") return attr.corpseType(corpse);
      const species = text(corpse.species || corpse.race);
      if (["dragon", "young_dragon", "giant_spider"].includes(species)) return "monstrous";
      if (text(corpse.nature) === "beast") return "animal";
      return "humanoid";
    };

    const eligibleCorpses = () => {
      const chars = charModule();
      const all = chars && typeof chars.remainsAt === "function" ? chars.remainsAt() : [];
      return all.filter((corpse) => {
        if (!corpse || corpse.state !== "dead") return false;
        const remains = corpse.remains || {};
        if (remains.cleaned === true) return false;
        if (text(corpse.source) === "corpse_event") return false;
        if (Array.isArray(corpse.tags) && corpse.tags.includes("corpse_encounter")) return false;
        return true;
      }).slice(0, Math.max(1, int(SET.maxEligibleCorpses, 80)));
    };

    const candidatesFor = (corpse) => {
      const siteKey = siteKeyFor(corpse.locationId);
      const type = corpseType(corpse);
      const list = [];
      const attr = attraction();
      if (attr && typeof attr.candidatesFor === "function") {
        const found = attr.candidatesFor(corpse, siteKey);
        for (const entry of Array.isArray(found) ? found : []) {
          list.push({
            key: text(entry.mob && entry.mob.key), name: text(entry.mob && entry.mob.name),
            race: text(entry.mob && entry.mob.race), species: text(entry.mob && entry.mob.species),
            nature: text(entry.mob && entry.mob.nature), archetype: entry.mob && entry.mob.archetype,
            levelRange: entry.mob && entry.mob.levelRange, relation: entry.mob && entry.mob.relation,
            weight: Math.max(1, num(entry.chance, 10)), mob: entry.mob
          });
        }
      }
      if (type === "humanoid") {
        for (const entry of Array.isArray(CORPSE.humanoidSpawns) ? CORPSE.humanoidSpawns : []) list.push({ ...entry, weight: 4 });
      }
      if (list.length) return list;
      const mobs = BESTIARY && Array.isArray(BESTIARY.mobs) ? BESTIARY.mobs : [];
      return mobs.filter((mob) => text(mob.nature) === "beast").map((mob) => ({
        key: text(mob.key), name: text(mob.name), race: text(mob.race), species: text(mob.race),
        nature: text(mob.nature), archetype: mob.archetype, levelRange: mob.levelRange,
        relation: mob.relation, weight: 2, mob
      }));
    };

    const corpseState = (id) => {
      const s = normalize();
      const key = text(id);
      if (!key) return null;
      if (!s.corpseChecks[key] || typeof s.corpseChecks[key] !== "object") {
        s.corpseChecks[key] = { checks: 0, encounters: 0, lastCheckTick: null, lastEncounterTick: null };
      }
      return s.corpseChecks[key];
    };

    const corpseChance = (corpse) => {
      const type = corpseType(corpse);
      const def = (CORPSE.byType || {})[type] || {};
      const base = num(def.chancePercent, 16) * num(def.modifier, 1);
      const loc = locationFor(corpse.locationId);
      const hostility = Math.max(0, num(loc && loc.hostility, 0));
      const wilderness = terrainIsWild(corpse.locationId) ? num(CORPSE.wildernessChanceBonus, 0.35) : 0;
      const relation = factions();
      const siteKey = siteKeyFor(corpse.locationId);
      const siteValue = relation && typeof relation.locationValue === "function" ? relation.locationValue(siteKey) : 0;
      const unrest = siteValue < 0 ? Math.min(10, Math.abs(siteValue) * 0.1) : 0;
      return clamp(base + hostility * num(CORPSE.hostilityChancePerPoint, 0.08) + wilderness + unrest, 0, 95);
    };

    const terrainIsWild = (locationId) => {
      const loc = locationFor(locationId);
      const biome = text(loc && loc.biomeKey);
      return ["forest", "grassland", "hills", "coast", "desert", "mountains", "swamp", "tundra", "jungle", "wasteland"].includes(biome);
    };

    const spawnCorpseEnemy = (corpse, candidate, depth) => {
      const chars = charModule();
      if (!chars || typeof chars.spawn !== "function") return null;
      const levelRange = Array.isArray(candidate.levelRange) ? candidate.levelRange : [1, 2];
      const lo = Math.max(1, int(levelRange[0], 1));
      const hi = Math.max(lo, int(levelRange[1], lo));
      const level = clamp(lo + Math.floor(engine.rng.next() * (hi - lo + 1)), 1, 100);
      const relation = Array.isArray(candidate.relation) ? candidate.relation : [-60, -35];
      const relMin = int(relation[0], -60);
      const relMax = Math.max(relMin, int(relation[1], -35));
      const relationValue = relMin + Math.floor(engine.rng.next() * (relMax - relMin + 1));
      const npc = chars.spawn(depth, {
        source: "corpse_event",
        name: candidate.name || candidate.key || "Scavenger",
        role: candidate.name || candidate.key || "Scavenger",
        occupation: candidate.name || candidate.key || "Scavenger",
        race: candidate.race || candidate.species || "human",
        species: candidate.species || candidate.race || "human",
        nature: candidate.nature || "beast",
        archetype: candidate.archetype || "beast",
        level,
        relation: { value: relationValue, type: "beast" },
        locationId: corpse.locationId,
        locationName: text((locationFor(corpse.locationId) || {}).name),
        mobKey: candidate.key || "",
        tags: ["corpse_encounter"],
        distant: true,
        investigating: { corpseId: corpse.id, corpseName: corpse.name, locationId: corpse.locationId, atTick: engine.now.tick }
      });
      return npc;
    };

    const checkCorpses = (options = {}) => {
      const s = normalize();
      const force = options.force === true;
      const every = Math.max(1, int(SET.corpseCheckEveryTicks, 6));
      if (!force && engine.now.tick % every !== 0) return { skipped: "tick" };
      if (s.corpseCooldownUntil !== null && engine.now.tick < int(s.corpseCooldownUntil, 0)) {
        return { skipped: "cooldown", until: s.corpseCooldownUntil };
      }
      const corpses = eligibleCorpses();
      if (!corpses.length) return { skipped: "no_corpses", checked: 0 };
      const maxChecks = Math.max(1, int(SET.maxCorpseChecksPerCycle, 24));
      let checked = 0;
      for (const corpse of corpses) {
        if (checked >= maxChecks) break;
        const state = corpseState(corpse.id);
        if (!state) continue;
        const perCooldown = Math.max(1, int(SET.corpsePerCorpseCooldownTicks, 12));
        if (state.lastEncounterTick !== null && engine.now.tick - int(state.lastEncounterTick, 0) < perCooldown) continue;
        const chance = corpseChance(corpse);
        const roll = engine.rng.next() * 100;
        state.checks += 1;
        state.lastCheckTick = engine.now.tick;
        checked += 1;
        if (roll >= chance) continue;
        const candidate = weightedPick(engine.rng, candidatesFor(corpse));
        if (!candidate) continue;
        const npc = spawnCorpseEnemy(corpse, candidate, 0);
        state.encounters += 1;
        state.lastEncounterTick = engine.now.tick;
        s.corpseCooldownUntil = engine.now.tick + Math.max(1, int(SET.corpseGlobalCooldownTicks, 18));
        s.lastCorpseEvent = {
          corpseId: corpse.id, corpseName: corpse.name, locationId: corpse.locationId,
          mobKey: text(candidate.key), mobName: text(candidate.name), npcId: npc ? npc.id : "",
          chancePercent: Math.round(chance * 10) / 10, roll: Math.round(roll * 10) / 10,
          cooldownUntil: s.corpseCooldownUntil, atTick: engine.now.tick
        };
        s.updatedAtTick = engine.now.tick;
        if (npc && corpse.locationId === currentLocationId() && SET.autoAttackHostileArrival !== false) {
          s.pendingAttackId = npc.id;
        }
        engine.fire({
          type: "world:corpseEncounter",
          text: `${npc ? npc.name : candidate.name} is drawn to ${corpse.name}.`,
          data: { ...s.lastCorpseEvent }
        }, 0);
        return { ok: true, ...s.lastCorpseEvent, checked };
      }
      s.updatedAtTick = engine.now.tick;
      return { skipped: "rolls", checked };
    };

    const consumePendingAttack = () => {
      const s = normalize();
      const id = text(s.pendingAttackId);
      s.pendingAttackId = "";
      if (!id) return null;
      const chars = characters();
      const npc = (chars.temp || {})[id] || (chars.named || {})[id] || null;
      if (!npc || (npc.state && npc.state !== "alive") || !npc.stats || npc.stats.hpCurrent <= 0) return null;
      if (npc.locationId && npc.locationId !== currentLocationId()) return null;
      return npc;
    };

    // ---- schedules ------------------------------------------------------------------
    const scheduleKeyFor = (character) => {
      if (!character) return "default";
      const behavior = global.CharacterBehavior;
      const occupation = behavior && typeof behavior.occupationFor === "function"
        ? behavior.occupationFor(character.role || character.title, character.archetype)
        : text(character.occupation || character.role).toLowerCase();
      if (SCHEDULES[occupation]) return occupation;
      const role = text(character.occupation || character.role).toLowerCase();
      if (SCHEDULES[role]) return role;
      const archetype = text(character.archetype && character.archetype.key ? character.archetype.key : character.archetype).toLowerCase();
      if (SCHEDULES[archetype]) return archetype;
      return "default";
    };

    const baseActivity = (schedule, hour) => {
      const list = Array.isArray(schedule) ? schedule : SCHEDULES.default;
      return list.find((entry) => inRange(hour, int(entry.from, 0), int(entry.to, 24))) || list[list.length - 1] || { activity: "going about their business", phase: "day" };
    };

    const deviationChance = (character) => {
      const weights = character.behaviorWeights || {};
      const base = num(SET.deviationChancePercent, 12);
      const curious = num(weights.curious, 0) * 12;
      const sociable = num(weights.charismatic, 0) * 6 + num(weights.friendly, 0) * 4;
      const dutiful = num(weights.stoic, 0) * 8 + num(weights.noble, 0) * 5;
      const lazy = Array.isArray(character.traits) && character.traits.some((trait) => text(trait).toLowerCase() === "lazy") ? 8 : 0;
      return clamp(base + curious + sociable + lazy - dutiful, 1, 45);
    };

    const pickDeviation = (character) => {
      const weights = character.behaviorWeights || {};
      const list = DEVIATIONS.map((entry) => {
        const axis = num(weights[entry.weightAxis], 0);
        return { ...entry, weight: Math.max(0.2, num(entry.weight, 1) + axis * num(entry.delta, 0.1) * 10) };
      });
      return weightedPick(engine.rng, list);
    };

    const deviationActive = (character, hour, date) => {
      const dev = character.scheduleDeviation;
      if (!dev || typeof dev !== "object") return null;
      if (text(dev.day) !== date) return null;
      if (!inRange(hour, int(dev.from, 0), int(dev.to, 24))) return null;
      return dev;
    };

    const updateSchedule = (character, hour = engine.now.hour, date = engine.now.date) => {
      if (!character || !character.id) return null;
      const authored = Array.isArray(character.schedule) && character.schedule.length ? character.schedule : null;
      const scheduleKey = authored ? "authored" : scheduleKeyFor(character);
      let activity = baseActivity(authored || SCHEDULES[scheduleKey], hour);
      let deviated = deviationActive(character, hour, date);
      if (!deviated && text(character.lastDeviationDay) !== date) {
        character.lastDeviationDay = date;
        if (engine.rng.next() * 100 < deviationChance(character)) {
          const picked = pickDeviation(character);
          if (picked) {
            deviated = {
              id: picked.id, day: date, from: hour,
              to: (hour + Math.max(1, int(SET.deviationDurationHours, 4))) % 24,
              activity: picked.activity, phase: picked.phase, label: picked.label
            };
            character.scheduleDeviation = deviated;
          }
        }
      }
      if (deviated) activity = { activity: deviated.activity, phase: deviated.phase || "deviation" };
      const siteKey = text(activity.site || activity.siteKey);
      const result = {
        activity: text(activity.activity) || "going about their business",
        phase: text(activity.phase) || "day",
        hour, scheduleKey, deviation: !!deviated, deviationLabel: deviated ? text(deviated.label) : "",
        siteKey
      };
      if (siteKey) {
        const mapModule = map();
        const site = mapModule && typeof mapModule.siteFor === "function" ? mapModule.siteFor(siteKey) : null;
        if (site && site.id) character.locationId = site.id;
      }
      character.activity = result;
      return result;
    };

    const updateAllSchedules = () => {
      const chars = characters();
      const max = Math.max(1, int(SET.maxTrackedNamed, 80));
      const named = Object.values(chars.named || {}).slice(0, max);
      const savedTemp = Object.values(chars.temp || {}).filter((character) => character.saved === true).slice(0, max);
      const updated = [];
      for (const character of [...named, ...savedTemp]) {
        if (!character || character.state && character.state !== "alive") continue;
        const result = updateSchedule(character);
        if (result) updated.push({ id: character.id, name: character.name, ...result });
      }
      return updated;
    };

    const scheduleFor = (id) => {
      const chars = characters();
      const character = (chars.named || {})[id] || (chars.temp || {})[id] || null;
      if (!character) return null;
      if (!character.saved && !(chars.named || {})[id]) return null; // temporary spawns are not scheduled
      return character.activity ? { ...character.activity } : updateSchedule(character);
    };

    // ---- autonomous incidents -------------------------------------------------------
    const incidentActive = () => {
      const events = engine.state.modules.events;
      if (events && events.active === true) return true;
      const combat = engine.state.modules.combat;
      return !!(combat && combat.active === true);
    };

    const chooseRole = (def) => {
      const roles = Array.isArray(def && def.roles) && def.roles.length ? def.roles : ["Villager"];
      const role = roles[Math.floor(engine.rng.next() * roles.length)];
      return { role, archetype: def.archetype || "peasant", faction: def.faction || "" };
    };

    const findOrSpawnParticipant = (locationId, side, def, depth) => {
      const chars = charModule();
      if (!chars) return null;
      const wanted = chooseRole(def);
      const living = Object.values(characters().temp || {}).filter((character) =>
        character && character.locationId === locationId && character.state === "alive"
        && character.source === "populace" && text(character.role) === wanted.role);
      if (living.length) return living[0];
      return chars.spawn(0, {
        source: "incident",
        name: wanted.role,
        role: wanted.role,
        occupation: wanted.role,
        archetype: wanted.archetype,
        level: Math.max(1, int(mainCharacter().character && mainCharacter().character.level, 1)),
        relation: { value: side === "aggressor" ? -55 : 10, type: side === "aggressor" ? "bandit" : "neutral" },
        locationId,
        factions: { public: wanted.faction ? [wanted.faction] : [], hidden: [] },
        tags: ["incident", side]
      });
    };

    const maybeIncident = (data, depth = 0) => {
      const s = normalize();
      if (s.incident && s.incident.active) return null;
      if (incidentActive()) return null;
      const locationId = text(data && data.id);
      if (!locationId) return null;
      const siteKey = siteKeyFor(locationId);
      if (!siteKey) return null;
      const cooldown = Math.max(1, int(SET.incidentCooldownTicks, 48));
      const last = int(s.incidentCooldowns[siteKey], -cooldown);
      if (engine.now.tick - last < cooldown) return null;
      const loc = locationFor(locationId);
      const hostility = Math.max(0, num(loc && loc.hostility, 0));
      const faction = factions();
      const siteValue = faction && typeof faction.locationValue === "function" ? faction.locationValue(siteKey) : 0;
      const chance = clamp(num(SET.incidentChancePercent, 9) + (hostility - 50) * 0.12 + Math.max(0, -siteValue) * 0.08, 0, 45);
      const roll = engine.rng.next() * 100;
      if (roll >= chance) return null;
      const template = weightedPick(engine.rng, INCIDENTS);
      if (!template) return null;
      const participants = [];
      const sides = ["aggressor", "victim", "responder"].slice(0, Math.max(1, int(SET.incidentMaxParticipants, 3)));
      for (const side of sides) {
        const def = template[side];
        if (!def) continue;
        const person = findOrSpawnParticipant(locationId, side, def, depth + 1);
        if (person) participants.push({
          id: person.id, name: person.name, role: person.role || def.label || side,
          side, faction: def.faction || "", hostility: side === "aggressor" ? "aggressor" : "victim"
        });
      }
      if (!participants.length) return null;
      s.incident = {
        active: true, phase: "choice", templateId: text(template.id), title: text(template.label),
        text: text(template.text), locationId, siteKey, participants,
        options: (Array.isArray(template.options) ? template.options : []).map((option) => ({
          key: text(option.key), label: text(option.label), target: text(option.target)
        })),
        startedAtTick: engine.now.tick
      };
      s.incidentCooldowns[siteKey] = engine.now.tick;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "world:incident",
        text: s.incident.title,
        data: { ...s.incident, participants: participants.map((entry) => ({ ...entry })) }
      }, depth);
      return s.incident;
    };

    const resolveIncident = (optionKey, depth = 0) => {
      const s = normalize();
      const incident = s.incident;
      if (!incident || !incident.active) return null;
      const template = INCIDENTS.find((entry) => text(entry.id) === text(incident.templateId));
      const option = template && Array.isArray(template.options)
        ? template.options.find((entry) => text(entry.key) === text(optionKey)) : null;
      if (!option) return null;
      const relation = factions();
      const changed = [];
      for (const pair of Array.isArray(option.factionDeltas) ? option.factionDeltas : []) {
        if (!Array.isArray(pair)) continue;
        const key = text(pair[0]);
        const amount = int(pair[1], 0);
        if (relation && typeof relation.adjust === "function") {
          relation.adjust(key, amount, `incident: ${incident.title}`, depth + 1);
          changed.push({ key, amount });
        }
      }
      if (relation && typeof relation.adjustLocation === "function" && Number.isFinite(Number(option.locationDelta))) {
        relation.adjustLocation(incident.siteKey, int(option.locationDelta, 0), `incident: ${incident.title}`, depth + 1);
      }
      const chars = charModule();
      if (chars && typeof chars.remember === "function") {
        for (const person of incident.participants) {
          chars.remember(person.id, "world", `${incident.title}: the player chose ${option.label}.`, { option: option.key, incident: incident.templateId }, depth + 1);
        }
      }
      let target = null;
      if (option.target) {
        target = incident.participants.find((entry) => entry.side === option.target) || null;
      }
      incident.active = false;
      incident.phase = target ? "combat" : "resolved";
      incident.resolution = {
        option: text(option.key), label: text(option.label), changed,
        targetId: target ? target.id : "", targetName: target ? target.name : "", atTick: engine.now.tick
      };
      s.updatedAtTick = engine.now.tick;
      s.last = { incident: incident.templateId, option: option.key, changed, targetId: target ? target.id : "", atTick: engine.now.tick };
      engine.fire({
        type: "world:incidentResolved",
        text: target ? `You choose: ${option.label}. ${target.name} turns toward you.` : `You choose: ${option.label}.`,
        data: { ...incident.resolution, title: incident.title, siteKey: incident.siteKey }
      }, depth);
      return { ok: true, incident, targetId: target ? target.id : "", targetName: target ? target.name : "", changed };
    };

    const dismissIncident = () => {
      const s = normalize();
      s.incident = null;
      s.updatedAtTick = engine.now.tick;
      return true;
    };

    const mod = {
      name: "world", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          if (!data.id) return;
          const s = normalize();
          if (s.incident && s.incident.locationId && s.incident.locationId !== data.id) s.incident = null;
          maybeIncident(data, e.depth + 1);
          updateAllSchedules();
        });
        engine.on("event:character:saved", (e) => {
          const chars = characters();
          const character = (chars.named || {})[e.data && e.data.id];
          if (character) updateSchedule(character);
        });
        engine.on("event:combat:ended", () => {
          const s = normalize();
          if (s.incident && s.incident.phase === "combat") s.incident = null;
        });
      },
      onLoad(eng) { engine = eng; normalize(); updateAllSchedules(); },
      onTick() {
        const tick = engine.now.tick;
        if (tick % Math.max(1, int(SET.scheduleCheckEveryTicks, 12)) === 0) updateAllSchedules();
        if (tick % Math.max(1, int(SET.corpseCheckEveryTicks, 6)) === 0) checkCorpses();
      },
      checkCorpses,
      eligibleCorpses,
      corpseChance,
      consumePendingAttack,
      updateSchedule,
      updateAllSchedules,
      scheduleFor,
      maybeIncident,
      resolveIncident,
      dismissIncident,
      incident: () => normalize().incident ? {
        ...normalize().incident,
        participants: (normalize().incident.participants || []).map((entry) => ({ ...entry })),
        options: (normalize().incident.options || []).map((entry) => ({ ...entry }))
      } : null,
      pendingAttack: () => {
        const s = normalize();
        return s.pendingAttackId ? true : false;
      },
      status() {
        const s = normalize();
        return {
          lastCorpseEvent: s.lastCorpseEvent ? { ...s.lastCorpseEvent } : null,
          corpseCooldownUntil: s.corpseCooldownUntil,
          incident: mod.incident(),
          last: s.last ? { ...s.last } : null
        };
      }
    };
    return mod;
  }
  global.createWorldModule = createWorldModule;
})(typeof window !== "undefined" ? window : globalThis);
