# The Greyreach — Full Game Roadmap

**Visual:** [roadmap.html](docs/roadmap.html) · [roadmap.jpg](docs/roadmap.jpg) · [roadmap.svg](docs/roadmap.svg)

**Status:** living plan. `DESIGN.md` is the product source of truth; this file is the delivery
order. Dates are intentionally relative: phases are gated by exit criteria, not calendars.

**Current state (Dec 2026):** a working engine, a playable Greywatch loop, character creation,
levels/ranks, items, bestiary farming, NPC memory, a content editor, and a standalone squad
battle module. The recent passes added creature anatomy and body-part health, corpse loot and
harvesting, profession loot, localized healing, defeat/capture/death states, a crime-and-jail
loop, weighted NPC personalities, persistent schedules, corpse-triggered encounters, faction
incidents, public/hidden faction standing, staged travel choices, an NPC ledger with Rival
recognition, recruitable companions with front/back formation, and five-per-side tactical
battles. Greywatch now has authored named residents (tavern owner, tavern maid, healer and
mayor) with persistent world records, individual recruitment gates, consequences, memories,
knowledge boundaries, contextual quests, scheduled presence and off-screen activity. Named
residents stay outside the journal, cards, ledger and residences. Beast taming
has a playable first slice; see `BEAST_TAMING.md`. The current focus is density, companion
equipment, battle UI polish and deeper faction/world simulation.

---

## Product target

A single-player, text-first medieval sandbox RPG:

- **One character**, one persistent world, one save.
- **A living region**, not a linear campaign: Greywatch, the Old Stone Road, the Whispering
  Wood, Blackfen Marsh, the castle and the coast.
- **Three scales of conflict:** personal duels, squad battles, and eventually campaigns.
- **Choices with teeth:** time, supplies, reputation, injury, coin and morale.
- **Moddable content:** data files + editor, no build step.
- **Pure-code presentation first**, optional richer renderers later.

---

## Roadmap at a glance

| Phase | Name | Goal | Status |
|---|---|---|---|
| 0 | Foundation | Engine, modules, save, editor, tests | Done |
| 1 | War Playable | Click units, issue orders, command UI | Prototype |
| 2 | The Loop | Events, items, contracts, economy, camp | In progress |
| 3 | Character Depth | Skills, training, injuries, companions | In progress |
| 4 | Greywatch & Region | Districts, schedules, factions, regional sites | In progress |
| 5 | Campaign Layer | Recruit, march, supply, fight, siege | Later |
| 6 | Living World | Off-screen simulation, faction AI, rumours | In progress (first slice) |
| 7 | Narrative & Endgame | Main arc, choices, endings, legacy | Later |
| 8 | Polish & 1.0 | Performance, accessibility, modding, content | Later |

---

## Phase 0 — Foundation (done)

**Purpose:** prove the architecture and the core interfaces.

Delivered:

- Engine v0.2 with seeded RNG, event bus, tick stepping, save/load.
- Character stats, races, levels, ranks, XP, skills, body parts and species anatomy.
- Equipment, duels, actions, travel, locations, map, encounters.
- Town, dialogue, trade, survival, populace, items, bestiary, progression.
- NPC memory and per-NPC memory JSON mirrors.
- Static map, ASCII Greywatch map, landmark interiors.
- Content editor with strict-JSON round trips.
- Standalone squad war module and ASCII demo.
- Corpse loot/harvesting, profession loot, localized healing, crime and jail.
- Weighted personalities, persistent schedules, corpse encounters, faction incidents.
- NPC ledger, companion parties, formation and five-per-side tactical battles.
- Authored named Greywatch residents with persistent world records, journal exclusion, individual recruitment, consequences, contextual quests, knowledge/memory, scheduled presence and off-screen activity.
- Town and named-NPC editor fields for profiles, recruitment requirements, quest templates and world activities.
- 69 Node test files.

Exit criteria: **met.** Save/load, deterministic tests and editor round trips are green.

---

## Phase 1 — War Playable (prototype)

**Purpose:** make the squad battle module feel like a command game instead of a demo.

