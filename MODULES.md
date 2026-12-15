# Module Handbook

> **Living document.** Update this file in the same change whenever a module, event,
> state slice, data file, version or tuning value changes. A module change is not
> finished until this file matches the code.
>
> - `ENGINE_SPEC.md` - the contract: core rules, event catalog, module registry.
> - `HANDOFF.md` - session state and what to do next.
> - `DESIGN.md` - what the game is and why: vision, pillars, decisions, roadmap.
> - `IDEAS.md` - running idea list; decisions graduate to `DESIGN.md`.
> - `MODULES.md` (this file) - practical per-module map and adjustment guide.

**Last updated:** 2026-12-14
**Build:** core v0.2, characters v0.7, mainCharacter v0.8, creator v0.1, equipment v0.4,
locations v0.5, map v0.2, town v1.3, named v0.1, tutorial v0.2, achievement v0.1, classes v0.1, residence v0.1, bounty v0.1, game v0.1, actions v0.3, travel v0.2, combat v1.0,
encounters v0.1, loot v0.1, attraction v0.1, ambush v0.1, crime v0.2, factions v0.2, world v0.1, ledger v0.1, party v0.1, battle v0.2, summons v0.1, save helper v0.1, local AI runtime v0.1 (service, not a module), optional API provider v0.1 (service), npc cards + memory v0.3, aiConversation v0.1, capability/context/validator services v0.1,
status viewer and content editor (both tools, not modules).

---

## Keeping this file current

Use this checklist in every change that touches a module:

1. Update the module's section here: role, code map, events, adjustment table.
2. Add a row to the **Update log** below (date, version, one-line change).
3. Update `ENGINE_SPEC.md` if the slice shape, event catalog or registry changed.
4. Update `status.html` branches (module versions, counts, event catalog) by hand.
5. Update `HANDOFF.md` recent work and limitations, and `README.md` if the player-
   facing feature changed.
6. Run `npm test` (Windows: `npm.cmd test`) and update the module's test file.
7. If the module version changed, bump it in the file header comment, the
   **At a glance** table and the matching `status.html` node.
8. If the change alters what the game is or why, update `DESIGN.md`; log new ideas in
   `IDEAS.md` in the same turn.

Do not record secrets, browser handles or absolute local paths here. Folder
connections are runtime-only and never part of a save.

---

## Update log

Newest first. Keep entries short; details live in the module sections.

| Date | Change | Files |
|---|---|---|
| 2026-12-15 | Named NPC intelligence and world simulation: new `named` module for persistent world identities separate from the journal. Added individual recruitment requirements, threat/violence/favor/broken-promise consequences, known-crime/bounty/guard response, knowledge/report boundaries, contextual named quest templates with expiry, schedule-site movement/presence, deterministic off-screen activity and save/load. Named live characters are `journalExempt`; cards/ledger/residence/journal cap stay for ordinary saved NPCs. Town gained dynamic quest registration/expiry and named presence. Editor gained Named records/quests/activities; full suite 69 files. | `named/*`, `characters/characters.js`, `town/town.js`, `town/data.js`, `world/world.js`, `party/party.js`, `factions/factions.js`, `ledger/ledger.js`, `npc/npc.js`, `editor/schemas.js`, `index.html`, `status.html`, `test/named-npc.test.cjs`, `test/town-named.test.cjs`, `test/editor.test.cjs`, `package.json`, docs |
| 2026-12-14 | Named Greywatch residents: added the tavern owner (Mara Vell), tavern maid (Tansy Reed), healer (Sera Holt) and mayor (Edric Vane) with authored backgrounds, personality/traits/behavior, schedules, faction memberships, dialogue topics and two cross-venue errands. Added `town.keepNpc()` and `characters.ensureNamed()` so an authored resident can be kept as the same-id live Named NPC, then flow through cards, memory, ledger, authored world schedules and residence. The Converse custom-topic path now advances town `talk` objectives. Added `test/town-named.test.cjs`; full suite 68 files. | `town/data.js`, `town/town.js`, `characters/characters.js`, `npc/npc.js`, `npc/intelligence/character_card_manager.js`, `factions/data.js`, `world/world.js`, `editor/schemas.js`, `editor/README.md`, `test/editor.test.cjs`, `index.html`, `test/town-named.test.cjs`, `package.json`, docs |
| 2026-12-14 | Harder companion recruitment: party recruitment now requires relation 45+, a first `consider` stage, a 144-tick cooldown before a decision (relation 55+), refusal cooldowns and stacking refusal penalties. Town allies similarly enter a 144-tick consideration period before agreeing. Offers persist in the party/town slices and the UI shows cooldown/trust reasons. | `party/party.js`, `party/data.js`, `town/town.js`, `index.html`, `test/ledger-party.test.cjs`, `test/town.test.cjs`, docs |
| 2026-12-14 | World systems expansion: saved-NPC residences, journal cap, non-combat taming, duration sleep, tools/consumables, faction attribution, restraint/bounties, target hit chances, low-vital warnings, corpse warnings and site swarm cooldown; achievement/class frameworks. | `achievement/*`, `classes/*`, `residence/*`, `bounty/*`, `npc/npc.js`, `taming/*`, `town/*`, `survival/*`, `items/*`, `characters/*`, `factions/factions.js`, `crime/crime.js`, `bestiary/*`, `battle/*`, `attraction/*`, `index.html`, docs |
| 2026-12-14 | Beast / intelligent-race split: beasts now use species age ranges and a short mob personality pool with two traits; intelligent races keep people personalities and ages. Old beast saves are repaired on load. Killing beasts no longer changes faction/location standing or commits murder. Taming uses mob traits for chance, bond, loyalty, feeding and training thresholds, and stores traits on companions. Added `test/mobs.test.cjs`. | `characters/characters.js`, `characters/data.js`, `bestiary/*`, `attraction/attraction.js`, `taming/*`, `factions/factions.js`, `crime/crime.js`, `editor/schemas.js`, `index.html`, tests, docs |
| 2026-12-14 | Focused single-column UI: removed the always-visible character, journal/company and chronicle columns from the main grid. The scene is the main screen; top-bar **Character**, **Journal**, **Chronicle** and **Menu** buttons open drawers/menu popups. Character holds stats/survival/body/companions/inventory; Journal holds the local site map, town quests/standing, quests, first steps, journal, roads, known places, battle party and ledger; Chronicle holds the event log. Save, load, new game and AI tools moved into the Menu popup. Story overlays automatically close an open drawer. | `index.html`, docs |
| 2026-12-13 | Travel popup + full 2D world map: the journey moved from the inline scene panel to a modal that opens from Travel or the new **World map** button, keeps progress/stage/event choices visible, blocks Close while moving and stays open on arrival. Added `MapAsciiData.world` coordinates for all 22 sites and `map.worldAsciiMap()`, which paints biome texture, draws every authored route as ASCII roads and places site tokens. The scene keeps a local site map when available; the world map lives in the travel popup.
Travel yields slowed to 280 ms per 5-minute check so progress is readable. | `index.html`, `map/ascii.js`, `map/map.js`, `map/README.md`, `travel/README.md`, `test/ascii-map.test.cjs`, docs |
| 2026-12-13 | Tactical battle + first-hour UX pass: pre-battle formation/reach preview, companion orders (focus/strike/defend/protect/hold), battle items, retreat and surrender, enemy morale yields, default role/mob weapons and weapon-skill damage. Unified the Companions panel across battle party, town allies and tamed beasts; clarified recruitment labels and reasons. Actions now show current→projected costs, block reasons and risky-health warnings. Expanded the tutorial to nine first-hour steps with a visible **First steps** panel. Added `test/battle-tactics.test.cjs`; full suite 63 files. | `battle/*`, `tutorial/*`, `index.html`, `test/battle-tactics.test.cjs`, `test/tutorial.test.cjs`, `package.json`, docs |
| 2026-12-13 | NPC intelligence Phases 2–5 acceptance: added interpretive fears/weaknesses to character cards (prompt, schema, validation, editors, sheet) and a three-NPC acceptance test covering guard threat, merchant theft, innkeeper help, card/memory creation, save/load, relationship authority, isolation and duplicate-save behavior. | `npc/intelligence/character_card_manager.js`, `npc/schemas/character_card.schema.json`, `npc/data/default_character_card.json`, `index.html`, `test/npc-cards.test.cjs`, `test/npc-acceptance.test.cjs`, `package.json`, docs |
| 2026-12-13 | Temporary NPC memories + social fixes: unnamed/temporary NPC memories are now cached in localStorage (`npc_temp_memories_v1:<seed>`) and removed on `character:tempCleared` or when the player leaves the area; keeping an NPC promotes its memory into the persistent save. AI conversation now spends one shared patience point on every successful exchange and applies a bounded relation delta for ordinary friendly/hostile exchanges as well as threats/insults/help/promises. Removed a duplicate `dialogue:relation` listener in characters that applied every relation change twice, and clear temporary NPC social usage on temp-clear. | `npc/npc.js`, `dialogue/dialogue.js`, `characters/characters.js`, `index.html`, `test/npc-temp-memory.test.cjs`, `package.json`, docs |
| 2026-12-13 | User-designated model folders: added a **Use model folders on this PC** section and local-server scan/serve endpoints. Users add any folder path; the scanner lists Ollama manifests, GGUF files and MLC folders. Ollama entries connect through API mode, MLC folders are served back to WebLLM, and GGUF entries explain the Ollama/LM Studio requirement. Folder paths persist in `npc_ai_model_folders_v1`. | `index.html`, `test/serve.cjs`, `README.md`, `npc/README.md`, `ENGINE_SPEC.md`, docs |
| 2026-12-13 | Local model-server discovery + Qwen reasoning: the AI panel probes Ollama/LM Studio/llama.cpp/common local ports, lists `/v1/models` in a detected-model picker, and uses the selected model through API mode. Ollama/GGUF models are explicitly not loaded by WebLLM. Added `disableThinking` (`reasoning_effort: "none"` for local endpoints) so Qwen 3.5 reasoning models return visible content, and sentence-level sanitization of unsupported offers. | `index.html`, `npc/intelligence/api_runtime.js`, `npc/intelligence/character_card_manager.js`, `npc/intelligence/response_validator.js`, `test/api-runtime.test.cjs`, `test/npc-cards.test.cjs`, docs |
| 2026-12-13 | AI-first in-play Converse + social consequences: the People panel's Converse action now opens the AI conversation when a provider/card is ready and falls back to deterministic dialogue if it is not; added a Standard dialogue button and automatic basic-card creation. AI exchanges spend the shared per-NPC daily social budget, apply bounded relation changes through `dialogue:relation`, and add reputation/faction consequences for threats/insults. Added live character-count progress for memory extraction, provider-aware labels/warnings in the HUD/Cards/Converse panels, and a downloaded-model picker with an explicit downloaded-only filter (no automatic model choice). | `index.html`, `dialogue/dialogue.js`, `npc/aiConversation.js`, `test/dialogue.test.cjs`, `test/ai-conversation.test.cjs`, `ENGINE_SPEC.md`, `npc/README.md`, `dialogue/README.md`, docs |
| 2026-12-13 | Phase 5 advanced intelligence: capability tiers (`basic`/`standard`/`advanced`) adjust context, tokens and structured output; added context builder with evidence/knowledge boundaries and a structured response validator (emotion, evidenced claims, validated memory proposals, advisory-only actions); `npc` v0.3 listens to `crime:witnessed`/`world:incident` to create witnessed memories, exposes `shareMemory` gossip relay, and memory v0.2 adds emotional state, model summaries/staleness and richer retrieval context. Conversation UI shows emotions, uses structured output for advanced models, and can summarize memory. | `npc/*`, `index.html`, `status.html`, `ENGINE_SPEC.md`, `test/npc-phase5.test.cjs`, `package.json`, docs |
| 2026-12-13 | Phase 4 NPC-save integration + optional custom providers: saving/keeping an NPC now auto-creates a basic card and memory record from the character snapshot, imports existing interaction history, updates existing records without duplicates, and integrates with the ledger/Keep flow. The AI panel gains explicit provider switching (local WebLLM / OpenAI-compatible API), user-defined WebLLM model definitions, API base URL/model/key with warning and no silent fallback, and API streaming/cancellation. | `characters/characters.js`, `npc/*`, `index.html`, `status.html`, `ENGINE_SPEC.md`, `test/npc-save-integration.test.cjs`, `test/api-runtime.test.cjs`, `test/custom-models.test.cjs`, `package.json`, docs |
| 2026-12-13 | Phase 3 AI conversation + memory: split card chat into a new `aiConversation` module (short-term messages, no model/memory access), extended `npc` to v0.2 with per-NPC persistent memory records and `npc:memory*` events, added the memory manager (importance/retention, keyword retrieval, relationship snapshot, deterministic classification, validated model proposals) and memory-aware conversation UI. Cards stay engine-owned facts; memory is per NPC; deterministic dialogue remains untouched. | `npc/*`, `index.html`, `status.html`, `ENGINE_SPEC.md`, `test/npc-memory.test.cjs`, `test/ai-conversation.test.cjs`, `package.json`, docs |
| 2026-12-13 | Phase 2 offline NPC intelligence: added the `npc` module with persistent character cards keyed by existing NPC id, a pure card manager (authoritative snapshots, strict JSON prompt/parse/validation, inference filtering, user-edit merging, voice prompt and Phase 2 offer guard), card UI (generate/edit/export/delete/voice test), schema/template, and Node coverage. Cards travel with saves; game facts stay engine-owned. Deterministic dialogue and memory are unchanged. | `npc/*`, `index.html`, `status.html`, `ENGINE_SPEC.md`, `test/npc-cards.test.cjs`, `package.json`, `README.md`, `HANDOFF.md`, `MODULES.md`, `DESIGN.md` |
| 2026-12-13 | Phase 1 offline NPC intelligence: vendored WebLLM 0.2.89, Web Worker inference, WebGPU probe, hardware-based model choice with smaller fallbacks, load/cancel/unload/cache UI and a local test prompt. It is a service layer, not an engine module; deterministic dialogue, NPC behaviour and saves are unchanged. | `npc/*`, `index.html`, `test/npc-ai.test.cjs`, `package.json`, `README.md`, `HANDOFF.md`, `MODULES.md` |
| 2026-12-12 | World reactivity pass: corpse typing and per-creature attraction with investigators, caps and cooldowns; per-creature ambush/awareness/counter-ambush; profession/level/named NPC loot attached to corpses; localized body-part healing items; player defeat states with kind/merchant knockout, guard capture and beast/bandit kill intent; Game Over overlay; crime classification with witnesses, reporting and attribution; fines, jail time and labour. Added the `loot`, `attraction`, `ambush` and `crime` modules. | `characters/*`, `combat/*`, `items/*`, `bestiary/bestiary.js`, `loot/*`, `attraction/*`, `ambush/*`, `crime/*`, `encounters/*`, `index.html`, tests, docs |
| 2026-12-11 | Combat/survival expansion: creature-specific anatomy (human, wolf, bear, boar, spider, dragon) with per-part HP, hit shares, called-shot accuracy and natural armor; per-part equipment armor and encumbrance; intelligent NPC target scoring; survival-driven combat modifiers; player mana; persistent dead/incapacitated remains; corpse looting; tool-gated harvesting; and configurable bestiary loot tables. | `characters/bodyData.js`, `characters/body.js`, `characters/characters.js`, `characters/mainCharacter.js`, `characters/stats.js`, `combat/*`, `equipment/equipment.js`, `survival/survival.js`, `bestiary/*`, `items/data.js`, `trade/*`, `index.html`, tests, docs |
| 2026-12-11 | Combat health overhaul: fixed infinite retreat with a finite retreat budget; added per-body-part HP (head, neck, torso, arms, hands, legs, feet), blood loss, body-part targeting and called-shot penalties, enemy target profiles, missing-part penalties, permanent injuries, capture/kill estimates, bleed/stun/poison, race-based base dodge, weapon damage types (lethal/blunt/training), training weapons, knockout/capture/incapacitation outcomes, a much clearer range/retreat UI, and Sera the chapel healer. | `characters/bodyData.js`, `characters/body.js`, `characters/characters.js`, `characters/mainCharacter.js`, `characters/statsData.js`, `characters/stats.js`, `combat/*`, `equipment/data.js`, `town/*`, `index.html`, tests, docs |
| 2026-12-11 | Loop density and combat overhaul: material selling with site multipliers; item-turn-in quests; event recency weighting and a choice-event editor; populace tables for all authored sites; first playable beast-taming module (`taming/`) with calm, bond/loyalty/morale, feed/train/stable, camp training and companion panel; combat rebuilt around distance/reach (dagger 1, sword/axe/mace 2, spear/polearm 3, bow 5), advance/retreat, weapon arts, a visual duel stage and random combat events. | `taming/*`, `combat/*`, `equipment/data.js`, `trade/*`, `town/*`, `events/*`, `populace/data.js`, `editor/*`, `index.html`, tests, docs |
| 2026-12-11 | Living-world and bug-fix pass: fixed the Look around reroll (15 min cost, 30 min cooldown), 24-hour sleep (now 8 safe hours), threat-source leak, Garrick greeting completion, NPC self-name substitution, equipped-gear sale warning, journal fight ordering, missing autosave/export and inert fatigue. Added camp services at the Wanderer's Camp, faction standing, NPC schedules/relations, recruitable town companions, a working town quest editor (objectives, rewards, topic, turn-in text) and a nine-mob bestiary split by `nature` (beast vs race) with new materials and site tables. Taming design is in `BEAST_TAMING.md`. | `town/*`, `survival/*`, `locations/*`, `dialogue/*`, `equipment/*`, `game/*`, `bestiary/*`, `items/data.js`, `characters/statsData.js`, `characters/characters.js`, `editor.html`, `editor/schemas.js`, `index.html`, tests, docs |
| 2026-12-10 | Choice events v1 and first content batch: added an `events` module with conditions, requirements, stat/skill checks, flags, cooldowns, persistent history and outcomes for health, items, gold, reputation and fatigue. 125 events ship across common travel, forest, grassland, Greywatch town sites, Blackfen Marsh, camp actions and battle aftermath. The game page gains a choice-event overlay; location visits, non-travel actions and won fights can trigger events. | `events/*`, `index.html`, `status.html`, `test/events.test.cjs`, `package.json`, docs |
| 2026-12-06 | Independent war module: added a standalone, deterministic squad-battle simulator (`war/`) with formations, morale, fatigue, ranged volleys, charges, flanks, routs, auto-resolve and save/load. Units are squads; the ASCII command page `war.html` renders blocks and issues orders. The module depends on no other game module and is registered only by its own demo/test. | `war/*`, `war.html`, `test/war.test.cjs`, `package.json`, docs |
| 2026-12-06 | Progression and wild farming: XP follows `max(1, levelGap) × raceBaseXp × rankMultiplier`, with ranks F-S (1.0 down to 0.1), a growing XP curve and three manual stat points per level. Added stackable `items` (bandages, draughts, fire bombs, pelts/ears), trained combat skills and battle items, the `bestiary` wolf/goblin spawn-and-loot tables in Whispering Wood, and a `progression` module that awards XP on kills and quests. NPCs gained persistent `memory` blocks and per-NPC `<id>.memory.json` mirrors when the characters folder is connected. Greywatch gained Kaldra's Forge, the market, a forest action set and three new quests (Goblin Iron, Pelts for the Market, Scout the Caravan Road). The game page was restyled around a portrait/character column, central scene, quests/roads column and a full-width chronicle, and the editor now covers every new data file. | `characters/stats*`, `characters/mainCharacter.js`, `characters/characters.js`, `combat/*`, `items/*`, `bestiary/*`, `progression/*`, `town/*`, `map/*`, `actions/data.js`, `index.html`, `editor/*`, tests, docs |
| 2026-12-06 | Sandbox pass: added `dialogue` (personality/behavior voices, weighted topics, relation suffixes, town custom topics), `trade` (procedural gear + supplies, buy/sell), `survival` (hunger/thirst/fatigue, rations/water, starvation damage, eat/drink/rest) and `populace` (procedural villagers/pilgrims/hunters/outlaws at Greywatch Village, Old Stone Road and Whispering Wood). UI gains a People panel, dialogue/trade overlays, survival bars and Eat/Drink, and the ASCII map remains clickable. Added `GAMELOOP.md`. | `dialogue/*`, `trade/*`, `survival/*`, `populace/*`, `characters/characters.js`, `town/*`, `actions/*`, `index.html`, `debug.html`, `status.html`, tests, docs |
| 2026-12-05 | ASCII Greywatch map: added `map/ascii.js` with a monospace 2D drawing, six place tokens and a legend; `map.asciiMap()` pads rows and resolves points to location ids. The scene panel renders the grid as a CSS grid with three-column place buttons: the current site is `[@]`, direct-road places are clickable quick travel, distant places explain that a road is needed. Added a direct Village–Old Stone Road route so every Greywatch point is one click from the start. | `map/ascii.js`, `map/map.js`, `map/data.js`, `index.html`, `package.json`, new test, docs |
| 2026-12-02 | Dueling v1.0: the combat rules now expose five moves — Attack, Skills (placeholder), Dodge, Block and Items (placeholder). Dodge is a deliberate DEX-scaled stance; Block is the old Defend rule. Choosing **Fight** opens a full-screen duel overlay in the current page (no new tab) with HP bars, keys 1-5, log and result. Damage applies to the real character and NPC during the fight, so journal/loot react normally. | `combat/*`, `index.html`, `debug.html`, `status.html`, tests, docs |
| 2026-12-01 | Starting town v1.0: added `hunters_guild` and `greywatch_backstreets` sites one league from Greywatch Village. New `town` module with venue panels, gold (character currency starting at 25), room rental for 10 gold, sleep that restores HP and advances one day, data-driven NPC dialogue, and basic quests (accept/progress/turn-in). Backstreets "look for trouble" spawns 1-3 weak bandits that count toward a bounty. Tavern quests, guild trial and a cross-venue errand ship in `town/data.js`. | `town/*`, `map/data.js`, `game/data.js`, `characters/mainCharacter.js`, `characters/creatorData.js`, `characters/creator.js`, `index.html`, `debug.html`, `status.html`, tests, docs |
| 2026-12-01 | Character overhaul (Arc 1, Step 1): replaced the old ten-stat block with seven spendable stats (HP, STR, DEX, INT, CUN, CHA, WIL), a Current HP resource and derived Max HP/Armor. Added race data (Humans: 100 base HP, 0 base armor), hidden stats (reputation, hiddenReputation, NPC-only corruption), six hidden 0-100 skills with display tiers and diminishing returns, 3 points per level and four data-driven NPC archetypes. `characters/stats.js` is the new shared rule layer; characters, mainCharacter and creator migrate through it. Combat now uses STR for damage and DEX for speed/crit/dodge. Actions, travel and biome events use `hpCurrent`/new keys. | `characters/*`, `combat/*`, `actions/data.js`, `travel/data.js`, `locations/events/*`, `index.html`, `debug.html`, `status.html`, `editor/schemas.js`, tests, docs |
| 2026-11-24 | Game page and debug split: `index.html` is now a dark medieval game UI with a creator landing screen, HUD, journal, scene, actions, map roads, enemies, combat, inventory and known places. The old all-panels sandbox moved to `debug.html`. Added `game` v0.1 with authored journal objectives (visit/action/victory, `after` gates), visited sites, victory/defeat counts and `game:progress`. The game page drives travel and combat, re-rolls encounters with **Look around**, and shows the starting kit in the inventory. Old Stone Road is slightly more hostile so the first fight is reachable. | `index.html`, `debug.html`, `game/*`, `map/data.js`, `status.html`, tests, docs |
| 2026-11-24 | Tutorial v0.1 and the opening flow: the game page starts on the character creator, creates the character, loads the static map, visits `world.start` (Greywatch Village), and shows a persistent four-step tutorial (create, arrive, first action, tavern). The tutorial module stores progress in a JSON-safe slice, updates from `creator:created`/`mainCharacter:saved`, `location:visited`, `action:resolved` and `travel:completed`, and emits `tutorial:progress`. The map gains `world.start` and `startKey()`/`startSite()`; travel defaults to the tavern from the starting town; the inventory heading and starting-kit text are clearer. | `index.html`, `map/*`, `tutorial/*`, `status.html`, `test/map.test.cjs`, `test/tutorial.test.cjs`, `test/save.test.cjs`, `package.json`, docs |
| 2026-11-23 | Creator v0.1: a data-driven character creator chooses a background, origin and focus that add starting stats and equipment. `creator:create` previews/validates a draft, fires `mainCharacter:create` with the computed stats, grants the kit through `equipment:add`, then emits `creator:created`. MainCharacter v0.7 accepts `data.stats`/`data.creator` and stores the build summary. The UI gains three selects and a live preview; the editor edits `characters/creatorData.js` (settings, backgrounds, origins, focuses). | `characters/creatorData.js`, `characters/creator.js`, `characters/mainCharacter.js`, `editor/schemas.js`, `index.html`, `status.html`, `test/creator.test.cjs`, docs |
| 2026-11-23 | Added working biome events to seven of ten biomes: forest Wolf Pack, grassland Wild Berries, hills Old Cairn, coast Washed-Up Crate, desert Heat Haze and swamp Miasma, joining the tundra Snowfall. Each pairs a themed effect with a positive, negative or neutral hostility modifier; the remaining three biomes keep their disabled templates. | `locations/events/*/events.json`, docs |
| 2026-11-05 | Map v0.2: the world is now static. `map/data.js` holds twelve authored sites and thirteen routes plus interior presets; `map:load` is idempotent and `map:generate` stays as an alias. Sites use `autoLink: false` and the new `location:link` request installs the authored graph. Landmarks generate a room-and-corridor interior on the first visit with `engine.rng`, store it in `map.terrain` and reuse it. The UI/status show the static map and terrain, and the editor now edits the map. | `map/*`, `locations/locations.js`, `editor/schemas.js`, `index.html`, `status.html`, `test/map.test.cjs`, docs |
| 2026-11-02 | Characters v0.6 and encounters v0.1: NPCs store a relation `{ value, type }` (-100..100 with data-driven bands/labels) and a level; `relationFor`, `setRelation`, `adjustRelation` and `levelFor` expose them. Locations v0.5 add per-biome level ranges, a location `level`, and hostility-modified biome event chances. The new `encounters` module spawns hostility-scaled hostile NPCs on `location:visited` and awards hostility-scaled loot on `combat:ended`; source-tagged clearing keeps ordinary spawns. The UI/status show relations, levels and encounters, and the editor now edits locations and encounters. | `characters/*`, `locations/*`, `encounters/*`, `editor/schemas.js`, `index.html`, `status.html`, tests, docs |
| 2026-11-01 | Equipment v0.4: added data-driven weapon types (`sword`, `spear`, `axe`, `mace`) and armor types (`cloth`, `leather`, `mail`, `plate`, `scale`). Every catalogue item now carries `weaponType` or `armorType`; added a five-rarity axe family; saves missing a type fall back to the catalogue definition. `equipment:add` accepts `weaponType`/`armorType` filters, module events and the UI/status views show type labels, and the editor validates type keys and wrong-kind fields. | `equipment/*`, `editor/schemas.js`, `index.html`, `combat/combat.js`, tests, docs, `status.html` |
| 2026-10-31 | Equipment v0.3: swords, spears and maces fill one weapon slot with base damage, a Strength requirement and armor piercing. Added five rarity ranks (Common, Uncommon, Rare, Legendary, Unique) with strict stat bands, a shared `strength` stat, rarity/kind filtered random finds and `equipment:remove` destruction. Combat v0.2 adds weapon damage, Strength gating and armor piercing, and armor now reduces every hit while Defend doubles it. The game UI gains Find armor/Find weapon, rarity labels, a weapon slot, Strength-gated equipping and Destroy buttons; the editor validates kind, rarity and bands. | `characters/statsData.js`, `equipment/*`, `combat/*`, `index.html`, `editor/schemas.js`, tests, docs, `status.html` |
| 2026-10-31 | Equipment v0.2: armor now targets the ten body-part keys from `characters/bodyData.js` through `parts: []`. Items can cover several parts, several items can be worn at once, and overlapping parts replace conflicting items whole. Total armor sums worn items (clamped to `maxArmor`); `equippedByPart` replaces `equippedId`, with v0.1 save migration. Added head, arm, leg, hand and foot armour plus a body coverage view in the game and status tree. The editor gains a body-part multi-select, body-data reference and part checks. | `equipment/*`, `index.html`, `editor/*`, `test/equipment.test.cjs`, `test/editor.test.cjs`, docs, `status.html` |
| 2026-10-31 | Bodies: every NPC and the main character now own the same ten-part humanoid body (`head`, `torso`, paired legs/arms/hands/feet) from `characters/bodyData.js`, built/normalised by `characters/body.js`. Parts store `key`, `label`, `kind`, `side`, `parent`, `vital` and `status` (`"intact"` by default). Characters v0.5 and mainCharacter v0.6 add `body` to generation, save/load, migration and their UI; old saves gain missing parts and keep saved statuses. Status-only for now: no injury, combat or healing rule reads it; equipment uses the part keys. | `characters/bodyData.js`, `characters/body.js`, `characters/characters.js`, `characters/mainCharacter.js`, `index.html`, tests, docs, `status.html` |
| 2026-10-31 | Added the content editor (`editor.html` + `editor/core.js` + `editor/schemas.js`), a tool with no state and no events. It edits biome events, travel, armor, actions and character names/traits/ages; saves are strict JSON with headers preserved, and unknown fields/read-only slices such as `behaviorAxes` and `personalities` survive. Added `test/editor.test.cjs` and fixed the literal "null" help text and duplicate outcome ids found while testing. | `editor.html`, `editor/*`, `characters/data.js`, `travel/data.js`, `equipment/data.js`, `actions/data.js`, `test/editor.test.cjs`, `test/serve.cjs`, `package.json`, docs, `status.html` |
| 2026-10-29 | Map v0.1: a separate map spawner requests a configurable batch from locations through `location:add`, always adding the fixed tavern, castle and shack landmarks from `map/data.js`. Locations v0.4 accepts fixed definitions, stores `kind`, and reports the batch so `map:generated` fires after the last `location:added`. | `map/*`, `locations/*`, `index.html`, `test/map.test.cjs`, `test/save.test.cjs`, `package.json`, docs, `status.html` |
| 2026-10-29 | Characters v0.4: 30 named personality archetypes each carry five traits and an eight-axis behavior profile (`aggression`, `caution`, `sociability`, `honesty`, `generosity`, `loyalty`, `curiosity`, `ambition`, 0-100). Generated NPCs store `personality: { id, name }`, their trait copy and `behavior`; legacy saves without these fields are migrated by personality id or nearest trait overlap. Behavior is data-only until a future AI module reads it. | `characters/data.js`, `characters/characters.js`, `index.html`, `test/characters.test.cjs`, docs, `status.html` |
| 2026-10-29 | Save files v0.1: `GameSave` captures the world seed, baseline options and a change list, exports/imports JSON, migrates legacy full-state saves and rejects unsafe paths. The page gains **Export save file** / **Import save file**; quick save stays in `localStorage`. `index.html` now builds live and baseline worlds through one `buildEngine()` factory. | `save/*`, `index.html`, `test/save.test.cjs`, `package.json`, docs, `status.html` |
| 2026-10-27 | Travel graph: locations own bidirectional routes with distance; Travel only offers connected destinations and route distance sets journey time; actions accept route minutes and announce `travelDistance`; travel echoes the route distance. Legacy saves/imports are repaired without RNG. | `locations/*`, `actions/*`, `travel/*`, `index.html`, tests, docs, `status.html` |
| 2026-10-27 | Added the product docs to the repo: `DESIGN.md` (vision, decisions, travel/time model, roadmap) and `IDEAS.md`; wired them into the reading order and status Docs node. | `DESIGN.md`, `IDEAS.md`, `README.md`, `HANDOFF.md`, `MODULES.md`, `status.html` |
| 2026-10-25 | Travel v0.1: journeys spend time in 5-minute checks, roll a travel event each check, pause on an event, and resume on Continue. The UI drives the clock and calls `locations.visit` only on completion. | `travel/*`, `index.html`, `actions/data.js`, `characters/mainCharacter.js`, `test/travel.test.cjs`, docs, `status.html`, `package.json` |
| 2026-10-24 | Created the module handbook and added it to the doc rules. | `MODULES.md`, `README.md`, `HANDOFF.md`, `ENGINE_SPEC.md`, `status.html` |
| 2026-10-24 | Documented the current six-item armor catalogue and removed stale "no equipment yet" comments. | `HANDOFF.md`, `combat/data.js` |
| 2026-10-24 | Standardized spelling on "armor" and updated the mainCharacter subscription list in the spec. | `ENGINE_SPEC.md`, `equipment/*`, `status.html` |
| 2026-10-24 | Actions v0.2: time, costs, weighted outcomes, equipment rewards and `lastAction`; Travel now visits through locations. | `actions/*`, `test/actions.test.cjs` |
| 2026-10-24 | Equipment v0.1: body-slot armor inventory, auto-equip/swap/unequip, armor mirrored into `stats.armor`. | `equipment/*`, `characters/mainCharacter.js`, `test/equipment.test.cjs` |
| 2026-10-24 | mainCharacter v0.4: applies action effects and the equipment armor bridge; profile stats preserved on edit. | `characters/mainCharacter.js` |
| 2026-10-24 | Travel UI: destination dropdown, whole-tick time stepping, `locations.visit(travelTo)` follow-up. | `index.html`, `README.md` |

