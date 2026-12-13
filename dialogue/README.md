# Dialogue module

Weighted, personality-driven conversations. Content lives in `dialogue/data.js`; the module
owns the `dialogue` slice and never edits another module's slice.

## How a voice is chosen

1. `npc.voice` when a town NPC supplies one.
2. `voiceByPersonality[npc.personality.id]`.
3. The first matching `voiceByBehavior` rule (aggression → gruff, sociability → warm,
   low honesty → sly, caution → wary, curiosity → scholarly, ambition → proud).
4. `defaultVoice`.

Voices ship with weighted line pools for `greeting`, `rumours`, `work`, `compliment` and
`threat`. A relation suffix (`hostile` … `devoted`) is appended so the same NPC changes tone
as the relationship moves.

## State

```js
dialogue: {
  active, npc, voice, topic, line, options[], history[],
  socialLeft, socialUsed, topicCounts{}, npcUsage{}, lastOutcome,
  startedAtTick, updatedAtTick
}
```

## API

| method | meaning |
|---|---|
| `start(npcSnapshot)` | Pick a voice/greeting, build options, emit `dialogue:started` + `dialogue:talked` |
| `choose(optionKey)` | Resolve a topic/line or special action; return `{ action: "trade"\|"attack"\|"ledger"\|"recruit"\|"leave" }` |
| `end()` | Close the conversation |
| `current()` / `status()` | JSON-safe view with budget, willingness, blocked reasons and option costs |
| `socialStatus(npcId)` | Daily social budget for one NPC: `{ used, max, left, day }` |
| `consumeSocial(npcId, amount, reason)` | Spend the same daily budget from an AI conversation; emits `dialogue:socialUsed` |

## NPC snapshot

```js
{
  id, name, title, role, level,
  personality: { id, name }, behavior: { aggression, ... },
  voice?, greeting?, customTopics?: [{ key, label, text, quest }],
  relation: { value, type }, townId?, allowAttack?, place?
}
```

Town NPCs use `town.npcProfile(id)`; procedural NPCs are passed straight from the
characters slice. `customTopics` are the authored town topics; generic topics are filtered by
archetype weights and context. `allowAttack: false` hides the Attack option for town NPCs.

## Social limits

Meaningful actions consume one point of patience. Repeated topics have diminishing returns
and are withdrawn after the configured conversation/day limits. The view exposes
`socialLeft`, `socialMax`, `willingness`, `resetNote` and `blocked[]`; options carry
`socialCost`. Patience resets on the next game day. Intimidation and provocation are special
outcomes rather than simple relationship buttons. The AI conversation panel calls
`socialStatus`/`consumeSocial` for every successful exchange, so AI and deterministic dialogue
share one per-NPC daily budget; switching paths cannot bypass patience. `character:tempCleared`
removes the temporary NPC's usage entry so leaving the area resets it.

## Events

`dialogue:started`, `dialogue:talked`, `dialogue:topic`, `dialogue:relation`,
`dialogue:outcome`, `dialogue:intimidated`, `dialogue:provoked`, `dialogue:socialUsed`,
`dialogue:ended`. `dialogue:relation` is handled by the characters module through `id` and by
the town module through `townId`; AI social outcomes fire the same event.

## Adding content

- Add a line pool under `voices.<voice>.lines.<topic>`.
- Add a voice in `voices`, map personalities in `voiceByPersonality`, or add a behavior rule.
- Add a generic topic in `topics`; it needs a matching voice topic key.

Keep the data file strict JSON. No `Math.random`; all picks use `engine.rng`.
