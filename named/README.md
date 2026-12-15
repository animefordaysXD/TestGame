# Named NPC module

`named/` is the persistent world layer for unique, authored residents. It is deliberately
separate from the player's journal: a named NPC can own a live `characters.named` instance
marked `journalExempt`, but that instance never creates a card, ledger entry or residence.
The existing cards, ledger and residence systems remain for ordinary saved NPCs.

## Files

- `named/data.js` — importance, authority, courage, obligations, goals, recruitment
  requirements, per-NPC world activities and contextual quest templates.
- `named/named.js` — persistent records, live-character bridge, schedules/presence,
  consequences, knowledge/memory, recruitment and off-screen activity.
- `test/named-npc.test.cjs` — classification, journal exclusion, recruitment, consequences,
  quests, schedules, simulation, knowledge and save/load.

## State slice

```js
named: {
  records: {
    [id]: {
      id, name, title, homeSiteKey, siteKey, locationId,
      importance, tier, authority, courage, authorityFaction,
      alive, state, activity, relation, hostile, suspicion, threatened,
      obligations, goals, ambitions, bountyBase, worldActivities,
      favors: [], promisesBroken: 0, flags: {}, relationships: {},
      recruitment: { payment, requirements, joined, lastAttemptTick, refusals },
      quests: { offered, accepted, completed, failed, cooldowns },
      memories: [], knowledge: [], worldLog: [],
      death: { atTick, at, cause, vacancy }
    }
  },
  worldEvents: [],
  playerBounty: null,
  last, lastWorldEvent, updatedAtTick
}
```

## Classification

Every authored `TownData.npcs` entry is a named record. Ordinary procedural/spawned people
remain Temporary Spawn and may be saved into the journal as before. Named records are kept
out of `npc` cards, the `ledger` and `residence`, and `npc.canSave()` returns
`{ reason: "named" }` for them.

## Live identity

`ensureLive(id)` creates or returns a live `characters.named` instance with:

- the authored id, name, role, occupation, background, personality, traits and behavior;
- the authored schedule and current activity;
- faction membership, relation and location;
- `source: "named"`, `namedOrigin: "world"`, `journalExempt: true`.

The `character:saved`/`character:spawned` events keep the world schedule working but are
silent for journal-exempt characters. Journal, card, ledger and residence listeners ignore
them.

## Schedules and presence

`TownData` schedule entries may include a `site` key. `world.updateSchedule()` follows that
site and moves the live character's `locationId`; `town.venueView()` uses the current site
to decide who is present. The player can find a resident by their routine instead of a
permanent marker. Significant events can call `disruptSchedule()` to temporarily replace the
routine (for example a threatened mayor meets the watch, or an incident draws residents into
a response); the override expires on its tick.

## Recruitment

Named NPCs do not use a universal threshold. Each record has its own requirements:

- relation, favors, faction standing, reputation, a completed quest, a flag, or `notHostile`;
- optional payment;
- a permanent obligation (`recruitable: false`) for mayors, guildmasters and similar posts.

`requestJoin(id)` validates those requirements, then delegates to the existing party
consideration/decision flow. Recruitment preserves the named record, memory and identity.
It never creates a journal card.

## Consequences

- `threatResponse()` considers authority, courage, witnesses and outcome. High-authority
  residents report threats and may become hostile; low-authority residents can back down
  without becoming friends.
- `handleHarm()` records the crime, hostile faction/location standing, a persistent player
  bounty, guard response, death/vacancy state and memories. Death does not respawn the NPC.
- Favors and broken promises are stored on the record and change future trust/recruitment.
- Knowledge only arrives through witnesses, direct involvement, official reports,
  `shareKnowledge()` or `propagateRumour()`. Rumours stay local to the source's site, carry a
  source/credibility and do not jump across the map.

## Quests

`named/data.js` contains contextual quest templates. `offerQuest()` validates the NPC's
role/site, conditions, relation, cooldown, active-quest cap and duplicate history, then
registers a normal quest through `town.registerQuest()`. Generated quests support the usual
objectives/rewards and may expire through `town.checkExpiredQuests()`.

## Off-screen simulation

`onTick()` syncs schedules and, every `worldEventEveryTicks`, runs one deterministic
off-screen activity for an eligible named NPC who is not at the player's site. Activities can
create world events, mutual relationships and direct knowledge for participants. No LLM
inference is used in the routine loop.

## Simulation priority and proposals

- `priorityFor(id)` ranks current-site presence highest, then hostile/disrupted residents,
  active quest holders, importance and routine activity. Off-screen selection sorts by that
  priority and caps the candidate batch.
- Memory, knowledge, world-event history and world-log arrays are capped; routine simulation
  never calls an LLM.
- `propose(id, proposal)` is the safe AI/reasoning bridge. It accepts bounded `intention`
  and `memory` notes, and only accepts `knowledge` when the caller marks it `verified` and
  supplies a real `eventId`. Unknown or unverified proposals emit `named:proposalRejected`
  and never mutate authoritative world state.

## Events

`named:threatened`, `named:hostile`, `named:bountyPlaced`, `named:bountyCleared`,
`named:death`, `named:favor`, `named:promiseBroken`, `named:questOffered`,
`named:questCompleted`, `named:recruited`, `named:recruitmentRefused`, `named:worldEvent`,
`named:knowledgeShared`, `named:scheduleChanged`, `named:proposalAccepted`,
`named:proposalRejected`.

## Getting it wrong

- **Do not use the journal bridge for named NPCs.** `town.keepNpc()` rejects them and
  `npc.canSave()` returns `named`.
- **Do not make every named NPC recruitable.** A mayor or guildmaster can have a permanent
  obligation; others need individual conditions.
- **Do not give NPCs global knowledge.** Use witness records, reports or
  `shareKnowledge()`.
- **Do not mutate records outside the module.** Public methods keep the live character,
  town relation and named record aligned.
