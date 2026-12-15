# Modular Text-RPG Engine

**Repository:** <https://github.com/animefordaysXD/TestGame>

> **New AI session? Start with [HANDOFF.md](HANDOFF.md).** It summarizes the current
> state, architecture rules, tests, known limitations and next steps. For the intended
> play loop, read [GAMELOOP.md](GAMELOOP.md). For a per-module map and "where do I change
> this?" guide, use [MODULES.md](MODULES.md). For what the game is and why, read
> [DESIGN.md](DESIGN.md); unapproved ideas live in [IDEAS.md](IDEAS.md).

Current build: core v0.2, characters v0.7 with stats/skills/levels v1.0, main character v0.8,
creator v0.2, equipment v0.4, locations v0.5, map v0.3, town v1.3, named v0.1, dialogue v1.0,
trade v1.1, survival v1.1, populace v1.1, items v1.0, events v1.1, bestiary v1.1, taming v0.1,
loot v0.1, attraction v0.1, ambush v0.1, crime v0.1, factions v0.1, world v0.1, ledger v0.1, party v0.1, battle v0.1, summons v0.1,
progression v1.0, tutorial v0.1, game v0.1, actions v0.3, travel v0.2, combat v1.2,
encounters v0.1, save helper v0.1, local AI runtime v0.1 (a service layer, not a module),
npc cards + memory v0.3, aiConversation v0.1, optional API provider v0.1, capability/context/validator services v0.1, plus the read-only status viewer and the content editor
(`editor.html` — a tool, not a module, and never loaded by the game).

**Content snapshot (Dec 2026):** 22 map sites and 29 routes; 125 choice events; 27 items;
13 town quests plus item-turn-in quests; 9 bestiary mobs split into beasts and intelligent
races, with animal-scale ages and short mob personalities (loyal, stubborn, skittish and
similar) instead of people archetypes; faction standing, NPC schedules/relations and recruitable town companions; a playable
beast-taming slice whose traits affect trust, training and loyalty; range-based combat with weapon arts, creature anatomy, per-part armor,
survival modifiers, corpse attraction, ambush initiative, profession loot, localized healing,
death/incapacitation/capture, a crime-and-jail loop, weighted personalities, persistent schedules, faction incidents and independent faction/location standing, a persistent NPC ledger, staged travel choices, companion parties with formation and five-per-side tactical battles with formation previews, companion orders, battle items, retreat and surrender, a 2D ASCII world map with a dedicated travel popup, a focused single-column play screen with drawer popups for character, journal and chronicle, saved-NPC residences with a 20-name journal cap, multi-step companion recruitment with consideration periods and refusal cooldowns, event-driven achievements and unlockable player classes, non-combat taming, duration-based sleep with tavern caps, separate tools/consumables, capture/restraint and bounty handovers, authored named town residents (tavern owner, tavern maid, healer and mayor) with persistent world records outside the journal, individual recruitment gates, threat/violence/favor consequences, witness/report-gated knowledge, contextual quest generation, scheduled presence and off-screen activity, optional local AI, persistent NPC character cards and memory-aware AI conversation, automatic cards/memory on ordinary NPC saves, optional custom local models or OpenAI-compatible API endpoints, witnessed-event memory, gossip foundations and capability-tiered structured dialogue; 69 Node test files.

## Run

The page needs to be served over HTTP because the optional folder mirror uses the File
System Access API (Chrome/Edge), and `localStorage` can be blocked on `file://`.

From the repository root:

```sh
npm run serve
```

Then open <http://127.0.0.1:8765/>. The live status tree is at
<http://127.0.0.1:8765/status.html>, and the content editor is at
<http://127.0.0.1:8765/editor.html>.

On Windows, double-click **`play.bat`** instead. It checks for Node.js, starts the local
server in its own window if it is not already running, waits for port 8765, and opens the
game in the default browser. Keep the **TestGame Server** window open while playing; close it
to stop the server.

## Test

From the repository root:

```sh
npm test
```

The tests run in Node only. The disk-mirror test uses an in-memory mock of the File
System Access API; it does not prove the real browser folder picker works.

