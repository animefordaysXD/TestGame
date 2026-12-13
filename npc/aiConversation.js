/* AI conversation module v0.1
 *
 * Owns one short-term AI conversation at a time: the selected card/NPC, the recent
 * messages and a small end-of-conversation summary. It never calls the model, reads
 * cards/memory or writes another slice. The UI drives generation and stores long-term
 * memory through the `npc` module.
 *
 * The local inference runtime remains a service; this module is the conversation layer.
 */
(function (global) {
  "use strict";

  const DEFAULTS = () => ({ active: null, last: null, updatedAtTick: null });
  const MESSAGE_LIMIT = 24;

  function text(value, max = 4000) {
    if (value == null) return "";
    return String(value).trim().slice(0, max);
  }

  function copy(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function createAiConversationModule() {
    let engine = null;
    let bound = false;
    const S = () => engine.slice("aiConversation", DEFAULTS());

    function normalise() {
      const s = S();
      if (!s.active || typeof s.active !== "object" || Array.isArray(s.active)) s.active = null;
      if (s.active) {
        s.active.npcId = text(s.active.npcId, 80);
        s.active.npcName = text(s.active.npcName, 120) || s.active.npcId;
        s.active.cardId = text(s.active.cardId || s.active.npcId, 80);
        s.active.messages = Array.isArray(s.active.messages)
          ? s.active.messages.filter((message) => message && ["user", "assistant"].includes(message.role) && text(message.content))
            .slice(-MESSAGE_LIMIT)
            .map((message) => ({
              role: message.role,
              content: text(message.content, 4000),
              at: text(message.at, 40),
              tick: Number.isFinite(Number(message.tick)) ? Math.round(Number(message.tick)) : 0,
              meta: message.meta && typeof message.meta === "object" ? copy(message.meta) : null
            }))
          : [];
        s.active.turns = Math.max(0, Math.round(Number(s.active.turns) || 0));
        s.active.lastMemoryId = s.active.lastMemoryId ? text(s.active.lastMemoryId, 80) : null;
        s.active.lastSocial = s.active.lastSocial && typeof s.active.lastSocial === "object" && !Array.isArray(s.active.lastSocial)
          ? {
              npcId: text(s.active.lastSocial.npcId, 80),
              delta: Math.round(Number(s.active.lastSocial.delta) || 0),
              cost: Math.max(0, Math.round(Number(s.active.lastSocial.cost) || 0)),
              kind: text(s.active.lastSocial.kind, 40),
              sentiment: Math.round(Number(s.active.lastSocial.sentiment) || 0),
              budgetLeft: Math.max(0, Math.round(Number(s.active.lastSocial.budgetLeft) || 0)),
              budgetMax: Math.max(0, Math.round(Number(s.active.lastSocial.budgetMax) || 0)),
              reason: text(s.active.lastSocial.reason, 200)
            }
          : null;
        s.active.startedAt = text(s.active.startedAt, 40);
        s.active.startedAtTick = Number.isFinite(Number(s.active.startedAtTick)) ? Math.round(Number(s.active.startedAtTick)) : null;
        s.active.updatedAt = text(s.active.updatedAt, 40);
        s.active.updatedAtTick = Number.isFinite(Number(s.active.updatedAtTick)) ? Math.round(Number(s.active.updatedAtTick)) : null;
      }
      if (!s.last || typeof s.last !== "object" || Array.isArray(s.last)) s.last = null;
      if (s.last) {
        s.last.npcId = text(s.last.npcId, 80);
        s.last.npcName = text(s.last.npcName, 120);
        s.last.cardId = text(s.last.cardId, 80);
        s.last.messages = Math.max(0, Math.round(Number(s.last.messages) || 0));
        s.last.turns = Math.max(0, Math.round(Number(s.last.turns) || 0));
        s.last.endedAt = text(s.last.endedAt, 40);
        s.last.endedAtTick = Number.isFinite(Number(s.last.endedAtTick)) ? Math.round(Number(s.last.endedAtTick)) : null;
        s.last.lastMemoryId = s.last.lastMemoryId ? text(s.last.lastMemoryId, 80) : null;
      }
      s.updatedAtTick = Number.isFinite(Number(s.updatedAtTick)) ? Math.round(Number(s.updatedAtTick)) : null;
    }

    function start(seed = {}, depth = 0) {
      const npcId = text(seed.npcId, 80);
      if (!npcId) return { ok: false, errors: ["An AI conversation needs an NPC id."] };
      const s = S();
      if (s.active && s.active.npcId !== npcId) close(depth);
      s.active = {
        npcId,
        npcName: text(seed.npcName, 120) || npcId,
        cardId: text(seed.cardId || npcId, 80),
        startedAt: engine.now.text,
        startedAtTick: engine.now.tick,
        updatedAt: engine.now.text,
        updatedAtTick: engine.now.tick,
        messages: [],
        turns: 0,
        lastMemoryId: null,
        lastSocial: null
      };
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "aiConversation:started", data: { npcId, npcName: s.active.npcName, cardId: s.active.cardId } }, depth + 1);
      return { ok: true, conversation: copy(s.active) };
    }

    function add(entry = {}, depth = 0) {
      const s = S();
      if (!s.active) return { ok: false, errors: ["No AI conversation is active."] };
      const role = entry.role === "assistant" ? "assistant" : "user";
      const content = text(entry.content, 4000);
      if (!content) return { ok: false, errors: ["A conversation message needs content."] };
      const message = {
        role,
        content,
        at: engine.now.text,
        tick: engine.now.tick,
        meta: entry.meta && typeof entry.meta === "object" ? copy(entry.meta) : null
      };
      s.active.messages.push(message);
      if (s.active.messages.length > MESSAGE_LIMIT) s.active.messages = s.active.messages.slice(-MESSAGE_LIMIT);
      if (role === "assistant") s.active.turns += 1;
      if (entry.memoryId) s.active.lastMemoryId = text(entry.memoryId, 80);
      s.active.updatedAt = engine.now.text;
      s.active.updatedAtTick = engine.now.tick;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "aiConversation:message",
        data: { npcId: s.active.npcId, role, content, turns: s.active.turns, memoryId: s.active.lastMemoryId }
      }, depth + 1);
      return { ok: true, message: copy(message), conversation: copy(s.active) };
    }

    function close(depth = 0, reason = "closed") {
      const s = S();
      if (!s.active) return { ok: false, errors: ["No AI conversation is active."] };
      const active = s.active;
      s.last = {
        npcId: active.npcId,
        npcName: active.npcName,
        cardId: active.cardId,
        messages: active.messages.length,
        turns: active.turns,
        endedAt: engine.now.text,
        endedAtTick: engine.now.tick,
        lastMemoryId: active.lastMemoryId || null,
        lastSocial: active.lastSocial ? copy(active.lastSocial) : null
      };
      s.active = null;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "aiConversation:ended",
        data: { npcId: s.last.npcId, npcName: s.last.npcName, turns: s.last.turns, reason }
      }, depth + 1);
      return { ok: true, last: copy(s.last) };
    }

    function noteMemory(episodeId, depth = 0) {
      const s = S();
      if (!s.active) return { ok: false, errors: ["No AI conversation is active."] };
      s.active.lastMemoryId = text(episodeId, 80) || null;
      s.active.updatedAt = engine.now.text;
      s.active.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "aiConversation:memoryLinked",
        data: { npcId: s.active.npcId, memoryId: s.active.lastMemoryId }
      }, depth + 1);
      return { ok: true, memoryId: s.active.lastMemoryId };
    }

    // Engine-approved social outcome for one exchange. The AI module stores and
    // announces it; relation, reputation, faction and social-budget changes are
    // applied by the game's existing dialogue events, never by model output.
    function social(entry = {}, depth = 0) {
      const s = S();
      if (!s.active) return { ok: false, errors: ["No AI conversation is active."] };
      const data = {
        npcId: s.active.npcId,
        npcName: s.active.npcName,
        delta: Math.max(-5, Math.min(5, Math.round(Number(entry.delta) || 0))),
        cost: Math.max(0, Math.min(5, Math.round(Number(entry.cost) || 0))),
        kind: text(entry.kind, 40),
        sentiment: Math.max(-5, Math.min(5, Math.round(Number(entry.sentiment) || 0))),
        budgetLeft: Math.max(0, Math.round(Number(entry.budgetLeft) || 0)),
        budgetMax: Math.max(0, Math.round(Number(entry.budgetMax) || 0)),
        reason: text(entry.reason, 200)
      };
      s.active.lastSocial = data;
      s.active.updatedAt = engine.now.text;
      s.active.updatedAtTick = engine.now.tick;
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "aiConversation:socialOutcome", data: { ...data } }, depth + 1);
      return { ok: true, ...data };
    }

    function active() {
      const value = S().active;
      return value ? copy(value) : null;
    }

    function history() {
      const value = S().active;
      return value ? copy(value.messages) : [];
    }

    function turns() {
      const value = S().active;
      return value ? value.turns : 0;
    }

    return {
      name: "aiConversation",
      version: "0.1",
      depends: [],

      init(eng) {
        engine = eng;
        if (!bound) bound = true;
        S();
        normalise();
      },

      onLoad(eng) {
        engine = eng;
        normalise();
      },

      start,
      add,
      close,
      noteMemory,
      social,
      active,
      history,
      turns,
      last: () => {
        const value = S().last;
        return value ? copy(value) : null;
      },
      status: () => {
        const s = S();
        return {
          active: !!s.active,
          npcId: s.active ? s.active.npcId : null,
          npcName: s.active ? s.active.npcName : null,
          messages: s.active ? s.active.messages.length : 0,
          turns: s.active ? s.active.turns : 0,
          lastSocial: s.active && s.active.lastSocial ? copy(s.active.lastSocial) : null,
          last: s.last ? copy(s.last) : null,
          updatedAtTick: s.updatedAtTick
        };
      }
    };
  }

  global.createAiConversationModule = createAiConversationModule;
  if (typeof module !== "undefined" && module.exports) module.exports = { createAiConversationModule };
})(typeof window !== "undefined" ? window : globalThis);
