# NPC Intelligence — Phases 1–5: Runtime, Cards, Conversation, Memory, Save Integration & Advanced Intelligence

This folder holds the NPC intelligence layer (character cards, memory, conversation,
validation and optional providers). **Phase 1 is the local inference runtime. Phase 2 adds
cards. Phase 3 separates card-aware chat into `aiConversation` and adds memory. Phase 4
auto-creates cards/memory on NPC save and adds custom/API providers. Phase 5 adds capability
tiers, context/knowledge boundaries, structured response validation, witnessed events, gossip
foundations, emotional state and model summaries.** The People panel's Converse action uses
this layer first and falls back to the deterministic `dialogue/` module when AI is unavailable
or fails.

## Service layer and card module

The engine's rule is *one module owns exactly one JSON-safe state slice, never calls
another module, and everything it owns is saved*. A language model must not be part of a
save file, must not be required for the game to run, and must not be able to write game
state. The runtime (`npc/intelligence/`) is therefore a **service**, registered nowhere in
`buildEngine()`, with no slice and no engine events.

Character cards and memory are different: they are persistent game data.
`npc/npc.js` is a real module (`npc`, slice `{ cards, memories, last, lastMemory,
updatedAtTick, lastError }`) registered in `buildEngine()`. It stores only validated cards
and memory records; the model never touches the slice directly. They travel with saves and
survive reloads. Short-term card-aware chat is its own module, `npc/aiConversation.js`
(`aiConversation`, slice `{ active, last, updatedAtTick }`); it stores messages but never
calls the model or reads cards/memory.

Deterministic dialogue (`dialogue/`) is untouched.

## Files

| File | Role |
|---|---|
| `intelligence/model_catalog.js` | The only place model ids live. Hardware → model selection, fallback chain, compatibility warnings. Pure data/rules, no I/O. |
| `intelligence/llm_runtime.js` | Main-thread service: WebGPU probe, model load, progress, one-at-a-time generation, cancellation, cache inspection, custom model definitions. Exposes `window.NpcLlmRuntime`. |
| `intelligence/api_runtime.js` | Explicit optional OpenAI-compatible API provider with streaming, cancellation and no automatic fallback. Exposes `window.NpcApiRuntime`. |
| `intelligence/llm_worker.js` | Module worker. Hosts WebLLM's `WebWorkerMLCEngineHandler` so inference never blocks the game thread. |
| `intelligence/character_card_manager.js` | Pure card rules: snapshot from game data, prompt, JSON parse/validate, inference filtering, merge/user edits, voice prompt and the Phase 2 reply guard. Exposes `window.NpcCharacterCards`. |
| `intelligence/memory_manager.js` | Pure memory rules: schema/defaults, retention/compaction, keyword retrieval, relationship snapshots, emotional state, model summaries, deterministic interaction classification, gossip relay and validated model memory proposals. Exposes `window.NpcMemory`. |
| `intelligence/capabilities.js` | Basic/standard/advanced model profiles: context, tokens, structured output and summary budgets. |
| `intelligence/context_builder.js` | Minimal conversation context with card facts, retrieved memory, evidence index and unknown boundaries. |
| `intelligence/response_validator.js` | Plain/structured reply validation: emotion, evidenced claims, memory proposals, advisory-only actions and offer guard. |
| `npc.js` | Game module `npc`: card + memory persistence keyed by NPC id, duplicate protection, legacy/corrupt recovery, export/import helpers. |
| `aiConversation.js` | Game module `aiConversation`: one short-term card-aware conversation, recent messages and end summary; no model calls or memory writes. |
| `schemas/character_card.schema.json` | Documented schema for the card and its provenance fields. |
| `schemas/npc_memory.schema.json` | Documented schema for persistent memory records. |
| `data/default_character_card.json` | Valid template card used as a shape reference and test fixture. |
| `vendor/web-llm/index.js` | Vendored WebLLM 0.2.89 ES module (Apache-2.0). Served locally; no CDN or API key. |
| `vendor/web-llm/LICENSE` | WebLLM licence. |

The runtime dynamically imports the vendor bundle only when the player opens the AI panel
or starts a model, so the 6.8 MB library is not parsed during normal play.

## Character cards (Phase 2)

**One card per existing NPC id.** Saving the same NPC twice updates the card; it never
creates a duplicate. The card separates provenance explicitly:

- **Game facts:** name, id, role/occupation, level, relation, location, factions,
  established personality archetype/traits, behavior axes, authored greeting/topics and
  imported character-memory history. These are read-only in the UI and cannot be written
  by the model.
