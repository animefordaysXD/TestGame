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
  const num = (value, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  const VOICES = D.voices;
  const VOICE_KEYS = Object.keys(VOICES);
  const DEFAULT_VOICE = VOICES[D.defaultVoice] ? D.defaultVoice : (VOICE_KEYS[0] || "plain");
  const TOPICS = Array.isArray(D.topics) ? D.topics : [];
  const PERSONALITY_VOICE = D.voiceByPersonality && typeof D.voiceByPersonality === "object" ? D.voiceByPersonality : {};
  const BEHAVIOR_RULES = Array.isArray(D.voiceByBehavior) ? D.voiceByBehavior : [];
  const SUFFIX = D.relationSuffix && typeof D.relationSuffix === "object" ? D.relationSuffix : {};
  const TOPIC_FALLBACK = D.topicFallback && typeof D.topicFallback === "object" ? D.topicFallback : {};
  const TOPIC_LIMIT = 18;
  const SETTINGS = D.settings && typeof D.settings === "object" ? D.settings : {};
  const SPECIAL = D.specialActions && typeof D.specialActions === "object" ? D.specialActions : {};
  const MAX_SOCIAL = Math.max(1, Math.round(Number(SETTINGS.maxSocialActions) || 5));
  const MAX_DAILY = Math.max(1, Math.round(Number(SETTINGS.maxDailySocialActions) || 8));
  const MAX_TOPIC = Math.max(1, Math.round(Number(SETTINGS.maxSameTopicPerConversation) || 2));
  const MAX_TOPIC_DAY = Math.max(1, Math.round(Number(SETTINGS.maxSameTopicPerDay) || 3));
  const DIMINISH = Array.isArray(SETTINGS.diminishingReturns) && SETTINGS.diminishingReturns.length ? SETTINGS.diminishingReturns.map((value) => Number(value) || 0) : [1, 0.5, 0.2];
  const quote = (line) => {
    const value = text(line);
    if (!value) return "";
    return value.startsWith('"') && value.endsWith('"') ? value : `"${value}"`;
  };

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
    let pool = voiceDef && voiceDef.lines && Array.isArray(voiceDef.lines[topic])
      ? voiceDef.lines[topic]
      : (VOICES[DEFAULT_VOICE] && VOICES[DEFAULT_VOICE].lines && VOICES[DEFAULT_VOICE].lines[topic]) || [];
    if (!pool.length && Array.isArray(TOPIC_FALLBACK[topic])) pool = TOPIC_FALLBACK[topic];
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
    const weights = raw.behaviorWeights && typeof raw.behaviorWeights === "object" ? { ...raw.behaviorWeights } : {};
    return {
      id: text(raw.id),
      name: text(raw.name) || text(raw.id),
      title: text(raw.title),
      role: text(raw.role),
      occupation: text(raw.occupation) || text(raw.role),
      level: Math.max(1, int(raw.level, 1)),
      personality: raw.personality && typeof raw.personality === "object"
        ? { id: text(raw.personality.id), name: text(raw.personality.name) }
        : null,
      behavior: raw.behavior && typeof raw.behavior === "object" ? { ...raw.behavior } : null,
      behaviorWeights: weights,
      archetypeLabel: text(raw.archetypeLabel),
      voice: text(raw.voice),
      greeting: text(raw.greeting),
      customTopics: Array.isArray(raw.customTopics) ? raw.customTopics.map((topic) => ({
        key: text(topic.key),
        label: text(topic.label),
        text: text(topic.text),
        quest: text(topic.quest)
      })).filter((topic) => topic.key && topic.label) : [],
      allowAttack: raw.allowAttack !== false,
      allowTrade: raw.allowTrade !== false,
      ledgerEligible: raw.ledgerEligible === true,
      ledgerRecorded: raw.ledgerRecorded === true,
      recruitEligible: raw.recruitEligible === true,
      recruitReason: text(raw.recruitReason),
      named: raw.named === true,
      townId: text(raw.townId),
      place: text(raw.place),
      siteKey: text(raw.siteKey),
      factions: Array.isArray(raw.factions) ? raw.factions.map((faction) => ({
        key: text(faction.key), label: text(faction.label), value: int(faction.value, 0)
      })).filter((faction) => faction.key) : [],
      activity: raw.activity && typeof raw.activity === "object" ? { ...raw.activity } : null,
      busy: raw.busy === true,
      injured: raw.injured === true,
      hostile: raw.hostile === true || relation.value <= -31,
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
      socialLeft: MAX_SOCIAL,
      socialUsed: 0,
      topicCounts: {},
      npcUsage: { day: "", npcs: {} },
      lastOutcome: null,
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
      if (!Number.isFinite(Number(s.socialLeft))) s.socialLeft = MAX_SOCIAL;
      if (!Number.isFinite(Number(s.socialUsed))) s.socialUsed = 0;
      if (!s.topicCounts || typeof s.topicCounts !== "object" || Array.isArray(s.topicCounts)) s.topicCounts = {};
      if (!s.npcUsage || typeof s.npcUsage !== "object" || Array.isArray(s.npcUsage)) s.npcUsage = { day: "", npcs: {} };
      if (!s.npcUsage.npcs || typeof s.npcUsage.npcs !== "object") s.npcUsage.npcs = {};
      if (!s.lastOutcome || typeof s.lastOutcome !== "object") s.lastOutcome = null;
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
      .replace(/\{title\}/g, npc.title || npc.role || "stranger")
      .replace(/\{activity\}/g, (npc.activity && npc.activity.activity) || "going about their business")
      .replace(/\{faction\}/g, (npc.factions[0] && npc.factions[0].label) || "no faction");

    const suffixFor = (band) => {
      const pool = Array.isArray(SUFFIX[band]) ? SUFFIX[band] : [];
      const entry = weightedPick(engine.rng, pool.map((line) => ({ text: line, weight: 1 })));
      return entry ? entry.text : "";
    };

    const weightOf = (npc, key) => {
      const value = Number(npc.behaviorWeights && npc.behaviorWeights[key]);
      return Number.isFinite(value) ? value : 0;
    };

    const topicWeight = (npc, topic) => {
      const list = Array.isArray(topic.archetypes) ? topic.archetypes : [];
      if (!list.length) return 1;
      return list.reduce((max, key) => Math.max(max, weightOf(npc, key)), 0);
    };

    const roleMatches = (npc, topic) => {
      if (!Array.isArray(topic.roles) || !topic.roles.length) return true;
      const role = `${npc.role} ${npc.title} ${npc.occupation}`.toLowerCase();
      return topic.roles.some((entry) => role.includes(String(entry).toLowerCase()));
    };

    const topicCost = (topic) => (int(topic.relationDelta, 0) || topic.revealHidden === true || ["intimidate", "provoke"].includes(topic.key)) ? 1 : 0;

    const dailyUsage = (npc) => {
      const s = normalize();
      const today = engine.now.date;
      if (s.npcUsage.day !== today) {
        s.npcUsage = { day: today, npcs: {} };
      }
      if (!s.npcUsage.npcs[npc.id] || typeof s.npcUsage.npcs[npc.id] !== "object") {
        s.npcUsage.npcs[npc.id] = { actions: 0, topics: {} };
      }
      return s.npcUsage.npcs[npc.id];
    };

    const topicStatus = (npc, topic) => {
      if (!roleMatches(npc, topic)) return { allowed: false, code: "role", reason: "They are not the right kind of person for that." };
      const threshold = topic.minWeight !== undefined ? Number(topic.minWeight) : 0;
      if (topicWeight(npc, topic) < threshold) return { allowed: false, code: "weight", reason: "You do not know each other well enough for that." };
      if (topic.relationMin !== undefined && npc.relation.value < Number(topic.relationMin)) return { allowed: false, code: "relation", reason: "Your relationship is not close enough for that." };
      if (topic.relationMax !== undefined && npc.relation.value > Number(topic.relationMax)) return { allowed: false, code: "relation", reason: "Your relationship is too close for that." };
      const activities = `${npc.activity && npc.activity.activity ? npc.activity.activity : ""}`.toLowerCase();
      const sleeping = /sleep|rest|closed|asleep|off duty/.test(activities);
      const urgent = ["challenge", "intimidate", "threaten", "negotiate", "probe"].includes(topic.key);
      if ((npc.busy || sleeping) && !urgent) return { allowed: false, code: "busy", reason: "They are busy right now." };
      if (npc.hostile && !["challenge", "intimidate", "threaten", "negotiate"].includes(topic.key)) return { allowed: false, code: "hostile", reason: "They will not discuss that while hostile." };
      const s = normalize();
      if ((s.topicCounts[topic.key] || 0) >= MAX_TOPIC) return { allowed: false, code: "topic_limit", reason: "They have discussed that enough in this conversation." };
      const used = dailyUsage(npc);
      if ((used.topics[topic.key] || 0) >= MAX_TOPIC_DAY) return { allowed: false, code: "daily_topic", reason: "They have discussed that enough today." };
      if (topicCost(topic) > 0 && s.socialLeft <= 0) return { allowed: false, code: "social", reason: "They have no patience left for a meaningful request today." };
      if (topicCost(topic) > 0 && used.actions >= MAX_DAILY) return { allowed: false, code: "daily_social", reason: "They are done with meaningful conversation today." };
      return { allowed: true, code: "", reason: "" };
    };

    const topicAllowed = (npc, topic) => topicStatus(npc, topic).allowed;

    const blockedFor = (npc, s = normalize()) => {
      const reasons = [];
      for (const topic of TOPICS) {
        const status = topicStatus(npc, topic);
        if (status.allowed) continue;
        if (!["busy", "hostile", "topic_limit", "daily_topic", "social", "daily_social"].includes(status.code)) continue;
        if (!roleMatches(npc, topic)) continue;
        const threshold = topic.minWeight !== undefined ? Number(topic.minWeight) : 0;
        if (topicWeight(npc, topic) < threshold) continue;
        if (topic.relationMin !== undefined && npc.relation.value < Number(topic.relationMin)) continue;
        if (topic.relationMax !== undefined && npc.relation.value > Number(topic.relationMax)) continue;
        reasons.push({ key: `topic:${topic.key}`, label: topic.label, reason: status.reason, code: status.code });
        if (reasons.length >= 4) break;
      }
      return reasons;
    };

    const optionsFor = (npc, s = normalize()) => {
      const options = [];
      for (const topic of npc.customTopics) {
        options.push({ key: `custom:${topic.key}`, label: topic.label, kind: "custom", topicKey: topic.key, quest: topic.quest });
      }
      const eligible = TOPICS.filter((topic) => topicAllowed(npc, topic))
        .map((topic) => ({ topic, weight: topicWeight(npc, topic) }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, TOPIC_LIMIT);
      for (const entry of eligible) {
        const topic = entry.topic;
        options.push({
          key: `topic:${topic.key}`, label: topic.label, kind: "topic",
          topicKey: topic.key, relationDelta: int(topic.relationDelta, 0),
          revealHidden: topic.revealHidden === true, socialCost: topicCost(topic)
        });
      }
      if (npc.ledgerEligible && !npc.ledgerRecorded) options.push({ key: "ledger", label: "Write down name in ledger", kind: "ledger" });
      if (npc.recruitEligible) options.push({ key: "recruit", label: "Ask to join", kind: "recruit" });
      if (npc.allowTrade !== false && !npc.hostile) options.push({ key: "trade", label: "Trade", kind: "trade" });
      if (npc.allowAttack && !npc.hostile) options.push({ key: "attack", label: "Attack", kind: "attack" });
      if (npc.hostile) options.push({ key: "attack", label: "Attack", kind: "attack" });
      options.push({ key: "leave", label: "Leave", kind: "leave" });
      return options;
    };

    const relationDeltaFor = (npc, topic) => {
      const base = int(topic.relationDelta, 0);
      if (!base) return 0;
      const friendly = weightOf(npc, "friendly");
      const charismatic = weightOf(npc, "charismatic");
      const aggressive = weightOf(npc, "aggressive");
      const cautious = weightOf(npc, "cautious");
      const greedy = weightOf(npc, "greedy");
      const noble = weightOf(npc, "noble");
      const compassionate = weightOf(npc, "compassionate");
      let factor = 1;
      if (topic.key === "compliment") factor += (friendly + charismatic) * 0.6 - aggressive * 0.5 - cautious * 0.2;
      else if (topic.key === "threaten" || topic.key === "intimidate" || topic.key === "provoke" || topic.key === "challenge") {
        factor += aggressive * 0.7 - cautious * 0.2;
      } else if (topic.key === "offer_money" || topic.key === "bribe" || topic.key === "negotiate") {
        factor += greedy * 0.8 - noble * 0.4 - compassionate * 0.2;
      } else if (topic.key === "reassure" || topic.key === "trust") factor += compassionate * 0.5 + friendly * 0.3;
      else if (topic.key === "honor" || topic.key === "politics") factor += noble * 0.5 - aggressive * 0.2;
      return Math.round(base * Math.max(0.1, factor));
    };

    const playerCharacter = () => {
      const mc = engine.state.modules.mainCharacter;
      return mc && mc.character ? mc.character : null;
    };

    const applyRelation = (npc, delta, depth) => {
      const amount = int(delta, 0);
      if (!amount) return 0;
      const before = npc.relation.value;
      npc.relation.value = clamp(before + amount, -100, 100);
      engine.fire({
        type: "dialogue:relation",
        text: `${npc.name}'s opinion shifts.`,
        data: { id: npc.id, townId: npc.townId, delta: amount, value: npc.relation.value, before }
      }, depth);
      return amount;
    };

    const useSocial = (npc, topic) => {
      const s = normalize();
      const used = dailyUsage(npc);
      s.topicCounts[topic.key] = (s.topicCounts[topic.key] || 0) + 1;
      used.topics[topic.key] = (used.topics[topic.key] || 0) + 1;
      if (topicCost(topic) > 0) {
        s.socialLeft = Math.max(0, s.socialLeft - 1);
        s.socialUsed += 1;
        used.actions += 1;
      }
      return { repeat: s.topicCounts[topic.key] - 1, left: s.socialLeft };
    };

    // The AI conversation panel uses the same per-NPC daily social budget as the
    // deterministic dialogue, so switching between the two cannot bypass patience.
    const socialStatus = (npcId) => {
      const id = text(npcId);
      if (!id) return { ok: false, npcId: "", used: 0, max: MAX_DAILY, left: 0, day: engine.now.date };
      const usage = dailyUsage({ id });
      const used = Math.max(0, int(usage.actions, 0));
      return { ok: true, npcId: id, used, max: MAX_DAILY, left: Math.max(0, MAX_DAILY - used), day: engine.now.date };
    };

    const consumeSocial = (npcId, amount = 1, reason = "", depth = 0) => {
      const id = text(npcId);
      if (!id) return { ok: false, npcId: "", used: 0, max: MAX_DAILY, left: 0, reason: "missing_npc" };
      const s = normalize();
      const usage = dailyUsage({ id });
      const used = Math.max(0, int(usage.actions, 0));
      const cost = clamp(Math.round(Number(amount) || 1), 0, MAX_DAILY);
      if (used >= MAX_DAILY) {
        return { ok: false, npcId: id, used, max: MAX_DAILY, left: 0, reason: "daily" };
      }
      usage.actions = Math.min(MAX_DAILY, used + cost);
      if (s.active && s.npc && s.npc.id === id) {
        s.socialLeft = Math.max(0, s.socialLeft - cost);
        s.socialUsed = Math.max(0, int(s.socialUsed, 0) + cost);
      }
      s.updatedAtTick = engine.now.tick;
      const left = Math.max(0, MAX_DAILY - usage.actions);
      engine.fire({
        type: "dialogue:socialUsed",
        text: "",
        data: { npcId: id, used: usage.actions, max: MAX_DAILY, left, amount: cost, reason }
      }, depth + 1);
      return { ok: true, npcId: id, used: usage.actions, max: MAX_DAILY, left, amount: cost, reason };
    };

    const diminishingFactor = (repeat) => {
      const index = Math.max(0, int(repeat, 0));
      return DIMINISH[index] !== undefined ? DIMINISH[index] : DIMINISH[DIMINISH.length - 1];
    };

    const townLike = (npc) => /greywatch_|village|market|castle|temple|tavern|broken_wheel|forge|guild|docks|backstreets/.test(text(npc.siteKey || npc.place));

    const intimidationResult = (npc) => {
      const tuning = SPECIAL.intimidate || {};
      const player = playerCharacter();
      const stats = player && player.stats ? player.stats : {};
      const rep = player && player.hiddenStats ? Number(player.hiddenStats.reputation) || 0 : 0;
      const str = Number(stats.str) || 5;
      const cha = Number(stats.cha) || 5;
      const aggressive = weightOf(npc, "aggressive");
      const noble = weightOf(npc, "noble");
      const cowardly = weightOf(npc, "cowardly");
      const cautious = weightOf(npc, "cautious");
      const score = str * num(tuning.strWeight, 2) + cha * num(tuning.charismaWeight, 1.5) + rep * num(tuning.reputationWeight, 0.25);
      const resistance = aggressive * 35 * num(tuning.aggressionResistance, 0.35) + noble * 20 * num(tuning.nobleResistance, 0.2) + cautious * 8;
      const chance = clamp(num(tuning.baseChancePercent, 45) + score - resistance + cowardly * 25 * num(tuning.cowardlyBonus, 0.25), 5, 92);
      const roll = engine.rng.next() * 100;
      let outcome = "resists", delta = -3;
      if (roll < chance * 0.30) { outcome = "backs_down"; delta = -1; }
      else if (roll < chance * 0.62) { outcome = "intimidated"; delta = -2; }
      else if (roll < chance) { outcome = "fearful"; delta = -4; }
      else if (roll > 90 && aggressive + noble > 0.9) { outcome = "hostile"; delta = -20; }
      return { outcome, chance: Math.round(chance), roll: Math.round(roll), delta, target: npc.name };
    };

    const provocationResult = (npc) => {
      const tuning = SPECIAL.provoke || {};
      const aggressive = weightOf(npc, "aggressive");
      const cowardly = weightOf(npc, "cowardly");
      const noble = weightOf(npc, "noble");
      const relation = npc.relation.value;
      const reputation = (() => {
        const player = playerCharacter();
        return player && player.hiddenStats ? Number(player.hiddenStats.reputation) || 0 : 0;
      })();
      const chance = clamp(num(tuning.baseAttackPercent, 30) + aggressive * 55 * num(tuning.aggressionWeight, 0.55)
        - cowardly * 25 * num(tuning.cowardlyReduction, 0.25) + noble * 10 * num(tuning.nobleBonus, 0.1)
        + (townLike(npc) ? num(tuning.townAttackBonus, 10) : 0)
        + (relation <= -31 ? 20 : 0) - reputation * 0.1, 0, 92);
      const roll = engine.rng.next() * 100;
      const attacked = roll < chance;
      const delta = -Math.max(1, int(tuning.relationshipPenalty, 6));
      return { attacked, chance: Math.round(chance), roll: Math.round(roll), delta, reputationPenalty: int(tuning.reputationPenalty, 2) };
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
        options: s.options.map((option) => ({
          key: option.key, label: option.label, kind: option.kind, quest: option.quest || "",
          socialCost: int(option.socialCost, 0), relationDelta: int(option.relationDelta, 0),
          revealHidden: option.revealHidden === true
        })),
        relation: { value: s.npc.relation.value, band, label: BAND_LABEL[band] },
        activity: s.npc.activity ? { ...s.npc.activity } : null,
        factions: s.npc.factions.map((faction) => ({ ...faction })),
        socialLeft: s.socialLeft,
        socialMax: MAX_SOCIAL,
        socialUsed: s.socialUsed,
        willingness: s.socialLeft <= 0 ? "done" : s.socialLeft <= 2 ? "guarded" : "open",
        willingnessLabel: s.socialLeft <= 0 ? "Done for now" : s.socialLeft <= 2 ? "Guarded" : "Open",
        blocked: blockedFor(s.npc, s),
        resetNote: "Patience resets on the next game day.",
        lastOutcome: s.lastOutcome ? { ...s.lastOutcome } : null,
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
      const usage = dailyUsage(npc);
      const relationCap = npc.relation.value <= -31 ? Math.max(1, int(SETTINGS.hostileSocialLimit, 1))
        : npc.relation.value < 10 ? Math.max(1, MAX_SOCIAL - int(SETTINGS.lowRelationSocialPenalty, 2)) : MAX_SOCIAL;
      s.active = true;
      s.npc = npc;
      s.voice = voice;
      s.topic = "greeting";
      s.line = quote(suffix ? `${base} ${suffix}` : base);
      s.socialLeft = Math.max(0, relationCap - Math.max(0, int(usage.actions, 0)));
      s.socialUsed = Math.max(0, int(usage.actions, 0));
      s.topicCounts = {};
      s.lastOutcome = null;
      s.options = optionsFor(npc, s);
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
      if (option.kind === "trade" || option.kind === "attack" || option.kind === "ledger" || option.kind === "recruit") {
        return { action: option.kind, view: view(s), npc: { ...s.npc } };
      }

      let line = "";
      let quest = "";
      let action = null;
      let outcome = null;
      if (option.kind === "custom") {
        const topic = s.npc.customTopics.find((entry) => entry.key === option.topicKey);
        if (!topic) return null;
        line = fill(topic.text, s.npc);
        quest = topic.quest;
      } else {
        const topic = TOPICS.find((entry) => entry.key === option.topicKey);
        if (!topic) return null;
        const usage = useSocial(s.npc, topic);
        if (topic.key === "intimidate") {
          outcome = intimidationResult(s.npc);
          applyRelation(s.npc, outcome.delta, depth + 1);
          line = outcome.outcome === "backs_down" ? '"Fine. Ask what you need."'
            : outcome.outcome === "intimidated" ? '"No trouble here. None at all."'
              : outcome.outcome === "fearful" ? '"I will do as you say. Just do not..."'
                : outcome.outcome === "hostile" ? '"Draw, then."' : '"You do not frighten me."';
          engine.fire({
            type: "dialogue:intimidated",
            text: "",
            data: { npcId: s.npc.id, npcName: s.npc.name, ...outcome }
          }, depth + 1);
          if (outcome.outcome === "hostile") action = "attack";
        } else if (topic.key === "provoke") {
          outcome = provocationResult(s.npc);
          applyRelation(s.npc, outcome.delta, depth + 1);
          engine.fire({
            type: "mainCharacter:adjustReputation",
            data: { amount: -outcome.reputationPenalty, reason: "provoked " + s.npc.name }
          }, depth + 1);
          const factionDeltas = s.npc.factions.map((faction) => ({ key: faction.key, amount: -1 }));
          if (townLike(s.npc) && !factionDeltas.some((entry) => entry.key === "town")) factionDeltas.push({ key: "town", amount: -1 });
          engine.fire({
            type: "dialogue:outcome",
            text: "",
            data: {
              npcId: s.npc.id, npcName: s.npc.name, topic: topic.key, delta: outcome.delta,
              factionDeltas, siteKey: s.npc.siteKey, locationDelta: townLike(s.npc) ? -1 : 0
            }
          }, depth + 1);
          line = outcome.attacked ? '"That does it. Draw your steel!"' : '"Get out of my sight before I change my mind."';
          if (outcome.attacked) action = "attack";
          engine.fire({
            type: "dialogue:provoked",
            text: "",
            data: { npcId: s.npc.id, npcName: s.npc.name, ...outcome }
          }, depth + 1);
        } else {
          const base = fill(pickLine(engine.rng, s.voice, topic.key), s.npc);
          const band = bandFor(s.npc.relation.value);
          const suffix = band !== "neutral" ? suffixFor(band) : "";
          line = suffix ? base + " " + suffix : base;
          const delta = Math.round(relationDeltaFor(s.npc, topic) * diminishingFactor(usage.repeat));
          applyRelation(s.npc, delta, depth + 1);
          const factionDeltas = Array.isArray(topic.factionDeltas) ? topic.factionDeltas : [];
          engine.fire({
            type: "dialogue:outcome",
            text: "",
            data: {
              npcId: s.npc.id, npcName: s.npc.name, topic: topic.key, delta,
              factionDeltas, siteKey: s.npc.siteKey
            }
          }, depth + 1);
          if (topic.revealHidden === true) {
            engine.fire({
              type: "factions:probe",
              text: "",
              data: { id: s.npc.id, name: s.npc.name, topic: topic.key }
            }, depth + 1);
          }
          if (s.socialLeft <= 0) line = line + ' "That is all I have to say on it."';
        }
      }

      s.topic = option.kind === "custom" ? `custom:${option.topicKey}` : option.topicKey;
      s.line = quote(line);
      s.options = optionsFor(s.npc, s);
      s.history.push({ topic: s.topic, line });
      if (s.history.length > 20) s.history = s.history.slice(-20);
      s.lastOutcome = outcome ? { topic: option.topicKey, ...outcome } : { topic: option.topicKey };
      s.updatedAtTick = engine.now.tick;
      const publicView = view(s);
      engine.fire({
        type: "dialogue:topic",
        text: `${s.npc.name}: ${s.line}`,
        data: { ...publicView, questId: quest }
      }, depth);
      if (action === "attack") {
        return { action: "attack", view: publicView, npc: { ...s.npc }, provoked: true, outcome };
      }
      return { action: null, view: publicView, questId: quest, outcome };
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
        engine.on("event:character:tempCleared", (e) => {
          const s = normalize();
          const ids = (e.data && e.data.ids) || [];
          for (const id of ids) delete s.npcUsage.npcs[String(id)];
          s.updatedAtTick = engine.now.tick;
        });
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
      socialStatus,
      consumeSocial,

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
