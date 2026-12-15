/* Persistent NPC ledger. Entries reference character ids; saved identities stay on
   characters/characters.js. Recognitions are data-driven. */
(function (global) {
  "use strict";
  const D = global.LedgerData || {};
  const SET = D.settings || {};
  const RECOGNITIONS = Array.isArray(D.recognitions) ? D.recognitions : [];
  const RIVAL_AFTER = Math.max(1, Math.round(Number(SET.rivalAfter) || 5));
  const TRADE_AFTER = Math.max(1, Math.round(Number(SET.tradingPartnerAfter) || 10));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";

  function createLedgerModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.ledger;
    const characters = () => engine.state.modules.characters || { named: {}, temp: {} };
    const charModule = () => engine.modules.get("characters");
    const factions = () => engine.modules.get("factions");
    const town = () => engine.modules.get("town");

    const defaults = () => ({ entries: {}, counts: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("ledger", defaults());
      if (!s.entries || typeof s.entries !== "object" || Array.isArray(s.entries)) s.entries = {};
      if (!s.counts || typeof s.counts !== "object" || Array.isArray(s.counts)) s.counts = {};
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const character = (id) => {
      const chars = characters();
      return (chars.named || {})[text(id)] || (chars.temp || {})[text(id)] || null;
    };

    const countsFor = (id) => {
      const s = normalize();
      const key = text(id);
      if (!s.counts[key] || typeof s.counts[key] !== "object") s.counts[key] = { combat: 0, trade: 0, rescue: 0 };
      return s.counts[key];
    };

    const eligible = (id) => {
      const c = character(id);
      if (!c || c.id === "main") return false;
      if (!text(c.name)) return false;
      if (c.journalExempt === true || text(c.source) === "named") return false;
      const named = engine.modules.get("named");
      if (named && typeof named.isNamed === "function" && named.isNamed(c.id)) return false;
      if (SET.allowBeasts !== true && text(c.nature) === "beast") return false;
      if (["mob", "attraction", "corpse_event"].includes(text(c.source)) && text(c.nature) === "beast") return false;
      return true;
    };

    const entryFor = (id) => {
      const s = normalize();
      const key = text(id);
      const base = s.entries[key];
      if (!base) return null;
      const c = character(key);
      const fac = factions();
      const publicFactions = fac && typeof fac.publicView === "function" ? fac.publicView(key) : [];
      return {
        ...base,
        name: c ? c.name : base.name,
        occupation: c ? (c.occupation || c.role) : base.occupation,
        relation: c && c.relation ? { ...c.relation } : base.relation || { value: 0, type: "neutral" },
        locationId: c ? c.locationId : base.locationId,
        activity: c && c.activity ? { ...c.activity } : base.activity || null,
        factions: publicFactions,
        companion: !!(c && c.companion),
        state: c ? c.state : base.state,
        classifications: Array.isArray(base.classifications) ? base.classifications.slice() : []
      };
    };

    const record = (id, depth = 0) => {
      const key = text(id);
      if (!eligible(key)) return { ok: false, reason: "ineligible" };
      const s = normalize();
      if (s.entries[key]) return { ok: true, entry: entryFor(key), already: true };
      const c = character(key);
      const charsMod = charModule();
      if (charsMod && typeof charsMod.save === "function" && (characters().temp || {})[key]) {
        charsMod.save(key, depth + 1);
      }
      const latest = character(key) || c;
      s.entries[key] = {
        id: key,
        name: text(latest.name),
        occupation: text(latest.occupation || latest.role),
        relation: latest.relation ? { ...latest.relation } : { value: 0, type: "neutral" },
        locationId: text(latest.locationId),
        activity: latest.activity ? { ...latest.activity } : null,
        state: text(latest.state) || "alive",
        classifications: [],
        recordedAtTick: engine.now.tick,
        recordedAt: engine.now.text
      };
      s.last = { id: key, name: s.entries[key].name, atTick: engine.now.tick };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "ledger:recorded",
        text: `${s.entries[key].name} is written into the ledger.`,
        data: { ...s.entries[key] }
      }, depth);
      return { ok: true, entry: entryFor(key), already: false };
    };

    const classify = (id, rule, depth = 0) => {
      const key = text(id);
      if (!key || !rule) return null;
      const s = normalize();
      if (!s.entries[key]) {
        const saved = record(key, depth + 1);
        if (!saved.ok) return null;
      }
      const entry = normalize().entries[key];
      if (!entry) return null;
      if (!Array.isArray(entry.classifications)) entry.classifications = [];
      if (entry.classifications.some((item) => item.id === rule.id)) return entry;
      entry.classifications.push({ id: text(rule.id), label: text(rule.label) || text(rule.id), description: text(rule.description), atTick: engine.now.tick });
      s.last = { id: key, name: entry.name, classification: text(rule.id), atTick: engine.now.tick };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "ledger:recognized",
        text: `${entry.name} is now known to you as a ${text(rule.label) || text(rule.id)}.`,
        data: { id: key, name: entry.name, classification: text(rule.id), label: text(rule.label) }
      }, depth);
      return entry;
    };

    const note = (id, kind, depth = 0) => {
      const key = text(id);
      if (!key) return null;
      const counts = countsFor(key);
      const bucket = kind === "trade" ? "trade" : kind === "rescue" ? "rescue" : "combat";
      counts[bucket] = Math.max(0, int(counts[bucket], 0)) + 1;
      for (const rule of RECOGNITIONS) {
        if (text(rule.event) !== kind) continue;
        const threshold = int(rule.count, kind === "trade" ? TRADE_AFTER : kind === "combat" ? RIVAL_AFTER : 1);
        if (counts[bucket] >= threshold) classify(key, rule, depth + 1);
      }
      normalize().updatedAtTick = engine.now.tick;
      return counts;
    };

    const view = () => {
      const s = normalize();
      return Object.keys(s.entries).map((id) => entryFor(id)).filter(Boolean);
    };

    const mod = {
      name: "ledger", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          const outcome = text(data.outcome) || "kill";
          const rule = RECOGNITIONS.find((entry) => text(entry.event) === "combat");
          if (rule && Array.isArray(rule.excludeOutcomes) && rule.excludeOutcomes.includes(outcome)) return;
          const other = data.winnerId === "main" ? data.loserId : data.loserId === "main" ? data.winnerId : "";
          if (!other || other === "main") return;
          note(other, "combat", e.depth + 1);
        });
        engine.on("event:trade:bought", (e) => note(e.data && e.data.npcId, "trade", e.depth + 1));
        engine.on("event:trade:sold", (e) => note(e.data && e.data.npcId, "trade", e.depth + 1));
        engine.on("event:characters:rescued", (e) => note(e.data && e.data.id, "rescue", e.depth + 1));
      },
      onLoad(eng) { engine = eng; normalize(); },
      eligible,
      record,
      entryFor,
      note,
      classify,
      isRecorded: (id) => !!normalize().entries[text(id)],
      countsFor,
      view,
      status() {
        const s = normalize();
        return { entries: view(), counts: JSON.parse(JSON.stringify(s.counts)), last: s.last ? { ...s.last } : null };
      }
    };
    return mod;
  }
  global.createLedgerModule = createLedgerModule;
})(typeof window !== "undefined" ? window : globalThis);