- **Game background:** only if the game actually establishes one. Otherwise
  `source: "unknown"`; the model's interpretation goes to `inferred_background` instead.
- **Model interpretation:** inferred background, values, speech style, motivations,
  behavior rules, fears, weaknesses, extra traits and sample lines, marked
  `llm_inferred` / `verified: false`. Fears and weaknesses are interpretive only; they
  cannot add new world facts, enemies, quests or secret lore.
- **User edits:** changed inference fields are marked `user` / `verified: true` and survive
  regeneration. Game facts are refreshed from live NPC data on save/regenerate.

Generation flow:

1. The manager builds a snapshot from the existing character or authored town profile
   (`town.npcProfile`), current relation/level/factions, authored greeting/topics and the
   NPC's existing memory interactions.
2. The prompt lists the established facts, opposite trait pairs and strict boundaries
   (no quests, items, rewards, world events or lore invention).
3. The model is asked for one JSON object. The UI tries the strict JSON schema first, then
   plain JSON mode, then a plain-text JSON request. This fallback matters: Qwen2.5-3B on
   WebLLM 0.2.89 rejected the grammar-constrained formats with
   `GrammarMatcherInitError`, while the plain-text request produced valid JSON.
4. `parseResponse` accepts fences/prose around the object, repairs trailing commas and
   ignores every non-inference key. Facts cannot be smuggled in.
5. Inferred traits that duplicate or directly oppose an established trait are dropped.
6. The validated card is saved through the `npc` module; the UI renders facts, provenance
   chips, editable inference fields, copyable JSON and an export button.
7. **Create basic card (no AI)** builds a valid card from game facts only, so the feature
   works when WebLLM is unavailable or not loaded.

The in-character test now lives in **Converse AI** (Phase 3). It builds an in-character
system prompt from the card, retrieves this NPC's memories and runs short local
conversations. Because a 3B model can still invent an offer, replies include a minimal guard:
explicit work/quest/reward/item offers are rejected, retried once with a correction, and
otherwise replaced by a safe in-character refusal. Phase 5 replaces this with the full
context builder/response validator.

Editing is via the inference fields (background, speech, values, motivations, rules,
traits, sample lines). The JSON view is read-only; export produces a standalone card file.
Facts remain engine-owned even if the JSON text is copied elsewhere. Card editing is in the
**Cards** panel; **Converse AI** from a selected card opens the separate Phase 3
conversation panel.

## AI Conversation (Phase 3)

- The `aiConversation` module owns one active short-term conversation: NPC/card, up to 24
  user/assistant messages, turn count, linked memory id and a small `last` summary. It is
  saved with the game, so reopening the panel resumes the recent exchange.
- The UI builds the local prompt from the card plus retrieved persistent memories plus the
  recent history. It then runs the same controlled generation and Phase 2 unsupported-offer
  guard as before. The module itself never calls the model or touches cards/memory.
- The conversation panel shows the card list, generated replies, "Recalled" memory lines
  for the last message, and this NPC's stored memory. **Remember last exchange** can ask the
  model for a structured memory proposal; it falls back to deterministic classification.
  Memory extraction now shows a live character-count progress and remains cancellable.
- **In-play Converse is AI-first.** The People panel's Converse button opens this panel when a
  provider is ready; if no provider/model/card is available, or generation fails, it falls
  back to the deterministic dialogue. The panel also has a **Standard dialogue** button for an
  explicit fallback. A basic card is created automatically for an NPC who does not have one.
- **AI exchanges now affect game properties through engine events, not model output.** Every
  successful exchange consumes one point of the shared per-NPC daily social budget and applies
  a bounded relation delta (`dialogue:relation`). Threat/insult/theft/help/promise keep their
  stronger outcomes; ordinary friendly exchanges apply +1, ordinary hostile wording applies -1.
  Threats also apply a reputation penalty and faction/location standing (`dialogue:outcome`),
  while insults apply a smaller reputation penalty. The panel shows remaining patience and the
  last exchange's effect. The characters module listens to `dialogue:relation` once; a duplicate
  listener that applied every relation change twice was removed.
- **Provider labels are explicit.** Cards, Converse AI and the HUD show API mode and warn that
  prompts/cards/memories leave the device when the API provider is selected.
- **Downloaded-model picker.** The local model dropdown groups models downloaded on this
  device first, offers a "downloaded only" filter, and lets the user pick any catalogue or
  custom model explicitly instead of relying on automatic hardware selection.

## Persistent memory (Phase 3)