---

## At a glance

| Module | Version | Owns slice | Listens to | Emits | UI panel | Test |
|---|---|---|---|---|---|---|
| core (engine) | 0.2 | `time`, `eventLog`, `version`, `seed`, `rngState` | - | bus + tick events | clock/log | covered indirectly |
| save helper | 0.1 | none (not a module) | none | none | Export/Import save file | `save.test.cjs` |
| npc intelligence (service) | 0.1 | none (not a module) | none | window CustomEvents `npcai:*` (not engine events) | Local AI panel + test prompt | `npc-ai.test.cjs` |
| AI API provider (service) | 0.1 | none (not a module) | none | window CustomEvents `npcai:*` | AI panel API mode | `api-runtime.test.cjs` |
| characters | 0.7 | `nextId`, `named{}`, `temp{}` | `character:spawn/save/clearTemp`, `location:changed`, `combat:damage`, `dialogue:talked/topic`, `trade:bought/sold` | `character:spawned/saved/tempCleared/relationChanged` | NPC cards + body line; memory mirrors | `characters.test.cjs`, `mobs.test.cjs`, `relations.test.cjs`, `memory.test.cjs` |
| npc | 0.3 | `cards{}`, `memories{}`, `last`, `lastMemory`, `updatedAtTick`, `lastError` | none | `npc:cardSaved/Removed`, `npc:memorySaved/Removed/Shared` | NPC Cards panel; memory view in AI Conversation | `npc-cards.test.cjs`, `npc-memory.test.cjs`, `npc-save-integration.test.cjs`, `npc-phase5.test.cjs` |
| aiConversation | 0.1 | `active`, `last`, `updatedAtTick` | none | `aiConversation:started/message/memoryLinked/ended` | AI Conversation panel | `ai-conversation.test.cjs` |
| mainCharacter | 0.8 | `character` (xp, level, stat points, gold, optional `creator` summary) | `location:event`, `action:resolved`, `travel:event`, `equipment:equipped/unequipped`, `combat:damage`, `mainCharacter:create/addGold/xp` | `mainCharacter:saved/statChanged/statPointSpent/armorChanged/xp/leveled` | Main character + body grid + XP | `main-character.test.cjs`, `progression.test.cjs` |
| creator | 0.1 | `lastCreated` | `creator:create` | `mainCharacter:create`, `equipment:add`, `creator:created` | Main character build selects + preview | `creator.test.cjs` |
| equipment | 0.4 | `nextId`, `items{}`, `equippedByPart{}`, `equippedWeaponId` | `equipment:add/equip/unequip/remove`, `action:resolved` | `equipment:added/equipped/unequipped/removed` | Equipment | `equipment.test.cjs` |
| locations | 0.5 | `seed`, `createdAt`, `nextId`, `locations{}` (with `connections[]`), `currentId` | `location:add`, `location:link` | `location:added/visited/event` | Locations + biome events | `locations.test.cjs`, `locations-disk.test.cjs`, `biome-events.test.cjs` |
| map | 0.2 | `version`, `loaded`, `seed`, `total`, `lastGeneratedTick`, `lastGeneratedAt`, `sites{}`, `landmarks{}`, `terrain{}` | `map:load`, `map:generate`, `location:added`, `location:visited` | `location:add`, `location:link`, `map:generated`, `map:terrainGenerated` | Locations panel (map status + terrain) | `map.test.cjs` |
| tutorial | 0.1 | `started`, `steps{}`, `updatedAtTick`, `completedAtTick` | `creator:created`, `mainCharacter:saved`, `location:visited`, `action:resolved`, `travel:completed` | `tutorial:progress` | Tutorial checklist | `tutorial.test.cjs` |
| game | 0.1 | `started`, `visited{}`, `completed{}`, `objectiveOrder{}`, `sequence`, `actions`, `lastActionOrder`, `victories`, `lastVictoryOrder`, `defeats` | `creator:created`, `mainCharacter:saved`, `location:visited`, `action:resolved`, `combat:ended` | `game:progress` | Game page journal/HUD | `game.test.cjs` |
| actions | 0.3 | `locationId`, `locationName`, `biomeKey`, `actions[]`, `lastAction` | `location:visited`, `action:choose` | `actions:loaded`, `action:chosen/resolved/blocked` | Actions | `actions.test.cjs` |
| travel | 0.2 | `active`, `paused`, `distance`, route, `elapsedMinutes`, `durationMinutes`, `checks`, `eventCount`, `lastEvent`, `lastCompleted` | `travel:start/advance/continue/cancel` | `travel:started/progress/event/resumed/completed/cancelled` | Travel | `travel.test.cjs` |
| town | 1.3 | `roomRented`, `rentedAt*`, `quests{}`, `customQuests{}`, `spawns{}`, `talked{}`, `npcRelations{}`, `companions{}`, `lastDialogue`, `lastSleep*` | `mainCharacter`, `map` | venue services, authored/dynamic quests, scheduled presence, named-resident profiles and caravan-road spawns | Town panel + People + Quests | `town.test.cjs`, `town-named.test.cjs` |
| named | 0.1 | `records{}`, `worldEvents[]`, `playerBounty`, `last`, `lastWorldEvent` | characters, town, factions, world, party, crime | named identity, per-NPC recruitment, consequences, knowledge/memory, contextual quests and off-screen activity | People/chronicle, status | `named-npc.test.cjs` |
| survival | 1.0 | `hunger`, `thirst`, `fatigue`, `rations`, `water`, `lastMinutes`, `lastDamageMinute` | `mainCharacter`, `action:resolved` | `survival:changed/damaged` | Survival bars | `survival.test.cjs` |
| combat | 1.1 | `active`, `round`, `turn`, snapshots, `cooldowns{}`, `log[]` | `combat:start/action` | `combat:started/damage/defended/ended/itemUsed` | Duel overlay | `combat.test.cjs`, `items.test.cjs` |
| encounters | 0.1 | `enemies{}`, `lastVisit`, `lastLoot` | `location:visited`, `character:spawned/tempCleared`, `combat:ended` | `character:clearTemp`, `character:spawn`, `equipment:add` | Location visit status | `encounters.test.cjs` |
| items | 1.0 | `counts{}` | `items:add`, `combat:itemUsed` | `items:changed` | Items list + duel Items | `items.test.cjs` |
| events | 1.0 | `active`, `phase`, `eventId`, `choices`, `flags{}`, `cooldowns{}`, `history[]`, `lastResult` | `location:visited`, own `trigger/choose/close` | `event:started/resolved/closed/blocked` | Choice-event overlay | `events.test.cjs` |
| bestiary | 1.1 | `lastVisit`, `lastKill` | `location:visited`, `combat:ended` | `character:spawn`, `character:clearTemp`, `bestiary:spawned/kill`, `mainCharacter:addGold`, `items:add`, `equipment:add` | Wild mobs, XP and loot | `bestiary.test.cjs` |
| residence | 0.1 | `houses{}`, `assignments{}`, `last` | `npc:cardSaved/Removed` | `residence:assigned/released/entered` | Residences map | `residence.test.cjs` |
| bounty | 0.1 | `claims{}`, `last` | `combat:ended` | `bounty:claimed/delivered` | Remains handover | `bounty.test.cjs` |
| taming | 0.2 | `companions{}`, `activeId`, `attempts{}`, `lastResult` | `combat:subdue`, `taming:*` | `taming:tamed/failed/fed/trained/activeChanged/stabled/released` | Calm button, Companions | `taming.test.cjs` |
| loot | 0.1 | `last`, `generated` | `combat:ended` | `characters:attachRemains`, `loot:generated` | Corpse loot | `loot.test.cjs` |
| attraction | 0.1 | `corpses{}`, `last` | `location:visited` | `character:spawn`, `attraction:*` | Investigating mobs | `attraction.test.cjs` |
| ambush | 0.1 | `last` | none (own `resolve`) | `ambush:resolved` | Duel opening log | `ambush.test.cjs` |
| crime | 0.2 | `record[]`, `jail`, `last` | `player:captured`, `mainCharacter:defeated`, `combat:ended` | `crime:*` | Jail overlay | `crime.test.cjs` |
| factions | 0.2 | `values{}`, `memberships{}`, `discovered{}`, `locations{}` | `character:spawned`, `location:visited`, `combat:ended`, `crime:known`, `dialogue:outcome` | `factions:changed/locationChanged/hostile/revealed` | People faction labels | `factions.test.cjs` |
| world | 0.1 | corpse checks, incident, schedule state | `location:visited`, `character:saved`, ticks | `world:corpseEncounter/incident/incidentResolved` | Incident overlay, threats | `living-world`, `schedules`, `incidents` tests |
| ledger | 0.1 | `entries{}`, `counts{}` | `combat:ended`, `trade:*`, `characters:rescued` | `ledger:recorded/recognized` | Ledger list | `ledger-party.test.cjs` |
| party | 0.1 | `members[]` | `character:spawned` (context) | `party:recruited/refused/dismissed/formation` | Party list | `ledger-party.test.cjs` |
| battle | 0.2 | `allies[]`, `enemies[]`, order, `orders{}`, log, result | own `battle:start/action` | `battle:*`, `combat:damage/heal/ended/withdrew` | Tactical battle preview, commands and log | `battle.test.cjs`, `battle-tactics.test.cjs` |
| summons | 0.1 | `active{}` | own `create/dismiss`, tick | `summons:*` | none (dormant) | `travel-summons.test.cjs` |
| achievement | 0.1 | `progress{}`, `unlocked{}`, `last` | `combat:ended`, `taming:tamed`, `casino:won`, `achievement:event` | `achievement:progress/unlocked` | Journal achievements | `achievement-classes.test.cjs` |
| classes | 0.1 | `unlocked{}`, `selected`, `levels{}`, `xp{}`, `points{}` | `achievement:unlocked` | `class:unlocked/selected` | Character class selector | `achievement-classes.test.cjs` |
| progression | 1.0 | none (XP lives on mainCharacter) | `combat:ended`, `quest:completed` | via `mainCharacter:xp/leveled` | XP bar + level-up points | `progression.test.cjs` |
| war (standalone) | 1.1 | `active`, `phase`, `sides`, `squads{}`, `log[]`, `result` | none (own methods) | `war:started/began/order/formation/ability/volley/clash/routed/tick/ended/cleared` | `war.html` ASCII command demo | `war.test.cjs` |

