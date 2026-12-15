# Text RPG — Handoff

**Repository:** <https://github.com/animefordaysXD/TestGame>

**Last updated:** 2026-12-15
**Current spec:** `ENGINE_SPEC.md` v1.24
**Status:** playable dark medieval game page with a redesigned candlelit/parchment UI. The
character creator is the landing screen; creating a character starts them in Greywatch
Village. The page shows a portrait/character column, central scene and actions,
quests/roads/known-places column and a full-width chronicle. Underneath: levels with
F-S power ranks and rank-scaled XP, manual stat points, trained combat skills and battle
items, creature anatomy and body-part health, wild wolf/goblin farming in Whispering Wood,
Greywatch's tavern/forge/market/guild/blacksmith/temple/docks, NPC memory mirrors, a 22-site
authored map with procedural landmark interiors, 125 choice events, 27 items, 13 town quests,
body-part equipment, timed travel, save files, a status tree, a content editor, an optional
on-device AI runtime, persistent NPC character cards and per-NPC memory, and optional
user-selected local models or OpenAI-compatible API endpoints. A separate `war/` module adds
deterministic squad battles with an ASCII command page (`war.html`); it is not registered in
the main game.

**Latest pass (Dec 2026):** Named NPC intelligence and world simulation. Added `named/`, a
persistent world layer for every authored town resident. Named records carry importance,
tier, authority, courage, obligations, goals, ambitions, personal recruitment requirements,
favors, broken promises, flags, relationships, memories, knowledge, generated quest history
and off-screen activity. They own same-id live `characters.named` instances marked
`journalExempt: true`, so schedules, presence, crime witnesses and combat work normally while
cards, the journal cap, ledger and residences stay reserved for ordinary saved NPCs.
`town.keepNpc()` now rejects named residents. Recruitment is individual: relation/favor/
faction/reputation/quest/flag conditions plus optional payment; mayors and guildmasters can
have permanent obligations, and successful recruitment still uses the existing party
consideration/decision flow. Threats weigh authority, courage and witnesses; harming a named
resident creates a known crime, hostile faction/location standing, guard response, persistent
player bounty, death/vacancy state and memories. Knowledge only arrives through witnesses,
official reports or `shareKnowledge`. Named quest templates register through the town quest
system with conditions, cooldowns, duplicate prevention, expiry/failure and favor/trust
effects. Schedule entries may name a site, so `world.updateSchedule()` moves residents and
`town.venueView()` lists only those currently present. Threats, incidents and non-fatal harm
can temporarily disrupt a resident's routine through `disruptSchedule()`; the override expires
on its tick. Off-screen activity runs every 36 ticks
deterministically with no LLM calls. Rumours propagate only locally with source/credibility;
priority ordering favours current-site, hostile/disrupted and active-quest residents; and
`propose()` is a bounded reasoning bridge that rejects unverified knowledge instead of letting
an LLM invent world facts. Added `test/named-npc.test.cjs`, updated `test/town-named.test.cjs`,
expanded the editor with Named records/quests/activities and updated docs; full suite is 69
Node test files.

**Previous pass (Dec 2026):** Authored Greywatch resident profiles. The tavern owner (Mara
Vell), tavern maid (Tansy Reed), healer (Sera Holt) and mayor (Edric Vane) gained authored
backgrounds, personality/traits/behavior, schedules, faction memberships, dialogue topics and
two cross-venue errands. This pass is superseded by the named world layer above.

**Earlier pass (Dec 2026):** Companion recruitment is now a multi-step commitment. Party
candidates need relation 45+ to be asked; the first ask only starts a 144-tick consideration
period (about one day at default ticks), asking again during it is rejected, and the actual
decision needs relation 55+, can still fail, and becomes less likely after each refusal.
Refusals start a 288-tick cooldown and stack a chance penalty. Town allies likewise need
relation 60+ and a 144-tick consideration period before agreeing. Offers are stored in the
party/town slices for save/load, and the People panel/dialogue show “asking again later”,
trust requirements and remaining time. Added tests for first-ask consideration, immediate
re-ask cooldown, refusal cooldown and the delayed town-ally join.

**Previous pass (Dec 2026):** Saved-NPC residences, non-combat taming, sleep, inventory
categories, faction attribution, restraint/bounties, combat information and corpse swarm
controls. A new `residence/` module assigns the existing character cards to twenty houses
in a dedicated Residences map; the journal now rejects the 21st saved NPC with “Your journal
is full. Forget someone?” and deleting a card frees its house. `taming/` now supports a
non-combat approach gated by the Beast Tamer class; only combat tames count toward the
achievement. Sleep accepts 1/4/6/8-hour choices, restores HP/body parts/blood per hour,
scales hunger/thirst by duration, and caps tavern sleep at 08:00 through configurable
accommodations. Items now distinguish tools and consumables, add rope, and battle items are
only consumed after a valid use. Faction attribution now penalises the victim’s actual
affiliation and local standing only through known crimes, so hostile bandits no longer
damage the town. Captured NPCs can be tied with rope and delivered at the jail; bounties pay
50% on a confirmed kill or 100% minus the disclosed jail fee on live delivery, once only.
The duel/battle UI shows targeting hit chances and low-vital warnings; the bestiary/casino
services provide authoritative events for achievements; corpse attraction has a site-wide
swarm cooldown and relevant deaths warn about unattended remains. Added residence and bounty
tests and expanded town/items/factions/attraction/taming tests. Full suite: 67 Node test
files pass.

**Previous pass (Dec 2026):** Achievement and class frameworks. Added a separate
`achievement/` module that records event-driven progress from `combat:ended` (with `duel`
and `innocent` distinctions), `taming:tamed` (combat method only), `casino:won`, and a
generic `achievement:event` report path; unlocks fire once and persist. Added a separate
`classes/` module that unlocks Beast Tamer, Gambler, Duelist and Murderer from matching
achievements, tracks a selected class, and carries empty level/xp/points/abilities/passives/
branches fields for a future skill tree. The Journal drawer lists achievement progress and
the Character drawer shows/selects unlocked classes. Added
`test/achievement-classes.test.cjs`; full suite is 65 Node test files.

**Previous pass (Dec 2026):** Beasts and intelligent races now generate different details.
Beasts use animal age ranges (boar 1–8, wolf 1–10, direwolf 2–12, cave bear 2–18, giant
spider 1–5, young dragon 1–40) and a short mob personality pool (Loyal, Stubborn, Skittish,
Bold, Docile, Fierce, Curious, Territorial) with two traits and only the relevant behavior
axes; goblins, orcs and werewolves keep the full people personality and age range. Older
saves are repaired on load: a boar generated at 53 or with Kind/Cruel traits is clamped and
converted to a mob profile. Tamed beasts keep their traits, which now adjust tame chance,
starting bond/loyalty/morale, feeding and the bond needed to train (Loyal trains earlier,
Stubborn later). Killing a beast no longer changes faction or location standing or creates
a murder charge; intelligent raiders still do. Added `test/mobs.test.cjs` and expanded the
faction/taming tests. Full suite: 64 Node test files pass.

**Previous pass (Dec 2026):** Travel popup and full 2D world map. Travel no longer renders in
the scene: a modal opens from any **Travel** button or the new **World map** button, shows
the 2D ASCII world map, route list, progress, stage text and event choices, cannot be closed
while the party is moving, and stays open on arrival so another road can be chosen. The map
is generated from the authored routes in `map/data.js` with coordinates for all 22 sites in
`map/ascii.js`, so it cannot drift from the travel graph; biome texture is decorative only.
The scene keeps a local interior drawing when one exists; the world map lives in the travel popup.
Travel
yields were slowed to 280 ms per 5-minute check so the progress bar is readable. Verified in
the browser: World map opened from Reedwater Ford with 22 clickable sites and direct-road
listing; clicking a connected token started a journey; the popup showed 44% progress,
destination highlight, hidden Close and stage text; an event paused the journey and its
choice resolved; arrival kept the popup open at Dustglass Waste. No console errors. Full
suite: 63 Node test files pass, including the expanded ASCII-map test. The same pass also
removed the persistent multi-column layout: the main screen is now the scene column only,
with top-bar **Character**, **Journal**, **Chronicle** and **Menu** buttons opening drawers
or a menu popup. Character sheet, journal/company/roads/party/ledger and chronicle are no
longer always on screen. Browser QA confirmed each button opens its drawer, switching closes
the previous one, backdrop/Escape closes, the menu hides when a tool opens, and no console
errors appeared.

**Previous pass (Dec 2026):** Tactical battle and first-hour UX. Battle v0.2 adds a
pre-battle formation/reach preview, companion orders (focus fire, strike now, defend the
player, protect an ally, hold position), battle items, retreat and surrender, enemy morale
yields, role/archetype/mob default weapons, and weapon-skill accuracy/damage. Party
companions without a weapon match carry a club, and unarmed/dagger/club/natural weapons
reach the front rank at distance 2. The tactical AI follows orders first, then personality
(cautious/aggressive/compassionate) before default target selection. The Companions panel
now lists battle party, town allies and tamed beasts with explicit roles, and recruitment
labels/reasons explain which system the NPC joins. Actions show current→projected costs,
why they are unavailable, and ask for confirmation when health is at risk. The tutorial is
now nine first-hour steps (create, arrive, act, tavern, talk, quest, danger, companion,
battle) with a visible **First steps** panel. Browser QA confirmed travel progress renders
mid-journey (33%, stage text), dialogue patience/cost chips, the pre-battle reach matrix,
orders persisting on a companion, bandage use consuming stock and healing, and retreat
ending the battle as **Withdrawn** without a defeat. Full suite: 63 Node test files pass,
including `battle-tactics.test.cjs`.

**Previous pass (Dec 2026):** Phase 5 advanced NPC intelligence. Added `basic`/`standard`/
`advanced` model capability profiles: stronger models get richer context, longer token
budgets and optional structured JSON, while small models stay short/plain. Added a context
builder that sends only card facts, retrieved memories, recent history and an evidence index
with explicit unknown boundaries, plus a response validator for emotion, evidenced claims,
validated memory proposals and advisory-only action proposals (state-changing action fields
are rejected). The `npc` module is v0.3: it listens to `crime:witnessed` and
`world:incident` to create witnessed memories only for listed witnesses/participants, and
exposes `shareMemory()` for rumor/faction-report relays with reduced confidence/importance,
dedupe and `npc:memoryShared`. Memory v0.2 adds `emotional_state`, model summaries with
staleness, and richer retrieval context. Conversation UI displays emotion, applies it to
memory, uses the capability profile and validator, and can rebuild or model-summarize memory.
Verified with an advanced OpenAI-compatible mock: a structured reply displayed a `wary`
emotion, stored a validated memory proposal, and the model summary button rewrote the NPC
summary. Node coverage includes direct crime-event witnessing, gossip relay, context
boundaries, evidence checks and forbidden action proposals. 62 Node test files pass,
including `npc-phase5.test.cjs`. Deterministic dialogue is still the in-play path.

