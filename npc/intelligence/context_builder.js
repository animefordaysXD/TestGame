/* NPC intelligence - context builder v0.1
 *
 * Builds the smallest useful in-character context for one conversation: the card facts,
 * retrieved memories, recent history and an evidence index. Stronger models get more
 * history/memories and may use structured output; small models get a short plain contract.
 * No game state is sent wholesale and nothing here writes state.
 */
(function (global) {
  "use strict";

  const Capabilities = (typeof module !== "undefined" && module.exports)
    ? require("./capabilities.js")
    : global.NpcCapabilities;
  const Memory = (typeof module !== "undefined" && module.exports)
    ? require("./memory_manager.js")
    : global.NpcMemory;
  const Cards = global.NpcCharacterCards || null;

  function text(value, max = 600) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, max);
  }

  function copy(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function cardFacts(card) {
    if (!card) return {};
    return {
      name: card.name,
      role: card.role && card.role.value,
      occupation: card.occupation && card.occupation.value,
      background: card.background && card.background.value,
      archetype: card.personality && card.personality.archetype && card.personality.archetype.value,
      traits: (card.personality && card.personality.traits || []).map((entry) => entry.value),
      behavior: card.personality && card.personality.behavior || {},
      values: (card.personality && card.personality.values || []).map((entry) => entry.value),
      speechStyle: card.personality && card.personality.speech_style && card.personality.speech_style.value,
      motivations: (card.personality && card.personality.motivations || []).map((entry) => entry.value),
      behaviorRules: (card.personality && card.personality.behavior_rules || []).map((entry) => entry.value),
      inferredTraits: (card.inferred_traits || []).map((entry) => entry.value),
      level: card.facts && card.facts.level,
      relation: card.facts && card.facts.relation,
      location: card.facts && card.facts.location && card.facts.location.value,
      factions: (card.facts && card.facts.factions || []).map((entry) => entry.value),
      greeting: card.voice && card.voice.greeting && card.voice.greeting.value,
      knownTopics: (card.voice && card.voice.known_topics || []).map((entry) => entry.value),
      history: (card.history || []).map((entry) => entry.summary),
      sampleLines: (card.voice && card.voice.sample_lines || []).map((entry) => entry.value)
    };
  }

  function evidenceIndex(card, memory, retrieved) {
    const index = {};
    if (card) {
      const facts = cardFacts(card);
      index["card:name"] = `Name: ${facts.name}`;
      index["card:role"] = `Role: ${facts.role || "unknown"}`;
      index["card:background"] = `Background: ${facts.background || "not established"}`;
      index["card:traits"] = `Established traits: ${facts.traits.join(", ") || "none"}`;
      index["card:behavior"] = `Behavior: ${Object.entries(facts.behavior).map(([key, value]) => `${key} ${value}`).join(", ")}`;
      index["card:relation"] = `Relationship: ${facts.relation ? `${facts.relation.band} (${facts.relation.value})` : "unknown"}`;
      index["card:location"] = `Location: ${facts.location || "unknown"}`;
      index["card:factions"] = `Factions: ${facts.factions.join(", ") || "none"}`;
      index["card:greeting"] = `Greeting: ${facts.greeting || "none"}`;
      index["card:history"] = `Established history: ${facts.history.join(" ") || "none"}`;
    }
    if (memory) {
      index["summary"] = `Memory summary: ${memory.summary || "none"}`;
      index["emotional_state"] = `Mood: ${memory.emotional_state ? memory.emotional_state.mood : "neutral"}`;
      const allowed = new Set((retrieved || []).map((entry) => entry.id));
      for (const entry of memory.episodic_memories) {
        if (allowed.has(entry.id)) index[entry.id] = `Memory: ${entry.event}`;
      }
      for (const entry of memory.knowledge) {
        if (allowed.has(entry.id)) index[entry.id] = `Knowledge: ${entry.fact}`;
      }
      for (const entry of memory.commitments) {
        if (allowed.has(entry.id) || entry.status === "open") index[entry.id] = `${entry.type} (${entry.status}): ${entry.text}`;
      }
      for (const entry of memory.opinions) {
        const id = `opinion:${entry.subject}`;
        if (allowed.has(id)) index[id] = `Opinion of ${entry.subject}: ${entry.reason}`;
      }
    }
    return index;
  }

  function unknownBoundaries() {
    return [
      "the player's inventory, gold, equipment or quest log",
      "quests, rewards or whether work is available",
      "faction standing or reputation values",
      "crimes, events or conversations you did not personally witness or hear about",
      "other NPCs' memories, secrets or private business",
      "the player's intentions, thoughts or future actions"
    ];
  }

  function capabilityGuidance(profile) {
    if (!profile) return "";
    if (profile.key === "advanced") {
      return [
        "CAPABILITY: ADVANCED. You may be expressive and use up to 4 short paragraphs.",
        "Structured reply (preferred): one JSON object with keys dialogue (string), emotion (string), intensity (0-3), claims (array of {claim, evidence}), memory_proposals (array of proposal objects), action_proposals (array of {type, text}).",
        "Every claim must cite an evidence id from KNOWN EVIDENCE. Invalid claims are dropped.",
        "memory_proposals/action_proposals are proposals only. Never execute or promise game changes.",
        "If you cannot produce valid JSON, reply with plain dialogue only."
      ].join("\n");
    }
    if (profile.key === "standard") {
      return [
        "CAPABILITY: STANDARD. Reply with 1-3 short paragraphs of dialogue and brief action beats.",
        "You may include an emotion word, but do not output JSON."
      ].join("\n");
    }
    return "CAPABILITY: BASIC. Reply briefly (1-2 short paragraphs) in plain text.";
  }

  function buildContext(input = {}) {
    const card = input.card || null;
    const memory = input.memory || null;
    const query = text(input.query, 600);
    const capabilityInput = input.model || input.capability || card;
    const profile = typeof capabilityInput === "string"
      ? Capabilities.profile(capabilityInput)
      : Capabilities.forModel(capabilityInput);
    const history = Array.isArray(input.history)
      ? input.history.slice(-profile.maxHistory)
        .filter((entry) => entry && ["user", "assistant"].includes(entry.role) && typeof entry.content === "string")
        .map((entry) => ({ role: entry.role, content: text(entry.content, 2000) }))
      : [];
    const retrieved = memory && Memory ? Memory.retrieve(memory, query, {
      limit: profile.maxMemories,
      nowTick: input.nowTick
    }) : [];
    const memoryLines = memory && Memory ? Memory.contextLines(memory, query, {
      limit: profile.maxMemories,
      nowTick: input.nowTick
    }) : [];
    const evidence = evidenceIndex(card, memory, retrieved);
    const base = Cards && card ? Cards.voiceSystemPrompt(card, {
      memories: memoryLines,
      relation: memory && memory.player_relationship ? memory.player_relationship : undefined
    }) : "";
    const systemParts = [
      base,
      "",
      capabilityGuidance(profile),
      ""
    ];
    if (profile.claims) {
      systemParts.push("KNOWN EVIDENCE (use only these ids in claims):");
      systemParts.push(JSON.stringify(evidence, null, 2));
      systemParts.push("");
    }
    systemParts.push("UNKNOWNS (admit these in character; do not invent answers):");
    systemParts.push(unknownBoundaries().map((item) => `- ${item}`).join("\n"));
    const system = systemParts.join("\n");
    return {
      capability: profile,
      card,
      memory,
      query,
      history: copy(history),
      retrieved: copy(retrieved),
      memoryLines: memoryLines.slice(),
      evidence,
      messages: [{ role: "system", content: system }, ...copy(history)],
      system,
      maxTokens: profile.maxTokens,
      maxMemories: profile.maxMemories,
      maxHistory: profile.maxHistory,
      maxDialogueChars: profile.maxDialogueChars,
      structured: profile.structured
    };
  }

  const NpcContext = {
    version: 1,
    cardFacts,
    evidenceIndex,
    unknownBoundaries,
    capabilityGuidance,
    buildContext
  };

  global.NpcContext = NpcContext;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcContext;
})(typeof window !== "undefined" ? window : globalThis);
