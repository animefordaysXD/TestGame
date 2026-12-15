/* Main character module v0.8 — one player character with a profile picture, base stats,
   optional starting-build metadata and a humanoid body. The UI calls
   save()/prepareImage()/connectFolder() directly; other modules read the state slice or
   listen for mainCharacter:saved / mainCharacter:statChanged. The creator supplies
   starting stats through mainCharacter:create. Location, action, travel and combat effects
   are applied here through the event bus. See ENGINE_SPEC.md. */
(function (global) {
  "use strict";
  const D = global.MainCharacterData;
  const CS = global.CharacterStats;
  const B = global.CharacterBody;

  if (!D || !Array.isArray(D.genders) || !D.genders.length)
    throw new Error("characters/mainCharacterData.js must define MainCharacterData.genders");
  if (!CS) throw new Error("characters/stats.js must define CharacterStats (load it after statsData.js)");
  if (!B) throw new Error("characters/bodyData.js and characters/body.js must define CharacterBody");

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const STAT_DEFS = CS.statDefs;
  const STAT_BY_KEY = new Map(STAT_DEFS.map((def) => [def.key, def]));
  const GOLD_MAX = 1000000000;
  const DEFAULT_GOLD = Math.max(0, Math.round(Number(D.startingGold) || 0));
  const DEFAULT_MANA = Math.max(1, Math.round(Number(D.startingMana) || 20));
  const DEFAULT_MANA_REGEN = Math.max(0, Math.round(Number(D.manaRegenPerHour) || 1));
  const XP_MAX_LEVEL = Math.max(1, Math.round(Number(CS.settings && CS.settings.xpMaxLevel) || 100));

  // Build a complete stat block from partial or legacy data. characters/stats.js owns the
  // migration: old stamina/mana/strength/war/etc. saves are mapped onto the new schema.
  function normaliseStats(character) {
    CS.normalise(character, { npc: false });
    return character.stats;
  }

  // Creator metadata is optional. Keep only the small, JSON-safe summary the UI/status read.
  function cleanCreator(raw) {
    if (!raw || typeof raw !== "object") return null;
    const text = (value) => typeof value === "string" ? value.trim() : "";
    const equipment = Array.isArray(raw.equipment)
      ? [...new Set(raw.equipment.filter((key) => typeof key === "string" && key.trim()).map((key) => key.trim()))]
      : [];
    const creator = {
      background: text(raw.background), backgroundName: text(raw.backgroundName),
      origin: text(raw.origin), originName: text(raw.originName),
      focus: text(raw.focus), focusName: text(raw.focusName),
      equipment
    };
    return creator.background || creator.origin || creator.focus ? creator : null;
  }

  const escapeXml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  }[ch]));

  function defaultAvatar(name) {
    const text = String(name || "").trim();
    const initials = text.split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
    let hash = 0;
    for (const ch of text || "?") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    const hue = hash % 360;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="hsl(${hue}, 42%, 34%)"/>` +
      `<stop offset="1" stop-color="hsl(${(hue + 42) % 360}, 42%, 18%)"/>` +
      `</linearGradient></defs>` +
      `<rect width="256" height="256" fill="url(#g)"/>` +
      `<circle cx="128" cy="128" r="96" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2"/>` +
      `<text x="128" y="156" font-family="Georgia, serif" font-size="92" fill="#f6f5f2" text-anchor="middle">${escapeXml(initials)}</text>` +
      `</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function dataUrlToBlob(dataUrl) {
    const comma = dataUrl.indexOf(",");
    if (comma < 0) return null;

    const meta = dataUrl.slice(0, comma);
    const data = dataUrl.slice(comma + 1);
    const mimeMatch = /^data:([^;]+)/.exec(meta);
    const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
    const isBase64 = /;base64/i.test(meta);

    let bytes;
    if (isBase64) {
      const binary = global.atob(data);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(data));
    }

    const extensions = {
      "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png",
      "image/svg+xml": "svg", "image/gif": "gif"
    };
    return { blob: new global.Blob([bytes], { type: mime }), ext: extensions[mime] || "bin" };
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read that image."));
      reader.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new global.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not read that image."));
      image.src = src;
    });
  }

  function createMainCharacterModule() {
    let engine = null, disk = null, bound = false;

    // Never cache the slice object: load() replaces the whole state.
    const S = () => engine.state.modules.mainCharacter;

    const normalizeCharacter = () => {
      const character = S().character;
      if (!character) return null;

      character.stats = normaliseStats(character);
      character.body = B.normalise(character.body, character.race || "human");
      character.state = ["alive", "injured", "incapacitated", "captured", "dead"].includes(character.state) ? character.state : "alive";
      if (typeof character.defeatCause !== "string") character.defeatCause = "";
      if (typeof character.defeatedAt !== "string") character.defeatedAt = "";
      character.manaMax = Math.max(1, Math.round(Number(character.manaMax) || DEFAULT_MANA));
      character.mana = clamp(character.mana === undefined ? character.manaMax : Math.round(Number(character.mana) || 0), 0, character.manaMax);
      character.manaRegen = Math.max(0, Math.round(Number(character.manaRegen) || DEFAULT_MANA_REGEN));
      const gold = Number(character.gold);
      character.gold = Number.isFinite(gold) ? clamp(Math.round(gold), 0, GOLD_MAX) : DEFAULT_GOLD;
      const xp = Number(character.xp);
      character.xp = Number.isFinite(xp) ? Math.max(0, Math.round(xp)) : 0;
      if (character.creator !== undefined) {
        const creator = cleanCreator(character.creator);
        if (creator) character.creator = creator;
        else delete character.creator;
      }
      delete character.stamina;
      delete character.staminaMax;
      return character;
    };

    const writeFile = async (dir, name, data) => {
      const handle = await dir.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
    };

    const writeBlob = async (dir, name, blob) => {
      const handle = await dir.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    };

    const validate = (data) => {
      const name = String((data && data.name) || "").trim().replace(/\s+/g, " ");
      if (!name) throw new Error("Enter a name.");
      if (name.length > D.nameMaxLength)
        throw new Error(`Name must be ${D.nameMaxLength} characters or fewer.`);

      const gender = String((data && data.gender) || "").trim();
      if (!D.genders.includes(gender)) throw new Error("Choose a gender.");

      const age = Math.round(Number(data && data.age));
      const [min, max] = D.ageRange;
      if (!Number.isFinite(age) || age < min || age > max)
        throw new Error(`Age must be a whole number from ${min} to ${max}.`);

      const image = data && typeof data.image === "string" && data.image.startsWith("data:image/")
        ? data.image : null;
      return { name, gender, age, image };
    };

    const mod = {
      name: "mainCharacter", depends: [],

      init(eng) {
        engine = eng;
        engine.slice("mainCharacter", { character: null });
        normalizeCharacter();

        if (bound) return;   // init runs again on reset: subscribe only once
        bound = true;
        engine.on("event:location:event", (e) => mod.applyEventEffects(e.depth + 1, e.data || {}));
        engine.on("event:action:resolved", (e) => mod.applyActionEffects(e.depth + 1, e.data || {}));
        engine.on("event:travel:event", (e) => mod.applyTravelEffects(e.depth + 1, e.data || {}));
        engine.on("event:equipment:equipped", (e) => mod.applyEquipment(e.data || {}, e.depth + 1));
        engine.on("event:equipment:unequipped", (e) => mod.applyEquipment(e.data || {}, e.depth + 1));
        engine.on("event:combat:damage", (e) => mod.applyCombatDamage(e.data || {}));
        engine.on("event:combat:heal", (e) => {
          const data = e.data || {};
          if (data.part && typeof mod.healPart === "function") {
            const result = mod.healPart(data.part, data.partAmount || data.amount, {
              stopBleeding: data.stopBleeding === true,
              blood: data.blood
            }, e.depth + 1);
            const extra = Math.max(0, Math.round(Number(data.amount) || 0) - Math.round(Number(result && result.healed) || 0));
            if (extra > 0) mod.heal(extra, data.reason, e.depth + 1);
            return;
          }
          mod.heal(data.amount, data.reason, e.depth + 1);
        });
        engine.on("event:mainCharacter:create", (e) => mod.save(e.data || {}, e.depth + 1));
        engine.on("event:mainCharacter:addGold", (e) => mod.addGold(e.data && e.data.amount, e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:addXp", (e) => mod.addXp(e.data && e.data.amount, e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:spendPoint", (e) => mod.spendStatPoint(e.data && e.data.key, e.depth + 1));
        engine.on("event:mainCharacter:heal", (e) => mod.heal(e.data && e.data.amount, e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:restore", (e) => mod.restoreHp(e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:trainSkill", (e) => mod.trainSkill(e.data && e.data.key, e.data && e.data.points, e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:adjustReputation", (e) => mod.adjustReputation(e.data && e.data.amount, e.data && e.data.reason, e.depth + 1));
        engine.on("event:mainCharacter:applyEffects", (e) => mod.applyEffects(e.depth + 1, e.data && e.data.effects, e.data && e.data.eventId));
      },

      onLoad(eng) {
        engine = eng;
        engine.slice("mainCharacter", { character: null });
        normalizeCharacter();
      },

      get folderConnected() { return !!disk; },

      defaultAvatar,

      // Browser-only: centre-crop, resize and compress an uploaded image.
      async prepareImage(file) {
        if (!file || !/^image\//.test(file.type)) throw new Error("Choose an image file.");
        if (file.size > D.maxUploadBytes)
          throw new Error(`Image is too large (max ${Math.round(D.maxUploadBytes / 1024 / 1024)} MB).`);

        const source = await readFileAsDataUrl(file);
        const image = await loadImage(source);
        const width = image.naturalWidth || image.width;
        const height = image.naturalHeight || image.height;
        if (!width || !height) throw new Error("Could not read that image.");

        const side = Math.min(width, height);
        const size = Math.max(1, Math.min(D.imageSize, side));
        const canvas = global.document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);

        let result = canvas.toDataURL("image/webp", D.imageQuality);
        if (!result.startsWith("data:image/webp")) result = canvas.toDataURL("image/png");
        return result;
      },

      // Validate and store the one main character. The image stays out of the event log.
      save(data, depth = 0) {
        const clean = validate(data);
        const s = S(), now = engine.now, existing = s.character;
        const previousCustom = existing && existing.imageSource === "upload" ? existing.image : null;
        const image = clean.image || previousCustom || defaultAvatar(clean.name);
        const imageSource = (clean.image || previousCustom) ? "upload" : "default";
        const body = existing ? B.normalise(existing.body, existing.race || "human") : null;
        const creator = cleanCreator(
          data && Object.prototype.hasOwnProperty.call(data, "creator")
            ? data.creator
            : (existing ? existing.creator : null)
        );

        const character = {
          id: "main",
          name: clean.name,
          gender: clean.gender,
          age: clean.age,
          image,
          imageSource,
          body,
          createdAtTick: existing ? existing.createdAtTick : now.tick,
          createdAt: existing ? existing.createdAt : now.text,
          updatedAtTick: now.tick,
          updatedAt: now.text
        };
        if (creator) character.creator = creator;

        // A profile-only save keeps the existing build; the creator supplies a new one.
        const pick = (field) => data && Object.prototype.hasOwnProperty.call(data, field)
          ? data[field]
          : (existing ? existing[field] : undefined);
        character.race = pick("race");
        character.body = B.normalise(body || character.body, character.race || "human");
        character.level = pick("level");
        character.statPointsSpent = pick("statPointsSpent");
        character.equippedArmor = pick("equippedArmor");
        character.gold = pick("gold");
        character.xp = pick("xp");
        character.manaMax = Math.max(1, Math.round(Number(pick("manaMax")) || DEFAULT_MANA));
        const pickedMana = pick("mana");
        character.mana = clamp(pickedMana === undefined ? character.manaMax : Math.round(Number(pickedMana) || 0), 0, character.manaMax);
        character.manaRegen = Math.max(0, Math.round(Number(pick("manaRegen")) || DEFAULT_MANA_REGEN));
        character.stats = pick("stats");
        character.skills = pick("skills");
        character.hiddenStats = pick("hiddenStats");
        const savedState = pick("state");
        character.state = ["alive", "injured", "incapacitated", "captured", "dead"].includes(savedState) ? savedState : "alive";
        character.defeatCause = typeof pick("defeatCause") === "string" ? pick("defeatCause") : "";
        character.defeatedAt = typeof pick("defeatedAt") === "string" ? pick("defeatedAt") : "";
        normaliseStats(character);
        const gold = Number(character.gold);
        character.gold = Number.isFinite(gold) ? clamp(Math.round(gold), 0, GOLD_MAX) : DEFAULT_GOLD;
        const xp = Number(character.xp);
        character.xp = Number.isFinite(xp) ? Math.max(0, Math.round(xp)) : 0;

        s.character = character;
        engine.fire({
          type: "mainCharacter:saved",
          text: existing
            ? `${character.name}'s profile was updated.`
            : `${character.name} is now the main character.`,
          data: { id: character.id, name: character.name, gender: character.gender, age: character.age }
        }, depth);
        return character;
      },

      // Combat damage is already announced by combat:damage; update HP here without
      // emitting a second statChanged line.
      applyCombatDamage(data = {}) {
        const character = normalizeCharacter();
        if (!character || !data || data.targetId !== character.id) return null;
        const amount = Math.max(0, Math.round(Number(data.amount)));
        if (!amount) return null;

        const max = Math.max(1, Math.round(Number(character.stats.hpMax) || 1));
        character.stats.hpCurrent = clamp(character.stats.hpCurrent - amount, 0, max);
        if (B) {
          const partDamage = Math.max(0, Math.round(Number(data.partAmount) || amount));
          const result = B.damagePart(character.body, data.part, partDamage, { permanent: data.permanent === true });
          if (data.bloodLoss) B.applyBlood(character.body, data.bloodLoss);
          if (data.status && data.statusData) B.addStatus(character.body, data.status, data.statusData);
          if (result && result.lostNow) {
            engine.fire({
              type: "mainCharacter:partLost",
              text: `${character.name}'s ${result.label.toLowerCase()} is lost.`,
              data: { part: result.key, label: result.label, permanent: result.permanent, vital: result.vital }
            }, 0);
          }
          if (result && result.lostNow && result.vital) character.stats.hpCurrent = 0;
        }
        return character.stats.hpCurrent;
      },

      healWounds(depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        if (B && typeof B.restoreAll === "function") B.restoreAll(character.body);
        character.stats.hpCurrent = character.stats.hpMax;
        engine.fire({
          type: "mainCharacter:woundsHealed",
          text: `${character.name}'s wounds are closed and lost parts restored.`,
          data: { id: character.id, hp: character.stats.hpCurrent, hpMax: character.stats.hpMax }
        }, depth);
        return character;
      },

      // Shared by biome events and resolved area actions. Applies { stat, delta } pairs to
      // the main character. Spendable stats clamp to their own range; Current HP clamps to
      // Max HP. Derived stats (Max HP, Armor) are recalculated, never spent directly, so an
      // effect on them is ignored. Emits one mainCharacter:statChanged per applied effect.
      applyEffects(depth = 0, effects = [], eventId = null) {
        const character = normalizeCharacter();
        if (!character) return [];

        const applied = [];
        for (const effect of Array.isArray(effects) ? effects : []) {
          if (!effect || typeof effect.stat !== "string") continue;
          const def = STAT_BY_KEY.get(effect.stat.trim());
          if (!def || def.kind === "derived") continue;
          const delta = Math.round(Number(effect.delta));
          if (!Number.isFinite(delta) || delta === 0) continue;

          const max = def.kind === "resource" ? character.stats.hpMax : def.max;
          const current = Math.round(Number(character.stats[def.key]) || 0);
          const next = clamp(current + delta, def.min, max);
          const actual = next - current;
          if (!actual) continue;

          character.stats[def.key] = next;
          // Spending or losing HP points changes Max HP, so keep the derived block honest.
          if (def.key === "hp") CS.applyDerived(character);
          applied.push({ stat: def.key, delta: actual, value: next, max: def.kind === "resource" ? character.stats.hpMax : max });
          const verb = actual < 0 ? "loses" : "gains";
          const shownMax = def.kind === "resource" ? character.stats.hpMax : max;
          engine.fire({
            type: "mainCharacter:statChanged",
            text: `${character.name} ${verb} ${Math.abs(actual)} ${def.label} (${next}/${shownMax}).`,
            data: {
              id: character.id, stat: def.key, delta: actual,
              value: next, max: shownMax, eventId
            }
          }, depth);
        }
        return applied;
      },

      applyEventEffects(depth = 0, data = {}) {
        return mod.applyEffects(depth, data.effects, data.eventId || null);
      },

      // Area actions carry their costs and outcome effects in action:resolved.
      applyActionEffects(depth = 0, data = {}) {
        return mod.applyEffects(depth, data.effects, data.actionId || null);
      },

      // Travel interruptions carry their own effects; the event id is stored with the
      // resulting stat changes so the log and status page can trace them.
      applyTravelEffects(depth = 0, data = {}) {
        return mod.applyEffects(depth, data.effects, data.eventId || null);
      },

      // Equipment is the source of truth for worn armor. This module never reads the
      // equipment slice; it mirrors the announced total into equippedArmor and recalculates
      // Armor = race.baseArmor + equippedArmor.
      applyEquipment(data = {}, depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;

        const requested = Math.max(0, Math.round(Number(data.totalArmor ?? data.armor) || 0));
        const previous = Math.round(Number(character.stats.armor) || 0);
        CS.applyEquipmentArmor(character, requested);
        const value = character.stats.armor;
        if (value === previous) return value;

        engine.fire({
          type: "mainCharacter:armorChanged",
          text: `${character.name}'s armor is now ${value}${data.name ? ` (${data.name})` : ""}.`,
          data: {
            id: character.id, stat: "armor", delta: value - previous,
            value, previous, itemId: data.itemId || null, itemName: data.name || ""
          }
        }, depth);
        return value;
      },

      // ---- gold, mana, healing, training and reputation -------------------------------
      mana() {
        const character = S().character;
        return character ? Math.max(0, Math.round(Number(character.mana) || 0)) : 0;
      },

      state() {
        const character = S().character;
        return character && character.state ? character.state : "alive";
      },

      isAlive() {
        return mod.state() === "alive" || mod.state() === "injured";
      },

      setDefeat(state, data = {}, depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const requested = state === "capture" ? "captured"
          : state === "knockout" ? "incapacitated"
            : state === "kill" ? "dead"
              : state;
        const next = ["injured", "incapacitated", "captured", "dead"].includes(requested) ? requested : "incapacitated";
        character.state = next;
        character.defeatCause = typeof data.cause === "string" ? data.cause : "";
        character.defeatedAt = engine.now.text;
        if (next === "dead" || next === "incapacitated" || next === "captured") character.stats.hpCurrent = 0;
        engine.fire({
          type: "mainCharacter:defeated",
          text: next === "dead" ? `${character.name} has died (${character.defeatCause || "unknown cause"}).`
            : next === "captured" ? `${character.name} is captured.`
              : `${character.name} is incapacitated.`,
          data: { id: character.id, name: character.name, state: next, cause: character.defeatCause, at: character.defeatedAt, ...data }
        }, depth);
        if (next === "dead") {
          engine.fire({ type: "mainCharacter:death", text: `${character.name} is dead.`, data: { id: character.id, name: character.name, cause: character.defeatCause } }, depth + 1);
        }
        if (next === "captured") {
          engine.fire({ type: "player:captured", text: `${character.name} is taken prisoner.`, data: { id: character.id, name: character.name, captor: data.captor || "" } }, depth + 1);
        }
        return character.state;
      },

      revive(depth = 0, ratio = 0.25) {
        const character = normalizeCharacter();
        if (!character) return null;
        if (character.state === "dead") return null;
        character.state = "alive";
        character.defeatCause = "";
        character.defeatedAt = "";
        character.stats.hpCurrent = Math.max(1, Math.round(character.stats.hpMax * clamp(Number(ratio) || 0.25, 0.05, 1)));
        engine.fire({ type: "mainCharacter:revived", text: `${character.name} comes back to their feet.`, data: { id: character.id, hp: character.stats.hpCurrent } }, depth);
        return character.state;
      },

      // Called when a fight overlay closes. A knockout or lost torso can leave the
      // character at 0 HP and "incapacitated"; without this the game page stays locked
      // because every action checks isDead(). Death and capture are handled elsewhere.
      recoverIfDowned(depth = 0, ratio = 0.25) {
        const character = normalizeCharacter();
        if (!character) return null;
        if (character.state === "dead" || character.state === "captured") return null;
        const hp = Math.max(0, Number(character.stats.hpCurrent) || 0);
        if (character.state !== "incapacitated" && hp > 0) return null;
        return mod.revive(depth, ratio);
      },

      manaMax() {
        const character = S().character;
        return character ? Math.max(1, Math.round(Number(character.manaMax) || DEFAULT_MANA)) : DEFAULT_MANA;
      },

      spendMana(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return false;
        const cost = Math.max(0, Math.round(Number(amount) || 0));
        const before = Math.max(0, Math.round(Number(character.mana) || 0));
        if (before < cost) return false;
        character.mana = before - cost;
        engine.fire({
          type: "mainCharacter:manaChanged",
          text: `${character.name} spends ${cost} mana${reason ? ` (${reason})` : ""} · ${character.mana}/${character.manaMax}.`,
          data: { id: character.id, before, value: character.mana, amount: -cost, reason }
        }, depth);
        return true;
      },

      restoreMana(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const delta = Math.round(Number(amount) || 0);
        if (!Number.isFinite(delta) || delta === 0) return character.mana;
        const before = Math.max(0, Math.round(Number(character.mana) || 0));
        character.mana = clamp(before + delta, 0, character.manaMax);
        const applied = character.mana - before;
        if (!applied) return character.mana;
        engine.fire({
          type: "mainCharacter:manaChanged",
          text: `${character.name} ${applied > 0 ? "restores" : "loses"} ${Math.abs(applied)} mana${reason ? ` (${reason})` : ""} · ${character.mana}/${character.manaMax}.`,
          data: { id: character.id, before, value: character.mana, amount: applied, reason }
        }, depth);
        return character.mana;
      },

      onTick() {
        if (engine.now.tick % 60 !== 0) return;
        const character = normalizeCharacter();
        if (!character || !character.manaRegen) return;
        if (character.mana >= character.manaMax) return;
        character.mana = clamp(character.mana + character.manaRegen, 0, character.manaMax);
      },

      gold() {
        const character = S().character;
        return character ? Math.max(0, Math.round(Number(character.gold) || 0)) : 0;
      },

      addGold(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const delta = Math.round(Number(amount));
        if (!Number.isFinite(delta) || delta === 0) return character.gold;
        const before = Math.max(0, Math.round(Number(character.gold) || 0));
        character.gold = clamp(before + delta, 0, GOLD_MAX);
        const applied = character.gold - before;
        if (!applied) return character.gold;
        engine.fire({
          type: "mainCharacter:goldChanged",
          text: `${character.name} ${applied > 0 ? "gains" : "loses"} ${Math.abs(applied)} gold${reason ? ` (${reason})` : ""} — ${character.gold} gold.`,
          data: { id: character.id, before, value: character.gold, amount: applied, reason }
        }, depth);
        return character.gold;
      },

      // Returns true only when the character could pay. The caller may act on the result.
      spendGold(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return false;
        const cost = Math.max(0, Math.round(Number(amount) || 0));
        const before = Math.max(0, Math.round(Number(character.gold) || 0));
        if (cost > before) {
          engine.fire({
            type: "mainCharacter:goldInsufficient",
            text: `${character.name} needs ${cost - before} more gold${reason ? ` for ${reason}` : ""}.`,
            data: { id: character.id, value: before, needed: cost, short: cost - before, reason }
          }, depth);
          return false;
        }
        character.gold = before - cost;
        engine.fire({
          type: "mainCharacter:goldChanged",
          text: `${character.name} pays ${cost} gold${reason ? ` for ${reason}` : ""} — ${character.gold} gold.`,
          data: { id: character.id, before, value: character.gold, amount: -cost, reason }
        }, depth);
        return true;
      },

      restoreHp(reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const before = Math.max(0, Math.round(Number(character.stats.hpCurrent) || 0));
        character.stats.hpCurrent = character.stats.hpMax;
        if (character.stats.hpCurrent === before) return character.stats.hpCurrent;
        engine.fire({
          type: "mainCharacter:healed",
          text: `${character.name} recovers to ${character.stats.hpCurrent}/${character.stats.hpMax} HP${reason ? ` (${reason})` : ""}.`,
          data: { id: character.id, before, value: character.stats.hpCurrent, max: character.stats.hpMax, reason }
        }, depth);
        return character.stats.hpCurrent;
      },

      trainSkill(key, points = 0, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const result = CS.addSkillPoints(character, String(key || ""), points);
        if (!result || !result.gained) return result;
        engine.fire({
          type: "mainCharacter:skillChanged",
          text: `${character.name}'s ${result.key} reaches ${result.tier.label}${reason ? ` (${reason})` : ""}.`,
          data: { id: character.id, ...result, reason }
        }, depth);
        return result;
      },

      adjustReputation(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const delta = Math.round(Number(amount));
        if (!Number.isFinite(delta) || delta === 0) return character.hiddenStats.reputation;
        const def = CS.hiddenDefs.find((entry) => entry.key === "reputation");
        const before = Math.round(Number(character.hiddenStats.reputation) || 0);
        character.hiddenStats.reputation = clamp(before + delta, def ? def.min : -100, def ? def.max : 100);
        const applied = character.hiddenStats.reputation - before;
        if (applied) engine.fire({
          type: "mainCharacter:reputationChanged",
          text: `${character.name}'s reputation ${applied > 0 ? "rises" : "falls"} to ${character.hiddenStats.reputation}${reason ? ` (${reason})` : ""}.`,
          data: { id: character.id, before, value: character.hiddenStats.reputation, amount: applied, reason }
        }, depth);
        return character.hiddenStats.reputation;
      },

      // ---- XP, levels and stat points -------------------------------------------------
      xp() {
        const character = S().character;
        return character ? Math.max(0, Math.round(Number(character.xp) || 0)) : 0;
      },

      xpToNext() {
        const character = S().character;
        return character ? CS.xpToNext(character.level) : 0;
      },

      rank() {
        const character = S().character;
        return character ? CS.rankFor(character.level) : null;
      },

      pendingPoints() {
        const character = S().character;
        if (!character) return 0;
        return Math.max(0, CS.levelBudget(character.level) - Math.max(0, Math.round(Number(character.statPointsSpent) || 0)));
      },

      addXp(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const gain = Math.max(0, Math.round(Number(amount) || 0));
        if (!gain) return { xp: character.xp, level: character.level, gained: 0, levels: 0 };
        character.xp = Math.max(0, Math.round(Number(character.xp) || 0)) + gain;
        let levels = 0;
        while (character.level < XP_MAX_LEVEL) {
          const need = CS.xpToNext(character.level);
          if (character.xp < need) break;
          character.xp -= need;
          character.level += 1;
          CS.levelCharacter(character, character.level, null, { allocate: false });
          levels += 1;
        }
        character.xp = Math.max(0, Math.round(character.xp));
        engine.fire({
          type: "mainCharacter:xp",
          text: `${character.name} gains ${gain} XP${reason ? ` (${reason})` : ""} — level ${character.level}, ${character.xp}/${CS.xpToNext(character.level)}.`,
          data: { id: character.id, amount: gain, xp: character.xp, level: character.level, next: CS.xpToNext(character.level), reason, levels, pending: mod.pendingPoints() }
        }, depth);
        if (levels) {
          engine.fire({
            type: "mainCharacter:leveled",
            text: `${character.name} reaches level ${character.level}. ${mod.pendingPoints()} stat point${mod.pendingPoints() === 1 ? "" : "s"} to spend.`,
            data: { id: character.id, level: character.level, levels, pending: mod.pendingPoints(), rank: CS.rankFor(character.level) }
          }, depth + 1);
        }
        return { xp: character.xp, level: character.level, gained: gain, levels, pending: mod.pendingPoints() };
      },

      spendStatPoint(key, depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const def = CS.spendableDefs.find((entry) => entry.key === String(key || ""));
        if (!def) return null;
        if (mod.pendingPoints() <= 0) return null;
        const before = Math.round(Number(character.stats[def.key]) || 0);
        character.stats[def.key] = Math.min(def.max, before + 1);
        character.statPointsSpent = Math.max(0, Math.round(Number(character.statPointsSpent) || 0)) + 1;
        if (def.key === "hp") CS.applyDerived(character);
        engine.fire({
          type: "mainCharacter:statPointSpent",
          text: `${character.name} trains ${def.label} to ${character.stats[def.key]}. ${mod.pendingPoints()} point${mod.pendingPoints() === 1 ? "" : "s"} left.`,
          data: { id: character.id, stat: def.key, value: character.stats[def.key], pending: mod.pendingPoints() }
        }, depth);
        return { key: def.key, value: character.stats[def.key], pending: mod.pendingPoints() };
      },

      // Sleep recovery is deliberately per-hour and separate from healing items: HP,
      // every surviving body part and blood each recover a percentage of their maximum.
      // Lost parts are not regrown. Accommodation rules live in TownData, not here.
      sleepRecover(hours, options = {}, depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const totalHours = Math.max(0, Number(hours) || 0);
        if (!totalHours) return { hours: 0, hp: character.stats.hpCurrent, blood: character.body ? character.body.blood : null, parts: 0 };
        const hpPct = Math.max(0, Number(options.hpPercentPerHour) || 0);
        const partPct = Math.max(0, Number(options.partPercentPerHour) || 0);
        const bloodPct = Math.max(0, Number(options.bloodPercentPerHour) || 0);
        const hpBefore = Math.round(Number(character.stats.hpCurrent) || 0);
        const hpMax = Math.max(1, Math.round(Number(character.stats.hpMax) || 1));
        character.stats.hpCurrent = clamp(hpBefore + Math.round(hpMax * hpPct / 100 * totalHours), 0, hpMax);
        let partsHealed = 0;
        if (B && character.body && character.body.parts) {
          for (const part of Object.values(character.body.parts)) {
            if (!part || part.lost) continue;
            const amount = Math.max(0, Math.round((Number(part.hpMax) || 0) * partPct / 100 * totalHours));
            if (!amount) continue;
            const before = Number(part.hp) || 0;
            B.healPart(character.body, part.key, amount);
            partsHealed += Math.max(0, Number(part.hp) - before);
          }
        }
        const bloodBefore = character.body ? Number(character.body.blood) || 0 : 0;
        if (B && character.body && bloodPct) {
          B.restoreBlood(character.body, Math.max(0, Math.round(100 * bloodPct / 100 * totalHours)));
        }
        const bloodAfter = character.body ? Number(character.body.blood) || 0 : null;
        engine.fire({
          type: "mainCharacter:slept",
          text: `${character.name} rests for ${totalHours} hour${totalHours === 1 ? "" : "s"}.`,
          data: {
            hours: totalHours,
            hp: character.stats.hpCurrent, hpMax,
            blood: bloodAfter, bloodGained: Math.max(0, bloodAfter - bloodBefore),
            partsHealed
          }
        }, depth + 1);
        return { hours: totalHours, hp: character.stats.hpCurrent, blood: bloodAfter, parts: partsHealed };
      },

      heal(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character) return null;
        const heal = Math.max(0, Math.round(Number(amount) || 0));
        if (!heal) return character.stats.hpCurrent;
        const before = Math.round(Number(character.stats.hpCurrent) || 0);
        character.stats.hpCurrent = clamp(before + heal, 0, character.stats.hpMax);
        const actual = character.stats.hpCurrent - before;
        if (actual > 0) engine.fire({
          type: "mainCharacter:healed",
          text: `${character.name} recovers ${actual} HP${reason ? ` (${reason})` : ""} — ${character.stats.hpCurrent}/${character.stats.hpMax}.`,
          data: { id: character.id, before, value: character.stats.hpCurrent, max: character.stats.hpMax, amount: actual, reason }
        }, depth);
        return character.stats.hpCurrent;
      },

      // Localized treatment: restore one body part, optionally close bleeding or restore
      // blood. Overall HP rises by the same amount so the two health tracks stay in step.
      healPart(partKey, amount, options = {}, depth = 0) {
        const character = normalizeCharacter();
        if (!character || character.state === "dead") return null;
        if (!B || typeof B.healPart !== "function") return null;
        const part = B.partOf(character.body, partKey);
        if (!part) return null;
        const heal = Math.max(0, Math.round(Number(amount) || 0));
        const before = Math.round(Number(part.hp) || 0);
        const result = B.healPart(character.body, partKey, heal, { restoreLost: options.restoreLost === true });
        if (!result) return null;
        const restored = Math.max(0, Math.round(Number(result.part.hp) || 0) - before);
        const blood = Math.max(0, Math.round(Number(options.blood) || 0));
        if (blood) B.restoreBlood(character.body, blood);
        if (options.stopBleeding === true && typeof B.clearStatus === "function") B.clearStatus(character.body, "bleed");
        if (restored > 0) mod.heal(restored, `treating the ${result.part.label.toLowerCase()}`, depth + 1);
        engine.fire({
          type: "mainCharacter:partHealed",
          text: `${character.name}'s ${result.part.label.toLowerCase()} is treated${restored ? ` (+${restored} HP)` : ""}${blood ? ` and ${blood} blood is restored` : ""}${options.stopBleeding === true ? "; bleeding stops" : ""}.`,
          data: {
            id: character.id, part: result.part.key, label: result.part.label,
            hp: result.part.hp, hpMax: result.part.hpMax, amount: restored,
            blood: character.body ? character.body.blood : null,
            stopBleeding: options.stopBleeding === true
          }
        }, depth);
        return { part: result.part.key, hp: result.part.hp, healed: restored, blood: character.body ? character.body.blood : null };
      },

      restoreBlood(amount, reason = "", depth = 0) {
        const character = normalizeCharacter();
        if (!character || !B) return null;
        const before = Number(character.body && character.body.blood) || 0;
        const value = B.restoreBlood(character.body, amount);
        const gained = Math.max(0, Math.round((Number(value) || 0) - before));
        if (gained > 0) engine.fire({
          type: "mainCharacter:healed",
          text: `${character.name} restores ${gained} blood${reason ? ` (${reason})` : ""}.`,
          data: { id: character.id, blood: value, amount: gained, reason }
        }, depth);
        return value;
      },

      clearStatus(key, depth = 0) {
        const character = normalizeCharacter();
        if (!character || !B || typeof B.clearStatus !== "function") return null;
        const statuses = B.clearStatus(character.body, key);
        engine.fire({
          type: "mainCharacter:statusCleared",
          text: `${character.name} is no longer affected by ${key}.`,
          data: { id: character.id, status: key, statuses: { ...statuses } }
        }, depth);
        return statuses;
      },

      toJSON() {
        const character = S().character;
        return character ? JSON.stringify(character, null, 2) : null;
      },

      async writeImage(character) {
        if (!disk || !character.image) return null;
        const parsed = dataUrlToBlob(character.image);
        if (!parsed) return null;

        for (const ext of ["webp", "jpg", "jpeg", "png", "svg", "gif"]) {
          try { await disk.removeEntry(`${D.imageBase}.${ext}`); } catch (e) { /* absent */ }
        }

        const name = `${D.imageBase}.${parsed.ext}`;
        await writeBlob(disk, name, parsed.blob);
        return name;
      },

      // Write characters/mainChar/main.json plus a viewable profile.<ext>.
      async writeToFolder() {
        if (!disk) return false;
        const character = S().character;
        if (!character) return false;

        try {
          await writeFile(disk, D.jsonFile, character);
          try { await mod.writeImage(character); }
          catch (error) { console.warn("[mainCharacter] could not write the profile image", error); }
          return true;
        } catch (error) {
          console.warn("[mainCharacter] folder write failed", error);
          return false;
        }
      },

      async connectFolder() {
        if (typeof global.showDirectoryPicker !== "function")
          throw new Error("Folder access needs Chrome or Edge (File System Access API).");

        const root = await global.showDirectoryPicker({ mode: "readwrite" });
        const characters = await root.getDirectoryHandle("characters", { create: true });
        disk = await characters.getDirectoryHandle(D.folder, { create: true });
        const wrote = await mod.writeToFolder();
        return { path: `characters/${D.folder}`, wrote };
      }
    };

    return mod;
  }

  global.createMainCharacterModule = createMainCharacterModule;
})(window);