One record per NPC (`npc.memories[id]`), saved with the game and isolated from other NPCs:

- **Relationship snapshot:** value/band/type copied from the engine's current relation,
  marked `source: "game"`. It is not authoritative; `characters` still owns relations.
- **Episodic memories:** `{ id, event, importance 1-10, kind, timestamp, source, confidence,
  tags }`. Kinds include threat, promise, help, insult, theft, trade, personal and more;
  sources include conversation, witnessed, told, rumor, faction report and game event.
- **Knowledge:** facts with source and confidence (`witnessed`, `told`, `rumor`, ...).
- **Commitments:** promises, debts, threats and agreements with an open/kept/broken status.
- **Opinions:** subject/sentiment/reason.
- **Summary:** a short deterministic compaction summary of key events/knowledge/commitments.
- **IDs and importance:** `memory_0001`-style ids and importance 1-10. 1-2 is discarded,
  3-5 may be compacted, 6+ is persistent; the hard cap is 200 episodes.
- **Retrieval:** keyword/tag overlap plus importance and recency, with open commitments and
  recent interactions prioritized. No vector database. `contextLines()` turns results into
  prompt text; the UI also displays which memories were recalled.
- **Proposals:** deterministic classification stores obvious threats/promises/help/insults/
  identity/trade without a model. The model can propose JSON memories (importance, kind,
  event, tags, knowledge, commitment, opinion); the manager clamps, validates, rejects
  unsupported low-importance/empty records and removes exact/near-duplicate events. Threat/
  promise importance 6+ is auto-stored after a reply; smaller events use the button.
- **Information boundaries:** each NPC only retrieves its own record. Source tags and the
  per-NPC store are the foundation for Phase 8 witnessed/rumor/faction-report sharing.

### Temporary / unnamed NPC memories

- Unnamed NPCs (procedural populace, encounters, beasts) are tracked from
  `character:spawned` events. Their memory records are written to localStorage under
  `npc_temp_memories_v1:<save seed>`, not to the saved game slice. The cache stores the
  memory plus the NPC's location id.
- `getMemory`, `hasMemory`, `listMemories`, `memoryCount` and `removeMemory` include the local
  temporary store, so conversation, witness memories and the memory panel work normally.
- `character:tempCleared` removes the listed temporary memories; `location:visited` also
  removes temporary memories whose location differs from the new area. This is the
  "erased when the player leaves the area" behavior. The dialogue module clears that NPC's
  social-usage entry at the same time.
- Saving/keeping an NPC (`character:saved` / `registerSavedNpc`) promotes its local memory
  into the persistent game slice and removes the local copy. `syncTempNpcs()` is called after
  load so existing temporary NPCs are recognized without a spawn event.
- The active AI conversation for a temporary NPC is closed when that NPC is temp-cleared.


## Phase 4: saving an NPC

- The game People panel has a **Keep** action for temporary populace NPCs. It records the
  NPC in the ledger (which promotes it to a saved Named NPC) and calls the normal save path.
- Authored town residents are **not** Keep targets. They live in the `named` world-record
  module, use live characters marked `journalExempt: true`, and are excluded from cards,
  the 20-slot journal, ledger and residences. `npc.canSave(id)` returns `{ reason: "named" }`
  and `registerSavedNpc()` refuses them.
- `characters.save()` now emits a compact character snapshot in `character:saved`
  (identity, role/occupation, personality/traits/behavior, relation/level, factions,
  locationId, counters and the last 20 interactions).
- The `npc` module listens to `character:saved`: if no card exists it creates a **basic**
  card (game facts only, no model call), creates/updates the memory record, and imports up
  to 20 existing interactions with mapped kinds/importance. Existing cards, inference and
  memories are preserved; repeated saves do not duplicate records or imported events.
- The game UI then refreshes the card with the resolved location/factions and player name.
  Model-assisted enrichment remains an explicit Cards action, so saving never waits for or
  requires a model.
- Works in the game and debug flows because it is an engine event, not a UI-only hook.

## Optional custom local models and API endpoints

- **Custom WebLLM model:** the AI panel accepts a label, model id, model URL and model
  library (wasm) URL, plus optional GPU memory. Definitions are stored in
  `npc_ai_custom_models_v1` and loaded through a WebLLM `appConfig` addition. They are
  third-party executable artifacts; the UI warns and only loads after an explicit click.
- **OpenAI-compatible API:** the AI panel can configure a base URL, model and optional key,
  test `/models`, and stream `/chat/completions`. API mode is explicitly selected; there is
  no automatic fallback. Prompts, cards and memory context are sent to that server only after
  the player connects. The key is kept in memory, optionally in localStorage when "Remember
  the key" is checked, and is never written to game saves or status snapshots.
