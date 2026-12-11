# QA Report — Long Session and Browser Playtest

**Date:** 2026-12-11  
**Build:** current working tree (uncommitted)  
**Mode:** simulated QA tester + player, Node long-session harness plus browser playthrough.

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
