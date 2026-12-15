/* Named NPC module v0.1.
   Owns persistent world records for authored unique NPCs. A named record is deliberately
   separate from the player's journal: it can own a live characters.named instance marked
   `journalExempt`, but that instance never creates a card, ledger entry or residence.
   The module also provides individual recruitment gates, consequences, knowledge/memory,
   contextual quest offers and deterministic off-screen world activity. */
(function (global) {
  "use strict";
  const D = global.NamedData || {};
  const TOWN = global.TownData || {};
  const SET = D.settings && typeof D.settings === "object" ? D.settings : {};
  const DEF_LIST = Array.isArray(D.npcs) ? D.npcs : [];
  const DEFS = Object.fromEntries(DEF_LIST.filter((entry) => entry && text(entry.id)).map((entry) => [text(entry.id), entry]));
  const TEMPLATES = Array.isArray(D.quests) ? D.quests : [];
  const ACTIVITIES = Array.isArray(D.worldActivities) ? D.worldActivities : [];
  const WORLD_EVERY = Math.max(1, Math.round(Number(SET.worldEventEveryTicks) || 36));
  const MAX_WORLD_EVENTS = Math.max(1, Math.round(Number(SET.maxWorldEvents) || 64));
  const MAX_MEMORIES = Math.max(1, Math.round(Number(SET.maxMemories) || 32));
  const MAX_KNOWLEDGE = Math.max(1, Math.round(Number(SET.maxKnowledge) || 48));
  const MAX_ACTIVE_QUESTS = Math.max(1, Math.round(Number(SET.maxActiveQuestsPerNpc) || 2));
  const OFFER_COOLDOWN = Math.max(1, Math.round(Number(SET.offerCooldownTicks) || 240));
  const DEFAULT_QUEST_CHANCE = clamp(Number(SET.defaultQuestChancePercent) || 55, 0, 100);
  const CONTAGION = clamp(Number(SET.contagionChancePercent) || 35, 0, 100);

  const TOWN_NPCS = Array.isArray(TOWN.npcs) ? TOWN.npcs : [];
  const TOWN_NPC_BY_ID = new Map(TOWN_NPCS.map((npc) => [text(npc.id), npc]));

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function int(value, fallback) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  }
  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function text(value) { return typeof value === "string" ? value.trim() : ""; }
  function strings(value, limit = 32) {
    return Array.isArray(value) ? value.map(text).filter(Boolean).slice(0, limit) : [];
  }
  function copyObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
  }

  function defaultAuthority(title) {
    const role = text(title).toLowerCase();
    if (/mayor|lord|lady|king|queen|commander|leader/.test(role)) return 90;
    if (/guildmaster|captain|officer|alderman/.test(role)) return 70;
    if (/healer|merchant|market|blacksmith|caravan|fixer/.test(role)) return 40;
    if (/guard|watch|soldier/.test(role)) return 45;
    return 15;
  }

  function defaultImportance(title) {
    const role = text(title).toLowerCase();
    if (/mayor|lord|lady|king|queen|commander|leader/.test(role)) return 90;
    if (/guildmaster|captain|officer|healer|merchant/.test(role)) return 65;
    if (/blacksmith|caravan|fixer|market/.test(role)) return 50;
    return 25;
  }

  function importanceTier(importance) {
    const v = int(importance, 0);
    if (v >= 80) return "major";
    if (v >= 45) return "notable";
    return "named";
  }

  function createNamedModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.named;
    const town = () => engine.modules.get("town");
    const factions = () => engine.modules.get("factions");
    const characters = () => engine.state.modules.characters || { named: {}, temp: {} };
    const charModule = () => engine.modules.get("characters");
    const mapModule = () => engine.modules.get("map");
    const locations = () => engine.state.modules.locations || {};
    const mainModule = () => engine.modules.get("mainCharacter");
    const partyModule = () => engine.modules.get("party");
    const crimeModule = () => engine.modules.get("crime");
    const worldModule = () => engine.modules.get("world");

    const defaults = () => ({
      records: {},
      worldEvents: [],
      playerBounty: null,
      last: null,
      lastWorldEvent: null,
      updatedAtTick: null
    });

    const siteKeyForLocation = (locationId) => {
      const m = mapModule();
      const site = m && typeof m.siteForLocation === "function" ? m.siteForLocation(locationId) : null;
      return site ? text(site.key) : "";
    };
    const locationIdForSite = (siteKey) => {
      const m = mapModule();
      const site = m && typeof m.siteFor === "function" ? m.siteFor(text(siteKey)) : null;
      return site && site.id ? text(site.id) : "";
    };
    const currentLocationId = () => text(locations().currentId);
    const currentSiteKey = () => siteKeyForLocation(currentLocationId());

    const namedIds = new Set(TOWN_NPCS.map((npc) => text(npc.id)).filter(Boolean));
    const isNamed = (id) => namedIds.has(text(id));
    const npcRaw = (id) => TOWN_NPC_BY_ID.get(text(id)) || null;

    const factionMembership = (id) => {
      const module = factions();
      if (module && typeof module.membershipFor === "function") return module.membershipFor(id);
      return { public: [], hidden: [] };
    };

    const createRecord = (npc) => {
      const def = DEFS[npc.id] || {};
      const importance = clamp(int(def.importance, defaultImportance(npc.title)), 0, 100);
      const membership = factionMembership(npc.id);
      return {
        id: text(npc.id),
        name: text(npc.name),
        title: text(npc.title),
        homeSiteKey: text(npc.site),
        siteKey: text(npc.site),
        locationId: locationIdForSite(npc.site),
        importance,
        tier: text(def.tier) || importanceTier(importance),
        authority: clamp(int(def.authority, defaultAuthority(npc.title)), 0, 100),
        courage: clamp(int(def.courage, 50), 0, 100),
        authorityFaction: text(def.authorityFaction) || (membership.public[0] || "town"),
        recruitable: def.recruitable === true,
        recruitmentReason: text(def.recruitmentReason),
        obligations: strings(def.obligations),
        goals: strings(def.goals),
        ambitions: strings(def.ambitions),
        bountyBase: Math.max(0, int(def.bountyBase, importance * 0.6)),
        worldActivities: strings(def.worldActivities, 8),
        alive: true,
        state: "alive",
        activity: null,
        relation: clamp(int(town() && town().npcRelation ? town().npcRelation(npc.id) : 10, 10), -100, 100),
        hostile: false,
        suspicion: 0,
        threatened: false,
        favors: [],
        promisesBroken: 0,
        flags: {},
        relationships: {},
        recruitment: {
          payment: Math.max(0, int(def.payment, 0)),
          requirements: Array.isArray(def.requirements) ? JSON.parse(JSON.stringify(def.requirements)) : [],
          joined: false,
          lastAttemptTick: null,
          refusals: 0
        },
        quests: { offered: [], accepted: [], completed: [], failed: [], cooldowns: {} },
        memories: [],
        knowledge: [],
        worldLog: [],
        aiIntentions: [],
        scheduleOverride: null,
        death: { atTick: null, at: "", cause: "", vacancy: "" },
        createdAtTick: engine.now.tick,
        createdAt: engine.now.text,
        updatedAtTick: engine.now.tick
      };
    };

    const normaliseQuests = (value) => {
      const source = copyObject(value);
      return {
        offered: Array.isArray(source.offered) ? source.offered.filter((entry) => entry && entry.id).slice(-32) : [],
        accepted: strings(source.accepted, 32),
        completed: strings(source.completed, 64),
        failed: strings(source.failed, 64),
        cooldowns: copyObject(source.cooldowns)
      };
    };

    const normaliseRecord = (record, npc) => {
      const def = DEFS[npc.id] || {};
      record.id = text(npc.id);
      record.name = text(npc.name);
      record.title = text(npc.title);
      record.homeSiteKey = text(npc.site);
      record.siteKey = text(record.siteKey) || record.homeSiteKey;
      record.locationId = text(record.locationId);
      record.importance = clamp(int(record.importance, int(def.importance, defaultImportance(npc.title))), 0, 100);
      record.tier = text(record.tier) || text(def.tier) || importanceTier(record.importance);
      record.authority = clamp(int(record.authority, int(def.authority, defaultAuthority(npc.title))), 0, 100);
      record.courage = clamp(int(record.courage, int(def.courage, 50)), 0, 100);
      record.authorityFaction = text(record.authorityFaction) || text(def.authorityFaction) || "town";
      record.recruitable = def.recruitable === undefined ? record.recruitable === true : def.recruitable === true;
      record.recruitmentReason = text(def.recruitmentReason) || text(record.recruitmentReason);
      record.obligations = strings(def.obligations).length ? strings(def.obligations) : strings(record.obligations);
      record.goals = strings(def.goals).length ? strings(def.goals) : strings(record.goals);
      record.ambitions = strings(def.ambitions).length ? strings(def.ambitions) : strings(record.ambitions);
      record.bountyBase = Math.max(0, int(record.bountyBase, int(def.bountyBase, record.importance * 0.6)));
      record.worldActivities = strings(def.worldActivities, 8).length ? strings(def.worldActivities, 8) : strings(record.worldActivities, 8);
      record.state = ["alive", "dead", "incapacitated", "captured"].includes(record.state) ? record.state : "alive";
      record.alive = record.state !== "dead" && record.alive !== false;
      if (record.state === "dead") record.alive = false;
      record.relation = clamp(int(record.relation, 10), -100, 100);
      record.hostile = record.hostile === true;
      record.suspicion = clamp(int(record.suspicion, 0), 0, 100);
      record.threatened = record.threatened === true;
      record.favors = Array.isArray(record.favors) ? record.favors.filter((entry) => entry && entry.summary).slice(-32) : [];
      record.promisesBroken = Math.max(0, int(record.promisesBroken, 0));
      record.flags = copyObject(record.flags);
      record.relationships = copyObject(record.relationships);
      record.recruitment = record.recruitment && typeof record.recruitment === "object" ? record.recruitment : {};
      record.recruitment.payment = Math.max(0, int(record.recruitment.payment, int(def.payment, 0)));
      record.recruitment.requirements = Array.isArray(def.requirements)
        ? JSON.parse(JSON.stringify(def.requirements))
        : (Array.isArray(record.recruitment.requirements) ? record.recruitment.requirements : []);
      record.recruitment.joined = record.recruitment.joined === true;
      record.recruitment.lastAttemptTick = Number.isFinite(Number(record.recruitment.lastAttemptTick))
        ? Math.round(Number(record.recruitment.lastAttemptTick)) : null;
      record.recruitment.refusals = Math.max(0, int(record.recruitment.refusals, 0));
      record.quests = normaliseQuests(record.quests);
      record.memories = Array.isArray(record.memories) ? record.memories.filter((entry) => entry && entry.summary).slice(-MAX_MEMORIES) : [];
      record.knowledge = Array.isArray(record.knowledge) ? record.knowledge.filter((entry) => entry && entry.summary).slice(-MAX_KNOWLEDGE) : [];
      record.worldLog = Array.isArray(record.worldLog) ? record.worldLog.filter((entry) => entry && entry.text).slice(-24) : [];
      record.aiIntentions = Array.isArray(record.aiIntentions)
        ? record.aiIntentions.filter((entry) => entry && entry.text).slice(-8) : [];
      record.scheduleOverride = record.scheduleOverride && typeof record.scheduleOverride === "object"
        ? {
            reason: text(record.scheduleOverride.reason),
            activity: text(record.scheduleOverride.activity) || "dealing with urgent business",
            siteKey: text(record.scheduleOverride.siteKey),
            untilTick: Number.isFinite(Number(record.scheduleOverride.untilTick)) ? Math.round(Number(record.scheduleOverride.untilTick)) : 0,
            startedAtTick: Number.isFinite(Number(record.scheduleOverride.startedAtTick)) ? Math.round(Number(record.scheduleOverride.startedAtTick)) : 0
          }
        : null;
      record.death = record.death && typeof record.death === "object" ? record.death : { atTick: null, at: "", cause: "", vacancy: "" };
      record.death.atTick = Number.isFinite(Number(record.death.atTick)) ? Math.round(Number(record.death.atTick)) : null;
      record.death.at = text(record.death.at);
      record.death.cause = text(record.death.cause);
      record.death.vacancy = text(record.death.vacancy);
      record.updatedAtTick = Number.isFinite(Number(record.updatedAtTick)) ? Math.round(Number(record.updatedAtTick)) : null;
      return record;
    };

    const normalize = () => {
      const s = engine.slice("named", defaults());
      if (!s.records || typeof s.records !== "object" || Array.isArray(s.records)) s.records = {};
      if (!Array.isArray(s.worldEvents)) s.worldEvents = [];
      s.worldEvents = s.worldEvents.filter((entry) => entry && entry.text).slice(-MAX_WORLD_EVENTS);
      if (!s.playerBounty || typeof s.playerBounty !== "object") s.playerBounty = null;
      else {
        s.playerBounty.amount = Math.max(0, int(s.playerBounty.amount, 0));
        s.playerBounty.source = text(s.playerBounty.source);
        s.playerBounty.reason = text(s.playerBounty.reason);
        s.playerBounty.atTick =Number.isFinite(Number(s.playerBounty.atTick)) ? Math.round(Number(s.playerBounty.atTick)) : null;
        if (!s.playerBounty.amount) s.playerBounty = null;
      }
      for (const npc of TOWN_NPCS) {
        const id = text(npc.id);
        if (!id) continue;
        if (!s.records[id] || typeof s.records[id] !== "object") s.records[id] = createRecord(npc);
        else normaliseRecord(s.records[id], npc);
      }
      for (const key of Object.keys(s.records)) {
        if (!namedIds.has(key)) delete s.records[key];
      }
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!s.lastWorldEvent || typeof s.lastWorldEvent !== "object") s.lastWorldEvent = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const record = (id) => normalize().records[text(id)] || null;
    const list = () => TOWN_NPCS.map((npc) => normalize().records[text(npc.id)]).filter(Boolean);

    const scheduleOverride = (id) => {
      const rec = record(id);
      if (!rec || !rec.scheduleOverride) return null;
      if (engine.now.tick < int(rec.scheduleOverride.untilTick, 0)) return { ...rec.scheduleOverride };
      rec.scheduleOverride = null;
      rec.updatedAtTick = engine.now.tick;
      return null;
    };

    const disruptSchedule = (id, options = {}, depth = 0) => {
      const rec = record(id);
      if (!rec || !rec.alive || rec.state !== "alive") return null;
      const ticks = Math.max(1, int(options.ticks, 12));
      const override = {
        reason: text(options.reason) || "urgent business",
        activity: text(options.activity) || "dealing with urgent business",
        siteKey: text(options.siteKey) || rec.homeSiteKey,
        untilTick: engine.now.tick + ticks,
        startedAtTick: engine.now.tick
      };
      rec.scheduleOverride = override;
      rec.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "named:scheduleChanged",
        text: `${rec.name} changes their routine: ${override.activity}.`,
        data: { id: rec.id, name: rec.name, ...override }
      }, depth);
      return { ...override };
    };

    const syncRecord = (rec) => {
      if (!rec) return null;
      const live = (characters().named || {})[rec.id] || (characters().temp || {})[rec.id] || null;
      const townModule = town();
      if (townModule && typeof townModule.npcRelation === "function") {
        rec.relation = clamp(int(townModule.npcRelation(rec.id), rec.relation), -100, 100);
      }
      if (live) {
        if (live.state && live.state !== "alive") {
          rec.state = live.state;
          if (live.state === "dead") {
            rec.alive = false;
            if (!rec.death.atTick) {
              rec.death = {
                atTick: engine.now.tick, at: engine.now.text,
                cause: text(live.outcome) || "violence", vacancy: rec.title
              };
            }
          }
        } else {
          rec.state = "alive";
          rec.alive = rec.death.atTick ? false : true;
        }
        if (live.locationId) rec.locationId = text(live.locationId);
        if (live.activity) rec.activity = { ...live.activity };
        if (live.siteKey) rec.siteKey = text(live.siteKey);
      }
      if (townModule && typeof townModule.npcActivity === "function") {
        const activity = townModule.npcActivity(rec.id);
        if (activity) {
          rec.activity = { ...activity };
          if (activity.siteKey) rec.siteKey = text(activity.siteKey);
        }
      }
      if (!rec.locationId) rec.locationId = locationIdForSite(rec.siteKey || rec.homeSiteKey);
      return rec;
    };

    const syncAll = () => {
      for (const rec of list()) syncRecord(rec);
      return list();
    };

    const ensureLive = (id, depth = 0) => {
      const rec = record(id);
      if (!rec || !rec.alive) return null;
      const chars = characters();
      const existing = (chars.named || {})[rec.id] || (chars.temp || {})[rec.id] || null;
      if (existing) {
        syncRecord(rec);
        return existing;
      }
      const charsMod = charModule();
      const townModule = town();
      if (!charsMod || typeof charsMod.ensureNamed !== "function" || !townModule || typeof townModule.npcProfile !== "function") return null;
      const profile = townModule.npcProfile(rec.id);
      if (!profile) return null;
      const raw = npcRaw(rec.id) || {};
      const membership = factionMembership(rec.id);
      const activity = rec.activity || (typeof townModule.npcActivity === "function" ? townModule.npcActivity(rec.id) : null);
      const locationId = rec.locationId || locationIdForSite(rec.siteKey || rec.homeSiteKey);
      const result = charsMod.ensureNamed(depth + 1, {
        id: rec.id,
        name: profile.name,
        role: profile.title,
        occupation: profile.occupation,
        archetype: profile.archetype,
        level: profile.level,
        age: profile.age === null || profile.age === undefined ? undefined : profile.age,
        gender: profile.gender || undefined,
        race: profile.race,
        personality: profile.personality || undefined,
        traits: Array.isArray(profile.traits) ? profile.traits.slice() : undefined,
        behavior: profile.behavior && Object.keys(profile.behavior).length ? { ...profile.behavior } : undefined,
        voice: profile.voice,
        greeting: profile.greeting,
        background: profile.background,
        knownTopics: (raw.topics || []).map((topic) => topic.label),
        relation: { value: rec.relation, type: "neutral" },
        factions: membership,
        locationId,
        schedule: Array.isArray(raw.schedule) ? raw.schedule.map((entry) => ({ ...entry })) : null,
        activity: activity ? { ...activity } : null,
        source: "named",
        namedOrigin: "world",
        journalExempt: true,
        townId: rec.id,
        saved: true
      });
      if (result && result.ok) {
        if (result.character) {
          result.character.journalExempt = true;
          result.character.namedOrigin = "world";
          result.character.townId = rec.id;
          result.character.source = "named";
        }
        syncRecord(rec);
      }
      return result && result.character ? result.character : null;
    };

    const ensureAllLive = () => {
      for (const rec of list()) {
        if (rec.alive) ensureLive(rec.id, 0);
        else syncRecord(rec);
      }
      const world = worldModule();
      if (world && typeof world.updateAllSchedules === "function") world.updateAllSchedules();
    };

    const remember = (rec, type, summary, options = {}) => {
      if (!rec || !text(summary)) return null;
      const entry = {
        type: text(type) || "event",
        summary: text(summary),
        source: text(options.source) || "direct",
        credibility: clamp(num(options.credibility, 1), 0, 1),
        atTick: engine.now.tick,
        at: engine.now.text
      };
      rec.memories.push(entry);
      if (rec.memories.length > MAX_MEMORIES) rec.memories = rec.memories.slice(-MAX_MEMORIES);
      rec.updatedAtTick = engine.now.tick;
      return entry;
    };

    const learn = (rec, event = {}) => {
      if (!rec || !text(event.summary)) return null;
      const entry = {
        eventId: text(event.eventId) || `named_${engine.now.tick}_${rec.knowledge.length + 1}`,
        summary: text(event.summary),
        source: text(event.source) || "report",
        fromId: text(event.fromId),
        credibility: clamp(num(event.credibility, 0.8), 0, 1),
        atTick: engine.now.tick,
        at: engine.now.text
      };
      rec.knowledge.push(entry);
      if (rec.knowledge.length > MAX_KNOWLEDGE) rec.knowledge = rec.knowledge.slice(-MAX_KNOWLEDGE);
      rec.updatedAtTick = engine.now.tick;
      return entry;
    };

    const shareKnowledge = (fromId, toId, event = {}, depth = 0) => {
      const from = record(fromId);
      const to = record(toId);
      if (!from || !to || from.id === to.id) return null;
      const summary = text(event.summary) || `${from.name} shared a report about ${text(event.topic) || "the road"}.`;
      const entry = learn(to, {
        summary, source: text(event.source) || "report", fromId: from.id,
        credibility: num(event.credibility, 0.75), eventId: event.eventId
      });
      addRelationship(from, to, num(event.relationship, 1), "shared information");
      addRelationship(to, from, num(event.relationship, 1), "shared information");
      engine.fire({
        type: "named:knowledgeShared",
        text: "",
        data: { fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, summary, source: entry.source }
      }, depth);
      return entry;
    };

    const propagateRumour = (fromId, event = {}, depth = 0) => {
      const from = record(fromId);
      if (!from || !from.alive) return null;
      const summary = text(event.summary);
      if (!summary) return null;
      const eventId = text(event.eventId) || `rumour_${engine.now.tick}_${from.id}`;
      const candidates = list().filter((rec) =>
        rec.alive && rec.id !== from.id && rec.siteKey === from.siteKey
        && !rec.knowledge.some((entry) => entry.eventId === eventId));
      if (!candidates.length) return null;
      const chance = clamp(CONTAGION + from.authority * 0.15, 0, 95);
      if (engine.rng.next() * 100 >= chance) return null;
      const target = candidates[Math.floor(engine.rng.next() * candidates.length)];
      if (!target) return null;
      const entry = learn(target, {
        summary, source: "rumour", fromId: from.id, credibility: 0.55, eventId
      });
      addRelationship(from, target, 1, "rumour");
      addRelationship(target, from, 1, "rumour");
      engine.fire({
        type: "named:knowledgeShared",
        text: "",
        data: { fromId: from.id, fromName: from.name, toId: target.id, toName: target.name, summary, source: "rumour" }
      }, depth);
      return entry;
    };

    const addRelationship = (a, b, amount, reason = "") => {
      if (!a || !b || a.id === b.id) return null;
      const current = a.relationships[b.id] && typeof a.relationships[b.id] === "object" ? a.relationships[b.id] : { value: 0 };
      current.value = clamp(int(current.value, 0) + int(amount, 0), -100, 100);
      current.reason = text(reason);
      current.lastTick = engine.now.tick;
      a.relationships[b.id] = current;
      return current;
    };

    const authorityGroup = (key) => {
      const value = text(key);
      if (value === "town_guard") return "town";
      return value || "town";
    };

    const witnessesAt = (siteKey, excludeId) => {
      const townModule = town();
      const venue = townModule && typeof townModule.venueView === "function" ? townModule.venueView(siteKey) : null;
      if (!venue || !Array.isArray(venue.npcs)) return 0;
      return Math.max(0, venue.npcs.filter((npc) => npc.id !== excludeId).length);
    };

    const threatResponse = (id, outcome = {}, options = {}) => {
      const rec = record(id);
      if (!rec || !rec.alive) return null;
      syncRecord(rec);
      const kind = text(outcome.outcome) || text(options.outcome) || "threat";
      const witnesses = Number.isFinite(Number(options.witnesses))
        ? Math.max(0, Math.round(Number(options.witnesses)))
        : witnessesAt(rec.siteKey, rec.id);
      const severity = rec.authority >= 80 ? 3 : rec.authority >= 40 ? 2 : 1;
      const defiance = rec.authority * 0.6 + rec.courage * 0.4;
      const reported = witnesses > 0 && rec.authority >= 35;
      const hostile = kind === "hostile" || (rec.authority >= 80 && (defiance >= 55 || reported));
      rec.threatened = true;
      rec.suspicion = clamp(rec.suspicion + severity * 8 + witnesses * 3, 0, 100);
      if (hostile) rec.hostile = true;
      if (reported && rec.authority >= 50) {
        const factionModule = factions();
        if (factionModule && typeof factionModule.adjust === "function") {
          factionModule.adjust(rec.authorityFaction, -Math.max(3, severity * 2), `threat against ${rec.name}`);
        }
        shareToAuthority(rec, `The player threatened ${rec.name} in ${rec.siteKey}.`, "threat report");
      }
      remember(rec, "threat", `The player threatened ${rec.name}${witnesses ? ` with ${witnesses} witness${witnesses === 1 ? "" : "es"}` : ""}.`, {
        source: "direct", credibility: 1
      });
      if (reported || hostile) {
        disruptSchedule(rec.id, {
          reason: "dealing with a threat",
          activity: rec.authority >= 50 ? "meeting with the watch" : "keeping a low profile",
          siteKey: rec.homeSiteKey,
          ticks: rec.authority >= 50 ? 24 : 12
        }, 1);
      }
      const response = { ok: true, id: rec.id, name: rec.name, kind, witnesses, severity, reported, hostile, defiance: Math.round(defiance) };
      engine.fire({
        type: "named:threatened",
        text: hostile
          ? `${rec.name} will not forget the threat.`
          : reported
            ? `${rec.name} reports the threat to the ${rec.authorityFaction}.`
            : `${rec.name} remembers the threat.`,
        data: { ...response }
      }, 0);
      return response;
    };

    const shareToAuthority = (source, summary, reason, depth = 0) => {
      if (!source) return [];
      const group = authorityGroup(source.authorityFaction);
      const out = [];
      for (const rec of list()) {
        if (!rec.alive || rec.id === source.id) continue;
        if (authorityGroup(rec.authorityFaction) !== group) continue;
        if (rec.authority < 15) continue;
        const chance = rec.id === "edric" ? 100 : CONTAGION;
        if (engine.rng.next() * 100 >= chance) continue;
        learn(rec, { summary, source: "official report", fromId: source.id, credibility: 0.9, eventId: `authority_${engine.now.tick}_${source.id}` });
        out.push(rec.id);
      }
      if (out.length) {
        engine.fire({
          type: "named:knowledgeShared",
          text: "",
          data: { fromId: source.id, fromName: source.name, toIds: out, summary, reason }
        }, depth);
      }
      return out;
    };

    const handleHarm = (id, data = {}) => {
      const rec = record(id);
      if (!rec) return null;
      syncRecord(rec);
      const live = (characters().named || {})[rec.id] || (characters().temp || {})[rec.id] || null;
      const outcome = text(data.outcome) || "kill";
      const locationId = text(live && live.locationId) || currentLocationId();
      const siteKey = siteKeyForLocation(locationId) || rec.siteKey;
      const crime = crimeModule();
      const action = outcome === "kill" ? "murder" : "assault";
      let recordCrime = null;
      if (crime && typeof crime.commit === "function") {
        const existing = crime.status && typeof crime.status === "function"
          ? ((crime.status() || {}).record || []) : [];
        const alreadyRecorded = existing.some((entry) =>
          entry && entry.victimId === rec.id && entry.atTick === engine.now.tick);
        if (!alreadyRecorded) {
          recordCrime = crime.commit(action, {
            victimId: rec.id, locationId, siteKey,
            witnessed: true, reported: true, known: true,
            witnessCount: Math.max(1, witnessesAt(siteKey, rec.id))
          }, 1);
        }
      }
      rec.hostile = true;
      rec.alive = outcome !== "kill" ? rec.alive : false;
      rec.state = outcome === "kill" ? "dead" : (outcome === "capture" ? "captured" : "incapacitated");
      if (outcome === "kill") {
        rec.alive = false;
        rec.death = {
          atTick: engine.now.tick, at: engine.now.text, cause: `killed by the player`,
          vacancy: rec.title
        };
      } else {
        disruptSchedule(rec.id, {
          reason: "recovering from violence",
          activity: "recovering from wounds",
          siteKey: rec.homeSiteKey,
          ticks: 48
        }, 1);
      }
      const townModule = town();
      if (townModule && typeof townModule.adjustNpcRelation === "function") {
        townModule.adjustNpcRelation(rec.id, -200, `violence against ${rec.name}`);
      }
      const factionModule = factions();
      if (factionModule && typeof factionModule.adjust === "function") {
        const key = rec.authorityFaction;
        const current = factionModule.value(key);
        factionModule.adjust(key, -Math.max(20, current + 90), `violence against ${rec.name}`);
        if (authorityGroup(key) === "town" && key !== "town") {
          const townValue = factionModule.value("town");
          factionModule.adjust("town", -Math.max(20, townValue + 85), `violence against ${rec.name}`);
        }
      }
      if (factionModule && typeof factionModule.adjustLocation === "function" && siteKey) {
        factionModule.adjustLocation(siteKey, -100, `violence against ${rec.name}`);
      }
      const s = normalize();
      const bountyAmount = Math.max(1, Math.round(rec.bountyBase * (outcome === "kill" ? 1 : 0.5)));
      s.playerBounty = s.playerBounty && typeof s.playerBounty === "object"
        ? { ...s.playerBounty, amount: s.playerBounty.amount + bountyAmount, source: rec.name, reason: `violence against ${rec.name}`, atTick: engine.now.tick }
        : { amount: bountyAmount, source: rec.name, reason: `violence against ${rec.name}`, atTick: engine.now.tick };
      remember(rec, "violence", `The player attacked ${rec.name} and left them ${rec.state}.`, { source: "direct", credibility: 1 });
      learn(rec, {
        summary: `The player attacked ${rec.name} in ${siteKey || "Greywatch"}.`,
        source: "direct", fromId: "player", credibility: 1,
        eventId: `named_harm_${rec.id}_${engine.now.tick}`
      });
      shareToAuthority(rec, `The player attacked ${rec.name} in ${siteKey || "Greywatch"}.`, "violence report");
      if (factionModule && typeof factionModule.enforceAt === "function" && siteKey) {
        factionModule.enforceAt(siteKey, locationId, 1);
      }
      const result = {
        ok: true, id: rec.id, name: rec.name, state: rec.state, alive: rec.alive,
        siteKey, action, bounty: bountyAmount, totalBounty: s.playerBounty ? s.playerBounty.amount : 0,
        death: outcome === "kill" ? { ...rec.death } : null
      };
      s.last = { type: "harm", ...result, atTick: engine.now.tick };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "named:hostile",
        text: `${rec.name} is now hostile. A ${bountyAmount}-gold bounty is posted for you.`,
        data: { ...result }
      }, 0);
      engine.fire({
        type: "named:bountyPlaced",
        text: `A ${bountyAmount}-gold bounty is posted for you by ${rec.name}.`,
        data: { amount: bountyAmount, total: s.playerBounty ? s.playerBounty.amount : 0, source: rec.name, siteKey }
      }, 1);
      if (outcome === "kill") {
        engine.fire({
          type: "named:death",
          text: `${rec.name} is dead. ${rec.title} is left without its holder.`,
          data: { id: rec.id, name: rec.name, title: rec.title, siteKey, vacancy: rec.title }
        }, 1);
      }
      return result;
    };

    const conditionMet = (rec, condition) => {
      if (!condition || !condition.type) return { ok: false, label: "unknown requirement", current: 0, required: 0 };
      const type = text(condition.type);
      const required = condition.value !== undefined ? Number(condition.value) : condition.key ? condition.key : true;
      if (type === "relation") {
        return { ok: rec.relation >= int(required, 0), label: `relation ${required}`, current: rec.relation, required: int(required, 0) };
      }
      if (type === "favor") {
        const count = rec.favors.length;
        return { ok: count >= int(required, 0), label: `${required} favor${int(required, 0) === 1 ? "" : "s"}`, current: count, required: int(required, 0) };
      }
      if (type === "faction") {
        const module = factions();
        const value = module && typeof module.value === "function" ? module.value(condition.key) : 0;
        return { ok: value >= int(required, 0), label: `${condition.key} standing ${required}`, current: value, required: int(required, 0) };
      }
      if (type === "reputation") {
        const player = mainModule();
        const value = player && player.character && player.character.hiddenStats
          ? Number(player.character.hiddenStats.reputation) || 0 : 0;
        return { ok: value >= int(required, 0), label: `reputation ${required}`, current: value, required: int(required, 0) };
      }
      if (type === "quest") {
        const id = text(condition.id || condition.questId);
        return { ok: rec.quests.completed.includes(id), label: `quest ${id || "completed"}`, current: rec.quests.completed.includes(id) ? 1 : 0, required: 1 };
      }
      if (type === "flag") {
        const key = text(condition.key);
        return { ok: rec.flags[key] === true, label: `world condition ${key}`, current: rec.flags[key] === true ? 1 : 0, required: 1 };
      }
      if (type === "knows") {
        const eventId = text(condition.eventId || condition.id);
        const knows = !!eventId && rec.knowledge.some((entry) => entry.eventId === eventId);
        return { ok: knows, label: `knowledge of ${eventId || "the event"}`, current: knows ? 1 : 0, required: 1 };
      }
      if (type === "notHostile") {
        return { ok: !rec.hostile, label: "not hostile", current: rec.hostile ? 0 : 1, required: 1 };
      }
      return { ok: false, label: type, current: 0, required: 1 };
    };

    const recruitmentStatus = (id) => {
      const rec = record(id);
      if (!rec) return { ok: false, named: false, eligible: false, reason: "missing" };
      syncRecord(rec);
      const party = partyModule();
      const joined = !!(party && typeof party.has === "function" && party.has(rec.id));
      const offer = party && typeof party.offerStatus === "function" ? party.offerStatus(rec.id) : null;
      const recruitment = rec.recruitment || {};
      if (!rec.alive) return { ok: false, named: true, eligible: false, joined, recruitable: rec.recruitable, reason: "dead", message: `${rec.name} is dead.` };
      if (rec.state !== "alive") return { ok: false, named: true, eligible: false, joined, recruitable: rec.recruitable, reason: "state", message: `${rec.name} is not in a position to leave.` };
      if (!rec.recruitable) {
        return {
          ok: false, named: true, eligible: false, joined, recruitable: false,
          reason: "obligation", message: rec.recruitmentReason || `${rec.name} cannot abandon their post.`,
          unmet: [{ type: "obligation", label: rec.recruitmentReason || "bound to their post", current: 0, required: 1 }]
        };
      }
      if (rec.hostile) {
        return { ok: false, named: true, eligible: false, joined, recruitable: true, reason: "hostile", message: `${rec.name} will not follow someone they count as an enemy.` };
      }
      const requirements = Array.isArray(recruitment.requirements) ? recruitment.requirements : [];
      const unmet = requirements
        .map((condition) => ({ type: text(condition.type), ...conditionMet(rec, condition) }))
        .filter((entry) => !entry.ok);
      const payment = Math.max(0, int(recruitment.payment, 0));
      const player = mainModule();
      const gold = player && player.character ? Number(player.character.gold) || 0 : 0;
      const paymentUnmet = payment > 0 && gold < payment;
      return {
        ok: unmet.length === 0 && !paymentUnmet,
        reason: paymentUnmet ? "payment" : unmet.length ? "named_requirements" : "",
        named: true,
        eligible: unmet.length === 0 && !paymentUnmet,
        joined,
        recruitable: true,
        offer,
        requirements,
        unmet: unmet.concat(paymentUnmet ? [{ type: "payment", label: `${payment} gold`, current: gold, required: payment }] : []),
        payment,
        price: payment,
        gold,
        relation: rec.relation,
        message: unmet.length ? `They are not ready to leave yet (${unmet.map((entry) => entry.label).join(", ")}).`
          : paymentUnmet ? `They expect ${payment} gold.` : ""
      };
    };

    const requestJoin = (id, depth = 0) => {
      const rec = record(id);
      if (!rec) return { ok: false, reason: "missing" };
      const status = recruitmentStatus(id);
      rec.recruitment.lastAttemptTick = engine.now.tick;
      if (!status.ok) {
        rec.recruitment.refusals += 1;
        remember(rec, "recruitment", `The player asked ${rec.name} to leave their post; ${status.reason}.`, { source: "direct" });
        engine.fire({
          type: "named:recruitmentRefused",
          text: "",
          data: { id: rec.id, name: rec.name, reason: status.reason, message: status.message, unmet: status.unmet || [] }
        }, depth);
        return { ok: false, ...status };
      }
      const party = partyModule();
      if (!party || typeof party.recruit !== "function") return { ok: false, reason: "party" };
      ensureLive(rec.id, depth + 1);
      const attempt = party.recruit(rec.id, depth + 1);
      if (attempt && attempt.ok) {
        const player = mainModule();
        if (status.payment > 0 && player && typeof player.spendGold === "function") {
          if (!player.spendGold(status.payment, `retaining ${rec.name}`, depth + 1)) {
            return { ok: false, reason: "payment", price: status.payment, gold: status.gold };
          }
        }
        rec.recruitment.joined = true;
        rec.flags.recruited = true;
        recordFavor(rec.id, `The player recruited ${rec.name}`, { relation: 2, source: "recruitment" }, depth + 1);
        engine.fire({
          type: "named:recruited",
          text: `${rec.name} agrees to leave their post and join you.`,
          data: { id: rec.id, name: rec.name, payment: status.payment }
        }, depth);
        return { ...attempt, named: true, payment: status.payment };
      }
      return { ...attempt, named: true };
    };

    const recordFavor = (id, summary, options = {}, depth = 0) => {
      const rec = record(id);
      if (!rec) return null;
      const entry = {
        summary: text(summary) || `The player helped ${rec.name}.`,
        source: text(options.source) || "favor",
        atTick: engine.now.tick,
        at: engine.now.text
      };
      rec.favors.push(entry);
      if (rec.favors.length > 32) rec.favors = rec.favors.slice(-32);
      const relation = int(options.relation, 0);
      if (relation) {
        const townModule = town();
        if (townModule && typeof townModule.adjustNpcRelation === "function") {
          townModule.adjustNpcRelation(rec.id, relation, `favor: ${entry.summary}`);
        }
      }
      remember(rec, "favor", entry.summary, { source: entry.source, credibility: 1 });
      rec.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "named:favor",
        text: `${rec.name} will remember the favor.`,
        data: { id: rec.id, name: rec.name, summary: entry.summary, relation }
      }, depth);
      return entry;
    };

    const breakPromise = (id, summary, depth = 0) => {
      const rec = record(id);
      if (!rec) return null;
      rec.promisesBroken += 1;
      const relation = Math.max(4, Math.round(6 + rec.importance * 0.05));
      const townModule = town();
      if (townModule && typeof townModule.adjustNpcRelation === "function") {
        townModule.adjustNpcRelation(rec.id, -relation, `broken promise: ${rec.name}`);
      }
      const line = text(summary) || `The player broke a promise to ${rec.name}.`;
      remember(rec, "broken_promise", line, { source: "direct", credibility: 1 });
      engine.fire({
        type: "named:promiseBroken",
        text: `${rec.name} will not forget the broken promise.`,
        data: { id: rec.id, name: rec.name, summary: line, relationLost: relation, broken: rec.promisesBroken }
      }, depth);
      return { id: rec.id, relationLost: relation, broken: rec.promisesBroken };
    };

    const questTemplatesFor = (rec, trigger = "") => {
      const role = text(rec.title).toLowerCase();
      return TEMPLATES.filter((template) => {
        if (!template || !text(template.id)) return false;
        const ids = Array.isArray(template.npcIds) ? template.npcIds.map(text) : [];
        const roles = Array.isArray(template.roles) ? template.roles.map((entry) => text(entry).toLowerCase()) : [];
        if (!ids.includes(rec.id) && !(roles.length && roles.includes(role))) return false;
        if (trigger && Array.isArray(template.triggers) && template.triggers.length && !template.triggers.map(text).includes(trigger)) return false;
        return true;
      });
    };

    const questTemplateConditions = (rec, template) => {
      const conditions = Array.isArray(template.conditions) ? template.conditions : [];
      return conditions.every((condition) => conditionMet(rec, condition).ok);
    };

    const generatedQuestId = (rec, template) => `named_${rec.id}_${text(template.id)}`;

    const activeQuestCount = (rec) => {
      const townModule = town();
      if (!townModule || typeof townModule.questView !== "function") return 0;
      let count = 0;
      for (const entry of rec.quests.accepted) {
        const view = townModule.questView(entry);
        if (view && ["active", "ready"].includes(view.status)) count += 1;
      }
      return count;
    };

    const offerQuest = (id, options = {}) => {
      const rec = record(id);
      if (!rec || !rec.alive || rec.state !== "alive" || rec.hostile) return null;
      syncRecord(rec);
      const townModule = town();
      if (!townModule || typeof townModule.registerQuest !== "function") return null;
      let candidates = questTemplatesFor(rec, text(options.trigger));
      if (options.templateId) candidates = candidates.filter((template) => text(template.id) === text(options.templateId));
      candidates = candidates.filter((template) => {
        if (template.minRelation !== undefined && rec.relation < int(template.minRelation, 0)) return false;
        if (!questTemplateConditions(rec, template)) return false;
        const questId = generatedQuestId(rec, template);
        if (rec.quests.completed.includes(questId) || rec.quests.failed.includes(questId)) return false;
        const existing = townModule.questView(questId);
        if (existing && existing.status !== "failed" && existing.status !== "done") return false;
        const cooldown = int(rec.quests.cooldowns[text(template.id)], -999999);
        if (engine.now.tick - cooldown < int(template.cooldownTicks, OFFER_COOLDOWN)) return false;
        return true;
      });
      if (!candidates.length) return null;
      if (!options.templateId) {
        const total = candidates.reduce((sum, template) => sum + Math.max(1, num(template.weight, 1)), 0);
        let roll = engine.rng.next() * total;
        let chosen = candidates[candidates.length - 1];
        for (const template of candidates) {
          roll -= Math.max(1, num(template.weight, 1));
          if (roll < 0) { chosen = template; break; }
        }
        candidates = [chosen];
      }
      const template = candidates[0];
      if (!template) return null;
      if (activeQuestCount(rec) >= MAX_ACTIVE_QUESTS) return null;
      const chance = clamp(num(template.chancePercent, DEFAULT_QUEST_CHANCE), 0, 100);
      if (options.force !== true && engine.rng.next() * 100 >= chance) return null;
      const questId = generatedQuestId(rec, template);
      const definition = {
        id: questId,
        site: rec.homeSiteKey,
        giver: rec.id,
        name: text(template.name) || "A Personal Request",
        summary: text(template.summary),
        objectives: Array.isArray(template.objectives) ? JSON.parse(JSON.stringify(template.objectives)) : [],
        rewards: template.rewards && typeof template.rewards === "object" ? JSON.parse(JSON.stringify(template.rewards)) : {},
        readyText: text(template.readyText),
        expiresTicks: Math.max(0, int(template.expiresTicks, 0)),
        namedSource: "named",
        namedTemplateId: text(template.id)
      };
      const registered = townModule.registerQuest(definition, 1);
      if (!registered || !registered.ok) return null;
      rec.quests.offered.push({ id: questId, templateId: text(template.id), atTick: engine.now.tick });
      if (rec.quests.offered.length > 32) rec.quests.offered = rec.quests.offered.slice(-32);
      rec.quests.cooldowns[text(template.id)] = engine.now.tick;
      remember(rec, "quest", `Offered ${definition.name} to the player.`, { source: "direct" });
      rec.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "named:questOffered",
        text: `${rec.name} has work for you: ${definition.name}.`,
        data: { id: rec.id, name: rec.name, questId, templateId: text(template.id), site: rec.homeSiteKey }
      }, 1);
      return { ok: true, id: rec.id, questId, templateId: text(template.id), quest: townModule.questView(questId) };
    };

    const maybeOfferFor = (id, trigger, options = {}) => offerQuest(id, { ...options, trigger });

    const onTalk = (id) => {
      const rec = record(id);
      if (!rec || !rec.alive) return;
      remember(rec, "talk", `Spoke with the player at ${rec.siteKey || "Greywatch"}.`, { source: "direct", credibility: 1 });
      maybeOfferFor(rec.id, "talk");
    };

    const onQuestCompleted = (data) => {
      const questId = text(data.questId);
      const townModule = town();
      const view = townModule && typeof townModule.questView === "function" ? townModule.questView(questId) : null;
      const giver = text((view && view.giver) || data.giver);
      if (!giver || !isNamed(giver)) return;
      const rec = record(giver);
      if (!rec) return;
      if (!rec.quests.completed.includes(questId)) rec.quests.completed.push(questId);
      recordFavor(rec.id, `Completed ${data.name || questId} for ${rec.name}.`, { relation: 3, source: "quest" }, 1);
      engine.fire({
        type: "named:questCompleted",
        text: "",
        data: { id: rec.id, name: rec.name, questId, title: data.name || "" }
      }, 1);
    };

    const onQuestFailed = (data) => {
      const questId = text(data.questId);
      const townModule = town();
      const view = townModule && typeof townModule.questView === "function" ? townModule.questView(questId) : null;
      const giver = text((view && view.giver) || data.giver);
      if (!giver || !isNamed(giver)) return;
      const rec = record(giver);
      if (!rec) return;
      if (!rec.quests.failed.includes(questId)) rec.quests.failed.push(questId);
      breakPromise(rec.id, `${data.name || questId} was left unfinished.`, 1);
    };

    const shareCrimeToWitnesses = (data) => {
      const witnesses = Array.isArray(data.witnesses) ? data.witnesses : [];
      for (const witness of witnesses) {
        const id = text(witness && witness.id);
        if (!id || !isNamed(id)) continue;
        const rec = record(id);
        if (!rec || !rec.alive) continue;
        const summary = `${data.label || data.action || "A crime"} was witnessed in ${data.siteKey || "Greywatch"}.`;
        learn(rec, {
          summary,
          source: "witness", eventId: data.id, fromId: text(data.actorName), credibility: 1
        });
        remember(rec, "witness", `Witnessed ${data.label || data.action || "a crime"} in ${data.siteKey || "Greywatch"}.`, { source: "witness", credibility: 1 });
        propagateRumour(rec.id, { summary, eventId: text(data.id) }, 1);
      }
    };

    const shareKnownCrime = (data) => {
      const jurisdiction = authorityGroup(data.jurisdiction || "");
      for (const rec of list()) {
        if (!rec.alive) continue;
        if (authorityGroup(rec.authorityFaction) !== jurisdiction) continue;
        if (rec.authority < 15) continue;
        learn(rec, {
          summary: `${data.label || data.action || "A crime"} was reported in ${data.siteKey || "Greywatch"}.`,
          source: "official report", eventId: data.id, credibility: 0.9
        });
        remember(rec, "report", `Received an official report of ${data.label || data.action || "a crime"}.`, { source: "official report", credibility: 0.9 });
      }
    };

    const knowIncident = (data) => {
      const participants = Array.isArray(data.participants) ? data.participants : [];
      const ids = new Set(participants.map((entry) => text(entry && entry.id)));
      const local = list().filter((rec) => rec.alive && rec.siteKey === text(data.siteKey));
      for (const rec of local) ids.add(rec.id);
      for (const id of ids) {
        if (!isNamed(id)) continue;
        const rec = record(id);
        if (!rec) continue;
        learn(rec, {
          summary: `${data.title || "An incident"} happened in ${data.siteKey || "Greywatch"}.`,
          source: "direct", eventId: text(data.templateId) || `incident_${engine.now.tick}`, credibility: 1
        });
        remember(rec, "incident", `Was involved in ${data.title || "an incident"} at ${data.siteKey || "Greywatch"}.`, { source: "direct", credibility: 1 });
      }
    };

    const activityPick = (rec) => {
      const allowed = new Set(rec.worldActivities);
      const list = ACTIVITIES.filter((activity) => {
        if (!activity || !text(activity.id)) return false;
        if (allowed.size && !allowed.has(text(activity.id))) return false;
        const ids = Array.isArray(activity.npcIds) ? activity.npcIds.map(text) : [];
        const roles = Array.isArray(activity.roles) ? activity.roles.map((entry) => text(entry).toLowerCase()) : [];
        return ids.includes(rec.id) || (!ids.length && roles.length && roles.includes(text(rec.title).toLowerCase()));
      });
      if (!list.length) return null;
      const total = list.reduce((sum, entry) => sum + Math.max(1, num(entry.weight, 1)), 0);
      let roll = engine.rng.next() * total;
      for (const entry of list) {
        roll -= Math.max(1, num(entry.weight, 1));
        if (roll < 0) return entry;
      }
      return list[list.length - 1];
    };

    const priorityFor = (rec) => {
      if (!rec) return -100;
      let score = 0;
      if (rec.siteKey === currentSiteKey()) score += 50;
      if (rec.hostile) score += 25;
      if (rec.scheduleOverride) score += 20;
      if (rec.quests.accepted.length) score += 15;
      score += rec.importance / 10;
      if (rec.state !== "alive") score -= 80;
      return Math.round(score);
    };

    const simulationPriorities = () => list()
      .map((rec) => ({ id: rec.id, name: rec.name, priority: priorityFor(rec), siteKey: rec.siteKey, state: rec.state, activeQuests: rec.quests.accepted.length }))
      .sort((a, b) => b.priority - a.priority);

    const simulateWorldEvent = () => {
      const s = normalize();
      const playerSite = currentSiteKey();
      const candidates = list()
        .filter((rec) => rec.alive && rec.siteKey !== playerSite && !rec.hostile)
        .sort((a, b) => priorityFor(b) - priorityFor(a))
        .slice(0, 24);
      if (!candidates.length) return null;
      const weighted = candidates.map((rec) => ({
        rec, weight: 1 + priorityFor(rec) / 40 + rec.importance / 60 + (rec.quests.accepted.length ? 0.5 : 0)
      }));
      const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
      let roll = engine.rng.next() * total;
      let picked = weighted[weighted.length - 1];
      for (const entry of weighted) {
        roll -= entry.weight;
        if (roll < 0) { picked = entry; break; }
      }
      if (!picked) return null;
      const rec = picked.rec;
      const template = activityPick(rec);
      if (!template) return null;
      const textLine = text(template.text).replace(/\{name\}/g, rec.name);
      const other = template.with ? record(template.with) : null;
      if (other && other.alive && other.id !== rec.id) {
        addRelationship(rec, other, 1, text(template.kind) || "meeting");
        addRelationship(other, rec, 1, text(template.kind) || "meeting");
        learn(rec, { summary: textLine, source: "direct", eventId: `world_${engine.now.tick}_${rec.id}`, credibility: 1 });
        learn(other, { summary: textLine, source: "direct", eventId: `world_${engine.now.tick}_${rec.id}`, credibility: 1 });
      }
      remember(rec, "world", textLine, { source: "direct", credibility: 1 });
      const entry = {
        id: `world_${engine.now.tick}_${rec.id}`,
        npcId: rec.id,
        npcName: rec.name,
        withId: other && other.id ? other.id : "",
        withName: other && other.name ? other.name : "",
        kind: text(template.kind) || "activity",
        text: textLine,
        atTick: engine.now.tick,
        at: engine.now.text
      };
      rec.worldLog.push(entry);
      if (rec.worldLog.length > 24) rec.worldLog = rec.worldLog.slice(-24);
      s.worldEvents.push(entry);
      if (s.worldEvents.length > MAX_WORLD_EVENTS) s.worldEvents = s.worldEvents.slice(-MAX_WORLD_EVENTS);
      s.lastWorldEvent = { ...entry };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "named:worldEvent",
        text: textLine,
        data: { ...entry }
      }, 0);
      return entry;
    };

    const PROPOSAL_KINDS = new Set(["intention", "memory", "knowledge"]);
    const propose = (id, proposal = {}, depth = 0) => {
      const input = proposal && typeof proposal === "object" ? proposal : {};
      const rec = record(id);
      const reject = (reason) => {
        engine.fire({
          type: "named:proposalRejected",
          text: "",
          data: { id: text(id), kind: text(input.kind), reason }
        }, depth);
        return { ok: false, reason };
      };
      if (!rec) return reject("missing");
      const kind = text(input.kind);
      const summary = text(input.summary || input.text);
      if (!PROPOSAL_KINDS.has(kind)) return reject("kind");
      if (!summary) return reject("summary");
      if (kind === "knowledge") {
        if (input.verified !== true || !text(input.eventId)) return reject("unverified");
        learn(rec, {
          summary, source: "ai_verified", fromId: text(input.fromId),
          credibility: clamp(num(input.credibility, 0.6), 0, 0.8), eventId: text(input.eventId)
        });
      } else if (kind === "memory") {
        remember(rec, "ai_proposal", summary, {
          source: "ai_proposal", credibility: clamp(num(input.credibility, 0.4), 0, 0.5)
        });
      } else {
        rec.aiIntentions.push({ text: summary, atTick: engine.now.tick, at: engine.now.text });
        if (rec.aiIntentions.length > 8) rec.aiIntentions = rec.aiIntentions.slice(-8);
        rec.updatedAtTick = engine.now.tick;
      }
      engine.fire({
        type: "named:proposalAccepted",
        text: "",
        data: { id: rec.id, name: rec.name, kind, summary }
      }, depth);
      return { ok: true, id: rec.id, kind };
    };

    const mod = {
      name: "named",
      depends: ["characters", "town", "factions", "world", "party", "crime"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        ensureAllLive();
        engine.on("event:dialogue:talked", (e) => {
          const data = e.data || {};
          const id = text(data.townId || data.npcId);
          if (isNamed(id)) onTalk(id);
        });
        engine.on("event:dialogue:intimidated", (e) => {
          const data = e.data || {};
          const id = text(data.townId || data.npcId);
          if (isNamed(id)) threatResponse(id, data);
        });
        engine.on("event:dialogue:provoked", (e) => {
          const data = e.data || {};
          const id = text(data.townId || data.npcId);
          if (isNamed(id)) threatResponse(id, { outcome: "hostile", ...data });
        });
        engine.on("event:town:npcRelation", (e) => {
          const rec = record(e.data && e.data.id);
          if (rec) rec.relation = clamp(int(e.data && e.data.value, rec.relation), -100, 100);
        });
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.loserId === "main") return;
          if (!isNamed(data.loserId)) return;
          handleHarm(data.loserId, data);
        });
        engine.on("event:quest:completed", (e) => onQuestCompleted(e.data || {}));
        engine.on("event:quest:failed", (e) => onQuestFailed(e.data || {}));
        engine.on("event:quest:accepted", (e) => {
          const data = e.data || {};
          const id = text(data.questId);
          const townModule = town();
          const view = townModule && typeof townModule.questView === "function" ? townModule.questView(id) : null;
          const giver = text(view && view.giver);
          if (!giver || !isNamed(giver)) return;
          const rec = record(giver);
          if (rec && !rec.quests.accepted.includes(id)) rec.quests.accepted.push(id);
        });
        engine.on("event:crime:witnessed", (e) => shareCrimeToWitnesses(e.data || {}));
        engine.on("event:crime:known", (e) => shareKnownCrime(e.data || {}));
        engine.on("event:world:incident", (e) => {
          const data = e.data || {};
          knowIncident(data);
          const siteKey = text(data.siteKey);
          if (!siteKey) return;
          for (const rec of list()) {
            if (!rec.alive || rec.state !== "alive" || rec.siteKey !== siteKey) continue;
            disruptSchedule(rec.id, {
              reason: "responding to an incident",
              activity: "responding to the incident",
              siteKey,
              ticks: 6
            }, 1);
            maybeOfferFor(rec.id, "incident");
          }
        });
        engine.on("event:world:incidentResolved", (e) => knowIncident(e.data || {}));
        engine.on("event:party:recruited", (e) => {
          const rec = record(e.data && e.data.id);
          if (rec) {
            rec.recruitment.joined = true;
            rec.flags.recruited = true;
          }
        });
        engine.on("event:party:dismissed", (e) => {
          const rec = record(e.data && e.data.id);
          if (rec) rec.recruitment.joined = false;
        });
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          const siteKey = siteKeyForLocation(text(data.id));
          if (!siteKey) return;
          syncAll();
          for (const rec of list()) {
            if (!rec.alive || rec.siteKey !== siteKey) continue;
            maybeOfferFor(rec.id, "visit");
          }
        });
      },

      onLoad(eng) {
        engine = eng;
        normalize();
        ensureAllLive();
        syncAll();
      },

      onTick() {
        const tick = engine.now.tick;
        if (tick % 12 === 0) syncAll();
        if (tick % WORLD_EVERY === 0) simulateWorldEvent();
        const townModule = town();
        if (tick % 12 === 0 && townModule && typeof townModule.checkExpiredQuests === "function") {
          townModule.checkExpiredQuests();
        }
      },

      isNamed,
      isAlive: (id) => {
        const rec = record(id);
        return !!(rec && rec.alive);
      },
      isAvailable: (id) => {
        const rec = record(id);
        return !!(rec && rec.alive && rec.state === "alive");
      },
      isHostile: (id) => {
        const rec = record(id);
        return !!(rec && rec.hostile);
      },
      record,
      list,
      syncAll,
      ensureLive,
      scheduleOverride,
      disruptSchedule,
      activityFor: (id) => {
        const rec = record(id);
        if (!rec) return null;
        syncRecord(rec);
        return rec.activity ? { ...rec.activity, siteKey: rec.siteKey } : { activity: "going about their business", siteKey: rec.siteKey };
      },
      presenceAt: (siteKey) => list().filter((rec) => rec.alive && rec.siteKey === text(siteKey)),
      recruitmentStatus,
      requestJoin,
      recordFavor,
      breakPromise,
      shareKnowledge,
      propagateRumour,
      memoriesFor: (id) => (record(id) || {}).memories ? record(id).memories.map((entry) => ({ ...entry })) : [],
      knowledgeFor: (id) => (record(id) || {}).knowledge ? record(id).knowledge.map((entry) => ({ ...entry })) : [],
      favorsFor: (id) => (record(id) || {}).favors ? record(id).favors.map((entry) => ({ ...entry })) : [],
      offerQuest,
      maybeOfferFor,
      priorityFor,
      simulationPriorities,
      propose,
      worldEvents: () => normalize().worldEvents.map((entry) => ({ ...entry })),
      playerBounty: () => {
        const value = normalize().playerBounty;
        return value ? { ...value } : null;
      },
      clearPlayerBounty: (reason = "") => {
        const s = normalize();
        if (!s.playerBounty) return null;
        const before = s.playerBounty;
        s.playerBounty = null;
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "named:bountyCleared",
          text: `The bounty on you is withdrawn${reason ? ` (${reason})` : ""}.`,
          data: { ...before, reason }
        }, 0);
        return before;
      },
      threatResponse,
      handleHarm,
      status() {
        const s = normalize();
        return {
          records: JSON.parse(JSON.stringify(s.records)),
          worldEvents: s.worldEvents.map((entry) => ({ ...entry })),
          playerBounty: s.playerBounty ? { ...s.playerBounty } : null,
          last: s.last ? { ...s.last } : null,
          lastWorldEvent: s.lastWorldEvent ? { ...s.lastWorldEvent } : null,
          updatedAtTick: s.updatedAtTick
        };
      }
    };
    return mod;
  }

  global.createNamedModule = createNamedModule;
})(typeof window !== "undefined" ? window : globalThis);