On Windows, if PowerShell blocks `npm.ps1`, use `npm.cmd test` or run the test files
directly with `node test/stats.test.cjs`, `node test/locations.test.cjs`, `node test/locations-disk.test.cjs`,
`node test/map.test.cjs`, `node test/ascii-map.test.cjs`, `node test/town.test.cjs`, `node test/town-named.test.cjs`, `node test/named-npc.test.cjs`,
`node test/dialogue.test.cjs`, `node test/trade.test.cjs`, `node test/survival.test.cjs`, `node test/populace.test.cjs`,
`node test/progression.test.cjs`, `node test/items.test.cjs`, `node test/bestiary.test.cjs`, `node test/remains.test.cjs`, `node test/memory.test.cjs`,
`node test/war.test.cjs`, `node test/events.test.cjs`,
`node test/characters.test.cjs`, `node test/anatomy.test.cjs`, `node test/health.test.cjs`, `node test/relations.test.cjs`,
`node test/main-character.test.cjs`, `node test/creator.test.cjs`,
`node test/tutorial.test.cjs`, `node test/game.test.cjs`, `node test/biome-events.test.cjs`,
`node test/actions.test.cjs`, `node test/equipment.test.cjs`,
`node test/travel.test.cjs`, `node test/combat.test.cjs`, `node test/combat-events.test.cjs`, `node test/combat-health.test.cjs`, `node test/combat-expansion.test.cjs`, `node test/taming.test.cjs`, `node test/encounters.test.cjs`,
`node test/loot.test.cjs`, `node test/attraction.test.cjs`, `node test/ambush.test.cjs`, `node test/healing.test.cjs`, `node test/defeat.test.cjs`, `node test/crime.test.cjs`, `node test/living-world.test.cjs`, `node test/personality-dialogue.test.cjs`, `node test/schedules.test.cjs`, `node test/incidents.test.cjs`, `node test/factions.test.cjs`, `node test/interaction.test.cjs`, `node test/ledger-party.test.cjs`, `node test/travel-summons.test.cjs`, `node test/battle.test.cjs`,
`node test/map.test.cjs`, `node test/save.test.cjs`, `node test/npc-ai.test.cjs`, `node test/npc-cards.test.cjs`, `node test/npc-memory.test.cjs`, `node test/ai-conversation.test.cjs`, `node test/npc-save-integration.test.cjs`, `node test/api-runtime.test.cjs`, `node test/custom-models.test.cjs`, `node test/npc-phase5.test.cjs`, `node test/npc-temp-memory.test.cjs`, `node test/npc-acceptance.test.cjs`, and `node test/editor.test.cjs`.

## Layout

- `engine.js` — core (unchanged v0.2)
- `characters/` — NPC generator, shared stats/skills/levels (`statsData.js` + `stats.js`), body data/helper, character creator, main character storage
- `equipment/` — armor and weapon catalogue, weapon/armor types, rarity tiers, main-character inventory (equip/unequip/destroy)
- `combat/` — duels with weapons, STR gating, armor piercing, trained weapon skills and battle items
- `war/` — independent squad-battle simulator (formations, morale, volleys, charges, auto-resolve)
- `war.html` — standalone ASCII command demo for the war module
- `locations/` — procedural locations with hostility and levels, linked into a travel graph
- `encounters/` — hostility-driven hostile spawns on visit and hostility-scaled loot on a win
- `map/` — static world map with authored sites and routes, plus procedural landmark interiors
- `bestiary/` — wild wolf and goblin spawn tables, kill XP/loot for the Whispering Wood farming loop
- `loot/` — profession, level and named-NPC corpse loot profiles
- `attraction/` — corpse typing, creature attraction profiles and investigators
- `ambush/` — per-creature ambush chance, awareness, counter-ambush and opening initiative
- `crime/` — criminal classification, witnesses, reporting, sentences, fines, jail and labour
- `factions/` — faction definitions, memberships, hidden affiliations, faction/location standing and hostile arrivals
- `named/` - persistent named-resident world records, individual recruitment, consequences, knowledge/memory, contextual quests and off-screen activity
- `world/` - periodic corpse encounters, persistent named-NPC schedules and autonomous faction incidents
- `ledger/` - saved NPC records, rival/trade/rescue recognition and ledger view
- `party/` - companion recruitment, dismissal, party roster and front/back formation
- `battle/` - tactical multi-unit battles, row distances, speed order and AI turns
- `summons/` - dormant pet/summon foundation, not used by current combat
- `items/` — stackable consumables (bandages, draughts, bombs) and crafting materials with counts
- `events/` — choice events with requirements, checks, flags, cooldowns and consequences
- `progression/` — XP awards for kills and quests, rank multipliers and level-up points
- `town/` — Greywatch venues: tavern, guild, backstreets, Kaldra's Forge and the market
- `dialogue/` — weighted, personality-driven conversation voices, topics and relation reactions
- `trade/` — procedural merchant stock, buying gear/supplies/consumables and selling carried goods
- `survival/` — hunger, thirst, fatigue, rations and waterskins
- `populace/` — procedural villagers, pilgrims, hunters and outlaws at the playable locations
- `tutorial/` — persistent opening checklist and its labels/hints
- `game/` — journal objectives, site blurbs and exploration/combat progress for the game page
- `locations/events/` — per-biome event JSON (working events and copy/paste templates)
- `actions/` — area actions with costs/outcomes, optional biome overrides and the forest hunting set
- `travel/` — route-based journeys with 5-minute interruption checks and pause/resume
- `save/` — seed + baseline + changes save files, JSON export/import and legacy migration
- `npc/` — local AI runtime (service), card/memory managers, `npc` card+memory module and `aiConversation` module; vendored WebLLM
- `editor/` — content editor core and schemas (no state, not loaded by the game)
- `editor.html` — form editor for biome events, travel, equipment, items, stats/ranks, town venues/NPCs (including named-resident profiles), bestiary, progression, combat, war units/abilities and map content
- `mindmap.html` — interactive visual mindmap of every module/service/tool, its features and its interaction links
- `debug.html` — developer-facing all-panels sandbox (linked from the game header)
- `Locations/` — JSON mirror folder (written after connecting it in the page)
- `status.html` — read-only node-tree viewer for the current game state
- `ROADMAP.md` — full-game phase plan, content quotas, risks and release gates
- `docs/roadmap.jpg` — illustrated roadmap poster (`docs/roadmap.html` is a viewer; `docs/roadmap.svg` is the editable source)
- `docs/war-command-concept.jpg` — war command-screen concept (`docs/war-command-concept.svg`)
- `DESIGN.md` — what the game is and why: vision, pillars, decisions, roadmap
- `IDEAS.md` — running idea list; decisions graduate to `DESIGN.md`
- `ENGINE_SPEC.md` — current engine contract and event catalog
- `MODULES.md` — living per-module handbook: role, code map, events, adjustment guide
- `HANDOFF.md` — session handoff and continuation notes