**Previous pass (Dec 2026):** Phase 4 NPC-save integration plus selectable AI providers.
Saving/keeping a temporary NPC now automatically creates a persistent **basic character
card** and **memory record** from a compact `character:saved` snapshot, imports up to the
last 20 existing interactions with mapped kinds/importance, updates existing records without
duplicates, and integrates with the ledger/Keep flow. The game People panel has a **Keep**
button that records the NPC in the ledger and saves it; the module's `character:saved`
listener works in debug and game flows. The UI then refreshes the card with the resolved
location/factions. The AI panel now has an explicit provider switch: **Local WebLLM** or an
**OpenAI-compatible API**, with user-defined WebLLM model definitions (model id + model URL
+ model lib URL), API base URL/model/key, streaming, cancellation and clear warnings. API
mode is never selected automatically; prompts/cards/memory are sent only after explicit
configuration, and the key is not put in saves/status. Verified: keeping Brenna at Reedwater
Ford created her card and a memory record with 2 imported interactions; a page
reload/continue preserved both; the API mode generated a test reply, a card and an
auto-memory promise through a local mock OpenAI-compatible endpoint; a custom model
definition saved and was removed through the UI. 59 Node test files pass, including
`npc-save-integration.test.cjs`, `api-runtime.test.cjs` and `custom-models.test.cjs`.

**Previous pass (Dec 2026):** Phase 3 of the offline NPC intelligence system: AI conversation
split from cards and persistent per-NPC memory. Card-aware chat now lives in the new
`aiConversation` module (slice `active/last`, 24-message short-term window, no model or
memory access); the Cards panel keeps editing and links to **Converse AI**. The `npc` module
is v0.2 and owns `memories{}` next to `cards{}`; `memory_manager.js` adds schema/defaults,
importance 1-10 retention/compaction, keyword retrieval, relationship snapshots,
deterministic interaction classification (threat, promise, help, insult, theft, identity,
trade) and validated model memory proposals. The AI Conversation panel retrieves relevant
memories into the system prompt, auto-stores importance 6+ events, offers **Remember last
exchange** for smaller ones, and shows per-NPC memory. Verified with Garrick: a threat was
auto-stored at importance 8, survived quick-save/reload/continue, was retrieved on the next
question and the model referenced the threatened Hunter's Guild; Mara had no record of it,
and the active conversation/history also survived reload. The model memory-proposal path was
exercised successfully; exact/near-duplicate events are rejected. Deterministic `dialogue`
is still untouched. 56 Node test files pass, including `test/npc-memory.test.cjs` and
`test/ai-conversation.test.cjs`.

**Previous pass (Dec 2026):** Phase 2 of the offline NPC intelligence system: persistent,
editable character cards. A new `npc` engine module owns `cards{}` keyed by the existing
NPC id (one card per NPC, updates never duplicate) and saves them with the normal game
state. `npc/intelligence/character_card_manager.js` builds an authoritative snapshot from
existing character/town data, prompts the local model for interpretation only, parses and
validates JSON, drops inferred traits that duplicate/oppose established traits, and merges
user edits without touching game facts. The HUD **Cards** panel can generate a card, create
one without AI, edit inference fields and export/delete it; Phase 3 moved the in-character
voice test into the separate **AI Conversation** panel. Cards for Garrick Thorne, Mira Vale and Mara Vell were generated locally, Mara's speech and
values were edited and marked `user`, and all three survived a quick-save, page reload and
continue. The voice test produced distinct responses; an invented work offer was retried
and blocked by a minimal guard. Qwen2.5-3B + WebLLM 0.2.89 rejected grammar-constrained JSON
(`GrammarMatcherInitError`), so card generation falls back through plain JSON mode to a
plain-text JSON request; the parser validates the result and ignores fact smuggling. No NPC
dialogue or memory behaviour is wired yet. 54 Node test files pass, including
`test/npc-cards.test.cjs` (snapshots, provenance, smuggling, edits, persistence, legacy and
corrupt saves).

**Previous pass (Dec 2026):** Phase 1 of the offline NPC intelligence system: a
browser-local LLM runtime and its initialization UI. WebLLM 0.2.89 is vendored under `npc/vendor/web-llm/` and
runs in a module Web Worker; `npc/intelligence/model_catalog.js` picks a 3B / 1.5B / 1B / 360M
model from reported hardware, and `npc/intelligence/llm_runtime.js` handles probe, load,
progress, one-at-a-time generation, cancellation, unload and cache inspection. The HUD
**Local AI** panel shows WebGPU/adapter/memory/storage, download/initialization progress, cache
state, recovery actions and a local test prompt. It is a service layer, **not an engine
module**: no slice, no engine events, nothing in `buildEngine()` or save files. Deterministic
dialogue, NPC relations and memories are untouched; the game stays playable if AI is missing or
fails. Verified in Chrome 152 with an NVIDIA Ampere GPU / 16 GB reported memory: the Qwen2.5-3B
model downloaded once (~2.1 GB, about 5 minutes), generated locally (first run 31.6 s including
27.6 s warm-up; second run 5.6 s), stopped safely mid-response, and after a page reload loaded
from cache and generated again with **zero new network requests**. True network-off emulation
was not available in the in-app browser, so the final DevTools-offline check remains manual
(documented in `npc/README.md`). 53 test files pass, including `test/npc-ai.test.cjs`, which
uses fake worker/WebLLM adapters and asserts the runtime has no remote inference path.

**Previous pass (Dec 2026):** torso-loss recovery fix. `mainCharacter.recoverIfDowned()` is called when the duel result, duel Escape close, tactical battle result or a save load closes, so a 0-HP knockout returns at 25% HP instead of leaving every action disabled. Pre-combat ambush openings can no longer remove the torso and prevent the duel from starting. Dead/captured states still use game-over/jail. 52 test files pass.

**Previous pass (Dec 2026):** lost-limb combat fix. One-handed attacks fall back to the surviving arm, two-handed weapons require both arms, and the duel/tactical battle always offer Wait. Unavailable moves show a reason instead of leaving the turn stuck. 52 test files pass.

**Previous pass (Dec 2026):** travel paint and dialogue-budget pass. Travel driving now yields to the browser between checks so progress/stage text renders during the journey. Dialogue shows current social patience, reset timing, meaningful-action costs and reasons why topics are temporarily unavailable. Browser QA confirmed visible travel progress and dialogue limits; 52 test files pass.

**Previous pass (Dec 2026):** companion, travel and tactical battle pass. Dialogue is quoted, social actions have limits/diminishing returns, intimidation and provocation have real consequences, travel has stages and choice events, the ledger records important NPCs and creates Rivals, companions can be recruited and positioned, and tactical battles support five combatants per side in front/back rows. The pet/summon module is architectural only. 52 test files pass. The work is uncommitted.

**Previous living-world pass (Dec 2026):** NPCs now have weighted behavioral
archetypes separate from class and personality, context-sensitive dialogue with archetype
topics and personality-adjusted reactions, persistent schedules and deviations for named/saved
NPCs, periodic corpse-triggered encounters with a global cooldown, autonomous robbery/brawl/
debt incidents, public and hidden faction memberships, independent faction and location
standing, hostile arrivals and concealed hostile members. 48 test files pass. The work is
uncommitted.

**Earlier world-reactivity pass (Dec 2026):** corpses attract compatible creatures; hostile
creatures can ambush or be counter-ambushed; human NPC loot is profession/level/named-driven
and waits on the corpse; healing items treat a selected body part; player defeat is split into
incapacitation, capture and death with a Game Over overlay; crime records witnesses,
jurisdiction, reporting and attribution; and guards can capture the player into a jail with
fines, time served and labour.

**Previous expansion pass (Dec 2026):** added creature-specific anatomy (human, wolf, bear,
boar, spider, dragon) with per-part HP/hit weights/accuracy/natural armor; per-part equipment
armor and encumbrance; intelligent NPC target scoring; survival-driven combat modifiers;
player mana; persistent remains; corpse looting; survival-knife harvesting; and bestiary
loot/harvest tables.

This file is the starting point for a new AI session. Read it first, then `README.md`,
`DESIGN.md` (what the game is and why), `ROADMAP.md` (delivery order), `EVENT_PLAN.md` (event architecture), `QA_REPORT.md` (current test findings), `BEAST_TAMING.md` (future taming design), `ENGINE_SPEC.md` and
`MODULES.md` (the per-module map and adjustment guide). `IDEAS.md` is the running list of
ideas that are not decisions.

## Clone

```sh
git clone https://github.com/animefordaysXD/TestGame.git
cd TestGame
```

The repository root **is** the game project. There is no nested `text-rpg/` folder in the
clone. The unrelated hello-world scaffold from the original local workspace was not
committed.

## Run it

```sh
npm run serve
```

Open <http://127.0.0.1:8765/>. The read-only status tree is at
<http://127.0.0.1:8765/status.html>.

The optional **Local AI** runtime needs Chrome/Edge with WebGPU. Its first model load
downloads weights once and caches them in the browser; the rest of the game never requires
it. See `npc/README.md`.

On Windows PowerShell, if `npm.ps1` is blocked, use `npm.cmd run serve` and
`npm.cmd test`. The page must be served over HTTP; biome event JSON is loaded with
`fetch`, and the optional folder mirrors use the File System Access API.

## Test it

```sh
npm test
```

Windows equivalent:

```sh
npm.cmd test
```

Tests currently cover:

- `test/locations.test.cjs` — location generation, uniqueness, bidirectional routes,
  graph invariants, legacy graph repair, reset, save/load.
- `test/locations-disk.test.cjs` — Locations folder mirror using an in-memory mock.
- `test/map.test.cjs` — static sites and authored routes, idempotent `map:load`,
  `map:generated`, procedural landmark interiors, seed determinism, save/load and reset.
- `test/ascii-map.test.cjs` — grid padding, place tokens, current/adjacent resolution.
- `test/town.test.cjs` — venues, gold services, room rental/sleep, dialogue, quests,
  backstreet trouble, caravan-road objectives, save/load.
- `test/dialogue.test.cjs` — personality voices, weighted topics, relation reactions.
- `test/trade.test.cjs` — stock, buying gear/supplies/consumables, selling, prices.
- `test/survival.test.cjs` — decay, eat/drink/rest, starvation, resupply, save/load.
- `test/populace.test.cjs` — site spawns, roles, levels/relations, clearing.
- `test/progression.test.cjs` — rank bands and multipliers, kill XP formula, XP curve,
  level-ups, manual stat points, quest XP, save/load.
