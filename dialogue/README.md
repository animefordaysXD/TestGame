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
  startedAtTick, updatedAtTick
}
```

## API

| method | meaning |
|---|---|
| `start(npcSnapshot)` | Pick a voice/greeting, build options, emit `dialogue:started` + `dialogue:talked` |
| `choose(optionKey)` | Resolve a topic/line; return `{ action: "trade"\|"attack"\|"leave" }` for the UI |
| `end()` | Close the conversation |
| `current()` / `status()` | JSON-safe view |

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
characters slice. `customTopics` are the authored town topics; generic topics are always
added. `allowAttack: false` hides the Attack option for town NPCs.

## Events

`dialogue:started`, `dialogue:talked`, `dialogue:topic`, `dialogue:relation`,
`dialogue:ended`. `dialogue:relation` is handled by the characters module for procedural
NPCs; town NPCs ignore it.

## Adding content

- Add a line pool under `voices.<voice>.lines.<topic>`.
- Add a voice in `voices`, map personalities in `voiceByPersonality`, or add a behavior rule.
- Add a generic topic in `topics`; it needs a matching voice topic key.

Keep the data file strict JSON. No `Math.random`; all picks use `engine.rng`.