## Status tree

Open `/status.html` for an interactive node tree of the current session. It reads the
same `localStorage` slot (`save1`) as the game and shows:

- the world clock, seed and event-log size;
- every module and its live state slice: NPCs with personality archetypes, traits, behavior
  profiles, stats and ten-part bodies, the
  main character with Current/Max HP, armor, skills, hidden stats, level and starting build, the
  creator's last build, the equipment inventory, the
  current combat and its log, locations with their routes and the current marker, the static
  map's site keys, landmarks and generated interiors, the tutorial checklist, the game
  journal and exploration record, the five
  loaded actions plus the last resolution, and the current journey with its distance,
  checks and last interruption;
- content data counts and the enabled/total events in each biome file;
- the event catalog and the Node test files.

The page is a viewer only: it does not register modules, change the save or touch game
logic. Nodes expand/collapse on click, the canvas can be dragged, and the toolbar has
zoom, fit-width, copy-as-text and SVG download. Use **Load state JSON** to inspect a saved
engine state (not a v1 seed + changes save file), or **Reload save** after saving in the game.
Folder connections are runtime-only and are not stored in the save, so the tree cannot show
them.

## Save files

- **Quick save** / **Quick load** still use the browser's `localStorage` slot `save1`. This is
  the fast in-session path and what `status.html` reads.
- **Export save file** downloads a `.json` file. **Import save file** loads one back.
- A save file stores the world seed, the baseline engine options (`startDate`, `tickMinutes`)
  and the changes made since a fresh world. Import rebuilds the baseline and applies the
  changes, so the file does not need to be a full state dump.
- Legacy full-state saves are migrated to the new format on import. Newer format versions are
  refused with a clear message.
- Save files are untrusted input: prototype-pollution paths and paths outside the engine state
  are rejected.
- Modules are registered in one `buildEngine(opts)` factory in `index.html`, used by both the
  live page and the save baseline. **A new module must be added there** or saves will not
  rebuild it.
- The full format, API, migration and limits are in `save/README.md`.

## The game

- The page opens on the character creator. Choose a background, origin and focus, then press
  **Enter the Greyreach**.
- The first save loads the static map and places the character in **Greywatch Village**.
  The starting kit is already in the **Inventory**.
- The HUD shows the date/time, current location, level/rank, HP, STR, DEX, Armor, gold and
  the current journal objective. The left panel holds the portrait, character sheet,
  survival needs and inventory; the right panel holds quests, journal, roads and known
  places; the chronicle runs full-width along the bottom.
- **People here** lists residents currently present at the site. Ordinary locals can be
  **Kept** into the journal/card/ledger/residence systems; named residents cannot. Named
  residents have **Converse**, **Trade**, **Ask to join** and **Attack**, with individual
  recruitment gates and persistent world consequences. [GAMELOOP.md](GAMELOOP.md) describes
  the intended loop.
- **Converse** opens a personality-driven dialogue overlay. Voices and lines change with the
  NPC's personality and relation; named residents add authored topics, quest hints and
  status-dependent reactions.
- **Trade** opens a merchant overlay with procedural gear, trail supplies, consumables, buying
  and selling.
- **Survival** bars track hunger, thirst and fatigue. Eat and Drink consume rations/water;
  time drains them, and zero hunger/thirst causes damage.
- **Look around** re-rolls the current location's biome events and encounter roll. Hostiles
  appear under **Threats**; press **Fight** to open the duel overlay. Victory awards XP and
  can drop gold, materials or gear.
- **Roads from here** lets you travel along authored routes. Journeys run in five-minute
  checks and pause on travel events; Continue resumes and Turn back abandons the trip.
- The scene panel draws the **Greywatch ASCII map** whenever you are at one of its places.
  Click a `[place]` token to quick travel along a direct road; the current place is `[@]`.
  Distant points are dimmed and explain that you need to go via a road.
- **Events** interrupt location visits, actions and won fights with choices, requirements and checks. The first batch has 125 events. Results apply
  health, item, gold and reputation changes; flags and cooldowns persist in the save.
- **Actions** are the local area actions. The forest swaps in its own hunting/foraging set
  (scout the wood, forage, rest under the trees, hunt); time and costs advance the clock.
- **Ten playable locations** have authored content: Greywatch Village, Old Stone Road, the
  Whispering Wood, Blackfen Marsh, the Quiet Chapel, Greywatch Docks, the Wanderer's Camp,
  the Old Watchtower, Reedwater Ford and the Salt Mine. The castle, coast, hills and further
  wilds remain travel destinations for later.
- The journal is a five-objective opening arc: reach the village, take an action, follow the
  old road, defeat a hostile, and return to The Broken Wheel. Progress is saved.
- **Save** stores one browser save slot; **New game** returns to the creator. The landing
  page can continue a saved game or import a JSON save file.
- `debug.html` keeps the old all-panels sandbox and every raw control.

## Levels, ranks and skills