Registration order in `index.html`: `statsData.js` -> `stats.js` -> `bodyData.js` -> `body.js` -> characters ->
npc -> aiConversation -> mainCharacter -> equipment -> creator -> locations -> map -> town -> factions -> crime -> survival -> items -> events ->
dialogue -> trade -> populace -> bestiary -> progression -> tutorial -> game -> actions -> travel -> combat -> loot -> attraction -> ambush -> encounters -> world -> ledger -> party -> summons -> battle. Keep
dependencies registered earlier. The body data/helper must load before the character modules; stats data
must load before characters.
The live page and the save baseline both use `buildEngine(opts)`, which registers the same
modules and applies the save's seed/start date/tick size. `war` is deliberately **not** in
that list: `war.html` and `test/war.test.cjs` register it on their own.

---

## Core engine (`engine.js` v0.2)

**Do not edit it.** If a feature seems to need a core change, add a module instead.

What it does:

- Owns the world clock, event queue, seeded RNG, whole-state save/load and the module
  registry.
- `reset(seed)` rebuilds the state and calls every module's `init(engine)` again.
  Modules must guard subscription setup with a `bound` flag.
- `load(json)` replaces the state and calls `onLoad(engine)`; it does **not** call
  `init()`. Modules re-run their normalization in `onLoad`.
- `fire(event, depth)` queues an event. `flush()` logs and announces it on
  `event:<type>` and then `event`. Depth cap 8, 500 events per flush.
- `step(n)` runs n ticks: `tick:start` -> generators -> flush -> `onTick` -> `tick:end`.
- `slice(name, defaults)` creates the module slice from a deep copy of defaults. Never
  cache the returned object; `load()` replaces it.
- `chancePerTick(chancePerDay)` converts a daily rate for the current tick size.
- RNG is mulberry32; its state is saved so the same seed and actions replay the same
  world. Modules use `engine.rng` (or the tick `rng`), never `Math.random`.

If you need a new shared engine capability, stop and discuss it first: changing core
invalidates `ENGINE_SPEC.md` v1.4 and every test's assumptions.

---

## Shared character stats (`characters/statsData.js` + `characters/stats.js`)

`CharacterStatsData` is the single content source: races, stat definitions, hidden stats,
skills, skill tiers and NPC archetypes. `characters/stats.js` is the only rule layer;
characters, mainCharacter and creator call it.

Stat entries:

| Field | Meaning |
|---|---|
| `key` | Property name in `character.stats`; also the `{ stat }` key used by events/actions |
| `label`, `short` | Full and compact UI labels |
| `kind` | `spendable` (level-up pool), `resource` (`hpCurrent`, tracks `hpMax`), `derived` (`hpMax`, `armor`) |
| `min`, `max` | Clamp range |
| `start` | Race fallback starting value |
| `track` | Resource only: the derived key that caps it (`hpMax`) |

Current block: `hp`, `str`, `dex`, `int`, `cun`, `cha`, `wil` (spendable),
`hpCurrent` (resource), `hpMax` and `armor` (derived).

**Adding a stat:** add one entry here. Stat grids and clamping iterate the list. Derived
stats need a rule in `stats.js`; spendable stats are automatically eligible for level
allocation. If NPC archetypes should weight it, add it to their `weights`.

**Skills:** append to `skills`. Tiers live in `skillTiers` and must stay contiguous.

**Adding a race:** append to `races` with `baseHp`, `baseArmor` and `startingStats`.

**Changing an existing key** is a save migration: update the legacy mapping in
`stats.js > normalise` and the related tests.

**Armor is derived:** `race.baseArmor + character.equippedArmor`. The equipment module
announces worn armor and `mainCharacter.applyEquipment` mirrors it; events never write it.
The equipment cap stays in `equipment/data.js` (`maxArmor`).

---

## Shared character body (`characters/bodyData.js` + `characters/body.js`)

Every character, NPC or main, owns the same ten-part humanoid body. The layout is content;
the builder/normaliser is shared code used by both character modules.

- `characters/bodyData.js` defines `CharacterBodyData.parts` in display order: `head`,
  `torso`, `leftLeg`, `rightLeg`, `leftArm`, `rightArm`, `leftHand`, `rightHand`,
  `leftFoot`, `rightFoot`. Each entry has `key`, `label`, `kind`, `side`, `parent` and
  `vital`. `defaultStatus` is `"intact"`.
- `characters/body.js` exposes `CharacterBody.create()`, `CharacterBody.normalise(body)` and
  the definitions. It owns no state, emits no events and never touches the DOM.
- Shape: `body: { parts: { <key>: { key, label, kind, side, parent, vital, status } } }`.
  `head` and `torso` are vital, `torso` is the root, arms/legs attach to `torso`, hands to
  their arm and feet to their leg.
- `status` is a free string and starts at `"intact"`. No injury, combat or healing rule
  reads it yet; equipment targets the part keys, not the status.
- `normalise()` rebuilds missing parts, keeps saved statuses and preserves unknown fields on
  known parts. Unknown extra part entries are kept too. Old saves therefore gain a complete
  body without losing anything.

**Adjust it:** edit `bodyData.js` for labels/order/sides/parents/vital flags. Adding or
renaming a part key is a save migration concern; `normalise()` fills new parts but old
statuses are stored under the old key. Change the status vocabulary in `bodyData.js` first,
then add the rule that reads it.

---

## Characters (`characters/characters.js` v0.7)

### Role

Generates NPCs with a named personality archetype, personality traits, a behavior profile, a
relation, a level, shared stats and a ten-part body. Intelligent races use the 30 people
archetypes, five traits and eight behavior axes. Beasts use a short mob profile, two traits,
five behavior axes and a species lifespan. Keeps them in Temporary Spawn until saved as a
Named NPC. Applies combat damage to the named NPC. Has no tick generator; spawning is
UI-driven.

Personality and behavior are **data only** for now. No dialogue, NPC event, travel or
combat rule reads `character.behavior`; it exists so a future AI module can act on it
without changing generation or save shape. Relations and levels are likewise foundations:
the encounters module seeds hostile values and levels, but no progression rule reads them.

### Files and state

- `characters/data.js` - names, surnames, age range, 30 traits, opposite pairs,
  30 personality archetypes, `behaviorAxes`, relation bands/types and level bounds. Beast
  data lives here too: `mobAgeRanges`, `mobAgeDefault`, `mobPersonalities` and
  `mobBehaviorAxes`.
- `characters/statsData.js` - shared stat definitions.
- `characters/bodyData.js` - shared ten-part body layout.
- `characters/body.js` - shared body builder/normaliser.
- `characters/characters.js` - generation, personality/behavior/body/relation/level
  normalization, storage, combat damage, disk mirror.
- Slice: `{ nextId, named: { id: character }, temp: { id: character } }`. Defeated entities
  stay in `temp` with `state: "dead" | "incapacitated" | "captured"` and are skipped by
  `clearTemp`.
- Character: `{ id, gender, name, age, personality, traits[], behavior, relation, level,
  source, stats, body, createdAtTick, createdAt }`.
- `personality` is `{ id, name }`. People have five traits and one integer 0-100 per axis in
  `CharacterData.behaviorAxes`; beasts have two traits and only `mobBehaviorAxes`
  (`aggression`, `caution`, `sociability`, `loyalty`, `curiosity`). `body` is the shared
  ten-part shape described above.
- Beast age is clamped to the species range from `bestiary/data.js.ageRange` (falling back to
  `CharacterData.mobAgeRanges`): boar 1-8, wolf 1-10, direwolf 2-12, cave bear 2-18, giant
  spider 1-5, young dragon 1-40. Intelligent races use `CharacterData.ageRange` (16-75).
- `relation` is `{ value, type }`: value is an integer -100..100, type is a key from
  `CharacterData.relations.types`. Bands: `-100..-31` hostile, `-30..0` unfriendly,
  `1..20` ambivalent, `21..40` accepting, `41..60` friendly, `61..100` type-specific
  (neutral = Friendly, ally = Loving, guardian = Protective, merchant = Trusted,
  bandit = Devoted, beast = Bonded).
- `level` is an integer clamped to `CharacterData.levels` (1..100, default 1). It is a
  framework for later progression; nothing derives stats from it yet.
- `source` is `""` for ordinary spawns or a tag such as `"encounter"` so a caller can
  clear only its own temporary NPCs.

### Code map

| Symbol | What it does |
|---|---|
| `rollStat(rng, def)` | Rolls one stat from `npcRange`; `npcBell` averages three rolls |
| `makeStats(rng)` | Builds a full stat block; resources get `<key>Max` |
| `personalityById(id)` | Looks up one archetype by id, or `null` |
| `closestPersonality(traits, list)` | Picks the archetype with the most trait overlap (legacy saves only) |
| `makeBehavior(profile, saved, axes)` | Clamps saved axes; fills missing axes from the archetype, then 50 |
| `normalisePersonality(character)` | Restores people or mob `personality`, traits and behavior; used by generation and `onLoad` |
| `normaliseMobDetails(character)` | Repairs beast age, mob traits, personality and behavior on old saves |
| `normaliseStats(character)` | Fills/clamps missing stats for old saves |
| `normaliseBody(character)` | Restores the ten-part body; keeps saved statuses, fills missing parts |
| `relationValue(raw)` / `relationInfo(value, type)` | Normalize a relation and resolve its band/label |
| `normaliseRelation(character)` | Restores `relation` for generation and `onLoad` |
| `levelValue(raw)` / `normaliseLevel(character)` | Clamp a level to the data bounds |
| `ATTRIBUTES` | Ordered generation recipe: gender, name, age, personality, traits, behavior, stats, body |
| `generate(rng)` | Runs `ATTRIBUTES` in order; later entries see earlier fields |
| `spawn(depth, overrides)` | Creates `npc_0001` with optional `{ source, level, relation, locationId, hostility, encounter }`, puts it in `temp`, optionally writes disk |
| `save(id, depth)` | Moves temp -> named, rewrites the disk mirror |
| `relationFor(value, type)` | Resolved relation info for UI/callers |
| `setRelation(id, value, type, depth)` | Sets a relation, emits `character:relationChanged` when the value changes |
| `adjustRelation(id, delta, depth)` | Adds a delta through `setRelation` and clamps |
| `levelFor(character)` | The clamped level for a character |
| `applyCombatDamage(data)` | Lowers the named/temporary NPC's HP to 0..`hpMax` |
| `clearTemp(depth, filter)` | Empties Temporary Spawn, or only entries matching `filter.source` (also on `location:changed`) |
| `connectFolder()` | Picks the project root; writes `characters/Named NPC/` and `characters/Temporary Spawn/` |

### Events

- Listens: `character:spawn` (`{ source?, level?, relation?, locationId?, hostility?,
  encounter? }`), `character:save`, `character:clearTemp` (`{ source? }`),
  `location:changed` (all UI/future modules), `combat:damage` (applies HP).
- Emits: `character:spawned` (`{ id, name, source, level, relation, relationLabel, band,
  locationId?, hostility?, encounter? }`), `character:saved`,
  `character:tempCleared` (`{ ids, source? }`) and `character:relationChanged`
  (`{ id, name, before, after, delta, relation, label, band, previousLabel, source }`) at
  `depth + 1`. `character:spawned` text includes the level.
- Damage is not re-announced as a stat event; `combat:damage` is the record.

### Adjust it

| If you want to... | Change |
|---|---|
| Add names, surnames, traits or opposite pairs | `characters/data.js` |
| Add, retune or rename a personality | `characters/data.js` `personalities` |
| Add or remove a behavior axis | `characters/data.js` `behaviorAxes`, then give every personality a value |
| Change NPC age range | `characters/data.js` `ageRange` |
| Add or retune relation bands, labels or types | `characters/data.js` `relations` |
| Change level bounds | `characters/data.js` `levels` |
| Seed a relation or level when spawning | `character:spawn` data (`relation`, `level`) or `spawn()` |
| Change a relation later | `setRelation()` / `adjustRelation()`; both fire `character:relationChanged` |
| Clear only one caller's temporary NPCs | `clearTemp(depth, { source })` or the `character:clearTemp` event |
| Change NPC stat ranges or bell curve | `characters/statsData.js` `npcRange` / `npcBell` |
| Add or retune body parts, sides, parents or vital flags | `characters/bodyData.js` (shared by NPCs and the main character) |
| Change the default body-part status | `characters/bodyData.js` `defaultStatus` |
| Add a generated NPC field | Push `{ key, generate }` into `ATTRIBUTES`; it sees `{ rng, char, engine }` |
| Change spawn/save behavior | `spawn()` / `save()` |
| Change where NPC mirrors are written | `FOLDERS`, and the `"characters"` folder name in `connectFolder()` |
| Make personality/behavior affect behavior | Add a module that reads `personality`/`behavior` through events; do not edit generation |

### Gotchas

- `init()` reruns on reset; the module subscribes only once via `bound`.
- Personality traits are copied from the archetype, not rolled independently, so the
  five traits and the behavior profile stay coherent. Generation uses one personality
  pick per NPC.
- Legacy NPCs without `personality` get the nearest archetype by trait overlap; if they
  also lack traits, the archetype traits are used. Missing behavior axes fill from the
  archetype, then `50`. Migration is deterministic and does not use RNG.
- NPCs roll armor from `[0, 0]`, so it starts at 0. NPCs cannot equip yet.
- Old saves without stats are filled deterministically from `start` values.
- Old saves without a body get all ten parts on load; a partial body keeps its saved
  statuses and unknown fields, and gains the missing parts. Body generation is
  deterministic and uses no RNG.
- Old saves without a relation or level are migrated deterministically to neutral and
  level 1; no RNG is used for migration.
- `clearTemp()` without a filter still clears every temporary NPC. `source` is opt-in, so
  ordinary UI spawns and encounter spawns can coexist.
- `relationChanged` only fires when the numeric value actually changes; a type-only change
  is silent.
- Disk writes are fire-and-forget; tests use an in-memory picker mock.

---

## Main character (`characters/mainCharacter.js` v0.7)

### Role

Owns the one player character: identity, portrait, shared stats, ten-part body,
starting-build metadata, event/action/travel effects, combat HP and the armor mirror. It
never reads the equipment, actions, travel or combat slices; everything arrives through
events. The UI calls `save()` directly and then `engine.flush()`, or uses the creator module
for a first build.

### Files and state

- `characters/mainCharacterData.js` - genders, age range, name limit, image settings,
  mirror file names.
- `characters/bodyData.js`, `characters/body.js` - shared body layout and normaliser.
- `characters/mainCharacter.js` - validation, stats, body, effects, armor bridge, mirror.
- Slice: `{ character: null }` or one object with
  `{ id, name, gender, age, image, imageSource, stats, body, creator?, createdAtTick, createdAt, updatedAtTick, updatedAt }`.
- `image` is a data URL; `imageSource` is `"upload"` or `"default"`.
- `creator` is optional `{ background, backgroundName, origin, originName, focus, focusName, equipment[] }`.

### Code map

| Symbol | What it does |
|---|---|
| `normaliseStats(character)` | Delegates to `CharacterStats.normalise` for stats, skills, hidden stats, race, level and legacy migration |
| `defaultStats()` | `normaliseStats(null)` - start values |
| `cleanCreator(raw)` | Keeps only the JSON-safe starting-build summary |
| `normaliseCharacter()` | Runs stats + body + creator normalisation on init/load |
| `defaultAvatar(name)` | Generates an SVG initials portrait as a data URL |
| `prepareImage(file)` | Browser-only center-crop, resize, WebP/PNG compression |
| `save(data, depth)` | Validates, accepts optional `data.stats`/`data.creator`, preserves stats/body/image otherwise, stores, emits `mainCharacter:saved` |
| `applyEffects(depth, effects, eventId)` | Shared clamp-and-apply loop for `{ stat, delta }`; emits one `statChanged` per real change |
| `applyEventEffects` / `applyActionEffects` | Thin wrappers that pass the location event id / action id |
| `applyTravelEffects` | Thin wrapper that applies a `travel:event` interruption with its event id |
| `applyEquipment(data, depth)` | Mirrors `totalArmor` into `stats.armor`; emits `armorChanged` only when it changes |
| `applyCombatDamage(data)` | Lowers HP when `targetId === "main"`; no duplicate event |
| `toJSON()` | Pretty character JSON for the UI |
| `writeToFolder()` / `connectFolder()` | Writes `characters/mainChar/main.json` + `profile.<ext>` |

### Events

- Listens once: `location:event` -> `applyEventEffects`;
  `action:resolved` -> `applyActionEffects`;
  `travel:event` -> `applyTravelEffects`;
  `equipment:equipped` / `equipment:unequipped` -> `applyEquipment`;
  `combat:damage` -> `applyCombatDamage`;
  `mainCharacter:create` -> `save` with the creator's validated plan.
- Emits: `mainCharacter:saved` (identity only, no image); `mainCharacter:statChanged`
  (`{ id, stat, delta, value, max, eventId }`) and `mainCharacter:armorChanged`
  (`{ id, stat: "armor", delta, value, previous, itemId, itemName }`) at `depth + 1`.

### Adjust it

| If you want to... | Change |
|---|---|
| Genders, age range, name length | `mainCharacterData.js` |
| Starting stats | `characters/statsData.js` `start` |
| Body parts, labels or status defaults | `characters/bodyData.js` (shared with NPCs) |
| Image size, quality or upload cap | `mainCharacterData.js` `imageSize`, `imageQuality`, `maxUploadBytes` |
| Default avatar colors or initials | `defaultAvatar()` (logic) |
| Which effects are applied | `applyEffects()`; it skips unknown and `equipment` stats |
| Clamp rules | `statsData.js` `min`/`max`; resources use `<key>Max` |
| Armor text (`/100`) | `applyEquipment()` plus the same text in `index.html` and `status.html` |
| Mirror file names | `mainCharacterData.js` `folder`, `jsonFile`, `imageBase` |
| Keep stats when editing the profile | Already handled in `save()`; do not rebuild stats there |
| Change a starting build | `characters/creatorData.js`, not this module |
| Keep body-part statuses when editing the profile | Already handled in `save()` via `B.normalise(existing.body)` |

### Gotchas

- The image is deliberately left out of `mainCharacter:saved` to keep logs and saves small.
- Profile edits keep the current stats, body and a previously uploaded image.
- Body normalisation rebuilds missing parts on load/save, so every saved main character has
  the full ten-part body. Part `status` is stored but no rule changes it yet.
- Effects never change armor; only equipment does.
- If no character exists, all effect/armor handlers return without writing state.
  An item equipped before the character is saved will not update `stats.armor` later.
- `applyEquipment` accepts `totalArmor` then falls back to `armor`.
- A zero delta is skipped, so no empty log lines.

---

## Character creator (`characters/creator.js` v0.1)

### Role

Turns the choice of a background, origin and focus into a starting stat block and an
equipment kit. It never writes the main character or equipment slices: it validates the
draft, then fires `mainCharacter:create`, one `equipment:add` per item and finally
`creator:created`. The UI uses `preview()` for live feedback and the first
**Create character** save; later profile edits go straight to `mainCharacter.save()`.

### Files and state

- `characters/creatorData.js` - `settings.resourceStartPercent`,
  `settings.maxStartingItems`, and the `backgrounds` / `origins` / `focuses` lists. Each
  option has `key`, `name`, `description`, `stats` (effect list) and `equipment` (keys).
