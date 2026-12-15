# QA Report — Long Session and Browser Playtest

**Date:** 2026-12-15  
**Build:** current working tree (uncommitted)  
**Mode:** simulated QA tester + player, Node long-session harness plus browser playthrough.

## Named NPC simulation pass

- Added `named/` records for all authored town residents. They own same-id live
  `characters.named` instances with `journalExempt: true`; no named resident creates a card,
  ledger entry or residence, and `town.keepNpc()` rejects them.
- Verified the ordinary journal still accepts 20 saved NPCs, rejects the 21st, and remains
  unaffected by any number of named records.
- Verified individual recruitment gates: the mayor has a permanent obligation; Sera requires
  relation, favor and chapel standing; the first ask starts the existing consideration period
  and a later decision recruits her without creating journal/card artifacts.
- Verified threats consider authority/courage/witnesses. Harming Edric Vane produced a known
  murder, hostile town/town_guard standing, a hostile location, guard enforcers, a persistent
  120-gold player bounty, death/vacancy state and memories; all survived save/load.
- Verified contextual quest offers, duplicate prevention, completion/favor trust and
  expiry/failure/broken-promise consequences.
- Verified schedule movement: Edric moves from the village to the Broken Wheel at lunch, the
  tavern lists him only while present, and location/activity survive save/load.
- Verified significant events can disrupt a routine: a reported threat moved Edric into a
  watch meeting, the disruption expired on its tick, and his normal court schedule resumed.
- Verified deterministic off-screen world events occur while the player is elsewhere.
- Verified knowledge boundaries: a witness learns a crime, an unrelated distant resident does
  not, an official report informs the authority, local rumours spread only at the same site,
  and shared knowledge persists.
- Verified priority ordering and bounded proposal handling: current-site residents rank first;
  intentions/memories are stored; unverified AI knowledge proposals are rejected; a 220-tick
  simulation keeps world events, memories, knowledge and logs capped without journal/ledger
  leakage.
- Browser smoke: People now labels named residents, removes Keep, shows Ask to join/Attack,
  reports unmet requirements, and produces no console errors.
- `npm test`: **69 Node test files pass**.

## Test harness

### Continuous Node simulation

- All gameplay modules registered in the live-page order.
- Character created through the real creator path (soldier/village/blade kit), not a raw save.
- 1,600 loop steps:
  - 1,129 arrivals/travels
  - 95 duels
  - 95 wins
  - 374 event resolutions
  - 84 unique events seen before cooldowns/repeats
  - all 22 map sites visited
  - 16 save/load cycles
- Invariants checked every 10 steps: HP bounds, gold, XP, item counts, event JSON, character presence after load.
- Result: **no invariant failures, no crashes, no lost character after load**.
- Only console noise: expected `HTTP 404` warnings because the Node harness stubs `fetch` and cannot load the browser-only biome event JSON. This is a harness limitation, not a game bug.

A shorter 900-step run reached 110 unique events, 53 fights and 22 sites.

### Browser playthrough

- Created a fresh character.
- Travelled Greywatch Village → Broken Wheel → Quiet Chapel → back.
- Accepted **A Candle for the Chapel**, completed the visit objective, turned it in, and received the 12-gold reward.
- Triggered and resolved a choice event (The Wounded Deer).
- Opened Mira’s trade inventory and inspected the new consumables.
- Saved, reloaded, continued, and verified location, gold, HP and quest state.
- Checked the new `[P]` chapel and `[D]` docks map tokens and routes.
- Console: **no errors**.

## Bugs found

### Fixed during QA

| Severity | Bug | Fix |
|---|---|---|
| High | Aftermath events could open over the duel result, hiding the victory panel. | Event overlay now stays hidden while the duel overlay is open. |
| High | A location event could fire on the very first village arrival at tick 0 and interrupt character creation/tutorial. | Location events are suppressed at tick 0. |
| Medium | Trade consumables displayed `undefined undefined` instead of heal/damage information. | Trade UI now labels consumable offers by heal/damage. |
| Medium | HUD stats stacked into a narrow vertical column around 1000 px. | HUD now wraps stats onto a full-width second row below 1180 px. |
| Low | Event eyebrow showed only the biome (`GRASSLAND`) instead of the site. | Event source now prefers the location name. |
| Medium | Most new sites were not drawn on the ASCII map. | Added local `siteMaps` for the chapel, docks, camp, watchtower, ford and salt mine. |
| Low | Populace logged ?1 local appear? and map generation leaked developer text into the chronicle. | Fixed singular grammar and hid `map:terrainGenerated` from the chronicle. |
| Medium | The Hunter?s Trial counted any kill in the wood, including woodcutters and pilgrims. | The quest now requires kills from the `mob` spawn source. |

### Open issues and risks