Kills award `max(1, enemyLevel - playerLevel) × raceBaseXp × rankMultiplier`, so tougher
creatures are worth more and a high-rank killer learns less from a weak one. Power ranks run
**F** (1-10) through **E, D, C, B, A** to **S** (61+), with XP multipliers falling from 1.0
to 0.1. Levels grant three manual stat points (Armor cannot be bought); the character panel
shows the XP bar, rank badge and spend buttons.

Character skill values drive combat moves: Power Strike and Shield Bash for swords/shields,
Aimed Shot for bows and Spear Thrust for spears. Untrained skills report why they are
unavailable. Stackable items (bandages, healing draughts, fire bombs, wolf pelts, goblin ears)
live in the **Items** list; healing items work outside combat and battle items can be spent
from the duel's **Items** move.

## NPC memory

Every generated character carries a `memory` block: interaction history, counters for talks,
topics, trades, wins/losses and relation changes, plus the player's name and last relation.
Saving a wild NPC promotes it to Named NPC and mirrors its JSON; connecting the `characters`
folder also writes `<id>.memory.json` and rewrites that file after later interactions. Folder
access is browser-only; the memory itself is always part of the save.

AI conversation memories for unnamed/temporary NPCs are cached in localStorage under
`npc_temp_memories_v1:<seed>` and erased when the NPC is cleared or the player leaves the
area. Keeping the NPC promotes the local memory into the normal save. AI exchanges also spend
the shared per-NPC social patience and apply bounded relation changes.


## Local AI and optional providers (Phases 1 & 4)

The HUD **AI** button opens the provider panel. **Local WebLLM** probes WebGPU and lists
catalogue models (3B / 1.5B / 1B / 360M) with the ones already downloaded on this device
first. You choose a model explicitly; there is no automatic model selection, and a
"downloaded only" filter is available. Weights download/cache once and inference runs in a
Web Worker. You can also define your own WebLLM model (model id, model URL, model library URL)
or switch to an **OpenAI-compatible API** endpoint with a base URL, model and optional key.
API mode is explicitly chosen and warns that prompts, cards and memory context are sent to
that server; it is not offline. There is no automatic fallback between providers. The API key
is memory-only unless "Remember the key" is checked and is never in game saves or status
snapshots.

**Using Ollama or LM Studio:** press **Detect local model servers**. The panel probes common
local ports, lists the models exposed by `/v1/models`, and fills the detected-model dropdown.
Pick your model (for example `qwen3.5:4b-q4_K_M`), press **Connect API**, and the game uses
your local server. GGUF/Ollama models cannot be loaded by WebLLM directly. For Qwen reasoning
models, leave **Disable model thinking/reasoning** checked so the visible reply is not replaced
by an empty hidden reasoning stream.

You can also designate any folder under **Use model folders on this PC**. The bundled local
server scans the path for Ollama manifests, `.gguf` files, and MLC model folders. The folder
picker is generic, so it is not tied to one machine's links or ports. Ollama/GGUF models are
used through the local API; MLC folders are served back to WebLLM. Folder scanning requires
the bundled server (`npm run serve`). If the game is opened from `file://` or another host,
set **Local server URL** to `http://127.0.0.1:8765`; the folder endpoints allow CORS. A
`NetworkError` means the server is not running or the URL is wrong.

The People panel's **Converse** action uses AI first when a provider and card are ready, and
falls back to deterministic dialogue when AI is unavailable or a reply fails. The AI
conversation panel also has a **Standard dialogue** button. Meaningful AI exchanges spend the
same per-NPC daily social patience as deterministic dialogue and apply bounded relation,
reputation and faction consequences through the normal engine events; ordinary exchanges do
not change relationship values.

The deterministic game and dialogue work exactly as before if AI is unavailable. **First
local launch needs internet for weights**; after caching, local reload/generation works
offline if the page shell is available. See [npc/README.md](npc/README.md).


## NPC character cards and memory (Phases 2–5)

The HUD **Cards** button opens persistent character cards. Choose an existing NPC and the
loaded model writes an interpretation of their personality, speech, values, motives and
behavior rules; **Create basic card (no AI)** works without a model. The card clearly separates
game facts (name, role, level, relation, location, faction, established traits/behavior,
history) from model interpretation (`llm_inferred`) and your edits (`user`). Facts are read-only
and are refreshed from the game, so a model can never overwrite lore, relations, quests or
inventory. Cards are keyed by the NPC id, saved inside the normal game save, and survive
reloads. You can edit the inference fields, export a card as JSON, delete it without touching
the NPC, and open **Converse AI** from the selected card. Named residents are excluded from
the card picker and the 20-slot journal; their identities live in the named world record.

**Converse AI** is a separate module (`aiConversation`) and panel. It keeps a short-term
card-aware conversation, retrieves this NPC's relevant memories into the prompt, and lets the
model answer in character. It is a sandbox, not the game's deterministic dialogue path yet.
Meaningful interactions (threats, promises, help, insults, identity, trade) are classified
locally. Importance 6+ events are remembered automatically; smaller ones can be stored with
**Remember last exchange**, which may ask the model for a validated proposal. Memory records are
per NPC, numbered, source-tagged and saved with the game. Higher-importance memories persist,
low-importance ones are compacted, and one NPC never automatically knows another NPC's memory.

**Keeping a temporary NPC** is now automatic: the People panel has a **Keep** action that
records them in the ledger and saves them. A basic card and memory record are created from
game facts, existing interactions are imported, and repeated saves update rather than
duplicate. Model enrichment remains an explicit Cards action. See
[npc/README.md](npc/README.md).