- `characters/creator.js` - validation, stat calculation, kit assembly, event requests.
- Slice: `{ lastCreated: null }` or
  `{ name, background, backgroundName, origin, originName, focus, focusName, stats, equipment, createdAtTick, createdAt }`.

### Code map

| Symbol | What it does |
|---|---|
| `baseStats()` | Starts resources at the configured percentage and skills at their `start` values |
| `applyChanges(stats, changes)` | Adds an option's `{ stat, delta }` list and clamps every value |
| `planFor(draft)` | Picks the three options, combines stats and builds the de-duped, capped kit |
| `cleanProfile(draft)` | Name/gender/age rules from `mainCharacterData.js` |
| `preview(draft)` | Stats/equipment preview without validating the profile or changing state |
| `validate(draft)` | Full profile + option validation; returns the `mainCharacter:create` payload |
| `create(depth, draft)` | Stores `lastCreated`, fires the character and equipment requests, then `creator:created` |
| `backgrounds()` / `origins()` / `focuses()` | JSON-safe copies for the UI |
| `status()` | Copy of the slice for the status page |

### Events

- Listens: `creator:create` (`{ draft }`).
- Emits: `mainCharacter:create` (validated plan), `equipment:add` per item
  (`{ key, source: "creator" }`), and `creator:created`
  (`{ name, background, backgroundName, origin, originName, focus, focusName, stats, equipment }`).
- No RNG and no tick generator. `depends: ["mainCharacter", "equipment"]`.

### Adjust it

| If you want to... | Change |
|---|---|
| Add or retune a background, origin or focus | `characters/creatorData.js` lists |
| Change how full resources start | `creatorData.js` `settings.resourceStartPercent` |
| Change the kit size cap | `creatorData.js` `settings.maxStartingItems` |
| Change stat calculation or validation | `creator.js` `baseStats()` / `planFor()` |
| Change what happens on creation | `creator.js` `create()` event order |

### Gotchas

- Equipment is requested after `mainCharacter:create` so auto-equip and the armor bridge
  see the new character. Do not reorder those events.
- Starting items that conflict with an earlier item stay in the inventory rather than
  replacing worn gear; the kit lists are authored to avoid conflicts today.
- The creator is only used for the first character. Profile edits preserve stats and build
  metadata; there is no in-game rebuild yet.
- The option keys are also the stored creator metadata. Renaming a key in the data file
  makes old saves keep the old display names but still work, because metadata stores names.

---

## Equipment (`equipment/equipment.js` v0.4)

### Role

Owns the main character's armor inventory, the ten body-part assignments and one weapon
slot. Announces equip changes; the character module mirrors the summed armor into its own
stat. It never reads or writes another module's slice.

### Files and state

- `equipment/data.js` - the catalogue, five rarity ranks and the type lists. Every item has
  `kind` (`"armor"` or `"weapon"`), `rarity` and `weaponType` or `armorType`; armor has
  `parts` and `armor`, weapons have `damage`, `strength` and `armorPiercing`. Also
  `maxArmor` and `autoEquip`. `parts` uses the keys from `characters/bodyData.js`.
- Type keys: weapons `sword`, `spear`, `axe`, `mace`; armor `cloth`, `leather`, `mail`,
  `plate`, `scale`. They are listed in `weaponTypes` and `armorTypes`, so adding a family
  is a data change.
- Slice: `{ nextId, items: { id: item }, equippedByPart: { part: id }, equippedWeaponId }`.
- Armor item: `{ id: "eq_0001", key, name, kind: "armor", rarity, armorType, parts, armor,
  equipped, acquiredAtTick, acquiredAt }`.
- Weapon item: `{ id: "eq_0002", key, name, kind: "weapon", rarity, weaponType, parts: [],
  damage, strength, armorPiercing, equipped, acquiredAtTick, acquiredAt }`.

### Code map

| Symbol | What it does |
|---|---|
| `CATALOG` | Map of catalogue `key` -> definition; unknown keys are rejected; armor needs a known part, weapons need damage |
| `cleanParts(value)` | De-duplicates and filters part keys to `characters/bodyData.js` |
| `cleanRarity(value, fallback)` | Falls back to the item definition, then `common` |
| `cleanType(set, value, fallback, defaultKey)` | Validates a `weaponType`/`armorType` against its list |
| `weightedPick(rng, items)` | Random find, weighted by `weight` (default 1) |
| `cleanItem(raw)` | Validates an item during load; migrates legacy `slot` items through the catalogue |
| `normalize()` | Repairs `nextId`, drops invalid items, rebuilds `equippedByPart`, migrates `equippedId` and `equippedWeaponId` |
| `totalArmor()` / `armorFor(id)` | Sum of distinct worn armor (clamped), or 0 for non-main characters |
| `equippedWeapon()` / `weaponFor(id)` | The weapon in the slot, or null; weapons only for `"main"` |
| `rarityFor(key)` | The rarity definition for a key |
| `weaponTypeFor(key)` / `armorTypeFor(key)` | The type definition for a key, or null |
| `coverage()` | Body-ordered `{ part, label, itemId }` rows for the UI |
| `add(depth, data)` | Adds an item; random when no `key`, filtered by `kind`/`rarity`/type; auto-equips a free slot |
| `equip(itemId, depth)` | Claims every part for armor, or the weapon slot; emits `equipment:equipped` |
| `unequip(itemId, depth)` | Removes one item, or every worn item and the weapon when no id is given |
| `remove(itemId, depth)` | Unequips when needed, deletes the item, emits `equipment:removed` |

### Events

- Listens: `equipment:add` (`{ key?, kind?, rarity?, weaponType?, armorType? }`),
  `equipment:equip` (`{ itemId }`), `equipment:unequip` (`{ itemId? }`),
  `equipment:remove` (`{ itemId }`), and `action:resolved` (adds the item named by
  `equipmentKey` with `source: actionId`).
- Emits at `depth + 1`: `equipment:added`, `equipment:equipped` (includes `kind`, `rarity`,
  `weaponType`/`armorType`, `parts`, item stats, `totalArmor` and `replacedItemIds`),
  `equipment:unequipped` (includes `itemIds` and the removed `items`) and
  `equipment:removed`.

### Adjust it

| If you want to... | Change |
|---|---|
| Add or retune armor or a weapon | `equipment/data.js` `items` (then use its `key` in `actions/data.js` if it should drop) |
| Change what armor covers | Its `parts` list, using `characters/bodyData.js` keys |
| Change a weapon's power | Its `damage`, `strength` requirement and `armorPiercing` |
| Change rarity stat bands | `equipment/data.js` `rarities` (the four ranges) |
| Add an item family | Add a `{ key, label }` to `weaponTypes` or `armorTypes`, then use it on items |
| Change drop odds from Find armor/weapon | Item `weight` |
| Change the equip cap | `maxArmor` and `statsData.js` `armor.max` |
| Stop auto-equipping | `autoEquip: false` |
| Add a body part | Add it to `characters/bodyData.js`; equipment and the editor pick it up |
| Let NPCs equip | Extend the slice with per-character loadouts; add new events and a characters-side bridge |
| Change the random source | Keep `engine.rng`; never use `Math.random` |

### Gotchas

- `equippedByPart` is the source of truth for armor and `equippedWeaponId` for the weapon;
  `item.equipped` is a convenience flag.
- Armor items are atomic. Equipping bracers that overlap a gambeson's arms removes the
  whole gambeson, not just its arm coverage.
- A weapon never changes `stats.armor`; its equip/unequip events carry the unchanged
  `totalArmor`, so `mainCharacter` ignores them.
- Inventory is unlimited and items do not stack.
- `add()` auto-equips only when the slot is free; it never replaces worn equipment.
- `equipment:add` with a `rarity`, `kind` or type that matches nothing returns `null` and
  fires no event.
- A saved item's missing or unknown type falls back to its catalogue definition, then to
  the first defined type. Types are descriptive; combat reads the numeric stats.
- Unknown `equipmentKey` values are ignored silently (no item, no error).
- Load drops items whose `key` disappeared from the catalogue; do not rename keys
  without migrating saves.
- A v0.1 save's `equippedId` is migrated to `equippedByPart`; `slot` is no longer stored.
- The module does not check Strength when equipping; the UI disables the button and combat
  treats a too-heavy weapon as unusable. Keep those rules aligned.
- `armorFor()` only returns armor for `"main"`; NPCs stay at 0. `weaponFor()` only returns
  the main character's weapon.

---

## Combat (`combat/combat.js` v1.0)

### Role

Runs a deterministic duel between the main character and one NPC. DEX decides the first turn,
STR sets damage and DEX above the baseline adds crit/dodge. Combat now has a shared distance
track: each weapon has a reach, attacking requires the target to be inside it, and Advance /
Retreat consume the player's action. Ranged combatants can give ground; the arena caps how far
anyone can retreat. Combatant snapshots arrive from the UI so the module never reads another
slice. Damage is announced; the character modules apply it to the real characters.

### Files and state

- `combat/data.js` — actions, attack/block/dex/dodge tuning, weapon ranges, weapon arts,
  random combat events, trained skills and log limit.
- Slice: `active`, `round`, `turn`, `player`, `enemy`, `defending`, `dodging`, `distance`,
  `maxDistance`, `modifiers`, `lastEvent`, `cooldowns`, `winner*`, `loser*`, `subdued`,
  `startedAt*`, `endedAt*`, `log[]`.
- Snapshots: `{ id, name, hp, hpMax, str, dex, armor, species, nature, tameable,
  tameDifficulty, weapon }`. `weapon` is `null` or `{ key, name, damage, strength,
  armorPiercing, rarity, range, weaponType? }`.

### Code map

| Symbol | What it does |
|---|---|
| `cleanCombatant(raw, fallback)` | Validates a snapshot, clamps STR/DEX/armor, keeps beast/taming fields |
| `cleanWeapon(raw)` | Validates a weapon and derives `range` from `range.weaponRanges` |
| `weaponRange(combatant)` | Weapon reach, or unarmed reach |
| `inReach(combatant, distance)` | Whether the combatant can attack at the current distance |
| `attacksFor(combatant)` | Weapon-specific arts for the equipped weapon type |
| `attackDamage(attacker)` | `max(minDamage, round(stat * multiplier) + weaponDamage)` |
| `resolveHit(...)` | Base damage, piercing, effective armor, reduction, event modifiers |
| `resolveSkillHit(...)` | Same, for trained skills and weapon arts |
| `moveDistance(delta, depth)` | Advance (`-1`) or retreat (`+1`), then the enemy turn |
| `rollCombatEvent(depth)` / `applyCombatEvent` | Random round modifiers and hazards |
| `beginPlayerTurn(depth)` | Clears modifiers, rolls an event, hands the turn back |
| `enemyTurn(depth)` | Closes if out of reach, may give ground when outranging, then attacks |
| `playerAttack` / `playerSkill` / `playerWeaponAttack` | Range-gated attacks |
| `subdue(depth)` | Ends the duel with `subdued: true` for taming |
| `start` / `action` | Validate snapshots, reset the slice, dispatch actions |

### Events

- Listens: `combat:start`, `combat:action`, `combat:subdue`.
- Emits: `combat:started`, `combat:damage`, `combat:defended`, `combat:dodged`,
  `combat:prepared`, `combat:unavailable`, `combat:move`, `combat:event`, `combat:ended`.
- `combat:ended` carries `subdued: true` when a beast is calmed; bestiary, progression and
  the journal ignore subdued results.
- `combat:event` carries `{ id, name, text, effect, distance, modifiers }`.

### Range and weapon arts

| Weapon type | Reach | Example arts |
|---|---|---|
| dagger | 1 | Stab, Quick Cut |
| sword / axe / mace | 2 | Slash/Thrust, Chop/Cleave, Crush/Sweep |
| spear / polearm | 3 | Spear Thrust/Brace, Reach/Hook |
| bow | 5 | Shot, Aimed Shot |
| unarmed | 1 | Punch |

Starting distance is the shortest reach among the combatants, capped at 3. The arena max is 6.
Retreating at the cap is refused. Attacking or using an art out of reach is refused with
`combat:unavailable` and does not consume the turn, so the player can advance instead.

### Health, body parts and statuses

- Combat snapshots carry `body` (per-part HP, blood, statuses). Damage reduces overall HP and
  the targeted part; lost parts apply penalties (miss/dodge/movement/arm gating), and
  head/neck loss is an instant kill.
- The player picks a target from the body-part buttons; enemies pick from profiles (beasts and
  outlaws aim at neck/head, guards and knights at arms/legs).
- `damageType` is `lethal`, `blunt` or `training`; outcomes are kill, knockout, capture or
  incapacitated. `combat:ended` carries `outcome`, `captureChance` and `killChance`.
- Bleed is a damage-over-time, stun skips turns, poison lowers attack/dodge/healing.
- Retreating is limited by `maxRetreats` (3) and by the arena cap, so kiting is finite.
- Anatomy is data-driven per species (`human`, `wolf`, `bear`, `boar`, `spider`, `dragon`), with
  per-part `hitWeight`, `accuracy`, natural `armor` and a lost-part consequence.
- Heavy equipment adds per-part armor but also encumbrance, which reduces dodge and burdens
  movement. NPCs choose targets by actual hit chance squared times their profile preference.
- Survival condition (`survival.combatModifiers`) modifies attack and dodge continuously:
  hunger, thirst and fatigue penalize; excellent condition gives a small bonus.
- The healer at the Quiet Chapel restores HP, body parts, blood and statuses for gold.

### Adjust it

| If you want to... | Change |
|---|---|
| Rename actions or descriptions | `combat/data.js` `actions` |
| Change attack damage | `combat/data.js` `attack.stat`, `multiplier`, `minDamage` |
| Change Defend strength | `combat/data.js` `defend.armorMultiplier` |
| Change log length | `combat/data.js` `logLimit` (UI shows the last 8) |
| Change how armor reduces damage | `resolveHit()`; update this doc, `ENGINE_SPEC.md` and tests |
| Change weapon gating or piercing | `weaponInHand()` and `resolveHit()` |
| Add an enemy AI | Use the `enemyAction` hook and branch in `enemyTurn()` |
| Change turn order, flee, hit chance, variance | `combat.js` logic; update this doc and `ENGINE_SPEC.md` |
| Change who can fight | UI `startCombat()` checks plus `cleanCombatant()` |

### Gotchas

- The player always moves first; the enemy always attacks.
- Damage has no hit chance or variance; it is fully deterministic.
- Armor reduces every hit: `effectiveArmor = round(armor * (100 - piercing) / 100)` and
  `reduction = round(effectiveArmor * armorMultiplier)`. `armorMultiplier` is 1 normally
  and 2 while Defend is active.
- A weapon only works at or above its STR requirement. Otherwise the log says it is
  too heavy and `combat:damage.tooHeavy` is true.
- The player snapshot weapon comes from `equipmentModule.weaponFor("main")`. NPC
  snapshots may carry a weapon, so the counterattack path is ready for NPC loadouts.
- `start()` refuses to run while a fight is active or if both ids match.
- Lethal player damage skips the counterattack; 0 HP ends the fight immediately.
- After a fight the final snapshots and log remain until a new fight or reset.

---

## Locations (`locations/locations.js` v0.5)

### Role

Generates charted locations with a hostility and a level, links them into a travel graph,
and rolls their biome events on a visit. All randomness uses `engine.rng`. Generation is
request-driven (`location:add` from the UI or the map module); there is no tick generator.
The actions module loads actions from `location:visited`, the encounters module rolls a
hostility-scaled encounter from the same event, the travel module runs the journey, and
the UI calls `visit()` for both the Visit button and a completed journey. The graph is an
abstract link graph (no coordinates), so it does not decide how a future map is drawn.

### Files and state

- `locations/data.js` - `defaultHostility` (50) and `defaultLevel` (1), biomes with
  weather, nouns, weights, hostility ranges, `levelRange`, name
  prefixes/suffixes/patterns, hostility bands, `travelGraph` tuning.
- `locations/events/<biomeKey>/events.json` - per-biome event content, including each
  event's `hostilityModifier`.
- `locations/locations.js` - generation, fixed landmarks, routes, visits, event cache,
  disk mirror.
- Slice: `{ seed, createdAt, nextId, locations: { id: loc }, currentId }`.
- Location: `{ id, key, name, biome, biomeKey, kind, weather, hostility, level,
  connections[], seed, createdAtTick, createdAt }`.
- Connection: `{ id, distance }`; the route is stored on both endpoints with the same
  distance.
- `key` is `""` for random locations or the authored content key for a static-map site.
  `kind` is `""` for ordinary locations or a landmark id (`tavern`, `castle`, `shack`) for a
  landmark definition. Landmarks use `biomeKey: "landmark"`.
- `hostility` is 1-100 and `level` is an integer of at least 1; both are frameworks that
  encounters and later progression read.

### Code map

| Symbol | What it does |
|---|---|
| `weatherList(biome)` | Weather options with a `["Clear"]` fallback |
| `weightedPick(rng, items)` | Weighted biome choice |
| `makeName(rng, biome, usedNames)` | Builds a unique name from patterns |
| `uniqueName(base, usedNames)` | Keeps fixed landmark names unique across repeated maps |
| `hostilityFor(rng, biome)` | Integer roll inside the biome range |
| `levelFor(rng, biome)` | Integer roll inside the biome `levelRange` |
| `normalizeFixed(raw)` | Validates a fixed site from `location:add`; keeps `key` and `autoLink` |
| `normalizeDistance` / `travelMinutes` / `rollDistance` | Route distance clamps, distance -> minutes, random distance |
| `cleanConnections(raw)` | Validates loaded routes and de-duplicates ids |
| `ATTRIBUTES` | Ordered generation: biome, name, weather, hostility, level |
| `normalizeLocation` / `normalizeEvent` | Validate loaded JSON/disk content; keeps `kind`, fills level/hostility |
| `generate(rng, usedNames, usedCombos)` | Builds a candidate, avoiding repeated biome+weather until exhausted |
| `add(depth, count, fixed, batch)` / `spawn(depth, fixed, batch)` | Chart fixed landmarks and 0-100 random locations, link each, emit `location:added` |
| `labelFor(hostility)` | Band label from `hostilityBands` |
| `connectionsFor(id)` | UI-ready routes sorted by distance then name |
| `routeBetween(fromId, toId)` | One route (`distance`, `minutes`) or `null` |
| `link(data)` | Installs a static-map route from `{ fromId, toId, distance }`; unknown ids are ignored |
| `addRoute` / `connectNew` / `normalizeGraph` | Internal: mutual edges, link a new location, repair a loaded/imported graph |
| `loadEvents(force)` | Fetch + cache every biome file; records errors |
| `eventStatus()` / `eventsFor(key)` | Load summary / normalized list |
| `eventChance(event, hostility)` | Effective chance after the hostility modifier |
| `checkEvents(loc, depth)` | Independent roll per enabled event; emits `location:event` |
| `visit(id, depth)` | Async: set `currentId`, await events, emit `location:visited`, roll events |
| `writeSeed` / `writeLocation` / `writeAll` / `importDisk` / `connectFolder` | Optional `Locations/<seed>/` mirror |

### Events

- Listens: `location:add` (`{ count?, fixed?, batch? }`), `location:link`
  (`{ fromId, toId, distance }`).
- Emits: `location:added` (`{ id, key?, level, hostility, kind?, batch? }`), `location:visited`
  (`{ id, name, biome, biomeKey, weather, hostility, level }`), `location:event`
  (`{ locationId, locationName, biomeKey, eventId, name, chancePercent,
  baseChancePercent, hostility, hostilityModifier, roll, effects }`).
- Biome events roll only on a visit, not every tick.
- Route changes are part of `location:added`/`location:visited` state; there is no separate
  route event.

### Adjust it

| If you want to... | Change |
|---|---|
| Add/retune a biome or weather list | `locations/data.js` `biomes`; add a matching `locations/events/<key>/events.json` |
| Change biome frequency | Biome `weight` |
| Change hostility ranges or labels | `hostility` arrays / `hostilityBands` |
| Change location level ranges | Biome `levelRange`; `defaultLevel` for missing values |
| Change naming | `namePrefixes`, `nameSuffixes`, `namePatterns` |
| Change route distance, duration or link count | `locations/data.js` `travelGraph` (`distanceRange`, `minutesPerDistance`, `links`, `legacyDistance`) |
| Change which location a new one links to | `connectNew()` (currently current area + random neighbours) |
| Change route validation or repair | `normalizeGraph()` and `addRoute()` |
| Add a generated location field | Push `{ key, generate }` into `ATTRIBUTES`; also update `normalizeLocation()` and the disk seed import |
| Change a fixed landmark's name, biome or hostility | `map/data.js` `landmarks` (content), not this module |
| Add support for another fixed-location field | `normalizeFixed()` and `normalizeLocation()` here |
| Change an event's chance or text | The biome `events.json` (`chancePercent` 0-100 or `chance` 0-1) |
| Make an event react to hostility | Its `hostilityModifier` (-1..1); see `locations/events/README.md` |
| Disable an event | `enabled: false` in its JSON |
| Change event effects | `effects: [{ stat, delta }]` using `statsData.js` keys; armor is ignored |
| Change how many events can fire | `checkEvents()` (currently all enabled events roll independently) |
| Change event cadence | Add a new event/tick generator; keep using the tick `rng` |
| Change map seed behavior | `init()` seed fallback; note the world seed is the source |