| Priority | Finding | Suggested improvement |
|---|---|---|
| High | New material items (`iron_ore`, `silverleaf`, `marsh_reed`, `salt`, `wolf_fang`, etc.) have sources but no selling UI. They pile up as dead inventory. | Add an item selling tab to trade or a “sell materials” action at market/forge. |
| High | `tower_key` and `temple_relic` are quest-flavored items with no sink or use. | Add a tower door/quest item turn-in and a chapel quest that consumes the relic. |
| Medium | New sites have site text, events and quests but no populace, bestiary or unique actions. They feel thinner than the three main locations. | Add 2–3 populace roles and one mob/loot table for watchtower/mine/ford/docks. |
| Medium | Event volume can feel high: 374 resolutions in 1,600 simulated steps. Actual pacing depends on UI time, but repeated events can interrupt. | Add a per-session “quiet” coefficient after 3 events in a row, or increase cooldown after repeats. |
| Medium | Only 84 unique events appeared in 374 resolutions. This is healthy variety, but repeats cluster around common events. | Add recency weighting to favor unseen events, or reduce weights of recently resolved events. |
| Medium | Action events can fire after routine actions such as Rest and Scout. | Add per-action tags/cooldowns so only some actions can trigger events. |
| Medium | New sites are not in the populace tables, so they often have no “People here” content. | Add populace roles for docks, camp, watchtower, ford and mine. |
| Medium | Event editor is still missing. 125 events are hand-edited JSON. | Ship the event editor described in `EVENT_PLAN.md` Phase E. |
| Low | `[D]` docks token sits in the water and `[P]` is adjacent to `[M]`; readable but visually cramped. | Give the new tokens more spacing or a second map row. |
| Low | Camp/rest actions are still the generic action list. | Add camp actions: cook, tend wounds, repair, scout, set watch, drill. |
| Low | Quest objectives are still only kill/visit/talk. New items cannot be turned in. | Add `item` objectives and item-consuming turn-ins. |
| Low | No “recently resolved” event list in the UI. | Add an event history panel or status-page history details. |
| Low | Combat is very favorable with the starting kit: 95/95 wins in simulation. | Raise bandit/beast quality at higher levels or add tougher site encounter tables. |
| Low | Mobile layout was not exhaustively tested at 360–760 px. | Run a device-width browser pass, especially the event modal and trade list. |

## Player-experience notes

- The quest loop now has a clear shape: tavern → travel to new site → return → turn in.
- The new sites are easy to reach but do not yet give the player a reason to stay: no local people, no unique actions, no local loot.
- Events are the strongest new content. Requirements and check rolls read clearly.
- The event modal is readable and the “Move on” option prevents dead ends.
- Trade now lists the new consumables correctly, but materials need a buyer.
- The map is readable; the new tokens need more visual separation.
- Combat with the starting kit is safe; the player can grind without much risk. A few tougher site-specific encounters would improve pacing.

## Recommended next work

1. Add item selling and material sinks at market/forge.
2. Add an item objective/turn-in quest type.
3. Add populace and bestiary tables for the five new sites.
4. Add camp actions and camp events.
5. Add recency weighting to event selection.
6. Ship the event editor.
7. Play a real 60–90 minute session and measure event frequency and repeat rate.
## External feedback comparison

### What commonly hits

1. **Encounter rerolls and ?Look around? are exploitable.** Both external runs and this QA pass
   flag the free reroll/heal loop. It remains open.
2. **Quest and journal logic is too loose.** The Hunter?s Trial counted non-mob kills; Garrick?s
   errand completes on greeting; a fight before the road objective does not count for the
   journal. The Hunter?s Trial source is fixed; the other two remain.
3. **Threat classification is too broad.** Town spawns are remembered and exposed by
   `town.enemiesFor`; the UI now filters neutral relations, but it does not restrict Threats to
   the backstreets source. Still open.
4. **Sleep is dangerous.** ?Until morning? advances a full 1,440 minutes. With survival decay
   this can empty thirst and kill a character across two sleeps. Still open.
5. **Combat needs more decisions.** Flee, enemy variety, Block without armor, and shorter
   fights are still requested. Skills and items are now implemented, so that part of the
   feedback is stale.
6. **NPCs and consequences are thin.** NPCs using each other?s names, no witnesses, no
   visible reputation, no background-specific dialogue options, and no companion are all
   still open.
7. **Reward clarity is weak.** XP and levelling now exist, but bandit loot, equipped-gear sale
   warnings, and clear event/action outcomes need work.
8. **Save usability is incomplete.** No autosave and no export button in the game UI; import
   lives on the landing page.
9. **Presentation still leaks developer text.** Two leaks were fixed (interior generation and
   ?1 local appear?), but more technical log lines should be audited.
10. **Mobile and result placement.** Action results appear in the bottom chronicle while the
    action buttons can be far down the page. The event modal and trade list need phone testing.

### Already addressed or stale relative to this build

- Functional combat skills and battle items ? implemented.
- XP, levels, ranks and stat points ? implemented.
- Wolves and goblins as actual wild mobs ? implemented.
- Contextual exploration events ? implemented, 125 events.
- Neutral villagers in Threats ? filtered.
- Trade consumable labels ? fixed.
- HUD layout at 1000 px ? fixed.
- Local ASCII maps for all six new sites ? added.
- Event overlay covering duel results ? fixed.
- Events interrupting character creation ? fixed.

### ChatGPT roadmap vs our roadmap

- Its Phase 1 is our **Phase 2 ? The Loop**, plus the QA fixes above.
- Its Phase 2 is largely our **Phase 6 ? Living World**, with NPC schedules, relationships,
  companions and factions.
- Its Phase 3 ? professions, crafting, property, businesses, settlement development ? is
  **not yet explicit** in our roadmap. It should become a new lifestyle/economy phase.
- Its Phase 4 ? family, noble houses, kingdoms, diplomacy, succession ? overlaps our
  **Phase 5 Campaign** and **Phase 7 Narrative**, but our roadmap needs a dedicated political/
  family layer.