**Current state:** the standalone war module supports deterministic squad battles, formations,
morale, volleys, charges and army abilities in `war.html`, but it is not yet connected to the
main game or the click/order command layer described below.

### Required

- **Selection:** click a squad on the map or roster; shift-click to add; drag a box to select
  multiple squads.
- **Orders:** right-click ground to advance; right-click an enemy to charge/attack; hotkeys for
  hold, volley, fall back, formation.
- **Formation control:** line width/facing, column, square, loose; rotate facing.
- **Command feedback:** selected outlines, order arrows, destination markers, target markers,
  waypoint numbers.
- **Multi-select orders:** move a group while preserving relative offsets; charge a target as a
  group; hold the line.
- **Army abilities:** battle magic, war cry, shield wall and rally, with cooldowns, buffs,
  area effects and target selection.
- **Pause / slow / fast:** player-controlled battle speed, pause while issuing orders.
- **Readable status:** army morale, squad morale, fatigue, ammo, cohesion, rout state.
- **Battle log filter:** clashes, volleys, routs, orders; no per-tick spam.
- **Skill gates (later):** orders locked behind `command`, `drill`, `logistics`, `leadership`
  skill values. For now all orders are available; the API should already carry the gate fields.

### Exit criteria

- A 5–10 minute battle can be fought entirely with the mouse and hotkeys.
- Multi-squad orders work without units stacking or ignoring targets.
- The player can explain why a squad routed from information on screen.
- War tests cover selection helpers, group orders, order validation and hotkey paths.

---

## Phase 2 — The Loop (next, priority)

**Purpose:** turn the systems into a repeatable 60–90 minute loop.

**Delivered so far:** 125 choice events; 27 items with materials, consumables and specialist
healing; 13 town quests plus item-turn-in quests; material selling at merchants; camp
rest/cook/tend/train; faction standing; NPC schedules and relations; recruitable town
companions; four authored named Greywatch residents with individual recruitment, consequences,
knowledge, contextual quests and off-screen routines; a working town/named-resident editor; a
choice-event editor with recency weighting;
autosave/export; and a bestiary split into `beast` and `race`. Combat uses distance/reach,
weapon-specific arts, movement, random combat events, per-body-part HP, blood loss,
bleed/stun/poison, targeted shots, weapon damage types and a finite retreat budget.
Creature-specific anatomy, per-part armor, encumbrance, survival-driven combat modifiers, mana,
persistent corpse looting/harvesting and profession loot are in. Travel has stages and choice
events. The party supports recruitable companions, front/back formation and five-per-side
tactical battles. The NPC ledger records important characters and recognises Rivals. Beast
taming has a playable first slice. Remaining Phase 2 work is density: more contract chains,
more item sinks, economy tuning and companion equipment.

**Loop shape**

```text
ARRIVE → hear rumours / see problems → accept a contract → prepare (buy, train, rest)
→ travel (event) → resolve (fight / talk / sneak / pay) → return → get paid / reputation
→ spend (gear, supplies, training, room, information) → next contract
```

### 2A. Events

Add an event taxonomy and fill each site:

- **Travel events:** ambush, broken bridge, patrol, pilgrim, corpse, weather, shortcut.
- **Biome events:** forest tracks, marsh gas, hill cairn, coastal wreck, roadside shrine.
- **Town events:** market day, brawl, funeral, tax collector, deserter, fire, festival.
- **Social events:** insult, offer, debt, rumour, request, threat, confession.
- **Camp events:** night watch, thief, dream, wolf smell, wet powder, cold.
- **War events:** scouts, supplies, deserters, prisoners, burned farm, enemy banner.
- **Dungeon/lair events:** door, trap, shrine, nest, loot, wounded survivor.
- **Seasonal/global events:** harvest, plague rumour, war levy, storm, market crash.

Content quota for the first pass:

- 12 travel events, 10 per playable biome, 8 town events, 8 social events, 6 camp events,
  6 war events, 4 lair events.
- Every event needs at least one **choice**, one **cost**, and one **consequence**; avoid pure
  flavour-only events.
- Events should reference tags, not hard-coded site names where possible.

### 2B. Items

Build a real item economy:

- **Consumables:** food, water, bandages, draughts, antidotes, bombs, torches, bait.
- **Materials:** pelts, ears, ore, timber, herbs, salt, cloth, leather.
- **Trade goods:** grain, wine, wool, tools, weapons, armour.
- **Quest items:** letters, seals, keys, heads, relics.
- **Tools:** lockpicks, rope, shovel, fishing line, tracking kit.
- **Books/training:** manuals that grant skill points or unlock recipes.
- **Battle supplies:** arrow bundles, rations, medicine, spare shields, banners.
- **Equipment:** keep the existing gear catalogue; add set/role identity, not just numbers.

Loot rules:

- Every mob/contract has a **guaranteed** useful drop plus a **chance** drop.
- Materials feed contracts and trade, not only vendor trash.
- Prices vary by site and faction; war raises prices.
- Add sinks: food, lodging, repairs, training, bribes, information, recruitment.

### 2C. Contracts and quest chains

- **Template types:** kill, clear, escort, scout, retrieve, deliver, guard, investigate,
  negotiate, hunt, desert, betray.
- **Chain length:** 3 steps for a local story, 5 for a regional story.
- **Branching:** at least one choice per chain with a visible consequence.
- **Time pressure:** some contracts expire or change if ignored.
- **Reputation:** factions and NPCs remember success, failure and method.
- **Rewards:** coin, items, skill training, access, information, titles.

First content pass:

- 3 Greywatch chains, 2 Old Stone Road chains, 2 Whispering Wood chains, 1 marsh chain.
- 1 caravan escort chain that uses the war module.
- 1 faction-choice chain with two incompatible endings.

### 2D. Camp, rest and preparation

- Camp actions: cook, tend wounds, repair gear, scout, set watch, drill, pray.
- Camp events interrupt rest.
- Preparation matters: torches for night, rope for climbs, bait for hunts, medicine for wounds.

### 2E. Economy and progression loop

- Contract pay must exceed travel + food + repair costs, but not by so much that choice vanishes.
- Death/injury should cost time and coin, not always a full restart.
- Level-ups grant stat points; trainers grant skills; gear grants roles.
- Add a visible "next goal" panel: contract, trainer, item, rank.

### Exit criteria

- A new player can play for 60–90 minutes without running out of things to do.
- At least three viable paths through a contract: fight, talk, sneak/pay.
- The player makes at least one meaningful spend decision per session.
- Test coverage for event choice resolution, loot tables, contract state machines and economy
  invariants.

---

## Phase 3 — Character Depth

- Skill trees for weapons, command, survival, trade and social play.
- Trainers in Greywatch, the guild and the war camp.
- Injuries and treatment; scars and permanent consequences. (Body-part HP, blood loss,
  permanent injury rolls, capture/kill estimates and the chapel healer are the first slice.)
- Companions with roles, morale, equipment and opinions. (Recruitment, party roster,
  front/back formation, dismissal and persistence are the first slice; per-companion equipment
  and tactical orders remain.)
- Party inventory and encumbrance (soft limits, not spreadsheet pain).
- Titles, reputation and faction standing with real access changes. (Individual, faction and
  location standing are tracked separately; faction access benefits remain.)
- Respec/retraining at a cost, not free.

**Beast taming (playable first slice in `taming/`):** only `nature: "beast"` mobs are tameable;
orcs, goblins and werewolves are races and use recruitment/faction play instead. The slice has
the calm action, Animal Handling, bait, bond/loyalty/morale/hunger, feeding, training, stable
and active companions, camp training and a companion panel. The current tactical battle party
uses recruited humanoid companions; beasts remain a separate taming roster until active beast
combat is connected. Mounts and dragon quest-gating come later. Full design in
`BEAST_TAMING.md`.

Exit criteria: two characters of the same level can feel materially different.

---

## Phase 4 — Greywatch & Region

- Greywatch districts: market square, forge row, temple, gates, docks, hovels, castle road.
  (All authored sites exist; deeper district simulation is future.)
