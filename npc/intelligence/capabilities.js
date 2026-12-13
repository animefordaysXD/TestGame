/* NPC intelligence - model capability profiles v0.1
 *
 * Stronger models get richer prompts, longer context and structured dialogue. Smaller
 * models keep a short, plain-text contract. Capability never grants game authority: every
 * provider output is still validated and the engine remains authoritative.
 */
(function (global) {
  "use strict";

  const ORDER = ["basic", "standard", "advanced"];

  const PROFILES = {
    basic: {
      key: "basic",
      label: "Basic",
      maxHistory: 4,
      maxMemories: 3,
      maxTokens: 180,
      maxParagraphs: 2,
      maxDialogueChars: 700,
      structured: false,
      claims: false,
      actionProposals: false,
      summaryMaxTokens: 220,
      description: "Short, plain-text replies with the smallest memory context."
    },
    standard: {
      key: "standard",
      label: "Standard",
      maxHistory: 8,
      maxMemories: 6,
      maxTokens: 300,
      maxParagraphs: 3,
      maxDialogueChars: 1300,
      structured: false,
      claims: true,
      actionProposals: false,
      summaryMaxTokens: 320,
      description: "Normal roleplay context and a few retrieved memories."
    },
    advanced: {
      key: "advanced",
      label: "Advanced",
      maxHistory: 16,
      maxMemories: 10,
      maxTokens: 520,
      maxParagraphs: 4,
      maxDialogueChars: 2200,
      structured: true,
      claims: true,
      actionProposals: true,
      summaryMaxTokens: 480,
      description: "Richer context, structured JSON (emotion, claims, proposals) and longer, more expressive replies."
    }
  };

  function normalize(value) {
    const key = String(value || "").toLowerCase();
    return PROFILES[key] ? key : "standard";
  }

  function profile(value) {
    return { ...(PROFILES[normalize(value)] || PROFILES.standard) };
  }

  function forModel(model) {
    if (!model) return profile("basic");
    if (model.capability && PROFILES[normalize(model.capability)]) return profile(model.capability);
    if (model.provider === "api") return profile("advanced");
    if (model.custom) return profile("standard");
    const params = String(model.parameters || "").toLowerCase();
    const numeric = Number.parseFloat(params.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(numeric)) {
      if (numeric >= 7) return profile("advanced");
      if (numeric >= 1.4) return profile("standard");
      return profile("basic");
    }
    if (model.key === "quality") return profile("standard");
    if (model.key === "balanced") return profile("standard");
    return profile("basic");
  }

  function atLeast(value, minimum) {
    return ORDER.indexOf(normalize(value)) >= ORDER.indexOf(normalize(minimum));
  }

  const NpcCapabilities = {
    version: 1,
    order: ORDER.slice(),
    profiles: JSON.parse(JSON.stringify(PROFILES)),
    normalize,
    profile,
    forModel,
    atLeast
  };

  global.NpcCapabilities = NpcCapabilities;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcCapabilities;
})(typeof window !== "undefined" ? window : globalThis);