- `test/items.test.cjs` — stack counts, localized healing use, battle-item consumption, save/load.
- `test/loot.test.cjs` — profession profiles, level scaling, guaranteed bandit/knight gear,
  named special drops and corpse-only awards.
- `test/attraction.test.cjs` — corpse typing, per-creature compatibility, investigator
  spawning, cooldowns/caps, existing-creature investigation and freshness.
- `test/ambush.test.cjs` — per-creature profiles, awareness, ambush initiative and damage,
  counter-ambush and save/reset.
- `test/healing.test.cjs` — body-part target selection, bleeding/blood treatment, dead and
  incapacitated restrictions.
- `test/defeat.test.cjs` — kind/knockout, guard capture, cruel/beast kill, incap vs death,
  capture and Game Over state.
- `test/crime.test.cjs` — classification, witness/report/known separation, jurisdiction,
  guard capture, sentence scaling, fines, time served and labour.
- `test/bestiary.test.cjs` — Whispering Wood spawns, mob races/levels, kill loot/XP and
  site clearing.
- `test/memory.test.cjs` — NPC memory counters/history and the per-NPC `.memory.json`
  mirror.
- `test/war.test.cjs` - squad setup, orders/formations, movement, volleys, melee, morale,
  army abilities/cooldowns/buffs, auto-resolve, deterministic replay and save/load.
- `test/events.test.cjs` - triggers, conditions, requirements, checks, flags, cooldowns,
  once, location rolls and save/load.
- `test/characters.test.cjs` — 30 personality archetypes (unique ids/names, five valid
  non-opposite traits, 0-100 behavior axes), NPC base stats, relations/levels,
  deterministic generation, save/clear, reset, legacy saves without stats or
  personality/behavior/relation/level.
- `test/relations.test.cjs` — relation bands and labels, type-specific high labels,
  clamping, `setRelation`/`adjustRelation` events, level clamping, spawn metadata,
  source-filtered clearing, legacy relation/level migration.
- `test/main-character.test.cjs` — validation, image handling, base stats, effects,
  legacy stat migration, save/load, reset, folder mirror.
- `test/creator.test.cjs` — background/origin/focus stats and kits, preview without state,
  profile validation, event order, profile edits, save/load and reset.
- `test/tutorial.test.cjs` — four-step progress, event signals, idempotence, completion,
  token-filled labels, save/load and reset.
- `test/game.test.cjs` — journal objective order and `after` gates, visited sites,
  actions/victories/defeats, token labels, save/load and reset.
- `test/biome-events.test.cjs` — JSON loading, visit rolls, hostility-modified chances,
  stat effects, reset, save/load.
- `test/actions.test.cjs` — five-action loading, biome overrides, weighted outcomes,
  stat costs, time, route time/distance override, travel through locations, equipment
  rewards, reset, save/load.
- `test/equipment.test.cjs` — body-part inventory, free-slot auto-equip, overlap replacement,
  summed armor, the weapon slot, type/rarity/kind filtered finds, destruction, the armor
  bridge,
  combat integration, reset, save/load and v0.1 migration.
- `test/travel.test.cjs` — 5-minute checks, event pause/resume, effects, distance
  persistence, duration rounding, cancel, reset, save/load.
- `test/combat.test.cjs` — player-first turns, attack damage, weapon damage and armor
  piercing, Strength gating, defend/armor, trained skills/cooldowns, lethal hits, invalid
  actions, reset, save/load.
- `test/encounters.test.cjs` — hostility spawn bands, relation/level scaling, source-tagged
  clearing, winning vs losing loot, drop chance/rarity bands, reset, save/load.
- `test/save.test.cjs` — capture, exact restore, JSON round-trip, legacy v0 migration,
  newer-format refusal, unsafe paths, `applyChanges`.
- `test/editor.test.cjs` — editor formatter stability, byte-identical round-trips of every
  content file, schema validation/previews, and global uniqueness of action outcome ids.
- `test/npc-ai.test.cjs` — model catalogue and hardware selection, fallback chains, load
  progress, generation, invalid messages, duplicate-request refusal, generation/load
  cancellation, initialization and worker failures, unsupported hardware, saved model
  choice, cache inspection/deletion, structured response-format passthrough, and the absence
  of a remote inference path. Uses fake worker/WebLLM adapters; no GPU or download.
- `test/npc-cards.test.cjs` — character-card snapshots from generated and authored NPCs,
  prompt/JSON contract, fact-smuggling rejection, inferred-trait filtering, limits,
  template validation, user edits and regeneration, the voice prompt/offer guard, `npc`
  module save/update/remove, engine persistence, legacy saves without the slice, corrupt
  card recovery, and export/import.
- `test/npc-memory.test.cjs` — memory schema/defaults, deterministic interaction
  classification, importance/retention/compaction, duplicate and near-duplicate rejection,
  keyword retrieval and prompt context, relationship snapshots, model proposal parsing/
  clamping, module save/load/isolation, legacy saves, corruption and export/import.
- `test/ai-conversation.test.cjs` — active conversation start/message/trim/close, turns,
  memory linking, events, save/load round-trip and legacy saves without the slice.
- `test/npc-save-integration.test.cjs` — automatic card/memory creation on `character:save`,
  imported interaction kinds/importance, dedupe, existing-card/user inference preservation,
  location/faction refresh, empty-history NPCs and no-crash snapshots.
- `test/api-runtime.test.cjs` — explicit API config, no network on initialize, streamed
  replies, busy refusal, HTTP failures, JSON-mode forwarding, key redaction and disconnect.
- `test/custom-models.test.cjs` — custom model definition validation/storage, appConfig
  record, custom-key reload, cache inspection/deletion and URL requirements.
- `test/npc-phase5.test.cjs` — capability tiers, emotional state, model-summary staleness,
  gossip relay, context/evidence boundaries, structured reply validation, witnessed crime/
  incident memory and save/load isolation.

## Architecture rules

- **Do not edit `engine.js`.** Core is v0.2.
- A module owns exactly one JSON-safe state slice.
- Modules do not import or call each other. Communicate through events.
- UI-fired events are followed by `engine.flush()`. Follow-up events use `depth + 1`.
- `init()` runs again on reset; subscribe and register generators only once.
- Use `engine.rng` or the tick `rng`; never use `Math.random`.
- Put content in data files, not generation logic.
- Update the event catalog and module registry in `ENGINE_SPEC.md` whenever a module or
  event changes. The module and event branches in `status.html` are hand-maintained;
  keep them in sync too.
- **Update `MODULES.md` in the same change whenever a module changes.** It is the
  practical map (role, code map, events, adjustment table) and the update log. Add a
  row to its update log, and keep it consistent with the code, the spec and status.
- **`DESIGN.md` is the product source of truth.** Check a request against its pillars and
  decisions before building. Record new decisions there, and in `IDEAS.md` when an idea
  arrives. Do not present a **Proposed** item as decided.
- Keep State slices JSON-safe. Never cache a slice object; `load()` replaces the state.
- **Save files:** register every module in `buildEngine(opts)` in `index.html`. The same factory
  builds the live world and the fresh baseline for `GameSave.capture()` / `restore()`; a missing
  module makes exported saves incomplete and imports lossy. The standalone `war` module is the
  deliberate exception: it is registered by `war.html` and `test/war.test.cjs`, not by the game.
- **AI layer:** `npc/intelligence/` is a service layer, not a module. Never register the
  runtime in `buildEngine()` and never let it write game state or save files. Character
  cards and per-NPC memory live in the `npc` module; short-term card-aware chat lives in
  `aiConversation`; both store only validated data. Capability profiles, the context builder
  and response validator bound what is sent and accepted; claims need evidence, proposals are
  validated/advisory, and the engine keeps authority over facts, relations, quests, inventory
  and memory. The UI orchestrates async inference and memory writes.

## Git workflow

- Work on `main`; commit only when the user asks.
- Do not push without explicit approval. If a push is needed for another session or a
  GitHub-based handoff, ask first.

## Modules

| module | state slice | current behavior |
|---|---|---|
| `characters` | `nextId`, `named{}`, `temp{}` | NPC generator with race, personality, behavior, relation, level, base stats and memory; Named NPC / Temporary Spawn |
| `npc` | `cards{}`, `memories{}`, `last`, `lastMemory`, `updatedAtTick`, `lastError` | persistent character cards + per-NPC memory keyed by NPC id; editable inference, engine-owned facts, auto save integration, witnessed events, gossip relay, save/load, export/import |
| `aiConversation` | `active`, `last`, `updatedAtTick` | one short-term card-aware AI conversation; recent messages and end summary; no model/memory access |
| `mainCharacter` | `character` | one player character, profile image, base stats, XP/level/stat points, gold, optional starting-build metadata, JSON mirror |
| `creator` | `lastCreated` | data-driven background/origin/focus choices that set starting stats and equipment |
| `equipment` | `nextId`, `items{}`, `equippedByPart{}`, `equippedWeaponId` | main-character armor on body parts plus one weapon slot; rarity tiers; sums worn armor into the character stat |
| `combat` | `active`, `round`, `turn`, `player`, `enemy`, `defending`, `dodging`, `cooldowns{}`, `winner*`, `log[]` | five-move rules: Attack, trained Skills, Dodge, Block, battle Items; STR damage, DEX crit/dodge |
| `locations` | `seed`, `createdAt`, `nextId`, `locations{}` (with `connections[]`), `currentId` | procedural locations with hostility/level, travel graph, visit rolls, JSON mirror |
| `encounters` | `enemies{}`, `lastVisit`, `lastLoot` | hostility-scaled hostile spawns on visit and hostility-scaled loot on a winning fight |
| `map` | `version`, `loaded`, `seed`, `total`, `lastGeneratedTick`, `lastGeneratedAt`, `sites{}`, `landmarks{}`, `terrain{}` | static authored world: loads sites/routes once and generates procedural landmark interiors on first visit |
| `town` | `roomRented`, `rentedAt*`, `quests{}`, `spawns{}`, `talked{}`, `lastDialogue`, `lastSleep*` | venue services, gold, room rental/sleep, dialogue, kill/visit/talk quests and the caravan road |
| `survival` | `hunger`, `thirst`, `fatigue`, `rations`, `water`, `lastMinutes`, `lastDamageMinute` | time decay, eat/drink/rest, starvation damage, supplies |
| `items` | `counts{}` | stackable consumables/materials, healing use and duel item spend |
| `bestiary` | `lastVisit`, `lastKill` | wild mob spawn tables and kill loot (wolves/goblins) |
| `progression` | none (XP on mainCharacter) | kill/quest XP with race base XP and power-rank multipliers |
| `events` | `active`, `phase`, `eventId`, `choices`, `flags{}`, `cooldowns{}`, `history[]`, `lastResult` | choice events with conditions, requirements, checks and persistent flags |
| `war` (standalone) | `active`, `phase`, `sides`, `squads{}`, `log[]`, `result` | deterministic squad battles: formations, morale, volleys, charges, army abilities, routs, auto-resolve; not registered in the main game |
| `dialogue` | `active`, `npc`, `voice`, `topic`, `line`, `options[]`, `history[]` | personality/behavior voices, weighted lines, relation tone |
| `trade` | `active`, `npc`, `offers[]`, `lastResult` | procedural gear/supply/consumable stock, buy/sell |
| `populace` | `lastVisit` | procedural villagers/pilgrims/hunters/outlaws at the playable sites |
| `tutorial` | `started`, `steps{}`, `updatedAtTick`, `completedAtTick` | persistent opening checklist: create, arrive, first action, reach the tavern |
| `game` | `started`, `visited{}`, `completed{}`, `objectiveOrder{}`, `sequence`, actions/victories/defeats | journal, exploration record and fight count for the game page |
| `actions` | `locationId`, `locationName`, `biomeKey`, `actions[]`, `lastAction` | five area actions with costs, outcomes, time and route-aware Travel |
| `travel` | `active`, `paused`, `distance`, route, `elapsedMinutes`, `durationMinutes`, `checks`, `eventCount`, `lastEvent`, `lastCompleted` | 5-minute journey checks, event pause/resume, arrival handoff |