- **Local model-server discovery:** **Detect local model servers** probes Ollama
  (`127.0.0.1:11434`), LM Studio (`:1234`), llama.cpp (`:8080`) and a generic local server
  (`:8000`), lists `/v1/models`, and populates the detected-model dropdown. This is the path
  for Ollama/GGUF models: WebLLM cannot load GGUF or Ollama model files directly. Pick a
  detected model and press **Connect API**.
- **User-designated model folders:** the AI panel's **Use model folders on this PC** section
  stores folder paths and asks the bundled local server (`test/serve.cjs`) to scan them. The
  scanner recognizes Ollama manifests, `.gguf` files and MLC folders (`mlc-chat-config.json`).
  Ollama entries connect through the API; MLC folders are exposed under
  `/api/models/serve/<token>/` for WebLLM; GGUF entries are listed with guidance because
  WebLLM cannot load GGUF directly. The folder list is stored in
  `npc_ai_model_folders_v1`, not hardcoded to one machine. Set **Local server URL** to
  `http://127.0.0.1:8765` when the game is opened from `file://` or another host; the
  endpoints allow CORS. A `NetworkError` means the server is not running or the URL is wrong.
- **Reasoning models:** Qwen 3.5 and similar Ollama reasoning models can spend the whole
  token budget on hidden reasoning and return empty content. The API panel's **Disable model
  thinking/reasoning** option (default on for local endpoints) sends
  `reasoning_effort: "none"`, which returns the visible reply. The option is not sent to
  remote endpoints.
- **Provider preference:** local by default, stored under `npc_ai_provider_v1`. Switching is
  disabled while a request or model load is running. If a provider fails, the failure stays
  in that provider; the other one is not silently contacted.
- **Local provider:** catalogue models or a saved custom model; first use downloads weights
  and caches them. Offline after caching only if the page shell is also available.
- **API provider:** requires network by definition; do not claim offline operation in this
  mode.



The catalogue is deliberately small: one 3B-class model, two fallbacks and a last resort.

| Key | WebLLM model id | Params | Approx. download | WebLLM VRAM estimate | Min. reported RAM | Licence |
|---|---|---|---|---|---|---|
| `quality` | `Qwen2.5-3B-Instruct-q4f16_1-MLC` | 3B | 2.1 GB | 2.5 GB | 8 GB | Apache-2.0 |
| `balanced` | `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` | 1.5B | 1.3 GB | 1.6 GB | 4 GB | Apache-2.0 |
| `light` | `Llama-3.2-1B-Instruct-q4f16_1-MLC` | 1B | 750 MB | 879 MB | 4 GB | Llama 3.2 Community |
| `minimal` | `SmolLM2-360M-Instruct-q4f16_1-MLC` | 0.36B | 320 MB | 376 MB | 2 GB | Apache-2.0 |

Sizes are estimates for the UI; WebLLM downloads the actual MLC artefacts and reports real
progress. `vram_required_MB` is WebLLM's own estimate, not a measurement of the device.

Selection:

- No WebGPU or no GPU adapter → local AI unavailable, nothing downloads.
- Software/fallback adapter → `minimal`.
- Reported device memory ≥ 8 GB, or memory not reported → `quality`.
- 4–7 GB → `balanced`.
- < 4 GB → `minimal`.
- An explicit player choice is stored in `localStorage` (`npc_ai_model_v1`) and always wins.
- Changing hardware or a failed load can be retried with a smaller model from the UI. The
  runtime **never silently downloads a second model**.

`navigator.deviceMemory` is capped and not reported by every browser, so the panel labels
it as reported memory and shows warnings rather than claiming a device can run a model.

### Why these models

WebLLM's prebuilt list was compared on parameter count, WebLLM's VRAM estimate, context
window, licence and instruction/JSON tuning. Qwen2.5-3B-Instruct was chosen as the quality
default: it fits a 4k context in ~2.5 GB and is tuned for instruction following and JSON,
which later phases need. A 4B-class alternative (Phi-3.5-mini, 3.8B) needs ~3.7 GB VRAM for
4k context (its 1k variant is the only low-memory option) and was not shipped because the
smaller context would truncate character cards and memory. Only the 3B model has been run
end-to-end here; the smaller entries are compatibility fallbacks and still need benchmarking
on their target hardware. The catalogue is deliberately easy to change.

## Phase 5: advanced intelligence

