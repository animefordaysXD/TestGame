/* Party module: small accompanying group, formation and recruitment.
   It does not own character stats or health; it references character ids and lets the
   tactical battle layer build snapshots. Temporary NPCs are only persisted when recruited. */
(function (global) {
  "use strict";
  const D = global.PartyData || {};
  const SET = D.settings || {};
  const MAX_COMBATANTS = Math.max(1, Math.round(Number(SET.maxCombatants) || 5));
  const MIN_RELATION = Math.round(Number(SET.minRelation) || 35);
  const BASE_ACCEPT = clamp(Number(SET.baseAcceptPercent) || 20, 0, 100);
  const REL_WEIGHT = Number(SET.relationWeight) || 0.55;
  const REP_WEIGHT = Number(SET.reputationWeight) || 0.15;
  const MAX_ACCEPT = clamp(Number(SET.maxAcceptPercent) || 95, 0, 100);
  const CONSIDER_TICKS = Math.max(1, int(SET.considerTicks, 144));
  const REFUSAL_TICKS = Math.max(CONSIDER_TICKS, int(SET.refusalTicks, 288));
  const DECISION_BONUS = Math.max(0, int(SET.decisionRelationBonus, 10));
  const REFUSAL_PENALTY = Math.max(0, int(SET.refusalPenalty, 12));
  const FORMATION = D.formation && typeof D.formation === "object" ? D.formation : {};
  const RESTRICTED = D.restrictedRoles && typeof D.restrictedRoles === "object" ? D.restrictedRoles : {};
  const PAYMENT = D.paymentRequired && typeof D.paymentRequired === "object" ? D.paymentRequired : {};
  const DEFAULT_FORMATION = text(D.defaultFormation) || "front";

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function text(value) { return typeof value === "string" ? value.trim() : ""; }
  function int(value, fallback) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  }

  function createPartyModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.party;
    const characters = () => engine.state.modules.characters || { named: {}, temp: {} };
    const charModule = () => engine.modules.get("characters");
    const ledger = () => engine.modules.get("ledger");
    const main = () => engine.modules.get("mainCharacter");

    const defaults = () => ({ members: [], leaderId: "main", offers: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("party", defaults());
      if (!Array.isArray(s.members)) s.members = [];
      s.members = s.members.filter((member) => member && text(member.id))
        .map((member) => ({ id: text(member.id), formation: member.formation === "back" ? "back" : "front", joinedAtTick: int(member.joinedAtTick, 0) }));
      const seen = new Set();
      s.members = s.members.filter((member) => { if (seen.has(member.id)) return false; seen.add(member.id); return true; });
      if (typeof s.leaderId !== "string") s.leaderId = "main";
      if (!s.offers || typeof s.offers !== "object" || Array.isArray(s.offers)) s.offers = {};
      for (const [key, offer] of Object.entries(s.offers)) {
        if (!offer || typeof offer !== "object") { delete s.offers[key]; continue; }
        offer.stage = offer.stage === "refused" ? "refused" : "considering";
        offer.attempts = Math.max(1, int(offer.attempts, 1));
        offer.refusals = Math.max(0, int(offer.refusals, 0));
        if (!Number.isFinite(Number(offer.lastTick))) offer.lastTick = null;
      }
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const find = (id) => {
      const chars = characters();
      return (chars.named || {})[text(id)] || (chars.temp || {})[text(id)] || null;
    };

    const defaultFormationFor = (character) => {
      const role = text(character && (character.occupation || character.role || character.title)).toLowerCase();
      if ((FORMATION.back || []).some((entry) => role.includes(text(entry).toLowerCase()))) return "back";
      return DEFAULT_FORMATION === "back" ? "back" : "front";
    };

    const memberView = (member) => {
      const c = find(member.id);
      if (!c) return null;
      return {
        id: c.id, name: c.name, occupation: c.occupation || c.role || "",
        level: c.level, relation: c.relation ? { ...c.relation } : { value: 0, type: "neutral" },
        formation: member.formation, state: c.state || "alive",
        activity: c.activity ? { ...c.activity } : null,
        saved: c.saved === true
      };
    };

    const members = () => normalize().members.map(memberView).filter(Boolean);
    const combatants = () => members().slice(0, MAX_COMBATANTS - 1);
    const has = (id) => normalize().members.some((member) => member.id === text(id));

    const ensurePersistent = (id, depth) => {
      const c = find(id);
      if (!c) return false;
      if ((characters().named || {})[id]) return true;
      const led = ledger();
      if (led && typeof led.record === "function") {
        const result = led.record(id, depth + 1);
        if (result && result.ok) return true;
      }
      const charsMod = charModule();
      if (charsMod && typeof charsMod.save === "function") {
        charsMod.save(id, depth + 1);
        return true;
      }
      return false;
    };

    const offerStatus = (id) => {
      const s = normalize();
      const key = text(id);
      const c = find(key);
      const offer = s.offers[key] || null;
      const relation = c && c.relation ? Number(c.relation.value) || 0 : 0;
      const needed = MIN_RELATION + DECISION_BONUS;
      if (!offer) return { stage: "none", waitTicks: 0, ready: relation >= MIN_RELATION, needed, relation };
      const cooldown = offer.stage === "refused" ? REFUSAL_TICKS : CONSIDER_TICKS;
      const elapsed = engine.now.tick - int(offer.lastTick, 0);
      const waitTicks = offer.lastTick === null ? 0 : Math.max(0, cooldown - elapsed);
      return {
        stage: offer.stage, waitTicks, ready: waitTicks <= 0 && relation >= needed,
        needed, relation, attempts: offer.attempts, refusals: offer.refusals
      };
    };

    const eligibility = (id) => {
      const s = normalize();
      const key = text(id);
      const c = find(key);
      if (!c || key === "main") return { eligible: false, reason: "missing" };
      if (text(c.nature) === "beast") return { eligible: false, reason: "beast" };
      if (has(key)) return { eligible: false, reason: "already" };
      if (s.members.length >= MAX_COMBATANTS - 1) return { eligible: false, reason: "full", max: MAX_COMBATANTS };
      const relation = c.relation ? Number(c.relation.value) || 0 : 0;
      const role = text(c.occupation || c.role || c.title);
      const named = engine.modules.get("named");
      const namedStatus = c.journalExempt && named && typeof named.recruitmentStatus === "function"
        ? named.recruitmentStatus(key) : null;
      if (namedStatus && !namedStatus.ok) {
        return {
          eligible: false, reason: "named_requirements", message: namedStatus.message,
          unmet: namedStatus.unmet || [], named: true, recruitable: namedStatus.recruitable !== false,
          relation, role
        };
      }
      if (relation < MIN_RELATION) return { eligible: false, reason: "relation", needed: MIN_RELATION, relation };
      if (!namedStatus && RESTRICTED[role]) return { eligible: false, reason: "restricted", message: RESTRICTED[role] };
      if (c.state && c.state !== "alive") return { eligible: false, reason: "state" };
      if (text(c.nature) === "beast") return { eligible: false, reason: "beast" };
      const payment = Math.max(0, int(PAYMENT[role], 0));
      return { eligible: true, relation, payment, role, named: !!namedStatus, offer: offerStatus(key) };
    };

    const recruit = (id, depth = 0) => {
      const s = normalize();
      const key = text(id);
      const c = find(key);
      if (!c || key === "main") return { ok: false, reason: "missing" };
      if (text(c.nature) === "beast") return { ok: false, reason: "beast" };
      if (has(key)) return { ok: false, reason: "already" };
      if (s.members.length >= MAX_COMBATANTS - 1) return { ok: false, reason: "full", max: MAX_COMBATANTS };
      const relation = c.relation ? Number(c.relation.value) || 0 : 0;
      const role = text(c.occupation || c.role || c.title);
      const named = engine.modules.get("named");
      const namedStatus = c.journalExempt && named && typeof named.recruitmentStatus === "function"
        ? named.recruitmentStatus(key) : null;
      if (namedStatus && !namedStatus.ok) {
        return {
          ok: false, reason: "named_requirements", message: namedStatus.message,
          unmet: namedStatus.unmet || [], named: true, recruitable: namedStatus.recruitable !== false,
          relation, role
        };
      }
      if (relation < MIN_RELATION) return { ok: false, reason: "relation", needed: MIN_RELATION, relation };
      if (!namedStatus && RESTRICTED[role]) return { ok: false, reason: "restricted", message: RESTRICTED[role] };
      if (c.state && c.state !== "alive") return { ok: false, reason: "state" };

      const offer = s.offers[key] || null;
      if (!offer) {
        const waitTicks = CONSIDER_TICKS;
        s.offers[key] = { stage: "considering", attempts: 1, refusals: 0, lastTick: engine.now.tick };
        s.last = { id: key, name: c.name, accepted: false, reason: "consider", waitTicks };
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "party:recruitConsidered",
          text: `${c.name} asks for time to think before joining.`,
          data: { id: key, name: c.name, waitTicks, needed: MIN_RELATION + DECISION_BONUS, relation }
        }, depth);
        return { ok: false, reason: "consider", waitTicks, needed: MIN_RELATION + DECISION_BONUS, relation };
      }
      const cooldown = offer.stage === "refused" ? REFUSAL_TICKS : CONSIDER_TICKS;
      const elapsed = engine.now.tick - int(offer.lastTick, 0);
      const waitTicks = offer.lastTick === null ? 0 : Math.max(0, cooldown - elapsed);
      if (waitTicks > 0) {
        return { ok: false, reason: "cooldown", waitTicks, stage: offer.stage, needed: MIN_RELATION + DECISION_BONUS, relation };
      }
      const decisionRelation = MIN_RELATION + DECISION_BONUS;
      if (relation < decisionRelation) {
        return { ok: false, reason: "relation", needed: decisionRelation, relation, stage: offer.stage };
      }

      const player = main();
      const playerCharacter = player && player.character ? player.character : null;
      const reputation = playerCharacter && playerCharacter.hiddenStats ? Number(playerCharacter.hiddenStats.reputation) || 0 : 0;
      const weights = c.behaviorWeights || {};
      const friendly = Number(weights.friendly) || 0;
      const charismatic = Number(weights.charismatic) || 0;
      const cautious = Number(weights.cautious) || 0;
      const noble = Number(weights.noble) || 0;
      const payment = Math.max(0, int(PAYMENT[role], 0));
      const gold = playerCharacter ? Number(playerCharacter.gold) || 0 : 0;
      if (payment > 0 && gold < payment) return { ok: false, reason: "payment", price: payment, gold };
      const chance = clamp(
        BASE_ACCEPT + relation * REL_WEIGHT + reputation * REP_WEIGHT + friendly * 12 + charismatic * 6
        - cautious * 8 - noble * 4 + (payment > 0 ? 8 : 0) - offer.refusals * REFUSAL_PENALTY,
        5, MAX_ACCEPT
      );
      const roll = engine.rng.next() * 100;
      if (roll >= chance) {
        offer.stage = "refused";
        offer.attempts += 1;
        offer.refusals += 1;
        offer.lastTick = engine.now.tick;
        s.last = { id: key, name: c.name, accepted: false, chance: Math.round(chance), roll: Math.round(roll), reason: "refused", waitTicks: REFUSAL_TICKS };
        s.updatedAtTick = engine.now.tick;
        engine.fire({
          type: "party:recruitRefused",
          text: `${c.name} refuses to join for now.`,
          data: { id: key, name: c.name, chance: Math.round(chance), roll: Math.round(roll), reason: "refused", waitTicks: REFUSAL_TICKS }
        }, depth);
        return { ok: false, reason: "refused", chance: Math.round(chance), roll: Math.round(roll), waitTicks: REFUSAL_TICKS };
      }
      if (payment > 0 && player && typeof player.spendGold === "function") {
        if (!player.spendGold(payment, `recruiting ${c.name}`, depth + 1)) return { ok: false, reason: "payment", price: payment, gold };
      }
      if (!ensurePersistent(key, depth)) return { ok: false, reason: "persistent" };
      c.companion = true;
      s.members.push({ id: key, formation: defaultFormationFor(c), joinedAtTick: engine.now.tick });
      delete s.offers[key];
      s.last = { id: key, name: c.name, accepted: true, chance: Math.round(chance), roll: Math.round(roll), payment };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "party:recruited",
        text: `${c.name} joins the party.`,
        data: { id: key, name: c.name, formation: defaultFormationFor(c), payment }
      }, depth);
      return { ok: true, accepted: true, member: memberView(s.members[s.members.length - 1]), chance: Math.round(chance), roll: Math.round(roll), payment };
    };

    const dismiss = (id, depth = 0) => {
      const s = normalize();
      const key = text(id);
      const before = s.members.length;
      s.members = s.members.filter((member) => member.id !== key);
      if (s.members.length === before) return { ok: false, reason: "not_member" };
      const c = find(key);
      if (c) c.companion = false;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "party:dismissed",
        text: `${c ? c.name : "The companion"} leaves the party.`,
        data: { id: key, name: c ? c.name : key }
      }, depth);
      return { ok: true };
    };

    const setFormation = (id, row, depth = 0) => {
      const s = normalize();
      const key = text(id);
      const member = s.members.find((entry) => entry.id === key);
      if (!member) return { ok: false, reason: "not_member" };
      const next = text(row) === "back" ? "back" : "front";
      if (member.formation === next) return { ok: true, formation: next };
      member.formation = next;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "party:formation",
        text: `${find(key) ? find(key).name : key} moves to the ${next} row.`,
        data: { id: key, formation: next }
      }, depth);
      return { ok: true, formation: next };
    };

    const formationView = () => {
      const rows = { front: [], back: [] };
      for (const member of normalize().members) {
        const view = memberView(member);
        if (view) rows[view.formation].push(view);
      }
      return rows;
    };

    const mod = {
      name: "party", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:character:spawned", (e) => {
          const data = e.data || {};
          if (data.id === "main") return;
        });
      },
      onLoad(eng) { engine = eng; normalize(); },
      recruit,
      eligibility,
      offerStatus,
      dismiss,
      setFormation,
      members,
      combatants,
      has,
      formationView,
      maxCombatants: MAX_COMBATANTS,
      defaultFormationFor,
      last: () => normalize().last ? { ...normalize().last } : null,
      status() {
        const s = normalize();
        return { members: members(), formation: formationView(), maxCombatants: MAX_COMBATANTS, last: s.last ? { ...s.last } : null };
      }
    };
    return mod;
  }
  global.createPartyModule = createPartyModule;
})(typeof window !== "undefined" ? window : globalThis);
