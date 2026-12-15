/* NPC intelligence - character card manager v0.1
 *
 * Pure rules for one persistent NPC character card: build an authoritative snapshot
 * from existing game data, prompt the local model for interpretation only, validate
 * its JSON, merge without overwriting established facts or player edits, and produce
 * the system prompt used for an in-character voice test.
 *
 * No DOM, no engine state, no network. The `npc` engine module owns persistence.
 */
(function (global) {
  "use strict";

  const VERSION = 1;
  const PROMPT_VERSION = 1;
  const SOURCES = { GAME: "game", INFERRED: "llm_inferred", USER: "user", UNKNOWN: "unknown" };
  const LIMITS = {
    values: 6,
    motivations: 6,
    rules: 8,
    fears: 4,
    weaknesses: 4,
    inferredTraits: 5,
    samples: 4,
    history: 8,
    short: 160,
    medium: 300,
    long: 600
  };

  const RESPONSE_SCHEMA = {
    type: "object",
    properties: {
      inferred_background: { type: "string" },
      values: { type: "array", items: { type: "string" } },
      speech_style: { type: "string" },
      motivations: { type: "array", items: { type: "string" } },
      behavior_rules: { type: "array", items: { type: "string" } },
      fears: { type: "array", items: { type: "string" } },
      weaknesses: { type: "array", items: { type: "string" } },
      inferred_traits: { type: "array", items: { type: "string" } },
      sample_lines: { type: "array", items: { type: "string" } },
      confidence: { type: "number" }
    },
    required: [
      "inferred_background",
      "values",
      "speech_style",
      "motivations",
      "behavior_rules",
      "inferred_traits",
      "sample_lines",
      "confidence"
    ],
    additionalProperties: false
  };

  function text(value, max = LIMITS.medium) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, max);
  }

  function paragraph(value, max = LIMITS.long) {
    if (value == null) return "";
    return String(value).replace(/\r\n/g, "\n").trim().slice(0, max);
  }

  function number(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, lo, hi) {
    return Math.max(lo, Math.min(hi, value));
  }

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function strings(value, limit = 8, max = LIMITS.short) {
    const out = [];
    const seen = new Set();
    for (const raw of asArray(value)) {
      const item = text(raw, max);
      const key = item.toLowerCase();
      if (!item || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= limit) break;
    }
    return out;
  }

  function relationBandFor(value) {
    const bands = (global.CharacterData && global.CharacterData.relations && global.CharacterData.relations.bands) || [];
    for (const band of bands) {
      if (value >= band.min && value <= band.max) return band.key;
    }
    if (value <= -31) return "hostile";
    if (value <= 0) return "unfriendly";
    if (value <= 20) return "ambivalent";
    if (value <= 40) return "accepting";
    if (value <= 60) return "friendly";
    return "devoted";
  }

  function normaliseRelation(raw) {
    const value = clamp(Math.round(number(raw && raw.value, 0)), -100, 100);
    const type = text(raw && raw.type, 40) || "neutral";
    return { value, band: relationBandFor(value), type };
  }

  function factionLabels(input) {
    let list = input;
    if (list && !Array.isArray(list) && typeof list === "object") {
      list = list.public || list.visible || [];
    }
    const out = [];
    const seen = new Set();
    for (const item of asArray(list)) {
      const label = text(typeof item === "string" ? item : (item && (item.label || item.name || item.key)), 80);
      const key = label.toLowerCase();
      if (!label || seen.has(key)) continue;
      seen.add(key);
      out.push(label);
    }
    return out;
  }

  function behaviour(value) {
    const out = {};
    if (!value || typeof value !== "object") return out;
    for (const [key, raw] of Object.entries(value)) {
      const n = Number(raw);
      if (Number.isFinite(n)) out[text(key, 40)] = clamp(Math.round(n), 0, 100);
    }
    return out;
  }

  function weights(value) {
    const out = {};
    if (!value || typeof value !== "object") return out;
    for (const [key, raw] of Object.entries(value)) {
      const n = Number(raw);
      if (Number.isFinite(n)) out[text(key, 40)] = Math.max(0, Math.min(1, n));
    }
    return out;
  }

  function sourceOf(raw, fallback) {
    return raw && Object.values(SOURCES).includes(raw.source) ? raw.source : fallback;
  }

  function makeEntry(value, source, verified) {
    return {
      value: paragraph(value, LIMITS.long),
      source,
      verified: verified != null ? !!verified : (source === SOURCES.GAME || source === SOURCES.USER)
    };
  }

  function fixedEntry(raw, fallback = SOURCES.GAME) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      let value = raw.value != null ? raw.value : raw.name;
      if (Array.isArray(value)) value = value.join(", ");
      let source = sourceOf(raw, fallback);
      if (source === SOURCES.INFERRED) source = SOURCES.UNKNOWN;
      return makeEntry(value, source, source === SOURCES.GAME || source === SOURCES.USER ? true : false);
    }
    return makeEntry(raw, fallback, fallback === SOURCES.GAME);
  }

  function inferredEntry(raw, fallback = SOURCES.INFERRED) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      let source = sourceOf(raw, fallback);
      if (source !== SOURCES.USER) source = SOURCES.INFERRED;
      return makeEntry(raw.value != null ? raw.value : raw.name, source, source === SOURCES.USER);
    }
    const source = fallback === SOURCES.USER ? SOURCES.USER : SOURCES.INFERRED;
    return makeEntry(raw, source, source === SOURCES.USER);
  }

  function entryValues(list) {
    return asArray(list).map((entry) => (entry && typeof entry === "object" ? entry.value : entry)).filter((entry) => text(entry));
  }

  function inferenceEntries(list, limit, fallback = SOURCES.INFERRED) {
    const out = [];
    const seen = new Set();
    for (const raw of asArray(list)) {
      const entry = inferredEntry(raw, fallback);
      const key = entry.value.toLowerCase();
      if (!entry.value || seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
      if (out.length >= limit) break;
    }
    return out;
  }

  function oppositesMap() {
    const pairs = (global.CharacterData && global.CharacterData.opposites) || [];
    const map = new Map();
    for (const pair of pairs) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      const a = text(pair[0], 60).toLowerCase();
      const b = text(pair[1], 60).toLowerCase();
      if (a && b) {
        if (!map.has(a)) map.set(a, new Set());
        if (!map.has(b)) map.set(b, new Set());
        map.get(a).add(b);
        map.get(b).add(a);
      }
    }
    return map;
  }

  /**
   * Remove proposals that duplicate or directly oppose an established trait.
   * This is the guard against the model quietly rewriting a personality.
   */
  function filterInferredTraits(proposals, established) {
    const establishedKeys = new Set(established.map((trait) => text(trait, 60).toLowerCase()));
    const opposites = oppositesMap();
    const out = [];
    const seen = new Set();
    for (const raw of asArray(proposals)) {
      const value = text(raw && typeof raw === "object" ? raw.value : raw, 60);
      const key = value.toLowerCase();
      if (!value || seen.has(key) || establishedKeys.has(key)) continue;
      const opposed = opposites.get(key);
      if (opposed && [...opposed].some((other) => establishedKeys.has(other))) continue;
      seen.add(key);
      out.push(value);
      if (out.length >= LIMITS.inferredTraits) break;
    }
    return out;
  }

  function roleFor(input) {
    const character = input.character || null;
    const profile = input.profile || null;
    const townNpc = input.townNpc || null;
    const candidates = [
      profile && profile.role,
      profile && profile.title,
      character && character.role,
      character && character.occupation,
      character && character.archetype && character.archetype.label,
      townNpc && townNpc.title
    ];
    for (const candidate of candidates) {
      const value = text(candidate, 80);
      if (value) return { value, known: true };
    }
    return { value: "Wanderer", known: false };
  }

  function buildSnapshot(input = {}) {
    const character = input.character || null;
    const profile = input.profile || null;
    const townNpc = input.townNpc || null;
    const id = text(input.id || (profile && profile.id) || (character && character.id) || (townNpc && townNpc.id), 80);
    if (!id) throw new Error("A character card needs an existing NPC id.");
    const name = text((profile && profile.name) || (character && character.name) || (townNpc && townNpc.name), 120);
    if (!name) throw new Error("A character card needs an NPC name.");
    const role = roleFor({ character, profile, townNpc });
    const relation = normaliseRelation((profile && profile.relation) || (character && character.relation));
    const factions = factionLabels(input.factions || (profile && profile.factions) || (character && character.factions));
    const personality = character && character.personality && (character.personality.id || character.personality.name)
      ? { id: text(character.personality.id, 80), name: text(character.personality.name, 80) }
      : null;
    const traits = strings(character && character.traits, 8, 60);
    const knownTopics = asArray((townNpc && townNpc.topics) || (profile && profile.customTopics) || (character && character.knownTopics))
      .map((topic) => text(typeof topic === "string" ? topic : topic && (topic.label || topic.key), 100))
      .filter(Boolean);
    const interfaceMemory = character && character.memory && typeof character.memory === "object" ? character.memory : null;
    const history = asArray(interfaceMemory && interfaceMemory.interactions).slice(-LIMITS.history).map((entry) => ({
      type: text(entry && entry.type, 30) || "event",
      summary: text(entry && entry.summary, LIMITS.medium),
      at: text(entry && entry.at, 40),
      tick: Number.isFinite(Number(entry && entry.tick)) ? Math.round(Number(entry.tick)) : 0,
      source: SOURCES.GAME,
      verified: true
    }));

    return {
      id,
      name,
      role: role.value,
      roleKnown: role.known,
      description: paragraph((character && character.background) || (profile && profile.background) || (townNpc && townNpc.background) || "", LIMITS.long),
      voice: text((profile && profile.voice) || (townNpc && townNpc.voice) || (character && character.voice), 40),
      greeting: paragraph((townNpc && townNpc.greeting) || (profile && profile.greeting) || (character && character.greeting) || "", LIMITS.medium),
      knownTopics,
      personality,
      traits,
      behavior: behaviour(character && character.behavior),
      behaviorWeights: weights((profile && profile.behaviorWeights) || (character && character.behaviorWeights)),
      relation,
      level: Math.max(1, Math.round(number((profile && profile.level) || (character && character.level), 1))),
      factions,
      locationName: text(input.locationName || (profile && profile.place) || (profile && profile.siteKey) || "", 120),
      age: character && Number.isFinite(Number(character.age)) ? Math.round(Number(character.age)) : null,
      gender: character && character.gender ? text(character.gender, 30) : null,
      race: character && character.race ? text(character.race, 40) : null,
      history,
      counters: interfaceMemory && interfaceMemory.counters ? { ...interfaceMemory.counters } : null,
      playerName: text(input.playerName, 80)
    };
  }

  function cardRoleEntry(snapshot) {
    return makeEntry(snapshot.role, snapshot.roleKnown ? SOURCES.GAME : SOURCES.UNKNOWN, snapshot.roleKnown);
  }

  function baseCard(snapshot, now = {}) {
    const at = text(now.text, 40);
    const tick = Number.isFinite(Number(now.tick)) ? Math.round(Number(now.tick)) : null;
    const role = cardRoleEntry(snapshot);
    const personality = snapshot.personality
      ? Object.assign(makeEntry(snapshot.personality.name || snapshot.personality.id, SOURCES.GAME, true), {
          id: snapshot.personality.id || ""
        })
      : null;
    const location = snapshot.locationName
      ? makeEntry(snapshot.locationName, SOURCES.GAME, true)
      : makeEntry("", SOURCES.UNKNOWN, false);
    return {
      schemaVersion: VERSION,
      id: snapshot.id,
      name: snapshot.name,
      role,
      occupation: { ...role },
      background: snapshot.description
        ? makeEntry(snapshot.description, SOURCES.GAME, true)
        : makeEntry("", SOURCES.UNKNOWN, false),
      inferred_background: inferredEntry(""),
      personality: {
        archetype: personality,
        traits: snapshot.traits.map((trait) => makeEntry(trait, SOURCES.GAME, true)),
        values: [],
        speech_style: inferredEntry(""),
        motivations: [],
        behavior_rules: [],
        fears: [],
        weaknesses: [],
        behavior: { ...snapshot.behavior }
      },
      inferred_traits: [],
      voice: {
        sample_lines: [],
        greeting: snapshot.greeting
          ? makeEntry(snapshot.greeting, SOURCES.GAME, true)
          : makeEntry("", SOURCES.UNKNOWN, false),
        known_topics: snapshot.knownTopics.map((topic) => makeEntry(topic, SOURCES.GAME, true))
      },
      facts: {
        level: snapshot.level,
        relation: { ...snapshot.relation },
        location,
        factions: snapshot.factions.map((label) => makeEntry(label, SOURCES.GAME, true)),
        age: snapshot.age,
        gender: snapshot.gender,
        race: snapshot.race,
        behavior_weights: { ...snapshot.behaviorWeights }
      },
      history: snapshot.history.map((entry) => ({ ...entry })),
      generation: {
        promptVersion: PROMPT_VERSION,
        modelKey: null,
        modelId: null,
        modelLabel: null,
        generatedAt: null,
        confidence: null,
        validated: true,
        fallback: true
      },
      createdAt: at,
      createdAtTick: tick,
      updatedAt: at,
      updatedAtTick: tick
    };
  }

  function promptFacts(snapshot) {
    return {
      id: snapshot.id,
      name: snapshot.name,
      role: snapshot.roleKnown ? snapshot.role : null,
      established_background: snapshot.description || null,
      voice_hint: snapshot.voice || null,
      greeting: snapshot.greeting || null,
      known_topics: snapshot.knownTopics,
      personality_archetype: snapshot.personality,
      established_traits: snapshot.traits,
      behavior_axes: snapshot.behavior,
      behavior_weights: snapshot.behaviorWeights,
      level: snapshot.level,
      relation_to_player: snapshot.relation,
      player_name: snapshot.playerName || null,
      location: snapshot.locationName || null,
      factions: snapshot.factions,
      age: snapshot.age,
      gender: snapshot.gender,
      race: snapshot.race,
      interaction_counts: snapshot.counters,
      known_history: snapshot.history.map((entry) => entry.summary).filter(Boolean)
    };
  }

  function buildPrompt(snapshot) {
    if (!snapshot || !snapshot.id || !snapshot.name) throw new Error("buildPrompt needs a valid NPC snapshot.");
    const opposites = ((global.CharacterData && global.CharacterData.opposites) || [])
      .map((pair) => (Array.isArray(pair) ? pair.join(" / ") : ""))
      .filter(Boolean);
    const system = [
      "You are a careful character-cartographer for a dark medieval RPG.",
      "Create ONLY the interpretive part of a persistent character card for the NPC described below.",
      "",
      "ESTABLISHED FACTS (authoritative; never contradict, replace or extend them):",
      JSON.stringify(promptFacts(snapshot), null, 2),
      "",
      "OPPOSITE TRAIT PAIRS:",
      opposites.join("; ") || "(none)",
      "",
      "RULES:",
      "- Never invent quests, rewards, items, gold, prices, factions, locations, world events, crimes, secrets, relationships or game mechanics.",
      "- Never change or restate name, role, level, relation, location, faction, age, gender, race or established traits as new information.",
      "- Infer only: a short background interpretation, values, a speech style, motivations, behavioural rules, fears, weaknesses, up to 3 extra traits and up to 3 sample lines.",
      "- Inferred traits must not duplicate or directly oppose the established traits.",
      "- Fears and weaknesses are interpretive and must not add new world facts, enemies, quests or secret lore.",
      "- The speech style must fit the voice hint, greeting, topics and behaviour axes.",
      "- Sample lines are tone examples only: no quests, items, player history, other NPCs or promises.",
      "- When the facts are sparse, stay general and leave fields empty instead of inventing lore.",
      "- Background <= 45 words. Other strings <= 20 words. Sample lines <= 30 words.",
      "- Reply with one JSON object only. Keys: inferred_background (string), values (string[]), speech_style (string), motivations (string[]), behavior_rules (string[]), fears (string[]), weaknesses (string[]), inferred_traits (string[]), sample_lines (string[]), confidence (0..1 number).",
      "- Do not add any other keys."
    ].join("\n");
    return {
      promptVersion: PROMPT_VERSION,
      messages: [
        { role: "system", content: system },
        { role: "user", content: "Return the character-card JSON for this NPC now." }
      ],
      responseFormat: { type: "json_object", schema: RESPONSE_SCHEMA }
    };
  }

  function parseJson(textValue) {
    let raw = typeof textValue === "string" ? textValue.trim() : "";
    if (!raw) throw new Error("The model returned an empty response.");
    raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) raw = raw.slice(start, end + 1);
    try {
      return JSON.parse(raw);
    } catch (_first) {
      try {
        return JSON.parse(raw.replace(/,\s*([}\]])/g, "$1"));
      } catch (error) {
        throw new Error(`The model did not return valid JSON: ${error.message}`);
      }
    }
  }

  function parseResponse(rawResponse) {
    const parsed = typeof rawResponse === "string" ? parseJson(rawResponse) : rawResponse;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("The model response must be one JSON object.");
    }
    const source = parsed.card && typeof parsed.card === "object" ? parsed.card : parsed;
    const personality = source.personality && typeof source.personality === "object" ? source.personality : {};
    const data = {
      inferred_background: paragraph(
        (source.inferred_background && source.inferred_background.value) ||
        (source.inferredBackground && source.inferredBackground.value) ||
        source.inferred_background || source.inferredBackground ||
        (source.background && source.background.value) || source.background ||
        source.background_interpretation || "",
        LIMITS.long
      ),
      values: strings(source.values || personality.values, LIMITS.values, 80),
      speech_style: text(source.speech_style || source.speechStyle || personality.speech_style || personality.speechStyle, LIMITS.medium),
      motivations: strings(source.motivations || personality.motivations, LIMITS.motivations, 120),
      behavior_rules: strings(source.behavior_rules || source.behaviorRules || personality.behavior_rules || personality.behaviorRules, LIMITS.rules, 160),
      fears: strings(source.fears || personality.fears, LIMITS.fears, 120),
      weaknesses: strings(source.weaknesses || personality.weaknesses, LIMITS.weaknesses, 120),
      inferred_traits: strings(source.inferred_traits || source.inferredTraits || personality.inferred_traits, LIMITS.inferredTraits, 60),
      sample_lines: strings(source.sample_lines || source.sampleLines || source.sample_lines, LIMITS.samples, LIMITS.medium),
      confidence: clamp(number(source.confidence, 0.5), 0, 1)
    };
    const found = data.inferred_background || data.values.length || data.speech_style || data.motivations.length ||
      data.behavior_rules.length || data.fears.length || data.weaknesses.length ||
      data.inferred_traits.length || data.sample_lines.length;
    if (!found) throw new Error("The model response did not contain any card interpretation fields.");
    return data;
  }

  function applyInference(card, data, establishedTraits) {
    if (!data) return card;
    if (data.inferred_background) card.inferred_background = inferredEntry(data.inferred_background);
    if (data.speech_style) card.personality.speech_style = inferredEntry(data.speech_style);
    if (data.values && data.values.length) card.personality.values = inferenceEntries(data.values, LIMITS.values);
    if (data.motivations && data.motivations.length) card.personality.motivations = inferenceEntries(data.motivations, LIMITS.motivations);
    if (data.behavior_rules && data.behavior_rules.length) card.personality.behavior_rules = inferenceEntries(data.behavior_rules, LIMITS.rules);
    if (data.fears && data.fears.length) card.personality.fears = inferenceEntries(data.fears, LIMITS.fears);
    if (data.weaknesses && data.weaknesses.length) card.personality.weaknesses = inferenceEntries(data.weaknesses, LIMITS.weaknesses);
    if (data.sample_lines && data.sample_lines.length) card.voice.sample_lines = inferenceEntries(data.sample_lines, LIMITS.samples);
    if (data.inferred_traits && data.inferred_traits.length) {
      const filtered = filterInferredTraits(data.inferred_traits, establishedTraits || entryValues(card.personality.traits));
      card.inferred_traits = filtered.map((trait) => inferredEntry(trait));
    }
    if (Number.isFinite(Number(data.confidence))) card.generation.confidence = clamp(number(data.confidence, 0), 0, 1);
    return card;
  }

  function keepUserEntries(existing, key, limit) {
    if (!existing) return [];
    const list = key(existing);
    return inferenceEntries(asArray(list).filter((entry) => entry && entry.source === SOURCES.USER), limit, SOURCES.USER);
  }

  function copyInference(base, existing) {
    if (!existing) return base;
    base.inferred_background = inferredEntry(existing.inferred_background);
    base.personality.speech_style = inferredEntry(existing.personality.speech_style);
    base.personality.values = inferenceEntries(existing.personality.values, LIMITS.values);
    base.personality.motivations = inferenceEntries(existing.personality.motivations, LIMITS.motivations);
    base.personality.behavior_rules = inferenceEntries(existing.personality.behavior_rules, LIMITS.rules);
    base.personality.fears = inferenceEntries(existing.personality.fears, LIMITS.fears);
    base.personality.weaknesses = inferenceEntries(existing.personality.weaknesses, LIMITS.weaknesses);
    base.inferred_traits = inferenceEntries(existing.inferred_traits, LIMITS.inferredTraits);
    base.voice.sample_lines = inferenceEntries(existing.voice.sample_lines, LIMITS.samples);
    return base;
  }

  function mergeUserEdits(base, existing) {
    if (!existing) return base;
    base.createdAt = existing.createdAt || base.createdAt;
    base.createdAtTick = existing.createdAtTick != null ? existing.createdAtTick : base.createdAtTick;
    if (existing.inferred_background && existing.inferred_background.source === SOURCES.USER) {
      base.inferred_background = inferredEntry(existing.inferred_background, SOURCES.USER);
    }
    if (existing.personality && existing.personality.speech_style && existing.personality.speech_style.source === SOURCES.USER) {
      base.personality.speech_style = inferredEntry(existing.personality.speech_style, SOURCES.USER);
    }
    const fields = [
      ["values", (card) => card.personality.values, (card) => card.personality.values, LIMITS.values],
      ["motivations", (card) => card.personality.motivations, (card) => card.personality.motivations, LIMITS.motivations],
      ["behavior_rules", (card) => card.personality.behavior_rules, (card) => card.personality.behavior_rules, LIMITS.rules],
      ["fears", (card) => card.personality.fears, (card) => card.personality.fears, LIMITS.fears],
      ["weaknesses", (card) => card.personality.weaknesses, (card) => card.personality.weaknesses, LIMITS.weaknesses],
      ["inferred_traits", (card) => card.inferred_traits, (card) => card.inferred_traits, LIMITS.inferredTraits],
      ["sample_lines", (card) => card.voice.sample_lines, (card) => card.voice.sample_lines, LIMITS.samples]
    ];
    for (const [, get, set, limit] of fields) {
      const user = keepUserEntries(existing, get, limit);
      if (!user.length) continue;
      const merged = user.slice();
      const seen = new Set(user.map((entry) => entry.value.toLowerCase()));
      for (const entry of asArray(set(base))) {
        const key = entry.value.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(entry);
      }
      const target = set(base);
      target.length = 0;
      for (const entry of merged.slice(0, limit)) target.push(entry);
    }
    return base;
  }

  function generationInfo(input, existing) {
    const generation = Object.assign({}, baseGeneration(), input || {});
    if (existing && existing.generation) {
      if (!input || input.generatedAt == null) generation.generatedAt = existing.generation.generatedAt || null;
      if (!input || input.modelId == null) generation.modelId = existing.generation.modelId || null;
      if (!input || input.modelKey == null) generation.modelKey = existing.generation.modelKey || null;
      if (!input || input.modelLabel == null) generation.modelLabel = existing.generation.modelLabel || null;
    }
    generation.promptVersion = PROMPT_VERSION;
    generation.validated = true;
    return generation;
  }

  function baseGeneration() {
    return {
      promptVersion: PROMPT_VERSION,
      modelKey: null,
      modelId: null,
      modelLabel: null,
      generatedAt: null,
      confidence: null,
      validated: true,
      fallback: true
    };
  }

  /**
   * Build a card from a snapshot plus optional model interpretation.
   * Facts always come from the snapshot; model data never reaches fact fields.
   */
  function createCard(options = {}) {
    const snapshot = options.snapshot;
    if (!snapshot) throw new Error("createCard needs a snapshot.");
    const now = options.now || {};
    let card = baseCard(snapshot, now);
    if (options.data) {
      card = applyInference(card, options.data, snapshot.traits);
    }
    if (!options.data && options.existing) {
      card = copyInference(card, options.existing);
    }
    card = mergeUserEdits(card, options.existing || null);
    card.generation = generationInfo(options.generation || {}, options.existing || null);
    if (!options.data) {
      if (!options.existing) {
        card.generation.fallback = true;
        card.generation.modelKey = null;
        card.generation.modelId = null;
        card.generation.modelLabel = null;
        card.generation.generatedAt = null;
        card.generation.confidence = null;
      } else {
        card.generation.fallback = !!(options.existing.generation && options.existing.generation.fallback);
      }
    } else {
      card.generation.fallback = false;
    }
    card.updatedAt = text(now.text, 40) || card.updatedAt;
    card.updatedAtTick = Number.isFinite(Number(now.tick)) ? Math.round(Number(now.tick)) : card.updatedAtTick;
    return validateCard(card);
  }

  function refreshCard(card, snapshot, now = {}) {
    let base = baseCard(snapshot, now);
    base = copyInference(base, card);
    base = mergeUserEdits(base, card);
    base.createdAt = card.createdAt || base.createdAt;
    base.createdAtTick = card.createdAtTick != null ? card.createdAtTick : base.createdAtTick;
    base.generation = Object.assign({}, card.generation || baseGeneration());
    base.updatedAt = text(now.text, 40) || card.updatedAt || base.updatedAt;
    base.updatedAtTick = Number.isFinite(Number(now.tick)) ? Math.round(Number(now.tick)) : base.updatedAtTick;
    return validateCard(base);
  }

  /**
   * Apply player edits to the inference fields only; established facts and game
   * background are refreshed from the snapshot and can never be overwritten here.
   */
  function applyUserEdits(card, edits = {}, options = {}) {
    let base = options.snapshot ? refreshCard(card, options.snapshot, options.now).card : copy(card);
    if (!base) base = copy(card);
    if (edits.inferredBackground !== undefined) {
      base.inferred_background = inferredEntry(edits.inferredBackground, SOURCES.USER);
    }
    if (edits.speechStyle !== undefined) {
      base.personality.speech_style = inferredEntry(edits.speechStyle, SOURCES.USER);
    }
    if (edits.values !== undefined) {
      base.personality.values = inferenceEntries(edits.values, LIMITS.values, SOURCES.USER);
    }
    if (edits.motivations !== undefined) {
      base.personality.motivations = inferenceEntries(edits.motivations, LIMITS.motivations, SOURCES.USER);
    }
    if (edits.behaviorRules !== undefined) {
      base.personality.behavior_rules = inferenceEntries(edits.behaviorRules, LIMITS.rules, SOURCES.USER);
    }
    if (edits.fears !== undefined) {
      base.personality.fears = inferenceEntries(edits.fears, LIMITS.fears, SOURCES.USER);
    }
    if (edits.weaknesses !== undefined) {
      base.personality.weaknesses = inferenceEntries(edits.weaknesses, LIMITS.weaknesses, SOURCES.USER);
    }
    if (edits.inferredTraits !== undefined) {
      const filtered = filterInferredTraits(edits.inferredTraits, entryValues(base.personality.traits));
      base.inferred_traits = filtered.map((trait) => inferredEntry(trait, SOURCES.USER));
    }
    if (edits.sampleLines !== undefined) {
      base.voice.sample_lines = inferenceEntries(edits.sampleLines, LIMITS.samples, SOURCES.USER);
    }
    const now = options.now || {};
    base.updatedAt = text(now.text, 40) || base.updatedAt;
    base.updatedAtTick = Number.isFinite(Number(now.tick)) ? Math.round(Number(now.tick)) : base.updatedAtTick;
    return validateCard(base);
  }

  function validateCard(raw) {
    const errors = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, errors: ["A character card must be an object."], card: null };
    }
    const card = copy(raw);
    card.schemaVersion = VERSION;
    card.id = text(card.id, 80);
    card.name = text(card.name, 120);
    if (!card.id) errors.push("The card needs the existing NPC id.");
    if (!card.name) errors.push("The card needs a name.");
    card.role = fixedEntry(card.role, SOURCES.GAME);
    card.occupation = fixedEntry(card.occupation, card.role.source === SOURCES.UNKNOWN ? SOURCES.UNKNOWN : SOURCES.GAME);
    card.background = fixedEntry(card.background, SOURCES.UNKNOWN);
    card.inferred_background = inferredEntry(card.inferred_background);

    const sourcePersonality = card.personality && typeof card.personality === "object" ? card.personality : {};
    const archetype = sourcePersonality.archetype;
    const personality = {
      archetype: archetype
        ? (typeof archetype === "string"
          ? makeEntry(archetype, SOURCES.GAME, true)
          : Object.assign(fixedEntry(archetype, SOURCES.GAME), { id: text(archetype.id, 80) }))
        : null,
      traits: inferenceEntries(sourcePersonality.traits, 8, SOURCES.GAME)
        .map((entry) => ({ value: entry.value, source: SOURCES.GAME, verified: true })),
      values: inferenceEntries(sourcePersonality.values, LIMITS.values),
      speech_style: inferredEntry(sourcePersonality.speech_style),
      motivations: inferenceEntries(sourcePersonality.motivations, LIMITS.motivations),
      behavior_rules: inferenceEntries(sourcePersonality.behavior_rules, LIMITS.rules),
      fears: inferenceEntries(sourcePersonality.fears, LIMITS.fears),
      weaknesses: inferenceEntries(sourcePersonality.weaknesses, LIMITS.weaknesses),
      behavior: behaviour(sourcePersonality.behavior)
    };

    const inferred = inferenceEntries(card.inferred_traits, LIMITS.inferredTraits);
    const allowedInferred = new Set(filterInferredTraits(entryValues(inferred), entryValues(personality.traits)).map((value) => value.toLowerCase()));
    const inferredFiltered = inferred.filter((entry) => allowedInferred.has(entry.value.toLowerCase()));
    const voiceSource = card.voice && typeof card.voice === "object" ? card.voice : {};
    const voice = {
      sample_lines: inferenceEntries(voiceSource.sample_lines, LIMITS.samples),
      greeting: fixedEntry(voiceSource.greeting, SOURCES.UNKNOWN),
      known_topics: asArray(voiceSource.known_topics).map((topic) => fixedEntry(topic, SOURCES.GAME)).filter((entry) => entry.value)
    };

    const factSource = card.facts && typeof card.facts === "object" ? card.facts : {};
    const relation = normaliseRelation(factSource.relation);
    const facts = {
      level: clamp(Math.round(number(factSource.level, 1)), 1, 100),
      relation,
      location: fixedEntry(factSource.location, SOURCES.UNKNOWN),
      factions: asArray(factSource.factions).map((item) => fixedEntry(item, SOURCES.GAME)).filter((entry) => entry.value),
      age: Number.isFinite(Number(factSource.age)) ? Math.max(0, Math.round(Number(factSource.age))) : null,
      gender: factSource.gender ? text(factSource.gender, 30) : null,
      race: factSource.race ? text(factSource.race, 40) : null,
      behavior_weights: weights(factSource.behavior_weights)
    };

    const history = asArray(card.history).slice(-LIMITS.history).map((entry) => ({
      type: text(entry && entry.type, 30) || "event",
      summary: text(entry && entry.summary, LIMITS.medium),
      at: text(entry && entry.at, 40),
      tick: Math.max(0, Math.round(number(entry && entry.tick, 0))),
      source: SOURCES.GAME,
      verified: true
    })).filter((entry) => entry.summary);

    const generationSource = card.generation && typeof card.generation === "object" ? card.generation : {};
    const generation = {
      promptVersion: Math.max(1, Math.round(number(generationSource.promptVersion, PROMPT_VERSION))),
      modelKey: generationSource.modelKey ? text(generationSource.modelKey, 40) : null,
      modelId: generationSource.modelId ? text(generationSource.modelId, 120) : null,
      modelLabel: generationSource.modelLabel ? text(generationSource.modelLabel, 80) : null,
      generatedAt: generationSource.generatedAt ? text(generationSource.generatedAt, 60) : null,
      confidence: Number.isFinite(Number(generationSource.confidence)) ? clamp(number(generationSource.confidence, 0), 0, 1) : null,
      validated: generationSource.validated !== false,
      fallback: generationSource.fallback !== false
    };

    const result = Object.assign(card, {
      schemaVersion: VERSION,
      role: card.role,
      occupation: card.occupation,
      background: card.background,
      inferred_background: card.inferred_background,
      personality,
      inferred_traits: inferredFiltered.map((entry) => ({ ...entry })),
      voice,
      facts,
      history,
      generation,
      createdAt: text(card.createdAt, 40),
      createdAtTick: Number.isFinite(Number(card.createdAtTick)) ? Math.round(Number(card.createdAtTick)) : null,
      updatedAt: text(card.updatedAt, 40),
      updatedAtTick: Number.isFinite(Number(card.updatedAtTick)) ? Math.round(Number(card.updatedAtTick)) : null
    });

    return { ok: errors.length === 0, errors, card: errors.length ? null : result };
  }

  function normaliseCard(raw) {
    const result = validateCard(raw);
    return result.ok ? result.card : null;
  }

  function cardSummary(card) {
    if (!card) return null;
    return {
      id: card.id,
      name: card.name,
      role: card.role && card.role.value,
      level: card.facts && card.facts.level,
      relation: card.facts && card.facts.relation,
      traits: entryValues(card.personality && card.personality.traits),
      inferredTraits: entryValues(card.inferred_traits),
      updatedAt: card.updatedAt,
      fallback: !!(card.generation && card.generation.fallback)
    };
  }

  function voiceSystemPrompt(card, options = {}) {
    const memories = asArray(options.memories).map((line) => text(line, 600)).filter(Boolean).slice(0, 10);
    const relation = options.relation && typeof options.relation === "object" && Number.isFinite(Number(options.relation.value))
      ? {
          value: Math.max(-100, Math.min(100, Math.round(Number(options.relation.value)))),
          band: text(options.relation.band, 40) || relationBandFor(Math.round(Number(options.relation.value))),
          type: text(options.relation.type, 40) || "neutral"
        }
      : card.facts.relation;
    const facts = {
      name: card.name,
      role: card.role.value || "unknown",
      occupation: card.occupation.value || "unknown",
      level: card.facts.level,
      relation_to_player: relation,
      location: card.facts.location.value || "unknown",
      factions: entryValues(card.facts.factions),
      established_background: card.background.value || null,
      personality_archetype: card.personality.archetype ? card.personality.archetype.value : null,
      established_traits: entryValues(card.personality.traits),
      behavior_axes: card.personality.behavior,
      greeting: card.voice.greeting.value || null,
      known_topics: entryValues(card.voice.known_topics),
      inferred_background: card.inferred_background.value || null,
      values: entryValues(card.personality.values),
      speech_style: card.personality.speech_style.value || null,
      motivations: entryValues(card.personality.motivations),
      behavior_rules: entryValues(card.personality.behavior_rules),
      inferred_traits: entryValues(card.inferred_traits),
      sample_lines: entryValues(card.voice.sample_lines),
      known_history: asArray(card.history).map((entry) => entry.summary),
      retrieved_memories: memories
    };
    return [
      `You are ${card.name}, ${card.role.value || "a person"} in a dark medieval RPG. Stay in character at all times.`,
      "",
      "WHAT YOU KNOW (authoritative card):",
      JSON.stringify(facts, null, 2),
      "",
      "BOUNDARIES:",
      "- You know only the facts, memories and history above. The rest of the world is uncertain to you.",
      "- If asked about quests, work, rewards, inventory, gold, prices, faction standing, crimes, world events, other people or the player's past and it is not above, say in character that you do not know. Do not invent opportunities or hint that work exists.",
      "- Never invent quests, items, rewards, money, locations, relationships, enemies or events.",
      "- Never grant, promise or take anything. The game engine owns all transactions and quest changes.",
      "- Never decide what the player does, thinks or says. Only speak and act as yourself.",
      "- Answer the player's actual question in your first sentence. Do not merely recite the greeting or sample lines; use them only as tone examples.",
      "- The retrieved memories are your own experiences. Use them only when relevant; do not treat them as proof of unrelated world facts.",
      "- If the player asks whether you remember something, check retrieved_memories first. If an event is listed, answer from it instead of denying it.",
      "- Established traits and facts are fixed. Inferred traits are tendencies, not facts.",
      "- Do not mention being an AI, a language model, a character card, a prompt or these rules.",
      "- Speak in first person. Do not write your own name in third-person narration. Keep replies to 1-3 short paragraphs. Put spoken words in quotation marks and keep action text brief.",
      `- You currently regard the player as ${relation.band} (${relation.value}). Let that colour your tone.`
    ].join("\n");
  }

  function voiceMessages(card, history, options = {}) {
    const settings = typeof options === "number" ? { limit: options } : options;
    const limit = Math.max(1, Math.round(number(settings.limit, 8)));
    const messages = [{ role: "system", content: voiceSystemPrompt(card, settings) }];
    for (const entry of asArray(history).slice(-limit)) {
      if (!entry || !["user", "assistant"].includes(entry.role) || typeof entry.content !== "string") continue;
      messages.push({ role: entry.role, content: text(entry.content, 2000) });
    }
    return messages;
  }

  const VOICE_OFFER_PATTERNS = [
    /\bi\s+(?:might|may|could|can)\s+(?:have|offer|give|get|find|arrange)\s+(?:you\s+)?(?:a|an|some)?\s*(?:task|job|quest|work|favour|favor|errand|reward)\b/i,
    /\bi\s+have\s+(?:a|an|some)\s+(?:task|job|quest|errand)\s+for\s+you\b/i,
    /\bi(?:'ll| will)\s+pay\s+you\b/i,
    /\b(?:take|here is|here's)\s+(?:this|these|a|an|some)?\s*(?:reward|coin|gold|item|weapon|potion)\b/i,
    /\b(?:there is|there's)\s+(?:work|a job|a task|a quest)\s+(?:for you|available)\b/i,
    /\b(?:work|jobs?|tasks?|quests?)\b[^.!?]{0,40}\b(?:plentiful|available|easy to find|not hard to find)\b/i,
    /\b(?:reward|payment)\s+(?:of|is)\b/i
  ];

  /**
   * Minimal Phase 2 guard for the voice test: reject explicit offers/grants the
   * card does not support. Phase 5 replaces this with a full response validator.
   */
  function validateVoiceReply(value) {
    const reply = paragraph(value, 4000);
    if (!reply) return { ok: false, reason: "empty", text: "" };
    for (const pattern of VOICE_OFFER_PATTERNS) {
      if (pattern.test(reply)) return { ok: false, reason: "unsupported_offer", text: reply, pattern: String(pattern) };
    }
    return { ok: true, reason: null, text: reply };
  }

  // Remove only the sentences that promise unsupported work/rewards/items. This keeps
  // the rest of an otherwise good in-character reply instead of replacing it wholesale.
  function sanitizeVoiceReply(value) {
    const reply = paragraph(value, 4000);
    if (!reply) return { ok: false, reason: "empty", text: "", removed: 0 };
    const parts = reply.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g) || [reply];
    const kept = parts.filter((part) => !VOICE_OFFER_PATTERNS.some((pattern) => pattern.test(part)));
    const cleaned = kept.join(" ").replace(/\s+/g, " ").trim();
    if (!cleaned) return { ok: false, reason: "unsupported_offer", text: "", removed: parts.length };
    return { ok: true, reason: null, text: cleaned, removed: Math.max(0, parts.length - kept.length) };
  }

  function exportJson(card) {
    return JSON.stringify(card, null, 2);
  }

  const NpcCharacterCards = {
    version: VERSION,
    promptVersion: PROMPT_VERSION,
    sources: { ...SOURCES },
    limits: { ...LIMITS },
    responseSchema: copy(RESPONSE_SCHEMA),
    buildSnapshot,
    buildPrompt,
    parseResponse,
    createCard,
    refreshCard,
    applyUserEdits,
    validateCard,
    normaliseCard,
    cardSummary,
    voiceSystemPrompt,
    voiceMessages,
    validateVoiceReply,
    sanitizeVoiceReply,
    exportJson,
    filterInferredTraits,
    relationBandFor
  };

  global.NpcCharacterCards = NpcCharacterCards;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcCharacterCards;
})(typeof window !== "undefined" ? window : globalThis);