- **Capability tiers:** `basic`, `standard`, `advanced` scale history/memory limits, tokens,
  paragraphs, summary budget and whether structured output is allowed. Catalogue models
  declare a tier; custom definitions and API configs expose a capability selector. Advanced
  models get more expressive room; they do not get any additional authority.
- **Context boundaries:** `context_builder.js` sends only the card facts, retrieved memories,
  recent history and an evidence index. It lists explicit unknowns (inventory, gold, quests,
  faction standing, unwitnessed events, other NPC secrets, player intentions). Basic models
  get a short context; advanced models get more history/memories.
- **Structured dialogue:** advanced models may return JSON with `dialogue`, `emotion`,
  `intensity`, `claims`, `memory_proposals` and `action_proposals`. Plain text is always an
  acceptable fallback. Claims must cite evidence ids from the context; unverified claims are
  marked/dropped. Memory proposals are validated by the memory manager. Action proposals are
  advisory only; state-changing fields (stats, gold, quests, items, relation, damage, prices,
  rewards) are rejected.
- **Emotion and relationship continuity:** validated emotion/intensity is stored on the
  assistant message and in the NPC's `emotional_state`; the relationship snapshot is refreshed
  every turn. The next context includes mood. The game engine remains authoritative for the
  actual relation value.
- **Witnessed events:** the `npc` module listens to `crime:witnessed` and `world:incident`.
  Only listed witnesses/participants get a `witnessed` episode, knowledge and a negative opinion
  where appropriate. An event does not spread automatically.
- **Gossip foundation:** `NpcMemory.shareEpisode()` and `npc.shareMemory()` relay one episode
  as `rumor`/`faction_report`/`told`, reduce importance/confidence, tag `shared`, record
  `sharedFrom`/`viaNpcId`, dedupe and emit `npc:memoryShared`. This is the API for later rumor
  and faction-report channels.
- **Summaries:** deterministic compaction remains; "Summarize memory with AI" creates a
  model-written summary. Model summaries survive compaction, are marked stale when new events
  arrive, and can be rebuilt deterministically. The memory panel exposes summary source,
  model and staleness.
- **UI:** conversation messages show validated emotion; the memory panel shows mood, summary
  status and counts; conversation actions include memory extraction and summary rewriting.

## Load, cache and the meaning of "offline"

1. The player opens **Local AI** in the HUD and picks a model (or leaves it automatic).
2. The runtime creates the worker, imports the local WebLLM bundle, then WebLLM downloads
   model artefacts from Hugging Face **once** and caches them with the browser Cache API.
3. Progress is streamed to the page (download %, phase, text). The UI stays responsive
   because inference and weight loading happen in the worker.
4. Starting the same model later reads the cache; loading is much faster and does not need
   the network.
5. **First launch is not fully offline**: no browser can run weights it does not have. The
   game page and library are local, but the first model acquisition needs internet. When
   the game is distributed as a desktop app, the weights can be bundled with the installer;
   until that exists, do not claim first-launch offline operation.

In **local mode** everything stays on the device: prompts, completions, dialogue and NPC
memory never leave it. The local runtime source has no remote inference client, API key or
cloud fallback; the Node test asserts it contains no `fetch(` or remote URL. The optional API
provider is a separate service under `intelligence/api_runtime.js` and is used only when the
player explicitly selects and connects it.

Browser storage is evictable (private windows, storage pressure, user cleanup). The panel
reports cached/not cached per model and can delete cached weights explicitly.

## Runtime API

`window.NpcLlmRuntime`:

| Method | Purpose |
|---|---|
| `detectHardware(force?)` | Probe WebGPU, adapter, reported memory and storage quota. Resolves hardware info. |
| `recommendation()` | `{ key, reason }` for the probed hardware. |
| `initialize(modelKey?)` | Probe, choose, load. Accepts `"auto"`, a catalogue key, a saved `custom:<id>` key, or a custom model definition object. Resolves `{ ok, model?, fallback?, cancelled?, error? }`. |
| `generate({ messages, temperature?, top_p?, max_tokens?, repetition_penalty?, seed?, response_format? })` | Streaming generation. Resolves `{ ok, text, usage, statsText, cancelled, model, durationMs, error? }`; does not throw for expected failures. Refuses a second concurrent request with code `busy`. |
| `cancel()` | Cancel a load (terminates the worker) or interrupt the current generation. |
| `unload()` | Unload the model and terminate the worker; cached weights stay. |
| `cacheStatus()` | `{ quality: boolean, ... }` via WebLLM's cache inspector. |
| `deleteCachedModel(key)` | Delete one model's cached artefacts. Refuses while that model is loaded. |
| `customModels()` / `saveCustomModel(def)` / `deleteCustomModel(key)` | Manage user-defined WebLLM model definitions. |
| `customCacheStatus(model)` / `deleteCustomModelCache(model)` | Inspect/delete cached weights for a custom definition. |
| `status()` | JSON-safe snapshot: state, phase, progress, hardware, selected/ready model, error, last result. |
| `isReady()` | True when a model is loaded and generation can start. |

