/* Bounty module v0.1 — one-time half rewards for confirmed kills and full rewards for live
   delivery to the jail. Bounties are data on hostile NPC instances, not a separate NPC DB. */
(function (global) {
  "use strict";
  const D = global.BountyData || {};
  const SET = D.settings || {};
  const KILL_PERCENT = Math.max(0, Math.min(100, Number(SET.killPercent) || 50));
  const DELIVERY_PERCENT = Math.max(0, Math.min(100, Number(SET.deliveryPercent) || 100));
  const JAIL_FEE = Math.max(0, Math.round(Number(SET.jailFee) || 0));
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const int = (value, fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };

  function createBountyModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.bounty;
    const chars = () => engine.state.modules.characters || { named: {}, temp: {} };
    const main = () => engine.modules.get("mainCharacter");
    const crime = () => engine.modules.get("crime");
    const map = () => engine.modules.get("map");

    const defaults = () => ({ claims: {}, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("bounty", defaults());
      if (!s.claims || typeof s.claims !== "object" || Array.isArray(s.claims)) s.claims = {};
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(s.updatedAtTick)) s.updatedAtTick = null;
      return s;
    };

    const character = (id) => (chars().named || {})[text(id)] || (chars().temp || {})[text(id)] || null;
    const bountyFor = (id) => {
      const c = character(id);
      if (!c || !c.bounty || typeof c.bounty !== "object") return null;
      const amount = Math.max(0, int(c.bounty.amount, 0));
      if (!amount) return null;
      return { amount, source: text(c.bounty.source), claimed: c.bounty.claimed === true, name: text(c.name) || text(id) };
    };

    const pay = (amount, reason, depth) => {
      const value = Math.max(0, Math.round(amount));
      if (!value) return 0;
      const player = main();
      if (player && typeof player.addGold === "function") {
        player.addGold(value, reason, depth + 1);
        return value;
      }
      engine.fire({ type: "mainCharacter:addGold", text: "", data: { amount: value, reason } }, depth + 1);
      return value;
    };

    const claimKill = (id, depth = 0) => {
      const bounty = bountyFor(id);
      if (!bounty || bounty.claimed) return { ok: false, reason: "claimed" };
      const c = character(id);
      c.bounty.claimed = true;
      const s = normalize();
      const amount = Math.round(bounty.amount * KILL_PERCENT / 100);
      s.claims[id] = { id, name: bounty.name, outcome: "killed", gross: bounty.amount, paid: amount, atTick: engine.now.tick };
      s.last = { ...s.claims[id] };
      s.updatedAtTick = engine.now.tick;
      pay(amount, `bounty for ${bounty.name}`, depth);
      engine.fire({
        type: "bounty:claimed",
        text: `Bounty confirmed: ${bounty.name}. ${amount} gold paid for the kill.`,
        data: { id, name: bounty.name, outcome: "killed", gross: bounty.amount, paid: amount }
      }, depth + 1);
      return { ok: true, amount, gross: bounty.amount };
    };

    const deliver = (id, depth = 0) => {
      const c = character(id);
      if (!c) return { ok: false, reason: "missing" };
      if (!c.restrained) return { ok: false, reason: "unrestrained" };
      if (c.delivered) return { ok: false, reason: "delivered" };
      const jail = crime();
      const jailSite = jail && typeof jail.jailSite === "function" ? jail.jailSite() : "";
      const mapModule = map();
      const locations = engine.state.modules.locations || {};
      const site = mapModule && typeof mapModule.siteForLocation === "function"
        ? mapModule.siteForLocation(locations.currentId) : null;
      if (!jailSite || !site || site.key !== jailSite) return { ok: false, reason: "away", jailSite };
      const bounty = bountyFor(id);
      if (bounty && bounty.claimed) return { ok: false, reason: "claimed" };
      const gross = bounty ? bounty.amount : 0;
      const fee = JAIL_FEE;
      const net = Math.max(0, Math.round(gross * DELIVERY_PERCENT / 100) - fee);
      const charsModule = engine.modules.get("characters");
      if (!charsModule || typeof charsModule.deliverPrisoner !== "function") return { ok: false, reason: "characters" };
      const delivered = charsModule.deliverPrisoner(id, locations.currentId, depth + 1);
      if (!delivered.ok) return delivered;
      if (c.bounty) c.bounty.claimed = true;
      const s = normalize();
      s.claims[id] = { id, name: c.name, outcome: "delivered", gross, fee, paid: net, atTick: engine.now.tick };
      s.last = { ...s.claims[id] };
      s.updatedAtTick = engine.now.tick;
      pay(net, `bounty for ${c.name} (jail fee ${fee})`, depth);
      engine.fire({
        type: "bounty:delivered",
        text: `${c.name} is handed over. Bounty ${gross} gold, fee ${fee}, net ${net}.`,
        data: { id, name: c.name, outcome: "delivered", gross, fee, paid: net, jailSite }
      }, depth + 1);
      return { ok: true, gross, fee, net, name: c.name };
    };

    const mod = {
      name: "bounty", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId) return;
          if (data.outcome !== "kill") return;
          claimKill(data.loserId, e.depth + 1);
        });
      },
      onLoad(eng) { engine = eng; normalize(); },
      bountyFor,
      claimKill,
      deliver,
      jailFee: JAIL_FEE,
      status() {
        const s = normalize();
        return { claims: JSON.parse(JSON.stringify(s.claims)), last: s.last ? { ...s.last } : null, updatedAtTick: s.updatedAtTick };
      }
    };
    return mod;
  }

  global.createBountyModule = createBountyModule;
})(typeof window !== "undefined" ? window : globalThis);
