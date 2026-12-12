/* Progression module v1.0 — awards XP for defeats and quests.
   It owns no slice: XP lives on the main character (`character.xp`), and level-ups use the
   shared CharacterStats helpers. Formula:
     gain = round(entityBaseXp * max(1, entityLevel - playerLevel) * rankMultiplier(entityLevel))
   Rank multipliers live in characters/statsData.js (F 1 … S 0.1). */
(function (global) {
  "use strict";
  const D = global.ProgressionData || {};
  const QUEST_XP = Math.max(0, Math.round(Number(D.questXp) || 30));
  const FALLBACK_BASE_XP = Math.max(1, Math.round(Number(D.fallbackBaseXp) || 10));

  function createProgressionModule() {
    let engine = null, bound = false;
    const main = () => engine.modules.get("mainCharacter");
    const characters = () => engine.state.modules.characters || { temp: {}, named: {} };

    const award = (amount, reason, depth) => {
      const characterModule = main();
      if (!characterModule || typeof characterModule.addXp !== "function") return null;
      return characterModule.addXp(amount, reason, depth);
    };

    const mod = {
      name: "progression", depends: ["mainCharacter", "characters"],

      init(eng) {
        engine = eng;
        if (bound) return;
        bound = true;

        engine.on("event:combat:ended", (e) => {
          const data = e.data || {};
          if (data.winnerId !== "main" || !data.loserId || data.subdued || (data.outcome && data.outcome !== "kill")) return;
          const player = (engine.state.modules.mainCharacter || {}).character;
          if (!player) return;
          const loser = characters().temp[data.loserId] || characters().named[data.loserId];
          if (!loser) return;
          const base = global.CharacterStats ? global.CharacterStats.baseXpFor(loser.race) : 0;
          const baseXp = base > 0 ? base : FALLBACK_BASE_XP;
          const xp = global.CharacterStats
            ? global.CharacterStats.xpForKill(player.level, loser.level || 1, baseXp)
            : baseXp;
          const rank = global.CharacterStats ? global.CharacterStats.rankFor(loser.level || 1) : null;
          award(xp, `defeated ${loser.name}${rank ? ` (rank ${rank.key})` : ""}`, e.depth + 1);
        });

        engine.on("event:quest:completed", (e) => {
          const data = e.data || {};
          if (!QUEST_XP) return;
          award(QUEST_XP, `quest: ${data.name || data.questId || "completed"}`, e.depth + 1);
        });
      },

      onLoad(eng) {
        engine = eng;
      },

      status() {
        const character = (engine.state.modules.mainCharacter || {}).character;
        if (!character) return { xp: 0, level: 1, rank: null };
        const rank = global.CharacterStats ? global.CharacterStats.rankFor(character.level) : null;
        return {
          xp: character.xp || 0,
          level: character.level || 1,
          next: global.CharacterStats ? global.CharacterStats.xpToNext(character.level) : 0,
          rank: rank ? { key: rank.key, label: rank.label, xpMultiplier: rank.xpMultiplier } : null
        };
      }
    };

    return mod;
  }

  global.createProgressionModule = createProgressionModule;
})(typeof window !== "undefined" ? window : globalThis);