`window.NpcApiRuntime` (optional OpenAI-compatible provider) exposes
`initialize({baseUrl, model, apiKey?, rememberKey?})`, `saveConfig()`, `testConnection()`,
`generate()`, `cancel()`, `disconnect()`, `status()` and `isReady()`. It emits the same
`npcai:*` window events. `initialize` performs no network request; `generate`/`testConnection`
do. The active provider is selected explicitly in the UI; there is no automatic fallback.

Window events (for UI and dialogue integration): `npcai:state`, `npcai:progress`,
`npcai:ready`, `npcai:error`, `npcai:generating`, `npcai:chunk`, `npcai:generated`,
`npcai:generationFailed`, `npcai:generationCancelled`, `npcai:cancelled`, `npcai:unloaded`.

Generation uses controlled settings (default `temperature 0.7`, `top_p 0.9`,
`max_tokens 256`, `repetition_penalty 1.05`) and streams through the worker or API. Card and
memory generation use JSON mode where available, with validated plain-text fallbacks; game
facts are never taken from model output.

## UI

- HUD **AI** button with a status dot (idle / loading / ready / error) and an explicit
  **Provider** selector: Local WebLLM or OpenAI-compatible API.
- Local modal reports WebGPU, adapter, memory, storage, selected model, estimated size,
  licence, cache state, warnings, progress, phase text and errors.
- Recovery: recheck hardware, retry, stop loading/response, unload, try a smaller model,
  delete cached weights, custom model definitions, API connect/disconnect/test.
- **Test inference** sends one prompt to the active provider and prints the streamed answer
  with stats.
- The deterministic game is never blocked; closing the panel does not unload the model.
- New game / save load closes the panel but does not touch cached weights or the loaded
  model (AI is shared across NPCs and saves).

## Tests

```sh
node test/npc-ai.test.cjs
node test/npc-cards.test.cjs
node test/npc-memory.test.cjs
node test/ai-conversation.test.cjs
node test/npc-save-integration.test.cjs
node test/api-runtime.test.cjs
node test/custom-models.test.cjs
node test/npc-phase5.test.cjs
```

`npc-ai` uses fake WebLLM/worker adapters, so it downloads no weights and needs no GPU.
It covers: catalogue integrity and selection, fallback chains, compatibility warnings,
loading progress, generation, invalid messages, duplicate-request refusal, generation
cancellation, initialization failure, cancelled loading, unsupported hardware, saved model
choice, worker crash recovery, cache inspection/deletion, structured response-format
passthrough, and the absence of remote inference code.

`npc-cards` covers: snapshots from generated characters and town profiles, prompt contract,
JSON parsing/fences/aliases/repair, fact-smuggling rejection, inferred-trait filtering,
limits/clamping, template validation, user edits and regeneration preservation, the voice
prompt and offer guard, module save/update/remove, engine save/load persistence, legacy
saves without the slice, corrupted-card recovery, and export/import.

`npc-memory` covers: schema/defaults, deterministic classification (threat/promise/help/
insult/identity/trade), importance and compaction, exact/near-duplicate rejection, keyword
retrieval and context lines, relationship snapshots, model proposal parsing/clamping, module
save/load/isolation, legacy saves without memory, corruption and export/import.

`ai-conversation` covers: active conversation start/message/trim/close, turn counts, memory
linking, events, save/load round-trip and legacy saves without the slice.

`npc-save-integration` covers: automatic card/memory creation from `character:saved`,
imported interaction kinds/importance, duplicate suppression, preservation of existing
cards/user inference, location/faction refresh, empty-history NPCs and missing snapshots.

`api-runtime` covers: config validation, no network during initialize, streamed replies,
busy refusal, HTTP failures, JSON-mode forwarding, key redaction and disconnect.

`custom-models` covers: definition validation/storage, WebLLM appConfig record, custom-key
reload, cache inspection/deletion and URL requirements.

`npc-phase5` covers: capability tiers, emotional state, model-summary staleness, gossip
relay, context/evidence unknown boundaries, structured reply validation, rejected
state-changing actions, witnessed crime/incident memory and save/load isolation.