- Its phase order is sound. The strongest correction is to put the QA exploits before any new
  living-world work.

### Claude run vs our QA

- Claude found concrete bugs we had not fully covered: town threat source, sleep duration,
  early errand completion, NPC name substitution, equipped-item selling, and journal ordering.
- Its combat/reward notes are partly stale: skills, items, XP and levelling now exist.
- Its ?Look around? exploit matches our QA. It is the highest-priority gameplay fix.
- Its ?wolves are not real wolves? concern is partly addressed by the bestiary, but the wolf
  still uses the humanoid body/archetype under the hood. A beast body/profile would improve it.
- Its desire for mystery, witnesses, visible reputation, background dialogue and companions
  matches the living-world phase.

### Recommended order after this batch

1. Fix Look around: time cost, once per visit, or a cooldown.
2. Fix sleep to next morning and make survival decay safe across it.
3. Restrict Threats to backstreets/hostile sources.
4. Fix journal ordering and Garrick?s errand trigger.
5. Add Flee, enemy actions, Block without armor and shorter combat.
6. Add autosave, export and an equipped-item sale warning.
7. Add NPC name/dialogue fixes and visible reputation.
8. Add professions/economy and a living-world layer.



## Update ? living-world and bug-fix pass

This pass closed the highest-priority external-feedback bugs and added the first living-world
slice.

### Fixed in this pass

| Severity | Bug | Fix |
|---|---|---|
| High | ?Look around? was a free reroll/heal loop. | It now costs 15 minutes and has a 30-minute per-site cooldown. |
| High | ?Sleep until morning? advanced 1,440 minutes and could kill a character through thirst. | Sleep is now eight hours, survival decay/damage pauses during sleep, and waking leaves at least 5 hunger/thirst. |
| High | Town spawns (villagers) could appear under Threats. | `town.enemiesFor` now returns only `backstreets` trouble spawns. |
| Medium | Garrick?s errand completed on a greeting. | Talk objectives can require a topic; the errand now needs ?Ask about the old tunnels?. |
| Medium | NPCs called the player by the NPC?s own name because `{name}` was filled with the speaker. | `{name}` is now the player; `{npc}` is the speaker. |
| Medium | Equipped gear could be sold with no warning. | The sell list marks worn gear, uses a danger button and asks for confirmation. |
| Medium | A fight on the way to the old road did not count for the journal. | The victory objective no longer rejects a win that happened before the road arrival. |
| Medium | No autosave or export in the game UI. | Autosave runs on key events and every 30 ticks; Export downloads a versioned save file. |
| Medium | Fatigue had no gameplay effect. | Low fatigue reduces combat DEX (and STR at very low fatigue) and shows a warning. |
| Medium | The town quest editor crashed because list sections lacked a label function. | The editor now falls back to name/id/key and the quest section renders objectives, rewards, topic and turn-in text. |
| Low | Camp actions were still the generic action list. | The Wanderer?s Camp now offers camp rest, cook and tend-wounds services. |

### Living-world slice added

- **NPC schedules/activities:** Garrick, Nell and Mara have daily schedules; other NPCs use
  role-based activities. The People panel shows what each person is doing.
- **NPC relationships:** town NPCs now keep a real relation value; dialogue relation changes
  update it and the People panel shows the label and number.
- **Faction standing:** Greywatch, Hunters? Guild, Forge Row, Market Circle, the Quiet Chapel,
  Backstreet Outlaws and Road Wardens all track standing. Quest turn-ins raise the relevant
  faction and the giver?s relation. The town panel shows a Standing list.
- **Companions:** a town NPC at 50+ relation can be recruited, grants a small armor bonus,
  appears in the Companion panel and can be dismissed. The future beast-taming module can use
  the same companion hooks.
- **Bestiary diversity:** added direwolf, wild boar, cave bear, giant spider and young dragon as
  `nature: "beast"`; orc raider and werewolf as `nature: "race"`. New materials and site
  tables cover marsh, ridge, bay, watchtower, ford, mine, peak, waste and pale reach.
- **Beast taming plan:** see `BEAST_TAMING.md`.

### Still open

1. Event editor (quest editor is fixed; events are still hand-edited JSON).
2. Item objectives and item-consuming quest turn-ins.
3. Recency weighting for events.
4. Populace roles for the newest sites.
5. A real 60?90 minute play session and mobile pass.

## Update — loop density, taming and combat overhaul

### Loop density

- Materials can be sold from the trade overlay, with site price modifiers.
- Quests can use `item` objectives; turn-in consumes the required items.
- Event selection down-weights recently seen events.
- The content editor now covers choice events, including a JSON choices field.
- Populace tables exist for every authored site.
- Camp training spends gold to raise Animal Handling.

### Beast taming (first playable slice)

- Calm action appears for tameable beasts at or below 30% HP.
- Taming uses Animal Handling, Cunning, difficulty and optional bait.
- Companions have bond, loyalty, morale and hunger; feed, train, stable/active and release work.
- Subdued beasts do not award kill loot, kill XP or journal victories.
- Camp training and the Companion panel make the loop playable.

### Combat overhaul

- Added a shared distance track (1-6) and weapon reaches: dagger 1, sword/axe/mace 2,
  spear/polearm 3, bow 5, unarmed 1.
- Added Advance and Retreat actions. Attacking out of reach is refused without spending the
  turn; retreating at the arena edge is refused.