- Named residents: the tavern owner, tavern maid, healer and mayor. (Implemented with
  authored backgrounds, personalities, traits, schedules, faction memberships, relations,
  dialogue topics and two cross-venue errands. They have persistent world records outside
  the journal, individual recruitment requirements, threat/violence/favor consequences,
  witnesses/report-gated knowledge, contextual quests and deterministic off-screen activity.)
- NPC schedules: day/night, market hours, patrols, tavern crowds. (Town venue schedules,
  authored resident schedules and generated named-NPC schedules with deviations are
  implemented.)
- Factions: town council, guild, forge, market, church, outlaws, goblin warband. (Player-facing
  faction and location standing, hidden affiliations and hostile thresholds are implemented.)
- Regional sites: Greywatch Castle, Ashen Ridge, Blackfen Marsh, Mistfall Bay, the Abandoned
  Shack, the Old Stone Road, the Whispering Wood.
- Each region gets: identity, 2–3 local problems, 1 faction, 1 resource, 1 danger, 1 secret.
- Regional prices, rumours and contracts.

Exit criteria: the map is a set of places with identities, not a list of nodes.

---

## Phase 5 — Campaign Layer

- Recruit and maintain a warband: wages, food, morale, equipment, veterans.
- March armies on the strategic map; supplies and attrition.
- Integrate the war module for battles; auto-resolve for trivial fights.
- Sieges, defenses, retreats and prisoners.
- War goals: raid, hold, escort, relieve, sack, negotiate.
- Generals and officers with command skills; orders gated by skill.
- Battle results feed reputation, loot, territory and story.

Exit criteria: a campaign can be lost or won on logistics and morale, not only dice.

---

## Phase 6 — Living World

**Current first slice:** event-driven corpse encounters, named/saved NPC schedules and
deviations, autonomous robbery/brawl/debt incidents, public/hidden faction memberships,
independent faction and location standing, hostile arrivals and concealed hostile members.

- Off-screen faction AI: patrols, raids, expansion, diplomacy.
- NPC memory drives prices, dialogue, help, betrayal and rumours.
- News and rumours propagate; the player hears about events they did not see.
- Economy simulation: supply, demand, war shortages, harvest.
- NPC life events: marriage, death, promotion, feud, migration.
- World tick budget must stay bounded; simulate aggregates, not every peasant.

Exit criteria: leaving and returning to a place shows change caused by the world.

---

## Phase 7 — Narrative & Endgame

- Main arc: the Greyreach's old war, the castle, the thing under the marsh, the player's place.
- Three or four major endings with epilogues for factions, companions and towns.
- Legacy: what remains after death or retirement.
- New game plus or continued world after the main arc.
- Authored set pieces that use the systems rather than bypass them.

Exit criteria: a complete run has a beginning, middle, ending and aftermath.

---

## Phase 8 — Polish & 1.0

- Accessibility: font scaling, color-blind cues, keyboard-only, reduced motion.
- Performance: event log, NPC counts, battle ticks, save size.
- Save migration for every schema change.
- Content editor coverage for every data file.
- Modding guide and data validation.
- Localization-ready strings.
- Packaging, versioning and release notes.

---

## Cross-cutting rules

### Data and editor

Every new content type must be strict JSON, loadable by the editor, validated, and covered by
`test/editor.test.cjs`. New battle presets should be data, not code.

### Testing

- Every module gets a Node test: determinism, save/load, invalid input, boundary cases.
- Content tests: every event choice resolves; every item has a source and a sink; every quest
  step is reachable; every loot table is non-empty.
- Browser smoke tests for the main page and `war.html`.

### Save compatibility

- Add fields with defaults in `normalise()`.
- Never remove a field without a migration.
- Test old saves after every schema change.

### Performance budgets

- Main-page render under 16 ms on a mid-range laptop.
- Battle simulation: 100 squads × 500 ticks under 250 ms in Node.
- Save size: main game under 5 MB; battle slice under 500 KB.
- No per-frame allocation in the war renderer.

### UX