**Stronger models get more freedom, not more authority.** The provider/model has a capability
profile (`basic`, `standard`, `advanced`): advanced models receive more history/memories and
may return structured JSON with dialogue, emotion, evidenced claims and memory/action
proposals. The validator drops unsupported claims/proposals and rejects state-changing action
fields; the engine still owns every fact and relationship. Basic models keep short plain-text
replies. Conversation messages show the validated emotion, and the memory panel shows mood and
summary status.

**Witnessed events and gossip:** NPCs present at a witnessed crime or world incident store a
`witnessed` memory only if the engine lists them as witnesses/participants. `shareMemory` can
relay one episode to another NPC as a lower-confidence rumor/faction report with
`sharedFrom`/`viaNpcId`; there is no automatic world-wide knowledge. Memory summaries can be
rebuilt deterministically or rewritten by an advanced model, and are marked stale when new
events arrive.


## The starting town

Greywatch is a hub of authored venues connected to the village. Its four named residents
are the tavern owner (**Mara Vell**), the tavern maid (**Tansy Reed**), the healer
(**Sera Holt**) and the mayor (**Edric Vane**). Each has an authored background, personality
traits, behavior, schedule, faction membership, dialogue topics and a relation value. They
are persistent world identities, not journal entries: they keep their own memories,
knowledge, recruitment requirements, consequences, contextual quests and off-screen routines.
The mayor's schedule moves him between the square, market and tavern; death, violence and
broken promises persist in the world record.

- **The Broken Wheel** (tavern) — **Talk** to Mara Vell, Tansy Reed and Pip. Mara offers the
  **A Purse for Bandits** quest, rents a room for **10 gold**, and the rented room adds a
  **Sleep until morning** service. Tansy offers **A Tonic for Sera**, which carries a message
  to the chapel. Quest accept and turn-in happen here.
- **Greywatch Square** — Mayor Edric Vane holds court beside the well and offers **The Market
  Levy**, an errand to Mira in the market.
- **The Quiet Chapel** — Sera Holt heals wounds, restores blood and lost parts, and answers
  the tonic and healer topics used by the tavern errand.
- **The Hunter's Guild** — Garrick Thorne offers **The Hunter's Trial** (cull two beasts in
  Whispering Wood) and gives directions to Nell for the backstreets errand.
- **Greywatch Backstreets** — Nell has the **A Word with Garrick** errand and a
  **Look for trouble** service. It clears the previous backstreet spawns, then spawns one to
  three weak bandits (level 1-2) as regular Temporary Spawn. They appear under **Threats**
  and count toward the bandit bounty.
- **Kaldra's Forge** (blacksmith) — Kaldra Ironhand buys wolf pelts and goblin ears for
  **Goblin Iron**, and sells weapons through the trade overlay.
- **Greywatch Market** — Mira Vale offers **Pelts for the Market**, stocks consumables and
  trade goods, and points the way to Halvard on the Old Stone Road.

Gold is a character currency, shown in the HUD and starting at 25. Earn it from quests and
kills; spend it at the tavern, the forge and the market.

Quests are data in `town/data.js`. Accepting, progress (`kill` / `visit` / `talk`) and
turn-in are tracked in the `town` slice, shown in the right-hand **Quests** panel and at the
venue. The **Town** panel appears whenever the current site is a venue. Caravan escort work
starts with Halvard's **Scout the Caravan Road**.

## War sandbox

`war.html` is a standalone squad-battle page, separate from the main character game. It starts
with the Battle of the Old Stone Road: two lines of infantry, archers, battle mages and cavalry
on a 64×24 ASCII grid. Select a friendly squad, then **Advance**, **Hold**, **Charge**,
**Volley** or **Fall back**; click ground to order an advance to that point. Army abilities
include **Battle Magic**, **War Cry**, **Shield Wall** and **Rally**, with cooldowns and buffs.
**Advance 5s**, **Auto play** and **Auto-resolve** run the same deterministic rules. The `war/`
module depends on no other game module and exposes its own `war:*` events.

## Duels

Pressing **Fight** on a hostile opens the duel **in the current page** as a full-screen
overlay; no new tab or popup is involved. The overlay runs the same combat module as the
rest of the game:

- **Attack** — STR plus weapon damage, with passive DEX crit/dodge.
- **Skills** — trained weapon moves with STR/dex scaling and cooldowns: Power Strike and
  Shield Bash (swords/shields), Aimed Shot (bows), Spear Thrust (spears).
- **Dodge** — deliberate stance; a successful roll avoids the next attack. Chance scales
  with DEX.
- **Block** — braces; armor reduction doubles for the next attack.
- **Wait** — passes the turn. Always available, even when a lost limb disables other moves.
- **Items** — spends a carried battle item from the combat snapshot (bandage, healing
  draught, fire bomb). Counts are mirrored back to the items module.

Keys 1–9 trigger the moves. A lost arm falls back to the surviving arm for one-handed
attacks; two-handed weapons need both. Damage is applied to the real character and NPC
immediately, so the journal, threats and encounter loot all react as soon as the duel ends.
**Continue** closes the overlay and returns to the scene.

## People, trade and survival

- **People here** merges authored venue NPCs with procedurally spawned locals. Wilderness
  NPCs can be attacked; town NPCs can be talked to and traded with.
