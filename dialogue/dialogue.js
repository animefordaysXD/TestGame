/* Dialogue module v1.0 — weighted, personality-driven conversations.
   It owns the `dialogue` slice. The UI gives it an NPC snapshot (procedural character,
   town NPC profile or event NPC); the module picks a voice from the NPC's personality and
   behavior, then draws weighted lines for the chosen topic. Relation changes append a
   different closing tone. Content lives in dialogue/data.js. */
(function (global) {
  "use strict";
  const D = global.DialogueData;

  if (!D || !D.voices || typeof D.voices !== "object")
    throw new Error("dialogue/data.js must define DialogueData.voices");

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";

  const VOICES = D.voices;
  const VOICE_KEYS = Object.keys(VOICES);
  const DEFAULT_VOICE = VOICES[D.defaultVoice] ? D.defaultVoice : (VOICE_KEYS[0] || "plain");
  const TOPICS = Array.isArray(D.topics) ? D.topics : [];
  const PERSONALITY_VOICE = D.voiceByPersonality && typeof D.voiceByPersonality === "object" ? D.voiceByPersonality : {};
  const BEHAVIOR_RULES = Array.isArray(D.voiceByBehavior) ? D.voiceByBehavior : [];
  const SUFFIX = D.relationSuffix && typeof D.relationSuffix === "object" ? D.relationSuffix : {};

  function weightedPick(rng, list) {
    if (!Array.isArray(list) || !list.length) return null;
    const total = list.reduce((sum, entry) => sum + Math.max(0, Number(entry.weight) || 1), 0);
    if (total <= 0) return list[0];
    let roll = rng.next() * total;
    for (const entry of list) {
      roll -= Math.max(0, Number(entry.weight) || 1);
      if (roll < 0) return entry;
    }
    return list[list.length - 1];
  }

  function pickLine(rng, voice, topic) {
    const voiceDef = VOICES[voice] || VOICES[DEFAULT_VOICE];
    const pool = voiceDef && voiceDef.lines && Array.isArray(voiceDef.lines[topic])
      ? voiceDef.lines[topic]
      : (VOICES[DEFAULT_VOICE] && VOICES[DEFAULT_VOICE].lines && VOICES[DEFAULT_VOICE].lines[topic]) || [];
    const entry = weightedPick(rng, pool.map((line) => typeof line === "string" ? { text: line, weight: 1 } : line));
    return entry ? text(entry.text) : "";
  }

  function bandFor(value) {
    if (value <= -31) return "hostile";
    if (value <= 0) return "unfriendly";
    if (value <= 40) return "neutral";
    if (value <= 60) return "friendly";
    return "devoted";
  }

  const BAND_LABEL = {
    hostile: "Hostile", unfriendly: "Unfriendly", neutral: "Neutral",
    friendly: "Friendly", devoted: "Devoted"
  };

  function voiceFor(npc, rng) {
    const explicit = text(npc && npc.voice);
    if (explicit && VOICES[explicit]) return explicit;
    const id = npc && npc.personality && text(npc.personality.id);
    if (id && VOICES[PERSONALITY_VOICE[id]]) return PERSONALITY_VOICE[id];
    const behavior = npc && npc.behavior && typeof npc.behavior === "object" ? npc.behavior : null;
    if (behavior) {
      const matches = BEHAVIOR_RULES.filter((rule) => {
        const value = Number(behavior[rule.axis]);
        if (!Number.isFinite(value)) return false;
        if (rule.min !== undefined && value < Number(rule.min)) return false;
        if (rule.max !== undefined && value > Number(rule.max)) return false;
        return VOICES[rule.voice];
      });
      const picked = weightedPick(rng, matches);
      if (picked) return picked.voice;
    }
    return DEFAULT_VOICE;
  }

  function sanitizeNpc(raw) {
    if (!raw || typeof raw !== "object" || !text(raw.id)) return null;
    const relation = raw.relation && typeof raw.relation === "object"
      ? { value: clamp(int(raw.relation.value, 0), -100, 100), type: text(raw.relation.type) || "neutral" }
      : { value: 0, type: "neutral" };
    return {
      id: text(raw.id),
      name: text(raw.name) || text(raw.id),
      title: text(raw.title),
      role: text(raw.role),
      level: Math.max(1, int(raw.level, 1)),
      personality: raw.personality && typeof raw.personality === "object"
        ? { id: text(raw.personality.id), name: text(raw.personality.name) }
        : null,
      behavior: raw.behavior && typeof raw.behavior === "object" ? { ...raw.behavior } : null,
      voice: text(raw.voice),
      greeting: text(raw.greeting),
      customTopics: Array.isArray(raw.customTopics) ? raw.customTopics.map((topic) => ({
        key: text(topic.key),
        label: text(topic.label),
        text: text(topic.text),
        quest: text(topic.quest)
      })).filter((topic) => topic.key && topic.label) : [],
      allowAttack: raw.allowAttack !== false,
      townId: text(raw.townId),
      place: text(raw.place),
      relation
    };
  }

  function createDialogueModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.dialogue;   // never cache: load() replaces state

    const defaults = () => ({
      active: false,
      npc: null,
      voice: DEFAULT_VOICE,
      topic: "",
      line: "",
      options: [],
      history: [],
      startedAtTick: null,
      updatedAtTick: null
    });

    const normalize = () => {
      const s = engine.slice("dialogue", defaults());
      s.active = s.active === true && !!s.npc;
      if (!s.active) s.npc = null;
      if (!Array.isArray(s.options)) s.options = [];
      if (!Array.isArray(s.history)) s.history = [];
      if (typeof s.voice !== "string" || !VOICES[s.voice]) s.voice = DEFAULT_VOICE;
      if (typeof s.topic !== "string") s.topic = "";
      if (typeof s.line !== "string") s.line = "";
      if (!Number.isFinite(Number(s.startedAtTick))) s.startedAtTick = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const playerName = () => {
      const mc = engine.state.modules.mainCharacter;
      const name = mc && mc.character && typeof mc.character.name === "string" ? mc.character.name.trim() : "";
      return name || "friend";
    };

    const fill = (line, npc) => String(line || "")
      .replace(/\{name\}/g, playerName())
      .replace(/\{npc\}/g, npc.name || "friend")
      .replace(/\{place\}/g, npc.place || "here")
      .replace(/\{title\}/g, npc.title || npc.role || "stranger");

    const suffixFor = (band) => {
      const pool = Array.isArray(SUFFIX[band]) ? SUFFIX[band] : [];
      const entry = weightedPick(engine.rng, pool.map((line) => ({ text: line, weight: 1 })));
      return entry ? entry.text : "";
    };

    const optionsFor = (npc) => {
      const options = [];
      for (const topic of npc.customTopics) {
        options.push({ key: `custom:${topic.key}`, label: topic.label, kind: "custom", topicKey: topic.key, quest: topic.quest });
      }
      for (const topic of TOPICS) {
        options.push({
          key: `topic:${topic.key}`, label: topic.label, kind: "topic",
          topicKey: topic.key, relationDelta: int(topic.relationDelta, 0)
        });
      }
      options.push({ key: "trade", label: "Trade", kind: "trade" });
      if (npc.allowAttack) options.push({ key: "attack", label: "Attack", kind: "attack" });
      options.push({ key: "leave", label: "Leave", kind: "leave" });
      return options;
    };

    const view = (s = normalize()) => {
      if (!s.active || !s.npc) return null;
      const band = bandFor(s.npc.relation.value);
      return {
        active: true,
        npc: { ...s.npc, relation: { ...s.npc.relation } },
        voice: s.voice,
        voiceLabel: (VOICES[s.voice] && VOICES[s.voice].label) || s.voice,
        topic: s.topic,
        line: s.line,
        options: s.options.map((option) => ({ key: option.key, label: option.label, kind: option.kind, quest: option.quest || "" })),
        relation: { value: s.npc.relation.value, band, label: BAND_LABEL[band] },
        history: s.history.slice(-12)
      };
    };

    const start = (rawNpc, depth = 0) => {
      const npc = sanitizeNpc(rawNpc);
      if (!npc) return null;
      const s = normalize();
      const voice = voiceFor(npc, engine.rng);
      const band = bandFor(npc.relation.value);
      const base = npc.greeting ? fill(npc.greeting, npc) : fill(pickLine(engine.rng, voice, "greeting"), npc);
      const suffix = !npc.greeting && band !== "neutral" ? suffixFor(band) : "";
      s.active = true;
      s.npc = npc;
      s.voice = voice;
      s.topic = "greeting";
      s.line = suffix ? `${base} ${suffix}` : base;
      s.options = optionsFor(npc);
      s.history = [{ topic: "greeting", line: s.line }];
      s.startedAtTick = engine.now.tick;
      s.updatedAtTick = engine.now.tick;

      const publicView = view(s);
      engine.fire({
        type: "dialogue:started",
        text: `${npc.name}: ${s.line}`,
        data: publicView
      }, depth);
      engine.fire({
        type: "dialogue:talked",
        text: `You speak with ${npc.name}.`,
        data: { npcId: npc.id, townId: npc.townId, name: npc.name }
      }, depth + 1);
      return publicView;
    };

    const choose = (optionKey, depth = 0) => {
      const s = normalize();
      if (!s.active || !s.npc) return null;
      const key = text(optionKey);
      const option = s.options.find((entry) => entry.key === key);
      if (!option) return null;

      if (option.kind === "leave") {
        mod.end(depth);
        return { action: "leave", view: null };
      }
      if (option.kind === "trade" || option.kind === "attack") {
        return { action: option.kind, view: view(s), npc: { ...s.npc } };
      }

      let line = "";
      let quest = "";
      if (option.kind === "custom") {
        const topic = s.npc.customTopics.find((entry) => entry.key === option.topicKey);
        if (!topic) return null;
        line = fill(topic.text, s.npc);
        quest = topic.quest;
      } else {
        const topic = TOPICS.find((entry) => entry.key === option.topicKey);
        if (!topic) return null;
        const base = fill(pickLine(engine.rng, s.voice, topic.key), s.npc);
        const band = bandFor(s.npc.relation.value);
        const suffix = band !== "neutral" ? suffixFor(band) : "";
        line = suffix ? `${base} ${suffix}` : base;
        const delta = int(option.relationDelta, 0);
        if (delta) {
          const before = s.npc.relation.value;
          s.npc.relation.value = clamp(before + delta, -100, 100);
          engine.fire({
            type: "dialogue:relation",
            text: `${s.npc.name}'s opinion shifts.`,
            data: { id: s.npc.id, townId: s.npc.townId, delta, value: s.npc.relation.value, before }
          }, depth + 1);
        }
      }

      s.topic = option.kind === "custom" ? `custom:${option.topicKey}` : option.topicKey;
      s.line = line;
      s.history.push({ topic: s.topic, line });
      if (s.history.length > 20) s.history = s.history.slice(-20);
      s.updatedAtTick = engine.now.tick;
      const publicView = view(s);
      engine.fire({
        type: "dialogue:topic",
        text: `${s.npc.name}: ${line}`,
        data: { ...publicView, questId: quest }
      }, depth);
      return { action: null, view: publicView, questId: quest };
    };

    const end = (depth = 0) => {
      const s = normalize();
      if (!s.active) return null;
      const npcId = s.npc ? s.npc.id : "";
      s.active = false;
      s.npc = null;
      s.topic = "";
      s.line = "";
      s.options = [];
      s.history = [];
      s.startedAtTick = null;
      engine.fire({ type: "dialogue:ended", text: "You end the conversation.", data: { npcId } }, depth);
      return true;
    };

    const mod = {
      name: "dialogue", depends: [],

      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:dialogue:start", (e) => mod.start(e.data && e.data.npc, e.depth + 1));
        engine.on("event:dialogue:choose", (e) => mod.choose(e.data && e.data.option, e.depth + 1));
        engine.on("event:dialogue:end", (e) => mod.end(e.depth + 1));
      },

      onLoad(eng) {
        engine = eng;
        normalize();
      },

      start,
      choose,
      end,
      current: () => view(),
      voiceFor: (npc) => voiceFor(sanitizeNpc(npc), engine.rng),

      status() {
        const s = normalize();
        return {
          active: s.active,
          npc: s.npc ? { ...s.npc } : null,
          voice: s.voice,
          topic: s.topic,
          line: s.line,
          options: s.options.map((option) => ({ ...option })),
          history: s.history.slice()
        };
      }
    };

    return mod;
  }

  global.createDialogueModule = createDialogueModule;
})(typeof window !== "undefined" ? window : globalThis);