### Gotchas

- `visit()` is async because the first visit fetches JSON. The UI awaits it and then
  calls `engine.flush()`.
- Biome JSON loading uses `fetch`; serve over HTTP, not `file://`. Use **Reload biome
  events** after editing content.
- Duplicate event ids in one file keep the first; load errors are reported in
  `eventStatus()`.
- Events are cached; a reset does not re-fetch unless forced.
- `add()` clamps random counts to 0-100; fixed landmarks are always added. A request with
  both `fixed` and `count` adds every fixed entry first, then the random count.
- Fixed landmarks bypass the biome/weather uniqueness roll but still receive routes and
  `location:added`. Their synthetic `biomeKey: "landmark"` has no event file, so visits
  cannot trigger biome events on them.
- Name generation retries 40 times, then appends a number to keep names unique. Fixed
  landmark names get a ` (2)` suffix if the same map is generated twice.
- The location mirror writes under `Locations/<seed>/`; on Windows `Locations/` and
  `locations/` are the same folder (case-insensitive). Do not add a broad ignore rule.
- `currentId` means "last visited". The UI's **Visit** button only allows a direct route
  from it (or any location when none is current), but `visit()` itself stays permissive
  for arrival handoffs and tests.
- `location:changed` only clears Temporary Spawn; it does not move the party or
  change `currentId`.
- `eventChance()` clamps hostility to 1-100, so a "0" input behaves like 1: a bad event
  with modifier 1 still has a tiny chance (2% of its base) rather than exactly 0.
- Event `hostilityModifier` is clamped to ±4, but shipped content stays within ±1 so the
  effective chance at hostility 100 is at most doubled (or removed).
- Old saves and fixed definitions without `level` get the biome's minimum level (or
  `defaultLevel`); missing hostility gets `defaultHostility`. Both migrations are
  deterministic.
- Legacy saves and hand-edited imports without `connections` are repaired on load. The
  repair links isolated locations deterministically and does not use the RNG.

---

## Encounters (`encounters/encounters.js` v0.1)

### Role

Turns hostility into hostile NPCs and loot. The module owns the `encounters` slice and
communicates only through events. On `location:visited` it asks the characters module to
clear its previous spawns, rolls the location's hostility band, and fires one
`character:spawn` per enemy with a low relation and a hostility-scaled level. When the
player wins a fight against one of those enemies (`combat:ended` with
`winnerId: "main"`), it rolls a drop and asks the equipment module for an item from a
hostility-scaled rarity band. It never reads another module's slice.

### Files and state

- `encounters/data.js` - spawn bands, `clearSource`, `maxPerVisit`, enemy relation curve,
  levels tuning, drop chance and loot rarity bands / kind weights.
- `encounters/encounters.js` - visit/spawn/loot flow, source mapping and state.
- Slice: `{ enemies: { id: enemy }, lastVisit: null, lastLoot: null }`.
- Enemy record: `{ id, name, locationId, hostility, level, relation, relationType,
  spawnedAtTick }`.
- `lastVisit`: `{ locationId, locationName, hostility, level, band, chancePercent, roll,
  triggered, count }`.
- `lastLoot`: `{ enemyId, enemyName, locationId, hostility, level, dropChancePercent, roll,
  awarded, kind, rarity }`.

### Code map

| Symbol | What it does |
|---|---|
| `bandFor(bands, key, hostility)` | First band whose `maxHostility` covers the value |
| `spawnBandFor(hostility)` | The spawn band for a visit |
| `relationFor(hostility)` | Enemy relation from `base + perHostility * hostility`, clamped |
| `enemyLevelFor(locationLevel, hostility)` | Location level plus `floor((hostility - 50) / hostilityPerLevel)` |
| `dropChanceFor(hostility)` | Drop chance from the base and per-hostility change, capped |
| `lootBandFor(hostility)` / `rarityFor(hostility)` | Rarity band and one rarity roll |
| `kindFor()` | Weighted armor/weapon pick |
| `onVisit(data, depth)` | Clears the old source, rolls spawn chance/count, fires spawns, stores `lastVisit` |
| `onSpawned(data)` | Maps a source-tagged `character:spawned` to an enemy record |
| `onCombatEnded(data, depth)` | On a main win, rolls the drop and fires `equipment:add` |
| `onTempCleared(data)` | Drops records for cleared ids |
| `enemiesFor(locationId)` / `lastVisit()` / `lastLoot()` | UI/status accessors |

### Events

- Listens: `location:visited`, `character:spawned`, `character:tempCleared`,
  `combat:ended`.
- Emits: `character:clearTemp` (`{ source }`) and `character:spawn` (with `source`,
  `locationId`, `hostility`, `level`, `relation`) from a visit, plus `equipment:add`
  (`{ kind, rarity, source: "loot", enemyId }`) on a winning fight. It does not emit its
  own event type; the state and the forwarded spawns/loot are the record.

### Adjust it

| If you want to... | Change |
|---|---|
| Change spawn odds or enemy counts | `encounters/data.js` `spawn.bands` (`chancePercent`, `minCount`, `maxCount`) |
| Change the maximum enemies per visit | `spawn.maxPerVisit` |
| Change the source tag used for clearing | `spawn.clearSource` (also update any external callers) |
| Make enemies friendlier/hostiler | `relations.base`, `relations.perHostility`, `relations.type` |
| Change how fast enemies level | `levels.hostilityPerLevel` |
| Change drop odds | `loot.dropChancePercent`, `chancePerHostility`, `maxDropChancePercent` |
| Change loot rarity by danger | `loot.rarityBands` (raise `maxHostility` and add rarities) |
| Change armor vs weapon frequency | `loot.kindWeights` |
| Change which location stats are read | `onVisit()`; locations sends them in `location:visited` |
| Stop automatic encounters | Give the module no bands, or do not register it |

### Gotchas

- The module is event-driven: register characters/equipment first, and register
  encounters in `buildEngine()` so saves include its slice.
- A visit clears only `source: "encounter"` spawns. Ordinary UI spawns and Named NPCs are
  untouched.
- The queued `character:tempCleared` arrives before the new `character:spawned` events,
  so the mapping drops old ids without deleting new enemies.
- Loot is awarded only when the main character wins and the loser is a mapped encounter
  enemy. Enemy wins and ordinary NPC fights award nothing.
- Rarity is picked from the band's list uniformly; weighting inside a band is not
  supported yet.
- `lastVisit` and `lastLoot` are informational and survive save/load.
- All randomness uses `engine.rng`; never add `Math.random`.

---

## Map (`map/map.js` v0.3)

### Role

Owns the authored world map, the authored Greywatch ASCII drawing and its procedural
interiors. The world is **static**: every game loads the same sites and routes from
`map/data.js`, so this module never charts random world locations. It asks the locations
module to create the fixed sites through `location:add`, installs the authored routes through
`location:link`, and generates a room-and-corridor interior for a landmark the first time it
is visited. It never reads or writes the locations slice; requests and results travel as
events. The terrain generator is self-contained so future travel terrain can reuse it.

### ASCII maps

`map/ascii.js` holds the 2D drawings: monospace `grid` rows and `points` for the starting
region, `siteMaps` for local interiors, and `world` with a `{ glyph, site, x, y }` entry for
every authored site. Places are `[X]` tokens. `map.asciiMap()` pads every row to one width,
resolves each point to `sites[site]`, and flags whether its token is present.
`map.worldAsciiMap()` paints a biome texture, draws every `world.routes` edge as ASCII roads
and places all tokens, so the world drawing always matches the travel graph. `index.html`
scans for `[X]`, renders a three-column button, swaps the current site for `[@]`, dims places
with no direct road and opens the travel popup on click. The data never contains `@`; the
marker is a UI concern.

### Files and state

- `map/data.js` - `world.name`, `world.start` (the starting site key), `world.locations`
  (22 authored sites with `key`, `kind`, `name`, `biome`, `biomeKey`, `weather`,
  `hostility`, `level`, optional `interior`), `world.routes` (29 `{ id, from, to, distance }`
  edges), `terrain.tiles`, `terrain.legend` and `terrain.interiors` presets.
- `map/ascii.js` - the Greywatch ASCII grid and place tokens, the full `world` coordinate
  map with one glyph per site, the legend and local `siteMaps` for the chapel, docks, camp,
  watchtower, ford and salt mine.
- `map/map.js` - validation, the idempotent load, route install, terrain generator and
  accessors.
- Slice:

```js
{
  version: 2, loaded: false, seed: 0, total: 14,
  lastGeneratedTick: null, lastGeneratedAt: "",
  sites: { contentKey: locationId },
  landmarks: { kind: locationId },
  terrain: { locationId: generatedInterior }
}
```

- `total` is the authored site count (`world.locations.length`), not a random batch size.

### Code map

| Symbol | What it does |
|---|---|
| `validSites()` / `validRoutes()` | Drops malformed or duplicate sites/routes; routes must join two known sites |
| `load(depth, data)` | Idempotent static load; fires one `location:add`, installed routes on completion |
| `onLocationAdded(e)` | Records `key -> id` / `kind -> id`; after the last site fires `location:link` per route then `map:generated` |
| `onLocationVisited(e)` | Generates the landmark interior once, when the site declares an `interior` |
| `buildTerrain(preset, engine, id)` | Room-and-corridor generator; uses `engine.rng`, returns tile rows/counts |
| `ensureTerrain(id)` / `terrainFor(id)` | Generate on demand / read the stored interior |
| `siteForLocation(id)` / `siteFor(key)` | Authored site merged with its location id |
| `startKey()` / `startSite()` | The configured starting site (falls back to the first site) and its location id after load |
| `status()` | Copy of the slice for the UI |

### Events

- Listens: `map:load` (`{}`), `map:generate` (legacy alias), `location:added`,
  `location:visited`.
- Emits: `location:add` (fixed sites), `location:link` (authored routes),
  `map:generated` (`{ batch, total, sites, landmarks, routes, alreadyLoaded? }`) and
  `map:terrainGenerated` (`{ locationId, locationName, interior, label, width, height,
  rooms }`).
- No tick generator. Terrain uses `engine.rng`, so a seed and the same first visit produce
  the same layout.

### Adjust it

| If you want to... | Change |
|---|---|
| Add, remove or retune a site | `map/data.js` `world.locations` (`key` must be unique) |
| Change where a new character starts | `map/data.js` `world.start` (must be a site key) |
| Add or move a route | `map/data.js` `world.routes` (`from`/`to` are site keys) |
| Change a landmark's interior | `map/data.js` `terrain.interiors` preset, then set the site's `interior` |
| Change the tile symbols or legend | `map/data.js` `terrain.tiles` / `terrain.legend` |
| Change generation behaviour | `map/map.js` `buildTerrain()` |
| Change how locations are built | `locations/`; this module only requests them |

### Gotchas

- `depends: ["locations"]`; register locations first. The dependency is event-based.
- Sites are sent with `autoLink: false`, so the locations module adds no random routes; the
  authored `world.routes` are the entire graph. If you add a site, add routes for it.
- `map:load` is idempotent. A second call reports `alreadyLoaded: true` and creates no
  locations; a save/load round trip keeps `loaded`, so reloading does not duplicate the map.
- Interiors are generated once and stored in `map.terrain`; later visits reuse the grid.
  They are display-only: no movement, collision, doors or loot yet.
- Reset clears the slice and any in-flight batch. Load normalizes old saves without the new
  fields (they gain `sites`/`terrain`/`version` and keep working with an empty map until
  loaded).

---

## Achievement (`achievement/achievement.js` v0.1)

- **Role:** records accomplished milestones from authoritative domain events. Owns
  `{ progress, unlocked, last, updatedAtTick }`; does not change game state.
- **Definitions:** `achievement/data.js` rows use `event`/`metric`, `target`, optional
  `amountField`, and exact `match` fields. `duel` and `innocent` are enriched from
  `combat:ended`; taming defaults to `method: "combat"`.
- **Events:** listens to `combat:ended`, `taming:tamed`, `casino:won` and the generic
  `achievement:event`; emits `achievement:progress` and `achievement:unlocked`.
- **API:** `register`, `list`, `progress(key)`, `isUnlocked(key)`, `report(metric, amount)`,
  `status`. Progress is capped, unlocks are idempotent and saved with the module slice.
- **UI:** Journal drawer shows achievement progress.

## Classes (`classes/classes.js` v0.1)

- **Role:** records unlocked classes and the selected class, separately from achievements.
  Owns `{ unlocked, selected, levels, xp, points, updatedAtTick }`.
- **Definitions:** `classes/data.js` includes `achievement`, `description`, and empty
  `abilities`/`passives`/`branches` arrays for future expansion.
- **Unlock:** listens to `achievement:unlocked` and unlocks the matching class; `unlock` and
  `select` are public. The first unlocked class is auto-selected.
- **API:** `unlock`, `select`, `isUnlocked`, `has(key)` (active), `selected`, `list`,
  `status`.
- **UI:** Character drawer shows the active class and a selector for unlocked classes.

## Tutorial (`tutorial/tutorial.js` v0.2)

### Role

Keeps the opening checklist honest. It owns nine persistent steps — create a character,
arrive in the starting town, take a first action, reach the tavern, speak with someone, take
a job, face a danger, gain a companion and fight with the party — and reacts to events from
the other modules. It never reads another slice; the UI reads the tutorial slice for labels,
checks and hints.

### Files and state

- `tutorial/data.js` - step keys, labels, hints, start and complete text. `{start}` and
  `{tavern}` are filled from `map/data.js` names.
- `tutorial/tutorial.js` - event subscriptions, progress and accessors. Notes in
  `tutorial/README.md`.
- Slice:
  `{ started, steps: { created, arrived, action, travel, talk, quest, danger, companion, battle }, updatedAtTick, completedAtTick }`.

### Code map

| Symbol | What it does |
|---|---|
| `mark(key, depth)` | Completes one step once, records ticks and emits `tutorial:progress` |
| `progress()` | `{ steps, done, total, complete, updatedAtTick, completedAtTick }` |
| `steps()` | Filled step labels and hints for the UI |
| `status()` | Copy of the slice for the status page |

### Events

- Listens: `creator:created` / `mainCharacter:saved` (created), `location:visited`
  (arrived; tavern also completes travel), `action:resolved` (action), `travel:completed`
  (tavern destination), `dialogue:started` (talk), `quest:accepted` (quest),
  `combat:started` / `battle:started` (danger), `party:recruited` /
  `town:companionJoined` / `taming:tamed` (companion), `battle:started` (battle).
- Emits: `tutorial:progress` at `depth + 1` with the step, all flags and completion ticks.
- No RNG and no tick generator. Reset clears progress; save/load keeps it.

### Adjust it

| If you want to... | Change |
|---|---|
| Change labels or hints | `tutorial/data.js` |
| Change what completes a step | `tutorial/tutorial.js` listeners |
| Turn the checklist off | Hide it in `index.html`; the slice is harmless |
| Change the starting town or tavern names | `map/data.js` (the tutorial fills tokens) |

### Gotchas

- The four base keys (`created`, `arrived`, `action`, `travel`) are required; the module
  throws if one is missing. Additional keys are optional.
- The module marks on events, not on current screen state, so leaving the starting town
  does not un-complete arrival.
- The tutorial does not gate play. It is guidance and a progress record, not a quest system.

---

## Game (`game/game.js` v0.1)

### Role

Owns the journal and exploration record for the playable `index.html` page. It tracks which
sites have been seen, how many actions/fights happened, and which authored objectives are
complete. It never reads another slice; site names come from `map/data.js` content, and all
progress arrives through events. `debug.html` exposes the old all-panels sandbox.

### Files and state

- `game/data.js` - title/tagline, opening and completion text, site blurbs, and objectives
  (`visit`, `action`, `victory`; optional `site`, `siteKind`, `after`; `{start}`, `{tavern}`,
  `{site}` tokens).
- `game/game.js` - event subscriptions, objective evaluation, progress/accessors.
- Slice:
  `{ started, startedAtTick, completedAtTick, visited{}, completed{}, objectiveOrder{}, sequence, actions, lastActionOrder, victories, lastVictoryOrder, defeats, updatedAtTick }`.
- `visited` stores `{ atTick, order }` per site; `objectiveOrder` and `sequence` let an
  `after` objective tell whether a visit happened after its prerequisite.

### Code map

| Symbol | What it does |
|---|---|
| `visitKey(data)` | Maps a location name to its authored site key |
| `evaluate(depth)` | Marks eligible objectives and emits `game:progress` |
| `objectives()` / `currentObjective()` | Filled labels/hints and the next open objective |
| `progress()` | Objective list, counts, visited sites, victories/defeats |
| `status()` | Copy of the slice for the status page |

### Events

- Listens: `creator:created` / `mainCharacter:saved` (started), `location:visited`,
  `action:resolved`, `combat:ended`.
- Emits: `game:progress` at `depth + 1`.
- No RNG and no tick generator. Reset clears progress; save/load keeps it.

### Adjust it

| If you want to... | Change |
|---|---|
| Change journal objectives or text | `game/data.js` |
| Change what counts for a victory/visit/action | `game/game.js` listeners and `evaluate()` |
| Change a site's description | `game/data.js` `siteText` |
| Change the starting site | `map/data.js` `world.start` |
| Change the game page layout | `index.html` (the sandbox is `debug.html`) |

### Gotchas

- Objective order matters for `after`. A visit, action or victory that happened before the
  prerequisite does not count; the player must do it again after it.
- The game module is deliberately small: it does not gate travel or combat and does not own
  the map, encounters or equipment.
- The landing screen and game shell both live in `index.html`. The old debug panels are
  intentionally not part of the player UI.

---

## Town (`town/town.js` v1.3)

### Role

The starting-town layer: venue services, gold spending, room rental and sleep, NPC dialogue,
a small quest system, authored named residents, and the first living-world slice. It owns the
`town` slice and reads content only from `town/data.js`. It never edits another module's
slice: gold, healing, skill training and reputation go through `mainCharacter` methods,
survival through the `survival` module, and bandits spawn through `character:spawn`. An
authored resident is kept through `characters.ensureNamed()` so the existing Named NPC, card,
memory, ledger, world-schedule and residence systems stay authoritative.

### Code map

| Symbol | What it does |
|---|---|
| `venueFor(siteKey)` / `venueView(siteKey)` | Finds the authored venue for a map site and returns public panel data |
| `service(siteKey, id)` | Rent a room, sleep, spawn backstreet trouble, or run camp rest/cook/tend |
| `talk(npcId)` / `topic(npcId, key)` / `closeDialogue()` | Dialogue tree state and `town:dialogue`/`town:topic` events |
| `acceptQuest(id)` / `turnInQuest(id)` | Quest lifecycle, site-gated, grants rewards and faction standing |
| `registerQuest(def)` / `failQuest(id)` / `checkExpiredQuests()` | Dynamic quest definitions, expiry/failure and `quest:failed` |
| `advance(match)` | Shared kill/visit/talk progress and ready detection; talk objectives can require a topic |
| `npcPresentAt(siteKey)` / `npcPresentHere()` | Current scheduled presence for authored residents and visitors |
| `npcActivity(npcId)` | Current schedule/activity label from `engine.now.hour` |
| `npcRelation(npcId)` / `adjustNpcRelation()` | Per-NPC relation, updated by dialogue and mirrored onto a kept Named NPC |
| `keepNpc(npcId)` / `isKept(npcId)` | Promote an authored resident into the same-id Named NPC/card/memory/ledger/residence flow |
| `factions()` / `factionValue()` / `adjustFaction()` | Visible faction standing |
| `companions()` / `recruitCompanion()` / `dismissCompanion()` | Recruitable town companions and the armor bonus hook |
| `enemiesFor(siteKey)` | Backstreet spawn ids still present in Temporary Spawn |
| `status()` | Deep copy for the status page and save inspection |

### Content

- `venues[]` — site key, services, NPC ids, quest ids.
- `services` — `rent_room`, `sleep`, `look_for_trouble`, `camp_rest`, `camp_cook`, `camp_tend`.
- `factions[]` — key, label, description, home site.
- `npcs[]` — greeting, optional `schedule[]`, plus topics; a topic may reference a quest.
  Named residents may add `background`, `age`, `gender`, `race`, `level`, `archetype`,
  `occupation`, `personality`, `traits` and `behavior`.
- `quests[]` — objectives (`kill`/`visit`/`talk`), optional `topic`, rewards, `readyText`.

### Events

`town:dialogue`, `town:topic`, `town:dialogueClosed`, `town:roomRented`, `town:slept`,
`town:trouble`, `town:camp`, `town:factionChanged`, `town:npcRelation`, `town:npcKept`,
`town:companionJoined`, `town:companionLeft`, `town:message`, `town:questRegistered`,
`quest:accepted`, `quest:progress`, `quest:ready`, `quest:completed`, `quest:failed`.

### Getting it wrong