`save/gameSave.js` is a helper, not a module: no slice and no events. It exports/imports the
seed + baseline + changes format and migrates the old full-state saves.

`editor.html` (with `editor/core.js` and `editor/schemas.js`) is also a tool, not a module: it
has no slice, no events and is not registered in `buildEngine()`. It edits the content files
directly; see the content-editor section below.

### Character creator

- `characters/creatorData.js` holds `settings.resourceStartPercent` (80),
  `settings.maxStartingItems` (6), and the `backgrounds`, `origins` and `focuses` lists.
  Each option has `key`, `name`, `description`, `stats` and `equipment`.
- `characters/creator.js` v0.1 adds the chosen option stat deltas to the base stats, starts
  resources at the configured percentage, combines the option equipment (de-duped and
  capped), and exposes `preview()`, `validate()` and `create()`.
- `creator:create { draft }` is the UI request. `create()` fires `mainCharacter:create`
  first, then one `equipment:add { key, source: "creator" }` per item, then
  `creator:created`. The normal auto-equip and armor bridge run against the new character.
- The first **Create character** save uses this path. Later **Save profile** calls
  `mainCharacter.save()` and keeps the current stats, equipment and build metadata.
- The creator slice stores only `lastCreated`. Reset clears it; save/load keeps it.

### Opening flow and tutorial

- The game page starts in a landing state: the character creator is the first screen and the
  rest of the game is hidden. **Continue saved game** and **Import save file** are available
  from the landing screen.
- After the first **Create character**, the UI loads the static map (idempotent
  `map:load`), then visits `MapData.world.start` (`greywatch_village`) if there is no current
  location, and reveals the game shell. Later profile saves do not move the party.
- `map/data.js` now carries `world.start`; `map.startKey()` / `map.startSite()` expose it,
  and the map editor lets you change it.
- `tutorial/tutorial.js` v0.1 owns persistent progress for four steps: create, arrive, take
  an action, reach the tavern. It listens to `creator:created` / `mainCharacter:saved`,
  `location:visited`, `action:resolved` and `travel:completed`, and emits `tutorial:progress`.
- `tutorial/data.js` holds the labels and hints; `{start}` and `{tavern}` are filled from
  the map. The UI draws the checklist, status, starting inventory and two shortcut buttons.
- The Travel destination in the starting town defaults to the tavern, so the tutorial's last
  step is one click away. Completing the tutorial does not gate the rest of the game.

### Town, gold and quests

