/* Town module v1.0 — venues, gold services, room rental, simple dialogue and quests.
   It owns the `town` slice and reads only its own content plus the map/location ids it is
   told about. It never edits another module's slice: gold, healing and training go through
   the mainCharacter module's public methods, and NPCs spawn through character:spawn.
   Content lives in town/data.js. See town/README.md and ENGINE_SPEC.md. */
(function (global) {
  "use strict";
  const D = global.TownData;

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
  const SLEEP_MINUTES = Math.max(60, int(SETTINGS.sleepMinutes, 1440));
  const TROUBLE = SETTINGS.trouble && typeof SETTINGS.trouble === "object" ? SETTINGS.trouble : {};
  const TROUBLE_SOURCE = text(TROUBLE.source) || "backstreets";
  const TROUBLE_MIN = Math.max(1, int(TROUBLE.minCount, 1));
  const TROUBLE_MAX = Math.max(TROUBLE_MIN, int(TROUBLE.maxCount, 3));
  const TROUBLE_LEVEL_MIN = Math.max(1, int(TROUBLE.minLevel, 1));
  const TROUBLE_LEVEL_MAX = Math.max(TROUBLE_LEVEL_MIN, int(TROUBLE.maxLevel, 2));
  const TROUBLE_ARCHETYPE = text(TROUBLE.archetype) || "bandit";
  const TROUBLE_RELATION = clamp(int(TROUBLE.relationValue, -42), -100, 100);

  const SERVICES = D.services && typeof D.services === "object" ? D.services : {};
  const SERVICE_ORDER = ["rent_room", "sleep", "look_for_trouble"];
  const QUEST_TYPES = new Set(["kill", "visit", "talk"]);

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
      greeting: text(npc.greeting),
      topics: Array.isArray(npc.topics) ? npc.topics.map((topic) => ({
        key: text(topic.key),
        label: text(topic.label),
        text: text(topic.text),
        quest: text(topic.quest)
      })).filter((topic) => topic.key && topic.label) : []
    }));
  const NPC_BY_ID = new Map(NPCS.map((npc) => [npc.id, npc]));

  const QUESTS = D.quests
    .filter((quest) => quest && text(quest.id) && text(quest.site))
    .map((quest) => ({
      id: text(quest.id),
      site: text(quest.site),
      giver: text(quest.giver),
      name: text(quest.name) || text(quest.id),
      summary: text(quest.summary),
      objectives: Array.isArray(quest.objectives) ? quest.objectives.map((objective, index) => ({
        key: text(objective.key) || `objective_${index + 1}`,
        type: QUEST_TYPES.has(objective.type) ? objective.type : "visit",
        source: text(objective.source),
        site: text(objective.site),
        npc: text(objective.npc),
        race: text(objective.race),
        count: Math.max(1, int(objective.count, 1)),
        label: text(objective.label) || text(objective.key)
      })) : [],
      rewards: quest.rewards && typeof quest.rewards === "object" ? quest.rewards : {},
      readyText: text(quest.readyText)
    }))
    .filter((quest) => quest.objectives.length);
  const QUEST_BY_ID = new Map(QUESTS.map((quest) => [quest.id, quest]));

  function createTownModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.town;   // never cache: load() replaces the state
    const main = () => engine.modules.get("mainCharacter");
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };
    const mapModule = () => engine.modules.get("map");
    const locationState = () => engine.state.modules.locations || {};

    const defaults = () => ({
      roomRented: false,
      rentedAtTick: null,
      rentedAt: "",
      quests: {},
      spawns: {},
      talked: {},
      lastDialogue: null,
      lastMessage: null,
      lastSleepAtTick: null,
      lastSleepAt: "",
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("town", defaults());
      if (!s.quests || typeof s.quests !== "object" || Array.isArray(s.quests)) s.quests = {};
      if (!s.spawns || typeof s.spawns !== "object" || Array.isArray(s.spawns)) s.spawns = {};
      if (!s.talked || typeof s.talked !== "object" || Array.isArray(s.talked)) s.talked = {};
      s.roomRented = s.roomRented === true;
      if (!Number.isFinite(Number(s.rentedAtTick))) s.rentedAtTick = null;
      if (!Number.isFinite(Number(s.lastSleepAtTick))) s.lastSleepAtTick = null;
      if (typeof s.rentedAt !== "string") s.rentedAt = "";
      if (typeof s.lastSleepAt !== "string") s.lastSleepAt = "";
      if (!s.lastDialogue || typeof s.lastDialogue !== "object") s.lastDialogue = null;
      if (!s.lastMessage || typeof s.lastMessage !== "object") s.lastMessage = null;
      for (const id of Object.keys(s.quests)) {
        if (!QUEST_BY_ID.has(id)) { delete s.quests[id]; continue; }
        const q = s.quests[id];
        if (!q || typeof q !== "object") { delete s.quests[id]; continue; }
        q.status = ["active", "ready", "done"].includes(q.status) ? q.status : "active";
        if (!q.progress || typeof q.progress !== "object" || Array.isArray(q.progress)) q.progress = {};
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

    const publicService = (id) => {
      const service = SERVICES[id];
      if (!service) return null;
      const price = id === "rent_room" ? Math.max(0, int(service.priceGold, ROOM_PRICE)) : 0;
      return {
        id,
        label: text(service.label) || id,
        description: text(service.description),
        priceGold: price,
        requiresRoom: service.requiresRoom === true
      };
    };

    const venueView = (siteKey) => {
      const venue = venueFor(siteKey);
      if (!venue) return null;
      const s = normalize();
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
        npcs: venue.npcs.map((id) => NPC_BY_ID.get(id)).filter(Boolean).map((npc) => ({
          id: npc.id, name: npc.name, title: npc.title,
          talked: s.talked[npc.id] === true
        })),
        quests: venue.quests.map((id) => QUEST_BY_ID.get(id)).filter(Boolean).map((quest) => questView(quest, s))
      };
    };

    const questView = (quest, s = normalize()) => {
      const state = s.quests[quest.id];
      const status = state ? state.status : "available";
      const progress = state && state.progress ? state.progress : {};
      const objectives = quest.objectives.map((objective) => {
        const count = clamp(int(progress[objective.key], 0), 0, objective.count);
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
        rewards: { ...quest.rewards }
      };
    };

    const questsFor = (siteKey) => {
      const venue = venueFor(siteKey);
      if (!venue) return [];
      const s = normalize();
      return venue.quests.map((id) => QUEST_BY_ID.get(id)).filter(Boolean).map((quest) => questView(quest, s));
    };

    const activeQuests = () => {
      const s = normalize();
      return QUESTS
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
        const quest = QUEST_BY_ID.get(id);
        if (!quest) continue;
        let touched = false;
        for (const objective of quest.objectives) {
          if (objective.type !== match.type) continue;
          if (objective.source && objective.source !== match.source) continue;
          if (objective.site && objective.site !== match.site) continue;
          if (objective.npc && objective.npc !== match.npc) continue;
          if (objective.race && objective.race !== match.race) continue;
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

    const rememberSpawn = (data) => {
      const id = text(data && data.id);
      if (!id) return;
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
      if (currentSiteKey() !== npc.site) return null;
      const s = normalize();
      s.talked[npc.id] = true;
      s.lastDialogue = dialogueFor(npc);
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "town:dialogue",
        text: `${npc.name}: ${npc.greeting}`,
        data: { ...s.lastDialogue }
      }, depth);
      advance({ type: "talk", npc: npc.id }, depth + 1);
      return s.lastDialogue;
    };

    const topic = (npcId, topicKey, depth = 0) => {
      const npc = NPC_BY_ID.get(text(npcId));
      if (!npc) return null;
      const chosen = npc.topics.find((entry) => entry.key === text(topicKey));
      if (!chosen) return null;
      const s = normalize();
      s.lastDialogue = dialogueFor(npc, chosen);
      engine.fire({
        type: "town:topic",
        text: `${npc.name}: ${chosen.text}`,
        data: { ...s.lastDialogue }
      }, depth);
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

    const acceptQuest = (questId, depth = 0) => {
      const quest = QUEST_BY_ID.get(text(questId));
      if (!quest) return null;
      if (currentSiteKey() !== quest.site) return null;
      const s = normalize();
      const existing = s.quests[quest.id];
      if (existing && existing.status !== "available") return questView(quest, s);
      s.quests[quest.id] = {
        status: "active", progress: {},
        acceptedAtTick: engine.now.tick, acceptedAt: engine.now.text
      };
      s.updatedAtTick = engine.now.tick;
      const view = questView(quest, s);
      engine.fire({
        type: "quest:accepted",
        text: `Quest accepted: ${quest.name}.`,
        data: { questId: quest.id, name: quest.name, site: quest.site, summary: quest.summary, objectives: view.objectives }
      }, depth);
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
    };

    const turnInQuest = (questId, depth = 0) => {
      const quest = QUEST_BY_ID.get(text(questId));
      if (!quest) return null;
      if (currentSiteKey() !== quest.site) return null;
      const s = normalize();
      const state = s.quests[quest.id];
      if (!state || state.status !== "ready") return state ? questView(quest, s) : null;
      state.status = "done";
      state.completedAtTick = engine.now.tick;
      state.completedAt = engine.now.text;
      s.updatedAtTick = engine.now.tick;
      grantRewards(quest, depth);
      const view = questView(quest, s);
      engine.fire({
        type: "quest:completed",
        text: quest.readyText || `Quest complete: ${quest.name}.`,
        data: { questId: quest.id, name: quest.name, site: quest.site, rewards: { ...quest.rewards }, text: quest.readyText }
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

    const service = (siteKey, serviceId, depth = 0) => {
      const venue = venueFor(siteKey);
      const id = text(serviceId);
      if (!venue || !venue.services.includes(id)) return { ok: false, reason: "unknown" };
      if (currentSiteKey() !== venue.site) return { ok: false, reason: "away" };
      const s = normalize();
      s.lastMessage = null;
      const character = main();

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
        const before = engine.now.text;
        if (character) character.restoreHp(`a night at ${venue.name}`, depth);
        const tick = Math.max(1, int(engine.now.tickMinutes, 10));
        const ticks = Math.max(1, Math.ceil(SLEEP_MINUTES / tick));
        engine.step(ticks);
        s.roomRented = false;
        s.lastSleepAtTick = engine.now.tick;
        s.lastSleepAt = engine.now.text;
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "town:slept",
          text: `You sleep until morning. A new day begins — ${engine.now.text}.`,
          data: {
            site: venue.site, before, after: engine.now.text,
            minutes: ticks * tick, ticks
          }
        }, depth);
        return { ok: true, before, after: engine.now.text };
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

    const mod = {
      name: "town", depends: ["mainCharacter", "map"],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:character:spawned", (e) => rememberSpawn(e.data || {}));
        engine.on("event:dialogue:talked", (e) => {
          const npcId = text(e.data && e.data.npcId);
          if (NPC_BY_ID.has(npcId)) advance({ type: "talk", npc: npcId }, e.depth + 1);
        });
        engine.on("event:character:tempCleared", (e) => clearSpawns((e.data && e.data.ids) || []));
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
        });
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      venueFor,
      venueView,
      npcProfile: (npcId) => {
        const npc = NPC_BY_ID.get(text(npcId));
        if (!npc) return null;
        const venue = venueFor(npc.site);
        return {
          id: npc.id,
          name: npc.name,
          title: npc.title,
          role: npc.title,
          level: 1,
          voice: npc.voice,
          greeting: npc.greeting,
          customTopics: npc.topics.map((topic) => ({ ...topic })),
          relation: { value: 10, type: "neutral" },
          townId: npc.id,
          allowAttack: false,
          place: venue ? venue.name : ""
        };
      },
      questsFor,
      activeQuests,
      questView: (questId) => {
        const quest = QUEST_BY_ID.get(text(questId));
        return quest ? questView(quest) : null;
      },
      roomRented: () => normalize().roomRented,
      lastDialogue: () => normalize().lastDialogue,
      lastMessage: () => normalize().lastMessage,
      talkedTo: (npcId) => normalize().talked[text(npcId)] === true,

      talk,
      topic,
      closeDialogue,
      acceptQuest,
      turnInQuest,
      service,

      // The enemies this module spawned at a site, still present in Temporary Spawn.
      enemiesFor: (siteKey) => {
        const s = normalize();
        const temp = characters().temp || {};
        const key = text(siteKey);
        return Object.values(s.spawns)
          .filter((spawn) => spawn.site === key && temp[spawn.id])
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