- **Quest site vs current site.** Accept and turn-in require `currentSiteKey()` to equal
  the quest's `site`. A test that accepts a tavern quest from the backstreets gets `null`.
- **Sleep advances real ticks.** It calls `engine.step(ceil(1440 / tickMinutes))`; at the
  default 10-minute tick that is 144 ticks and exactly one day.
- **Spawn metadata.** Kill objectives match `character:spawned` metadata (source + map
  site), not NPC names. `look_for_trouble` uses source `backstreets`.
- **Gold is on the character.** Use `mainCharacter.spendGold` for transactions; do not edit
  `character.gold` from another module.
- **Keeping is idempotent.** `keepNpc()` uses the authored id (for example `mara`) for the
  live Named NPC. Do not generate a second `npc_####` id for the same person; cards, ledger
  entries, residences and world schedules are keyed by the id.
- **Custom dialogue topics.** The Converse overlay emits `dialogue:topic`; the town module
  strips the `custom:` prefix and advances matching `talk` objectives. A new topic that
  should complete an errand must exist in the NPC's `topics[]`.

---

## Named NPCs (`named/named.js` v0.1)

### Role

Persistent world identities for authored town residents. The module extends `TownData.npcs`
with importance, authority, courage, obligations, goals, recruitment requirements, memories,
knowledge, generated quests and off-screen activity. It owns world records but never owns a
second NPC name database. Live named characters are `journalExempt`; ordinary NPCs keep the
existing journal/card/ledger/residence path.

### Code map

| Symbol | What it does |
|---|---|
| `isNamed(id)` / `record(id)` / `list()` | Classification and public record access |
| `ensureLive(id)` | Same-id live `characters.named` instance, silent for journal callbacks |
| `syncAll()` / `activityFor(id)` / `presenceAt(siteKey)` | Schedule/activity and presence sync |
| `disruptSchedule()` / `scheduleOverride()` | Temporary routine changes after threats, incidents or injuries |
| `recruitmentStatus(id)` / `requestJoin(id)` | Per-NPC requirements/obligations, then the existing party flow |
| `threatResponse()` / `handleHarm()` | Threat, crime, bounty, faction hostility, guard response and death |
| `recordFavor()` / `breakPromise()` | Lasting favors, trust loss and recruitment consequences |
| `offerQuest()` / `maybeOfferFor()` | Contextual quest templates registered through the town quest system |
| `memoriesFor()` / `knowledgeFor()` / `shareKnowledge()` / `propagateRumour()` | Source-aware memory, reports and site-local rumours |
| `priorityFor()` / `simulationPriorities()` | Priority-based named simulation ordering |
| `propose()` | Bounded reasoning/AI proposal bridge; only verified knowledge mutates knowledge |
| `worldEvents()` / `playerBounty()` / `status()` | Off-screen history, player bounty and save inspection |

### Gotchas

- **Named identities are not journal entries.** `town.keepNpc()` rejects them and
  `npc.canSave()` returns `named`.
- **No universal recruitment formula.** Permanent obligations are intentional; the mayor and
  guildmaster cannot simply be collected.
- **No omniscience.** Use witness records, `crime:known`, or `shareKnowledge()`; distant NPCs
  do not learn by magic.
- **No LLM in the routine loop.** Off-screen activity is deterministic and bounded.

---

## Duel UI (inline in `index.html`)

Choosing **Fight** opens a full-screen duel overlay in the current page. It uses the
combat module directly, so no new tab, popup, storage handshake or second engine exists.
The overlay renders both HP bars, the five moves (keys 1-5), round/turn, log and result.
Damage is applied to the real character and NPC during the fight; **Continue** closes the
overlay after `combat:ended`.

Skills and Items are visible placeholders that do not spend the turn. Dodge is a deliberate
DEX-scaled stance; Block doubles armor reduction. `defend` remains accepted as a legacy
alias for Block.

---

## Dialogue (`dialogue/dialogue.js` v1.0)

### Role

Personality-driven conversation. It owns `dialogue`; the UI passes an NPC snapshot and the
module picks a voice, weighted lines, relation tone and options. Town NPCs use
`town.npcProfile(id)` and authored custom topics; procedural NPCs come from the characters
slice.

### Code map

| Symbol | What it does |
|---|---|
| `start(npc)` | Voice + greeting + options; emits `dialogue:started` and `dialogue:talked` |
| `choose(key)` | Resolves a topic, relation delta or returns a `trade`/`attack`/`leave` action |
| `end()` | Clears the conversation |
| `voiceFor(npc)` | Explicit voice → personality map → behavior rules → default |

### Content

`dialogue/data.js` ships nine voices (warm, wary, sly, gruff, proud, devout, cheerful,
gloomy, scholarly, plus plain fallback), 30 personality mappings, behavior fallback rules,
five topic pools per voice and five relation suffixes.

### Gotchas

- `dialogue:relation` only changes generated NPCs; town NPCs are not in the characters slice.
- Starting a conversation emits `dialogue:talked`; town listens to complete talk objectives.
- Attack is hidden when the profile sets `allowAttack: false` (town NPCs).

---

## Trade (`trade/trade.js` v1.0)

### Role

Procedural merchant stock and gold exchange. It owns `trade`, depends on `mainCharacter` and
fires equipment/survival requests.

### Flow

`open(npc)` rolls 2-4 catalogue items by rarity/level plus supplies. `buy` spends gold, then
adds gear (`equipment:add`) or supplies (`survival:supply`). `sell` removes the item and pays
half value. Offers are removed as they are bought.

### Content

`trade/data.js` sets offer counts, rarity base prices, sell multiplier and the supply list.

### Gotchas

- Selling an equipped item unequips it through `equipment:remove`.
- Buy returns `{ ok:false, reason:"gold" }` when the player is short.
- Offers are generated with `engine.rng`; the same seed gives the same stock.

---

## Survival (`survival/survival.js` v1.0)

### Role

Hunger, thirst, fatigue and simple supplies. It owns `survival`, decays needs on `onTick`,
and uses `combat:damage` on the main character for starvation.

### Code map

| Symbol | What it does |
|---|---|
| `onTick()` | Applies elapsed-time decay and zero-need damage |
| `eat()` / `drink()` | Spend a ration/waterskin and restore hunger/thirst |
| `rest()` / `restAt()` | Restore fatigue |
| `combatModifiers()` | Continuous attack/dodge/movement modifiers from current hunger, thirst and fatigue |
| `addSupplies()` | Add rations/water (actions, trade) |

### Content

`survival/data.js` sets start values, per-hour decay, damage interval and restore amounts.
Hunt and Scavenge outcomes carry `supplies`; `action:resolved` delivers them.

### Gotchas

- On load, the clock baseline resets to now so offline time does not drain needs.
- The UI's Eat/Drink buttons call the module directly; trade and actions go through events.

---

## Populace (`populace/populace.js` v1.0)

### Role

Procedural people for the three playable locations. On `location:visited` it clears the
previous `populace` spawns and fires `character:spawn` from a site table.

### Content

`populace/data.js` maps `greywatch_village`, `old_stone_road` and `whispering_wood` to
weighted roles (villager, watchman, pedlar, pilgrim, hunter, woodcutter, outlaw), level ranges
and starting relations. A role names the stats archetype and relation range/type.

### Gotchas

- The characters slice is the source of truth; this module only schedules spawns.
- Encounter hostiles are separate (`source: "encounter"`) and stay under Threats.
- Roles with negative relation cannot be traded with and can be attacked.

---

## Items (`items/items.js` v1.0)

Stackable consumables and materials. The slice is `{ counts: { <key>: n } }`; every key must
exist in `items/data.js` (`heal`, `damage`, `material`), and counts clamp to `settings.maxStack`.
`starting` seeds the opening bandages. `add(key, amount)` is the public grant; the module also
listens for `items:add` and consumes one on `combat:itemUsed`. `use(key)` heals the main
character and spends one. Battle items must be `battle: true`; the UI snapshots their counts
into the duel and the combat module fires `combat:itemUsed` so the real inventory stays in sync.

The UI's **Items** list shows counts, descriptions, a Use button for healing items and the
duel's **Items** move reads `items.battleItems()`.

## Events (`events/events.js` v1.0)

Choice events with conditions and consequences. Data lives in `events/data.js`; the module
owns `events`.

- **Trigger:** location visits roll `locationChancePercent`; non-travel actions roll
  `actionChancePercent`; won fights roll `aftermathChancePercent`. Tests and future surfaces
  can call `trigger({ source, context, eventId?, force? })`.
- **Conditions:** source, biome, map site, hostility range, player level range, required and
  forbidden flags, once, cooldown.
- **Choices:** visible requirements (item, gold, flag, stat, skill), optional stat/skill d20
  checks with success/failure outcomes.
- **Outcomes:** stat effects, item grants/spends, gold, reputation, XP and persistent flags.
  Results are returned through `status().lastResult` for the overlay.
- **State:** active event, phase, choices, flags, cooldowns, history and last result; all
  JSON-safe and save/load aware.
- **UI:** `index.html` shows a choice modal, requirement chips, check result and Continue;
  `event:started/resolved/closed/blocked` keep the page in sync.
- **First content:** 125 events across common travel, forest, grassland, Greywatch, marsh,
  camp actions and battle aftermath.
- **Editor:** live in `editor.html` with core fields and a JSON choices field.

## Bestiary (`bestiary/bestiary.js` v1.0)

Wild mob spawning and loot. On `location:visited` it clears its own `source: "mob"` spawns for
that site, rolls `bestiary/data.js` (`chancePercent`, count range and weighted mobs), and fires
`character:spawn` with the mob's race, name/role, archetype, level and relation type. Spawns
also carry `nature` (`beast` or `race`), `species`, `tameable` and `tameDifficulty`, which is
the split the taming module uses. On a player win it awards gold, rolls the material
(`items:add`) and sometimes a gear drop (`equipment:add`), then records `bestiary:kill`. The
slice keeps `lastVisit` and `lastKill` for the UI/status. The module exposes `mobs()`,
`mobFor()`, `isBeast()` and `tameableMobs()`. Whispering Wood is the first farming site; the
marsh, ridge, bay, watchtower, ford, mine, peak, waste and pale reach have their own tables.
XP comes from `progression` using the mob's race `baseXp`. Subdued/tamed beasts do not trigger
loot or kill XP.

## Taming (`taming/taming.js` v0.2)

Calm and keep `nature: "beast"` creatures. It owns the `taming` slice and never edits another
module's slice. Intelligent races are rejected with `reason: "race"`.

- **Tame check:** target must be `nature: "beast"`, `tameable: true`, and at or below
  `settings.hpThresholdPercent` (30% by default). Chance = base + Animal Handling weight +
  Cunning weight - difficulty weight + trait effects + bait/low-HP bonuses, clamped to 5-95%.
- **Mob traits:** `taming/data.js.traitEffects` maps beast traits to tame chance, starting
  bond/loyalty/morale, feed bond and the training bond threshold. Loyal is easier and trains
  earlier; Stubborn is harder and needs a higher bond.
- **Attempt:** optional bait is consumed; success creates a companion, awards XP, clears the
  wild spawn, and fires `combat:subdue` so the duel ends with `subdued: true`. Failure starts a
  per-beast cooldown.
- **Companion state:** `{ id, name, species, mobKey, traits[], personality, role, level, bond,
  loyalty, morale, hunger, injured, mountable, tricks[], tamedAt* }`.
- **Actions:** `canTame`, `tame`, `feed`, `train`, `setActive`, `stable`, `release`,
  `companionBonus`, `companions`, `active`, `tricks`, `status`.
- **Feeding/training:** feeding consumes meat (or bait) and raises bond/morale/hunger; traits
  can add bond. Training needs the trait-adjusted bond threshold and teaches a trick. Camp
  `camp_train` trains Animal Handling for gold.
- **Companion bonus:** an active guard beast grants +1 armor to the combat snapshot.
- **UI:** the duel shows a Calm button for tameable beasts under the HP threshold; the
  Companion panel shows bond/loyalty/hunger with Feed, Train, Set active/Stable and Release.
- **Design:** `BEAST_TAMING.md`. Mounts, active companion combat and dragon quest-gating are
  future work.

## Loot (`loot/loot.js` v0.1)

- **Role:** identity-driven human NPC loot. Chooses a profile by role, archetype, species,
  nature or `default`; reads `loot/data.js`.
- **Generation:** gold range plus level scaling, stackable items, guaranteed equipment,
  random equipment (key or kind/type/rarity filter), and named special drops. Higher levels
  add coin and a better `rarityByLevel` band; hostility adds coin only where the profile opts
  in.
- **Corpse attachment:** `combat:ended` -> `characters.attachRemains`. Nothing is awarded
  until `characters.lootRemains`. Bestiary creatures and encounter enemies are skipped so
  they keep their own loot path.
- **API:** `profileFor`, `generate`, `attach`, `rarityForLevel`, `status`.
- **Tuning:** everything lives in `loot/data.js` (`roleProfiles`, `profiles`, `settings`).

## Attraction (`attraction/attraction.js` v0.1)

- **Role:** dead bodies influence the site. A corpse is typed `animal`, `humanoid` or
  `monstrous`; the current site's bestiary table and each creature's `corpseTypes` decide
  which mobs care.
- **Detection:** on `location:visited` each dead body rolls once per cooldown. Chance uses
  the creature profile, corpse weight, freshness and remaining attraction budget.
- **Response:** an existing compatible living creature is marked `investigating`; otherwise a
  new `source: "attraction"` spawn appears `distant: true` at the edge with the corpse id.
  Investigators can confront the player on a later visit.
- **Limits:** `maxAttractionsPerCorpse`, `maxInvestigatorsPerCorpse`,
  `maxInvestigatorsPerLocation`, `cooldownTicks` and `maxCorpseAgeTicks`.
- **Data:** profiles can set `territorial`/`territory`, `scavenger`, `ignoreCorpses` and
  `livingPreference`.
- **Test:** `attraction.test.cjs`.

## Ambush (`ambush/ambush.js` v0.1)

- **Role:** per-creature ambush chance and opening initiative, separate from combat damage.
- **Detection:** `awarenessFor(player)` from Cunning, Dexterity, Willpower, Hunting/Bow,
  survival condition and body penalties. Higher awareness lowers `ambushChance` and raises
  `counterChance`.
- **Result:** `{ outcome: "none" | "ambush" | "counter", initiative, damage, chancePercent,
  roll }`. Ambush damage is capped to leave 1 HP; counter damage uses STR, weapon and
  condition. The UI passes `initiative` into `combat:start`.
- **Data:** `ambush/data.js` profiles keyed by mob/species/race/archetype/role.

## Crime and jail (`crime/crime.js` v0.2)

- **Role:** classify criminal actions, separate detection/reporting/attribution, store a
  record, and run the jail loop.
- **Crime actions:** `crime/data.js` defines label, severity, fine and minutes. `commit`
  stores the site, jurisdiction, victim, actor name, witnesses (`{ id, name, source,
  relation }`), witness count and four independent flags: `witnessed`, `reported`, `known`,
  `criminal`. The witness list feeds the NPC module's witnessed memory.
- **Attribution:** a witnessed crime is only reported when the site has an authority in
  `crime/data.js`; otherwise it stays `known: false`.
- **Beasts:** killing an animal (`nature: "beast"`) is not murder and creates no charge.
- **Capture:** a guard/knight capture reaches `jailPlayer`. Sentence minutes/fine are summed
  from active known crimes; the player is moved to the jail site and set `captured`.
- **Release:** `payFine` (gold check), `serveTime(minutes)` (advances the clock) and
  `labor()` (sentence credit); release resolves the charges and moves the player back to
  `releaseSite`.
- **UI:** jail overlay lists crimes, sentence, served time, gold and the three actions.
  Game Over is a separate overlay shown only for `dead`.
- **Test:** `crime.test.cjs`, `defeat.test.cjs`.

## Factions (`factions/factions.js` v0.2)

- **Role:** independent organisations and location standing. Reuses `TownData.factions` for
  the original Greywatch groups and adds hidden orders, bandits, mercenaries and smugglers.
- **State:** faction values, per-NPC public/hidden membership, discovered secrets, location
  values and a pending hostile-arrival id.
- **Membership:** role + stat archetype + explicit spawn overrides. Hidden membership is
  separate and excluded from `publicView`, dialogue and ordinary inspection.
- **Consequences:** combat, known crime, dialogue outcomes and quest turn-ins adjust faction
  and location values independently. Town's faction API delegates here when registered.
  Killing a beast (`nature: "beast"`) is ignored; only intelligent races carry standing.
- **Hostility:** faction/location thresholds; extreme hostility spawns enforcers and queues
  an immediate attack. A hostile hidden faction can turn a seemingly ordinary NPC.
- **Future:** faction-versus-faction relations and kingdom diplomacy are not implemented.

## World (`world/world.js` v0.1)

- **Role:** event-driven world simulation that does not require every NPC to update.
- **Corpse encounters:** periodic per-corpse rolls, one spawn on success, global cooldown,
  per-corpse cooldown, cleanup flag and exclusion of encounter-spawned corpses.
- **Schedules:** named/saved NPCs only; occupation schedules, activity persistence, deviation
  rolls influenced by weighted personality. Temporary spawns return null.
- **Incidents:** robbery/brawl/debt templates, temporary participants, faction-aware
  responses and a player choice overlay; outcomes adjust faction/location standing and
  participant memories.
- **Tests:** `living-world.test.cjs`, `schedules.test.cjs`, `incidents.test.cjs`.

## Ledger (`ledger/ledger.js` v0.1)

- **Role:** player-visible record of selected NPCs. Saved identities stay in characters.
- **Record:** `record(id)` saves a temporary NPC and writes name, occupation, relation,
  location, public factions and classifications.
- **Recognition:** data-driven combat/trade/rescue rules; five non-lethal fights create a
  Rival. The ledger never exposes hidden faction membership.
- **UI:** Ledger list in the side panel; dialogue option ?Write down name in ledger?.

## Party (`party/party.js` v0.1)

- **Role:** small directly accompanying group, not an army. Four companions plus the player.
- **Recruit:** relation 45+, role restrictions, state, party size and optional payment. The
  first ask only starts consideration; a 144-tick cooldown precedes the decision, which needs
  relation 55+. Refusals add a 288-tick cooldown and stack a chance penalty. Offers persist in
  `offers{}`. Acceptance also depends on reputation and personality.
- **Formation:** front/back rows persist and feed the tactical battle snapshots.
- **Dismiss:** removes the member but keeps their named identity.
- **UI:** Party list with row toggle and dismiss; ?Ask to join? in dialogue.

## Battle (`battle/battle.js` v0.2)

- **Role:** tactical five-per-side battles. The legacy one-on-one duel remains for solo fights.
- **Positioning:** front/back rows with distances 2/3/4/5; weapon reach gates attacks.
  Unarmed, dagger, club and natural weapons reach 2; spears reach 3; bows reach 5.
- **Weapons:** snapshots may set a weapon; otherwise role/archetype/mob data chooses one
  (`battle/data.js` `weapons`, `roleWeapons`, `mobWeapons`). Party companions without a match
  carry a club. Weapon skill adds accuracy and damage.
- **Order:** DEX + race speed + hidden equipment speed modifier + optional snapshot modifier.
- **Preview:** `battle.preview({ allies, enemies })` returns cleaned fighters, weapon reach,
  row distances and a reach matrix without mutating state. The UI shows it before the first
  blow and inside the battle.
- **Actions:** attack (target and part), block, dodge, move row, wait, use item, retreat,
  surrender.
- **Companion orders:** focus fire, strike now, defend the player, protect an ally, hold
  position. An order spends the player's turn, persists on the ally and is shown in the
  fighter line.
- **Personality:** cautious allies/enemies brace at low HP, aggressive combatants press the
  nearest reachable target, compassionate companions intercept threats to the main character.
- **Morale:** broken enemies may yield (`battle:yield`); a yielded enemy resolves as
  `outcome: "subdued"` instead of a kill.
- **Integration:** `combat:damage` updates real characters through CharacterBody;
  `combat:heal` and `combat:itemUsed` keep real HP and inventory in sync; `combat:ended`
  preserves loot, XP, capture and death. Retreat emits `combat:withdrew` and never defeats
  the party. `battle:ended` reports the result, including retreat and yielded counts.
- **UI:** pre-battle formation/reach preview, both sides with HP/rows/weapons/orders,
  target/part selectors, companion orders, battle items, retreat/surrender and the log.

## Summons (`summons/summons.js` v0.1)

- **Role:** dormant pet/summon foundation, separate from characters and party.
- **API:** `create`, `dismiss`, `list`, `combatants`, `template`.
- **Scope:** no current gameplay creates a summon; expiry works on tick for future use.

## Progression (`progression/progression.js` v1.0)

Owns no slice: XP and level live on the main character (`character.xp`, `character.level`,
`character.statPointsSpent`). On a player kill it computes
`round(baseXp(race) × max(1, loserLevel - playerLevel) × rankMultiplier(loserLevel))` and calls
`mainCharacter.addXp`. Quest completion awards the flat `ProgressionData.questXp`. Level-ups
use the shared `CharacterStats` curve and grant three manual points; `mainCharacter.spendStatPoint`
spends them (Armor excluded). `progression.status()` exposes xp/next/rank for the UI.