- Added weapon-specific arts and a Weapon arts submenu.
- Added random combat events (dust, openings, loose stones, rain, binds, beast lunges).
- Added a visual duel stage with two dolls, a distance readout and range hints.
- Skills are usable and range-gated; the enemy AI closes, gives ground when outranging and
  attacks.

### Verification

- 32 Node test files pass, including new taming, combat-event and range tests.
- Browser QA: duel stage renders two dolls and the distance readout; Weapon arts, Advance,
  Retreat, range hints and the Calm button render without console errors.

## Update — body health, statuses and targeted combat

- Added per-body-part HP for head, neck, torso, arms, hands, legs and feet, plus a blood pool.
- Added body-part targeting with called-shot penalties and enemy target profiles: beasts and
  outlaws aim at the neck/head; guards and knights aim at arms/legs.
- Added missing-part penalties: arm miss chance and arm/two-handed gating, leg dodge and
  movement penalties, instant death on head/neck loss, and permanent-injury rolls.
- Added bleed (damage per turn), stun (skip turns) and poison (attack/dodge/healing penalty).
- Added weapon damage types: lethal, blunt and training. Training never kills; blunt knocks out;
  lethal can capture a broken-limbed race. `combat:ended` now reports outcome, capture chance and
  kill chance for the future slaving module.
- Added race-based base dodge (wolves and spiders dodge better than humans).
- Added a finite retreat budget so players cannot kite forever.
- Added Sera the healer at the Quiet Chapel; `heal_wounds` restores HP, blood, statuses and lost
  body parts for a damage-scaled price.
- Added `health.test.cjs`, `combat-health.test.cjs` and healer coverage; the full suite is 35
  test files.

## Update — anatomy, encumbrance, survival, mana and corpses

- Added creature-specific anatomy data: humanoid, wolf, bear, boar, giant spider and dragon,
  with per-part HP, hit weights, called-shot accuracy and natural armor.
- Added per-part equipment armor and encumbrance. Heavy gear protects specific parts but
  reduces dodge and burdens movement.
- Enemy target selection now scores actual part hit chance squared times the creature's
  preference, so wolves/outlaws prefer head/neck only when viable, while guards/knights prefer
  limbs.
- Survival hunger/thirst/fatigue now feed continuous combat attack/dodge modifiers; excellent
  condition gives a small bonus.
- Added player mana (`mana`, `manaMax`, `manaRegen`) with spend/restore and hourly regeneration
  as the foundation for future spellcasting.
- Dead, knocked-out and captured entities remain on the map. The Remains panel offers Loot,
  Harvest, Inspect, Finish off, Rescue and Leave.
- Bestiary mobs now define configurable loot tables and harvest tables. The survival knife
  unlocks beast harvesting; skill and chance checks affect yields.
- New tests: `anatomy`, `combat-expansion`, `remains`; full suite is 38 test files.

## Update — world reactivity, defeat, crime and jail (2026-12-12)

### Automated coverage

- 48 Node test files pass (`npm.cmd test`).
- New files: `loot.test.cjs`, `attraction.test.cjs`, `ambush.test.cjs`, `healing.test.cjs`,
  `defeat.test.cjs`, `crime.test.cjs`.
- Scenario coverage:
  1. dead creatures attract compatible monsters;
  2. wolves, boars, raiders and dragons respond differently to corpse types and territory;
  3. attraction has per-corpse and per-location caps plus cooldowns;
  4. a low-awareness player can be ambushed and lose the opening initiative;
  5. a high-awareness player detects and counterattacks;
  6-9. bandit, guard, knight, merchant and commoner loot differ by role/level, with
  guaranteed military gear for knights;
  10. healing items treat a selected body part, stop bleeding and restore blood;
  11. 0 HP can resolve as incapacitation;
  12. kind NPCs knock out rather than kill;
  13. guards/knights capture;
  14. beasts and cruel bandits kill;
  15. death fires the death state and the UI Game Over;
  16. incapacitation does not;
  17-23. crimes classify, are not known without detection/authority, guards capture for
  detected crimes, sentences scale, fines release when paid, and time/labour release.

### Browser QA

- Created a character and confirmed the inventory healing selector lists every body part and
  defaults to the most damaged part.
- Fought and defeated a townsperson; the chronicle recorded the murder and the corpse offered
  Loot/Inspect/Leave.
- Looted the corpse: bandage plus 5 gold moved from the body to the player.
- Used a bandage on the selected right leg: part HP rose, blood was restored, bleeding stopped
  and overall HP rose.
- Travelled to Greywatch Castle, attacked a Guard and lost while blocking. The jail overlay
  appeared with three assault charges, a 180-minute / 75-gold sentence and Pay fine / Serve
  time / Perform labor. Serving 60 minutes three times released the player back to Greywatch
  Village.
- Travelled to Old Stone Road and saw a Direwolf marked `investigating Elspeth Langley` in the
  Threats panel, confirming corpse attraction in the live UI.
- Lost to the Direwolf: the Game Over overlay appeared with **You have died**, cause of death
  **Direwolf**, and Load save / New game.
- Console: no errors during any of the above.

### Notes

- The earlier 38-file count in this report was wrong; the actual suite was 37 files before this
  pass and was 43 files; the living-world pass added five more for 48. The suite prints an extra "look around" line inside the locations
  test, so line counts are not file counts.