- Dialogue voices come from the NPC's personality (30 archetypes) with behavior fallback
  rules. Lines are weighted per topic; relation adds a hostile/unfriendly/neutral/friendly/
  devoted closing tone. Town NPCs use authored topics and a fixed voice.
- Trading uses a procedural stock scaled by NPC level: gear from the equipment catalogue
  plus trail rations and waterskin refills. Sell carried gear for half its base value.
- Survival needs decay with game time. Eat/Drink use supplies; Rest restores fatigue; a
  tavern sleep restores HP/fatigue and advances a day. Zero hunger or thirst deals damage.
- Population tables fill Greywatch Village, Old Stone Road and Whispering Wood with roles,
  levels and starting relations. They are cleared when you leave, then re-rolled.

## Character creator

- The Main character panel has **Background**, **Origin** and **Focus** selects. Each option
  adds starting stat changes, skill training and equipment from `characters/creatorData.js`.
  On the first visit this panel is the landing screen.
- A live preview shows the resulting spendable stats, skill tiers and starting kit. Humans
  begin at 5 in every spendable stat, so each positive and negative choice matters.
- The first **Create character** save uses the build: the creator fires
  `mainCharacter:create`, grants each item through `equipment:add`, and leaves the normal
  auto-equip and armor bridge to run. Later **Save profile** calls keep the current stats,
  equipment and build.
- The creator data is editable in `editor.html` (settings, backgrounds, origins, focuses).

## Main character

- Enter a name, choose a gender, set an age, and pick an image for the profile picture.
- **Create character** (first save) or **Save profile** stores the character in the game
  state (and therefore in the normal Save/Load slot).
- Uploaded images are centre-cropped to a square, resized to 256 px, and stored as a
  WebP/PNG data URL. If no image is picked, an initials avatar is generated as SVG.
- **Connect mainChar folder** writes `characters/mainChar/main.json` and a viewable
  `profile.webp`/`.png`/`.svg` file. Later saves rewrite both. Folder access needs
  Chrome or Edge.
- The main character and every NPC share the same stats, skills and level model from
  `characters/statsData.js`, with the rules in `characters/stats.js`. There are seven
  spendable stats: **HP**, **STR**, **DEX**, **INT**, **CUN**, **CHA** and **WIL**.
  Damage uses STR; DEX scales crit, dodge and turn order; INT drives magic and future
  dialogue/AI; CUN is intrigue; CHA is leadership; WIL is reserved for mental resistance.
- **Armor** and **Max HP** are derived, never spent:
  `maxHp = race.baseHp + hp × 10` and `armor = race.baseArmor + equippedArmor`.
  Humans have 100 base HP and 0 base armor; races live in `races` so future races can
  carry innate armor.
- Every character also has `hiddenStats` (`reputation`, `hiddenReputation`, and NPC-only
  `corruption`) and six 0-100 `skills` (`swords`, `shield`, `spears`, `bow`, `farming`,
  `stewardship`). Skills are shown as tiers: Unknown, Unskilled, Capable, Skilled, Very
  Skilled, Master and Legend. Gains use a diminishing-returns curve, so high skills are
  much harder to raise.
- Levels grant 3 points each. Generated NPCs spend `(level - 1) × 3` through a
  data-driven archetype (`bandit`, `knight`, `scheming_lord`, `peasant`); Armor is never
  allocated. The main-character panel shows the seven spendable stats, derived Max HP and
  Armor, and the skill tiers. NPC cards show the same stat line.
- Location events, resolved area actions and travel interruptions can change the seven
  spendable stats or Current HP; the values are saved with the character. Current HP is
  clamped to Max HP, and Max HP and Armor are recalculated, so effects on derived stats are
  ignored. Armor comes from the equipment mirror. The main-character panel shows the spendable
  grid, Max HP/Armor and the skill tiers; each NPC card shows a compact stat line.
- Every character, including the main character, has a ten-part humanoid body: head,
  torso, left/right leg, left/right arm, left/right hand and left/right foot. The parts,
  their side/parent links and the vital flags live in `characters/bodyData.js`; the shared
  builder/normaliser is `characters/body.js`. Each part stores a status that starts at
  `"intact"`. The main-character panel shows a Body grid and NPC cards show a compact body
  line; no injury, combat or healing rule reads part status yet. Equipment targets the
  part keys, so armor and injuries stay independent. Old saves gain a
  complete body on load, and saved statuses survive.
- The main character is separate from the generated NPCs in Named NPC / Temporary Spawn.
  Each NPC rolls one of 30 named personality archetypes. The archetype supplies five traits
  and an eight-axis behavior profile (`aggression`, `caution`, `sociability`, `honesty`,
  `generosity`, `loyalty`, `curiosity`, `ambition`, each 0-100). The card shows the
  personality name; hover the trait line to see the behavior values. No AI reads the
  profile yet — it is the foundation for future dialogue, NPC events and combat behavior.
- Every NPC also has a level and a relation to the player (-100..100). Relation bands are
  hostile (≤ -31), unfriendly (-30..0), ambivalent (1..20), accepting (21..40), friendly
  (41..60) and a type-specific 61+ label such as Loving or Protective. New NPCs start
  neutral at level 1. `setRelation`/`adjustRelation` and `levelFor` are ready for future
  dialogue and progression; encounters use them today.

## Combat

- Each Temporary Spawn and Named NPC card has a **Fight** button. Save a main character
  first.
