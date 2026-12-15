/* Faction and location standing module.
   Individual NPC relations stay on characters/town. Faction values, public/hidden
   memberships and location values live here. Existing TownData factions are reused and
   town.adjustFaction delegates here when the module is registered. */
(function (global) {
  "use strict";
  const D = global.FactionsData || {};
  const SET = D.settings || {};
  const TOWN = global.TownData || {};
  const EXTRA = Array.isArray(D.factions) ? D.factions : [];
  const TOWN_FACTIONS = Array.isArray(TOWN.factions) ? TOWN.factions : [];
  const BANDS = Array.isArray(D.bands) ? D.bands : [];
  const ROLE_FACTIONS = D.roleFactions && typeof D.roleFactions === "object" ? D.roleFactions : {};
  const ARCHETYPE_FACTIONS = D.archetypeFactions && typeof D.archetypeFactions === "object" ? D.archetypeFactions : {};
  const HIDDEN_MEMBERSHIP = D.hiddenMembership && typeof D.hiddenMembership === "object" ? D.hiddenMembership : {};
  const NPC_MEMBERSHIPS = D.npcMemberships && typeof D.npcMemberships === "object" ? D.npcMemberships : {};
  const LOCATION_DEFS = D.locations && typeof D.locations === "object" ? D.locations : {};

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
  const isBeast = (character) => natureOf(character) === "beast";

  const DEFS = (() => {
    const map = new Map();
    for (const faction of TOWN_FACTIONS) {
      if (!faction || !text(faction.key)) continue;
      map.set(text(faction.key), {
        key: text(faction.key), label: text(faction.label) || text(faction.key),
        description: text(faction.description), kind: "town", public: true, hidden: false,
        parent: "", sites: text(faction.site) ? [text(faction.site)] : [],
        hostileThreshold: int(SET.defaultHostileThreshold, -50),
        attackThreshold: int(SET.defaultAttackThreshold, -75)
      });
    }
    for (const faction of EXTRA) {
      if (!faction || !text(faction.key)) continue;
      const key = text(faction.key);
      map.set(key, {
        ...(map.get(key) || {}),
        ...faction,
        key,
        label: text(faction.label) || text(faction.key),
        public: faction.public !== false,
        hidden: faction.hidden === true,
        hostileThreshold: int(faction.hostileThreshold, int(SET.defaultHostileThreshold, -50)),
        attackThreshold: int(faction.attackThreshold, int(SET.defaultAttackThreshold, -75))
      });
    }
    return map;
  })();
  const BAND_BY_VALUE = (value) => BANDS.find((band) => value >= int(band.min, -100) && value <= int(band.max, 100)) || BANDS[0] || { key: "neutral", label: "Neutral" };

  function createFactionsModule() {
    let engine = null, bound = false;
    const S = () => engine.state.modules.factions;
    const characters = () => engine.state.modules.characters || { named: {}, temp: {} };
    const charModule = () => engine.modules.get("characters");
    const map = () => engine.modules.get("map");
    const locations = () => engine.state.modules.locations || {};

    const defaults = () => ({ values: {}, memberships: {}, discovered: {}, locations: {}, pendingAttackId: "", last: null, updatedAtTick: null });
    const normalize = () => {
      const s = engine.slice("factions", defaults());
      if (!s.values || typeof s.values !== "object") s.values = {};
      if (!s.memberships || typeof s.memberships !== "object") s.memberships = {};
      if (!s.discovered || typeof s.discovered !== "object") s.discovered = {};
      if (!s.locations || typeof s.locations !== "object") s.locations = {};
      for (const key of DEFS.keys()) {
        if (!Number.isFinite(Number(s.values[key]))) s.values[key] = 0;
      }
      for (const [key, def] of Object.entries(LOCATION_DEFS)) {
        if (!s.locations[key] || typeof s.locations[key] !== "object") {
          s.locations[key] = { value: 0, label: text(def.label) || key, lastHostileTick: null, lastReason: "" };
        }
        if (!Number.isFinite(Number(s.locations[key].value))) s.locations[key].value = 0;
      }
      if (typeof s.pendingAttackId !== "string") s.pendingAttackId = "";
      if (!s.last || typeof s.last !== "object") s.last = null;
      if (!Number.isFinite(Number(s.updatedAtTick))) s.updatedAtTick = null;
      return s;
    };

    // Import old town faction standings once so existing saves keep their reputation.
    const importTownStandings = () => {
      const town = engine.state.modules.town;
      if (!town || !town.factions || typeof town.factions !== "object") return;
      const s = normalize();
      for (const [key, value] of Object.entries(town.factions)) {
        if (!DEFS.has(key) || !Number.isFinite(Number(value))) continue;
        if (Math.round(Number(value)) === 0) continue;
        if (Math.round(Number(s.values[key]) || 0) === 0) s.values[key] = clamp(Math.round(Number(value)), -100, 100);
      }
    };

    const siteKeyFor = (locationId) => {
      const m = map();
      const site = m && typeof m.siteForLocation === "function" ? m.siteForLocation(locationId) : null;
      return site ? text(site.key) : text(locationId);
    };
    const currentLocationId = () => locations().currentId || "";

    const definition = (key) => DEFS.get(text(key)) || null;
    const value = (key) => {
      const s = normalize();
      const n = Number(s.values[text(key)]);
      return Number.isFinite(n) ? clamp(Math.round(n), -100, 100) : 0;
    };
    const bandFor = (number) => {
      const value = clamp(Math.round(Number(number) || 0), -100, 100);
      const band = BAND_BY_VALUE(value);
      return { ...band, value };
    };
    const view = (includeHidden = false) => [...DEFS.values()]
      .filter((def) => includeHidden || def.public !== false)
      .map((def) => ({ ...def, value: value(def.key), band: bandFor(value(def.key)) }));

    const adjust = (key, amount, reason = "", depth = 0) => {
      const def = definition(key);
      if (!def) return null;
      const s = normalize();
      const before = value(def.key);
      const delta = int(amount, 0);
      if (!delta) return before;
      s.values[def.key] = clamp(before + delta, -100, 100);
      const after = s.values[def.key];
      s.last = { key: def.key, label: def.label, before, value: after, amount: after - before, reason };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "factions:changed",
        text: `${def.label} standing ${after > before ? "rises" : "falls"} to ${after}${reason ? ` (${reason})` : ""}.`,
        data: { ...s.last, band: bandFor(after) }
      }, depth);
      // Compatibility with town panels/tests that still listen for this event.
      engine.fire({
        type: "town:factionChanged",
        text: "",
        data: { key: def.key, label: def.label, before, value: after, amount: after - before, reason }
      }, depth + 1);
      return after;
    };

    const locationState = (siteKey) => {
      const key = text(siteKey);
      if (!key) return null;
      const s = normalize();
      if (!s.locations[key] || typeof s.locations[key] !== "object") {
        const def = LOCATION_DEFS[key] || {};
        s.locations[key] = { value: 0, label: text(def.label) || key, lastHostileTick: null, lastReason: "" };
      }
      return s.locations[key];
    };
    const locationValue = (siteKey) => {
      const state = locationState(siteKey);
      return state ? clamp(Math.round(Number(state.value) || 0), -100, 100) : 0;
    };
    const adjustLocation = (siteKey, amount, reason = "", depth = 0) => {
      const state = locationState(siteKey);
      if (!state) return null;
      const before = locationValue(siteKey);
      const delta = int(amount, 0);
      if (!delta) return before;
      state.value = clamp(before + delta, -100, 100);
      state.lastReason = reason;
      const s = normalize();
      s.last = { siteKey: text(siteKey), label: state.label, before, value: state.value, amount: state.value - before, reason };
      s.updatedAtTick = engine.now.tick;
      engine.fire({
        type: "factions:locationChanged",
        text: `${state.label} standing ${state.value > before ? "rises" : "falls"} to ${state.value}${reason ? ` (${reason})` : ""}.`,
        data: { siteKey: text(siteKey), label: state.label, before, value: state.value, amount: state.value - before, reason }
      }, depth);
      return state.value;
    };

    const controllingFaction = (siteKey) => {
      const def = LOCATION_DEFS[text(siteKey)];
      return def && def.faction ? definition(def.faction) : null;
    };

    const hostileAt = (siteKey) => {
      const key = text(siteKey);
      const location = locationState(key);
      const def = LOCATION_DEFS[key] || {};
      const faction = controllingFaction(key);
      const locationThreshold = int(def.hostileThreshold, int(SET.locationHostileThreshold, -55));
      const attackThreshold = int(def.attackThreshold, int(SET.locationAttackThreshold, -80));
      const locationVal = locationValue(key);
      const factionVal = faction ? value(faction.key) : 0;
      const factionHostile = !!faction && factionVal <= int(faction.hostileThreshold, -50);
      const factionAttack = !!faction && factionVal <= int(faction.attackThreshold, -75);
      const byLocation = locationVal <= locationThreshold;
      const attack = byLocation ? locationVal <= attackThreshold : factionAttack;
      const hostile = byLocation || factionHostile;
      return {
        key, hostile, attack,
        locationValue: locationVal, factionKey: faction ? faction.key : "", factionValue: factionVal,
        faction, def, label: text(def.label) || key
      };
    };

    const mergeFactionList = (list) => {
      const seen = new Set();
      const out = [];
      for (const entry of Array.isArray(list) ? list : []) {
        const key = text(entry);
        if (!key || !DEFS.has(key) || seen.has(key)) continue;
        seen.add(key);
        out.push(key);
      }
      return out;
    };

    const generatedMembership = (data = {}) => {
      const role = text(data.role);
      const archetype = text(data.archetype && data.archetype.key ? data.archetype.key : data.archetype);
      const publicKeys = [];
      for (const key of ROLE_FACTIONS[role] || []) publicKeys.push(key);
      for (const key of ARCHETYPE_FACTIONS[archetype] || []) publicKeys.push(key);
      const explicit = data.factions && typeof data.factions === "object" ? data.factions : {};
      for (const key of explicit.public || []) publicKeys.push(key);
      const hiddenKeys = [];
      for (const key of explicit.hidden || []) hiddenKeys.push(key);
      if (!hiddenKeys.length) {
        const options = HIDDEN_MEMBERSHIP[role] || [];
        if (options.length && engine.rng.next() * 100 < int(SET.hiddenChancePercent, 8)) {
          hiddenKeys.push(options[Math.floor(engine.rng.next() * options.length)]);
        }
      }
      const pub = mergeFactionList(publicKeys).filter((key) => !mergeFactionList(hiddenKeys).includes(key));
      return { public: pub, hidden: mergeFactionList(hiddenKeys) };
    };

    const membershipFor = (id) => {
      const key = text(id);
      if (!key) return { public: [], hidden: [] };
      const chars = characters();
      const character = (chars.named || {})[key] || (chars.temp || {})[key];
      if (character && character.factions) {
        return {
          public: mergeFactionList(character.factions.public),
          hidden: mergeFactionList(character.factions.hidden)
        };
      }
      const s = normalize();
      const stored = s.memberships[key];
      if (stored) return { public: mergeFactionList(stored.public), hidden: mergeFactionList(stored.hidden) };
      const fixed = NPC_MEMBERSHIPS[key];
      if (fixed) return { public: mergeFactionList(fixed.public), hidden: mergeFactionList(fixed.hidden) };
      return { public: [], hidden: [] };
    };

    const assign = (id, data = {}, depth = 0) => {
      const key = text(id);
      if (!key) return null;
      const publicList = mergeFactionList(data.public);
      const hiddenList = mergeFactionList(data.hidden);
      const chars = characters();
      const character = (chars.named || {})[key] || (chars.temp || {})[key];
      if (character) {
        const charsMod = charModule();
        if (charsMod && typeof charsMod.setFactions === "function") {
          charsMod.setFactions(key, { public: publicList, hidden: hiddenList }, depth + 1);
          return membershipFor(key);
        }
        character.factions = { public: publicList, hidden: hiddenList };
        return { public: publicList, hidden: hiddenList };
      }
      const s = normalize();
      s.memberships[key] = { public: publicList, hidden: hiddenList };
      return { public: publicList, hidden: hiddenList };
    };

    const reveal = (id, factionKey, depth = 0) => {
      const key = text(id), faction = text(factionKey);
      if (!key || !DEFS.has(faction)) return null;
      const current = membershipFor(key);
      if (!current.hidden.includes(faction)) return current;
      const next = {
        public: mergeFactionList([...current.public, faction]),
        hidden: current.hidden.filter((entry) => entry !== faction)
      };
      assign(key, next, depth);
      const s = normalize();
      if (!Array.isArray(s.discovered[key])) s.discovered[key] = [];
      if (!s.discovered[key].includes(faction)) s.discovered[key].push(faction);
      engine.fire({
        type: "factions:revealed",
        text: `A concealed affiliation is revealed: ${DEFS.get(faction).label}.`,
        data: { id: key, faction, label: DEFS.get(faction).label }
      }, depth);
      return next;
    };

    const publicView = (id) => {
      const current = membershipFor(id);
      return current.public.map((key) => {
        const def = DEFS.get(key);
        return { key, label: def ? def.label : key, value: value(key), band: bandFor(value(key)) };
      });
    };

    const spawnEnforcers = (siteKey, hostile, locationId, depth = 0) => {
      const state = locationState(siteKey);
      if (!state) return 0;
      const cooldown = Math.max(1, int(SET.hostileSpawnCooldownTicks, 24));
      if (state.lastHostileTick !== null && engine.now.tick - int(state.lastHostileTick, 0) < cooldown) return 0;
      const faction = hostile.faction || definition(hostile.factionKey);
      if (!faction) return 0;
      const count = Math.max(1, int(SET.hostileSpawnCount, 1));
      const level = Math.max(1, int(engine.state.modules.mainCharacter && engine.state.modules.mainCharacter.character && engine.state.modules.mainCharacter.character.level, 1) + int(SET.hostileSpawnLevelBonus, 1));
      const charsMod = charModule();
      let latest = null;
      for (let i = 0; i < count; i++) {
        const data = {
          source: "faction_hostile",
          name: faction.enforcerRole || "Enforcer",
          role: faction.enforcerRole || "Enforcer",
          occupation: faction.enforcerRole || "Enforcer",
          archetype: faction.enforcerArchetype || "bandit",
          level,
          relation: { value: -85, type: "guard" },
          locationId,
          factions: { public: [faction.key], hidden: [] },
          tags: ["faction_hostile", "hostile_arrival"]
        };
        const npc = charsMod && typeof charsMod.spawn === "function"
          ? charsMod.spawn(depth + 1, data)
          : (engine.fire({ type: "character:spawn", text: "", data }, depth + 1), null);
        if (npc) latest = npc;
      }
      state.lastHostileTick = engine.now.tick;
      if (hostile.attack && locationId === currentLocationId() && latest) normalize().pendingAttackId = latest.id;
      engine.fire({
        type: "factions:hostile",
        text: `${faction.label} has marked you as an enemy at ${hostile.label}.`,
        data: { siteKey, locationId, factionKey: faction.key, label: faction.label, locationLabel: hostile.label, count, attack: hostile.attack }
      }, depth);
      return count;
    };

    const onSpawn = (data) => {
      if (!data || !data.id) return;
      if (["mob", "attraction", "corpse_event"].includes(text(data.source))) return;
      const fixed = NPC_MEMBERSHIPS[data.id];
      const current = membershipFor(data.id);
      if (fixed) {
        if (!current.public.length && !current.hidden.length) assign(data.id, fixed);
        return;
      }
      if (current.public.length || current.hidden.length) return;
      const generated = generatedMembership(data);
      if (generated.public.length || generated.hidden.length) assign(data.id, generated);
    };

    // A concealed affiliation can turn an ordinary NPC against the player when that hidden
    // faction is hostile. This is a general rule, not an assassin-specific exception.
    const checkHiddenHostility = (locationId, depth = 0) => {
      const chars = characters();
      const here = [...Object.values(chars.temp || {}), ...Object.values(chars.named || {})]
        .filter((character) => character && character.locationId === locationId && character.state === "alive"
          && character.source !== "faction_hostile");
      for (const character of here) {
        const hidden = membershipFor(character.id).hidden;
        if (!hidden.length) continue;
        const enemy = hidden.find((key) => {
          const def = definition(key);
          return def && value(key) <= int(def.attackThreshold, -75);
        });
        if (!enemy) continue;
        if (engine.rng.next() * 100 >= int(SET.hiddenAmbushChancePercent, 35)) continue;
        character.relation = { value: -85, type: (character.relation && character.relation.type) || "bandit" };
        normalize().pendingAttackId = character.id;
        engine.fire({
          type: "factions:hostile",
          text: `${character.name} drops the act. A concealed loyalty has marked you for death.`,
          data: {
            siteKey: siteKeyFor(locationId), locationId, factionKey: enemy,
            label: (definition(enemy) || {}).label || enemy, hidden: true, attack: true,
            id: character.id, name: character.name
          }
        }, depth);
        return character;
      }
      return null;
    };

    const mod = {
      name: "factions", depends: ["characters"],
      init(eng) {
        engine = eng;
        normalize();
        importTownStandings();
        if (bound) return;
        bound = true;
        engine.on("event:character:spawned", (e) => onSpawn(e.data || {}));
        engine.on("event:location:visited", (e) => {
          const data = e.data || {};
          if (!data.id) return;
          const siteKey = siteKeyFor(data.id);
          locationState(siteKey);
          const hostile = hostileAt(siteKey);
          if (hostile.hostile) spawnEnforcers(siteKey, hostile, data.id, e.depth + 1);
          else checkHiddenHostility(data.id, e.depth + 1);
        });
        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.loserId === "main") return;
          const chars = characters();
          const loser = (chars.temp || {})[data.loserId] || (chars.named || {})[data.loserId];
          if (!loser) return;
          // Animals and monsters have no faction or settlement standing. Only intelligent
          // races carry a public allegiance that violence can damage.
          if (isBeast(loser)) return;
          const current = membershipFor(loser.id);
          const multiplier = text(data.initiative) === "enemy" ? 0.5 : 1;
          const base = data.outcome === "kill" ? -12 : data.outcome === "capture" ? -8 : data.outcome === "incapacitated" ? -4 : -5;
          // Only the victim's actual affiliation reacts here. Local jurisdiction reacts to
          // known crimes (below), so a hostile bandit does not damage the town just because
          // the fight happened there.
          for (const key of current.public) adjust(key, Math.round(base * multiplier), `attack on ${loser.name}`, e.depth + 1);
        });
        engine.on("event:crime:known", (e) => {
          const data = e.data || {};
          const siteKey = text(data.siteKey);
          if (!siteKey) return;
          const severity = Math.max(1, int(data.severity, 1));
          adjustLocation(siteKey, -severity * 2, `crime: ${data.label || data.action || "offence"}`, e.depth + 1);
          // Murder already adjusted the victim's faction in the combat handler; avoid a
          // second faction penalty here. Other crimes still hit the controlling authority.
          if (text(data.action) === "murder") return;
          const controlling = controllingFaction(siteKey);
          const key = controlling ? controlling.key : "town_guard";
          if (DEFS.has(key)) adjust(key, -severity * 2, `crime: ${data.label || data.action || "offence"}`, e.depth + 1);
        });
        engine.on("event:factions:probe", (e) => {
          const data = e.data || {};
          const current = membershipFor(data.id);
          if (!current.hidden.length) return;
          const player = engine.state.modules.mainCharacter && engine.state.modules.mainCharacter.character;
          const cunning = Number(player && player.stats && player.stats.cun) || 5;
          const chance = clamp(25 + (cunning - 5) * 4, 5, 85);
          if (engine.rng.next() * 100 >= chance) return;
          reveal(data.id, current.hidden[0], e.depth + 1);
        });
        engine.on("event:dialogue:outcome", (e) => {
          const data = e.data || {};
          for (const entry of Array.isArray(data.factionDeltas) ? data.factionDeltas : []) {
            if (entry && entry.key) adjust(entry.key, int(entry.amount, 0), `conversation with ${data.npcName || "an NPC"}`, e.depth + 1);
          }
          if (data.siteKey && Number.isFinite(Number(data.locationDelta))) {
            adjustLocation(data.siteKey, int(data.locationDelta, 0), `conversation with ${data.npcName || "an NPC"}`, e.depth + 1);
          }
        });
      },
      onLoad(eng) { engine = eng; normalize(); importTownStandings(); },
      value, view, bandFor, adjust,
      locationValue, adjustLocation, hostileAt, controllingFaction,
      enforceAt: (siteKey, locationId = "", depth = 0) => {
        const hostile = hostileAt(siteKey);
        if (!hostile.hostile) return 0;
        return spawnEnforcers(siteKey, hostile, text(locationId) || currentLocationId(), depth);
      },
      membershipFor, assign, reveal, publicView,
      checkHiddenHostility,
      consumePendingAttack() {
        const s = normalize();
        const id = text(s.pendingAttackId);
        s.pendingAttackId = "";
        if (!id) return null;
        const chars = characters();
        const npc = (chars.temp || {})[id] || (chars.named || {})[id] || null;
        if (!npc || (npc.state && npc.state !== "alive") || !npc.stats || npc.stats.hpCurrent <= 0) return null;
      if (npc.locationId && npc.locationId !== currentLocationId()) return null;
        return npc;
      },
      definitions: () => [...DEFS.values()].map((def) => ({ ...def })),
      status() {
        const s = normalize();
        return { factions: view(true), locations: Object.entries(s.locations).map(([key, entry]) => ({ key, ...entry })), last: s.last ? { ...s.last } : null };
      }
    };
    return mod;
  }
  global.createFactionsModule = createFactionsModule;
})(typeof window !== "undefined" ? window : globalThis);
