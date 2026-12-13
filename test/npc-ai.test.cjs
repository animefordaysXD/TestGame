/* Node tests for the offline NPC intelligence runtime (Phase 1).
   Uses fake WebLLM/worker adapters: no model download and no GPU are needed.
   Run: node test/npc-ai.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const Catalog = require("../npc/intelligence/model_catalog.js");
const { createRuntime } = require("../npc/intelligence/llm_runtime.js");

const ROOT = path.resolve(__dirname, "..");

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function fakeEngine(chunks) {
  const state = { interrupted: false, unloaded: false, request: null };
  return {
    state,
    chat: {
      completions: {
        create: async (request) => {
          state.request = request;
          return (async function* () {
            for (const text of chunks || ["Hello", " there"]) {
              if (state.interrupted) return;
              yield { choices: [{ delta: { content: text } }] };
            }
            yield { choices: [{}], usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 } };
          })();
        }
      }
    },
    runtimeStatsText: async () => "prefill: 12 tok/s, decode: 9 tok/s",
    interruptGenerate() { state.interrupted = true; },
    unload: async () => { state.unloaded = true; }
  };
}

function fakeLibrary(options = {}) {
  const calls = { create: 0, cacheChecks: 0, deleted: [] };
  let index = 0;
  return {
    calls,
    CreateWebWorkerMLCEngine: async (worker, modelId, config) => {
      calls.create += 1;
      if (options.onCreate) options.onCreate(calls.create, modelId, config);
      if (config && typeof config.initProgressCallback === "function") {
        config.initProgressCallback({ progress: 0.1, text: "Fetching param cache[1/2]" });
        config.initProgressCallback({ progress: 0.6, text: "Loading model from cache[1/2]" });
      }
      if (options.createError) throw options.createError;
      if (options.createPending) return options.createPending.promise;
      const engine = options.engines && options.engines[index++];
      return engine || fakeEngine();
    },
    hasModelInCache: async (modelId) => {
      calls.cacheChecks += 1;
      if (options.cache) return !!options.cache[modelId];
      return true;
    },
    deleteModelAllInfoInCache: async (modelId) => { calls.deleted.push(modelId); }
  };
}

function fakeWorker() {
  const worker = {
    terminated: false,
    onerror: null,
    addEventListener() {},
    terminate() { worker.terminated = true; }
  };
  return worker;
}

const webgpuNavigator = (memory = 8) => ({
  gpu: {
    requestAdapter: async () => ({
      isFallbackAdapter: false,
      info: { vendor: "test-vendor", architecture: "test-arch", device: "", description: "Test GPU" }
    })
  },
  deviceMemory: memory,
  storage: { estimate: async () => ({ usage: 10 * 1024 * 1024, quota: 4 * 1024 * 1024 * 1024 }) }
});

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values
  };
}

function makeRuntime(options = {}) {
  const events = [];
  const worker = options.worker || fakeWorker();
  const lib = options.library || fakeLibrary(options.libraryOptions);
  const rt = createRuntime({
    global: { navigator: options.navigator || webgpuNavigator(options.memory) },
    storage: options.storage || memoryStorage(),
    emit: (name, detail) => events.push({ name, detail }),
    workerFactory: () => worker,
    loadLibrary: async () => lib
  });
  return { rt, events, worker, lib };
}

// ---------------------------------------------------------------------------
// 1. Catalogue and model choice

assert.equal(Catalog.modelList.length, 4);
assert.equal(new Set(Catalog.modelList.map((model) => model.key)).size, 4);
assert.equal(new Set(Catalog.modelList.map((model) => model.modelId)).size, 4);
for (const model of Catalog.modelList) {
  assert.ok(model.modelId.endsWith("-MLC"));
  assert.ok(!/^https?:/.test(model.modelId), "model ids are WebLLM catalogue ids, not URLs");
  assert.ok(model.downloadMB > 0 && model.vramMB > 0 && model.minRamGB > 0);
  assert.ok(model.summary.length > 0);
}

assert.equal(Catalog.recommend({ webgpu: false }).key, null, "no WebGPU means no local model");
assert.equal(Catalog.recommend({ webgpu: true, adapter: false }).key, null, "no adapter means no local model");
assert.equal(Catalog.recommend({ webgpu: true, adapter: true, deviceMemoryGB: 8 }).key, "quality");
assert.equal(Catalog.recommend({ webgpu: true, adapter: true, deviceMemoryGB: 4 }).key, "balanced");
assert.equal(Catalog.recommend({ webgpu: true, adapter: true, deviceMemoryGB: 0.5 }).key, "minimal");
assert.equal(Catalog.recommend({ webgpu: true, adapter: true, fallbackAdapter: true }).key, "minimal",
  "software adapters get the smallest model");

assert.deepEqual(Catalog.fallbackChain("quality"), ["balanced", "light", "minimal"]);
assert.deepEqual(Catalog.fallbackChain("minimal"), []);
assert.equal(Catalog.formatSizeMB(2505), "2.5 GB");
assert.equal(Catalog.formatSizeMB(376), "376 MB");

const unknownChoice = Catalog.resolveModel({ webgpu: true, adapter: true, deviceMemoryGB: 8 }, "does_not_exist");
assert.equal(unknownChoice.key, "quality");
assert.match(unknownChoice.reason, /Unknown model/);

const warning = Catalog.compatibility(Catalog.modelByKey("quality"), { webgpu: true, adapter: true, deviceMemoryGB: 4 });
assert.equal(warning.ok, true);
assert.ok(warning.warnings.some((text) => text.includes("recommends 8 GB")));

// The service layer must not contain a remote inference path.
const runtimeSource = fs.readFileSync(path.join(ROOT, "npc/intelligence/llm_runtime.js"), "utf8");
assert.equal(/fetch\s*\(/.test(runtimeSource), false, "the runtime must not call fetch");
assert.equal(/https?:\/\//.test(runtimeSource), false, "the runtime must not name a remote endpoint");
const workerSource = fs.readFileSync(path.join(ROOT, "npc/intelligence/llm_worker.js"), "utf8");
assert.match(workerSource, /\.\.\/vendor\/web-llm\/index\.js/);
assert.equal(/https?:\/\//.test(workerSource), false, "the worker imports only the local vendor bundle");

// ---------------------------------------------------------------------------
// 2. Load, progress, generation

(async () => {
  {
    const { rt, events, lib, worker } = makeRuntime();
    assert.equal(rt.status().state, "idle");
    assert.equal(lib.calls.create, 0, "loading is not started until asked");

    const loaded = await rt.initialize("auto");
    assert.equal(loaded.ok, true);
    assert.equal(rt.isReady(), true);
    assert.equal(rt.status().readyKey, "quality");
    assert.equal(rt.status().model.modelId, "Qwen2.5-3B-Instruct-q4f16_1-MLC");
    assert.equal(lib.calls.create, 1);
    assert.ok(events.some((entry) => entry.name === "npcai:progress" && entry.detail.phase === "downloading"));
    assert.ok(events.some((entry) => entry.name === "npcai:progress" && entry.detail.phase === "initializing"));
    assert.ok(events.some((entry) => entry.name === "npcai:ready"));
    assert.equal(rt.status().progress, 100);
    assert.ok(rt.urls.worker.includes("llm_worker.js"));
    assert.ok(!/^https?:/.test(rt.urls.worker), "the worker is local");
    assert.ok(!/^https?:/.test(rt.urls.library), "the library is local");

    const reply = await rt.generate({
      messages: [
        { role: "system", content: "You are a suspicious town guard." },
        { role: "user", content: "Good evening." }
      ]
    });
    assert.equal(reply.ok, true);
    assert.equal(reply.text, "Hello there");
    assert.equal(reply.cancelled, false);
    assert.equal(reply.usage.total_tokens, 7);
    assert.match(reply.statsText, /decode/);
    assert.ok(reply.durationMs >= 0);

    // Invalid requests are rejected without disturbing the loaded model.
    const invalid = await rt.generate({ messages: [] });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.error.code, "invalid_request");
    assert.equal(rt.isReady(), true);

    const badRole = await rt.generate({ messages: [{ role: "tool", content: "x" }] });
    assert.equal(badRole.ok, false);
    assert.equal(badRole.error.code, "invalid_request");

    // Cache inspection is local-only and reports every catalogue entry.
    const cache = await rt.cacheStatus();
    assert.deepEqual(Object.keys(cache).sort(), ["balanced", "light", "minimal", "quality"]);
    assert.equal(lib.calls.cacheChecks, 4);

    const deleted = await rt.deleteCachedModel("balanced");
    assert.equal(deleted.ok, true);
    assert.deepEqual(lib.calls.deleted, ["Qwen2.5-1.5B-Instruct-q4f16_1-MLC"]);
    const refused = await rt.deleteCachedModel("quality");
    assert.equal(refused.ok, false);
    assert.equal(refused.error.code, "model_loaded");

    const unloaded = await rt.unload();
    assert.equal(unloaded.ok, true);
    assert.equal(rt.status().ready, false);
    assert.equal(rt.status().state, "idle");
  }

  // -------------------------------------------------------------------------
  // 3. One generation at a time, and safe cancellation

  {
    const gate = deferred();
    let firstEngine;
    const library = fakeLibrary({
      engines: [undefined, undefined]
    });
    const originalCreate = library.CreateWebWorkerMLCEngine;
    library.CreateWebWorkerMLCEngine = async (worker, modelId, config) => {
      const engine = fakeEngine(["Par", "tial"]);
      const realCreate = await originalCreate(worker, modelId, config);
      firstEngine = engine;
      engine.chat.completions.create = async (request) => {
        engine.state.request = request;
        return (async function* () {
          yield { choices: [{ delta: { content: "One " } }] };
          await gate.promise;
          if (engine.state.interrupted) return;
          yield { choices: [{ delta: { content: "two." } }] };
          yield { choices: [{}], usage: { total_tokens: 2 } };
        })();
      };
      return engine;
    };

    const { rt } = makeRuntime({ library });
    await rt.initialize("light");
    assert.equal(rt.isReady(), true);

    const first = rt.generate({ messages: [{ role: "user", content: "Count." }] });
    const duplicate = await rt.generate({ messages: [{ role: "user", content: "Again." }] });
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.error.code, "busy", "duplicate requests are refused while generating");
    assert.equal(rt.status().busy, true);

    const stopped = rt.cancel();
    assert.equal(stopped, true);
    assert.equal(firstEngine.state.interrupted, true);
    gate.resolve();
    const result = await first;
    assert.equal(result.ok, true);
    assert.equal(result.cancelled, true);
    assert.equal(result.text, "One ");
    assert.equal(rt.status().busy, false);

    const notReady = rt.generate({ messages: [{ role: "user", content: "Hello" }] });
    assert.equal((await notReady).ok, true, "generation works again after cancellation");

    await rt.unload();
  }

  // -------------------------------------------------------------------------
  // 4. Initialization failures stay local and offer a smaller model

  {
    const library = fakeLibrary({ createError: new Error("WebGPU device lost") });
    const { rt, events } = makeRuntime({ library });
    const result = await rt.initialize("quality");
    assert.equal(result.ok, false);
    assert.equal(rt.status().state, "error");
    assert.equal(rt.status().error.code, "initialization_failed");
    assert.match(rt.status().error.message, /device lost/);
    assert.equal(result.fallback, "balanced");
    assert.ok(events.some((entry) => entry.name === "npcai:error"));
    assert.equal(library.calls.create, 1, "a failed model is not silently replaced with another download");
  }

  // -------------------------------------------------------------------------
  // 5. Cancelling a load terminates the worker and leaves no engine

  {
    const pending = deferred();
    const library = fakeLibrary({ createPending: pending });
    const { rt, worker, events } = makeRuntime({ library });
    const loading = rt.initialize("quality");
    for (let i = 0; i < 50 && library.calls.create === 0; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    assert.equal(library.calls.create, 1);
    assert.equal(rt.status().state, "loading");
    assert.equal(rt.cancel(), true);
    const result = await loading;
    assert.equal(result.ok, false);
    assert.equal(result.cancelled, true);
    assert.equal(worker.terminated, true);
    assert.equal(rt.status().state, "idle");
    assert.ok(events.some((entry) => entry.name === "npcai:cancelled"));
  }

  // -------------------------------------------------------------------------
  // 6. Unsupported hardware and saved choices

  {
    const { rt, lib } = makeRuntime({ navigator: {} });
    const result = await rt.initialize("auto");
    assert.equal(result.ok, false);
    assert.equal(rt.status().error.code, "unsupported");
    assert.equal(lib.calls.create, 0, "no worker or download starts without WebGPU");
  }

  {
    const storage = memoryStorage({ npc_ai_model_v1: "light" });
    const { rt } = makeRuntime({ storage, memory: 8 });
    await rt.initialize();
    assert.equal(rt.status().readyKey, "light", "a saved manual choice is honoured");
    assert.equal(storage.values.get("npc_ai_model_v1"), "light");
    await rt.unload();
  }

  // -------------------------------------------------------------------------
  // 7. Worker crash during a load rejects the load instead of hanging forever

  {
    let worker;
    const library = fakeLibrary({
      onCreate: () => {
        setTimeout(() => {
          if (worker && worker.onerror) worker.onerror({ message: "worker boot failed", preventDefault() {} });
        }, 1);
      },
      createPending: deferred()
    });
    worker = fakeWorker();
    const events = [];
    const rt = createRuntime({
      global: { navigator: webgpuNavigator(8) },
      storage: memoryStorage(),
      emit: (name, detail) => events.push({ name, detail }),
      workerFactory: () => worker,
      loadLibrary: async () => library
    });
    const result = await rt.initialize("light");
    assert.equal(result.ok, false);
    assert.equal(rt.status().state, "error");
    assert.equal(rt.status().error.code, "worker_failed");
    assert.equal(worker.terminated, true);
  }

  // -------------------------------------------------------------------------
  // 8. Structured JSON generation options are passed through, and only safe
  //    response formats are forwarded.

  {
    let captured = null;
    const engine = fakeEngine(["{}"]);
    const originalCreate = engine.chat.completions.create;
    engine.chat.completions.create = async (request) => {
      captured = request;
      return originalCreate(request);
    };
    const library = fakeLibrary({ engines: [engine] });
    const { rt } = makeRuntime({ library });
    await rt.initialize("light");

    await rt.generate({
      messages: [{ role: "user", content: "Card." }],
      response_format: { type: "json_object", schema: { type: "object", properties: { ok: { type: "string" } } } }
    });
    assert.equal(captured.response_format.type, "json_object");
    assert.deepEqual(captured.response_format.schema, { type: "object", properties: { ok: { type: "string" } } });

    await rt.generate({ messages: [{ role: "user", content: "Card." }], response_format: { type: "text" } });
    assert.equal(captured.response_format, undefined, "unsupported response formats are ignored");

    await rt.unload();
  }

  console.log("npc ai runtime test passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