- New module data: `loot/data.js`, `attraction/data.js`, `ambush/data.js`, `crime/data.js`.

## Update — living world, personalities, factions and schedules (2026-12-12)

- Added weighted behavioral archetypes (friendly, aggressive, cautious, greedy, noble,
  cowardly, charismatic, manipulative, stoic, curious, fanatical, compassionate) separate
  from the stat archetype and the personality record.
- Expanded dialogue with context/archetype topics (small talk, information, assistance,
  negotiation, bribes, trust, reassurance, stories, persuasion, suspicious deals, honour,
  politics, challenges, intimidation, discoveries, knowledge, probing loyalties) and
  personality-adjusted relationship outcomes.
- Added persistent schedules for named/saved NPCs, occupation routines, daily schedule
  deviations and personality-weighted deviation odds. Temporary spawns are never scheduled.
- Added periodic corpse-triggered encounters with per-corpse rolls, global cooldown,
  per-corpse cooldown, cleanup status and exclusion of encounter-spawned corpses.
- Added autonomous faction incidents (robbery, brawl, debt collection) with aggressor,
  victim and responder participants and four player choices.
- Added a general factions system with public/hidden memberships, multiple affiliations,
  independent faction and location standing, hostile thresholds, on-arrival enforcers and
  concealed hostile members.
- New tests: `living-world`, `personality-dialogue`, `schedules`, `incidents`, `factions`.
  Full suite: 48 test files.
- Browser QA: fresh character, public faction labels in People, expanded dialogue options,
  faction metadata in the dialogue header, no console errors.
- Known limits: faction-vs-faction relationships and kingdom diplomacy are future work;
  corpse distance is the site; incidents do not run a full off-screen war.

## Update — interactions, party, tactical battle and travel (2026-12-12)

- NPC speech is now wrapped in double quotation marks at the dialogue layer; action labels and
  narration remain description text.
- Added per-conversation social patience, daily meaningful-action limits, per-topic repeat
  limits and diminishing relationship returns.
- Intimidation now rolls against player strength/charisma/reputation and NPC personality, with
  backs-down, intimidated, fearful, resistant and hostile outcomes.
- Provocation can immediately start combat with enemy initiative and always applies individual,
  reputation, faction and location consequences.
- Travel now reports stages, progress, remaining time and conditions; choice events pause the
  journey and apply the chosen effects on resolution.
- Added a persistent NPC ledger with “Write down name in ledger”, data-driven Rival/Trading
  Partner/Rescued recognition and save/load support.
- Added companion recruitment, role restrictions, payment checks, dismissal, party roster and
  persistent front/back formation.
- Added a tactical battle layer with up to five combatants per side, front/back row distances,
  DEX/race/equipment speed, weapon reach, AI turns, body-part damage, loot/capture/death
  integration and a battle overlay.
- Added a dormant pet/summon module with create/dismiss/combatants APIs; it is not used in
  current combat or party flow.
- New tests: `interaction`, `ledger-party`, `travel-summons`, `battle`. Full suite: 52 files.
- Browser QA: quoted dialogue, ledger recording, public faction labels, party/ledger panels,
  and no console errors.
- Known limits: companion equipment is abstracted, battle positioning is row-based not grid,
  and the summons module is architectural only.

## Fix pass — travel paint and dialogue budget visibility (2026-12-13)

- Travel driving now yields to the browser between checks with `requestAnimationFrame` and a
  `setTimeout` fallback. Progress and stage text paint during the journey; event pauses still
  stop the loop and the previous tick size is restored.
- Browser QA observed travel progress at 0/15, 5/15 and 10/15 minutes with changing stage
  descriptions before arrival. No console errors.
- Dialogue now exposes `socialMax`, `socialLeft`, willingness, reset note and `blocked[]`
  reasons. The UI shows a social-patience line, marks patience as low, lists temporarily
  unavailable topics with reasons, and adds a "uses 1 social patience" tooltip to meaningful
  options.
- Interaction test extended to assert the visible budget, patience cost metadata and blocked
  reasons.
- Full suite: 52 test files passing.

## Fix pass — lost limbs no longer lock the duel (2026-12-13)

- A lost dominant arm now falls back to the surviving arm for one-handed attacks. The duel
  UI disables moves the body cannot perform, with the reason in the button tooltip and status
  line.
- Two-handed weapons now correctly require two usable arms. `CharacterBody.penalties()`
  previously allowed a one-armed human to keep using them.
- Added an always-available **Wait** action to the duel and a **Wait** button to the tactical
  battle UI. An unavailable attack no longer leaves the player without a way to continue.
- Tests cover right-arm fallback, two-handed rejection, the Wait turn, and the body penalty.
- Full suite: 52 test files passing.

## Fix pass — torso loss no longer locks the game page (2026-12-13)

- Added `mainCharacter.recoverIfDowned()`: revives an incapacitated or 0-HP character at
  25% HP, while leaving dead and captured characters to game-over/jail.
- The duel Continue button, the duel Escape close, the tactical battle Close button and
  game load now all call it. Previously only the duel Continue path revived; closing a battle
  after a lost torso left the character at 0 HP with every action disabled.
- A pre-combat ambush opening hit can no longer remove the torso. It leaves at least 1 local
  torso HP so the duel can start; otherwise `combat.start` rejected the 0-HP snapshot and
  the page stayed locked.