## War (`war/war.js` v1.0, standalone)

An independent squad-battle simulator. It depends on **no other module** and can run in its
own engine; the main game does not register it. It owns `war` and is presentation-free.

- **Squads, not soldiers.** Each squad stores soldiers, morale, fatigue, cohesion, ammo,
  position, facing, formation and an order. The renderer decides how many glyphs or 3D
  instances to draw.
- **Orders:** `advance` (with an optional point), `hold`, `charge`, `volley`, `fallback`;
  `formation` switches line/column/square/loose.
- **Army abilities:** data-driven `shield_wall`, `war_cry`, `rally` and `battle_magic` with
  cooldowns, durations, radius, range and attack/defense/speed buffs. `ability(id, key, options)`
  casts them; damage needs a target squad. Enemy squads use their abilities automatically.
- **Tick:** movement → ranged volleys → melee → morale/rout → ability cooldowns/buffs → end
  check. Contact uses oriented frontage, flanking, charge bonuses, armor, formation, terrain,
  fatigue and active buffs.
- **End:** no formed squads, army morale collapse, or the tick cap. `autoResolve()` runs the
  same rules; it is not a separate formula.
- **Determinism:** all randomness uses `engine.rng`, and the slice is JSON-safe, so a loaded
  battle continues identically.
- **Demo:** `war.html` loads `engine.js`, `war/data.js` and `war/war.js` only. It draws a
  64×24 ASCII field, rosters with bars, order buttons, ability buttons and a battle log.
- **Events:** `war:started`, `war:began`, `war:order`, `war:formation`, `war:ability`,
  `war:volley`, `war:clash`, `war:routed`, `war:tick`, `war:ended`, `war:cleared`.

See `war/README.md` for the full API and data schema.

## Actions (`actions/actions.js` v0.3)

### Role

Loads five area actions for the visited biome. On a choice it announces one weighted
outcome plus costs and time. It applies nothing itself: the character module applies
effects, equipment adds rewards, the UI advances the clock, and the travel module runs
a journey when the resolved action carries `travelTo`. For a Travel action the UI also
sends the route's `distance` and `durationMinutes`, so the graph decides the journey
time instead of the action's fallback `timeMinutes`.

### Files and state

- `actions/data.js` - five default actions plus optional `biomes.<biomeKey>` overrides
  (exactly five entries or the override is ignored).
- Slice: `{ locationId, locationName, biomeKey, actions[], lastAction }`.
- Action:
  `{ id, name, description, timeMinutes, costs[], outcomes[], requiresDestination, travelText }`.
- Outcome: `{ id, name, text, weight, effects[], equipmentKey }`.
- `lastAction` mirrors the last `action:resolved` data and is included in saves.

### Code map

| Symbol | What it does |
|---|---|
| `cleanEffects(list)` | Drops invalid/zero `{ stat, delta }` entries |
| `cleanOutcome(raw, actionId, index)` | Normalizes one outcome; weight <= 0 becomes 1 |
| `cleanAction(action)` | Normalizes fields and clamps `timeMinutes` to 0-1440 |
| `cleanList(list)` | Keeps the first five valid actions |
| `actionsFor(biomeKey)` | Uses the biome override only when it yields five actions |
| `weightedPick(rng, outcomes)` | Picks one outcome by weight |
| `loadFor(depth, data)` | Replaces the area's actions, clears `lastAction`, emits `actions:loaded` |
| `choose(actionId, destinationId, depth, request)` | Emits chosen, validates travel, merges costs + outcome; a valid route request overrides time and stores `travelDistance`, then emits resolved/blocked |

### Events

- Listens: `location:visited` (load the area) and `action:choose`
  (`{ actionId, destinationId?, distance?, durationMinutes? }`).
- Emits: `actions:loaded`, `action:chosen`, `action:resolved`, `action:blocked` at
  `depth + 1`.
- `action:resolved` data: `{ actionId, name, outcomeId, outcomeName, text, effects,
  timeMinutes, equipmentKey, travelTo, travelDistance, locationId, locationName, atTick,
  at }`.

### Adjust it

| If you want to... | Change |
|---|---|
| Change the default five actions | `actions/data.js` `default` (keep exactly five) |
| Add biome-specific actions | `actions/data.js` `biomes.<biomeKey>` with five entries |
| Change time/costs/outcomes | The action/outcome fields in `actions/data.js` |
| Change outcome odds | `weight` (relative; default 1) |
| Award armor | Outcome `equipmentKey` matching `equipment/data.js` |
| Give an item on every use | Not supported yet; add an outcome with no effects and an `equipmentKey`, or add a new event |
| Make a new travel action | `requiresDestination: true`, `outcomes: []`, `travelText` |
| Change how time is applied | `index.html` `chooseAction()` for normal actions; `driveTravel()` for journeys |
| Change a journey's duration | `locations/data.js` `travelGraph` (`distanceRange`, `minutesPerDistance`); the Travel action's `timeMinutes` is only a fallback when no route data arrives |
| Add requirements/skill checks | New logic in `choose()` plus a new event; document it |

### Gotchas

- The default list must contain five valid actions or the module throws at load.
  `cleanList` silently drops extra actions after five.
- An override with fewer than five valid actions is ignored completely.
- `action:chosen` is emitted before the destination check, so a blocked travel still
  logs the choice, then `action:blocked`; no costs or time are applied.
- Travel actions have no outcomes, so `outcomeId` is null and `travelTo` is the chosen
  location id. The UI sends the route's `distance`/`durationMinutes`; both are optional,
  so tests and other callers can still use the action's fallback time.
- Effects are the merged costs + outcome effects; the module never edits stats.
- Saves keep the loaded `actions[]`. Editing `actions/data.js` does not change a save
  until the next visit reloads the area.
- The UI steps `ceil(timeMinutes / tickMinutes)` ticks only for non-travel actions.
  Travel hands the route's `durationMinutes` to the travel module and calls
  `locations.visit(travelTo)` only after the journey completes.
- `lastAction` clears on the next visit; it is not a history log.

---

## Travel (`travel/travel.js` v0.2)

### Role