- The quicker combatant moves first (equal DEX favours the player). **Attack** deals STR
  damage plus the equipped weapon's damage; a surviving enemy immediately counterattacks.
- A weapon only works when the attacker's STR meets its requirement. A too-heavy weapon
  adds no damage and no armor piercing, and the log says so.
- DEX above the baseline of 5 adds crit chance and dodge chance as a scaling factor, never
  a flat damage bonus. A starting human sits at the baseline and has neither.
- Armor reduces every hit. A weapon's armor piercing ignores part of it. **Defend** braces
  for the next attack and doubles the armor reduction; with no armor it blocks nothing.
- `combat:damage` lowers the real main/NPC Current HP; a dodge emits `combat:dodged` with
  no damage. 0 HP ends the duel. A lethal player hit skips the enemy counterattack.
- The enemy always attacks in this version. There is no flee or damage variance yet.
- Tuning lives in `combat/data.js`; the turn flow and events are documented in
  `combat/README.md` and `ENGINE_SPEC.md`.

## Equipment

- **Find armor** and **Find weapon** add random items from `equipment/data.js`. Equipment
  has five rarity ranks (Common, Uncommon, Rare, Legendary and Unique) and item types:
  weapons are swords, spears, axes or maces; armor is cloth, leather, mail, plate or scale.
  Higher ranks have better stat bands.
- Armor items target body parts (`head`, `torso`, arms, hands, legs, feet) and can cover
  more than one part. Several items can be worn at once when their parts do not overlap.
  Equipping an overlapping item replaces the conflicting items whole; total armor is the
  sum of all worn armor.