- Tests cover recovery, double-recovery refusal, a lost-torso knockout, and that
  dead/captured characters are not revived. Full suite: 52 test files passing.

## Fix pass — AI-first Converse, social consequences, provider labels, memory progress (2026-12-13)

- People-panel **Converse** now opens the AI conversation when a provider and card are ready,
  and falls back to deterministic dialogue when AI is unavailable or a reply fails. Added a
  **Standard dialogue** button and automatic basic-card creation for NPCs without cards.
- AI conversations now affect game properties through existing engine events: meaningful
  exchanges spend the shared per-NPC daily social budget, apply bounded relation changes, and
  add reputation/faction consequences for threats/insults. Ordinary exchanges do not spend
  patience. The panel shows remaining patience and the last exchange's effect.
- Memory extraction now reports a live character count and remains cancellable.
- Provider labels are explicit: the HUD, Cards and Converse AI panels show API mode and warn
  when prompts/cards/memories leave the device.
- The local model picker groups downloaded models first, has a downloaded-only filter, and
  removes automatic model selection. Custom MLC folders remain available through the custom
  model URL fields.
- Browser QA verified AI-first Converse, deterministic fallback after unloading the model,
  shared social budget (AI spent 2, deterministic opened at 3/5), +1/-3 relation outcomes,
  memory progress counts, and provider warnings. Full suite: 60 test files passing.

## Fix pass — local Ollama model discovery and Qwen reasoning replies (2026-12-13)

- The AI panel now has **Detect local model servers**, probing Ollama (11434), LM Studio
  (1234), llama.cpp (8080) and a generic local server (8000) in parallel. It lists each
  server's `/v1/models` in a detected-model dropdown and fills the base URL. Pick a model and
  press **Connect API**.
- Ollama/GGUF models are used through the OpenAI-compatible API path; WebLLM cannot load GGUF
  files from disk.
- Qwen 3.5 reasoning models were returning empty `content` because the hidden reasoning stream
  consumed the token budget. The API config now has **Disable model thinking/reasoning**
  (default on for local endpoints) and sends `reasoning_effort: "none"`, which returns the
  visible reply. The option is not sent to remote endpoints.
- Unsupported-offer replies are now sanitized sentence-by-sentence instead of replaced
  wholesale; the rest of the in-character reply is kept with a validator note.
- Browser QA: detected four Ollama models, connected to `alice-qwen35-uncensored:4b`, and
  received an in-character reply with no empty-content failure. Full suite: 60 test files
  passing.

## Fix pass — user-designated model folders (2026-12-13)

- Added **Use model folders on this PC** to the AI panel. Users add any folder path; the
  bundled local server scans it for Ollama manifests, `.gguf` files and MLC folders
  (`mlc-chat-config.json`).
- Ollama entries connect through API mode; MLC folders are served under
  `/api/models/serve/<token>/` for WebLLM; GGUF entries are listed with guidance because
  WebLLM cannot load GGUF directly.
- Folder paths persist in `npc_ai_model_folders_v1`. The Ollama shortcut fills
  `~/.ollama/models`; the scanner merges Ollama API metadata so aliases and real model sizes
  appear alongside manifest entries.
- Browser QA: scanned `~/.ollama/models`, found all four Qwen models, selected
  `qwen3.5:4b-q4_K_M`, and connected it. A temporary folder with one GGUF and one MLC folder
  listed both kinds correctly; the MLC config and wasm were served by the local server.

## Fix pass — folder-scan NetworkError guidance and CORS (2026-12-13)

- Added a **Local server URL** field to the model-folder section (default: current page
  origin, or `http://127.0.0.1:8765` for `file://` pages). Folder scanning now uses this
  absolute URL instead of a relative fetch.
- Added CORS and OPTIONS handling to `/api/models/scan` and `/api/models/serve/*`, so the
  folder picker also works when the game page is opened from `file://` or another host.
- A failed scan now explains the actual cause: "Could not reach the local model server at
  <url>. Run npm.cmd run serve and open http://127.0.0.1:8765/, or set the server URL above."
- Browser QA: scanned `~/.ollama/models` from the served page and found all four models; a
  deliberately wrong server URL produced the actionable message instead of a raw NetworkError.

## Addition — Windows launcher (2026-12-13)

- Added `play.bat` at the repository root. It checks for Node.js, starts
  `node test/serve.cjs 8765` in a separate **TestGame Server** window when port 8765 is not
  already listening, waits for the port, and opens `http://127.0.0.1:8765/` in the default
  browser.
- Verified both paths: with the server already running (opens the game only) and with it
  stopped (starts the server window, waits, then opens the game).

## Fix pass — temporary NPC memories + AI social effects (2026-12-13)

- Unnamed/temporary NPC memories now live in localStorage under
  `npc_temp_memories_v1:<save seed>` instead of the game save. They are removed by
  `character:tempCleared`, when `location:visited` moves to another area, and by
  `syncTempNpcs` after load. Keeping an NPC promotes the local memory into the persistent
  `npc.memories` slice. A new `npc-temp-memory` test covers caching, clearing, promotion and
  load sync.
- AI conversation now spends one shared patience point on every successful exchange and
  applies a relation delta: threats/insults/help/promises keep their stronger outcomes;
  ordinary friendly wording gives +1, ordinary hostile wording gives -1. The panel shows the
  remaining daily patience and the last exchange effect.