Runs a journey from the current location to a destination after a Travel action
resolves. It owns the in-between state: route distance, elapsed minutes, checks, pauses
and the last interruption. Travel spends time in 5-minute checks; after every check it
rolls for a travel event. An event pauses the journey until the player presses
**Continue**. The module never advances the clock and never moves the party: the UI steps the
clock, drives the checks with browser yields, and calls `locations.visit(destinationId)`
after `travel:completed`. The game page shows the journey in a modal travel popup with the
2D world ASCII map, so progress and event choices never require scrolling the scene. Duration
is supplied by the caller (normally the route's computed minutes); this module only rounds it
up to whole checks and echoes `distance` for the panel/status.

### Files and state

- `travel/data.js` - `minutesPerCheck` (5), `chancePercent` per check, optional
  `chanceByBiome` overrides, and the travel event catalogue.
- `travel/travel.js` - journey lifecycle, checks, pause/resume, duration rounding.
- Slice:
  `{ active, paused, originId, originName, destinationId, destinationName,
  destinationBiomeKey, distance, elapsedMinutes, durationMinutes, minutesPerCheck, checks,
  eventCount, pausedAtMinutes, lastEvent, lastCompleted }`.
- Event: `{ id, name, text, weight, enabled, effects: [{ stat, delta }] }`; disabled
  entries are skipped at load.
- `lastEvent` stores the interruption that caused the current pause:
  `{ eventId, name, text, effects, roll, elapsedMinutes, durationMinutes,
  destinationId, destinationName, atTick, at }`.
- `lastCompleted` stores the arrival summary:
  `{ destinationId, destinationName, originId, originName, distance, elapsedMinutes,
  durationMinutes, eventCount, atTick, at }`.

### Code map

| Symbol | What it does |
|---|---|
| `cleanEffects(list)` | Drops invalid/zero `{ stat, delta }` entries |
| `cleanEvent(raw, index)` | Normalizes one travel event and skips `enabled: false` |
| `weightedPick(rng, events)` | Picks one event by relative weight |
| `chanceFor(biomeKey)` | Per-check chance from the biome override, else `chancePercent` |
| `normalize()` | Repairs a loaded slice and clears invalid active journeys |
| `start(data, depth)` | Stores the route (`distance`, duration) and duration rounded up to whole checks; emits `travel:started` |
| `advance(depth, data)` | Adds one check, rolls for an event, pauses or emits progress/completion |
| `complete(depth)` | Clears `active`, writes `lastCompleted`, emits `travel:completed` |
| `resume(depth)` | Clears `paused` and emits `travel:resumed`; the next advance continues/completes |
| `cancel(depth)` | Abandons the journey without completing it; no refund |

### Events

- Listens: `travel:start` (`{ destinationId, destinationName, durationMinutes, distance?,
  originId?, originName?, destinationBiomeKey? }`), `travel:advance`
  (`{ minutes? }`), `travel:continue`, `travel:cancel`.
- Emits at `depth + 1`: `travel:started`, `travel:progress`, `travel:event`,
  `travel:resumed`, `travel:completed`, `travel:cancelled`. `travel:started` and
  `travel:completed` echo the route `distance`.
- `travel:event` carries `effects`; `mainCharacter` listens and applies them, emitting
  `mainCharacter:statChanged` one depth deeper.
- The UI emits `travel:advance` once per 5-minute step; the module does not schedule
  itself.

### Adjust it

| If you want to... | Change |
|---|---|
| Change check length | `travel/data.js` `minutesPerCheck` (keep 5 unless the UI tick loop is updated) |
| Make interruptions more/less common | `chancePercent`, or a biome entry in `chanceByBiome` |
| Add/retune a travel event | `travel/data.js` `events` (`weight`, `text`, `effects`) |
| Disable an event without deleting it | `enabled: false` |
| Change event effects | `effects: [{ stat, delta }]` using `statsData.js` keys; armor is ignored |
| Change journey duration | The route distance in `locations/data.js` `travelGraph`; the UI derives minutes and passes them through `action:resolved` |
| Change distance-to-time conversion | `locations/data.js` `travelGraph.minutesPerDistance` |
| Change pause/resume wording or UX | `travel/travel.js` event text plus the Travel panel in `index.html` |
| Add event choices (fight/continue/turn back) | Add a request event and options; keep resolution in modules, not the UI |
| Let travel move the party | It already asks the UI to call `locations.visit` on completion; do not call locations from this module |
| Change tick behavior during travel | `index.html` `driveTravel()`; it temporarily uses 5-minute ticks and restores the old size |

### Gotchas

- Travel events are a separate catalogue from biome events. Biome events still roll
  once when the destination is visited at the end of the journey.
- Positive events pause travel too, because every event is a scene the player sees.
- Duration is rounded up to a whole number of checks. Route times come from
  `distance * 15` minutes, so they are already multiples of 5; a hand-entered duration
  such as 27 minutes becomes 30, while the action still announced 27. Keep caller times
  multiples of 5 in content.
- `distance` is informational: event chance depends on the destination biome, not on
  route length. Longer routes get more checks, so they still see more total risk.
- An event on the final check pauses the journey; after Continue, the next
  `travel:advance` completes without adding a phantom check. The UI checks
  `elapsed >= duration` and does not step another tick before that advance.
- The module does not move `state.time`; the UI owns the clock. This keeps travel
  testable without a real clock and avoids editing core state directly.
- `driveTravel()` restores the player's previous tick size after completion or pause.
  A 5-minute tick size is a temporary travel setting. Any future generator or `onTick`
  module runs once per travel check while the journey is being driven.
- Starting a journey while one is active is ignored. Cancel does not refund time,
  costs or stat effects already spent.
- A saved in-flight journey survives `load()` (including a pause and `lastEvent`).
  Continue works after load; the UI does not auto-resume on its own.
- Travel events cannot start combat yet. Use effects only; add a new request/event pair
  if an interruption should hand off to the combat module.

---

## NPC character cards and memory (`npc/npc.js` v0.3)

### Role

Owns persistent, editable character cards and memory records for existing NPCs. One card
and one memory record per NPC id; saving again updates instead of duplicating. Both are game
state and travel with the normal save system. The model never writes here directly: pure
managers (`character_card_manager.js`, `memory_manager.js`) build/validate/merge, then the
module validates again and stores. Facts and relationship values remain engine-owned;
interpretation and memories are marked/validated.

### Files and state

- `npc/npc.js` — module factory `createNpcModule`, persistence, recovery, export/import.
- `npc/intelligence/character_card_manager.js` — snapshots, prompt, JSON parse, inference
  filtering, user edits, voice prompt/guard. No engine state.
- `npc/intelligence/memory_manager.js` — memory schema/defaults, retention/compaction,
  retrieval, deterministic interaction classification, model proposal prompt/parse/apply,
  prompt context lines. No engine state.
- `npc/schemas/character_card.schema.json`, `npc/schemas/npc_memory.schema.json`,
  `npc/data/default_character_card.json` — documented shapes and a valid card template.
- Slice: `{ cards, memories, last, lastMemory, updatedAtTick, lastError }`.
- Card fields: `schemaVersion`, `id`, `name`, `role`, `occupation`, `background`,
  `inferred_background`, `personality` (archetype, established traits, values, speech,
  motivations, behavior rules, behavior axes), `inferred_traits`, `voice` (sample lines,
  authored greeting/topics), `facts` (level, relation, location, factions, age/gender/race),
  `history`, `generation`, `createdAt/updatedAt` (+ ticks).
- Memory fields: `version`, `npc_id`, `npc_name`, `player_relationship` (snapshot, source
  `game`), `episodic_memories`, `knowledge`, `commitments`, `opinions`, `emotional_state`
  (mood/intensity/cause), `summary` with source/model/stale metadata, `nextId`, timestamps.
  Episode importance 1-10; low importance is discarded over the soft limit.
- Witnessed memory: listens to `crime:witnessed` (witness list) and `world:incident`
  (participants), creating memory only for listed witnesses. `shareMemory({ from, to,
  episodeId, source, confidence })` relays one episode as a rumor/faction report with reduced
  confidence/importance, `sharedFrom`/`viaNpcId`, dedupe and `npc:memoryShared`. No automatic
  world-wide information sharing.

### Code map

| Symbol | What it does |
|---|---|
| `save(card, depth)` | Validates, preserves `createdAt`, updates `updatedAt`, stores by id; emits `npc:cardSaved` |
| `remove(id, depth)` | Deletes one card; emits `npc:cardRemoved` |
| `get(id)` / `list()` / `has(id)` / `count()` | JSON-safe copies; list is newest-updated first |
| `exportCard(id)` / `importCard(raw)` | Standalone JSON helpers for UI and future files |
| `saveMemory(record, depth)` | Validates, preserves creation time, stores by `npc_id`; emits `npc:memorySaved` |
| `getMemory(id)` / `listMemories()` / `hasMemory(id)` / `memoryCount()` | JSON-safe memory access |
| `removeMemory(id)` / `exportMemory(id)` / `importMemory(raw)` | Memory persistence helpers; removal emits `npc:memoryRemoved` |
| `last()` / `lastMemory()` | Most recently saved card / memory record |
| `status()` | Counts, last ids, update tick and recovery error |
| `onLoad` | Rebuilds missing slices (legacy saves) and skips/reports corrupt cards or memories |

### Events

- Emits `npc:cardSaved` `{ id, name, created, updated, fallback }`, `npc:cardRemoved`
  `{ id, name }`, `npc:memorySaved` `{ npcId, name, episodes, knowledge, commitments,
  created, updated }`, `npc:memoryRemoved` `{ npcId, name }` and `npc:memoryShared`
  `{ from, to, episodeId, newEpisodeId, source }` at `depth + 1`.
- Listens to `character:saved` with a compact `data.character` snapshot. It automatically
  creates a basic card (no model) if none exists, creates/updates the memory record, imports
  up to the last 20 interactions (kind/importance mapped), preserves existing cards/memory
  and never duplicates. The game UI calls `registerSavedNpc` afterwards with the resolved
  location/factions and refreshes facts; model enrichment remains an explicit Cards action.

### Adjust it

| If you want to... | Change |
|---|---|
| Change card fields or provenance | `character_card_manager.js` and the schema/template |
| Change fact collection | `buildSnapshot()`; use game data, never model output |
| Change the generation prompt or JSON contract | `buildPrompt()` / `RESPONSE_SCHEMA` / `parseResponse()` |
| Change user-edit merging | `applyUserEdits()` / `mergeUserEdits()` |
| Change the voice test boundaries | `voiceSystemPrompt()` / `validateVoiceReply()` |
| Change memory fields or retention | `memory_manager.js` and `npc_memory.schema.json` |
| Change memory retrieval | `memory_manager.js > retrieve()` / `contextLines()` |
| Change interaction classification | `memory_manager.js > proposalFromRules()` |
| Change model memory extraction | `memory_manager.js > buildProposalPrompt()` / `parseProposal()` / `applyProposal()` |
| Change persistence or recovery | `npc/npc.js` |
| Change the card UI | `index.html` (`#cardsOverlay`, `card*` ids, `generateCard()`) |

### Gotchas

- Cards and memories are keyed by the existing NPC id. Do not create a second record for
  the same NPC.
- Game fact fields are read-only in the UI. Model output is only read from the inference
  fields; extra keys (name, role, facts, quests, items) are ignored.
- Regeneration preserves `source: "user"` inference edits and refreshes game facts.
- The voice test's offer guard is intentionally minimal; full validation is Phase 5.
- Memory records are per NPC. Do not merge them into one global store or let one NPC's
  retrieval see another NPC's episodes. Sources (`witnessed`, `told`, `rumor`, ...) are
  the foundation for later information sharing, not proof of shared knowledge.
- `player_relationship` is a snapshot of the engine's relation, never authoritative.
  Change relations through `characters.setRelation`/`adjustRelation`.
- Importance 1-2 is discarded, 3-5 is compactable, 6+ is persistent. Compaction may drop
  low-importance episodes; high-importance ones survive up to the hard limit.
- Model memory proposals are optional; deterministic classification stores threats,
  promises, help, insults, identity and trade without a model. Model wording is deduped
  against near-identical events.
- Legacy quick saves without the `npc` slice gain empty card/memory stores on load;
  corrupt records are skipped and reported via `lastError`.
- Model weights are not in the save. Cards/memories are; do not put prompts or raw model
  output in the slice beyond validated fields.

---

## AI conversation (`npc/aiConversation.js` v0.1)

### Role

Owns one short-term card-aware conversation: the selected NPC/card, recent messages and a
small end summary. It never calls the model, never reads cards or memory and never writes
another slice. The UI composes the card, retrieved memory and conversation into the local
model prompt, then stores validated memory through `npc`.

### Files and state

- `npc/aiConversation.js` — `createAiConversationModule`.
- Slice: `{ active, last, updatedAtTick }`. `active` is
  `{ npcId, npcName, cardId, messages[<=24], turns, lastMemoryId, startedAt*, updatedAt* }`.
- `last` is `{ npcId, npcName, cardId, messages, turns, endedAt, endedAtTick, lastMemoryId }`.

### Code map

| Symbol | What it does |
|---|---|
| `start({ npcId, npcName, cardId }, depth)` | Starts/resets the active conversation; closes a different one first |
| `add({ role, content, meta }, depth)` | Appends user/assistant text, trims to 24, increments turns |
| `close(depth, reason)` | Moves the active conversation to `last`; emits ended |
| `noteMemory(episodeId)` | Links the last saved memory to the active conversation |
| `active()` / `history()` / `turns()` / `last()` / `status()` | JSON-safe copies for the UI |

### Events

- Emits `aiConversation:started` `{ npcId, npcName, cardId }`,
  `aiConversation:message` `{ npcId, role, content, turns, memoryId }`,
  `aiConversation:memoryLinked` `{ npcId, memoryId }` and
  `aiConversation:ended` `{ npcId, npcName, turns, reason }` at `depth + 1`.
- Listens to nothing.

### Gotchas

- Short-term messages are saved with the engine, but they are not long-term memory and are
  capped. Long-term memories live in `npc.memories`.
- The module must not import the runtime or managers; async generation belongs to the UI.
- One active conversation only. Switching NPCs closes the previous one and records `last`.
- The game's deterministic `dialogue` module is still the in-play dialogue path.

---

## NPC local intelligence (`npc/intelligence/`, service layer v0.1)

### Role

Phase 1 of the offline NPC intelligence layer: a browser-local LLM runtime and its
initialization UI. It is **not a module**: no slice, no engine events, no tick work and
nothing in `buildEngine()` or save files. The deterministic game, dialogue, NPC relations
and memory behave exactly as before when it is unavailable. Full design and the acceptance
checklist live in `npc/README.md`.

### Files and state

- `npc/intelligence/model_catalog.js` - model table, hardware recommendation, fallback
  chain, compatibility warnings. No I/O.
- `npc/intelligence/llm_runtime.js` - `window.NpcLlmRuntime`: hardware probe, load,
  progress, generation, cancellation, cache inspection/deletion, custom models, status.
- `npc/intelligence/api_runtime.js` - `window.NpcApiRuntime`: explicit OpenAI-compatible
  API provider with streaming and cancellation.
- `npc/intelligence/llm_worker.js` - module worker hosting WebLLM's handler.
- `npc/intelligence/capabilities.js` - basic/standard/advanced model profiles.
- `npc/intelligence/context_builder.js` - minimal card+memory+history context, evidence index and unknown boundaries.
- `npc/intelligence/response_validator.js` - plain/structured reply parsing, claims evidence, proposals and offer guard.
- `npc/vendor/web-llm/` - pinned WebLLM 0.2.89 ES module + licence (Apache-2.0).
- `test/npc-ai.test.cjs` - fake worker/library tests; no GPU or download.
- No state slice. The selected model id is a preference in `localStorage` under
  `npc_ai_model_v1`; model weights are browser-cached by WebLLM, separate from saves.

### Models

| Key | WebLLM model | Approx. download | WebLLM VRAM estimate |
|---|---|---|---|
| `quality` | `Qwen2.5-3B-Instruct-q4f16_1-MLC` | 2.1 GB | 2.5 GB |
| `balanced` | `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` | 1.3 GB | 1.6 GB |
| `light` | `Llama-3.2-1B-Instruct-q4f16_1-MLC` | 750 MB | 879 MB |
| `minimal` | `SmolLM2-360M-Instruct-q4f16_1-MLC` | 320 MB | 376 MB |

Automatic choice: no WebGPU/adapter -> unavailable; software adapter -> `minimal`;
reported memory >= 8 GB or unreported -> `quality`; 4-7 GB -> `balanced`; below 4 GB ->
`minimal`. An explicit choice wins. A failed load offers the next smaller model in the
UI; no model is downloaded automatically a second time.

### Events and API

- Emits window `CustomEvent`s, not engine events: `npcai:state`, `npcai:progress`,
  `npcai:ready`, `npcai:error`, `npcai:generating`, `npcai:chunk`, `npcai:generated`,
  `npcai:generationFailed`, `npcai:generationCancelled`, `npcai:cancelled`, `npcai:unloaded`.
- `detectHardware(force?)`, `recommendation()`, `initialize(key?)`, `generate()`, `cancel()`,
  `unload()`, `cacheStatus()`, `deleteCachedModel(key)`, `status()`, `isReady()`.
- `generate()` resolves with a result object and refuses concurrent requests with code
  `busy`. It streams through the worker; the main thread stays responsive.
- Custom local models: `customModels()`, `saveCustomModel(def)`, `deleteCustomModel(key)`,
  `customCacheStatus(model)`, `deleteCustomModelCache(model)`. A definition is
  `{ label, modelId, modelUrl, modelLibUrl, vramMB? }`; `initialize(def)`/`initialize(key)`
  loads it with a WebLLM appConfig containing the extra model record. Custom URLs are
  third-party executable code and are only loaded after an explicit action.
- `npc/intelligence/api_runtime.js` is the separate **optional** OpenAI-compatible provider:
  `initialize({baseUrl, model, apiKey?, rememberKey?})`, `generate()`, `cancel()`,
  `disconnect()`, `testConnection()`, `saveConfig()`, `status()`. It emits the same
  `npcai:*` events. It is never selected or used automatically; API mode sends prompts,
  cards and memory context to the configured server, so the UI shows an explicit warning.
  The key is not written to game saves or status snapshots and is only persisted when the
  player ticks "Remember the key".
- `npc/intelligence/capabilities.js` maps a model to `basic`, `standard` or `advanced`:
  context/history/memory limits, token/paragraph budget, plain vs structured output and claim
  support. Catalogue models declare `capability`; custom definitions and API configs carry it.
- `npc/intelligence/context_builder.js` composes card facts, retrieved memory, recent history,
  an evidence index and explicit unknown boundaries. It does not send the whole world/memory
  file.
- `npc/intelligence/response_validator.js` parses plain text or structured JSON
  (`dialogue`, `emotion`, `claims`, `memory_proposals`, `action_proposals`). Claims need valid
  evidence; memory proposals are validated by the memory manager; action proposals are
  advisory and state-changing fields are rejected. Unsupported offers stay blocked.
- Memory v0.2 adds emotional state, model summaries with staleness, `shareEpisode()` and
  witness/gossip foundations. `npc` v0.3 listens to `crime:witnessed`/`world:incident` and
  exposes `shareMemory`. Phase 5's conversation UI uses the capability profile and validator.

### Adjust it

| If you want to... | Change |
|---|---|
| Add, remove or retune a model | `npc/intelligence/model_catalog.js` `models`; keep `modelId` in WebLLM's prebuilt list |
| Change hardware selection | `model_catalog.js` `recommend()` |
| Change loading/generation/cancel behaviour | `llm_runtime.js` |
| Change the inference transport | `llm_worker.js`; the UI talks through `NpcLlmRuntime` only |
| Change the AI panel or its copy | `index.html` (`#aiOverlay`, `ai*` ids, `renderLlm()`) |
| Change model capability tiers | `capabilities.js`; set `capability` in catalogue/custom/API config |
| Change conversation context/boundaries | `context_builder.js` |
| Change structured reply/claims validation | `response_validator.js` |
| Add witnessed/gossip memory | `npc/npc.js` listeners/`shareMemory`, `memory_manager.js` |
| Change memory summaries | `memory_manager.js` `buildSummaryPrompt()`/`applyModelSummary()` |
| Change offline/caching behaviour | WebLLM cache options in the load call; document the first-launch distinction |

### Gotchas

- First launch is not offline: WebLLM must download the weights once. After caching, the
  same model loads and generates without the network. Do not claim otherwise.
- The local runtime has no remote client, API key or cloud fallback. The Node test asserts the
  local source contains no `fetch(` and no remote URL. The optional API provider is separate,
  explicit and never selected automatically.
- Custom local models are user-supplied third-party artifacts; validate/store the definition
  but only load on an explicit action. Custom URLs are not a remote inference fallback.
- Loading/parsing the WebLLM vendor bundle is deferred until the AI panel is used, so
  normal play does not pay for it.
- One model and one generation at a time. Closing the panel does not unload the model.
- Deleting cached weights is explicit and refused while that model is loaded.
- Model sizes are estimates; WebLLM reports real progress. Browser storage can evict the
  cache, so the panel reports cached/not cached.
- Phase 5 parses structured output only through the validator; game facts and state are never
  taken from model text. The deterministic `dialogue` module remains the in-play path.

---

## Save helper (`save/gameSave.js` v0.1)

### Role

Exports and imports a game as a JSON file: world seed + baseline engine options + the changes
needed to rebuild the live state. It is **not a module**: no slice, no events, no tick work. It
sits on top of `engine.serialize()` and `engine.load()` and never edits core. The page and the
Node tests supply the same `buildEngine(opts)` factory for the baseline.

### Format and API

- Format v1: `{ format: "text-rpg-save", formatVersion: 1, savedAt, label, seed, baseline:
  { startDate, tickMinutes }, changes[] }`.
- Changes are `{ op: "set", path, value }` or `{ op: "delete", path }`; paths are arrays.
- Objects diff key by key; arrays (including `eventLog`) are replaced whole.
- `capture(engine, buildEngine)` -> save object.
- `read(textOrObject, { buildEngine })` -> validated/migrated save object.
- `restore(input, engine, { buildEngine })` -> rebuilds the baseline, applies changes, calls
  `engine.load()`, returns the save object.
- `changesBetween`, `applyChanges`, `validate`, `stringify`, `fileName` are exposed for tests/UI.
- `MIGRATIONS = { 0: legacyToV1 }`; v0 is a raw legacy engine state. A newer `formatVersion` is
  refused.
- `test/save.test.cjs` covers all of the above.

### Adjust it

| If you want to... | Change |
|---|---|
| Add a module | Register it in `buildEngine()` in `index.html`; otherwise the save baseline is incomplete |
| Change the file name | `fileName()` |
| Change the change limit | `MAX_CHANGES` (default 20,000) |
| Add a format version | Bump `FORMAT_VERSION`, add `MIGRATIONS[<old>]`, update `save/README.md` and `ENGINE_SPEC.md` |
| Change what is exported | `capture()`; keep `restore()` symmetric |
| Inspect a file by hand | Keep the pretty JSON from `stringify()` |

### Gotchas

- The live engine's seed is ignored on import; the file's seed and baseline win.
- `buildEngine(opts)` must return a **new** engine with every module registered and `opts`
  applied; reusing the live engine would corrupt the diff.
- Save paths must start at a top-level state key and cannot contain `__proto__`, `prototype` or
  `constructor`.
- Quick Save/Load still uses `localStorage` slot `save1`; save files are a separate path.
  `status.html` reads the quick-save slot.
- In-memory event-log entries can hold `data: undefined`; JSON drops that property, so restored
  state matches the JSON form of the live state.
- Today a save is often close to full-state size because most content is created by play.

---

## UI wiring (`index.html`)

The page is not a module. It registers modules, renders panels and fires requests.

| Area | Key symbols | Notes |
|---|---|---|
| Module registration | `buildEngine(opts)` | One factory for the live world and the save baseline; registers modules in dependency order and applies `seed`/`startDate`/`tickMinutes` |
| Request helper | `act(type, data)` | `engine.fire(...)` then `engine.flush()`; use it for simple buttons |
| Save files | `#saveFile`, `#loadFile`, `#saveFileInput` | **Export** calls `GameSave.capture(engine, buildEngine)` and downloads JSON; **Import** reads the file and calls `GameSave.restore(text, engine, { buildEngine })`. Quick Save/Load still uses `localStorage` |
| Action flow | `chooseAction(action, destinationId, route)` | Fires `action:choose` with the route `distance`/`minutes`, flushes, then steps time for a normal action or hands `travelTo` to `beginTravel()` |
| Travel destinations | `renderActions()` | Travel's dropdown is built from `locationsModule.connectionsFor(locationId)`; each option shows name, biome, distance and minutes, and the Choose button is disabled when there are no routes |
| Route gating | `visitLocation(id)` / `renderLocations()` | **Visit** and the Visit button require a direct route from `currentId`; the tooltip names the blocker. `locations.visit()` itself stays permissive |
| Travel flow | `beginTravel(last)` / `driveTravel()` / `arriveTravel(completed)` | Starts a journey with the route distance and time, steps the clock one 5-minute tick per check, restores the tick size, and visits the destination only on completion |
| Travel panel | `renderTravel()` / `#travelContinue` / `#travelCancel` | Shows origin/destination, route distance, elapsed minutes, checks and the paused event; Continue clears the pause and resumes |
| Main character | `#mcSave` handler | Calls `mainCharModule.save(...)` directly, then `engine.flush()` |
| Local AI | `#aiPanelButton` / `renderLlm()` / `NpcLlmRuntime` | Opens `#aiOverlay`; listens to window `npcai:*` CustomEvents, not engine events. Not a module and has no save state |
| AI providers | `#aiProvider` / `#aiApi*` / `#aiCustom*` | Explicit local-vs-API switch, API config with warning, and user-defined WebLLM model definitions; no silent fallback |
| NPC cards | `#cardPanelButton` / `renderCardList()` / `generateCard()` | Opens `#cardsOverlay`; uses `NpcCharacterCards` and the `npc` module; card events refresh the count/list |
| AI Conversation | `#convoPanelButton` / `askConvo()` / `rememberExchange()` | Opens `#convoOverlay`; uses `aiConversation`, `NpcMemory`, `NpcCharacterCards` and the runtime; memory writes go through `npc.saveMemory` |
| Combat | `combatSnapshot(c)` / `startCombat(c)` | Snapshots include `stats.armor`; the module never reads slices |
| Renderers | `renderChars`, `renderMainCharacter`, `renderMainStats`, `renderEquipment`, `renderActions`, `renderTravel`, `renderCombat`, `renderLocations` | Re-run on their module events and on reset/load; the clock renderer runs on tick end |

When adding a panel: add markup, a render function, subscribe to the module's events,
call the renderer on `reset`/`load`, and add the script tag if a new data file is used.

## Status page (`status.html`)

Hand-maintained viewer. It reads `localStorage` `save1` (or a loaded JSON) and never
registers modules. Keep it in sync:

- Per-module branches with version strings and live slice fields.
- The event catalog nodes and its count.
- Content nodes (catalogue counts, actions, travel events, biome events).
- The test list and its count.
- The **Docs** node.
- The **Save files** node under **World** (quick-save slot vs export/import).

Adding or changing an event means updating both the `Request events` / `Module events`
groups and the group count shown on the parent node.

## Content editor (`editor.html`, tool)

The content editor is a static page, not a module. It has no engine slice, subscribes to
nothing and emits nothing; `buildEngine()` never registers it.

| Area | Key symbols | Notes |
|---|---|---|
| Page | `editor.html` | Forms, list tools, previews, validation display, folder picker, save/download |
| Parser/serializer | `editor/core.js` | Reads the `window.<Global> = {...};` wrapper and plain JSON, preserves the header, writes deterministic compact JSON |
| Content model | `editor/schemas.js` | `FILES`, `REFS`, `SECTIONS` describe each editable file and field; validators, previews and `outcomeIds` live here |
| Tests | `test/editor.test.cjs` | Formatter stability, byte-identical round-trips, schema checks, previews and outcome-id uniqueness |

Editable files: `travel/data.js`, `equipment/data.js`, `actions/data.js`,
`characters/data.js`, `locations/data.js`, `encounters/data.js`, and
`locations/events/<biome>/events.json` for all 10 biomes.
Read-only references: `characters/statsData.js`, `characters/bodyData.js`, `combat/data.js`.

Rules that keep saves loss-free:

- The object inside the wrapper is strict JSON. Unknown fields are kept, and sections only
  edit declared fields, so `characters/data.js` keeps `behaviorAxes` and `personalities`
  even though the form does not show them.
- The header comment is preserved word for word. Older JavaScript-syntax files open with a
  `lossy` warning; saving rewrites them as strict JSON and drops comments inside the object.
- Every change is validated before saving; errors block the save.
- Action outcome ids are unique across the whole actions file. Duplicating an action and
  adding an outcome both allocate fresh ids.
- `BIOMES` in `editor/schemas.js` mirrors `locations/data.js`; adding a biome requires
  updating both.

To add a content type, extend `FILES`/`SECTIONS` in `editor/schemas.js` (and a check or
preview if useful); `editor.html` needs no changes. See `editor/README.md`.

## Adding a module

1. Create `<module>/data.js` (content) and `<module>/<module>.js` (logic), plus a
   `README.md` for module-specific notes.
2. Give the module a unique `name`, `depends: []`, and a factory that returns it.
3. In `init(engine)`: create the slice with `engine.slice(name, defaults)`, normalize
   it, and subscribe/register generators exactly once behind a `bound` flag.
4. In `onLoad(engine)`: re-acquire the slice and normalize; do not subscribe again.
5. Announce results with `engine.fire(...)` at `depth + 1`; never call another module.
6. Add the script tags to `index.html` and `status.html` as needed.
7. Register it in `buildEngine()` in `index.html` after its dependencies. The same factory is
   used for save baselines, so a missing registration breaks imports.
8. Add a Node test with a fake engine/state; follow the existing `test/*.test.cjs`
   pattern (no DOM).
9. Update `ENGINE_SPEC.md` (registry + event catalog), this file, `HANDOFF.md`,
   `README.md`, `status.html` and `package.json`'s test script.
10. Run `npm test` and do a browser smoke test.

## Cross-module flows

```text
Visit
  location:visited
    -> actions loads five actions (actions:loaded)
    -> encounters clears the previous source and rolls a hostility band
       -> character:spawn (source "encounter") -> character:spawned
    -> enabled biome events roll (location:event)
       -> mainCharacter applies effects (mainCharacter:statChanged)
  -> UI engine.flush()
```

```text
Win an encounter fight
  combat:ended { winnerId: "main", loserId: <encounter npc> }
    -> encounters rolls drop chance, kind and rarity
       -> equipment:add { kind, rarity, source: "loot" } -> equipment:added
          -> mainCharacter mirrors armor (mainCharacter:armorChanged) when worn
```

```text
Choose action
  action:choose { actionId, destinationId?, distance?, durationMinutes? }
    -> action:chosen, action:resolved (effects, time, equipmentKey?, travelTo?, travelDistance?)
       -> mainCharacter applies effects
       -> equipment adds a rewarded item (equipment:added/equipped)
          -> mainCharacter mirrors armor (mainCharacter:armorChanged)
  -> UI flush
     -> normal action: step whole ticks
     -> travelTo: travel:start { distance, durationMinutes } -> travel:started
        -> UI steps a 5-minute tick, then travel:advance
           -> travel:progress (quiet check; loop continues)
           -> travel:event (pause)
              -> mainCharacter applies effects; Continue -> travel:resumed
           -> travel:completed
              -> UI restores tick size and calls locations.visit(destinationId)
                 -> the Visit flow above
```

```text
Load static map
  map:load
    -> map.load() is idempotent; stores metadata and fires one location:add
       { count: 0, fixed: authored sites (autoLink: false), batch }
       -> locations.add() charts each fixed site
          -> location:added { id, key?, kind?, batch? } per site
             -> map records key -> id and kind -> id
       -> after the last site: location:link { fromId, toId, distance } per authored route
       -> map:generated { total, sites, landmarks, routes }

Visit a landmark
  location:visited
    -> map generates the interior once with engine.rng, stores it in map.terrain[id]
       -> map:terrainGenerated { locationId, interior, width, height, rooms }
```

```text
Travel graph
  location:add
    -> locations.connectNew()
       -> mutual connections { id, distance } on the new location and its neighbours
          -> location:added (the UI re-renders and offers only direct routes)
  -> choose Travel -> action:resolve carries distance + minutes
     -> travel:start echoes distance in travel:started
```

```text
Travel interruption
  travel:advance
    -> travel:event (paused, effects)
       -> mainCharacter applies effects (mainCharacter:statChanged)
  -> UI shows the event and waits; no clock or journey progress while paused
  -> travel:continue -> travel:resumed -> UI resumes the 5-minute loop
```

```text
Fight
  combat:start (snapshots)
    -> combat:started
    -> combat:action -> combat:damage / combat:defended -> combat:ended
       -> mainCharacter / characters apply HP
  -> UI engine.flush()
```

```text
Export save file
  GameSave.capture(engine, buildEngine)
    -> engine.serialize() (live JSON)
    -> buildEngine({ seed, startDate, tickMinutes }) (fresh baseline)
    -> changesBetween(fresh.state, live) -> v1 changes
  -> download text-rpg-save-<label>.json

Import save file
  GameSave.restore(fileText, engine, { buildEngine })
    -> read/parse -> validate -> migrate v0 if needed
    -> buildEngine(file seed/baseline) -> applyChanges(fresh.state, changes)
    -> engine.load(fresh.state) -> module onLoad() normalization
```

## Quick "where do I change..." table

| Goal | File |
|---|---|
| Vision, pillars, decisions, roadmap | `DESIGN.md` |
| New idea or unapproved preference | `IDEAS.md` |
| Edit biome/travel/equipment/action/character content in a form | `editor.html` (tool, not a module) |
| Add a content type, field, check or preview to the editor | `editor/schemas.js` |
| Editor file parsing, headers or JSON formatting | `editor/core.js` |
| Add/tune a stat | `characters/statsData.js` |
| More NPC names or traits | `characters/data.js` |
| Personality archetypes or behavior tuning | `characters/data.js` `personalities` / `behaviorAxes` |
| Character creation rules or portrait limits | `characters/mainCharacterData.js` |
| Armor/weapon types and stats, rarity bands, item drop weights, auto-equip | `equipment/data.js` |
| Attack/defend formulas, combat log size | `combat/data.js` |
| Map default size, fixed landmarks | `map/data.js` |
| Relation bands, types, labels and levels | `characters/data.js` `relations` / `levels` |
| Hostility spawn bands, enemy relation/level, loot rarity | `encounters/data.js` |
| Biomes, weather, naming, hostility bands, level ranges | `locations/data.js` |
| Biome event text/chance/hostility modifier/effects | `locations/events/<biome>/events.json` |
| Area actions, costs, outcomes, travel | `actions/data.js` |
| Route distance, league-to-minute rate, link count | `locations/data.js` `travelGraph` |
| Which locations are connected | `locations.js` `connectNew()` / `normalizeGraph()` |
| Travel event text/chance/effects, check length | `travel/data.js` |
| Journey duration | route `distance` in `locations/data.js`; the Travel action `timeMinutes` is a fallback |
| Save-file format, limits, migrations | `save/gameSave.js` + `save/README.md` |
| Live/baseline module registration for saves | `buildEngine()` in `index.html` |
| Travel pause/resume UI | `index.html` Travel panel + `driveTravel()` |
| Travel destination dropdown, Visit gating | `index.html` `renderActions()` / `renderLocations()` |
| Draw order, new fields in generation | The module's `ATTRIBUTES` array |
| Event names or depth handling | The emitting module, then `ENGINE_SPEC.md` + `status.html` |
| Panel markup or button wiring | `index.html` |
| Node tree display | `status.html` |
| Engine behavior | **Do not edit**; add a module |