- Weapons fill one weapon slot. They add `damage` and `armorPiercing` (a percentage of the
  target's armor) and can only be equipped when the character's Strength meets the
  weapon's requirement. The panel shows the slot and warns when a weapon is too heavy.
- Armor is written into the main character's Armor stat and used by every incoming hit;
  Defend doubles the reduction. **Unequip all** clears the loadout, and **Destroy**
  permanently removes an item.
- Scavenging can also award equipment through an action outcome.
- The catalogue, type lists and rarity bands live in `equipment/data.js`. Only the main
  character can equip in this version; NPCs still have armor 0 and no weapon.
- `equipment:add` accepts `{ kind, rarity, weaponType, armorType }` filters and
  `equipment:remove` destroys an item, so future events and mobs can generate or destroy
  loot.
- See `equipment/README.md`.

## Locations module

- **Load static map** charts the authored world from `map/data.js`: every game gets the
  same sites and routes. See the static map below.
- Every location has `weather`, `biome`, `hostility` (integer 1-100; 50 is neutral, higher
  is more dangerous), `level`, and bidirectional `connections[]`. A connection stores the
  neighbour id and a distance in leagues (1-5). A biome's `levelRange` sets a generated
  location's level; hostility sets event and encounter risk.
- **Visit** sets the current location and rolls every enabled event for its biome plus a
  hostility-scaled encounter. It is only available for the current location or a direct
  route from it; reach other places by choosing Travel in the Actions panel.
- **JSON** downloads one location as a JSON file.
- **Connect Locations folder** writes `Locations/<map seed>/seed.json` and one
  `loc_XXXX.json` per location. Reconnecting imports unknown hand-edited `loc_*.json`
  files from the current seed folder. The game state remains the source of truth.
- Content tables (biomes, weather, names, hostility ranges, route tuning) live in
  `locations/data.js`. Generation order, graph repair and extra attributes live in
  `locations/locations.js`.

## Static map

- The world lives in `map/data.js`: fourteen authored sites (the tavern, castle, shack,
  guild, backstreets plus nine wild sites) and sixteen authored routes. Every game loads the
  same map; there is no random location count.
- **Load static map** is idempotent. It charts the sites once, then installs the authored
  routes; pressing it again reports that the map is already loaded and creates nothing.
- `map` is a separate module. It never creates locations directly; it sends
  `location:add` for the fixed sites and `location:link` for each authored route, then
  emits `map:generated`.
- Landmarks use the synthetic `Landmark` biome, so visiting one does not roll biome events.
  They are linked into the travel graph like any other location.
- The tavern, castle and shack declare an interior preset. The first visit generates a
  room-and-corridor tile grid with the seeded RNG, stores it in the save and shows it under
  the Locations panel. Later visits reuse the same layout.
- `map/ascii.js` holds the authored **Greywatch ASCII drawing**: a monospace grid, six
  place tokens (`[C] [V] [T] [H] [B] [R]`), labels and a legend. `map.asciiMap()` pads the
  rows, resolves each point to its location id and returns the data the game UI turns into
  clickable quick-travel buttons.
- Full content guide and terrain algorithm: `map/README.md`.

## Biome events

- Each biome has `locations/events/<biomeKey>/events.json`.
- Every enabled event rolls its own `chancePercent` (0-100) on a visit. Multiple events
  can trigger on the same visit.
- `hostilityModifier` (-1..1) shifts an event's chance as the location gets more dangerous:
  `baseChance × clamp(1 + modifier × ((hostility - 50) / 50), 0, 5)`. Positive makes a bad
  event likelier in dangerous places; negative makes a helpful event fade; 0 ignores
  hostility.
- `enabled: false` marks a copy/paste template; change it to `true` and edit the text.
- Several biome files include working examples: tundra **Snowfall**, forest **Wolf Pack**,
  grassland **Wild Berries**, hills **Old Cairn**, coast **Washed-Up Crate**, desert
  **Heat Haze** and swamp **Miasma**. Each uses `hostilityModifier` to swing with danger.
- Effects support the spendable stats (`hp`, `str`, `dex`, `int`, `cun`, `cha`, `wil`) and
  the `hpCurrent` resource; unknown stats are kept in the event data for future modules.
  Armor and Max HP are derived and cannot be changed here.
- Use **Reload biome events** after editing a JSON file, or refresh the page. Event
  loading uses `fetch`, so serve the project over HTTP.
- Full schema and a copy/paste template: `locations/events/README.md`.

## Encounters

- Visiting a location also rolls an encounter. Higher hostility means a higher chance, more
  enemies, a lower relation and a higher enemy level; safe places rarely or never spawn a
  hostile NPC.
- Encounter enemies appear in Temporary Spawn like normal NPCs and are cleared when the
  next location is visited. Ordinary spawns are not cleared.
- Winning a fight against an encounter enemy rolls loot. Higher hostility raises the drop
  chance and the gear rarity (common up to unique). Loot is added through the normal
  equipment flow, so it appears in the Equipment panel.
- Losing, or fighting an ordinary NPC, awards no encounter loot.
- Tuning lives in `encounters/data.js`: spawn bands, enemy relation/level curve, drop chance
  and loot rarity bands.

## Area actions

- Visiting a location loads five actions in the **Actions** panel.
- The default actions are Scout, Scavenge, Rest, Hunt and Travel. Each has a time cost,
  stat costs and one weighted outcome; the last resolution is shown in the panel.
- Choosing an action emits `action:chosen` then `action:resolved`. The main-character
  module applies the effects, equipment can award an item, and the UI advances the clock
  by the action's `timeMinutes`.
- **Travel** shows a destination dropdown of direct routes only, with each route's biome,
  distance and journey time. A destination is required; choosing it costs Current HP and
  starts a timed journey. The route distance sets the journey time
  (`distance * 15` minutes). Arrival visits the destination through the locations module,
  reloads its actions and rolls its biome events.
- Edit `actions/data.js` to change the default list, outcomes or add a biome-specific
  list under `biomes.<biomeKey>`.
- See `actions/README.md` for the full action shape and override example.

## Travel

- Travel follows a direct route from the current location. The panel shows the route, its
  distance in leagues and the countdown.
- A journey spends its route time in 5-minute checks. Route time is
  `distance * 15` minutes, supplied by the travel graph; the Travel action's own
  `timeMinutes` is only a fallback. The clock advances once per check; the panel shows
  elapsed time and how many checks have run.
- After each check the journey rolls for an interruption. The chance is 6-10% per check
  depending on the destination biome, with an 8% fallback in `travel/data.js`.
- An interruption pauses the journey and applies its stat effects. Read the event, then
  press **Continue travel** to resume the remaining checks.
- A journey can be abandoned with **Cancel journey**. Time, Current HP and effects already
  spent are not refunded.
- On arrival, the locations module visits the destination and rolls its biome events as
  usual. The travel event catalogue is separate from biome events.
- Tune checks, chances, event text and effects in `travel/data.js`; tune route distance
  and the league-to-minute rate in `locations/data.js`. See `travel/README.md`.

## Content editor

`editor.html` is a form-based editor for the content files. It is a tool, not a game
module: it owns no state, emits no events and is not registered in `buildEngine`.

- Run `npm run serve`, then open <http://127.0.0.1:8765/editor.html>.
- It edits biome events, travel events and tuning, equipment items (armor, weapons, types,
  rarity tiers) and settings, area actions and outcomes, character names/traits/ages,
  relation bands/types and levels, locations (biomes, hostility bands, level ranges, travel
  graph) and encounters (spawn bands, enemy relation/level, loot rarity bands).
- Town NPCs expose the named-resident fields: background, age, race, level, stat archetype,
  occupation, personality id/name, traits and behavior axes. The preview reports venue
  placement, schedule/topic counts and quest hooks so a resident is not left unreachable.
- The **Named** editor covers persistent importance/authority/courage, obligations, goals,
  recruitment requirements, per-NPC off-screen activities and contextual quest templates
  (objectives, rewards, conditions, cooldowns and expiry).
- **Open game folder** (Chrome/Edge) writes changes straight into the files. Without a
  folder, **Save changes** downloads each changed file; downloads flatten the path
  (`travel/data.js` becomes `travel-data.js`), so put the file back at its real path.
- The data files it writes are strict JSON inside their `window.X = { ... };` wrapper,
  with the header comment preserved. Unknown fields are kept, so fields the form does not
  show survive a save. Files using older JavaScript syntax can be opened, but saving them
  rewrites the object as strict JSON and warns that comments inside it are lost.
- Nothing is saved until it passes validation; the page lists errors and warnings.
- Read-only references (`characters/statsData.js`, `characters/bodyData.js`,
  `combat/data.js`) supply stat names, body parts and the armor multiplier. Armor items
  pick their body parts with a multi-select.
- The editor does not yet edit the definitions in `CharacterData.behaviorAxes` /
  `CharacterData.personalities`; town NPCs can select those shared values. It also cannot
  add a new biome: `editor/schemas.js` hardcodes the same biome order as
  `locations/data.js`.
- Full usage, file formats and how to add a content type: `editor/README.md`.
