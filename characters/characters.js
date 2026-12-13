/* Characters module v0.6 — NPC generator + Named NPC / Temporary Spawn storage. See ENGINE_SPEC.md.
   Add an attribute: push one { key, generate } entry into ATTRIBUTES. Order matters; each gets the character built so far.
   Base stats are defined once in characters/statsData.js and shared with the mainCharacter module.
   Every character owns a humanoid body built from characters/bodyData.js.
   Personalities, behavior axes, relation bands/types and level bounds are data in
   characters/data.js. Relations run -100..100 and store { value, type }; the band names
   the value and a type supplies the 61+ label. NPCs also carry a level, which is a
   framework for later progression (nothing reads it for stats yet).
   character:spawn accepts overrides { source, level, relation, locationId, hostility };
   character:spawned echoes that metadata so other modules can map the new NPC.
   The module also applies combat:damage to the NPC it names. */
(function (global) {
  "use strict";
  const D = global.CharacterData;
  const CS = global.CharacterStats;
  const B = global.CharacterBody;
  const CB = global.CharacterBehavior || {
    archetypes: ["friendly", "aggressive", "cautious", "greedy", "noble", "cowardly", "charismatic", "manipulative", "stoic", "curious", "fanatical", "compassionate"],
    weightsFor: () => ({ friendly: 0.4, cautious: 0.4, stoic: 0.4 })
  };
  const pick = (rng, arr) => arr[Math.floor(rng.next() * arr.length)];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  if (!CS) throw new Error("characters/stats.js must define CharacterStats (load it after statsData.js)");
  if (!B) throw new Error("characters/bodyData.js and characters/body.js must define CharacterBody");
  if (!Array.isArray(D.personalities) || !D.personalities.length)
    throw new Error("characters/data.js must define CharacterData.personalities");
  if (!Array.isArray(D.behaviorAxes) || !D.behaviorAxes.length)
    throw new Error("characters/data.js must define CharacterData.behaviorAxes");
  if (!D.relations || !Array.isArray(D.relations.bands) || !D.relations.bands.length)
    throw new Error("characters/data.js must define CharacterData.relations.bands");
  if (!Array.isArray(D.relations.types) || !D.relations.types.length)
    throw new Error("characters/data.js must define CharacterData.relations.types");
  const STAT_DEFS = CS.statDefs;
  const ARCHETYPES = CS.archetypes;
  const BEHAVIOR_AXES = D.behaviorAxes;
  const PERSONALITIES = D.personalities;
  const RELATIONS = D.relations;
  const REL_BANDS = RELATIONS.bands;
  const REL_TYPES = RELATIONS.types;
  const REL_BY_TYPE = new Map(REL_TYPES.map((type) => [type.key, type]));
  const REL_MIN = Number.isFinite(Number(RELATIONS.min)) ? Math.round(Number(RELATIONS.min)) : -100;
  const REL_MAX = Number.isFinite(Number(RELATIONS.max)) ? Math.round(Number(RELATIONS.max)) : 100;
  const REL_DEFAULT = clamp(
    Number.isFinite(Number(RELATIONS.default)) ? Math.round(Number(RELATIONS.default)) : 0,
    REL_MIN, REL_MAX
  );
  const REL_DEFAULT_TYPE = REL_BY_TYPE.has(RELATIONS.defaultType) ? RELATIONS.defaultType : REL_TYPES[0].key;
  const LEVELS = D.levels || {};
  const LEVEL_MIN = Number.isFinite(Number(LEVELS.min)) ? Math.round(Number(LEVELS.min)) : 1;
  const LEVEL_MAX = Math.max(LEVEL_MIN, Number.isFinite(Number(LEVELS.max)) ? Math.round(Number(LEVELS.max)) : 100);
  const LEVEL_DEFAULT = clamp(
    Number.isFinite(Number(LEVELS.default)) ? Math.round(Number(LEVELS.default)) : LEVEL_MIN,
    LEVEL_MIN, LEVEL_MAX
  );

  const personalityById = (id) => PERSONALITIES.find((profile) => profile.id === id) || null;

  // Nearest archetype by trait overlap. Used only for old saves without a personality id.
  const closestPersonality = (traits) => {
    const list = Array.isArray(traits) ? traits : [];
    let best = PERSONALITIES[0], bestScore = -1;
    for (const profile of PERSONALITIES) {
      const score = profile.traits.reduce((total, trait) => total + (list.includes(trait) ? 1 : 0), 0);
      if (score > bestScore) { best = profile; bestScore = score; }
    }
    return best;
  };

  // Clamp saved values; fill missing axes from the archetype, then from 50.
  const makeBehavior = (profile, saved = null) => {
    const behavior = {};
    for (const def of BEHAVIOR_AXES) {
      const savedRaw = saved ? saved[def.key] : undefined;
      const savedNumber = Number(savedRaw);
      const profileNumber = Number(profile && profile.behavior && profile.behavior[def.key]);
      const value = savedRaw !== undefined && savedRaw !== null && Number.isFinite(savedNumber)
        ? savedNumber
        : Number.isFinite(profileNumber) ? profileNumber : 50;
      behavior[def.key] = clamp(Math.round(value), 0, 100);
    }
    return behavior;
  };

  const normalisePersonality = (character) => {
    let profile = personalityById(character.personality && character.personality.id);
    if (!profile) profile = closestPersonality(character.traits);
    if (!Array.isArray(character.traits) || !character.traits.length) character.traits = profile.traits.slice();
    character.personality = { id: profile.id, name: profile.name };
    character.behavior = makeBehavior(profile, character.behavior);
    return character;
  };

  // Fill the new schema (spendable stats, derived HP/armor, skills, hidden stats, race and
  // archetype) from a current or legacy save. Delegates to characters/stats.js so NPCs and
  // the main character share one migration path.
  const normaliseStats = (character) => {
    CS.normalise(character, { npc: true });
    return character;
  };

  // Restore the ten-part body. Saved part statuses survive; missing parts are filled.
  const normaliseBody = (character) => {
    character.body = B.normalise(character.body, character.species || character.race);
    return character;
  };

  const factionList = (value) => {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    const out = [];
    for (const entry of value) {
      const key = text(entry);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
    return out;
  };

  const normaliseFactions = (character) => {
    const raw = character.factions && typeof character.factions === "object" ? character.factions : {};
    character.factions = {
      public: factionList(raw.public),
      hidden: factionList(raw.hidden)
    };
    return character;
  };

  const normaliseBehavior = (character) => {
    if (!character.behaviorWeights || typeof character.behaviorWeights !== "object" || Array.isArray(character.behaviorWeights)) {
      character.behaviorWeights = CB.weightsFor(character, null);
    } else {
      const clean = {};
      for (const key of CB.archetypes) {
        const value = Number(character.behaviorWeights[key]);
        if (Number.isFinite(value)) clean[key] = Math.max(0, Math.min(1, value));
      }
      character.behaviorWeights = Object.keys(clean).length ? clean : CB.weightsFor(character, null);
    }
    if (typeof character.occupation !== "string") character.occupation = text(character.role) || "";
    if (!Array.isArray(character.schedule)) character.schedule = null;
    if (!character.activity || typeof character.activity !== "object") character.activity = null;
    if (typeof character.saved !== "boolean") character.saved = false;
    return character;
  };

  const MEMORY_LIMIT = 60;

  const emptyMemory = (character, engine) => {
    const now = engine.now;
    return {
      version: 1,
      npcId: character.id || "",
      name: character.name || "",
      createdAt: now.text,
      createdAtTick: now.tick,
      lastUpdated: now.text,
      lastUpdatedTick: now.tick,
      player: { name: "", lastRelation: character.relation ? character.relation.value : 0 },
      counters: { talks: 0, topics: 0, trades: 0, fights: 0, wins: 0, losses: 0, relationChanges: 0 },
      interactions: []
    };
  };

  const normaliseMemory = (character, engine) => {
    if (!character.memory || typeof character.memory !== "object") character.memory = emptyMemory(character, engine);
    const m = character.memory;
    if (!Array.isArray(m.interactions)) m.interactions = [];
    if (!m.player || typeof m.player !== "object") m.player = { name: "", lastRelation: 0 };
    if (!m.counters || typeof m.counters !== "object") m.counters = {};
    for (const key of ["talks", "topics", "trades", "fights", "wins", "losses", "relationChanges"])
      m.counters[key] = Math.max(0, Math.round(Number(m.counters[key]) || 0));
    m.npcId = character.id || m.npcId || "";
    m.name = character.name || m.name || "";
    m.player.lastRelation = character.relation ? Math.round(Number(character.relation.value) || 0) : 0;
    return character;
  };

  const remember = (character, type, summary, data, engine) => {
    normaliseMemory(character, engine);
    const m = character.memory;
    const now = engine.now;
    const player = engine.state.modules.mainCharacter && engine.state.modules.mainCharacter.character;
    if (player && player.name) m.player.name = player.name;
    m.lastUpdated = now.text;
    m.lastUpdatedTick = now.tick;
    m.player.lastRelation = character.relation ? Math.round(Number(character.relation.value) || 0) : 0;
    const counter = { talk: "talks", topic: "topics", trade: "trades", fight: "fights", win: "wins", loss: "losses", relation: "relationChanges" }[type];
    if (counter) m.counters[counter] += 1;
    m.interactions.push({
      tick: now.tick, at: now.text, type,
      summary: String(summary || ""),
      data: data && typeof data === "object" ? JSON.parse(JSON.stringify(data)) : {}
    });
    if (m.interactions.length > MEMORY_LIMIT) m.interactions = m.interactions.slice(-MEMORY_LIMIT);
    return m;
  };

  const relationValue = (raw) => {
    let value = REL_DEFAULT, type = REL_DEFAULT_TYPE;
    if (raw && typeof raw === "object") {
      const number = Number(raw.value);
      if (Number.isFinite(number)) value = number;
      if (typeof raw.type === "string" && REL_BY_TYPE.has(raw.type)) type = raw.type;
    } else if (raw !== undefined && raw !== null && raw !== "") {
      const number = Number(raw);
      if (Number.isFinite(number)) value = number;
    }
    return { value: clamp(Math.round(value), REL_MIN, REL_MAX), type };
  };

  const relationInfo = (value, type) => {
    const relation = relationValue({ value, type });
    const band = REL_BANDS.find((entry) => relation.value >= Number(entry.min) && relation.value <= Number(entry.max))
      || REL_BANDS[REL_BANDS.length - 1];
    const typeDef = REL_BY_TYPE.get(relation.type) || REL_TYPES[0];
    const label = band && band.typeSpecific
      ? (typeDef.highLabel || band.label || typeDef.label)
      : (band && band.label) || String(relation.value);
    return {
      ...relation,
      band: band ? band.key : "",
      bandLabel: band ? band.label : "",
      typeLabel: typeDef.label || typeDef.key,
      label
    };
  };

  const normaliseRelation = (character) => {
    character.relation = relationValue(character.relation);
    return character;
  };

  const levelValue = (raw) => {
    const value = Number(raw);
    return clamp(Number.isFinite(value) ? Math.round(value) : LEVEL_DEFAULT, LEVEL_MIN, LEVEL_MAX);
  };

  const normaliseLevel = (character) => {
    character.level = levelValue(character.level);
    return character;
  };

  const ATTRIBUTES = [
    { key: "gender", generate: ({ rng }) => pick(rng, ["male", "female"]) },
    { key: "name",   generate: ({ rng, char }) => `${pick(rng, D.firstNames[char.gender])} ${pick(rng, D.surnames)}` },
    { key: "age",    generate: ({ rng }) => { const [a, b] = D.ageRange; return a + Math.floor(((rng.next() + rng.next()) / 2) * (b - a + 1)); } },
    { key: "personality", generate: ({ rng }) => {
        const profile = pick(rng, PERSONALITIES);
        return { id: profile.id, name: profile.name };
    } },
    { key: "traits", generate: ({ char }) => {
        const profile = personalityById(char.personality.id) || PERSONALITIES[0];
        return profile.traits.slice();
    } },
    { key: "behavior", generate: ({ char }) => {
        const profile = personalityById(char.personality.id) || PERSONALITIES[0];
        return makeBehavior(profile);
    } },
    { key: "behaviorWeights", generate: ({ char, rng, options }) => CB.weightsFor({
        role: options && options.role,
        occupation: options && options.occupation,
        archetype: char.archetype,
        traits: char.traits,
        behavior: char.behavior
      }, rng) },
    { key: "factions", generate: () => ({ public: [], hidden: [] }) },
    { key: "race", generate: ({ options }) => CS.raceFor(options.race).key },
    { key: "archetype", generate: ({ rng, options }) => {
        const chosen = ARCHETYPES.find((entry) => entry.key === options.archetype) || pick(rng, ARCHETYPES);
        return { key: chosen.key, label: chosen.label };
    } },
    { key: "stats", generate: ({ char }) => CS.createBase(char.race, { npc: true }).stats },
    { key: "equippedArmor", generate: () => 0 },
    { key: "skills", generate: ({ char }) => CS.startingSkills(char.archetype && char.archetype.key) },
    { key: "hiddenStats", generate: () => CS.hiddenStatsFor(true) },
    { key: "body",   generate: ({ char, options }) => B.create((options && options.species) || char.race) }
  ];

  const FOLDERS = { named: "Named NPC", temp: "Temporary Spawn" };

  function createCharactersModule() {
    let engine = null, bound = false, disk = null;
    const S = () => engine.state.modules.characters;   // never cache: state is replaced on load

    const normaliseAll = () => {
      for (const character of [...Object.values(S().named), ...Object.values(S().temp)]) {
        normaliseStats(character);
        normalisePersonality(character);
        normaliseBody(character);
        normaliseRelation(character);
        normaliseLevel(character);
        normaliseMemory(character, engine);
        normaliseBehavior(character);
        normaliseFactions(character);
        character.saved = character.saved === true || !!S().named[character.id];
        character.state = ["alive", "dead", "incapacitated", "captured"].includes(character.state) ? character.state : "alive";
        if (!character.remains || typeof character.remains !== "object" || Array.isArray(character.remains)) character.remains = null;
      }
    };

    const findNpc = (id) => S().named[id] || S().temp[id] || null;
    const isRemain = (character) => character && ["dead", "incapacitated", "captured"].includes(character.state);
    const itemsModule = () => engine.modules.get("items");
    const equipmentModule = () => engine.modules.get("equipment");

    const markDefeated = (data = {}, depth = 0) => {
      if (!data.loserId || data.loserId === "main") return null;
      const character = findNpc(data.loserId);
      if (!character) return null;
      const outcome = text(data.outcome) || "kill";
      if (outcome === "subdued") return null;
      character.state = outcome === "kill" ? "dead" : (outcome === "capture" ? "captured" : "incapacitated");
      character.outcome = outcome;
      character.defeatedAtTick = engine.now.tick;
      character.defeatedAt = engine.now.text;
      character.stats.hpCurrent = 0;
      if (!character.remains || typeof character.remains !== "object") character.remains = {};
      if (!character.remains.createdAtTick) character.remains.createdAtTick = engine.now.tick;
      engine.fire({
        type: "characters:remains",
        text: `${character.name} remains at the scene (${character.state}).`,
        data: { id: character.id, name: character.name, state: character.state, outcome, locationId: character.locationId }
      }, depth);
      return character;
    };

    const remainsAt = (locationId) => {
      const wanted = text(locationId);
      return [...Object.values(S().temp), ...Object.values(S().named)]
        .filter((character) => isRemain(character) && (!wanted || character.locationId === wanted))
        .map((character) => ({
          id: character.id, name: character.name, state: character.state, outcome: character.outcome,
          locationId: character.locationId, level: character.level,
          species: character.species || character.race, nature: character.nature,
          source: character.source || "",
          tags: Array.isArray(character.tags) ? character.tags.slice() : [],
          occupation: character.occupation || character.role || "",
          factions: character.factions ? { public: character.factions.public.slice() } : { public: [] },
          relation: character.relation ? { ...character.relation } : null,
          body: B && B.summary ? B.summary(character.body) : null,
          remains: character.remains ? JSON.parse(JSON.stringify(character.remains)) : null
        }));
    };

    const attachRemains = (id, data = {}) => {
      const character = findNpc(id);
      if (!character) return null;
      if (!character.remains || typeof character.remains !== "object") character.remains = {};
      Object.assign(character.remains, data);
      return character.remains;
    };

    const lootRemains = (id, depth = 0) => {
      const character = findNpc(id);
      if (!character || !character.remains) return { ok: false, reason: "missing" };
      const loot = character.remains.loot;
      if (!loot || (!loot.gold && !(loot.items && loot.items.length) && !(loot.equipment && loot.equipment.length))) {
        return { ok: false, reason: "empty" };
      }
      const main = engine.modules.get("mainCharacter");
      const gold = Math.max(0, Math.round(Number(loot.gold) || 0));
      if (gold && main && typeof main.addGold === "function") main.addGold(gold, `loot from ${character.name}`, depth);
      for (const entry of Array.isArray(loot.items) ? loot.items : []) {
        const key = text(entry.key);
        const amount = Math.max(1, int(entry.amount, 1));
        if (key) engine.fire({ type: "items:add", text: `${character.name} yields ${key}.`, data: { key, amount, reason: "loot" } }, depth);
      }
      for (const entry of Array.isArray(loot.equipment) ? loot.equipment : []) {
        engine.fire({
          type: "equipment:add",
          text: `${character.name} yields gear.`,
          data: { key: text(entry.key), kind: entry.kind, rarity: entry.rarity, source: "loot" }
        }, depth);
      }
      character.remains.loot = null;
      character.remains.looted = true;
      engine.fire({ type: "characters:looted", text: `${character.name} is looted.`, data: { id: character.id, name: character.name, gold } }, depth);
      return { ok: true, gold, items: (loot.items || []).length, equipment: (loot.equipment || []).length };
    };

    const harvestRemains = (id, options = {}, depth = 0) => {
      const character = findNpc(id);
      if (!character || !character.remains) return { ok: false, reason: "missing" };
      if (character.state !== "dead") return { ok: false, reason: "alive" };
      const harvest = character.remains.harvest;
      if (!harvest || !Array.isArray(harvest.items) || !harvest.items.length) return { ok: false, reason: "no_harvest" };
      if (character.remains.harvested) return { ok: false, reason: "harvested" };
      const bag = itemsModule();
      const gear = equipmentModule();
      const tool = text(harvest.tool);
      const hasTool = !tool || (bag && typeof bag.count === "function" && bag.count(tool) > 0)
        || (gear && typeof gear.hasKey === "function" && gear.hasKey(tool));
      if (!hasTool) return { ok: false, reason: "tool", tool };
      const main = engine.modules.get("mainCharacter");
      const player = main && main.character ? main.character : (engine.state.modules.mainCharacter || {}).character;
      const skillKey = text(harvest.skill);
      const skill = player && player.skills && skillKey ? Number(player.skills[skillKey]) || 0 : 0;
      const minSkill = Math.max(0, int(harvest.minSkill, 0));
      const multiplier = skillKey && skill < minSkill ? 0.5 : 1;
      const gained = [];
      for (const entry of harvest.items) {
        const key = text(entry.key);
        if (!key) continue;
        const chance = clamp(Number(entry.chance) || 0, 0, 100);
        if (engine.rng.next() * 100 >= chance) continue;
        const min = Math.max(1, int(entry.min, 1));
        const max = Math.max(min, int(entry.max, min));
        let amount = min + Math.floor(engine.rng.next() * (max - min + 1));
        amount = Math.max(1, Math.round(amount * multiplier));
        engine.fire({ type: "items:add", text: `${character.name} yields ${key}.`, data: { key, amount, reason: "harvest" } }, depth);
        gained.push({ key, amount });
      }
      character.remains.harvested = true;
      engine.fire({ type: "characters:harvested", text: `You harvest ${character.name}.`, data: { id: character.id, name: character.name, items: gained, reduced: multiplier < 1 } }, depth);
      return { ok: true, items: gained, reduced: multiplier < 1 };
    };

    const finishRemains = (id, depth = 0) => {
      const character = findNpc(id);
      if (!character || !isRemain(character)) return { ok: false, reason: "missing" };
      if (character.state === "dead") return { ok: false, reason: "already_dead" };
      character.state = "dead";
      character.outcome = "kill";
      character.remains = character.remains || {};
      engine.fire({ type: "characters:finished", text: `${character.name} is finished off.`, data: { id: character.id, name: character.name } }, depth);
      return { ok: true };
    };

    const rescueRemains = (id, depth = 0) => {
      const character = findNpc(id);
      if (!character || !isRemain(character)) return { ok: false, reason: "missing" };
      if (character.state === "dead") return { ok: false, reason: "dead" };
      character.state = "alive";
      character.outcome = "";
      character.stats.hpCurrent = Math.max(1, Math.round(character.stats.hpMax * 0.25));
      character.remains = null;
      engine.fire({ type: "characters:rescued", text: `${character.name} is helped back to their feet.`, data: { id: character.id, name: character.name } }, depth);
      return { ok: true };
    };

    const removeRemains = (id) => {
      const s = S();
      const key = text(id);
      if (s.temp[key]) delete s.temp[key];
      if (s.named[key]) delete s.named[key];
      return true;
    };

    const cleanRemains = (id, depth = 0) => {
      const character = findNpc(id);
      if (!character || !isRemain(character)) return { ok: false, reason: "missing" };
      character.remains = character.remains || {};
      character.remains.cleaned = true;
      engine.fire({
        type: "characters:cleaned",
        text: `${character.name}'s remains are cleaned away.`,
        data: { id: character.id, name: character.name }
      }, depth);
      return { ok: true };
    };

    const record = (character, type, summary, data) => {
      if (!character) return;
      remember(character, type, summary, data, engine);
      if (disk && S().named[character.id]) putMemory(disk.named, character);
    };

    // Optional mirror to real folders (Chrome/Edge). The game state is always the source of truth.
    const put = async (dir, c) => { try { const w = await (await dir.getFileHandle(c.id + ".json", { create: true })).createWritable(); await w.write(JSON.stringify(c, null, 2)); await w.close(); } catch (e) { console.warn(e); } };
    const putMemory = async (dir, c) => {
      try {
        normaliseMemory(c, engine);
        const w = await (await dir.getFileHandle(c.id + ".memory.json", { create: true })).createWritable();
        await w.write(JSON.stringify(c.memory, null, 2));
        await w.close();
      } catch (e) { console.warn(e); }
    };
    const del = async (dir, id) => { try { await dir.removeEntry(id + ".json"); } catch (e) { /* already gone */ } };
    const delMemory = async (dir, id) => { try { await dir.removeEntry(id + ".memory.json"); } catch (e) { /* already gone */ } };

    const mod = {
      name: "characters", depends: [], attributes: ATTRIBUTES,

      init(eng) {
        engine = eng;
        engine.slice("characters", { nextId: 1, named: {}, temp: {} });
        normaliseAll();
        if (bound) return; bound = true;   // init runs again on reset: subscribe only once
        engine.on("event:character:spawn", (e) => mod.spawn(e.depth + 1, e.data || {}));
        engine.on("event:character:save", (e) => mod.save(e.data.id, e.depth + 1));
        engine.on("event:character:clearTemp", (e) => mod.clearTemp(e.depth + 1, e.data || {}));
        engine.on("event:location:changed", (e) => mod.clearTemp(e.depth + 1, e.data || {})); // future location module
        engine.on("event:combat:damage", (e) => mod.applyCombatDamage(e.data || {}));
        engine.on("event:combat:ended", (e) => markDefeated(e.data || {}, e.depth + 1));
        engine.on("event:dialogue:relation", (e) => mod.adjustRelation(e.data && e.data.id, e.data && e.data.delta, e.depth + 1));
        engine.on("event:dialogue:talked", (e) => {
          const data = e.data || {};
          const npc = findNpc(data.npcId);
          if (npc) record(npc, "talk", `Spoke with ${npc.name}.`, { player: data.name || "" });
        });
        engine.on("event:dialogue:topic", (e) => {
          const data = e.data || {};
          const npc = findNpc(data.npc && data.npc.id);
          if (npc) record(npc, "topic", data.line || "Conversation.", { topic: data.topic || "" });
        });
        engine.on("event:trade:bought", (e) => {
          const data = e.data || {};
          const npc = findNpc(data.npcId);
          if (npc) record(npc, "trade", `Bought ${data.name} for ${data.price} gold.`, { action: "buy", price: data.price });
        });
        engine.on("event:trade:sold", (e) => {
          const data = e.data || {};
          const npc = findNpc(data.npcId);
          if (npc) record(npc, "trade", `Sold ${data.name} for ${data.price} gold.`, { action: "sell", price: data.price });
        });
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          const winner = findNpc(data.winnerId);
          const loser = findNpc(data.loserId);
          if (loser) record(loser, "loss", `Lost a fight to ${data.winnerName}.`, { winnerId: data.winnerId, rounds: data.rounds });
          if (winner) record(winner, "win", `Won a fight against ${data.loserName}.`, { loserId: data.loserId, rounds: data.rounds });
        });
      },

      onLoad(eng) {
        engine = eng;
        engine.slice("characters", { nextId: 1, named: {}, temp: {} });
        normaliseAll();
      },

      generate(rng, options = {}) {
        const char = {};
        for (const a of ATTRIBUTES) char[a.key] = a.generate({ rng, char, engine, options });
        return char;
      },

      spawn(depth = 0, overrides = {}) {
        const s = S(), n = engine.now;
        const options = overrides && typeof overrides === "object" ? overrides : {};
        const level = levelValue(options.level);
        const c = {
          id: "npc_" + String(s.nextId++).padStart(4, "0"),
          ...mod.generate(engine.rng, options),
          ...(options.name ? { name: String(options.name) } : {}),
          level: 1,
          relation: relationValue(options.relation),
          source: typeof options.source === "string" ? options.source : "",
          role: typeof options.role === "string" ? options.role : "",
          occupation: text(options.occupation) || text(options.role),
          mobKey: typeof options.mobKey === "string" ? options.mobKey : "",
          species: typeof options.species === "string" ? options.species : "",
          nature: typeof options.nature === "string" ? options.nature : "",
          tameable: options.tameable === true,
          tameDifficulty: Math.max(0, Math.round(Number(options.tameDifficulty) || 0)),
          factions: {
            public: factionList(options.factions && options.factions.public),
            hidden: factionList(options.factions && options.factions.hidden)
          },
          schedule: Array.isArray(options.schedule) ? options.schedule.map((entry) => ({ ...entry })) : null,
          activity: options.activity && typeof options.activity === "object" ? { ...options.activity } : null,
          saved: false,
          state: "alive",
          outcome: "",
          defeatedAtTick: null,
          defeatedAt: "",
          remains: null,
          investigating: options.investigating && typeof options.investigating === "object" ? { ...options.investigating } : null,
          distant: options.distant === true,
          tags: Array.isArray(options.tags) ? options.tags.map(String) : [],
          locationId: options.locationId === undefined ? "" : String(options.locationId),
          createdAtTick: n.tick, createdAt: n.text
        };
        CS.levelCharacter(c, level, c.archetype && c.archetype.key, { allocate: true });
        c.stats.hpCurrent = c.stats.hpMax;
        c.memory = emptyMemory(c, engine);
        s.temp[c.id] = c;
        if (disk) put(disk.temp, c);
        const info = relationInfo(c.relation.value, c.relation.type);
        const data = {
          id: c.id, name: c.name, source: c.source, level: c.level,
          role: c.role || "", mobKey: c.mobKey || "",
          race: c.race, species: c.species || c.race, nature: c.nature || "",
          tameable: c.tameable === true, tameDifficulty: c.tameDifficulty || 0,
          archetype: c.archetype ? { ...c.archetype } : null,
          occupation: c.occupation || "",
          behaviorWeights: { ...c.behaviorWeights },
          factions: { public: c.factions.public.slice() },
          saved: c.saved === true,
          relation: { ...c.relation }, relationLabel: info.label, band: info.band,
          investigating: c.investigating ? { ...c.investigating } : null,
          distant: c.distant === true,
          tags: c.tags.slice()
        };
        if (options.locationId !== undefined) data.locationId = options.locationId;
        if (options.hostility !== undefined) data.hostility = Number(options.hostility);
        if (options.encounter !== undefined) data.encounter = options.encounter;
        engine.fire({
          type: "character:spawned",
          text: `${c.name} (${c.age}, ${c.gender}, ${c.personality.name}, level ${c.level} ${c.archetype ? c.archetype.label : "wanderer"}) appears.`,
          data
        }, depth);
        return c;
      },

      save(id, depth = 0) {
        const s = S(), c = s.temp[id]; if (!c) return;
        delete s.temp[id]; s.named[id] = c;
        c.saved = true;
        if (disk) { put(disk.named, c); putMemory(disk.named, c); del(disk.temp, id); delMemory(disk.temp, id); }
        const snapshot = {
          id: c.id, name: c.name, gender: c.gender, age: c.age, race: c.race,
          role: c.role || "", occupation: c.occupation || "", archetype: c.archetype ? { ...c.archetype } : null,
          personality: c.personality ? { ...c.personality } : null,
          traits: Array.isArray(c.traits) ? c.traits.slice() : [],
          behavior: c.behavior ? { ...c.behavior } : {},
          behaviorWeights: c.behaviorWeights ? { ...c.behaviorWeights } : {},
          factions: c.factions ? JSON.parse(JSON.stringify(c.factions)) : { public: [], hidden: [] },
          relation: c.relation ? { ...c.relation } : { value: 0, type: "neutral" },
          level: c.level, locationId: c.locationId || "", saved: true,
          memory: c.memory ? {
            player: { ...(c.memory.player || {}) },
            counters: { ...(c.memory.counters || {}) },
            interactions: (c.memory.interactions || []).slice(-20).map((entry) => ({
              type: entry.type, summary: entry.summary, at: entry.at, tick: entry.tick
            }))
          } : null
        };
        engine.fire({ type: "character:saved", text: `${c.name} was saved as a Named NPC.`, data: { id, character: snapshot } }, depth);
      },

      // Combat damage is already announced by combat:damage; update the NPC's HP here.
      applyCombatDamage(data = {}) {
        const s = S(), c = s.named[data.targetId] || s.temp[data.targetId];
        if (!c) return null;
        normaliseStats(c);
        const amount = Math.max(0, Math.round(Number(data.amount)));
        if (!amount) return null;

        const max = Math.max(1, Math.round(Number(c.stats.hpMax) || 1));
        c.stats.hpCurrent = clamp(c.stats.hpCurrent - amount, 0, max);
        if (B) {
          const partDamage = Math.max(0, Math.round(Number(data.partAmount) || amount));
          const result = B.damagePart(c.body, data.part, partDamage, { permanent: data.permanent === true });
          if (data.bloodLoss) B.applyBlood(c.body, data.bloodLoss);
          if (data.status && data.statusData) B.addStatus(c.body, data.status, data.statusData);
          if (result && result.lostNow) {
            engine.fire({
              type: "characters:partLost",
              text: `${c.name}'s ${result.label.toLowerCase()} is lost.`,
              data: { id: c.id, part: result.key, label: result.label, permanent: result.permanent, vital: result.vital }
            }, 0);
          }
          if (result && result.lostNow && result.vital) c.stats.hpCurrent = 0;
        }
        return c.stats.hpCurrent;
      },

      // Relations are stored as { value, type }. Relations are data; no rule acts on them yet.
      relationFor(value, type) {
        return relationInfo(value, type);
      },

      setRelation(id, value, type, depth = 0) {
        const s = S(), c = s.named[id] || s.temp[id];
        if (!c) return null;
        const before = relationValue(c.relation).value;
        const previous = relationInfo(before, c.relation && c.relation.type);
        c.relation = relationValue({ value, type: type === undefined ? (c.relation && c.relation.type) : type });
        const info = relationInfo(c.relation.value, c.relation.type);
        if (info.value !== before) {
          record(c, "relation", `Relation changed from ${before} to ${info.value}.`, { before, after: info.value });
          engine.fire({
            type: "character:relationChanged",
            text: `${c.name} is now ${info.label.toLowerCase()} (${info.value}).`,
            data: {
              id: c.id, name: c.name, before, after: info.value, delta: info.value - before,
              relation: { ...c.relation }, label: info.label, band: info.band,
              previousLabel: previous.label, source: "set"
            }
          }, depth);
        }
        return info;
      },

      adjustRelation(id, delta, depth = 0) {
        const s = S(), c = s.named[id] || s.temp[id];
        if (!c) return null;
        const before = relationValue(c.relation).value;
        const amount = Number(delta);
        if (!Number.isFinite(amount) || amount === 0) return relationInfo(before, c.relation && c.relation.type);
        const info = mod.setRelation(id, before + amount, c.relation && c.relation.type, depth);
        if (info) info.previousValue = before;
        return info;
      },

      levelFor(character) {
        return levelValue(character && character.level);
      },

      setFactions(id, data = {}, depth = 0) {
        const c = findNpc(id);
        if (!c) return null;
        const publicList = factionList(data.public !== undefined ? data.public : c.factions && c.factions.public);
        const hiddenList = factionList(data.hidden !== undefined ? data.hidden : c.factions && c.factions.hidden);
        c.factions = {
          public: publicList.filter((key) => !hiddenList.includes(key)),
          hidden: hiddenList
        };
        engine.fire({
          type: "characters:factionsChanged",
          text: `${c.name}'s affiliations are updated.`,
          data: { id: c.id, name: c.name, public: c.factions.public.slice() }
        }, depth);
        return { public: c.factions.public.slice(), hidden: c.factions.hidden.slice() };
      },

      factionsFor(id, includeHidden = false) {
        const c = findNpc(id);
        if (!c || !c.factions) return { public: [], hidden: [] };
        return {
          public: c.factions.public.slice(),
          hidden: includeHidden ? c.factions.hidden.slice() : []
        };
      },

      setActivity(id, activity, depth = 0) {
        const c = findNpc(id);
        if (!c) return null;
        c.activity = activity && typeof activity === "object" ? { ...activity } : null;
        return c.activity;
      },

      remember(id, type, summary, data = {}, depth = 0) {
        const c = findNpc(id);
        if (!c) return null;
        record(c, type, summary, data);
        engine.fire({
          type: "characters:memory",
          text: `${c.name} remembers: ${summary}`,
          data: { id: c.id, name: c.name, type, summary }
        }, depth);
        return c.memory;
      },

      memoryFor(id) {
        const c = findNpc(id);
        return c && c.memory ? JSON.parse(JSON.stringify(c.memory)) : null;
      },

      remainsAt,
      markDefeated,
      attachRemains,
      lootRemains,
      harvestRemains,
      finishRemains,
      rescueRemains,
      removeRemains,
      cleanRemains,

      clearTemp(depth = 0, filter = {}) {
        const s = S();
        const source = filter && typeof filter.source === "string" && filter.source ? filter.source : "";
        const requested = filter && Array.isArray(filter.ids) ? new Set(filter.ids.map(String)) : null;
        const ids = Object.keys(s.temp).filter((id) => (!source || s.temp[id].source === source) && (!requested || requested.has(id)) && !isRemain(s.temp[id]));
        for (const id of ids) delete s.temp[id];
        if (disk) ids.forEach((id) => del(disk.temp, id));
        if (ids.length) {
          const data = { ids };
          if (source) data.source = source;
          engine.fire({ type: "character:tempCleared", text: `${ids.length} temporary character(s) left behind.`, data }, depth);
        }
      },

      async connectFolder() {   // pick the folder that contains index.html
        const root = await global.showDirectoryPicker({ mode: "readwrite" });
        const base = await root.getDirectoryHandle("characters", { create: true });
        disk = { named: await base.getDirectoryHandle(FOLDERS.named, { create: true }), temp: await base.getDirectoryHandle(FOLDERS.temp, { create: true }) };
        for (const c of Object.values(S().named)) { await put(disk.named, c); await putMemory(disk.named, c); }
        for (const c of Object.values(S().temp)) { await put(disk.temp, c); await putMemory(disk.temp, c); }
      }
    };
    return mod;
  }

  global.createCharactersModule = createCharactersModule;
})(window);