- Removed a duplicate `dialogue:relation` listener in `characters` that applied every relation
  change twice. `character:tempCleared` also clears the temporary NPC's social-usage entry.
- Browser QA: talked to a temporary woodcutter, saw patience drop 8→7 and relation rise, then
  left the area and confirmed the temporary memory entry was erased.

## Verification — NPC intelligence Phases 2–5 (2026-12-13)

- Character cards: added interpretive fears and weaknesses to the prompt, JSON schema, card
  validation, persistence, editors and card sheet. Game facts remain read-only.
- Three-NPC acceptance test added: suspicious guard threatened, merchant cheated, innkeeper
  helped; all three saved, reloaded, and checked for distinct cards, persisted memories,
  authoritative relations, memory isolation, no cross-NPC knowledge and duplicate-save safety.
- Existing coverage confirms invalid model output, corrupted memory, legacy saves, duplicate
  records, long conversation history, worker failure and missing WebGPU behavior.
- Full suite: 62 test files passing.


## Tactical combat, companions and first-hour UX (2026-12-13)

- Battle v0.2: pre-battle formation/reach preview; companion orders (focus, strike now,
  defend, protect, hold); battle items; retreat; gated surrender; enemy morale yields;
  role/archetype/mob default weapons; weapon-skill accuracy/damage. Unarmed, dagger, club
  and natural weapons reach the front rank at distance 2, so no front-line fighter is
  unable to attack.
- Preview API returns cleaned fighters, distances, weapon reach and a reach matrix without
  mutating battle state. The overlay shows it before Begin battle and during the fight.
- Companions are now labelled by system: battle party (fights in tactical battles), town
  ally (passive guard armor, stays behind) and tamed beast (active guard bonus only while
  active). Recruitment buttons and disabled reasons say which one the player is choosing.
- Actions show current to projected costs, a clear unavailable reason, and confirm when the
  HP cost would leave the party badly wounded or incapacitated.
- Tutorial is nine first-hour steps and has a visible **First steps** panel. The existing
  five-step Journal story chain is unchanged.
- New test: `test/battle-tactics.test.cjs` covers default weapons, preview reach, commands,
  item use, retreat, surrender, enemy yield and weapon-skill damage. `test/tutorial.test.cjs`
  now covers all nine steps.
- Browser QA: travel progress updated mid-journey (33%, stage text); dialogue showed 5/5
  patience and per-option cost chips; a temporary party battle opened the preview matrix;
  Begin battle rendered Strike/Direct/Item/Other action groups; a focus order persisted on
  Carter and was displayed; a bandage was consumed and healed; Retreat closed the battle as
  **Withdrawn** with no defeat and no console errors. The test save was restored afterwards.
- Full suite: 63 Node test files passing (`npm.cmd test`, exit 0).


## Travel popup and 2D world map (2026-12-13)

- Travel moved from the inline scene panel to a modal. It opens from any Travel button or
  the scene's World map button; Close is disabled while the journey is moving; the popup
  stays open on arrival so another road can be chosen.
- Added `MapAsciiData.world` with coordinates and unique glyphs for all 22 authored sites.
  `map.worldAsciiMap()` paints biome texture, derives every road from `MapData.world.routes`,
  and places tokens; it cannot drift from the travel graph. The scene shows a local site
  drawing when available; the world map lives in the travel popup.
- The travel popup shows the map, current site, direct-road buttons, progress bar, stage text, event text and choices. Travel yields at 280 ms per 5-minute check so progress is
  readable.
- Expanded `test/ascii-map.test.cjs`: all 22 sites appear once, glyphs are unique, rows are
  padded, every point resolves to a location id, every token is drawn, roads exist and the
  legend marks the player/places.
- Browser QA: World map opened from Reedwater Ford with 22 map points and two direct roads;
  clicking Blackfen Marsh started the popup journey; clicking the Dustglass Waste token
  showed 44% progress, 20/45 min, destination highlight, hidden Close and stage text; a road
  event paused the journey and "Help them" resolved; arrival kept the popup open at Dustglass
  Waste with new road choices. No console errors.
- Full suite: 63 Node test files passing.


## Focused single-column UI (2026-12-14)

- The persistent character column, journal/company column and chronicle column are hidden
  from the main screen. The game grid is now one column containing the scene and its
  contextual panels/actions.
- Top-bar navigation: **Character**, **Journal**, **Chronicle** and **Menu**. Character
  opens the existing sheet (stats, survival, body, companions, inventory, items); Journal
  opens the local site map, town quests/standing, quests, first steps, journal, roads,
  known places, battle party and ledger;
  Chronicle opens the event log. Each drawer has a Close button, a backdrop click closes it,
  Escape closes it, and switching drawers replaces the open one.
- Save, Export, Load, New game, Local AI, Cards, Converse AI and the Debug link moved into
  the Menu popup. Menu items close the menu before their overlay/action opens.
- Opening a story overlay (dialogue, trade, AI, cards, converse, event, incident, travel,
  battle, duel, game over, jail) automatically closes an open drawer so it cannot cover the
  overlay.
- The scene now puts Actions directly under the scene/town text, before People, Threats and
  Remains, so the main verb is visible without scrolling.
- Browser QA: default page showed only the scene column plus top bar; Character showed the
  stats sheet; Journal showed the local map, quests/journal/roads/party; backdrop closed the drawer;
  Chronicle opened; Menu opened and Save closed it with a "Saved ..." status; Local AI
  closed the Menu and opened the AI panel; Escape/backdrop close worked. No console errors.