- Five town sites hang off `greywatch_village`: `broken_wheel` (tavern), `hunters_guild`,
  `greywatch_backstreets`, `greywatch_blacksmith` (Kaldra's Forge) and `greywatch_market`,
  each one league away. Halvard waits on the Old Stone Road for the caravan-road quest.
- `town/data.js` holds venues, services, NPC dialogue and quests. `town/town.js` owns
  `town` and exposes `venueView`, `service`, `talk`, `topic`, `acceptQuest`, `turnInQuest`
  and `enemiesFor`.
- Gold is `character.gold` (default `MainCharacterData.startingGold` = 25).
  `mainCharacter` exposes `gold()`, `addGold`, `spendGold`, `restoreHp`, `trainSkill` and
  `adjustReputation`; the town uses them for rent, sleep and rewards.
- **Rent a room** costs 10 gold. **Sleep** requires a rented room, restores all health and
  advances exactly 1440 minutes (one day at the default tick). It clears the room.
- **Look for trouble** at the backstreets clears old `backstreets` spawns, then spawns
  1-3 level 1-2 bandits as Temporary Spawn. They appear under Threats and are matched to
  the bandit bounty by spawn source.
- Quests live in `town/data.js`; `kill` uses spawn metadata (including race), `visit` uses
  the map site and `talk` uses the NPC id. Turn-in at the quest site grants gold, reputation
  and skill points. Shipped quests: bandit bounty, hunter trial, Garrick errand, Goblin Iron,
  Pelts for the Market and Scout the Caravan Road.

### Duels (inline)

- The combat module is the rules engine and exposes five moves: `attack`, `skills`,
  `dodge`, `block`, `items`. `defend` is a legacy alias for `block`. Skills require a
  trained weapon skill and go on cooldown; items come from the combat snapshot and are
  consumed from the items module.
- Choosing **Fight** fires `combat:start` in the main engine and shows a full-screen overlay
  in `index.html`. No new tab or popup is opened.
- The overlay renders both HP bars, the five moves (keys 1-5), round/turn, log and result.
  Damage updates the real character/NPC during the fight.
- **Continue** after `combat:ended` closes the overlay and returns to the scene.
- There is no cross-tab protocol, localStorage handshake or second engine.

### Sandbox pass (dialogue, trade, survival, populace)

- `dialogue` picks a voice from `npc.personality.id`, then behavior axes, then
  `defaultVoice`. Weighted pools live in `dialogue/data.js`; relation appends a suffix.
  `start` fires `dialogue:talked` (town quest bridge) and `choose` can return trade/attack/
  leave actions. Town profiles come from `town.npcProfile(id)` and can disable attack.
- `trade` stocks 2-4 catalogue items by NPC level plus rations/water. Buying uses gold and
  `equipment:add`/`survival:supply`; selling removes the item and pays half value.
- `survival` decays hunger/thirst/fatigue on `onTick`; zero needs deal `combat:damage`.
  Eat/Drink buttons, Hunt/Scavenge supplies, Rest fatigue and tavern sleep are wired.
- `populace` spawns 1-2 procedural people at Greywatch Village, Old Stone Road and
  Whispering Wood on visit, then clears them on the next visit. The People panel merges
  authored town NPCs and these generated locals with Converse/Trade/Attack.
- `GAMELOOP.md` sketches the intended loop and the playable locations (village, old road, wood, marsh).

### Game page and debug split

- `index.html` is the player-facing game: a dark medieval landing/creator screen, then a
  three-column game shell with character sheet, journal, scene, actions, roads, threats,
  combat, inventory and known places.
- `debug.html` is the previous all-panels sandbox. It registers the same modules, including
  `game`, and links back to the game. Use it for raw module/event testing.
- The game page uses **Look around** to re-visit the current location, which re-rolls biome
  events and encounters. Spawned encounter enemies appear under **Threats** with a **Fight**
  button. Combat uses the normal combat module; victory/defeat is recorded by `game`.
- Roads use the authored location graph and the travel module's 5-minute checks. The game
  panel shows progress, pauses on travel events, and supports Continue/Turn back.
- The inventory panel lists carried gear and equips/unequips body-part armor or the weapon.
- The journal is authored in `game/data.js`: five gated objectives, site blurbs and journal
  text. The game module tracks visited sites and victory/defeat counts.
- The page keeps one browser save slot plus JSON import/export; **New game** returns to the
  creator.

### Main character

- Name, gender, age, optional profile image.
- Uploaded images are centre-cropped to 256 px and stored as WebP/PNG data URLs; a
  missing image gets a generated SVG initials avatar.
- Every character (main and NPC) uses the same model from `characters/statsData.js`, with
  rules in `characters/stats.js`: seven spendable stats (HP, STR, DEX, INT, CUN, CHA, WIL),
  a Current HP resource, and derived Max HP / Armor. Humans start at 5 in every spendable
  stat with 100 base HP (`maxHp = 100 + hp * 10` → 150) and 0 base armor.
- Characters also carry six 0-100 hidden-valued skills, visible as tiers, plus
  `hiddenStats` (reputation, hiddenReputation and NPC-only corruption). Levels grant 3
  points each; generated NPCs allocate `(level - 1) * 3` through an archetype.
- Stats live in `character.stats`; Current HP is `stats.hpCurrent`, derived Max HP is
  `stats.hpMax`, and worn armor is mirrored into `character.equippedArmor` and `stats.armor`.
  `CharacterStats.normalise` migrates old keys and levels on load.
- `location:event` effects with `{ stat, delta }` can change the spendable stats or Current
  HP; the module emits `mainCharacter:statChanged` at `depth + 1`. Derived stats are ignored.
- `action:resolved` effects use the same clamping path (`applyActionEffects`), so action
  costs and outcomes can change any non-equipment stat; `eventId` is the action id.
- `travel:event` effects use the same path (`applyTravelEffects`), so an interrupted
  journey applies its stat changes; `eventId` is the travel event id.
- `equipment:equipped` / `equipment:unequipped` write `stats.armor` through
  `applyEquipment` and emit `mainCharacter:armorChanged` at `depth + 1`.
- `combat:damage` targeting `main` lowers HP directly; the combat module already logs the
  hit, so there is no duplicate `statChanged` event.
- The UI calls `mainCharacter.save()` directly, then `engine.flush()`.
- `mainCharacter:saved` deliberately omits the image from event data.
- `characters/mainChar/` is a write-only mirror (`main.json` + `profile.<ext>`).

### NPCs and personality

- `characters/data.js` owns names, surnames, ages, the 30-trait pool with opposite pairs,
  and 30 named personality archetypes. Each archetype carries exactly five traits and a
  behavior profile over eight axes.
- Every generated NPC stores `personality: { id, name }`, copies its archetype's five
  traits, and copies the behavior values into `character.behavior`. Behavior axes are
  `aggression`, `caution`, `sociability`, `honesty`, `generosity`, `loyalty`, `curiosity`
  and `ambition`, each an integer 0-100.
- The behavior profile is the foundation for a future Crusader-Kings-style AI. **No rule
  reads it yet**: dialogue, NPC events, travel and combat are unchanged. Future AI should
  read `character.behavior` rather than infer intent from the name or traits.
- Legacy NPCs without `personality`/`behavior` are migrated deterministically on load: a
  valid personality id is kept, otherwise the nearest archetype by trait overlap is used.
  Missing traits and behavior axes fill from that archetype; behavior falls back to `50`.
- The NPC card shows the personality name and lists the traits; hovering the trait line
  shows the behavior values. The card also shows the level and relation label/value.
- Every NPC stores `relation: { value, type }` (-100..100) and `level` (1..100). Bands:
  hostile ≤ -31, unfriendly -30..0, ambivalent 1..20, accepting 21..40, friendly
  41..60, and 61+ uses the type label (Friendly/Loving/Protective/Trusted/Devoted/Bonded).
  `relationFor`, `setRelation` and `adjustRelation` expose it; changes fire
  `character:relationChanged`. Level is a framework: no rule derives stats from it yet.
- `character:spawn` accepts `{ source, level, relation, locationId, hostility, encounter }`
  and `character:spawned` echoes the metadata. `character:clearTemp { source }` clears
  only that tag; a plain `character:clearTemp` or `location:changed` clears all temp NPCs.
- `characters/statsData.js` owns the shared stat definitions. Add or tune a stat there;
  both the NPC and main-character modules iterate the list.

### Combat

- `combat/data.js` owns the five move names, attack/block/dex/dodge tuning, the
  enemy-action hook and the log limit. `combat/combat.js` owns the turn flow.
- The UI starts a duel from an NPC card's **Fight** button and shows the overlay. It sends
  main/NPC snapshots in `combat:start`; the module never reads another module's slice.
- The quicker combatant moves first (equal DEX favours the player). **Attack** deals STR
  damage plus the equipped weapon's damage (when STR meets its requirement); DEX above the
  baseline adds crit and dodge. A surviving enemy immediately counterattacks. **Block**
  braces, **Dodge** tries to avoid the next attack, **Skills** use trained weapon moves with
  cooldowns, and **Items** spend a carried battle consumable.
- `combat:damage` is applied to the real main/NPC slices by their modules; `combat:dodged`
  carries no damage. Lethal player hits skip the counterattack; 0 HP ends the fight with
  `combat:ended`.
- Armor reduces every hit and Block doubles that reduction. A weapon's armor piercing
  shrinks the target's effective armor before the reduction. Armor is written by the
  equipment module; with no armor equipped it blocks nothing.
- The enemy always attacks. There is no flee, positioning, initiative, hit
  chance or damage variance yet.

### Locations

- Button-driven or map-driven generation: `location:add` request, then `location:added`.
- Each location has `id`, `name`, `biome`, `biomeKey`, `kind`, `weather`, `hostility` 1-100,
  `level`, `connections[]`, `seed`, `createdAtTick`, `createdAt`.
- Hostility 50 is neutral; biomes define a range. Level rolls from the biome `levelRange`.
  `locations/data.js` also owns `defaultHostility` (50) and `defaultLevel` (1).
- `kind` is empty for ordinary locations or `tavern`/`castle`/`shack` for authored
  landmarks. Landmarks use `biomeKey: "landmark"` and therefore roll no biome events.
- Every new location links to the current area plus a random neighbour. A connection is
  `{ id, distance }` and is stored on both endpoints with the same distance; distance is
  1-5 leagues. `travelGraph.minutesPerDistance` (15) turns distance into journey minutes.
- `connectionsFor(id)` returns UI-ready routes sorted by distance then name;
  `routeBetween(fromId, toId)` returns one route or `null`; `travelMinutes(distance)`
  converts leagues to minutes.
- Legacy saves and hand-edited imports without `connections` are repaired on load by
  `normalizeGraph()` without using the RNG: isolated locations are linked deterministically
  and distance falls back to `travelGraph.legacyDistance`.
- Map seed is `engine.state.seed >>> 0` with fallback `1`.
- `visit(id)` is async: it sets `currentId`, awaits biome event loading, emits
  `location:visited`, then rolls enabled events and emits `location:event` at
  `depth + 1`.
- The **Visit** button and `visitLocation()` only allow a direct route from the current
  location (or any location when none is current). `visit()` itself stays permissive so
  travel arrival and tests can call it directly.
- Biome event content lives in `locations/events/<biomeKey>/events.json` for all ten
  biomes. Each file has a disabled copy/paste template. Working examples exist in tundra
  (**Snowfall**), forest (**Wolf Pack**), grassland (**Wild Berries**), hills
  (**Old Cairn**), coast (**Washed-Up Crate**), desert (**Heat Haze**) and swamp
  (**Miasma**), covering both positive and negative modifiers.
- Each event's effective chance is
  `baseChance * clamp(1 + hostilityModifier * ((hostility - 50) / 50), 0, 5)`. Positive
  modifiers make bad events likelier in dangerous places; negative modifiers make good
  events fade. The logged `location:event` data includes both the effective and base
  chance plus the hostility and modifier.
- `loadEvents(force)` fetches and caches events; `eventStatus()` reports load counts and
  errors; the UI has **Reload biome events**.
- `Locations/<map seed>/seed.json` and `loc_XXXX.json` are written when the folder is
  connected. Reconnecting imports unknown `loc_*.json` files.

### Encounters

- `encounters/data.js` owns five spawn bands, `clearSource` (`"encounter"`),
  `maxPerVisit` (4), the enemy relation curve, enemy level scaling, drop chance and five
  loot rarity bands plus armor/weapon weights.
- On `location:visited` the module fires `character:clearTemp { source: "encounter" }`,
  rolls the band that covers the location's hostility, and fires one `character:spawn`
  per enemy with the location id, hostility, level and a hostile relation. Higher
  hostility means a higher chance, more enemies, lower relations and higher levels.
- Spawned encounter ids map to `enemies{}` through `character:spawned`; clearing removes
  them. Ordinary UI spawns have an empty source and survive.
- On `combat:ended` with `winnerId: "main"`, a mapped loser leaves the map. The module
  rolls the drop chance, then a kind and rarity band for that hostility, and fires
  `equipment:add { kind, rarity, source: "loot", enemyId }`. Losing or fighting an
  ordinary NPC awards nothing.
- The UI Visit status reports the encounter chance/roll and spawn count; `status.html`
  shows the last visit, active enemies and last loot.

### Static map and interiors

- `map/data.js` owns the whole world: `world.locations` (fourteen authored sites with `key`,
  `kind`, `name`, `biome`, `biomeKey`, `weather`, `hostility`, `level`, optional
  `interior`), `world.routes` (`{ id, from, to, distance }`), `terrain.tiles`,
  `terrain.legend` and `terrain.interiors` presets. The tavern, castle and shack are
  landmarks; the other eleven sites are wilds or town points.
- `map:load` is idempotent. It fires one `location:add { count: 0, fixed, batch }`; sites
  carry `autoLink: false`, so the locations module adds no random routes. After the last
  `location:added` the map fires `location:link` per authored route, then `map:generated`.
  A second load reports `alreadyLoaded: true`. `map:generate` remains an alias.
- The map slice stores `loaded`, `total`, `sites` (key -> location id), `landmarks`
  (kind -> id) and `terrain` (location id -> generated interior). Save/load keeps all of it,
  so reloading a save never duplicates the world.
- On a landmark's first `location:visited`, the map builds a room-and-corridor grid with
  `engine.rng`, stores the tile rows/counts/entrance and emits `map:terrainGenerated`.
  Later visits reuse the stored grid. Terrain is display-only today: no movement, collision,
  doors or loot.
- The UI adds **Load static map**, a map status line, a terrain text grid and its legend.
  `status.html` shows sites, landmarks, generated interiors and the map event catalog.
- `map/ascii.js` is the authored Greywatch ASCII drawing. `map.asciiMap()` pads rows,
  resolves every `[X]` point to its location id and returns the data used by the scene
  panel. The current site is shown as `[@]`; clicking a direct-road point starts normal
  travel. Distant points are dimmed and explain that a road is needed. The data never
  contains `@`.

### Actions

- `actions/data.js` has five default actions: Scout, Scavenge, Rest, Hunt, Travel.
  Each action stores `timeMinutes`, `costs[]`, `outcomes[]` and optional
  `requiresDestination` / `travelText`.
- Optional `LocationActionsData.biomes.<biomeKey>` lists override the default when they
  contain five valid actions.
- The module listens to `location:visited`, replaces the action list, clears `lastAction`,
  and emits `actions:loaded` at `depth + 1`.
- `action:choose` (`{ actionId, destinationId?, distance?, durationMinutes? }`) emits
  `action:chosen`, picks one outcome with `engine.rng` (weighted by `weight`), stores
  `lastAction`, and emits `action:resolved` at `depth + 1` with combined costs/effects,
  `timeMinutes`, `equipmentKey`, `travelTo` and `travelDistance`.
- The actions module applies nothing itself. `mainCharacter` applies the effects,
  `equipment` adds an awarded item, and the UI advances the clock by whole ticks for a
  normal action.
- Travel requires a destination; without one the module emits `action:blocked` and
  resolves nothing. The UI only offers destinations with a direct route from the current
  location; it sends the route's `distance` and `minutes`, so the journey time follows the
  graph. `timeMinutes` is the fallback when a caller sends no route data.
- For a valid journey the UI starts the travel module, which spends the route time in
  5-minute checks. On completion the UI calls `locations.visit(travelTo)`, so the
  destination's actions load and its biome events roll. No module edits another's slice.
- The UI shows an **Actions** panel with the area name, five actions, cost/time text, a
  route-only destination dropdown (name, biome, distance, minutes), and the last
  resolution in the status line.

### Travel

- `travel/data.js` owns `minutesPerCheck` (5), `chancePercent` (8% fallback),
  `chanceByBiome` overrides (6-10% across the ten biomes) and the travel event catalogue.
  Each event has `{ id, name, text, weight, enabled, effects }`.
- A journey starts from `travel:start` after a Travel action resolves. The UI passes a
  destination snapshot, the route `distance` and `durationMinutes`; the module never
  reads the locations slice.
- Duration comes from the travel graph (`distance * 15` minutes), rounded up to whole
  checks. The Travel action's `timeMinutes` is only a fallback when no route data arrives.
  The UI temporarily sets a 5-minute tick, advances one check, fires `travel:advance`, and
  repeats. It restores the previous tick size after a pause or completion.
- `distance` is stored in the slice and echoed in `travel:started` and `travel:completed`
  for the panel/status. It does not change the per-check event chance; longer routes get
  more checks, so they see more total risk.
- Each check rolls once. On a hit the journey pauses, stores `lastEvent`, emits
  `travel:event`, and `mainCharacter.applyTravelEffects()` applies the effects. Press
  **Continue travel** to emit `travel:continue` and resume.
- Quiet checks emit `travel:progress`; the last one emits `travel:completed`. An event on
  the final check pauses first; Continue then completes without adding time.
- On completion the UI calls `locations.visit(destinationId)`. Travel events are separate
  from biome events, which still roll on arrival.
- A paused/in-flight journey is saved. The UI shows **Continue travel** after load.
  **Cancel journey** abandons it without a refund.

### Equipment

- `equipment/data.js` owns the catalogue, five rarity ranks (`common`, `uncommon`,
  `rare`, `legendary`, `unique`) with stat bands for armor, damage, Strength and armor
  piercing, and the type lists. Every item has `kind` (`"armor"` or `"weapon"`), `rarity`
  and a matching `weaponType` (`sword`, `spear`, `axe`, `mace`) or `armorType` (`cloth`,
  `leather`, `mail`, `plate`, `scale`).
- Armor uses `parts` (the ten keys from `characters/bodyData.js`) and `armor`. Weapons use
  one weapon slot and carry `damage`, a `strength` requirement and `armorPiercing`.
  Types are descriptive grouping today; combat still reads the numeric stats.
- An armor item can cover several parts. Several armor items can be worn at once as long as
  no part is shared; equipping an overlapping item removes the conflicting items whole.
  Total armor is the sum of the distinct worn armor, clamped to `maxArmor`.
- A new item auto-equips when its slot is free (every covered part for armor, an empty
  weapon slot for a weapon); otherwise it stays in the inventory. Requests are
  `equipment:add` (`{ key?, kind?, rarity?, weaponType?, armorType? }`), `equipment:equip`,
  `equipment:unequip` (`{ itemId? }`), `equipment:remove` (`{ itemId }`); module events are
  `equipment:added`, `equipment:equipped`, `equipment:unequipped` and
  `equipment:removed`, each carrying `weaponType` or `armorType`.
- `equippedByPart` is the source of truth for armor and `equippedWeaponId` for the weapon;
  v0.1 saves with `equippedId`/`slot` are migrated on load.
- The module listens to `action:resolved` and adds the item named by `equipmentKey`.
- `mainCharacter` listens to the equipped/unequipped events, clamps `totalArmor` to
  0-100, writes `stats.armor` and emits `mainCharacter:armorChanged`. Weapon events keep
  the unchanged `totalArmor`, so they do not touch the armor stat. The equipment module
  never reads another slice.
- Only the main character can equip. The UI has an **Equipment** panel with **Find
  armor**, **Find weapon**, total armor, covered parts, the weapon slot, per-item type and
  rarity, **Equip** / **Unequip** / **Destroy** and **Unequip all**; finds need a saved
  main character. Scavenge can award equipment.

### Content editor

- `editor.html` edits content files in forms. It is not a module: no state slice, no
  events, not registered in `buildEngine()`.
- It edits `travel/data.js`, `equipment/data.js`, `actions/data.js`, `characters/data.js`
  and every `locations/events/<biome>/events.json`. `locations/data.js`,
  `characters/statsData.js`, `characters/bodyData.js` and `combat/data.js` are read-only
  references. Armor items pick their `parts` from the body data with a multi-select.
- The object in each `window.X = {...};` file is strict JSON, so it can be rewritten
  losslessly. The header comment is preserved. Unknown fields are kept, so fields without
  a form (for example `behaviorAxes` and `personalities`) survive a save.
- **Open game folder** writes directly (Chrome/Edge). Without it, saving downloads each
  changed file, flattening the path (`travel-data.js`).
- `editor/schemas.js` owns the file/section/field model and validators;
  `editor/core.js` owns parsing and formatting. To add a content type, extend the schemas;
  `editor.html` needs no change.
- `BIOMES` in `editor/schemas.js` mirrors `locations/data.js`; update both when adding a
  biome.

### Save files

- `save/gameSave.js` is a helper, not a module. Format v1 is
  `{ format: "text-rpg-save", formatVersion: 1, savedAt, label, seed, baseline:
  { startDate, tickMinutes }, changes[] }`.
- `GameSave.capture(engine, buildEngine)` diffs a fresh baseline against the live state.
  `GameSave.restore(text, engine, { buildEngine })` rebuilds the file's seed/baseline, applies
  the changes and calls `engine.load()`.
- `buildEngine(opts)` in `index.html` is the single module-registration factory for both the
  live page and save baselines. Register new modules there; `map` must come after
  `locations`.
- `MIGRATIONS[0]` turns a raw legacy engine state (the old full-state JSON) into v1 by rebuilding
  and diffing. Newer `formatVersion` values are refused.
- Change paths must start at a top-level state key; `__proto__`, `prototype` and `constructor`
  are rejected. Limit: 20,000 changes.
- The UI keeps **Quick save** / **Quick load** in `localStorage` slot `save1` and adds
  **Export save file** / **Import save file** for real JSON downloads/uploads.
- `save/README.md` documents the format, API, migration and limits.

## Current event flow

```text
UI Visit
  -> locations.visit()
  -> location:visited
  -> actions.loadFor() -> actions:loaded
  -> location:event (if a biome event rolls)
  -> mainCharacter.applyEventEffects() -> mainCharacter:statChanged
  -> engine.flush() from the UI
```

```text
UI Choose action
  -> action:choose { actionId, destinationId?, distance?, durationMinutes? }
  -> actions.choose() -> action:chosen, action:resolved
  -> mainCharacter.applyActionEffects() -> mainCharacter:statChanged
  -> equipment.add() for a rewarded item -> equipment:added/equipped
  -> UI engine.flush()
  -> normal action: UI engine.step(ceil(timeMinutes / tickMinutes))
  -> Travel: UI travel:start { distance, durationMinutes } -> travel:started
     -> UI sets 5-minute ticks, steps one tick, then travel:advance
        -> travel:progress (loop continues)
        -> travel:event (pause; mainCharacter applies effects)
           -> Continue -> travel:continue -> travel:resumed -> loop resumes
        -> travel:completed
           -> UI restores tick size and calls locations.visit(destinationId)
              -> location:visited -> actions:loaded + biome events
  -> engine.flush() from the UI
```

```text
UI Travel interruption
  -> travel:advance
  -> travel:event { text, effects }
  -> mainCharacter.applyTravelEffects() -> mainCharacter:statChanged
  -> UI shows the event and disables the Actions buttons
  -> no clock/journey progress until travel:continue
```

```text
UI Equip / Unequip / Find / Destroy
  -> equipment:equip / unequip / add / remove
  -> equipment.equip()/unequip()/add()/remove() -> equipment:equipped / unequipped / added / removed
  -> mainCharacter.applyEquipment() -> mainCharacter:armorChanged when armor changed
  -> engine.flush() from the UI
```

```text
UI Fight on an NPC
  -> combat:start { player, enemy } snapshots
  -> combat.start() -> combat:started
  -> UI Attack/Defend -> combat:action
  -> combat.action() -> combat:damage
  -> mainCharacter/characters apply HP
  -> combat:ended when a combatant reaches 0 HP
  -> engine.flush() from the UI
```

```text
UI Export save file
  -> GameSave.capture(engine, buildEngine)
  -> engine.serialize() + fresh buildEngine(seed/baseline)
  -> changesBetween(fresh.state, live) -> v1 JSON download

UI Import save file
  -> GameSave.restore(fileText, engine, { buildEngine })
  -> read/parse -> validate -> migrate legacy v0 if needed
  -> buildEngine(file baseline) -> applyChanges -> engine.load()
  -> modules normalize in onLoad(); the UI re-renders
```

## Recent work

- Game page and debug split: rebuilt `index.html` as a dark medieval game UI with a
  creator landing screen, HUD, journal, scene, action cards, road map, spawned threats,
  combat panel, inventory and chronicle. Moved the old all-panels sandbox to `debug.html`.
  Added `game` v0.1 with five gated journal objectives, site blurbs, visited-site tracking
  and victory/defeat counts. The game page supports Look around, travel with 5-minute
  checks, encounter fights and save/load. Old Stone Road is slightly more hostile so the
  first fight is reachable. All seventeen Node test files pass.
- Opening flow and tutorial: the game now starts on the character creator landing page.
  Creating a character loads the static map, visits the authored starting site
  (`greywatch_village`), and reveals the game shell. A new `tutorial` module v0.1 persists
  four steps (create, arrive, first action, tavern) and emits `tutorial:progress`;
  `tutorial/data.js` holds the labels/hints. Travel from the start defaults to the tavern,
  the inventory is labelled clearly with the starting kit, and the landing screen can
  continue/import saves. Map v0.2 gained `world.start` and `startKey()`/`startSite()`. All
  sixteen Node test files pass.
- Character creator: added `characters/creatorData.js` and `characters/creator.js` v0.1.
  Background, origin and focus choices add starting stat changes and equipment; resources
  start at 80% so both positive and negative changes matter. `creator:create` validates a
  draft, `mainCharacter:create` stores the computed stats, `equipment:add` grants the kit,
  and `creator:created` reports the build. MainCharacter v0.7 accepts `data.stats` and
  stores optional build metadata. The UI has three selects and a live preview; the editor
  edits the creator data (settings, backgrounds, origins, focuses); the status page shows
  the last build. All fifteen Node test files pass.
- Biome events: added working events to six more biomes — forest **Wolf Pack**, grassland
  **Wild Berries**, hills **Old Cairn**, coast **Washed-Up Crate**, desert **Heat Haze**
  and swamp **Miasma** — joining tundra **Snowfall**. They mix positive and negative
  effects and modifiers; jungle, mountains and wasteland still hold only templates.
- Static map and interiors: the world is now authored in `map/data.js` (twelve sites,
  thirteen routes) and `map:load` is idempotent; `map:generate` is a legacy alias. Sites
  use `autoLink: false` and the new `location:link` request installs the authored graph.
  Landmarks generate a room-and-corridor interior on the first visit with `engine.rng`,
  store it in `map.terrain` and reuse it across visits and saves. The UI gains **Load static
  map**, a terrain grid and legend; `status.html` shows sites/landmarks/interiors; the editor
  now edits the map (`world`, sites, routes, interior presets, tiles). All fourteen Node
  test files pass.
- Relations, levels and encounters: characters v0.6 stores `relation: { value, type }`
  (-100..100 with data-driven bands and type-specific high labels) and a level, exposes
  `relationFor`/`setRelation`/`adjustRelation`/`levelFor`, and supports spawn metadata and
  source-filtered clearing. Locations v0.5 adds a per-biome `levelRange`, a location
  `level`, and biome event `hostilityModifier` scaling by `((hostility - 50) / 50)`.
  Encounters v0.1 spawns hostility-scaled hostile NPCs on `location:visited` and awards
  hostility-scaled loot on a winning `combat:ended`. The UI/status show relations, levels
  and encounters; the editor now edits `locations/data.js` and `encounters/data.js`
  (biomes, hostility bands, levels, travel graph, relation bands/types, spawn and loot
  bands). Reloaded biome JSON now carries `hostilityModifier` everywhere. All fourteen
  Node test files pass.
- Equipment v0.4: added data-driven weapon types (sword, spear, axe, mace) and armor
  types (cloth, leather, mail, plate, scale). Every item now carries `weaponType` or
  `armorType`; added a five-rarity axe family and typed all existing gear. `equipment:add`
  accepts type filters, event payloads and serialized items carry the type, old saves fall
  back to the catalogue definition, and the UI/status/editor show and validate types. All
  twelve Node test files pass.
- Equipment v0.3 and combat v0.2: added swords, spears and maces in one weapon slot with
  base damage, a Strength requirement and armor piercing; added five rarity tiers
  (Common, Uncommon, Rare, Legendary, Unique) with strict stat bands. A new shared
  `strength` stat gates weapons. `equipment:add` accepts `kind`/`rarity` filters and
  `equipment:remove` destroys items, so future events and mobs can generate or destroy
  loot. Combat now adds weapon damage, ignores part of the target's armor, and armor
  reduces every hit while Defend doubles it. The game UI gains Find armor/Find weapon,
  rarity labels, a weapon slot, Strength-gated equipping and Destroy buttons; the editor
  validates kind, rarity and stat bands. All twelve Node test files pass.
- Equipment v0.2: armor now targets the ten body-part keys. Item `parts` can cover several
  parts, several items can be worn at once, and overlapping items replace each other whole.
  `equippedByPart` replaces `equippedId` with save migration; total armor is summed and
  clamped. The catalogue grew to twelve pieces covering head, torso, arms, hands, legs and
  feet, and the game/status views show per-part coverage. The content editor gained a
  body-part multi-select, body-data reference, part checks and new previews. All twelve Node
  test files pass.
- Added ten-part humanoid bodies to every character. `characters/bodyData.js` defines
  head, torso, left/right legs, arms, hands and feet with side/parent/vital metadata;
  `characters/body.js` builds and normalises the shared shape. Characters v0.5 and
  mainCharacter v0.6 generate/keep `body`, old saves gain missing parts, and saved part
  statuses survive. The main-character panel shows a Body grid and NPC cards show a compact
  body line; status.html shows body nodes. Part status starts at `"intact"` and is not read
  by any injury, combat or healing rule yet; equipment targets the part keys. Browser
  smoke-tested saving the main character, spawning an NPC and loading status.html with no
  console errors; all twelve Node test files pass.
- Added the content editor (`editor.html`, `editor/core.js`, `editor/schemas.js`) as a
  tool, not a module. It edits biome events, travel events/tuning, equipment items
  (armor, weapons, rarity tiers)/settings, area actions/outcomes, and character
  names/traits/ages in forms, with validation, previews and both direct folder saves and
  per-file downloads.
- Converted `travel/data.js`, `equipment/data.js`, `actions/data.js` and
  `characters/data.js` to strict JSON inside their `window.X = { ... };` wrapper so the
  editor can round-trip them byte-for-byte. The characters conversion preserves all 30
  personalities and eight behavior axes; the editor leaves them untouched.
- Fixed editor issues found while testing: literal `"null"` text under fields without help,
  duplicated action outcomes keeping duplicate ids, and new outcome ids colliding across
  actions. Outcome ids are now globally unique via `S.outcomeIds()` /
  `S.duplicateOutcomeIds()`.
- Added `test/editor.test.cjs` (formatter, round-trip, validation, previews, outcome ids)
  to `npm test`, and added `Cache-Control: no-store` to the dev server so browser tests do
  not load stale scripts.
- Added the procedural map spawner (`map` v0.1) as a separate module. **Generate map**
  requests a configurable number of random locations plus the fixed tavern/castle/shack
  landmarks from `map/data.js`. The map module drives the existing location spawner
  through `location:add` and waits for the batch's `location:added` events before emitting
  `map:generated`.
- Extended locations to v0.4: fixed definitions bypass the random rolls, `kind` is stored
  and normalized, landmark names stay unique across repeated maps, and `location:added`
  carries the fixed kind and batch id. Landmarks use `biomeKey: "landmark"` so biome events
  do not fire on them. The graph links landmarks like any other location.
- Added `test/map.test.cjs` and registered it in `npm test`; updated the save-test module
  list to include `map`.
- Added 30 named NPC personality archetypes (`characters` v0.4) in `characters/data.js`.
  Each archetype owns five traits and an eight-axis behavior profile (0-100). Generated NPCs
  now store `personality: { id, name }`, their trait copy and `behavior`; the spawn line and
  NPC card show the personality, and hovering the traits shows the behavior values.
- Legacy NPC saves are migrated deterministically by personality id or nearest trait
  overlap, with missing behavior axes filled from the archetype then `50`. Behavior is
  data-only: no dialogue, event, travel or combat rule reads it yet.
- Extended `test/characters.test.cjs` to validate the 30 archetypes, trait uniqueness and
  opposite rules, behavior ranges, generation and legacy migration.
- Added real save files (`save/gameSave.js` v0.1): format v1 stores the world seed, baseline
  engine options and a change list; export/import uses a real JSON download/upload. Legacy
  full-state saves are migrated by rebuilding the baseline and diffing. Unsafe paths and newer
  formats are refused.
- Refactored `index.html` to a shared `buildEngine(opts)` factory used by both the live page and
  save baselines. Quick **Save / Load** still uses `localStorage` slot `save1`.
- Added `test/save.test.cjs` and wired it into `npm test`; all ten test files pass.
- Added `save/README.md` and updated `ENGINE_SPEC.md` to v1.2, plus `MODULES.md`, `HANDOFF.md`,
  `README.md`, `DESIGN.md`, `IDEAS.md` and `status.html`.
- Corrected the design/status drift on NPC tiers: `characters` v0.3 has `temp` and `named`
  buckets, not the full three-tier `ephemeral -> notable -> saved` model.
- Added the travel graph (`locations` v0.3, `actions` v0.3, `travel` v0.2). Locations own
  bidirectional `connections[]` with a distance; new locations link to the current area
  plus a random neighbour. Travel only offers direct routes, and the route distance sets
  the journey time (`distance * 15` minutes) instead of the action's fallback. The UI gates
  **Visit** the same way. Actions accept and announce `travelDistance`, and travel stores
  and echoes `distance`.
- Legacy saves and hand-edited imports without `connections` are repaired deterministically
  (no RNG) so old state still travels.
- Extended the tests: route invariants and legacy repair in `locations.test.cjs`, the route
  time/distance override in `actions.test.cjs`, and distance persistence in
  `travel.test.cjs`. All nine test files pass; a browser smoke test completed a 3-league
  (45-minute) journey with route-gated Visit buttons and no console errors.
- Added `DESIGN.md` (vision, pillars, decisions, roadmap) and `IDEAS.md` (running idea
  list) to the repository, and wired them into the reading order, architecture rules,
  `README.md`, `MODULES.md` and the status page's Docs node. `DESIGN.md` records timed
  travel and the action time model; its status snapshot now matches the code versions.
- Added the `travel` module: a journey owns elapsed time, 5-minute checks, event rolls and
  pause/resume. `travel/data.js` has six interruption events and per-biome chance
  overrides. The UI drives a temporary 5-minute tick, restores the player's tick size,
  and calls `locations.visit` only on arrival.
- Main character v0.5 applies `travel:event` effects via `applyTravelEffects`, so
  interruptions use the same clamp/`statChanged` path as location and action effects.
- Added the Travel panel (**Continue travel**, **Cancel journey**, route/progress/event)
  and disabled Actions while a journey is active. The tick-size selector now offers 5 min.
- Added `test/travel.test.cjs` covering checks, pause/resume, effects, cancel, duration
  rounding, reset and save/load. The travel test controls `TravelData.chancePercent` for
  deterministic event rolls.
- Added the `equipment` module: a six-item body-armor catalogue, inventory with
  auto-equip/swap/unequip, `equipment:add/equip/unequip` requests and
  `equipment:added/equipped/unequipped` events. Armor is mirrored into the main
  character's `stats.armor` by `mainCharacter.applyEquipment()`.
- Made area actions playable: each default action now has a time cost, stat costs and
  weighted outcomes. `action:resolved` carries effects, `timeMinutes`, an optional
  `equipmentKey` and an optional `travelTo`; `lastAction` is saved for the UI/status tree.
- Added the **Equipment** panel (Find armor, inventory, Equip/Unequip) and the **Actions**
  panel's cost/time/travel UI. Armor is shown in the main stat grid and combat note.
- Defend now has a visible effect: with equipment equipped, `combat:damage` reports the
  armor reduction and the real HP loss is smaller.
- Added `test/equipment.test.cjs`, rewrote `test/actions.test.cjs` for outcomes/time/
  travel/equipment, and extended the status tree with equipment, action resolution,
  events and content counts. Docs are at `ENGINE_SPEC.md` v1.0.
- All nine Node test files pass. Browser checks passed for: saving a character, adding
  and visiting locations, Rest advancing 60 minutes, Find armor/Equip/Unequip, a
  30-minute Travel pausing at 5 minutes then completing after Continue, a Defend with
  armor 1 blocking 2 damage, and the new status branches. No console errors.
- Added `MODULES.md`, a living per-module handbook: role, files, state, code map, events,
  adjustment tables, gotchas and an update log. It must be updated with every module
  change (also listed in the architecture rules).

## Known limitations and quirks

- The static map is authored content, not a placeholder: `map/data.js` fixes the sites and
  routes for every game. Landmarks generate a room-and-corridor interior on first visit,
  stored in the save; interiors are display-only (no movement, collision, doors or loot)
  and there is no drawn atlas yet. Loading the map twice does not duplicate it.
- Area actions resolve costs, one weighted outcome, time and travel, but have no
  requirements or skill checks yet. Travel follows direct routes in the location graph;
  a journey spends its route time in 5-minute checks.
- Normal action time is applied by stepping whole ticks. Travel temporarily switches to
  5-minute ticks, then restores the previous tick size.
- Travel interruptions are stat-effect scenes: they cannot start combat or offer choices.
  The per-check chance depends on the destination biome, not on route distance or weather;
  longer routes simply roll more checks.
- The travel graph is an abstract link graph with distances, not a coordinate map. New
  locations link to the current area plus a random neighbour, so the graph can grow as a
  chain and the layout is not geographic.
- Base stats are stored, and location events/actions can change them. Combat uses Personal
  Combat, Strength, armor, weapon and survival condition; NPC level is stored and encounters
  scale it, but no rule levels characters up or derives stats from level.
- NPC relations and behavior are stored. Dialogue and crime read relation bands; behavior
  axes influence defeat intent (cruel/merciful) but no full social AI reads them yet.
- Combat is one-on-one in the legacy duel and five-per-side in tactical battles. Neither
  uses a grid: tactical positioning is front/back rows only, and there are no mounts or
  per-action movement beyond changing row. Tactical battles can be retreated from; the
  legacy duel has no flee action.
- Companion orders spend the player's turn. Companions have no separate ability bar yet:
  their actions are weapon attacks plus the ordered behaviour. Weapons come from role/mob
  defaults or the snapshot, not from per-companion equipment management.
- The tutorial checklist and the Journal objectives overlap in the opening: the Journal is
  the story chain, the tutorial is the mechanics checklist. Both are stored and can be
  ignored; neither gates play.
- Enemy yield is a morale roll based on HP, nature and cautious/aggressive behaviour. It
  resolves as `subdued`, so it does not count as a kill for the Journal or quests.
- Equipment is main-character-only. Armor targets body parts and one weapon can be carried.
  NPC equipment is abstracted into loot profiles; NPCs do not simulate worn gear per part.
- Rarity and type affect stats, labels and find filters. `equipment:add`/`remove` are used by
  loot and events; gear still drops as catalogue keys or kind/type/rarity filters.
- Characters now use species anatomies with per-part HP, hit weights, natural armor, lost
  parts and blood. Passive `status` values are derived from health; there is no infection,
  surgery or long-term disease model.
- Biome events have no cooldowns, once-only flags, weather filters or requirements.
  Every enabled event is an independent roll on each visit; hostility only shifts its
  chance through `hostilityModifier`.
- Encounters still spawn a hostile NPC on a visit and wait for **Fight**. Encounter-bandit
  loot uses the old hostility-tier drop rather than a profession profile.
- Corpses persist in `characters.temp`/`named`. There is no cleanup cap, and a corpse can be
  harvested once. Attraction treats the site as the distance unit, so it cannot model exact
  approach paths or line of sight.
- Crime witnesses are living temporary NPCs plus venue NPCs at the site. There is no guard
  patrol vision, stealth, disguise, bribery or prison escape. Scamming and pickpocketing are
  documented as deferred and are not implemented.
- Healing items treat one selected part, can stop bleeding/restore blood, and are blocked
  for dead/captured/incapacitated characters. They do not revive the dead or bypass capture.
- Faction relationships are player-facing only; faction-versus-faction relations and kingdom
  diplomacy are future work. Corpse-encounter distance is the site, not a metre-based path.
- Incidents use temporary participants and do not simulate a full off-screen faction war.
  Town venue NPCs keep their authored schedule display; generated named/saved NPCs use the
  world schedule system.
- `location:changed` still only clears Temporary Spawn. The location graph now has
  connections and distances, but no coordinates; the travel module runs the in-between
  journey and the UI calls `locations.visit` on arrival, moving `currentId` along a direct
  route.
- The real OS folder pickers are untested in a browser. The disk tests use an in-memory
  File System Access API mock. Chrome/Edge is required.
- The content editor covers biome events, travel, equipment, actions, characters,
  locations, encounters and the static map (`map/data.js`). It cannot edit
  `characters/statsData.js`, `characters/bodyData.js`, `combat/data.js`, `behaviorAxes`,
  `loot/data.js`, `attraction/data.js`, `ambush/data.js` or `crime/data.js`, and it cannot
  create a new biome without a matching `BIOMES` change in `editor/schemas.js`.
- The editor saves strict JSON. Opening a file with older JavaScript syntax works, but
  saving rewrites the object and drops comments inside it (the header comment is kept).
- The editor's folder picker was tested with a mocked File System Access API; the real OS
  picker has not been exercised. Without a folder, downloads cannot keep directories, so
  saved files are renamed to flattened paths and must be moved back by hand.
- `mainChar/` is a write mirror, not an import source. The quick save or an imported save file
  is the way back into a session.
- Save files are snapshot diffs, not replay logs. They cannot merge two divergent saves, and
  because most world content is created by play they are often close to full-state size.
- Quick save uses `localStorage` slot `save1`, which some contexts block. **Export/Import save
  file** is the fallback and uses a real JSON download/upload.
- On Windows, `Locations/` and `locations/` are the same case-insensitive directory.
  The mirror therefore writes seed folders inside the module folder on Windows. This is
  a known platform quirk; do not add a broad `Locations/` ignore rule without checking
  case-sensitivity.
- `status.html` reads only the quick-save slot or a manually loaded state JSON file. It does
  not expand a save file's `changes`; import the file in the game first.
- Folder connections (`mainChar/`, `Locations/`) are runtime handles and are not in the
  save, so the status tree cannot report whether they are connected.
- The local test server may not be running in a new session. Start it with
  `npm run serve`.

## Suggested next steps

1. Give the economy a use for jail fines and better gear: named drops, more merchants, or a
   bounty board that reads the crime record.
2. Add stealth witnesses and guard patrol vision so crime detection can vary by time, light
   and disguise; implement scamming and pickpocketing on top of `crime.commit("theft")`.
3. Add a proper corpse map/timer and multiple harvest attempts (or butchery stages) instead
   of one permanent remains entry per body.
4. Expand NPC equipment from loot profiles into actual carried loadouts that can be
   pickpocketed, disarmed, looted and equipped by the player.
5. Give travel interruptions choices (press on, turn back, fight) through new request/event
   pairs; keep travel resolution modular.
6. Use stats in action/event checks and add requirements such as a minimum skill or item.
7. Expand combat: flee, multiple opponents, cover/light ambush modifiers, and enemy AI that
   uses behavior axes beyond defeat intent.
8. Add event conditions (weather, time, once/cooldown) to the biome event schema.
9. Add dialogue/faction reactions that read NPC relation bands, and let the crime record affect
   dialogue.
10. Consider IndexedDB autosave and named save slots on top of the file export/import.
11. Manually verify both real folder pickers in Chrome/Edge.

## Deferred features (do not implement yet)

- **Scamming NPCs:** deceive through dialogue, transactions or social interactions for
  financial/material gain. It should use `crime.commit("theft", ...)` or a new fraud action,
  awareness/perception, and the existing witness/report/known stages.
- **Pickpocketing NPCs:** steal from NPC inventories without starting combat. Future work
  should account for NPC awareness, player skill, detection probability, NPC reactions,
  witnesses and criminal consequences.
- Neither feature exists in this build. The crime module's separate `witnessed`, `reported`
  and `known` fields are the intended integration point.
- **Faction-versus-faction relationships and kingdom diplomacy:** current faction and
  location values are player-facing. Rival guilds, competing orders, internal political
  conflicts and kingdom/empire diplomacy should be added as separate relationship layers,
  not synced automatically to individual or player-faction standing.

## Quick prompt for a new AI

```text
Continue the project at https://github.com/animefordaysXD/TestGame.

Read HANDOFF.md first, then README.md, DESIGN.md, ENGINE_SPEC.md and MODULES.md (the
per-module handbook). IDEAS.md is the running idea list. Follow the architecture rules and
git workflow in HANDOFF.md. Run the tests with npm test (Windows: npm.cmd test) and start
the page with npm run serve (Windows: npm.cmd run serve).

DESIGN.md is the product source of truth: check requests against its pillars and decisions,
do not build Proposed items as if they were decided, and record new ideas in IDEAS.md in the
same turn. Update DESIGN.md when a decision is made.

Do not edit engine.js (core v0.2). Keep every module's state slice JSON-safe and make modules
communicate only through events. UI events must be followed by engine.flush(); follow-up
events use depth + 1. init() reruns on reset, so subscribe/register only once. Use engine.rng
or the tick rng, never Math.random. Put content in data files. For every module or event
change, update ENGINE_SPEC.md, MODULES.md (including its update log), HANDOFF.md, README.md
and the hand-maintained branches in status.html. Commit only when asked; do not push without
explicit approval.

Current build: core v0.2; characters v0.6; mainCharacter v0.7; creator v0.1; equipment v0.4;
locations v0.5; map v0.2; tutorial v0.1; game v0.1; actions v0.3; travel v0.2; combat v0.2; encounters v0.1; save helper v0.1.
Working: a dark medieval game page where the character creator is the landing screen, the
first save starts the character in Greywatch Village, and the HUD, journal, scene, actions,
roads, threats, combat, inventory and chronicle form a playable exploration/fight loop;
Look around re-rolls events and encounters, roads run timed travel, spawned enemies can be
fought for loot, and the journal tracks five gated objectives. The previous all-panels
sandbox is `debug.html`. Underneath: a data-driven character creator, a static authored world
map (twelve sites, thirteen routes) with procedural landmark interiors, procedural locations
with hostility and levels, hostility-modified biome events, hostility-driven encounters with
hostility-scaled enemies and loot, shared stats and ten-part bodies, 30 named NPC personality
archetypes with traits and behavior profiles (data-only), plus relation bands and levels;
body-part armor plus a weapon slot, weapon/armor types, five rarity tiers, and armor/weapon
stats feeding combat; five area actions with time, costs and weighted outcomes; route-based
timed travel with 5-minute checks, event pause/resume and arrival through locations;
player-first combat with weapon damage, Strength gating and armor piercing; real JSON save
files (seed + baseline + changes) with legacy migration and unsafe-path guards, alongside one
localStorage save slot; a read-only status tree; and a form-based content editor (`editor.html`)
that is a tool, not a module. Seventeen Node test files are wired into npm test.

Known gaps: the game page is a single-session interface with one browser save slot and a
linear five-objective journal, not a quest system; the earlier four-step tutorial remains in
the debug/save layer but the game page uses the journal; the creator is fixed authored
choices with no point-buy, reroll or in-game rebuild; landmark interiors are display-only
(no movement, collision, doors or loot) and the world map has no drawn atlas; actions and
events have no requirements or skill checks; travel events are stat-only scenes with no
choices or combat handoff; NPC relations and levels are stored but no dialogue/progression
rule reads them; jungle, mountains and wasteland still have only event templates; NPCs cannot
equip and carry no weapon; combat has no flee, enemy AI, hit chance or variance; personality
and behavior do not drive behaviour yet; body part status is structural only and no rule
injures, heals or equips it; the three-tier NPC model is only approximated by temp/named
buckets.

Suggested next step: deepen the game loop with a real quest or NPC dialogue, or give combat
flee/variance and enemy loot identity. Ask what to build next; do not add unrequested scope.
```
