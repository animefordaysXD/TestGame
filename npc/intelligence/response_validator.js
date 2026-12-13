/* NPC intelligence - response validator v0.1
 *
 * Parses and validates a card-aware reply. Stronger models may return structured JSON
 * (dialogue, emotion, claims, memory/action proposals); small models return plain text.
 * Claims need evidence from the supplied context, memory proposals are validated by the
 * memory manager, and action proposals are advisory only. Nothing here writes game state.
 */
(function (global) {
  "use strict";

  const Memory = (typeof module !== "undefined" && module.exports)
    ? require("./memory_manager.js")
    : global.NpcMemory;

  const EMOTIONS = [
    "neutral", "calm", "warm", "friendly", "happy", "amused", "hopeful", "grateful",
    "proud", "cautious", "wary", "suspicious", "guarded", "cold", "tired", "sad",
    "afraid", "fearful", "angry", "hostile", "embarrassed", "grieving"
  ];
  const ACTION_TYPES = ["none", "offer_help", "ask_question", "warn", "refuse", "trade_hint", "threat", "apology"];
  const FORBIDDEN_ACTION_KEYS = ["stat", "stats", "gold", "item", "items", "quest", "quests", "relation", "reputation", "damage", "hp", "inventory", "reward", "price", "loot"];

  function text(value, max = 2400) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, max);
  }

  function paragraph(value, max = 2600) {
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

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function normalizeEmotion(value) {
    const mood = text(value, 40).toLowerCase();
    return EMOTIONS.includes(mood) ? mood : "neutral";
  }

  function parseObject(raw) {
    let value = String(raw || "").trim();
    value = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const start = value.indexOf("{");
    const end = value.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const body = value.slice(start, end + 1);
    try {
      return JSON.parse(body);
    } catch (_error) {
      try { return JSON.parse(body.replace(/,\s*([}\]])/g, "$1")); }
      catch (_second) { return null; }
    }
  }

  function sanitizeClaim(raw, evidence) {
    if (!raw || typeof raw !== "object") return null;
    const claim = text(raw.claim || raw.text, 300);
    if (!claim) return null;
    const evidenceId = text(raw.evidence || raw.evidenceId, 120);
    const known = evidenceId && Object.prototype.hasOwnProperty.call(evidence || {}, evidenceId);
    return {
      claim,
      evidence: evidenceId,
      verified: !!known,
      evidenceText: known ? text(evidence[evidenceId], 400) : ""
    };
  }

  function sanitizeAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    for (const key of FORBIDDEN_ACTION_KEYS) {
      if (Object.prototype.hasOwnProperty.call(raw, key)) return null;
    }
    const type = ACTION_TYPES.includes(raw.type) ? raw.type : "none";
    const body = text(raw.text || raw.note || raw.dialogue, 300);
    if (type === "none" && !body) return null;
    return { type, text: body, advisory: true };
  }

  function sanitizeMemoryProposal(raw) {
    if (!raw || typeof raw !== "object" || !Memory) return null;
    const source = { ...raw };
    if (source.remember === undefined) source.remember = !!text(source.event);
    const checked = Memory.validateProposal(source);
    return checked.ok && checked.proposal.remember ? checked.proposal : null;
  }

  /**
   * @param {string} raw model output
   * @param {object} context result from NpcContext.buildContext()
   * @returns {object} validated reply or { ok:false, blocked }
   */
  function parse(raw, context = {}) {
    const profile = context.capability || { key: "standard", structured: false, maxDialogueChars: 1400 };
    const evidence = context.evidence || {};
    const warnings = [];
    let parsed = null;
    if (profile.structured) {
      parsed = parseObject(raw);
      if (!parsed) warnings.push("structured JSON was not valid; treated the reply as plain text");
    }
    if (!parsed) {
      const dialogue = paragraph(raw, profile.maxDialogueChars + 200);
      return validateDialogue(dialogue, {
        structured: false,
        emotion: inferEmotion(dialogue),
        claims: [],
        memoryProposals: [],
        actionProposals: [],
        warnings
      }, context);
    }
    const dialogueSource = parsed.dialogue !== undefined ? parsed.dialogue
      : parsed.text !== undefined ? parsed.text : parsed.line;
    const dialogue = paragraph(dialogueSource, profile.maxDialogueChars + 200);
    const claims = asArray(parsed.claims).slice(0, 6).map((claim) => sanitizeClaim(claim, evidence)).filter(Boolean);
    const verifiedClaims = claims.filter((claim) => claim.verified);
    const unverifiedClaims = claims.filter((claim) => !claim.verified);
    if (unverifiedClaims.length) warnings.push(`${unverifiedClaims.length} claim(s) had no valid evidence and are not treated as known.`);
    const memoryProposals = asArray(parsed.memory_proposals || parsed.memoryProposals).slice(0, 4)
      .map(sanitizeMemoryProposal).filter(Boolean);
    const actionProposals = asArray(parsed.action_proposals || parsed.actionProposals).slice(0, 4)
      .map(sanitizeAction).filter(Boolean);
    return validateDialogue(dialogue, {
      structured: true,
      emotion: normalizeEmotion(parsed.emotion),
      intensity: clamp(Math.round(number(parsed.intensity, 0)), 0, 3),
      cause: text(parsed.emotion_cause || parsed.emotionCause, 300),
      claims,
      verifiedClaims,
      unverifiedClaims,
      memoryProposals,
      actionProposals,
      warnings
    }, context);
  }

  function inferEmotion(dialogue) {
    const lower = String(dialogue || "").toLowerCase();
    if (/\b(angry|furious|rage|threat|get out|leave now)\b/.test(lower)) return "angry";
    if (/\b(afraid|fear|terrified|trembl)\b/.test(lower)) return "afraid";
    if (/\b(sad|sorrow|grief|mourn)\b/.test(lower)) return "sad";
    if (/\b(welcome|warm|friend|glad|happy|smile)\b/.test(lower)) return "warm";
    if (/\b(suspicious|wary|caution|watch you|trouble)\b/.test(lower)) return "wary";
    return "neutral";
  }

  function validateDialogue(dialogue, fields, context) {
    const clean = paragraph(dialogue, (context.capability && context.capability.maxDialogueChars) || 1800);
    const warnings = (fields.warnings || []).slice();
    if (!clean) return { ok: false, blocked: true, reason: "empty", warnings };
    const cards = global.NpcCharacterCards;
    let guard = cards && typeof cards.validateVoiceReply === "function"
      ? cards.validateVoiceReply(clean)
      : { ok: true, text: clean };
    if (!guard.ok && cards && typeof cards.sanitizeVoiceReply === "function") {
      const sanitized = cards.sanitizeVoiceReply(clean);
      if (sanitized.ok && sanitized.text) {
        guard = { ok: true, text: sanitized.text, reason: "sanitized_offer" };
        warnings.push(`An unsupported offer was removed from the reply${sanitized.removed ? ` (${sanitized.removed} sentence${sanitized.removed === 1 ? "" : "s"})` : ""}.`);
      }
    }
    if (!guard.ok) {
      return {
        ok: false,
        blocked: true,
        reason: guard.reason || "unsupported",
        dialogue: clean,
        warnings: warnings.concat(["The reply was blocked because it offered unsupported work, a reward or an item."])
      };
    }
    return {
      ok: true,
      blocked: false,
      dialogue: guard.text || clean,
      emotion: fields.emotion || "neutral",
      intensity: fields.intensity || 0,
      cause: fields.cause || "",
      claims: fields.claims || [],
      verifiedClaims: fields.verifiedClaims || [],
      unverifiedClaims: fields.unverifiedClaims || [],
      memoryProposals: fields.memoryProposals || [],
      actionProposals: fields.actionProposals || [],
      structured: !!fields.structured,
      warnings
    };
  }

  const NpcResponseValidator = {
    version: 1,
    emotions: EMOTIONS.slice(),
    actionTypes: ACTION_TYPES.slice(),
    parse,
    parseObject,
    normalizeEmotion,
    sanitizeClaim,
    sanitizeAction,
    sanitizeMemoryProposal
  };

  global.NpcResponseValidator = NpcResponseValidator;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcResponseValidator;
})(typeof window !== "undefined" ? window : globalThis);