- One clear next action at all times.
- Every failure explains why.
- Every choice has a visible cost.
- No hidden timers without a warning.

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Content thinness | Phase 2 quotas; template-driven events and contracts |
| Battle scope explosion | Squads first; individual soldiers are visuals only |
| Save bloat | Aggregate squads; do not store per-soldier state |
| Skill gates frustrating | Gates unlock options, never block the core loop |
| Economy runaway | Sinks and wages; test invariants |
| Editor drift | Editor coverage is part of every data change |
| Rendering rewrite | Keep simulation presentation-free; renderers are adapters |

---

## Immediate order of work

1. **Companion equipment and battle loadouts** — give companions real carried gear instead of
   role-default weapons; keep NPC identities and combat snapshots in sync.
2. **Tactical battle polish** — target/range previews, clearer out-of-reach feedback, companion
   orders and a browser playtest of a full party battle.
3. **Travel depth** — multi-stage choice events, party participation in travel events and
   faction-aware road encounters.
4. **Faction/world depth** — faction-versus-faction relations, off-screen patrol/raid ticks and
   news propagation, while keeping current player-facing standing intact.
5. **Phase 2 density** — more contract chains, item sinks, economy tuning and faction rewards.
6. **Editor coverage** — add sections for loot, attraction, ambush, crime, factions, world,
   ledger, party and battle data files.
7. **The 60–90 minute loop test** — play it, measure boredom/confusion and fix the highest-cost
   friction.

---

## Recent delivery log

### December 2026 — world, consequences, named residents and tactical RPG layer

- Creature-specific anatomy, per-part armor, encumbrance, survival combat modifiers and mana.
- Persistent remains, corpse loot, tool-gated harvesting and profession/named-NPC loot tables.
- Localized body-part healing and specialist medical items.
- Incapacitation, capture, death, Game Over, crime classification, witnesses, fines and jail.
- Corpse attraction and periodic corpse-triggered encounters with global cooldowns.
- Per-creature ambush, awareness and counter-ambush.
- Weighted behavioral archetypes, context dialogue, intimidation and provocation.
- Persistent schedules and deviations for named/saved NPCs.
- Autonomous robbery/brawl/debt incidents.
- Public/hidden faction memberships, faction and location standing, hostile arrivals.
- Staged travel with choice events and quiet journeys.
- NPC ledger with Rival/Trading Partner/Rescued recognition.
- Recruitable companions, party roster, dismissal and front/back formation.
- Five-per-side tactical battles with row distances, speed order, AI and body-part damage.
- Dormant pet/summon architecture.
- Authored named Greywatch residents: tavern owner, tavern maid, healer and mayor.
- Named residents are persistent world identities, not journal/card/ledger/residence entries.
- Individual recruitment requirements; mayors/guildmasters can have permanent obligations.
- Threats, violence, bounties, faction hostility, guard response, death/vacancy, favors and
  broken promises are recorded and persisted.
- Witness/report-gated knowledge, site-local rumour propagation and deterministic off-screen
  schedules/activity.
- Priority-based named simulation and a bounded reasoning proposal bridge; unverified AI
  knowledge proposals are rejected rather than becoming world facts.
- Temporary schedule disruptions after threats, incidents or injuries, with routine restored
  when the override expires.
- Contextual named quest templates, expiry/failure, cooldowns and duplicate prevention.
- Town and named-NPC editor fields, including recruitment requirements, quest templates and
  off-screen activities.
- 69 Node test files, all green.

---

## Deferred features (documented, not implemented)

- **Scamming NPCs.** The player should eventually deceive NPCs through dialogue,
  transactions or social interactions for money or goods. It should use a fraud/theft
  criminal classification, the crime module's separate witnessed/reported/known stages, and
  awareness/perception.
- **Pickpocketing NPCs.** Stealing from an NPC inventory without starting combat. Future work
  must account for NPC awareness, player skill, detection probability, NPC reactions,
  witnesses and criminal consequences.
- Neither feature is in the current build. NPC loot profiles and `crime.commit("theft")` are
  the intended hooks.

## Recommended future extensions

- Faction-versus-faction relationships (rival guilds, competing orders, internal political
  conflict) and kingdom/empire diplomacy, kept separate from player-facing faction standing.
- A named-NPC identity inspector showing discovered factions, schedule and memories.
- More incident templates driven by occupation, faction and weighted personality.
