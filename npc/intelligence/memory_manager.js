/* NPC intelligence - persistent memory manager v0.2
 *
 * Pure rules for one NPC's persistent memory record: schema/defaults, importance
 * retention, keyword retrieval, relationship snapshots, deterministic interaction
 * classification, model memory proposals and compaction/summaries.
 *
 * No DOM, no engine state, no network. The `npc` module owns persistence. The game
 * engine remains the authority for relationship values; this record stores a snapshot.
 */
(function (global) {
  "use strict";

  const VERSION = 1;
  const EPISODE_LIMIT = 200;
  const LOW_IMPORTANCE_SOFT_LIMIT = 80;
  const KINDS = [
    "player_interaction", "threat", "promise", "gift", "help", "insult",
    "theft", "trade", "combat", "witnessed", "rumor", "personal", "other"
  ];
  const EPISODE_SOURCES = ["conversation", "witnessed", "told", "rumor", "faction_report", "game_event"];
  const KNOWLEDGE_SOURCES = ["witnessed", "told", "rumor", "faction_report", "inferred", "conversation"];
  const COMMITMENT_TYPES = ["promise", "debt", "threat", "agreement"];
  const COMMITMENT_STATUS = ["open", "kept", "broken", "forgiven"];
  const STOPWORDS = new Set([
    "the", "a", "an", "and", "or", "but", "if", "then", "than", "that", "this", "these", "those",
    "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them", "my", "your",
    "his", "its", "our", "their", "is", "are", "was", "were", "be", "been", "being", "do", "does",
    "did", "have", "has", "had", "will", "would", "can", "could", "should", "may", "might", "must",
    "to", "of", "in", "on", "at", "by", "for", "with", "from", "as", "about", "into", "over",
    "after", "before", "not", "no", "yes", "so", "just", "very", "really", "what", "who", "how",
    "when", "where", "why", "there", "here", "all", "any", "some", "more", "most", "other"
  ]);

  const PROPOSAL_SCHEMA = {
    type: "object",
    properties: {
      remember: { type: "boolean" },
      importance: { type: "integer" },
      kind: { type: "string" },
      event: { type: "string" },
      tags: { type: "array", items: { type: "string" } },
      source: { type: "string" },
      confidence: { type: "number" },
      knowledge: {
        type: "array",
        items: {
          type: "object",
          properties: {
            fact: { type: "string" },
            source: { type: "string" },
            confidence: { type: "number" }
          },
          required: ["fact"],
          additionalProperties: false
        }
      },
      commitment: {
        type: ["object", "null"],
        properties: {
          type: { type: "string" },
          text: { type: "string" },
          importance: { type: "integer" }
        },
        required: ["type", "text"],
        additionalProperties: false
      },
      opinion: {
        type: ["object", "null"],
        properties: {
          subject: { type: "string" },
          sentiment: { type: "integer" },
          reason: { type: "string" }
        },
        required: ["sentiment", "reason"],
        additionalProperties: false
      }
    },
    required: ["remember", "importance", "kind", "event", "tags", "source", "confidence"],
    additionalProperties: false
  };

  function text(value, max = 400) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, max);
  }

  function paragraph(value, max = 1200) {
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
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function slugList(value, limit = 8) {
    const out = [];
    const seen = new Set();
    for (const raw of asArray(value)) {
      const item = text(raw, 50).toLowerCase();
      if (!item || seen.has(item)) continue;
      seen.add(item);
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

  function relationship(raw) {
    const value = clamp(Math.round(number(raw && raw.value, 0)), -100, 100);
    return {
      value,
      band: relationBandFor(value),
      type: text(raw && raw.type, 40) || "neutral",
      source: "game"
    };
  }

  function nowInfo(now) {
    return {
      at: text(now && now.text, 40),
      tick: Number.isFinite(Number(now && now.tick)) ? Math.round(Number(now.tick)) : 0
    };
  }

  function nextId(memory) {
    const value = Math.max(1, Math.round(number(memory.nextId, 1)));
    memory.nextId = value + 1;
    return value;
  }

  function makeId(memory, prefix) {
    return `${prefix}_${String(nextId(memory)).padStart(4, "0")}`;
  }

  function createRecord(input = {}) {
    const npcId = text(input.npcId || input.npc_id, 80);
    if (!npcId) throw new Error("A memory record needs the existing NPC id.");
    const info = nowInfo(input.now);
    return {
      version: VERSION,
      npc_id: npcId,
      npc_name: text(input.npcName || input.npc_name || npcId, 120),
      player_name: text(input.playerName, 80),
      player_relationship: Object.assign(relationship(input.relation), {
        updatedAt: info.at,
        updatedAtTick: info.tick
      }),
      episodic_memories: [],
      knowledge: [],
      commitments: [],
      opinions: [],
      emotional_state: {
        mood: "neutral",
        intensity: 0,
        cause: "",
        updatedAt: info.at,
        updatedAtTick: info.tick
      },
      summary: "",
      summarySource: "deterministic",
      summaryModel: null,
      summaryUpdatedAt: info.at,
      summaryStale: false,
      nextId: 1,
      createdAt: info.at,
      createdAtTick: info.tick,
      updatedAt: info.at,
      updatedAtTick: info.tick
    };
  }

  function validateRecord(raw) {
    const errors = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, errors: ["A memory record must be an object."], memory: null };
    }
    const memory = copy(raw);
    memory.version = VERSION;
    memory.npc_id = text(memory.npc_id || memory.npcId, 80);
    memory.npc_name = text(memory.npc_name || memory.npcName || memory.npc_id, 120);
    if (!memory.npc_id) errors.push("The memory needs the existing NPC id.");
    memory.player_name = text(memory.player_name, 80);
    memory.player_relationship = Object.assign(
      relationship(memory.player_relationship),
      {
        updatedAt: text(memory.player_relationship && memory.player_relationship.updatedAt, 40),
        updatedAtTick: Number.isFinite(Number(memory.player_relationship && memory.player_relationship.updatedAtTick))
          ? Math.round(Number(memory.player_relationship.updatedAtTick)) : null
      }
    );

    let maxId = 0;
    const noteId = (id) => {
      const match = /_(\d+)$/.exec(String(id || ""));
      if (match) maxId = Math.max(maxId, Number(match[1]) || 0);
    };

    memory.episodic_memories = asArray(memory.episodic_memories).map((entry, index) => {
      const importance = clamp(Math.round(number(entry && entry.importance, 3)), 1, 10);
      const id = text(entry && entry.id, 40) || `memory_${String(index + 1).padStart(4, "0")}`;
      noteId(id);
      return {
        id,
        event: paragraph(entry && entry.event, 600),
        importance,
        kind: KINDS.includes(entry && entry.kind) ? entry.kind : "other",
        timestamp: Math.max(0, Math.round(number(entry && entry.timestamp, 0))),
        at: text(entry && entry.at, 40),
        source: EPISODE_SOURCES.includes(entry && entry.source) ? entry.source : "conversation",
        confidence: clamp(number(entry && entry.confidence, 0.7), 0, 1),
        tags: slugList(entry && entry.tags, 8),
        participants: asArray(entry && entry.participants).map((name) => text(name, 80)).filter(Boolean),
        locationId: entry && entry.locationId ? text(entry.locationId, 80) : null,
        importanceNote: text(entry && entry.importanceNote, 160),
        sharedFrom: entry && entry.sharedFrom ? text(entry.sharedFrom, 80) : null,
        viaNpcId: entry && entry.viaNpcId ? text(entry.viaNpcId, 80) : null
      };
    }).filter((entry) => entry.event);

    memory.knowledge = asArray(memory.knowledge).map((entry, index) => {
      const id = text(entry && entry.id, 40) || `knowledge_${String(index + 1).padStart(4, "0")}`;
      noteId(id);
      return {
        id,
        fact: paragraph(entry && entry.fact, 400),
        source: KNOWLEDGE_SOURCES.includes(entry && entry.source) ? entry.source : "told",
        confidence: clamp(number(entry && entry.confidence, 0.7), 0, 1),
        at: text(entry && entry.at, 40),
        timestamp: Math.max(0, Math.round(number(entry && entry.timestamp, 0))),
        tags: slugList(entry && entry.tags, 8)
      };
    }).filter((entry) => entry.fact);

    memory.commitments = asArray(memory.commitments).map((entry, index) => {
      const id = text(entry && entry.id, 40) || `commitment_${String(index + 1).padStart(4, "0")}`;
      noteId(id);
      return {
        id,
        type: COMMITMENT_TYPES.includes(entry && entry.type) ? entry.type : "promise",
        text: paragraph(entry && entry.text, 400),
        status: COMMITMENT_STATUS.includes(entry && entry.status) ? entry.status : "open",
        importance: clamp(Math.round(number(entry && entry.importance, 5)), 1, 10),
        counterpart: text(entry && entry.counterpart, 80) || "player",
        at: text(entry && entry.at, 40),
        timestamp: Math.max(0, Math.round(number(entry && entry.timestamp, 0)))
      };
    }).filter((entry) => entry.text);

    memory.opinions = asArray(memory.opinions).map((entry) => ({
      subject: text(entry && entry.subject, 80) || "player",
      sentiment: clamp(Math.round(number(entry && entry.sentiment, 0)), -3, 3),
      reason: paragraph(entry && entry.reason, 300),
      updatedAt: text(entry && entry.updatedAt, 40),
      updatedAtTick: Number.isFinite(Number(entry && entry.updatedAtTick))
        ? Math.round(Number(entry.updatedAtTick)) : null
    }));

    const emotionSource = memory.emotional_state && typeof memory.emotional_state === "object" ? memory.emotional_state : {};
    memory.emotional_state = {
      mood: text(emotionSource.mood, 40) || "neutral",
      intensity: clamp(Math.round(number(emotionSource.intensity, 0)), 0, 3),
      cause: paragraph(emotionSource.cause, 300),
      updatedAt: text(emotionSource.updatedAt, 40),
      updatedAtTick: Number.isFinite(Number(emotionSource.updatedAtTick))
        ? Math.round(Number(emotionSource.updatedAtTick)) : null
    };

    memory.summary = paragraph(memory.summary, 1000);
    memory.summarySource = ["deterministic", "llm", "user"].includes(memory.summarySource)
      ? memory.summarySource : "deterministic";
    memory.summaryModel = memory.summaryModel ? text(memory.summaryModel, 80) : null;
    memory.summaryUpdatedAt = memory.summaryUpdatedAt ? text(memory.summaryUpdatedAt, 40) : null;
    memory.summaryStale = memory.summaryStale === true;
    memory.nextId = Math.max(maxId + 1, Math.round(number(memory.nextId, 1)), 1);
    memory.createdAt = text(memory.createdAt, 40);
    memory.createdAtTick = Number.isFinite(Number(memory.createdAtTick)) ? Math.round(Number(memory.createdAtTick)) : null;
    memory.updatedAt = text(memory.updatedAt, 40);
    memory.updatedAtTick = Number.isFinite(Number(memory.updatedAtTick)) ? Math.round(Number(memory.updatedAtTick)) : null;
    return { ok: errors.length === 0, errors, memory: errors.length ? null : memory };
  }

  function normaliseRecord(raw) {
    const result = validateRecord(raw);
    return result.ok ? result.memory : null;
  }

  function updateRelationship(memory, relation, now) {
    const info = nowInfo(now);
    memory.player_relationship = Object.assign(relationship(relation), {
      updatedAt: info.at,
      updatedAtTick: info.tick
    });
    if (info.at) memory.updatedAt = info.at;
    if (info.tick) memory.updatedAtTick = info.tick;
    return memory;
  }

  function updatePlayerName(memory, name) {
    const value = text(name, 80);
    if (value) memory.player_name = value;
    return memory;
  }

  function similarEvents(a, b) {
    const left = new Set(tokens(a));
    const right = new Set(tokens(b));
    if (!left.size || !right.size) return false;
    let shared = 0;
    for (const word of left) {
      if (right.has(word)) shared += 1;
    }
    return shared / Math.min(left.size, right.size) >= 0.55;
  }

  function addEpisode(memory, episode, options = {}) {
    const info = nowInfo(options.now || episode);
    const event = paragraph(episode.event, 600);
    if (!event) return null;
    const importance = clamp(Math.round(number(episode.importance, 3)), 1, 10);
    if (importance <= 2 && !options.force) return null;
    const kind = KINDS.includes(episode.kind) ? episode.kind : "other";
    const normalized = event.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const exactDuplicate = memory.episodic_memories.some((existing) =>
      existing.event.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === normalized);
    if (exactDuplicate) return null;
    const nearDuplicate = memory.episodic_memories.some((existing) =>
      existing.kind === kind && similarEvents(existing.event, event));
    if (nearDuplicate && !options.allowSimilar) return null;
    const entry = {
      id: makeId(memory, "memory"),
      event,
      importance,
      kind,
      timestamp: info.tick,
      at: info.at,
      source: EPISODE_SOURCES.includes(episode.source) ? episode.source : "conversation",
      confidence: clamp(number(episode.confidence, 0.8), 0, 1),
      tags: slugList(episode.tags, 8),
      participants: asArray(episode.participants).map((name) => text(name, 80)).filter(Boolean),
      locationId: episode.locationId ? text(episode.locationId, 80) : null,
      importanceNote: text(episode.importanceNote, 160),
      sharedFrom: episode.sharedFrom ? text(episode.sharedFrom, 80) : null,
      viaNpcId: episode.viaNpcId ? text(episode.viaNpcId, 80) : null
    };
    memory.episodic_memories.push(entry);
    return entry;
  }

  function addKnowledge(memory, item, options = {}) {
    const info = nowInfo(options.now || item);
    const fact = paragraph(item.fact, 400);
    if (!fact) return null;
    const normalized = fact.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const existing = memory.knowledge.find((entry) =>
      entry.fact.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === normalized);
    if (existing) {
      existing.confidence = Math.max(existing.confidence, clamp(number(item.confidence, 0.7), 0, 1));
      return existing;
    }
    const entry = {
      id: makeId(memory, "knowledge"),
      fact,
      source: KNOWLEDGE_SOURCES.includes(item.source) ? item.source : "told",
      confidence: clamp(number(item.confidence, 0.7), 0, 1),
      at: info.at,
      timestamp: info.tick,
      tags: slugList(item.tags, 8)
    };
    memory.knowledge.push(entry);
    return entry;
  }

  function addCommitment(memory, item, options = {}) {
    const info = nowInfo(options.now || item);
    const body = paragraph(item.text, 400);
    if (!body) return null;
    const type = COMMITMENT_TYPES.includes(item.type) ? item.type : "promise";
    const normalized = body.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (memory.commitments.some((entry) =>
      entry.text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === normalized && entry.type === type)) {
      return null;
    }
    const entry = {
      id: makeId(memory, "commitment"),
      type,
      text: body,
      status: "open",
      importance: clamp(Math.round(number(item.importance, 5)), 1, 10),
      counterpart: text(item.counterpart, 80) || "player",
      at: info.at,
      timestamp: info.tick
    };
    memory.commitments.push(entry);
    return entry;
  }

  function addOpinion(memory, item, options = {}) {
    const info = nowInfo(options.now || item);
    const subject = text(item.subject, 80) || "player";
    const sentiment = clamp(Math.round(number(item.sentiment, 0)), -3, 3);
    const reason = paragraph(item.reason, 300);
    const existing = memory.opinions.find((entry) => entry.subject === subject);
    if (existing) {
      existing.sentiment = sentiment;
      if (reason) existing.reason = reason;
      existing.updatedAt = info.at;
      existing.updatedAtTick = info.tick;
      return existing;
    }
    const entry = { subject, sentiment, reason, updatedAt: info.at, updatedAtTick: info.tick };
    memory.opinions.push(entry);
    return entry;
  }

  function setEmotion(memory, state = {}, now) {
    const info = nowInfo(now || {});
    const previous = memory.emotional_state && typeof memory.emotional_state === "object" ? memory.emotional_state : {};
    const mood = text(state.mood, 40) || "neutral";
    memory.emotional_state = {
      mood,
      intensity: clamp(Math.round(number(state.intensity, 0)), 0, 3),
      cause: paragraph(state.cause, 300),
      updatedAt: info.at || previous.updatedAt || "",
      updatedAtTick: info.tick
    };
    if (info.at) memory.updatedAt = info.at;
    memory.updatedAtTick = info.tick;
    return memory.emotional_state;
  }

  function shareEpisode(sourceMemory, targetMemory, episodeId, options = {}) {
    if (!sourceMemory || !targetMemory) return { added: false, reason: "missing_record" };
    const episode = sourceMemory.episodic_memories.find((entry) => entry.id === episodeId);
    if (!episode) return { added: false, reason: "unknown_episode" };
    const source = ["rumor", "faction_report", "told", "witnessed"].includes(options.source)
      ? options.source : "rumor";
    const confidence = clamp(number(options.confidence, Math.min(0.75, episode.confidence)), 0, 1);
    const info = nowInfo(options.now || {});
    const relay = text(options.viaNpcId || sourceMemory.npc_id, 80);
    const shared = addEpisode(targetMemory, {
      event: episode.event,
      importance: clamp(episode.importance - 1, 3, 10),
      kind: episode.kind,
      source,
      confidence,
      tags: (episode.tags || []).concat(["shared", source]),
      participants: episode.participants,
      locationId: episode.locationId,
      importanceNote: `shared from ${sourceMemory.npc_name || sourceMemory.npc_id}`,
      sharedFrom: sourceMemory.npc_id,
      viaNpcId: relay
    }, { now: options.now || {}, force: true, allowSimilar: true });
    if (!shared) return { added: false, reason: "duplicate" };
    targetMemory.knowledge = targetMemory.knowledge || [];
    addKnowledge(targetMemory, {
      fact: `Heard from ${sourceMemory.npc_name || sourceMemory.npc_id}: ${episode.event}`,
      source,
      confidence,
      tags: ["shared", source],
      timestamp: info.tick,
      at: info.at
    }, { now: options.now || {} });
    if (source === "rumor") {
      addOpinion(targetMemory, {
        subject: sourceMemory.npc_name || sourceMemory.npc_id,
        sentiment: 0,
        reason: "Shared a rumour."
      }, { now: options.now || {} });
    }
    if (options.mood) setEmotion(targetMemory, options.mood, options.now);
    targetMemory.updatedAt = info.at || targetMemory.updatedAt;
    targetMemory.updatedAtTick = info.tick;
    compact(targetMemory);
    return { added: true, episode: shared };
  }

  function buildSummaryPrompt(memory, options = {}) {
    if (!memory) throw new Error("buildSummaryPrompt needs a memory record.");
    const facts = {
      npc: memory.npc_name,
      relationship: memory.player_relationship,
      mood: memory.emotional_state,
      episodes: memory.episodic_memories.slice(-40).map((entry) => ({
        event: entry.event, importance: entry.importance, kind: entry.kind, source: entry.source, at: entry.at
      })),
      knowledge: memory.knowledge.slice(-20).map((entry) => ({ fact: entry.fact, source: entry.source, confidence: entry.confidence })),
      commitments: memory.commitments.slice(-10).map((entry) => ({ type: entry.type, text: entry.text, status: entry.status })),
      opinions: memory.opinions,
      previous_summary: memory.summary || null
    };
    const system = [
      "You summarize one NPC's persistent memory for a dark medieval RPG.",
      "Use ONLY the events, knowledge, commitments, opinions and relationship snapshot below.",
      "Do not invent quests, items, rewards, world events, other people or facts.",
      "Write a compact third-person summary of what this NPC remembers, how they feel about the player and any open commitments.",
      "Keep it to 2-5 sentences. Do not use markdown or a heading.",
      JSON.stringify(facts, null, 2)
    ].join("\n");
    return {
      messages: [
        { role: "system", content: system },
        { role: "user", content: "Write the updated memory summary now." }
      ],
      maxTokens: options.maxTokens || 360
    };
  }

  function applyModelSummary(memory, summary, options = {}) {
    const value = paragraph(summary, 1000);
    if (!value) return memory;
    memory.summary = value;
    memory.summarySource = "llm";
    memory.summaryModel = options.model ? text(options.model, 80) : null;
    memory.summaryUpdatedAt = text(options.now && options.now.text, 40) || memory.summaryUpdatedAt;
    memory.summaryStale = false;
    return memory;
  }

  function refreshSummary(memory, options = {}) {
    if (memory.summarySource === "llm" && memory.summary && !options.force) {
      memory.summaryStale = true;
      return memory.summary;
    }
    const episodes = memory.episodic_memories.slice().sort((a, b) => {
      if (b.importance !== a.importance) return b.importance - a.importance;
      return b.timestamp - a.timestamp;
    }).slice(0, 3);
    const knowledge = memory.knowledge.slice(-2).map((entry) => entry.fact);
    const commitments = memory.commitments.filter((entry) => entry.status === "open").slice(-2).map((entry) => entry.text);
    const pieces = [];
    if (episodes.length) {
      pieces.push(`Key memories: ${episodes.map((entry) => entry.event).join(" ")}`);
    }
    if (knowledge.length) pieces.push(`Knows: ${knowledge.join(" ")}`);
    if (commitments.length) pieces.push(`Open commitments: ${commitments.join(" ")}`);
    const mood = memory.emotional_state && memory.emotional_state.mood && memory.emotional_state.mood !== "neutral"
      ? ` Mood: ${memory.emotional_state.mood}.` : "";
    memory.summary = paragraph(
      `${memory.npc_name} remembers ${memory.episodic_memories.length} event${memory.episodic_memories.length === 1 ? "" : "s"}.${mood} ${pieces.join(" ")}`,
      1000
    );
    memory.summarySource = "deterministic";
    memory.summaryStale = false;
    return memory.summary;
  }

  function compact(memory) {
    if (memory.episodic_memories.length > LOW_IMPORTANCE_SOFT_LIMIT) {
      memory.episodic_memories = memory.episodic_memories.filter((entry) => entry.importance > 2);
    }
    if (memory.episodic_memories.length > EPISODE_LIMIT) {
      const keep = memory.episodic_memories.slice().sort((a, b) => {
        if (b.importance !== a.importance) return b.importance - a.importance;
        return b.timestamp - a.timestamp;
      }).slice(0, EPISODE_LIMIT);
      const ids = new Set(keep.map((entry) => entry.id));
      memory.episodic_memories = memory.episodic_memories.filter((entry) => ids.has(entry.id));
    }
    refreshSummary(memory);
    return memory;
  }

  function proposalFromRules(input = {}) {
    const playerLine = text(input.playerLine, 600);
    const npcReply = text(input.npcReply, 600);
    const playerName = text(input.playerName, 80);
    const npcName = text(input.npcName, 120);
    const who = playerName || "The player";
    const lower = playerLine.toLowerCase();
    const replyLower = npcReply.toLowerCase();
    const info = nowInfo(input.now);
    const base = {
      remember: false,
      importance: 3,
      kind: "other",
      event: "",
      tags: [],
      source: "conversation",
      confidence: 0.85,
      knowledge: [],
      commitment: null,
      opinion: null
    };
    if (!playerLine) return base;

    const threatening = /\b(threat|threaten|kill|murder|burn|break|hurt|knife|watch your back|regret this)\b/.test(lower) &&
      /\b(i will|i'll|i am going to|i'm going to|if you|or else|unless|you will|you'll)\b/.test(lower);
    if (threatening) {
      return Object.assign(base, {
        remember: true,
        importance: 8,
        kind: "threat",
        event: `${who} threatened you: "${playerLine}"`,
        tags: ["threat", "safety"],
        commitment: { type: "threat", text: playerLine, importance: 8 },
        opinion: { subject: "player", sentiment: -3, reason: "Threatened you during a conversation." }
      });
    }
    if (/\b(steal|stole|cheat|cheated|lied|liar|robbed|shortchanged|swindled)\b/.test(lower)) {
      return Object.assign(base, {
        remember: true,
        importance: 7,
        kind: "theft",
        event: `${who} admitted or was accused of dishonesty: "${playerLine}"`,
        tags: ["theft", "trust"],
        opinion: { subject: "player", sentiment: -2, reason: "Dishonesty or theft came up in conversation." }
      });
    }
    if (/\b(i promise|i swear|i will bring|i'll bring|i will pay|i'll pay|we have a deal|agreed|i owe you)\b/.test(lower)) {
      return Object.assign(base, {
        remember: true,
        importance: 6,
        kind: "promise",
        event: `${who} made a promise: "${playerLine}"`,
        tags: ["promise", "commitment"],
        commitment: { type: "promise", text: playerLine, importance: 6 },
        opinion: { subject: "player", sentiment: 1, reason: "Made a promise." }
      });
    }
    if (/\b(i promise|i swear|i will bring|i'll bring|i will pay|i'll pay|i owe you|you have my word)\b/.test(replyLower)) {
      return Object.assign(base, {
        remember: true,
        importance: 6,
        kind: "promise",
        event: `You promised ${who.toLowerCase()}: "${npcReply}"`,
        tags: ["promise", "commitment"],
        commitment: { type: "promise", text: npcReply, importance: 6 }
      });
    }
    if (/\b(thank you|thanks|i owe you|you saved|you helped|i brought|for you|a gift|take this)\b/.test(lower)) {
      return Object.assign(base, {
        remember: true,
        importance: 5,
        kind: "help",
        event: `${who} offered help or a gift: "${playerLine}"`,
        tags: ["help", "gift"],
        opinion: { subject: "player", sentiment: 2, reason: "Offered help or a gift." }
      });
    }
    if (/\b(idiot|fool|coward|liar|bastard|pig|useless)\b/.test(lower)) {
      return Object.assign(base, {
        remember: true,
        importance: 4,
        kind: "insult",
        event: `${who} insulted you: "${playerLine}"`,
        tags: ["insult"],
        opinion: { subject: "player", sentiment: -2, reason: "Insulted you." }
      });
    }
    const nameMatch = /\bmy name is\s+([A-Za-z][A-Za-z'-]{1,30})/i.exec(playerLine);
    if (nameMatch) {
      return Object.assign(base, {
        remember: true,
        importance: 4,
        kind: "personal",
        event: `${who} said their name is ${nameMatch[1]}.`,
        tags: ["identity"],
        knowledge: [{ fact: `The player's name is ${nameMatch[1]}.`, source: "told", confidence: 0.9 }]
      });
    }
    if (/\b(buy|sell|price|coin|gold|trade|deal)\b/.test(lower)) {
      return Object.assign(base, {
        remember: true,
        importance: 4,
        kind: "trade",
        event: `${who} discussed a trade: "${playerLine}"`,
        tags: ["trade"]
      });
    }
    return Object.assign(base, { event: "", at: info.at, tick: info.tick });
  }

  function validateProposal(raw) {
    const errors = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, errors: ["A memory proposal must be an object."], proposal: null };
    }
    const proposal = {
      remember: raw.remember === true,
      importance: clamp(Math.round(number(raw.importance, 3)), 1, 10),
      kind: KINDS.includes(raw.kind) ? raw.kind : "other",
      event: paragraph(raw.event, 600),
      tags: slugList(raw.tags, 8),
      source: EPISODE_SOURCES.includes(raw.source) ? raw.source : "conversation",
      confidence: clamp(number(raw.confidence, 0.7), 0, 1),
      knowledge: asArray(raw.knowledge).map((item) => ({
        fact: paragraph(item && item.fact, 400),
        source: KNOWLEDGE_SOURCES.includes(item && item.source) ? item.source : "told",
        confidence: clamp(number(item && item.confidence, 0.7), 0, 1)
      })).filter((item) => item.fact),
      commitment: null,
      opinion: null
    };
    if (proposal.remember && !proposal.event) errors.push("A remembered proposal needs an event summary.");
    if (raw.commitment && typeof raw.commitment === "object") {
      proposal.commitment = {
        type: COMMITMENT_TYPES.includes(raw.commitment.type) ? raw.commitment.type : "promise",
        text: paragraph(raw.commitment.text, 400),
        importance: clamp(Math.round(number(raw.commitment.importance, proposal.importance)), 1, 10)
      };
      if (!proposal.commitment.text) proposal.commitment = null;
    }
    if (raw.opinion && typeof raw.opinion === "object") {
      proposal.opinion = {
        subject: text(raw.opinion.subject, 80) || "player",
        sentiment: clamp(Math.round(number(raw.opinion.sentiment, 0)), -3, 3),
        reason: paragraph(raw.opinion.reason, 300)
      };
    }
    return { ok: errors.length === 0, errors, proposal: errors.length ? null : proposal };
  }

  function applyProposal(memory, rawProposal, context = {}) {
    const checked = validateProposal(rawProposal);
    if (!checked.ok) return { memory, added: false, reason: checked.errors.join(" ") };
    const proposal = checked.proposal;
    if (!proposal.remember) return { memory, added: false, reason: "not_significant" };
    if (proposal.importance <= 2) return { memory, added: false, reason: "low_importance" };
    const info = nowInfo(context.now || {});
    const episode = addEpisode(memory, {
      event: proposal.event,
      importance: proposal.importance,
      kind: proposal.kind,
      source: proposal.source,
      confidence: proposal.confidence,
      tags: proposal.tags,
      participants: [context.playerName, context.npcName].filter(Boolean),
      locationId: context.locationId,
      importanceNote: proposal.importance >= 9 ? "critical" : proposal.importance >= 6 ? "persistent" : ""
    }, { now: context.now, force: true });
    if (!episode) return { memory, added: false, reason: "duplicate" };
    for (const item of proposal.knowledge) addKnowledge(memory, item, { now: context.now });
    if (proposal.commitment) addCommitment(memory, proposal.commitment, { now: context.now });
    if (proposal.opinion) addOpinion(memory, proposal.opinion, { now: context.now });
    if (context.relation) updateRelationship(memory, context.relation, context.now);
    updatePlayerName(memory, context.playerName);
    memory.updatedAt = info.at || memory.updatedAt;
    memory.updatedAtTick = info.tick;
    compact(memory);
    return { memory, added: true, episodeId: episode.id, episode };
  }

  function parseProposal(rawResponse) {
    const raw = typeof rawResponse === "string" ? rawResponse.trim() : rawResponse;
    let parsed = raw;
    if (typeof raw === "string") {
      let body = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const start = body.indexOf("{");
      const end = body.lastIndexOf("}");
      if (start >= 0 && end > start) body = body.slice(start, end + 1);
      try {
        parsed = JSON.parse(body);
      } catch (_first) {
        try { parsed = JSON.parse(body.replace(/,\s*([}\]])/g, "$1")); }
        catch (error) { throw new Error(`The model did not return valid memory JSON: ${error.message}`); }
      }
    }
    if (parsed && parsed.memory && typeof parsed.memory === "object") parsed = parsed.memory;
    return validateProposal(parsed);
  }

  function buildProposalPrompt(input = {}) {
    const card = input.card || null;
    const memory = input.memory || null;
    const playerLine = text(input.playerLine, 1000);
    const npcReply = text(input.npcReply, 1000);
    const memoryLines = memory ? contextLines(memory, playerLine, { limit: 5 }) : [];
    const facts = card ? {
      npc: card.name,
      role: card.role && card.role.value,
      established_traits: asArray(card.personality && card.personality.traits).map((entry) => entry.value),
      speech_style: card.personality && card.personality.speech_style && card.personality.speech_style.value,
      relation: card.facts && card.facts.relation
    } : {};
    const system = [
      "You extract ONE persistent memory from a roleplay conversation for a dark medieval RPG.",
      "You are not writing dialogue and you are not deciding game state. A validator will reject anything unsafe.",
      "",
      "NPC:",
      JSON.stringify(facts, null, 2),
      "",
      "EXISTING MEMORY (do not duplicate):",
      memoryLines.length ? memoryLines.join("\n") : "(none)",
      "",
      "EXCHANGE:",
      `Player: ${playerLine}`,
      `NPC: ${npcReply}`,
      "",
      "RULES:",
      "- Remember only what was actually said or clearly implied in this exchange. Never invent quests, items, rewards, world events, other people or facts.",
      "- importance: 1-2 trivial, 3-5 worth noting, 6-8 persistent, 9-10 critical. Threats, promises, debts, gifts, insults and personal information are 4-9.",
      "- event: one short third-person sentence about what happened, with no interpretation beyond the exchange.",
      "- kind: threat, promise, gift, help, insult, theft, trade, personal, player_interaction or other.",
      "- source: usually conversation. Knowledge learned from the player is told.",
      "- tags: up to 4 short keywords.",
      "- knowledge: only explicit facts the player stated. commitment: only an actual promise, debt, threat or agreement. opinion: only if the exchange supports it.",
      "- If nothing is worth keeping, set remember=false and event=\"\".",
      "- Reply with one JSON object only: { remember, importance, kind, event, tags, source, confidence, knowledge, commitment, opinion }."
    ].join("\n");
    return {
      messages: [
        { role: "system", content: system },
        { role: "user", content: "Extract the memory JSON for this exchange now." }
      ],
      responseFormat: { type: "json_object", schema: PROPOSAL_SCHEMA }
    };
  }

  function tokens(query) {
    return Array.from(new Set(
      String(query || "").toLowerCase().split(/[^a-z0-9']+/)
        .map((word) => word.trim())
        .filter((word) => word.length >= 2 && !STOPWORDS.has(word))
    ));
  }

  function keywordScore(haystack, words) {
    const value = String(haystack || "").toLowerCase();
    let score = 0;
    for (const word of words) {
      if (value.includes(word)) score += 3;
    }
    return score;
  }

  function retrieve(memory, query, options = {}) {
    if (!memory) return [];
    const limit = Math.max(1, Math.round(number(options.limit, 6)));
    const nowTick = Number.isFinite(Number(options.nowTick)) ? Number(options.nowTick) : null;
    const words = tokens(query);
    const out = [];
    const recency = (timestamp) => {
      if (nowTick == null) return 0.5;
      const age = Math.max(0, nowTick - Number(timestamp || 0));
      return Math.max(0, 2 - age / 2000);
    };
    for (const entry of memory.episodic_memories) {
      const keyword = keywordScore(`${entry.event} ${entry.tags.join(" ")} ${entry.kind}`, words);
      if (words.length && keyword === 0) continue;
      const score = keyword +
        entry.importance * 0.55 + recency(entry.timestamp) + (entry.importance >= 9 ? 1 : 0);
      out.push({
        type: "episode", id: entry.id, text: entry.event, importance: entry.importance,
        kind: entry.kind, source: entry.source, at: entry.at, score
      });
    }
    for (const entry of memory.knowledge) {
      const keyword = keywordScore(`${entry.fact} ${entry.tags.join(" ")}`, words);
      if (words.length && keyword === 0) continue;
      const score = keyword + entry.confidence * 2 + recency(entry.timestamp) * 0.6;
      out.push({ type: "knowledge", id: entry.id, text: entry.fact, source: entry.source, confidence: entry.confidence, at: entry.at, score });
    }
    for (const entry of memory.commitments) {
      const keyword = keywordScore(entry.text, words);
      if (words.length && keyword === 0) continue;
      const score = keyword + entry.importance * 0.5 +
        (entry.status === "open" ? 2 : 0) + recency(entry.timestamp) * 0.5;
      out.push({ type: "commitment", id: entry.id, text: entry.text, commitmentType: entry.type, status: entry.status, importance: entry.importance, at: entry.at, score });
    }
    for (const entry of memory.opinions) {
      const keyword = keywordScore(`${entry.subject} ${entry.reason}`, words);
      if (words.length && keyword === 0) continue;
      const score = keyword + Math.abs(entry.sentiment) * 0.6;
      out.push({ type: "opinion", id: `opinion:${entry.subject}`, subject: entry.subject, text: entry.reason, sentiment: entry.sentiment, score });
    }
    if (memory.summary) {
      const keyword = keywordScore(memory.summary, words);
      if (!words.length || keyword > 0) {
        out.push({ type: "summary", id: "summary", text: memory.summary, score: 0.5 + keyword });
      }
    }
    out.sort((a, b) => b.score - a.score || (b.importance || 0) - (a.importance || 0));
    return out.slice(0, limit);
  }

  function contextLines(memory, query, options = {}) {
    if (!memory) return [];
    const limit = Math.max(1, Math.round(number(options.limit, 6)));
    const retrieved = retrieve(memory, query, { ...options, limit });
    const lines = retrieved.map((entry) => {
      if (entry.type === "episode") return `Memory (${entry.kind}, importance ${entry.importance}): ${entry.text}`;
      if (entry.type === "knowledge") return `You were told: ${entry.text} (confidence ${entry.confidence})`;
      if (entry.type === "commitment") return `Open ${entry.commitmentType || "commitment"}: ${entry.text}`;
      if (entry.type === "opinion") return `Opinion of the ${entry.subject}: ${entry.sentiment > 0 ? "positive" : entry.sentiment < 0 ? "negative" : "neutral"}${entry.text ? ` — ${entry.text}` : ""}`;
      if (entry.type === "summary") return `History: ${entry.text}`;
      return "";
    }).filter(Boolean);
    const ids = new Set(retrieved.map((entry) => entry.id));
    for (const entry of memory.commitments.filter((item) => item.status === "open").slice(-2)) {
      if (ids.has(entry.id)) continue;
      lines.push(`Open ${entry.type}: ${entry.text}`);
      if (lines.length >= limit + 2) break;
    }
    const mood = memory.emotional_state && memory.emotional_state.mood && memory.emotional_state.mood !== "neutral"
      ? `Your current mood: ${memory.emotional_state.mood}${memory.emotional_state.intensity ? ` (${memory.emotional_state.intensity}/3)` : ""}${memory.emotional_state.cause ? ` — ${memory.emotional_state.cause}` : ""}.`
      : "";
    if (mood) lines.unshift(mood);
    return lines.slice(0, limit + 3);
  }

  function recordSummary(memory) {
    if (!memory) return null;
    return {
      npcId: memory.npc_id,
      npcName: memory.npc_name,
      episodes: memory.episodic_memories.length,
      knowledge: memory.knowledge.length,
      openCommitments: memory.commitments.filter((entry) => entry.status === "open").length,
      opinions: memory.opinions.length,
      mood: memory.emotional_state ? memory.emotional_state.mood : "neutral",
      summary: memory.summary,
      summarySource: memory.summarySource,
      summaryStale: memory.summaryStale === true,
      updatedAt: memory.updatedAt
    };
  }

  const NpcMemory = {
    version: VERSION,
    limits: { episodes: EPISODE_LIMIT, lowImportanceSoftLimit: LOW_IMPORTANCE_SOFT_LIMIT },
    kinds: KINDS.slice(),
    proposalSchema: copy(PROPOSAL_SCHEMA),
    createRecord,
    validateRecord,
    normaliseRecord,
    updateRelationship,
    updatePlayerName,
    addEpisode,
    addKnowledge,
    addCommitment,
    addOpinion,
    setEmotion,
    shareEpisode,
    buildSummaryPrompt,
    applyModelSummary,
    refreshSummary,
    compact,
    proposalFromRules,
    validateProposal,
    parseProposal,
    applyProposal,
    buildProposalPrompt,
    retrieve,
    contextLines,
    recordSummary
  };

  global.NpcMemory = NpcMemory;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcMemory;
})(typeof window !== "undefined" ? window : globalThis);
