/* NPC module v0.3 - persistent character cards, memory, witnesses and gossip
 *
 * Owns one JSON-safe slice: { cards, memories, last, lastMemory, updatedAtTick,
 * lastError }. Cards and memory records are keyed by the existing NPC id, so saving
 * twice updates instead of duplicating. The module never reads another module's slice;
 * validated data arrives from the UI after the card/memory managers have processed it.
 *
 * This is game state and is saved with the normal save system. Model weights and the AI
 * runtime stay outside saves.
 */
(function (global) {
  "use strict";

  const DEFAULTS = () => ({ cards: {}, memories: {}, last: null, lastMemory: null, updatedAtTick: null, lastError: null });

  function copy(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function textValue(value, max = 400) {
    if (value == null) return "";
    return String(value).replace(/\s+/g, " ").trim().slice(0, max);
  }

  function createNpcModule() {
    let engine = null;
    let bound = false;

    const S = () => engine.slice("npc", DEFAULTS());
    const manager = () => global.NpcCharacterCards || null;
    const memoryManager = () => global.NpcMemory || null;

    const TEMP_KEY_PREFIX = "npc_temp_memories_v1";
    let tempIds = new Set();
    let tempLocations = new Map();
    const tempFallback = new Map();

    function tempStorageKey() {
      const seed = engine && engine.state && engine.state.seed ? String(engine.state.seed) : "default";
      return `${TEMP_KEY_PREFIX}:${seed}`;
    }

    function tempStorageGet() {
      const key = tempStorageKey();
      try {
        if (global.localStorage) return global.localStorage.getItem(key);
      } catch (_error) { /* private mode */ }
      return tempFallback.has(key) ? tempFallback.get(key) : null;
    }

    function tempStorageSet(value) {
      const key = tempStorageKey();
      try {
        if (global.localStorage) {
          global.localStorage.setItem(key, value);
          return;
        }
      } catch (_error) { /* private mode */ }
      tempFallback.set(key, value);
    }

    function readTempStore() {
      const raw = tempStorageGet();
      if (!raw) return { version: 1, memories: {} };
      let data;
      try { data = JSON.parse(raw); } catch (_error) { return { version: 1, memories: {} }; }
      const memories = {};
      const managerForMemory = memoryManager();
      const source = data && data.memories && typeof data.memories === "object" ? data.memories : {};
      for (const [id, entry] of Object.entries(source)) {
        if (!entry || typeof entry !== "object" || !entry.memory) continue;
        const checked = managerForMemory ? managerForMemory.validateRecord(entry.memory) : { ok: true, memory: entry.memory };
        if (!checked.ok) continue;
        memories[String(id)] = {
          locationId: String(entry.locationId || ""),
          memory: copy(checked.memory)
        };
      }
      return { version: 1, memories };
    }

    function writeTempStore(store) {
      try {
        tempStorageSet(JSON.stringify(store));
      } catch (_error) { /* preference only */ }
    }

    function getTempEntry(id) {
      const key = String(id || "");
      if (!key) return null;
      return readTempStore().memories[key] || null;
    }

    function saveTempMemory(memory, locationId) {
      const id = String(memory && memory.npc_id || "");
      if (!id) return { created: false, updated: false };
      const store = readTempStore();
      const previous = store.memories[id] || null;
      const next = copy(memory);
      if (previous) {
        next.createdAt = previous.memory.createdAt || next.createdAt;
        next.createdAtTick = previous.memory.createdAtTick != null ? previous.memory.createdAtTick : next.createdAtTick;
      }
      store.memories[id] = { locationId: String(locationId || ""), memory: next };
      writeTempStore(store);
      return { created: !previous, updated: !!previous };
    }

    function removeTempMemory(id) {
      const key = String(id || "");
      if (!key) return false;
      const store = readTempStore();
      if (!store.memories[key]) return false;
      delete store.memories[key];
      writeTempStore(store);
      return true;
    }

    function promoteTempMemory(id) {
      const key = String(id || "");
      if (!key) return null;
      const store = readTempStore();
      const entry = store.memories[key];
      if (!entry) return null;
      delete store.memories[key];
      writeTempStore(store);
      return copy(entry.memory);
    }

    function registerTempSpawn(data = {}) {
      if (!data || !data.id || data.saved === true) return;
      if (data.journalExempt === true || data.namedOrigin === "world") return;
      const id = String(data.id);
      tempIds.add(id);
      if (data.locationId) tempLocations.set(id, String(data.locationId));
    }

    function clearTempMemories(ids = []) {
      const s = S();
      const store = readTempStore();
      let changed = false;
      for (const id of ids || []) {
        const key = String(id || "");
        if (!key) continue;
        tempIds.delete(key);
        tempLocations.delete(key);
        if (store.memories[key]) {
          delete store.memories[key];
          changed = true;
          if (s.lastMemory === key) s.lastMemory = Object.keys(s.memories)[0] || null;
        }
      }
      if (changed) writeTempStore(store);
    }

    function syncTempNpcs(input = {}) {
      const ids = Array.isArray(input.ids) ? input.ids.map(String) : [];
      tempIds = new Set(ids);
      const locationId = input.locationId ? String(input.locationId) : "";
      if (locationId) {
        for (const id of tempIds) tempLocations.set(id, locationId);
      }
      const s = S();
      const store = readTempStore();
      let changed = false;
      for (const [id, entry] of Object.entries(store.memories)) {
        const keep = tempIds.has(id) && (!locationId || !entry.locationId || entry.locationId === locationId);
        if (!keep) {
          delete store.memories[id];
          if (s.lastMemory === id) s.lastMemory = Object.keys(s.memories)[0] || null;
          changed = true;
        }
      }
      if (changed) writeTempStore(store);
    }

    function clearOtherLocationMemories(locationId) {
      const loc = String(locationId || "");
      if (!loc) return;
      const s = S();
      const store = readTempStore();
      let changed = false;
      for (const [id, entry] of Object.entries(store.memories)) {
        if (entry.locationId && entry.locationId !== loc) {
          delete store.memories[id];
          tempIds.delete(id);
          tempLocations.delete(id);
          if (s.lastMemory === id) s.lastMemory = Object.keys(s.memories)[0] || null;
          changed = true;
        }
      }
      if (changed) writeTempStore(store);
    }

    function normaliseAll() {
      const s = S();
      if (!s.cards || typeof s.cards !== "object" || Array.isArray(s.cards)) s.cards = {};
      if (!s.memories || typeof s.memories !== "object" || Array.isArray(s.memories)) s.memories = {};
      const cards = manager();
      if (!cards) {
        s.lastError = "The character-card manager is not loaded.";
        return;
      }
      const recovered = {};
      let failures = 0;
      for (const [key, raw] of Object.entries(s.cards)) {
        const result = cards.validateCard(raw);
        if (!result.ok) {
          failures += 1;
          continue;
        }
        const card = result.card;
        card.id = card.id || key;
        const id = String(card.id);
        const previous = recovered[id];
        if (previous && String(previous.updatedAt || "") > String(card.updatedAt || "")) continue;
        recovered[id] = card;
      }
      s.cards = recovered;

      const memories = memoryManager();
      const recoveredMemories = {};
      let memoryFailures = 0;
      if (memories) {
        for (const [key, raw] of Object.entries(s.memories)) {
          const result = memories.validateRecord(raw);
          if (!result.ok) {
            memoryFailures += 1;
            continue;
          }
          const memory = result.memory;
          memory.npc_id = memory.npc_id || key;
          recoveredMemories[String(memory.npc_id)] = memory;
        }
        s.memories = recoveredMemories;
      }

      const tempStore = readTempStore();
      s.last = s.last && recovered[s.last] ? s.last : (Object.keys(recovered)[0] || null);
      s.lastMemory = s.lastMemory && (recoveredMemories[s.lastMemory] || tempStore.memories[s.lastMemory])
        ? s.lastMemory : (Object.keys(recoveredMemories)[0] || Object.keys(tempStore.memories)[0] || null);
      s.updatedAtTick = Number.isFinite(Number(s.updatedAtTick)) ? Math.round(Number(s.updatedAtTick)) : null;
      const messages = [];
      if (failures) messages.push(`${failures} character card${failures === 1 ? "" : "s"}`);
      if (memoryFailures) messages.push(`${memoryFailures} memory record${memoryFailures === 1 ? "" : "s"}`);
      s.lastError = messages.length ? `${messages.join(" and ")} could not be recovered and were skipped.` : null;
    }

    const capacity = () => {
      const settings = global.ResidenceData && global.ResidenceData.settings;
      return Math.max(1, Math.round(Number(settings && settings.capacity) || 20));
    };
    const canSave = (id) => {
      const s = S();
      const key = String(id || "");
      const named = engine && engine.modules ? engine.modules.get("named") : null;
      const chars = engine && engine.state && engine.state.modules ? engine.state.modules.characters || {} : {};
      const character = key ? (chars.named || {})[key] || (chars.temp || {})[key] : null;
      if ((character && character.journalExempt === true) || (key && named && typeof named.isNamed === "function" && named.isNamed(key))) {
        return { ok: false, reason: "named", count: Object.keys(s.cards).length, capacity: capacity(), message: "Named residents stay in their own world record, not your journal." };
      }
      if (key && s.cards[key]) return { ok: true, existing: true, count: Object.keys(s.cards).length, capacity: capacity() };
      const count = Object.keys(s.cards).length;
      if (count >= capacity()) return { ok: false, reason: "full", count, capacity: capacity(), message: "Your journal is full. Forget someone?" };
      return { ok: true, count, capacity: capacity() };
    };

    function save(card, depth = 0) {
      const cards = manager();
      if (!cards) return { ok: false, errors: ["The character-card manager is not loaded."] };
      const checked = cards.validateCard(card);
      if (!checked.ok) return { ok: false, errors: checked.errors };
      const s = S();
      const id = checked.card.id;
      const previous = s.cards[id] || null;
      const allowed = canSave(id);
      if (!allowed.ok) return { ok: false, reason: allowed.reason, message: allowed.message, errors: [allowed.message] };
      if (previous) {
        checked.card.createdAt = previous.createdAt || checked.card.createdAt;
        checked.card.createdAtTick = previous.createdAtTick != null ? previous.createdAtTick : checked.card.createdAtTick;
      }
      checked.card.updatedAt = engine.now.text;
      checked.card.updatedAtTick = engine.now.tick;
      if (!checked.card.createdAt) {
        checked.card.createdAt = engine.now.text;
        checked.card.createdAtTick = engine.now.tick;
      }
      s.cards[id] = copy(checked.card);
      s.last = id;
      s.updatedAtTick = engine.now.tick;
      s.lastError = null;
      engine.fire({
        type: "npc:cardSaved",
        data: {
          id,
          name: checked.card.name,
          created: !previous,
          updated: !!previous,
          fallback: !!checked.card.generation.fallback
        }
      }, depth + 1);
      return { ok: true, card: copy(s.cards[id]), created: !previous, updated: !!previous };
    }

    function remove(id, depth = 0) {
      const s = S();
      const key = String(id || "");
      if (!key || !s.cards[key]) return { ok: false, errors: ["No character card with that id."] };
      const name = s.cards[key].name;
      delete s.cards[key];
      if (s.last === key) s.last = Object.keys(s.cards)[0] || null;
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "npc:cardRemoved", data: { id: key, name } }, depth + 1);
      return { ok: true, id: key, name };
    }

    function get(id) {
      const s = S();
      return s.cards[String(id || "")] ? copy(s.cards[String(id || "")]) : null;
    }

    function has(id) {
      return !!S().cards[String(id || "")];
    }

    function list() {
      return Object.values(S().cards)
        .slice()
        .sort((a, b) => {
          const updated = String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
          return updated || String(a.name || "").localeCompare(String(b.name || ""));
        })
        .map(copy);
    }

    function count() {
      return Object.keys(S().cards).length;
    }

    function exportCard(id) {
      const card = get(id);
      return card ? JSON.stringify(card, null, 2) : null;
    }

    function importCharacterHistory(memory, character) {
      const memories = memoryManager();
      if (!memories || !memory || !character) return 0;
      const map = {
        talk: { kind: "player_interaction", importance: 3 },
        topic: { kind: "player_interaction", importance: 3 },
        trade: { kind: "trade", importance: 4 },
        fight: { kind: "combat", importance: 5 },
        win: { kind: "combat", importance: 6 },
        loss: { kind: "combat", importance: 5 },
        relation: { kind: "player_interaction", importance: 5 }
      };
      const interactions = character.memory && Array.isArray(character.memory.interactions)
        ? character.memory.interactions.slice(-20) : [];
      let imported = 0;
      for (const entry of interactions) {
        const summary = String(entry && entry.summary || "").trim();
        if (!summary) continue;
        const info = map[entry.type] || { kind: "player_interaction", importance: 3 };
        const added = memories.addEpisode(memory, {
          event: summary,
          importance: info.importance,
          kind: info.kind,
          source: "game_event",
          confidence: 1,
          tags: ["imported", entry.type || "event"],
          timestamp: Math.max(0, Math.round(Number(entry.tick) || 0)),
          at: textValue(entry.at, 40),
          importanceNote: "imported"
        }, {
          now: { text: textValue(entry.at, 40), tick: Math.max(0, Math.round(Number(entry.tick) || 0)) },
          force: true,
          allowSimilar: true
        });
        if (added) imported += 1;
      }
      memories.compact(memory);
      return imported;
    }

    function registerSavedNpc(character, extras = {}, depth = 0) {
      if (!character || !character.id) return { ok: false, errors: ["A saved NPC snapshot is required."] };
      const id = String(character.id);
      const named = engine && engine.modules ? engine.modules.get("named") : null;
      if (character.journalExempt === true || (named && typeof named.isNamed === "function" && named.isNamed(id))) {
        return { ok: false, reason: "named", message: "Named residents stay in their own world record, not your journal.", errors: ["Named residents stay in their own world record, not your journal."], id };
      }
      const s = S();
      const allowed = canSave(id);
      if (!allowed.ok) return { ok: false, reason: allowed.reason, message: allowed.message, errors: [allowed.message], id };
      tempIds.delete(id);
      const promoted = promoteTempMemory(id);
      if (promoted && !s.memories[id]) s.memories[id] = promoted;
      const cards = manager();
      const memories = memoryManager();
      const playerName = extras.playerName
        || (character.memory && character.memory.player && character.memory.player.name)
        || "";
      let cardResult = null;
      let memoryResult = null;
      if (cards) {
        const existing = s.cards[id] || null;
        if (!existing || extras.refreshCard !== false) {
          try {
            const snapshot = cards.buildSnapshot({
              id,
              character,
              profile: extras.profile || null,
              townNpc: extras.townNpc || null,
              locationName: extras.locationName || "",
              factions: extras.factions || (character.factions && character.factions.public) || [],
              playerName
            });
            const built = cards.createCard({ snapshot, existing, now: engine.now });
            if (built.ok) cardResult = save(built.card, depth);
          } catch (error) {
            console.warn("[npc] could not create a card for the saved NPC", error);
          }
        }
      }
      if (memories) {
        let memory = s.memories[id] || null;
        if (!memory) {
          memory = memories.createRecord({
            npcId: id,
            npcName: character.name || id,
            playerName,
            relation: character.relation,
            now: engine.now
          });
        } else {
          memory.npc_name = character.name || memory.npc_name;
          memories.updateRelationship(memory, character.relation, engine.now);
          memories.updatePlayerName(memory, playerName);
        }
        const imported = importCharacterHistory(memory, character);
        memories.compact(memory);
        memoryResult = saveMemory(memory, depth);
        if (memoryResult && memoryResult.ok) memoryResult.imported = imported;
      }
      return {
        ok: !!(cardResult && cardResult.ok) || !!(memoryResult && memoryResult.ok),
        id,
        card: cardResult && cardResult.ok ? cardResult.card : (s.cards[id] || null),
        memory: memoryResult && memoryResult.ok ? memoryResult.memory : (s.memories[id] || null),
        createdCard: !!(cardResult && cardResult.ok && cardResult.created),
        createdMemory: !!(memoryResult && memoryResult.ok && memoryResult.created),
        imported: memoryResult ? memoryResult.imported || 0 : 0
      };
    }

    function ensureMemoryRecord(id, name, relation, now) {
      const memories = memoryManager();
      if (!memories) return null;
      let memory = getMemory(id);
      if (!memory) {
        memory = memories.createRecord({
          npcId: id,
          npcName: name || id,
          relation: relation || { value: 0, type: "neutral" },
          now: now || engine.now
        });
      } else {
        if (name) memory.npc_name = textValue(name, 120);
        if (relation) memories.updateRelationship(memory, relation, now || engine.now);
      }
      return memory;
    }

    function witnessCrime(data = {}, depth = 0) {
      const memories = memoryManager();
      if (!memories) return { ok: false, errors: ["memory manager missing"] };
      const witnesses = Array.isArray(data.witnesses) ? data.witnesses : [];
      const actor = textValue(data.actorName, 80) || "The player";
      const label = textValue(data.label || data.action, 80) || "a crime";
      let added = 0;
      for (const witness of witnesses) {
        const id = textValue(witness && witness.id, 80);
        if (!id || id === "main") continue;
        const memory = ensureMemoryRecord(id, witness.name, witness.relation, engine.now);
        if (!memory) continue;
        const proposal = {
          remember: true,
          importance: Math.max(4, Math.min(10, 4 + (Number(data.severity) || 1))),
          kind: "witnessed",
          event: `You witnessed ${actor} commit ${label}.`,
          tags: ["crime", data.action || "crime", "witnessed"],
          source: "witnessed",
          confidence: 1,
          knowledge: [{ fact: `You saw ${actor} commit ${label}.`, source: "witnessed", confidence: 1 }],
          commitment: null,
          opinion: {
            subject: "player",
            sentiment: -Math.max(1, Math.min(3, Number(data.severity) || 1)),
            reason: `Witnessed ${label}.`
          }
        };
        const applied = memories.applyProposal(memory, proposal, {
          now: engine.now,
          playerName: actor === "The player" ? "" : actor,
          npcName: memory.npc_name,
          relation: witness.relation || memory.player_relationship,
          locationId: data.locationId
        });
        if (applied.added) {
          saveMemory(applied.memory, depth);
          added += 1;
        }
      }
      return { ok: true, added };
    }

    function witnessIncident(data = {}, depth = 0) {
      const memories = memoryManager();
      if (!memories) return { ok: false, errors: ["memory manager missing"] };
      const participants = Array.isArray(data.participants) ? data.participants : [];
      const title = textValue(data.title || data.templateId, 120) || "an incident";
      let added = 0;
      for (const participant of participants) {
        const id = textValue(participant && participant.id, 80);
        if (!id || id === "main") continue;
        const memory = ensureMemoryRecord(id, participant.name, null, engine.now);
        if (!memory) continue;
        const proposal = {
          remember: true,
          importance: 6,
          kind: "witnessed",
          event: `You were caught up in ${title}.`,
          tags: ["incident", "witnessed"],
          source: "witnessed",
          confidence: 1,
          knowledge: [],
          commitment: null,
          opinion: null
        };
        const applied = memories.applyProposal(memory, proposal, {
          now: engine.now,
          npcName: memory.npc_name,
          locationId: data.locationId
        });
        if (applied.added) {
          saveMemory(applied.memory, depth);
          added += 1;
        }
      }
      return { ok: true, added };
    }

    function shareMemory(input = {}, depth = 0) {
      const memories = memoryManager();
      if (!memories) return { ok: false, errors: ["memory manager missing"] };
      const from = textValue(input.from, 80);
      const to = textValue(input.to, 80);
      const episodeId = textValue(input.episodeId, 80);
      if (!from || !to || from === to || !episodeId) {
        return { ok: false, errors: ["shareMemory needs different from/to NPC ids and an episode id."] };
      }
      const s = S();
      const sourceMemory = getMemory(from);
      if (!sourceMemory) return { ok: false, errors: ["No source memory record."] };
      const targetMemory = ensureMemoryRecord(to, input.toName || to, null, engine.now);
      if (!targetMemory) return { ok: false, errors: ["No target memory record."] };
      const shared = memories.shareEpisode(sourceMemory, targetMemory, episodeId, {
        source: input.source || "rumor",
        confidence: input.confidence,
        viaNpcId: input.viaNpcId || from,
        now: engine.now,
        mood: input.mood
      });
      if (!shared.added) return { ok: false, reason: shared.reason, from, to };
      const saved = saveMemory(targetMemory, depth);
      if (!saved.ok) return saved;
      engine.fire({
        type: "npc:memoryShared",
        data: {
          from, to, episodeId,
          newEpisodeId: shared.episode.id,
          source: input.source || "rumor"
        }
      }, depth + 1);
      return { ok: true, from, to, episode: shared.episode, memory: saved.memory };
    }

    function importCard(raw, depth = 0) {
      let card = raw;
      if (typeof raw === "string") {
        try {
          card = JSON.parse(raw);
        } catch (error) {
          return { ok: false, errors: [`Invalid card JSON: ${error.message}`] };
        }
      }
      return save(card, depth);
    }

    function saveMemory(record, depth = 0) {
      const memories = memoryManager();
      if (!memories) return { ok: false, errors: ["The memory manager is not loaded."] };
      const checked = memories.validateRecord(record);
      if (!checked.ok) return { ok: false, errors: checked.errors };
      const s = S();
      const id = checked.memory.npc_id;
      const tempEntry = getTempEntry(id);
      const temporary = tempIds.has(id) || !!tempEntry;
      checked.memory.updatedAt = engine.now.text;
      checked.memory.updatedAtTick = engine.now.tick;
      if (!checked.memory.createdAt) {
        checked.memory.createdAt = engine.now.text;
        checked.memory.createdAtTick = engine.now.tick;
      }
      if (temporary) {
        const locationId = tempLocations.get(id) || (tempEntry && tempEntry.locationId) || "";
        const saved = saveTempMemory(checked.memory, locationId);
        s.lastMemory = id;
        s.updatedAtTick = engine.now.tick;
        s.lastError = null;
        engine.fire({
          type: "npc:memorySaved",
          data: {
            npcId: id,
            name: checked.memory.npc_name,
            episodes: checked.memory.episodic_memories.length,
            knowledge: checked.memory.knowledge.length,
            commitments: checked.memory.commitments.filter((entry) => entry.status === "open").length,
            created: saved.created,
            updated: saved.updated,
            temporary: true
          }
        }, depth + 1);
        const stored = getTempEntry(id);
        return { ok: true, memory: stored ? copy(stored.memory) : copy(checked.memory), created: saved.created, updated: saved.updated, temporary: true };
      }
      const previous = s.memories[id] || null;
      if (previous) {
        checked.memory.createdAt = previous.createdAt || checked.memory.createdAt;
        checked.memory.createdAtTick = previous.createdAtTick != null ? previous.createdAtTick : checked.memory.createdAtTick;
      }
      s.memories[id] = copy(checked.memory);
      s.lastMemory = id;
      s.updatedAtTick = engine.now.tick;
      s.lastError = null;
      engine.fire({
        type: "npc:memorySaved",
        data: {
          npcId: id,
          name: checked.memory.npc_name,
          episodes: checked.memory.episodic_memories.length,
          knowledge: checked.memory.knowledge.length,
          commitments: checked.memory.commitments.filter((entry) => entry.status === "open").length,
          created: !previous,
          updated: !!previous,
          temporary: false
        }
      }, depth + 1);
      return { ok: true, memory: copy(s.memories[id]), created: !previous, updated: !!previous, temporary: false };
    }

    function removeMemory(id, depth = 0) {
      const s = S();
      const key = String(id || "");
      const persistent = s.memories[key] || null;
      const temp = getTempEntry(key);
      if (!key || (!persistent && !temp)) return { ok: false, errors: ["No memory record with that id."] };
      const name = persistent ? persistent.npc_name : temp.memory.npc_name;
      if (persistent) {
        delete s.memories[key];
        if (s.lastMemory === key) s.lastMemory = Object.keys(s.memories)[0] || null;
      }
      if (temp) {
        removeTempMemory(key);
        tempIds.delete(key);
        tempLocations.delete(key);
        if (s.lastMemory === key) s.lastMemory = Object.keys(s.memories)[0] || null;
      }
      s.updatedAtTick = engine.now.tick;
      engine.fire({ type: "npc:memoryRemoved", data: { npcId: key, name, temporary: !!temp && !persistent } }, depth + 1);
      return { ok: true, npcId: key, name };
    }

    function getMemory(id) {
      const s = S();
      const key = String(id || "");
      if (s.memories[key]) return copy(s.memories[key]);
      const temp = getTempEntry(key);
      return temp ? copy(temp.memory) : null;
    }

    function hasMemory(id) {
      const key = String(id || "");
      return !!S().memories[key] || !!getTempEntry(key);
    }

    function listMemories() {
      const persistent = Object.values(S().memories);
      const temporary = Object.values(readTempStore().memories).map((entry) => entry.memory);
      return [...persistent, ...temporary]
        .slice()
        .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
        .map(copy);
    }

    function memoryCount() {
      return Object.keys(S().memories).length + Object.keys(readTempStore().memories).length;
    }

    function exportMemory(id) {
      const memory = getMemory(id);
      return memory ? JSON.stringify(memory, null, 2) : null;
    }

    function importMemory(raw, depth = 0) {
      let memory = raw;
      if (typeof raw === "string") {
        try {
          memory = JSON.parse(raw);
        } catch (error) {
          return { ok: false, errors: [`Invalid memory JSON: ${error.message}`] };
        }
      }
      return saveMemory(memory, depth);
    }

    return {
      name: "npc",
      version: "0.3",
      depends: [],

      init(eng) {
        engine = eng;
        if (!bound) {
          bound = true;
          engine.on("event:character:saved", (event) => {
            const character = event && event.data && event.data.character;
            if (character) registerSavedNpc(character, { refreshCard: false }, event.depth + 1);
          });
          engine.on("event:crime:witnessed", (event) => {
            if (event && event.data) witnessCrime(event.data, event.depth + 1);
          });
          engine.on("event:world:incident", (event) => {
            if (event && event.data) witnessIncident(event.data, event.depth + 1);
          });
          engine.on("event:character:spawned", (event) => registerTempSpawn((event && event.data) || {}));
          engine.on("event:character:tempCleared", (event) => {
            const data = (event && event.data) || {};
            clearTempMemories(Array.isArray(data.ids) ? data.ids : []);
          });
          engine.on("event:location:visited", (event) => {
            const data = (event && event.data) || {};
            clearOtherLocationMemories(data.id || data.locationId || "");
          });
          engine.on("event:location:changed", (event) => {
            const data = (event && event.data) || {};
            clearOtherLocationMemories(data.id || data.locationId || "");
          });
        }
        S();
        normaliseAll();
      },

      onLoad(eng) {
        engine = eng;
        normaliseAll();
      },

      save,
      remove,
      get,
      has,
      list,
      count,
      exportCard,
      importCard,
      registerSavedNpc,
      canSave,
      capacity,
      saveMemory,
      removeMemory,
      getMemory,
      hasMemory,
      listMemories,
      memoryCount,
      exportMemory,
      importMemory,
      shareMemory,
      witnessCrime,
      witnessIncident,
      syncTempNpcs,

      last: () => {
        const id = S().last;
        return id ? get(id) : null;
      },

      lastMemory: () => {
        const id = S().lastMemory;
        return id ? getMemory(id) : null;
      },

      status: () => {
        const s = S();
        return {
          count: count(),
          memoryCount: memoryCount(),
          tempMemoryCount: Object.keys(readTempStore().memories).length,
          last: s.last,
          lastMemory: s.lastMemory,
          updatedAtTick: s.updatedAtTick,
          lastError: s.lastError
        };
      }
    };
  }

  global.createNpcModule = createNpcModule;
  if (typeof module !== "undefined" && module.exports) module.exports = { createNpcModule };
})(typeof window !== "undefined" ? window : globalThis);
