/* Town module v1.3 — venues, gold services, room rental, simple dialogue and quests.
   It owns the `town` slice and reads only its own content plus the map/location ids it is
   told about. It never edits another module's slice: gold, healing and training go through
   the mainCharacter module's public methods, and NPCs spawn through character:spawn.
   Content lives in town/data.js. See town/README.md and ENGINE_SPEC.md. */
(function (global) {
  "use strict";
  const D = global.TownData;
  const B = global.CharacterBody;

  if (!D || !Array.isArray(D.venues) || !D.venues.length)
    throw new Error("town/data.js must define TownData.venues");
  if (!Array.isArray(D.npcs) || !D.npcs.length)
    throw new Error("town/data.js must define TownData.npcs");
  if (!Array.isArray(D.quests) || !D.quests.length)
    throw new Error("town/data.js must define TownData.quests");

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";

  const SETTINGS = D.settings && typeof D.settings === "object" ? D.settings : {};
  const ROOM_PRICE = Math.max(0, int(SETTINGS.roomPriceGold, 10));
  const SLEEP_MINUTES = Math.max(60, int(SETTINGS.sleepMinutes, 480));
  const SLEEP = SETTINGS.sleep && typeof SETTINGS.sleep === "object" ? SETTINGS.sleep : {};
  const SLEEP_RECOVERY = SLEEP.recovery && typeof SLEEP.recovery === "object" ? SLEEP.recovery : {};
  const SLEEP_HUNGER = Math.max(0, int(SLEEP.hungerPerEightHours, 10));
  const SLEEP_THIRST = Math.max(0, int(SLEEP.thirstPerEightHours, 10));
  const ACCOMMODATIONS = SLEEP.accommodations && typeof SLEEP.accommodations === "object" ? SLEEP.accommodations : {};
  const CASINO = SETTINGS.casino && typeof SETTINGS.casino === "object" ? SETTINGS.casino : {};
  const CASINO_BET = Math.max(1, int(CASINO.betGold, 10));
  const CASINO_CHANCE = clamp(int(CASINO.winChancePercent, 35), 0, 100);
  const CASINO_PAYOUT = Math.max(1, int(CASINO.payoutMultiplier, 3));
  const TROUBLE = SETTINGS.trouble && typeof SETTINGS.trouble === "object" ? SETTINGS.trouble : {};
  const TROUBLE_SOURCE = text(TROUBLE.source) || "backstreets";
  const TROUBLE_MIN = Math.max(1, int(TROUBLE.minCount, 1));
  const TROUBLE_MAX = Math.max(TROUBLE_MIN, int(TROUBLE.maxCount, 3));
  const TROUBLE_LEVEL_MIN = Math.max(1, int(TROUBLE.minLevel, 1));
  const TROUBLE_LEVEL_MAX = Math.max(TROUBLE_LEVEL_MIN, int(TROUBLE.maxLevel, 2));
  const TROUBLE_ARCHETYPE = text(TROUBLE.archetype) || "bandit";
  const TROUBLE_RELATION = clamp(int(TROUBLE.relationValue, -42), -100, 100);

  const SERVICES = D.services && typeof D.services === "object" ? D.services : {};
  const SERVICE_ORDER = ["rent_room", "sleep", "look_for_trouble", "camp_rest", "camp_cook", "camp_tend"];
  const QUEST_TYPES = new Set(["kill", "visit", "talk", "item"]);

  const VENUES = D.venues
    .filter((venue) => venue && text(venue.site))
    .map((venue) => ({
      key: text(venue.key) || text(venue.site),
      site: text(venue.site),
      name: text(venue.name) || text(venue.key) || text(venue.site),
      tagline: text(venue.tagline),
      description: text(venue.description),
      services: Array.isArray(venue.services) ? venue.services.map(text).filter((id) => !!SERVICES[id]) : [],
      npcs: Array.isArray(venue.npcs) ? venue.npcs.map(text).filter(Boolean) : [],
      quests: Array.isArray(venue.quests) ? venue.quests.map(text).filter(Boolean) : []
    }));
  const VENUE_BY_SITE = new Map(VENUES.map((venue) => [venue.site, venue]));

  const NPCS = D.npcs
    .filter((npc) => npc && text(npc.id))
    .map((npc) => ({
      id: text(npc.id),
      name: text(npc.name) || text(npc.id),
      title: text(npc.title),
      voice: text(npc.voice),
      site: text(npc.site),
      background: text(npc.background),
      age: Number.isFinite(Number(npc.age)) ? clamp(int(npc.age, 0), 0, 1000) : null,
      gender: text(npc.gender),
      race: text(npc.race) || "human",
      level: clamp(int(npc.level, 1), 1, 100),
      archetype: text(npc.archetype) || "peasant",
      occupation: text(npc.occupation) || text(npc.title),
      personality: npc.personality && typeof npc.personality === "object"
        ? { id: text(npc.personality.id), name: text(npc.personality.name) }
        : null,
      traits: Array.isArray(npc.traits) ? npc.traits.map(text).filter(Boolean).slice(0, 8) : [],
      behavior: npc.behavior && typeof npc.behavior === "object" ? { ...npc.behavior } : {},
      greeting: text(npc.greeting),
      schedule: Array.isArray(npc.schedule) ? npc.schedule.map((entry) => ({
        from: Math.max(0, int(entry.from, 0)),
        to: Math.min(24, int(entry.to, 24)),
        site: text(entry.site),
        activity: text(entry.activity),
        phase: text(entry.phase)
      })).filter((entry) => entry.activity) : [],
      topics: Array.isArray(npc.topics) ? npc.topics.map((topic) => ({
        key: text(topic.key),
        label: text(topic.label),
        text: text(topic.text),
        quest: text(topic.quest)
      })).filter((topic) => topic.key && topic.label) : []
    }));
  const NPC_BY_ID = new Map(NPCS.map((npc) => [npc.id, npc]));

  const mapQuest = (quest) => ({
    id: text(quest && quest.id),
    site: text(quest && quest.site),
    giver: text(quest && quest.giver),
    name: text(quest && quest.name) || text(quest && quest.id),
    summary: text(quest && quest.summary),
    objectives: Array.isArray(quest && quest.objectives) ? quest.objectives.map((objective, index) => ({
      key: text(objective.key) || `objective_${index + 1}`,
      type: QUEST_TYPES.has(objective.type) ? objective.type : "visit",
      source: text(objective.source),
      site: text(objective.site),
      npc: text(objective.npc),
      topic: text(objective.topic),
      item: text(objective.item),
      race: text(objective.race),
      count: Math.max(1, int(objective.count, 1)),
      label: text(objective.label) || text(objective.key)
    })) : [],
    rewards: quest && quest.rewards && typeof quest.rewards === "object" ? quest.rewards : {},
    readyText: text(quest && quest.readyText),
    expiresTicks: Math.max(0, int(quest && quest.expiresTicks, 0)),
    namedSource: text(quest && quest.namedSource),
    namedTemplateId: text(quest && quest.namedTemplateId)
  });
  const QUESTS = D.quests
    .map(mapQuest)
    .filter((quest) => quest.id && quest.site && quest.objectives.length);
  const QUEST_BY_ID = new Map(QUESTS.map((quest) => [quest.id, quest]));

  // Living-world content: factions, NPC activities and companion hooks. These are data-driven
  // where it matters, with sensible defaults so old saves keep working.
  const FACTIONS = (Array.isArray(D.factions) ? D.factions : [])
    .filter((entry) => entry && text(entry.key))
    .map((entry) => ({
      key: text(entry.key),
      label: text(entry.label) || text(entry.key),
      description: text(entry.description),
      site: text(entry.site)
    }));
  const FACTION_BY_KEY = new Map(FACTIONS.map((entry) => [entry.key, entry]));
  const SITE_FACTION = {
    hunters_guild: "guild",
    greywatch_blacksmith: "forge",
    greywatch_market: "market",
    greywatch_temple: "chapel",
    greywatch_backstreets: "outlaws",
    broken_wheel: "town",
    greywatch_village: "town",
    greywatch_castle: "town",
    greywatch_docks: "town",
    wanderers_camp: "road",
    old_watchtower: "road",
    reedwater_ford: "road",
    salt_mine: "forge"
  };
  const ACTIVITY_BY_TITLE = [
    { match: /guildmaster/i, work: "training recruits in the yard" },
    { match: /tavern owner|proprietor|innkeeper/i, work: "behind the bar" },
    { match: /tavern maid|maid|servant/i, work: "serving the tables" },
    { match: /mayor|alderman/i, work: "hearing petitions in the square" },
    { match: /blacksmith|smith/i, work: "at the forge" },
    { match: /merchant|trader/i, work: "minding the stall" },
    { match: /fixer/i, work: "working the lanes" },
    { match: /caravan/i, work: "watching the road" }
  ];
  const RELATION_START = 10;
  const COMPANION_MIN_RELATION = 60;
  const COMPANION_CONSIDER_TICKS = 144;

  function createTownModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.town;   // never cache: load() replaces the state
    const main = () => engine.modules.get("mainCharacter");
    const survivalModule = () => engine.modules.get("survival");
    const itemsModule = () => engine.modules.get("items");
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };
    const mapModule = () => engine.modules.get("map");
    const locationState = () => engine.state.modules.locations || {};

    // Dynamic quests are registered by other systems (named NPCs today) but still use the
    // town quest lifecycle. Definitions persist in the town slice so save/load restores them.
    const dynamicQuests = new Map();
    const allQuests = () => QUESTS.concat([...dynamicQuests.values()]);
    const questById = (id) => dynamicQuests.get(text(id)) || QUEST_BY_ID.get(text(id));
    const giverAvailable = (quest) => {
      if (!quest || !quest.giver) return true;
      const named = engine.modules.get("named");
      if (named && typeof named.isNamed === "function" && named.isNamed(quest.giver)
        && typeof named.isAvailable === "function" && !named.isAvailable(quest.giver)) return false;
      return true;
    };

    const defaults = () => ({
      roomRented: false,
      rentedAtTick: null,
      rentedAt: "",
      quests: {},
      customQuests: {},
      spawns: {},
      talked: {},
      npcRelations: {},
      factions: {},
      companions: {},
      companionOffers: {},
      lastDialogue: null,
      lastMessage: null,
      lastSleepAtTick: null,
      lastSleepAt: "",
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("town", defaults());
      if (!s.quests || typeof s.quests !== "object" || Array.isArray(s.quests)) s.quests = {};
      if (!s.customQuests || typeof s.customQuests !== "object" || Array.isArray(s.customQuests)) s.customQuests = {};
      for (const [id, raw] of Object.entries(s.customQuests)) {
        if (dynamicQuests.has(id)) continue;
        const definition = mapQuest(raw && typeof raw === "object" ? { ...raw, id } : null);
        if (definition.id && definition.site && definition.objectives.length) dynamicQuests.set(definition.id, definition);
      }
      if (!s.spawns || typeof s.spawns !== "object" || Array.isArray(s.spawns)) s.spawns = {};
      if (!s.talked || typeof s.talked !== "object" || Array.isArray(s.talked)) s.talked = {};
      if (!s.npcRelations || typeof s.npcRelations !== "object" || Array.isArray(s.npcRelations)) s.npcRelations = {};
      if (!s.factions || typeof s.factions !== "object" || Array.isArray(s.factions)) s.factions = {};
      if (!s.companions || typeof s.companions !== "object" || Array.isArray(s.companions)) s.companions = {};
      if (!s.companionOffers || typeof s.companionOffers !== "object" || Array.isArray(s.companionOffers)) s.companionOffers = {};
      for (const [key, offer] of Object.entries(s.companionOffers)) {
        if (!offer || typeof offer !== "object") { delete s.companionOffers[key]; continue; }
        if (!Number.isFinite(Number(offer.lastTick))) offer.lastTick = null;
      }
      for (const npc of NPCS) {
        if (!Number.isFinite(Number(s.npcRelations[npc.id]))) s.npcRelations[npc.id] = RELATION_START;
      }
      for (const faction of FACTIONS) {
        if (!Number.isFinite(Number(s.factions[faction.key]))) s.factions[faction.key] = 0;
      }
      for (const [id, companion] of Object.entries(s.companions)) {
        if (!companion || typeof companion !== "object" || !NPC_BY_ID.has(id)) { delete s.companions[id]; continue; }
        companion.id = id;
        companion.name = text(companion.name) || (NPC_BY_ID.get(id) || {}).name || id;
        companion.role = text(companion.role);
        companion.level = Math.max(1, int(companion.level, 1));
        companion.morale = clamp(int(companion.morale, 70), 0, 100);
      }
      s.roomRented = s.roomRented === true;
      if (!Number.isFinite(Number(s.rentedAtTick))) s.rentedAtTick = null;
      if (!Number.isFinite(Number(s.lastSleepAtTick))) s.lastSleepAtTick = null;
      if (typeof s.rentedAt !== "string") s.rentedAt = "";
      if (typeof s.lastSleepAt !== "string") s.lastSleepAt = "";
      if (!s.lastDialogue || typeof s.lastDialogue !== "object") s.lastDialogue = null;
      if (!s.lastMessage || typeof s.lastMessage !== "object") s.lastMessage = null;
      for (const id of Object.keys(s.quests)) {
        if (!questById(id)) { delete s.quests[id]; continue; }
        const q = s.quests[id];
        if (!q || typeof q !== "object") { delete s.quests[id]; continue; }
        q.status = ["active", "ready", "done", "failed"].includes(q.status) ? q.status : "active";
        if (!q.progress || typeof q.progress !== "object" || Array.isArray(q.progress)) q.progress = {};
        if (!Number.isFinite(Number(q.expiresAtTick))) q.expiresAtTick = null;
      }
      return s;
    };

    const siteKeyForLocation = (locationId) => {
      if (!locationId) return "";
      const map = mapModule();
      const site = map && typeof map.siteForLocation === "function" ? map.siteForLocation(locationId) : null;
      return site ? site.key : "";
    };

    const currentSiteKey = () => siteKeyForLocation(locationState().currentId);

    const currentLocationId = () => locationState().currentId || "";

    const venueFor = (siteKey) => VENUE_BY_SITE.get(text(siteKey)) || null;

    // ---- living world: schedules, relations, factions and companions -----------------
    const relationLabel = (value) => {
      const v = Math.round(Number(value) || 0);
      if (v <= -41) return "Hostile";
      if (v <= -11) return "Unfriendly";
      if (v <= 20) return "Neutral";
      if (v <= 50) return "Friendly";
      return "Devoted";
    };

    const factionLabel = (value) => {
      const v = Math.round(Number(value) || 0);
      if (v <= -41) return "Hostile";
      if (v <= -11) return "Unfriendly";
      if (v <= 20) return "Neutral";
      if (v <= 50) return "Liked";
      return "Allied";
    };

    const npcRelationValue = (npcId) => {
      const s = normalize();
      const value = Number(s.npcRelations[text(npcId)]);
      return Number.isFinite(value) ? clamp(Math.round(value), -100, 100) : RELATION_START;
    };

    const factionValue = (key) => {
      const factions = engine.modules.get("factions");
      if (factions && typeof factions.value === "function") return factions.value(key);
      const s = normalize();
      const value = Number(s.factions[text(key)]);
      return Number.isFinite(value) ? clamp(Math.round(value), -100, 100) : 0;
    };

    const factionForSite = (siteKey) => SITE_FACTION[text(siteKey)] || "town";

    const factionView = () => {
      const factions = engine.modules.get("factions");
      if (factions && typeof factions.view === "function") {
        const view = factions.view();
        if (Array.isArray(view) && view.length) return view.map((faction) => ({
          ...faction,
          band: faction.band && typeof faction.band === "object" ? faction.band.label : faction.band
        }));
      }
      return FACTIONS.map((faction) => {
        const value = factionValue(faction.key);
        return { ...faction, value, band: factionLabel(value) };
      });
    };

    const adjustFaction = (key, amount, reason = "", depth = 0) => {
      const factions = engine.modules.get("factions");
      if (factions && typeof factions.adjust === "function") {
        return factions.adjust(key, amount, reason, depth);
      }
      const faction = FACTION_BY_KEY.get(text(key));
      if (!faction) return null;
      const s = normalize();
      const before = factionValue(faction.key);
      const delta = int(amount, 0);
      if (!delta) return before;
      s.factions[faction.key] = clamp(before + delta, -100, 100);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:factionChanged",
        text: `${faction.label} standing ${s.factions[faction.key] > before ? "rises" : "falls"} to ${s.factions[faction.key]}${reason ? ` (${reason})` : ""}.`,
        data: { key: faction.key, label: faction.label, before, value: s.factions[faction.key], amount: s.factions[faction.key] - before, reason }
      }, depth);
      return s.factions[faction.key];
    };

    const adjustNpcRelation = (npcId, amount, reason = "", depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return null;
      const s = normalize();
      const before = npcRelationValue(npc.id);
      const delta = int(amount, 0);
      if (!delta) return before;
      s.npcRelations[npc.id] = clamp(before + delta, -100, 100);
      // Once a town NPC has been kept as a live named character, both records describe
      // the same person. Keep the character relation aligned with the town relation.
      const chars = characters();
      const live = (chars.named || {})[npc.id] || (chars.temp || {})[npc.id];
      if (live && live.relation && typeof live.relation === "object") {
        live.relation.value = s.npcRelations[npc.id];
      }
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:npcRelation",
        text: `${npc.name} will remember that (${relationLabel(s.npcRelations[npc.id])}).`,
        data: { id: npc.id, name: npc.name, before, value: s.npcRelations[npc.id], amount: s.npcRelations[npc.id] - before, reason }
      }, depth);
      return s.npcRelations[npc.id];
    };

    const npcActivity = (npcId) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return null;
      const hour = engine.now.hour;
      const named = engine.modules.get("named");
      const override = named && typeof named.scheduleOverride === "function" ? named.scheduleOverride(npc.id) : null;
      if (override) {
        return {
          npcId: npc.id,
          activity: override.activity || "dealing with urgent business",
          phase: "disruption",
          hour,
          siteKey: override.siteKey || npc.site,
          disrupted: true,
          disruptionReason: override.reason || "",
          untilTick: override.untilTick || null
        };
      }
      const custom = Array.isArray(npc.schedule) ? npc.schedule.find((entry) => {
        const from = int(entry.from, 0), to = int(entry.to, 24);
        return from <= to ? (hour >= from && hour < to) : (hour >= from || hour < to);
      }) : null;
      if (custom) return { npcId: npc.id, activity: text(custom.activity), phase: text(custom.phase) || "day", hour, siteKey: text(custom.site) || npc.site };
      let activity = "going about their business";
      let phase = "day";
      if (hour < 6 || hour >= 22) { activity = "resting off duty"; phase = "night"; }
      else if (hour < 9) { activity = "breaking fast"; phase = "morning"; }
      else if (hour < 17) {
        const match = ACTIVITY_BY_TITLE.find((entry) => entry.match.test(npc.title));
        activity = match ? match.work : "going about their business";
      } else { activity = "at the hearth"; phase = "evening"; }
      return { npcId: npc.id, activity, phase, hour, siteKey: npc.site };
    };

    // A named resident is present where their current schedule entry places them. If the
    // named module is loaded, dead or removed residents are not shown or talkable.
    const npcPresentAt = (npc, siteKey) => {
      if (!npc) return false;
      const named = engine.modules.get("named");
      if (named && typeof named.isAvailable === "function" && named.isNamed && named.isNamed(npc.id) && !named.isAvailable(npc.id)) return false;
      const activity = npcActivity(npc.id);
      const where = activity && activity.siteKey ? activity.siteKey : npc.site;
      return where === text(siteKey);
    };

    const npcPresentHere = (npc) => npcPresentAt(npc, currentSiteKey());

    const companionList = () => Object.values(normalize().companions);
    const companionBonus = () => Math.min(2, companionList().length);

    const companionOffer = (npcId) => {
      const s = normalize();
      const id = text(npcId);
      const offer = s.companionOffers[id] || null;
      if (!offer) return { stage: "none", waitTicks: 0, ready: false };
      const elapsed = engine.now.tick - int(offer.lastTick, 0);
      const waitTicks = offer.lastTick === null ? 0 : Math.max(0, COMPANION_CONSIDER_TICKS - elapsed);
      return { stage: "considering", waitTicks, ready: waitTicks <= 0 };
    };

    const companionEligibility = (npcId) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return { eligible: false, reason: "npc" };
      const named = engine.modules.get("named");
      if (named && typeof named.isNamed === "function" && named.isNamed(npc.id)) {
        return { eligible: false, reason: "named", message: "Named residents use their individual recruitment conditions." };
      }
      const s = normalize();
      if (s.companions[npc.id]) return { eligible: false, reason: "already" };
      if (currentSiteKey() !== npc.site) return { eligible: false, reason: "away" };
      const relation = npcRelationValue(npc.id);
      if (relation < COMPANION_MIN_RELATION) return { eligible: false, reason: "relation", needed: COMPANION_MIN_RELATION, relation };
      return { eligible: true, needed: COMPANION_MIN_RELATION, relation, offer: companionOffer(npc.id) };
    };

    const recruitCompanion = (npcId, depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return { ok: false, reason: "npc" };
      const named = engine.modules.get("named");
      if (named && typeof named.isNamed === "function" && named.isNamed(npc.id)) {
        return { ok: false, reason: "named", message: "Named residents use their individual recruitment conditions." };
      }
      if (currentSiteKey() !== npc.site) return { ok: false, reason: "away" };
      const s = normalize();
      if (s.companions[npc.id]) return { ok: false, reason: "already" };
      const relation = npcRelationValue(npc.id);
      if (relation < COMPANION_MIN_RELATION) return { ok: false, reason: "relation", needed: COMPANION_MIN_RELATION, relation };
      const offer = s.companionOffers[npc.id] || null;
      if (!offer) {
        s.companionOffers[npc.id] = { stage: "considering", lastTick: engine.now.tick };
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "town:companionConsidered",
          text: `${npc.name} asks for time to think about staying with you.`,
          data: { id: npc.id, name: npc.name, waitTicks: COMPANION_CONSIDER_TICKS }
        }, depth);
        return { ok: false, reason: "consider", waitTicks: COMPANION_CONSIDER_TICKS };
      }
      const elapsed = engine.now.tick - int(offer.lastTick, 0);
      const waitTicks = offer.lastTick === null ? 0 : Math.max(0, COMPANION_CONSIDER_TICKS - elapsed);
      if (waitTicks > 0) return { ok: false, reason: "cooldown", waitTicks };
      s.companions[npc.id] = {
        id: npc.id, name: npc.name, role: npc.title, level: 1, morale: 70,
        joinedAtTick: engine.now.tick, joinedAt: engine.now.text
      };
      delete s.companionOffers[npc.id];
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:companionJoined",
        text: `${npc.name} agrees to stay with you.`,
        data: { id: npc.id, name: npc.name, role: npc.title }
      }, depth);
      return { ok: true, companion: { ...s.companions[npc.id] } };
    };

    const dismissCompanion = (npcId, depth = 0) => {
      const s = normalize();
      const id = text(npcId);
      if (!s.companions[id]) return { ok: false, reason: "missing" };
      const name = s.companions[id].name;
      delete s.companions[id];
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "town:companionLeft", text: `${name} parts ways with you.`, data: { id, name } }, depth);
      return { ok: true };
    };

    const sleepOptions = (siteKey) => {
      const venue = venueFor(siteKey);
      if (!venue || !venue.services.includes("sleep")) return { ok: false, reason: "unknown" };
      const serviceDef = SERVICES.sleep || {};
      const key = text(serviceDef.accommodation) || "tavern";
      const accommodation = ACCOMMODATIONS[key] || {};
      const nowMinute = engine.now.hour * 60 + engine.now.minute;
      let maxMinutes = null;
      if (Number.isFinite(Number(accommodation.maxUntilHour))) {
        let target = (Number(accommodation.maxUntilHour) % 24) * 60;
        if (nowMinute >= target) target += 1440;
        maxMinutes = Math.max(0, target - nowMinute);
      }
      const choices = Array.isArray(serviceDef.hours) && serviceDef.hours.length
        ? serviceDef.hours.map((value) => Math.max(1, int(value, 1)))
        : [1, 4, 6, 8];
      return {
        ok: true, accommodation: key, label: text(accommodation.label) || "Rest",
        maxUntilHour: Number.isFinite(Number(accommodation.maxUntilHour)) ? Number(accommodation.maxUntilHour) : null,
        maxMinutes, maxHours: maxMinutes === null ? null : Math.round((maxMinutes / 60) * 10) / 10,
        hours: choices.map((hours) => ({
          hours,
          minutes: maxMinutes === null ? hours * 60 : Math.min(hours * 60, maxMinutes),
          available: maxMinutes === null || maxMinutes >= 1
        }))
      };
    };

    const publicService = (id) => {
      const service = SERVICES[id];
      if (!service) return null;
      const price = id === "rent_room" ? Math.max(0, int(service.priceGold, ROOM_PRICE)) : Math.max(0, int(service.priceGold, 0));
      return {
        id,
        label: text(service.label) || id,
        description: text(service.description),
        priceGold: price,
        requiresRoom: service.requiresRoom === true,
        accommodation: text(service.accommodation),
        hours: Array.isArray(service.hours) ? service.hours.map((value) => Math.max(1, int(value, 1))) : []
      };
    };

    const venueView = (siteKey) => {
      const venue = venueFor(siteKey);
      if (!venue) return null;
      const s = normalize();
      const namedModule = engine.modules.get("named");
      return {
        key: venue.key,
        site: venue.site,
        name: venue.name,
        tagline: venue.tagline,
        description: venue.description,
        services: venue.services
          .map(publicService)
          .filter(Boolean)
          .map((service) => ({ ...service, available: service.id !== "sleep" || s.roomRented })),
        npcs: NPCS.filter((npc) => npcPresentAt(npc, venue.site)).map((npc) => {
          const activity = npcActivity(npc.id);
          const named = !!(namedModule && typeof namedModule.isNamed === "function" && namedModule.isNamed(npc.id));
          return {
            id: npc.id, name: npc.name, title: npc.title,
            talked: s.talked[npc.id] === true,
            relation: { value: npcRelationValue(npc.id), label: relationLabel(npcRelationValue(npc.id)) },
            activity,
            companion: !!s.companions[npc.id],
            kept: !!((characters().named || {})[npc.id]),
            named,
            homeSite: npc.site
          };
        }),
        quests: questsFor(venue.site)
      };
    };

    const questView = (quest, s = normalize()) => {
      const state = s.quests[quest.id];
      const status = state ? state.status : "available";
      const progress = state && state.progress ? state.progress : {};
      const bag = itemsModule();
      const objectives = quest.objectives.map((objective) => {
        let count;
        if (objective.type === "item") {
          const have = bag && typeof bag.count === "function" ? bag.count(objective.item) : 0;
          count = clamp(int(have, 0), 0, objective.count);
        } else {
          count = clamp(int(progress[objective.key], 0), 0, objective.count);
        }
        return { ...objective, value: count, done: count >= objective.count };
      });
      return {
        id: quest.id,
        site: quest.site,
        giver: quest.giver,
        name: quest.name,
        summary: quest.summary,
        status,
        objectives,
        progressText: objectives.map((objective) => `${objective.label} (${objective.value}/${objective.count})`).join(" · "),
        rewards: { ...quest.rewards },
        expiresAtTick: state && Number.isFinite(Number(state.expiresAtTick)) ? Number(state.expiresAtTick) : null,
        expiresTicks: quest.expiresTicks || 0,
        namedSource: quest.namedSource || "",
        namedTemplateId: quest.namedTemplateId || ""
      };
    };

    const questsFor = (siteKey) => {
      const venue = venueFor(siteKey);
      if (!venue) return [];
      const s = normalize();
      const ids = new Set(venue.quests || []);
      for (const quest of dynamicQuests.values()) {
        if (quest.site === venue.site) ids.add(quest.id);
      }
      return [...ids]
        .map((id) => questById(id))
        .filter((quest) => quest && giverAvailable(quest))
        .map((quest) => questView(quest, s))
        .filter((view) => {
          if (!view.namedSource || view.status !== "available") return true;
          const giver = NPC_BY_ID.get(view.giver);
          return giver ? npcPresentAt(giver, venue.site) : true;
        });
    };

    const activeQuests = () => {
      const s = normalize();
      return allQuests()
        .filter((quest) => s.quests[quest.id] && ["active", "ready"].includes(s.quests[quest.id].status))
        .map((quest) => questView(quest, s));
    };

    const emitMessage = (message, depth = 0, kind = "info") => {
      const s = normalize();
      s.lastMessage = { text: message, kind, atTick: engine.now.tick, at: engine.now.text };
      engine.fire({
        type: "town:message",
        text: message,
        data: { message, kind }
      }, depth);
    };

    // One place that records progress, so kill/visit/talk use the same rules.
    const advance = (match, depth = 0) => {
      const s = normalize();
      const changed = [];
      for (const [id, state] of Object.entries(s.quests)) {
        if (state.status !== "active") continue;
        const quest = questById(id);
        if (!quest) continue;
        let touched = false;
        for (const objective of quest.objectives) {
          if (objective.type !== match.type) continue;
          if (objective.type === "talk") {
            if (objective.topic ? match.topic !== objective.topic : !match.greeting) continue;
          }
          if (objective.source && objective.source !== match.source) continue;
          if (objective.site && objective.site !== match.site) continue;
          if (objective.npc && objective.npc !== match.npc) continue;
          if (objective.race && objective.race !== match.race) continue;
          if (objective.topic && objective.topic !== match.topic) continue;
          const current = clamp(int(state.progress[objective.key], 0), 0, objective.count);
          if (current >= objective.count) continue;
          state.progress[objective.key] = current + 1;
          touched = true;
        }
        if (!touched) continue;
        const view = questView(quest, s);
        const ready = view.objectives.every((objective) => objective.done);
        if (ready) {
          state.status = "ready";
          state.readyAtTick = engine.now.tick;
          state.readyAt = engine.now.text;
        }
        s.updatedAtTick = engine.now.tick;
        changed.push({ quest, view, ready });
        engine.fire({
          type: ready ? "quest:ready" : "quest:progress",
          text: ready
            ? `${quest.name} is ready to turn in at ${venueFor(quest.site) ? venueFor(quest.site).name : quest.site}.`
            : `${quest.name}: ${view.progressText}`,
          data: { questId: quest.id, name: quest.name, site: quest.site, ready, objectives: view.objectives, progressText: view.progressText }
        }, depth);
      }
      return changed;
    };

    // Item objectives are checked against the live inventory, so picking up the last pelt
    // can make a quest ready without a separate turn-in event.
    const evaluateItemQuests = (depth = 0) => {
      const s = normalize();
      const bag = itemsModule();
      if (!bag || typeof bag.count !== "function") return [];
      const changed = [];
      for (const [id, state] of Object.entries(s.quests)) {
        if (state.status !== "active") continue;
        const quest = questById(id);
        if (!quest || !quest.objectives.some((objective) => objective.type === "item")) continue;
        const view = questView(quest, s);
        if (!view.objectives.every((objective) => objective.done)) continue;
        state.status = "ready";
        state.readyAtTick = engine.now.tick;
        state.readyAt = engine.now.text;
        s.updatedAtTick = engine.now.tick;
        changed.push({ quest, view, ready: true });
        engine.fire({
          type: "quest:ready",
          text: `${quest.name} is ready to turn in at ${venueFor(quest.site) ? venueFor(quest.site).name : quest.site}.`,
          data: { questId: quest.id, name: quest.name, site: quest.site, ready: true, objectives: view.objectives, progressText: view.progressText }
        }, depth);
      }
      return changed;
    };

    const rememberSpawn = (data) => {
      const id = text(data && data.id);
      if (!id) return;
      if (data.journalExempt === true || text(data.source) === "named") return;
      const s = normalize();
      s.spawns[id] = {
        id,
        name: text(data.name),
        source: text(data.source),
        site: siteKeyForLocation(text(data.locationId)),
        locationId: text(data.locationId),
        level: Math.max(1, int(data.level, 1)),
        race: text(data.race),
        archetype: data.archetype && typeof data.archetype === "object" ? text(data.archetype.key) : ""
      };
      s.updatedAtTick = engine.now.tick;
    };

    const clearSpawns = (ids) => {
      const s = normalize();
      for (const id of ids || []) delete s.spawns[id];
    };

    const dialogueFor = (npc, topic = null) => ({
      npcId: npc.id,
      name: npc.name,
      title: npc.title,
      text: topic ? topic.text : npc.greeting,
      topicKey: topic ? topic.key : "",
      questId: topic ? topic.quest : "",
      options: npc.topics.map((entry) => ({ key: entry.key, label: entry.label }))
    });

    const talk = (npcId, depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return null;
      if (!npcPresentHere(npc)) return null;
      const s = normalize();
      s.talked[npc.id] = true;
      s.lastDialogue = dialogueFor(npc);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:dialogue",
        text: `${npc.name}: ${npc.greeting}`,
        data: { ...s.lastDialogue }
      }, depth);
      advance({ type: "talk", npc: npc.id, greeting: true }, depth + 1);
      return s.lastDialogue;
    };

    const topic = (npcId, topicKey, depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc || !npcPresentHere(npc)) return null;
      const chosen = npc.topics.find((entry) => entry.key === text(topicKey));
      if (!chosen) return null;
      const s = normalize();
      s.lastDialogue = dialogueFor(npc, chosen);
      engine.fire({
        type: "town:topic",
        text: `${npc.name}: ${chosen.text}`,
        data: { ...s.lastDialogue }
      }, depth);
      advance({ type: "talk", npc: npc.id, topic: chosen.key }, depth + 1);
      return s.lastDialogue;
    };

    const closeDialogue = (depth = 0) => {
      const s = normalize();
      if (!s.lastDialogue) return null;
      const npcId = s.lastDialogue.npcId;
      s.lastDialogue = null;
      engine.fire({ type: "town:dialogueClosed", text: "You end the conversation.", data: { npcId } }, depth);
      return true;
    };

    const registerQuest = (rawQuest, depth = 0) => {
      const definition = mapQuest(rawQuest && typeof rawQuest === "object" ? rawQuest : null);
      if (!definition.id || !definition.site || !definition.objectives.length) {
        return { ok: false, reason: "invalid" };
      }
      const existing = questById(definition.id);
      if (existing) return { ok: true, existing: true, quest: questView(existing) };
      dynamicQuests.set(definition.id, definition);
      const s = normalize();
      s.customQuests[definition.id] = JSON.parse(JSON.stringify(definition));
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:questRegistered",
        text: "",
        data: { questId: definition.id, name: definition.name, site: definition.site, giver: definition.giver }
      }, depth);
      return { ok: true, existing: false, quest: questView(definition, s) };
    };

    const failQuest = (questId, reason = "", depth = 0) => {
      const quest = questById(text(questId));
      if (!quest) return null;
      const s = normalize();
      const state = s.quests[quest.id];
      if (!state || state.status === "done" || state.status === "failed") return questView(quest, s);
      state.status = "failed";
      state.failedAtTick = engine.now.tick;
      state.failedAt = engine.now.text;
      state.failureReason = text(reason);
      s.updatedAtTick = engine.now.tick;
      const view = questView(quest, s);
      engine.fire({
        type: "quest:failed",
        text: `${quest.name} has failed${reason ? `: ${reason}` : "."}`,
        data: { questId: quest.id, name: quest.name, site: quest.site, giver: quest.giver, reason: text(reason) }
      }, depth);
      return view;
    };

    const checkExpiredQuests = (depth = 0) => {
      const s = normalize();
      let failed = 0;
      for (const [id, state] of Object.entries(s.quests)) {
        if (!state || !["active", "ready"].includes(state.status)) continue;
        if (!Number.isFinite(Number(state.expiresAtTick))) continue;
        if (engine.now.tick < Number(state.expiresAtTick)) continue;
        failQuest(id, "the opportunity passed", depth + 1);
        failed += 1;
      }
      return failed;
    };

    const acceptQuest = (questId, depth = 0) => {
      const quest = questById(text(questId));
      if (!quest) return null;
      if (currentSiteKey() !== quest.site) return null;
      if (!giverAvailable(quest)) return null;
      const s = normalize();
      const existing = s.quests[quest.id];
      if (existing && existing.status !== "available" && existing.status !== "failed") return questView(quest, s);
      s.quests[quest.id] = {
        status: "active", progress: {},
        acceptedAtTick: engine.now.tick, acceptedAt: engine.now.text,
        expiresAtTick: quest.expiresTicks > 0 ? engine.now.tick + quest.expiresTicks : null
      };
      s.updatedAtTick = engine.now.tick;
      const view = questView(quest, s);
      engine.fire({
        type: "quest:accepted",
        text: `Quest accepted: ${quest.name}.`,
        data: { questId: quest.id, name: quest.name, site: quest.site, giver: quest.giver, summary: quest.summary, objectives: view.objectives, expiresAtTick: s.quests[quest.id].expiresAtTick }
      }, depth);
      evaluateItemQuests(depth + 1);
      return view;
    };

    const grantRewards = (quest, depth) => {
      const rewards = quest.rewards || {};
      const character = main();
      if (!character) return;
      if (rewards.gold) character.addGold(rewards.gold, `quest: ${quest.name}`, depth);
      if (rewards.reputation) character.adjustReputation(rewards.reputation, `quest: ${quest.name}`, depth);
      if (rewards.skill && rewards.skill.key) {
        character.trainSkill(rewards.skill.key, rewards.skill.points, `quest: ${quest.name}`, depth);
      }
      const factionKey = rewards.faction && text(rewards.faction.key)
        ? text(rewards.faction.key)
        : factionForSite(quest.site);
      const factionAmount = rewards.faction && Number.isFinite(Number(rewards.faction.amount))
        ? int(rewards.faction.amount, 1) : 1;
      adjustFaction(factionKey, factionAmount, `quest: ${quest.name}`, depth);
      const factionModule = engine.modules.get("factions");
      if (factionModule && typeof factionModule.adjustLocation === "function") {
        factionModule.adjustLocation(quest.site, 2, `quest: ${quest.name}`, depth);
      }
      if (quest.giver) adjustNpcRelation(quest.giver, 2, `quest: ${quest.name}`, depth);
    };

    const turnInQuest = (questId, depth = 0) => {
      const quest = questById(text(questId));
      if (!quest) return null;
      if (currentSiteKey() !== quest.site) return null;
      if (!giverAvailable(quest)) return null;
      const s = normalize();
      const state = s.quests[quest.id];
      if (!state) return null;
      if (state.status === "active") evaluateItemQuests(depth + 1);
      if (state.status !== "ready") return questView(quest, s);
      const bag = itemsModule();
      const itemObjectives = quest.objectives.filter((objective) => objective.type === "item");
      for (const objective of itemObjectives) {
        const have = bag && typeof bag.count === "function" ? bag.count(objective.item) : 0;
        if (have < objective.count) {
          emitMessage(`You need ${objective.count} ${objective.item} to finish this job.`, depth, "warn");
          return questView(quest, s);
        }
      }
      for (const objective of itemObjectives) {
        if (bag && typeof bag.consume === "function") bag.consume(objective.item, objective.count, depth);
      }
      state.status = "done";
      state.completedAtTick = engine.now.tick;
      state.completedAt = engine.now.text;
      s.updatedAtTick = engine.now.tick;
      grantRewards(quest, depth);
      const view = questView(quest, s);
      engine.fire({
        type: "quest:completed",
        text: quest.readyText || `Quest complete: ${quest.name}.`,
        data: { questId: quest.id, name: quest.name, site: quest.site, giver: quest.giver, rewards: { ...quest.rewards }, text: quest.readyText }
      }, depth);
      return view;
    };

    const spawnTrouble = (siteKey, depth = 0) => {
      const s = normalize();
      const source = TROUBLE_SOURCE;
      const locationId = currentSiteKey() === siteKey
        ? currentLocationId()
        : (mapModule() && mapModule().siteFor(siteKey) ? mapModule().siteFor(siteKey).id : "");
      engine.fire({ type: "character:clearTemp", data: { source } }, depth);
      const count = TROUBLE_MIN + Math.floor(engine.rng.next() * (TROUBLE_MAX - TROUBLE_MIN + 1));
      for (let i = 0; i < count; i++) {
        const level = TROUBLE_LEVEL_MIN + Math.floor(engine.rng.next() * (TROUBLE_LEVEL_MAX - TROUBLE_LEVEL_MIN + 1));
        engine.fire({
          type: "character:spawn",
          text: "A bandit steps out of the alley, knife already drawn.",
          data: {
            source, level, archetype: TROUBLE_ARCHETYPE,
            locationId,
            relation: { value: TROUBLE_RELATION, type: "bandit" }
          }
        }, depth);
      }
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:trouble",
        text: `${count} backstreet bandit${count === 1 ? "" : "s"} step${count === 1 ? "s" : ""} out of the dark.`,
        data: { site: siteKey, source, count }
      }, depth + 1);
      return { count, source };
    };

    const service = (siteKey, serviceId, depth = 0, options = {}) => {
      const venue = venueFor(siteKey);
      const id = text(serviceId);
      if (!venue || !venue.services.includes(id)) return { ok: false, reason: "unknown" };
      if (currentSiteKey() !== venue.site) return { ok: false, reason: "away" };
      const s = normalize();
      s.lastMessage = null;
      const character = main();

      if (id === "gamble") {
        if (!character || !character.spendGold(CASINO_BET, `a wager at ${venue.name}`, depth)) {
          emitMessage(`You need ${CASINO_BET} gold to gamble.`, depth, "warn");
          return { ok: false, reason: "gold", price: CASINO_BET };
        }
        const roll = Math.round(engine.rng.next() * 1000) / 10;
        const win = roll < CASINO_CHANCE;
        if (win) {
          const payout = CASINO_BET * CASINO_PAYOUT;
          if (character && typeof character.addGold === "function") character.addGold(payout, `a win at ${venue.name}`, depth + 1);
          engine.fire({
            type: "casino:won",
            text: `The wheel stops in your favour. You win ${payout} gold.`,
            data: { amount: payout, bet: CASINO_BET, profit: payout - CASINO_BET, site: venue.site, chance: CASINO_CHANCE, roll }
          }, depth + 1);
          s.updatedAtTick = engine.now.tick;
          return { ok: true, win: true, bet: CASINO_BET, payout, roll };
        }
        emitMessage(`The wheel takes your ${CASINO_BET} gold.`, depth);
        s.updatedAtTick = engine.now.tick;
        return { ok: true, win: false, bet: CASINO_BET, payout: 0, roll };
      }

      if (id === "rent_room") {
        if (s.roomRented) {
          emitMessage("You already have a room for the night.", depth);
          return { ok: false, reason: "already_rented" };
        }
        const price = Math.max(0, int(SERVICES.rent_room.priceGold, ROOM_PRICE));
        if (!character || !character.spendGold(price, `a room at ${venue.name}`, depth)) {
          emitMessage(`You need ${price} gold to rent a room.`, depth, "warn");
          return { ok: false, reason: "gold", price };
        }
        s.roomRented = true;
        s.rentedAtTick = engine.now.tick;
        s.rentedAt = engine.now.text;
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "town:roomRented",
          text: `You pay ${price} gold for a room at ${venue.name}.`,
          data: { site: venue.site, price, gold: character.gold(), rentedAtTick: s.rentedAtTick }
        }, depth);
        return { ok: true, price };
      }

      if (id === "sleep") {
        if (!s.roomRented) {
          emitMessage("Rent a room before you sleep.", depth, "warn");
          return { ok: false, reason: "no_room" };
        }
        const serviceDef = SERVICES.sleep || {};
        const accommodationKey = text(serviceDef.accommodation) || "tavern";
        const accommodation = ACCOMMODATIONS[accommodationKey] || {};
        const nowMinute = engine.now.hour * 60 + engine.now.minute;
        let maxMinutes = null;
        if (Number.isFinite(Number(accommodation.maxUntilHour))) {
          let target = (Number(accommodation.maxUntilHour) % 24) * 60;
          if (nowMinute >= target) target += 1440;
          maxMinutes = Math.max(0, target - nowMinute);
        }
        const requestedHours = clamp(int(options.hours, 8), 1, 24);
        const requestedMinutes = requestedHours * 60;
        const minutes = maxMinutes === null ? requestedMinutes : Math.min(requestedMinutes, maxMinutes);
        if (minutes < 1) {
          emitMessage("It is too close to 8:00 AM to sleep here.", depth, "warn");
          return { ok: false, reason: "too_late", maxMinutes: 0 };
        }
        const hours = Math.round((minutes / 60) * 100) / 100;
        const before = engine.now.text;
        const hungerLoss = Math.round(SLEEP_HUNGER * (hours / 8) * 10) / 10;
        const thirstLoss = Math.round(SLEEP_THIRST * (hours / 8) * 10) / 10;
        engine.fire({
          type: "town:sleepBegan",
          text: "You settle in to rest.",
          data: {
            site: venue.site, accommodation: accommodationKey,
            minutes, hours, requestedHours, maxMinutes,
            hungerLoss, thirstLoss
          }
        }, depth);
        if (character && typeof character.sleepRecover === "function") {
          character.sleepRecover(hours, SLEEP_RECOVERY, depth + 1);
        } else if (character && typeof character.restoreHp === "function") {
          character.restoreHp(`sleep at ${venue.name}`, depth + 1);
        }
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        const ticks = Math.max(1, Math.ceil(minutes / tick));
        engine.step(ticks);
        s.roomRented = false;
        s.lastSleepAtTick = engine.now.tick;
        s.lastSleepAt = engine.now.text;
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "town:slept",
          text: `You wake after ${hours} hour${hours === 1 ? "" : "s"} of rest - ${engine.now.text}.`,
          data: {
            site: venue.site, before, after: engine.now.text,
            minutes, hours, requestedHours, maxMinutes, accommodation: accommodationKey,
            hungerLoss, thirstLoss, ticks
          }
        }, depth);
        return { ok: true, before, after: engine.now.text, minutes, hours, maxMinutes };
      }

      if (id === "heal_wounds") {
        const state = (engine.state.modules.mainCharacter || {}).character;
        if (!state) return { ok: false, reason: "no_character" };
        const body = B && B.summary ? B.summary(state.body) : null;
        const missingHp = Math.max(0, state.stats.hpMax - state.stats.hpCurrent);
        const missingParts = body ? body.missing.length : 0;
        const bloodLoss = body ? body.bloodLoss : 0;
        const price = Math.max(0, Math.ceil(missingHp / 4) + missingParts * 15 + Math.ceil(bloodLoss / 2));
        if (!missingHp && !missingParts && !bloodLoss) {
          emitMessage("Sera looks you over. 'You are already whole. Keep it that way.'", depth);
          return { ok: false, reason: "healthy" };
        }
        if (!character || !character.spendGold(price, `healing at ${venue.name}`, depth)) {
          emitMessage(`You need ${price} gold for treatment.`, depth, "warn");
          return { ok: false, reason: "gold", price };
        }
        character.healWounds(depth + 1);
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "town:healed",
          text: `Sera cleans, stitches and restores what she can. You pay ${price} gold.`,
          data: { site: venue.site, price, missingHp, missingParts, bloodLoss }
        }, depth);
        return { ok: true, price };
      }

      if (id === "camp_rest") {
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        engine.step(Math.max(1, Math.ceil(60 / tick)));
        const survival = survivalModule();
        if (survival && typeof survival.restAt === "function") survival.restAt(depth + 1, 50);
        if (character) character.heal(10, `camp at ${venue.name}`, depth);
        engine.fire({
          type: "town:camp",
          text: "You make camp, eat something and let the fire do its work.",
          data: { site: venue.site, kind: "rest" }
        }, depth);
        return { ok: true, kind: "rest" };
      }

      if (id === "camp_cook") {
        const survival = survivalModule();
        if (!survival || typeof survival.eat !== "function") return { ok: false, reason: "no_survival" };
        if (!survival.eat(depth + 1)) return { ok: false, reason: "rations" };
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        engine.step(Math.max(1, Math.ceil(30 / tick)));
        engine.fire({ type: "town:camp", text: "You cook a meal over the camp fire.", data: { site: venue.site, kind: "cook" } }, depth);
        return { ok: true, kind: "cook" };
      }

      if (id === "camp_tend") {
        if (character) character.heal(25, `tending wounds at ${venue.name}`, depth);
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        engine.step(Math.max(1, Math.ceil(60 / tick)));
        engine.fire({ type: "town:camp", text: "You clean and bind your wounds by the fire.", data: { site: venue.site, kind: "tend" } }, depth);
        return { ok: true, kind: "tend" };
      }

      if (id === "camp_train") {
        const price = Math.max(0, int(SERVICES.camp_train.priceGold, 15));
        if (!character || !character.spendGold(price, `animal handling training at ${venue.name}`, depth)) {
          emitMessage(`You need ${price} gold for training.`, depth, "warn");
          return { ok: false, reason: "gold", price };
        }
        character.trainSkill("animal_handling", 2, `training at ${venue.name}`, depth);
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        engine.step(Math.max(1, Math.ceil(60 / tick)));
        engine.fire({ type: "town:camp", text: "You spend an hour learning how beasts move and when they yield.", data: { site: venue.site, kind: "train" } }, depth);
        return { ok: true, kind: "train", price };
      }

      if (id === "look_for_trouble") {
        const combat = engine.state.modules.combat;
        if (combat && combat.active) {
          emitMessage("Finish the fight before looking for another.", depth, "warn");
          return { ok: false, reason: "combat" };
        }
        return { ok: true, ...spawnTrouble(venue.site, depth) };
      }

      return { ok: false, reason: "unknown" };
    };

    // Authored town NPCs are local profiles, not live characters. Keeping one creates the
    // normal Named NPC record with the same id, so cards, memory, ledger, schedules and
    // residences all use the existing character pipeline instead of a second NPC database.
    const npcMembership = (npcId) => {
      const factionModule = engine.modules.get("factions");
      if (factionModule && typeof factionModule.membershipFor === "function") {
        return factionModule.membershipFor(npcId);
      }
      return { public: [], hidden: [] };
    };

    const keepNpc = (npcId, depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return { ok: false, reason: "npc" };
      const namedModule = engine.modules.get("named");
      if (namedModule && typeof namedModule.isNamed === "function" && namedModule.isNamed(npc.id)) {
        return {
          ok: false,
          reason: "named",
          message: "Named residents stay in their own world record, not your journal."
        };
      }
      const charsMod = engine.modules.get("characters");
      if (!charsMod || typeof charsMod.ensureNamed !== "function") {
        return { ok: false, reason: "characters" };
      }
      const npcModule = engine.modules.get("npc");
      if (npcModule && typeof npcModule.canSave === "function") {
        const allowed = npcModule.canSave(npc.id);
        if (!allowed.ok) return { ok: false, reason: allowed.reason, message: allowed.message };
      }
      const map = mapModule();
      const site = map && typeof map.siteFor === "function" ? map.siteFor(npc.site) : null;
      const locationId = currentSiteKey() === npc.site
        ? currentLocationId()
        : (site && site.id ? site.id : "");
      const venue = venueFor(npc.site);
      const profile = mod.npcProfile(npc.id);
      const membership = npcMembership(npc.id);
      const factionModule = engine.modules.get("factions");
      const publicFactions = factionModule && typeof factionModule.publicView === "function"
        ? factionModule.publicView(npc.id)
        : (membership.public || []).map((key) => ({ key, label: key }));
      const player = main();
      const playerName = player && player.character ? player.character.name || "" : "";
      const ensured = charsMod.ensureNamed(depth + 1, {
        id: npc.id,
        name: npc.name,
        role: npc.title,
        occupation: npc.occupation || npc.title,
        archetype: npc.archetype,
        level: npc.level,
        age: npc.age === null ? undefined : npc.age,
        gender: npc.gender || undefined,
        race: npc.race,
        personality: npc.personality || undefined,
        traits: npc.traits.length ? npc.traits.slice() : undefined,
        behavior: Object.keys(npc.behavior).length ? { ...npc.behavior } : undefined,
        voice: npc.voice,
        greeting: npc.greeting,
        background: npc.background,
        knownTopics: npc.topics.map((topic) => topic.label),
        relation: { value: npcRelationValue(npc.id), type: "neutral" },
        factions: membership,
        locationId,
        schedule: npc.schedule.map((entry) => ({ ...entry })),
        activity: npcActivity(npc.id),
        source: "town",
        saved: true
      });
      if (!ensured || !ensured.ok) return ensured || { ok: false, reason: "characters" };
      const s = normalize();
      delete s.spawns[npc.id];
      const character = ensured.character;
      if (character) {
        character.townId = npc.id;
        character.saved = true;
      }
      if (npcModule && typeof npcModule.registerSavedNpc === "function" && character) {
        npcModule.registerSavedNpc(character, {
          profile,
          townNpc: npc,
          locationName: venue ? venue.name : "",
          factions: publicFactions,
          playerName,
          refreshCard: true
        }, depth + 1);
      }
      const ledger = engine.modules.get("ledger");
      let recorded = null;
      if (ledger && typeof ledger.record === "function") recorded = ledger.record(npc.id, depth + 1);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:npcKept",
        text: `${npc.name} is written into your journal.`,
        data: { id: npc.id, name: npc.name, created: ensured.created === true, ledger: !!(recorded && recorded.ok) }
      }, depth);
      return {
        ok: true,
        id: npc.id,
        name: npc.name,
        created: ensured.created === true,
        character,
        ledgerRecorded: !!(recorded && recorded.ok)
      };
    };

    const mod = {
      name: "town", depends: ["mainCharacter", "map"],

      init(eng) {
        engine = eng;
        dynamicQuests.clear();
        normalize();
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:character:spawned", (e) => rememberSpawn(e.data || {}));
        engine.on("event:dialogue:talked", (e) => {
          const npcId = text(e.data && e.data.npcId);
          if (NPC_BY_ID.has(npcId)) advance({ type: "talk", npc: npcId, greeting: true }, e.depth + 1);
        });
        engine.on("event:dialogue:topic", (e) => {
          const data = e.data || {};
          const profile = data.npc && typeof data.npc === "object" ? data.npc : {};
          const npcId = text(profile.townId || profile.id);
          const npc = NPC_BY_ID.get(npcId);
          if (!npc) return;
          const raw = text(data.topic);
          const topicKey = raw.startsWith("custom:") ? raw.slice(7) : raw;
          if (!topicKey || !npc.topics.some((entry) => entry.key === topicKey)) return;
          advance({ type: "talk", npc: npc.id, topic: topicKey }, e.depth + 1);
        });
        engine.on("event:dialogue:relation", (e) => {
          const data = e.data || {};
          const npcId = text(data.townId);
          if (!npcId || !NPC_BY_ID.has(npcId)) return;
          adjustNpcRelation(npcId, int(data.delta, 0), "conversation", e.depth + 1);
        });
        engine.on("event:character:tempCleared", (e) => clearSpawns((e.data && e.data.ids) || []));
        engine.on("event:items:changed", (e) => evaluateItemQuests(e.depth + 1));
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId) return;
          const s = normalize();
          const spawn = s.spawns[data.loserId];
          if (!spawn) return;
          advance({ type: "kill", source: spawn.source, site: spawn.site, race: spawn.race }, e.depth + 1);
          delete s.spawns[data.loserId];
        });
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          const s = normalize();
          s.lastMessage = null;
          const site = siteKeyForLocation(data.id);
          if (s.lastDialogue && siteKeyForLocation(data.id) !== (NPC_BY_ID.get(s.lastDialogue.npcId) || {}).site) {
            s.lastDialogue = null;
          }
          if (site) advance({ type: "visit", site }, e.depth + 1);
          evaluateItemQuests(e.depth + 1);
        });
      },

      onLoad(eng) {
        engine = eng;
        dynamicQuests.clear();
        normalize();
      },

      onTick() {
        if (engine.now.tick % 6 === 0) checkExpiredQuests();
      },

      venueFor,
      venueView,
      npcProfile: (npcId) => {
        const npc = NPC_BY_ID.get(text(npcId));
        if (!npc) return null;
        const activity = npcActivity(npc.id);
        const venue = venueFor(activity && activity.siteKey ? activity.siteKey : npc.site);
        const namedModule = engine.modules.get("named");
        const named = !!(namedModule && typeof namedModule.isNamed === "function" && namedModule.isNamed(npc.id));
        const behavior = global.CharacterBehavior;
        const weights = behavior && typeof behavior.weightsFor === "function"
          ? behavior.weightsFor({
              role: npc.title,
              occupation: npc.occupation || npc.title,
              archetype: npc.archetype,
              traits: npc.traits,
              behavior: npc.behavior
            }, null)
          : {};
        const factionModule = engine.modules.get("factions");
        return {
          id: npc.id,
          name: npc.name,
          title: npc.title,
          role: npc.title,
          occupation: npc.occupation || npc.title,
          level: npc.level,
          background: npc.background,
          age: npc.age,
          gender: npc.gender,
          race: npc.race,
          archetype: npc.archetype,
          personality: npc.personality,
          traits: npc.traits.slice(),
          behavior: { ...npc.behavior },
          voice: npc.voice,
          greeting: npc.greeting,
          customTopics: npc.topics.map((topic) => ({ ...topic })),
          behaviorWeights: weights,
          factions: factionModule && typeof factionModule.publicView === "function" ? factionModule.publicView(npc.id) : [],
          relation: { value: npcRelationValue(npc.id), type: "neutral" },
          activity,
          siteKey: activity && activity.siteKey ? activity.siteKey : npc.site,
          busy: !!activity && (activity.phase === "night" || /sleep|rest|asleep|closed/.test(text(activity.activity).toLowerCase())),
          injured: false,
          hostile: npcRelationValue(npc.id) <= -31,
          townId: npc.id,
          named,
          allowAttack: named,
          place: venue ? venue.name : ""
        };
      },
      questsFor,
      activeQuests,
      registerQuest,
      failQuest,
      checkExpiredQuests,
      questView: (questId) => {
        const quest = questById(text(questId));
        return quest ? questView(quest) : null;
      },
      roomRented: () => normalize().roomRented,
      lastDialogue: () => normalize().lastDialogue,
      lastMessage: () => normalize().lastMessage,
      talkedTo: (npcId) => normalize().talked[text(npcId)] === true,

      // Living-world state.
      npcRelation: (npcId) => npcRelationValue(npcId),
      npcActivity,
      npcPresentAt,
      npcPresentHere,
      adjustNpcRelation,
      factions: () => factionView(),
      factionValue,
      adjustFaction,
      companions: () => companionList().map((companion) => ({ ...companion })),
      companionBonus,
      recruitCompanion,
      companionOffer,
      companionEligibility,
      dismissCompanion,
      keepNpc,
      isKept: (npcId) => !!((characters().named || {})[text(npcId)]),

      talk,
      topic,
      closeDialogue,
      acceptQuest,
      turnInQuest,
      service,
      sleepOptions,

      // The enemies this module spawned at a site, still present in Temporary Spawn.
      // Only real trouble counts: ordinary townsfolk spawned by populace are not threats.
      enemiesFor: (siteKey) => {
        const s = normalize();
        const temp = characters().temp || {};
        const key = text(siteKey);
        return Object.values(s.spawns)
          .filter((spawn) => spawn.site === key && spawn.source === TROUBLE_SOURCE && temp[spawn.id])
          .map((spawn) => ({
            id: spawn.id,
            name: (temp[spawn.id] && temp[spawn.id].name) || spawn.name,
            level: spawn.level,
            relationType: (temp[spawn.id] && temp[spawn.id].relation && text(temp[spawn.id].relation.type)) || "bandit",
            source: spawn.source
          }));
      },

      gold: () => {
        const character = main();
        return character && typeof character.gold === "function" ? character.gold() : 0;
      },

      status() {
        const s = normalize();
        return {
          roomRented: s.roomRented,
          rentedAtTick: s.rentedAtTick,
          quests: JSON.parse(JSON.stringify(s.quests)),
          activeQuests: activeQuests(),
          talked: { ...s.talked },
          npcRelations: { ...s.npcRelations },
          factions: factionView(),
          companions: companionList().map((companion) => ({ ...companion })),
          lastDialogue: s.lastDialogue,
          lastSleepAtTick: s.lastSleepAtTick,
          spawns: JSON.parse(JSON.stringify(s.spawns))
        };
      }
    };

    return mod;
  }

  global.createTownModule = createTownModule;
})(typeof window !== "undefined" ? window : globalThis);