Manual acceptance (Chrome/Edge with WebGPU):

1. Open the game, enter the world, open **Local AI**.
2. Confirm WebGPU/adapter/memory/storage fields populate and a model is recommended.
3. Load the model. Watch download and initialization progress; the page must stay usable.
4. Run **Generate locally**; confirm a response streams and stats appear.
5. Reload the page, reopen the panel, load the same model. It must load from cache. Then
   go offline (DevTools → Network → Offline), reload, load and generate again. The page
   shell must already be loaded/cached by the server or desktop wrapper; the model weights
   themselves must not need the network.
6. Test Stop during generation, Unload, and Delete cached weights.
7. Open **Cards**, generate a card for three different NPCs, edit one inference field, save,
   quick-save and reload. Confirm all cards return with the edit.
8. Open **Converse AI**, choose each card and use the same prompt. Voices must differ; an
   explicit offer of work/reward must be blocked or corrected.
9. Tell one NPC a clear threat or promise. Confirm it is remembered automatically at
   importance 6+, or press **Remember last exchange** for a smaller event. Confirm the
   memory list and the "Recalled" line update.
10. Quick-save, reload the page and continue. Reopen **Converse AI** for that NPC: the memory
    must still be there and be recalled on a related question. Open a different NPC and
    confirm its memory record is empty.
11. Create a basic card without loading a model, export one card, then delete it. Confirm
    the NPC, memories and game save are unchanged.
12. Test a browser without WebGPU: the panel must explain the limitation and the game must
    remain fully playable.
13. Keep a temporary populace NPC (People → Keep). Confirm the ledger records it and a basic
    card + memory record with imported interactions appear; reload and confirm persistence.
14. Switch to API mode with a trusted OpenAI-compatible endpoint. Confirm the warning, that
    no request happens before Connect, that a test prompt streams, and that Disconnect leaves
    local mode available. Check the key is absent from saves/status.
15. Define, save and load a custom WebLLM model only from sources you trust; verify the
    definition persists and invalid URLs are rejected.

## Verification record (2026-12-13)

Environment: Chrome 152 (OpenCode in-app browser), Windows, NVIDIA Ampere GPU, 16 GB
reported device memory, served from `http://127.0.0.1:8765/`.

| Check | Result |
|---|---|
| Hardware probe | WebGPU available, adapter `nvidia · ampere`, ~2.5 GB model estimate, 3B recommended |
| First model download | Qwen2.5-3B, 62 shards, about 1.6 GB reported fetched, roughly 5 minutes, cached |
| First generation | 31.6 s total, 27.6 s time-to-first-token (shader/model warm-up), 5.4 decode tok/s |
| Warm generation | 5.6 s total, 23 prefill tok/s, 7.4 decode tok/s |
| Cancel generation | stopped in 0.8 s, partial text kept, `cancelled: true`, UI showed `[generation stopped]` |
| Cached reload | 62 `Loading model from cache` progress events, no download phase, ready |
| Generation after reload | returned the requested word; **0 new network requests** (79 before, 79 after) |
| Console | no errors during probe, download, load, generation, cancel or unload |
| Unload | engine unloaded, cached weights remained, forget button enabled |
| Three cards | Garrick Thorne, Mira Vale and Mara Vell generated from authored town profiles; distinct roles/voices/inferences |
| Structured output | strict JSON schema and WebLLM JSON mode failed with `GrammarMatcherInitError`; the plain-text JSON fallback produced valid cards |
| Editing | Mara's speech, values and inferred traits edited; saved as `source: "user"`, `verified: true` |
| Persistence | quick-saved, reloaded the page and continued: all 3 cards returned with the user edit |
| Voice test | same question gave distinct responses from Mara, Garrick and Mira; a work-offer draft was blocked/retried |
| Conversation split | card chat moved to the `aiConversation` panel; Cards → Converse AI opens it for the selected card; no card-chat controls remain in the Cards panel |
| Memory write | Garrick's threat was auto-classified as a threat and stored at importance 8 with an open commitment and negative opinion |
| Memory retrieval | a later question recalled 3 memory lines and the model answered that the player had threatened to burn the Hunter's Guild |
| Memory persistence | quick-saved, reloaded, continued: Garrick's episode/commitment, conversation history and active conversation all returned |
| Memory isolation | Mara's record was empty; she had no knowledge of the threat to Garrick |
| Model memory proposal | "Remember last exchange" produced valid structured memory JSON; near-duplicate model wording is rejected by the manager (also unit-tested) |
| Keep NPC | Brenna at Reedwater Ford was kept through the ledger; card count rose and a memory record with 2 imported interactions appeared |
| Save persistence | quick-saved, reloaded, continued: Brenna's basic card and imported memory returned |
| API provider | local mock OpenAI-compatible endpoint: connected explicitly, generated a test reply, generated a card and auto-saved a promise memory |
| API privacy | API key was not stored without the remember box; status/snapshots did not contain the key |
| Custom model UI | a custom definition saved to the browser, appeared in the saved list and was removed with confirmation; no model weights were downloaded in that check |
| Capability/structured | advanced API mode returned JSON; the UI displayed `wary`, stored a validated memory proposal and showed the structured-output status |
| Memory summary | "Summarize memory with AI" rewrote the NPC summary through the advanced API; summary source/model metadata was stored |
| Witness/gossip tests | direct crime event created only witness memories; incident participants stored witnessed episodes; gossip relay produced a lower-confidence rumor with `sharedFrom`/`viaNpcId` and deduped |
| Regression | 60 Node test files pass |

