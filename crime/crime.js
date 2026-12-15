/* Crime, witness and jail module.
   Criminal actions are recorded separately from detection, reporting and attribution.
   Guards/knight captures call `jailPlayer`; fines and time/labor release the player. */
(function (global) {
  "use strict";
  const D = global.CrimeData || {};
  const SET = D.settings || {};
  const ACTIONS = D.actions && typeof D.actions === "object" ? D.actions : {};
  const AUTHORITIES = D.authorities && typeof D.authorities === "object" ? D.authorities : {};
  const JAIL_SITE = String(SET.jailSite || "greywatch_castle");
  const JAIL_NAME = String(SET.jailName || "Greywatch Cells");
  const RELEASE_SITE = String(SET.releaseSite || "greywatch_village");
  const DEFAULT_MINUTES = Math.max(10, Number(SET.defaultMinutes) || 60);
  const DEFAULT_FINE = Math.max(0, Number(SET.defaultFine) || 20);
  const LABOR_MINUTES = Math.max(10, Number(SET.laborMinutes) || 60);
  const LABOR_CREDIT = Math.max(10, Number(SET.laborCredit) || 90);

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? n : fallback;
  };
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const natureOf = (character) => {
    if (!character) return "";
    if (text(character.nature)) return text(character.nature);
    const stats = global.CharacterStats;
    const race = stats && typeof stats.raceFor === "function"
      ? stats.raceFor(character.species || character.race) : null;
    return race && text(race.nature) ? text(race.nature) : "";
  };

  function createCrimeModule() {
    let engine = null, bound = false;

    const S = () => engine.state.modules.crime;
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };
    const map = () => engine.modules.get("map");
    const locations = () => engine.state.modules.locations || {};
    const main = () => engine.modules.get("mainCharacter");
    const town = () => engine.modules.get("town");

    const defaults = () => ({ record: [], jail: null, last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("crime", defaults());
      if (!Array.isArray(s.record)) s.record = [];
      s.record = s.record.filter((entry) => entry && typeof entry === "object");
      if (!s.jail || typeof s.jail !== "object") s.jail = null;
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    const siteKeyFor = (locationId) => {
      const m = map();
      const site = m && typeof m.siteForLocation === "function" ? m.siteForLocation(locationId) : null;
      return site ? text(site.key) : "";
    };

    const currentLocationId = () => locations().currentId || "";

    const moveTo = (siteKey) => {
      const id = text(siteKey);
      if (!id) return;
      const locMod = engine.modules.get("locations");
      if (!locMod || typeof locMod.visit !== "function") return;
      const mapMod = map();
      const site = mapMod && typeof mapMod.siteFor === "function" ? mapMod.siteFor(id) : null;
      const locationId = site && site.id ? site.id : id;
      Promise.resolve(locMod.visit(locationId)).catch(() => {});
    };

    const witnessesFor = (locationId) => {
      const id = text(locationId) || currentLocationId();
      const out = [];
      const seen = new Set();
      const add = (entry) => {
        if (!entry || !entry.id || entry.id === "main" || seen.has(entry.id)) return;
        seen.add(entry.id);
        out.push(entry);
      };
      const chars = characters();
      for (const character of Object.values(chars.named || {})) {
        if (!character || character.id === "main") continue;
        if (["mob", "attraction"].includes(text(character.source))) continue;
        if (character.locationId !== id) continue;
        if (character.state && character.state !== "alive") continue;
        if (!character.stats || character.stats.hpCurrent <= 0) continue;
        add({
          id: character.id, name: character.name, source: "character",
          saved: character.saved === true || !!((chars.named || {})[character.id]),
          relation: character.relation ? { ...character.relation } : { value: 0, type: "neutral" }
        });
      }
      for (const character of Object.values(chars.temp || {})) {
        if (!character || character.id === "main") continue;
        if (["mob", "attraction"].includes(text(character.source))) continue;
        if (character.locationId !== id) continue;
        if (character.state && character.state !== "alive") continue;
        if (!character.stats || character.stats.hpCurrent <= 0) continue;
        add({
          id: character.id, name: character.name, source: "character",
          saved: character.saved === true,
          relation: character.relation ? { ...character.relation } : { value: 0, type: "neutral" }
        });
      }
      const site = siteKeyFor(id);
      const venue = site && town() && typeof town().venueView === "function" ? town().venueView(site) : null;
      if (venue && Array.isArray(venue.npcs)) {
        for (const npc of venue.npcs) {
          add({
            id: npc.id, name: npc.name, source: "town", saved: true,
            relation: npc.relation ? { ...npc.relation } : { value: 0, type: "neutral" }
          });
        }
      }
      return out;
    };

    const witnessesAt = (locationId) => witnessesFor(locationId).length;

    const definition = (action) => ACTIONS[text(action)] || null;
    const authorityFor = (siteKey) => text(AUTHORITIES[text(siteKey)]);

    const commit = (action, context = {}, depth = 0) => {
      const def = definition(action);
      if (!def) return null;
      const s = normalize();
      const locationId = text(context.locationId) || currentLocationId();
      const siteKey = text(context.siteKey) || siteKeyFor(locationId);
      const jurisdiction = text(context.jurisdiction) || authorityFor(siteKey);
      const presentWitnesses = Array.isArray(context.witnesses)
        ? context.witnesses.map((entry) => ({ ...entry })) : witnessesFor(locationId);
      const witnessCount = context.witnessed === true ? Math.max(1, int(context.witnessCount, presentWitnesses.length || 1))
        : context.witnessed === false ? 0
          : int(context.witnessCount, 0) || presentWitnesses.length;
      const witnessed = witnessCount > 0;
      const reported = context.reported === true || (witnessed && !!jurisdiction && context.report !== false);
      const known = context.known === true || (reported && context.known !== false);
      const player = engine.state.modules.mainCharacter && engine.state.modules.mainCharacter.character;
      const record = {
        id: "crime_" + (s.record.length + 1) + "_" + engine.now.tick,
        action: text(action),
        label: text(def.label) || text(action),
        severity: Math.max(1, int(def.severity, 1)),
        fine: Math.max(0, int(def.fine, DEFAULT_FINE)),
        minutes: Math.max(10, int(def.minutes, DEFAULT_MINUTES)),
        siteKey, locationId, jurisdiction,
        victimId: text(context.victimId),
        actorName: player ? text(player.name) : "",
        witnessCount, witnessed, reported, known,
        witnesses: presentWitnesses.slice(0, 12),
        criminal: def.criminal !== false,
        resolved: false,
        atTick: engine.now.tick, at: engine.now.text
      };
      s.record.push(record);
      s.last = record;
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "crime:committed",
        text: `${record.label} committed${siteKey ? ` in ${siteKey}` : ""}.`,
        data: { ...record }
      }, depth);
      if (witnessed) {
        engine.fire({
          type: "crime:witnessed",
          text: `${record.label} was witnessed by ${witnessCount} ${witnessCount === 1 ? "person" : "people"}.`,
          data: { ...record }
        }, depth + 1);
      }
      if (reported) {
        engine.fire({
          type: "crime:reported",
          text: `The ${record.label.toLowerCase()} was reported.`,
          data: { ...record }
        }, depth + 1);
      }
      if (known) {
        engine.fire({
          type: "crime:known",
          text: `Authorities know about the ${record.label.toLowerCase()}.`,
          data: { ...record }
        }, depth + 1);
      }
      return record;
    };

    const knownCrimes = () => normalize().record.filter((entry) => entry.known && !entry.resolved);
    const authoritiesAware = () => knownCrimes().length > 0;

    const sentence = () => {
      const known = knownCrimes();
      const minutes = known.reduce((sum, entry) => sum + Math.max(10, int(entry.minutes, DEFAULT_MINUTES)), 0) || DEFAULT_MINUTES;
      const fine = known.reduce((sum, entry) => sum + Math.max(0, int(entry.fine, DEFAULT_FINE)), 0) || DEFAULT_FINE;
      return {
        minutes,
        fine,
        severity: known.reduce((sum, entry) => sum + Math.max(1, int(entry.severity, 1)), 0),
        crimes: known.map((entry) => ({ ...entry }))
      };
    };

    const jailPlayer = (context = {}, depth = 0) => {
      const s = normalize();
      if (s.jail) return s.jail;
      if (!knownCrimes().length) {
        // A guard can still hold a defeated troublemaker even if no formal crime was proven.
        commit("disturbance", { ...context, witnessed: true, reported: true, known: true }, depth + 1);
      }
      const penalty = sentence();
      s.jail = {
        jailed: true,
        site: JAIL_SITE,
        name: JAIL_NAME,
        reason: text(context.reason) || "Detained by the Greywatch watch.",
        sentenceMinutes: penalty.minutes,
        servedMinutes: 0,
        fine: penalty.fine,
        severity: penalty.severity,
        crimes: penalty.crimes,
        startedAtTick: engine.now.tick,
        startedAt: engine.now.text,
        releaseAtTick: engine.now.tick + Math.ceil(penalty.minutes / Math.max(1, int(engine.now.tickMinutes, 10)))
      };
      s.updatedAtTick = engine.now.tick;
      const mainModule = main();
      if (mainModule && typeof mainModule.setDefeat === "function"
        && (!mainModule.state || mainModule.state() !== "captured")) {
        mainModule.setDefeat("captured", { cause: s.jail.reason, captor: text(context.captor) }, depth + 1);
      }
      engine.fire({
        type: "crime:jailed",
        text: `You are taken to ${s.jail.name}. Sentence: ${s.jail.sentenceMinutes} minutes or ${s.jail.fine} gold.`,
        data: { ...s.jail }
      }, depth);
      moveTo(JAIL_SITE);
      return s.jail;
    };

    const release = (reason = "released", depth = 0) => {
      const s = normalize();
      if (!s.jail) return null;
      const jail = { ...s.jail };
      const resolved = new Set((jail.crimes || []).map((entry) => entry.id));
      for (const entry of s.record) if (entry && resolved.has(entry.id)) entry.resolved = true;
      s.jail = null;
      s.updatedAtTick = engine.now.tick;
      const mainModule = main();
      if (mainModule && typeof mainModule.revive === "function") mainModule.revive(depth + 1, 0.5);
      engine.fire({
        type: "crime:released",
        text: `You are released from ${jail.name} (${reason}).`,
        data: { ...jail, reason }
      }, depth);
      moveTo(RELEASE_SITE);
      return jail;
    };

    const payFine = (depth = 0) => {
      const s = normalize();
      if (!s.jail) return { ok: false, reason: "not_jailed" };
      const fine = s.jail.fine;
      const character = main();
      if (!character || typeof character.spendGold !== "function" || !character.spendGold(fine, "jail fine", depth)) {
        return { ok: false, reason: "gold", fine };
      }
      release("fine paid", depth + 1);
      return { ok: true, fine };
    };

    const serveTime = (minutes = 60, depth = 0) => {
      const s = normalize();
      if (!s.jail) return { ok: false, reason: "not_jailed" };
      const amount = Math.max(10, int(minutes, 60));
      const tick = Math.max(1, int(engine.now.tickMinutes, 10));
      const before = s.jail.servedMinutes;
      s.jail.servedMinutes = Math.min(s.jail.sentenceMinutes, before + amount);
      engine.step(Math.max(1, Math.ceil(amount / tick)));
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "crime:served",
        text: `You serve ${amount} minutes. ${Math.max(0, s.jail.sentenceMinutes - s.jail.servedMinutes)} remain.`,
        data: { ...s.jail, amount }
      }, depth);
      if (s.jail.servedMinutes >= s.jail.sentenceMinutes) {
        release("sentence served", depth + 1);
        return { ok: true, released: true };
      }
      return { ok: true, remaining: s.jail.sentenceMinutes - s.jail.servedMinutes };
    };

    const labor = (depth = 0) => {
      const s = normalize();
      if (!s.jail) return { ok: false, reason: "not_jailed" };
      const before = s.jail.servedMinutes;
      s.jail.servedMinutes = Math.min(s.jail.sentenceMinutes, before + LABOR_CREDIT);
      engine.step(Math.max(1, Math.ceil(LABOR_MINUTES / Math.max(1, int(engine.now.tickMinutes, 10)))));
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "crime:labor",
        text: `You work the jail labor detail. ${Math.max(0, s.jail.sentenceMinutes - s.jail.servedMinutes)} minutes remain.`,
        data: { ...s.jail, credit: LABOR_CREDIT }
      }, depth);
      if (s.jail.servedMinutes >= s.jail.sentenceMinutes) {
        release("sentence served with labor", depth + 1);
        return { ok: true, released: true };
      }
      return { ok: true, remaining: s.jail.sentenceMinutes - s.jail.servedMinutes };
    };

    const mod = {
      name: "crime", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        if (bound) return;
        bound = true;
        engine.on("event:player:captured", (e) => jailPlayer(e.data || {}, e.depth + 1));
        engine.on("event:mainCharacter:defeated", (e) => {
          const data = e.data || {};
          if (data.state !== "captured") return;
          jailPlayer({ reason: data.cause || "Captured by the watch", captor: data.captor || "" }, e.depth + 1);
        });
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.outcome !== "kill") return;
          if (text(data.initiative) === "enemy") return; // the enemy was the aggressor
          const victim = (characters().temp || {})[data.loserId] || (characters().named || {})[data.loserId];
          if (!victim) return;
          if (natureOf(victim) === "beast") return; // animals are not a settlement's citizens
          const relation = victim.relation ? Number(victim.relation.value) : 0;
          if (relation <= -31) return; // hostile enemies are not a crime
          commit("murder", {
            victimId: victim.id,
            locationId: victim.locationId,
            siteKey: siteKeyFor(victim.locationId)
          }, e.depth + 1);
        });
      },
      onLoad(eng) { engine = eng; normalize(); },
      commit,
      witnessesAt,
      knownCrimes,
      authoritiesAware,
      sentence,
      jailPlayer,
      release,
      payFine,
      serveTime,
      labor,
      jailed: () => !!normalize().jail,
      jailSite: () => JAIL_SITE,
      jail: () => normalize().jail ? { ...normalize().jail } : null,
      status() {
        const s = normalize();
        return { record: s.record.map((entry) => ({ ...entry })), known: knownCrimes(), jail: s.jail ? { ...s.jail } : null, last: s.last ? { ...s.last } : null };
      }
    };
    return mod;
  }
  global.createCrimeModule = createCrimeModule;
})(typeof window !== "undefined" ? window : globalThis);