- Full suite: 63 Node test files passing.


## Beasts vs intelligent races (2026-12-14)

- Beast generation now uses animal age ranges from `bestiary/data.js` (boar 1-8, wolf 1-10,
  direwolf 2-12, cave bear 2-18, giant spider 1-5, young dragon 1-40). Intelligent races keep
  the people age range.
- Beasts use eight mob personalities with two traits each (Loyal, Stubborn, Skittish, Bold,
  Docile, Fierce, Curious, Territorial) and only the mob behavior axes. Goblins, orcs and
  werewolves keep the full people personality list.
- Save/load repairs old beast records: age is clamped to the species range, human traits are
  replaced with mob traits, and the personality/behavior is converted.
- Faction and location standing ignore beast kills; intelligent raiders still lower location
  standing. Murder is not charged for killing an animal.
- Taming: traits adjust tame chance, starting bond/loyalty/morale, feed bond and the bond
  needed to train. Loyal beasts are easier and train earlier; Stubborn beasts are harder.
  Tamed companion records store traits/personality and show them in Companions.
- Added `test/mobs.test.cjs`; expanded `test/factions.test.cjs` and `test/taming.test.cjs`.
- Full suite: 64 Node test files passing.


## Achievement and class frameworks (2026-12-14)

- Added `achievement/`: definitions, progress, capped one-shot unlocks, generic
  `achievement:event` reporting, save/load state and UI list.
- Added `classes/`: unlocked/selected class state, achievement-driven unlocks, future
  level/xp/points and empty ability/passive/branch fields. Achievement and class state remain
  separate modules/slices.
- Initial definitions: High Roller / Gambler (casino gold won), Duelist / Duelist (legacy
  duels only), Murderer / Murderer (innocent non-beast kills only), Beast Tamer / Beast Tamer
  (combat tames only).
- Taming now tags `taming:tamed` with `method` (default `combat`); non-combat taming can
  pass `noncombat` so it does not count.
- UI: Journal drawer shows achievement progress; Character drawer shows the active class and
  a selector for unlocked classes.
- Added `test/achievement-classes.test.cjs`; full suite is 65 Node test files.
- Browser smoke: existing save loaded with zeroed achievement/class panels and no console
  errors.


## World systems, progression and gameplay expansion (2026-12-14)

- Residences: new `residence/` module maps existing character cards to 20 houses. Card save
  assigns the first free house; card removal frees it. Card-only NPCs can still be talked to
  through a profile built from the card when no live named record exists.
- Journal cap: `npc.save` and `registerSavedNpc` reject a new 21st card with the exact
  message "Your journal is full. Forget someone?" Updates to existing cards are allowed.
- Non-combat taming: `taming.canTame(id, { noncombat: true })` bypasses the HP threshold with
  a chance penalty; `tame(..., { method: "noncombat" })` fires the tagged event. The Threats
  panel shows Approach only at bestiary taming sites and only when Beast Tamer is active.
- Sleep: 1/4/6/8-hour choices, per-hour HP/part/blood recovery, proportional hunger/thirst,
  and configurable accommodation caps. Tavern sleep is capped at 08:00 AM; the UI shows the
  permitted duration and caps oversized requests.
- Items: explicit category (tool/consumable/material), rope tool, tool use without
  consumption, and battle item validation before consumption.
- Factions: combat penalises only the victim's actual affiliation; local standing changes on
  known crimes, not merely because a hostile died there.
- Capture/bounty: rope restraint for captured NPCs, jail handover with a separately disclosed
  fee, 50% kill bounty, 100% minus fee for live delivery, delivered prisoners leave remains,
  and duplicate claims/deliveries are rejected.
- Combat UI: exact target hit chance from combat calculations in duels and tactical battles,
  plus low-HP and low-blood warnings with reduced-motion support.
- Corpse attraction: site-wide swarm cooldown layered over per-corpse caps; relevant deaths
  add an unattended-corpse warning.
- Tests added/updated: `residence.test.cjs`, `bounty.test.cjs`, town sleep/casino,
  item categories, faction attribution, attraction cooldown, non-combat taming.
- Save compatibility: no save-format bump. New module slices normalise missing fields; old saves
  gain empty achievements, classes, residences, bounties and cooldowns without resetting
  existing progress.
- Full suite: 67 Node test files passing (`npm test`, exit 0).
- Browser QA: Residences opened with 20 houses, occupied houses opened the saved NPC
  dialogue, class/achievement panels rendered, and no console errors occurred.


## Harder companion recruitment (2026-12-14)

- Party: minimum relation raised to 45; first ask only starts consideration; a 144-tick
  consideration cooldown blocks immediate re-asks; the decision requires relation 55+ and can
  still fail. Refusals start a 288-tick cooldown and stack a 12-point chance penalty.
  Consideration/refusal state persists in the party slice.
- Town allies: minimum relation 60; first ask starts a 144-tick consideration period; asking
  again during it is rejected; the second ask after the cooldown succeeds.
- UI: People panel shows "Ask again later" while cooling down, explains trust requirements,
  and the dialogue/action notices explain consideration, cooldown and refusal timing.
- Tests: ledger-party covers first-ask consider, immediate cooldown rejection, refusal
  cooldown and delayed success; town covers delayed town-ally recruitment.
- Full suite: 67 Node test files passing.