Not verified in this environment: a genuine network-off reload (the in-app browser exposes no
offline emulation), a device without WebGPU, the 1.5B/1B/360M models, and card generation for
a procedurally spawned NPC in the browser (covered by the Node snapshot tests).

## Known limitations (Phases 1-5)

- The People panel's **Converse** action now uses AI first and falls back to the deterministic
  `dialogue` module when the provider is unavailable, a card cannot be created, or generation
  fails. The AI panel's **Standard dialogue** button forces that fallback. AI social outcomes
  are intentionally bounded and deterministic; the model never writes relation, reputation or
  faction state directly.
- Saving an NPC automatically creates a **basic** card plus memory; model-assisted card
  enrichment is manual. This keeps saving fast/offline and avoids surprising downloads.
- One generation at a time per active provider, one loaded model at a time. Short-term
  conversation history is capped at 24 messages and saved with the game; it is not long-term
  memory.
- Memory retrieval is keyword/tag + importance/recency, not semantic. Related wording can
  miss; the UI exposes what was recalled. A vector store is deliberately deferred.
- Memory is per NPC and isolated. Crime/world witnesses now push `witnessed` memory and
  `shareMemory` supports rumor/faction relays, but faction/world gossip automation and
  delayed transmission are still planned.
- Relationship snapshots are copies, not authoritative. Only the existing relation value is
  stored; trust/respect/fear/hostility axes are not invented.
- Structured output is optional for advanced models; basic/standard models stay plain text.
  The conversation is still a sandbox, not the deterministic in-play dialogue path.
- Claims without valid context evidence are marked/dropped; action proposals are advisory
  only and cannot change state. Dialogue text itself can still contain softer unsupported
  detail that no claim/offer guard catches.
- Qwen2.5-3B + WebLLM 0.2.89 rejected grammar-constrained JSON in this environment; card and
  memory generation fall back to plain-text JSON. Every result is parsed and validated.
- Custom WebLLM models depend entirely on the URLs/model library the player supplies; bad or
  incompatible MLC artifacts fail at load. They are third-party executable code.
- API mode is not offline and sends prompts, cards and memory context to the configured
  server. Only OpenAI-compatible `/chat/completions` (SSE or JSON) is supported. The key is
  memory-only unless explicitly remembered; it is never in game saves/status.
- Provider switching is explicit; there is no automatic local→API or API→local fallback.
- Model quality varies. Small fallback models may produce bland/repetitive interpretation or
  poor recall phrasing; established facts and stored memories remain correct because the
  engine supplies and retrieves them.
- The library and model are not service-worker bundled. If the page itself is served from
  a remote host, loading the page still needs the network unless the host provides an app
  cache/desktop wrapper. Model weights are browser-cached separately.
- Download sizes are estimates; the real download depends on the MLC artefacts and may
  change when WebLLM updates.
- WebLLM and its wasm/model artefacts are third-party code; the vendored bundle is version
  pinned to 0.2.89 (Apache-2.0, licence included).

## Next phases

The in-play AI-first Converse path is now wired, with deterministic fallback and bounded social
outcomes. The remaining integration work is to expand automatic witness/rumor/faction-report
propagation (Phase 8), add richer engine-approved social or relationship outcomes, and add a
first-class on-disk model-folder picker (the current UI lists browser-cached/downloaded models
and accepts custom model URLs for local MLC folders). The runtime only produces text; validators and the game engine own
resulting state.
