/* Node tests for user-supplied local WebLLM models (Phase 4).
   Run: node test/custom-models.test.cjs */
const assert = require("node:assert/strict");
const { createRuntime } = require("../npc/intelligence/llm_runtime.js");

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values
  };
}

function fakeEngine() {
  return {
    chat: {
      completions: {
        create: async () => (async function* () {
          yield { choices: [{ delta: { content: "Custom " } }] };
          yield { choices: [{ delta: { content: "reply" } }] };
          yield { choices: [{}], usage: { total_tokens: 3 } };
        })()
      }
    },
    runtimeStatsText: async () => "custom stats",
    interruptGenerate() {},
    unload: async () => {}
  };
}

const calls = { create: [], cache: [] };
const library = {
  prebuiltAppConfig: { model_list: [{ model_id: "prebuilt", model: "https://example.com/prebuilt", model_lib: "https://example.com/prebuilt.wasm" }] },
  CreateWebWorkerMLCEngine: async (worker, modelId, config) => {
    calls.create.push({ modelId, config });
    return fakeEngine();
  },
  hasModelInCache: async (modelId, appConfig) => {
    calls.cache.push({ modelId, appConfig });
    return true;
  },
  deleteModelAllInfoInCache: async () => {}
};

const storage = memoryStorage();
const runtime = createRuntime({
  global: {
    navigator: {
      gpu: { requestAdapter: async () => ({ isFallbackAdapter: false, info: { vendor: "test" } }) },
      deviceMemory: 16
    }
  },
  storage,
  emit: () => {},
  workerFactory: () => ({ terminate() {}, addEventListener() {} }),
  loadLibrary: async () => library
});

(async () => {
  assert.deepEqual(runtime.customModels(), []);

  const invalid = runtime.saveCustomModel({ label: "Bad" });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.error.code, "invalid_custom_model");

  const saved = runtime.saveCustomModel({
    label: "My Qwen",
    modelId: "My-Qwen-3B-q4f16_1-MLC",
    modelUrl: "https://example.com/models/my-qwen",
    modelLibUrl: "https://example.com/libs/my-qwen.wasm",
    vramMB: 2600,
    summary: "My own model."
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.model.custom, true);
  assert.match(saved.model.key, /^custom:/);
  assert.equal(runtime.customModels().length, 1);
  assert.equal(storage.values.get("npc_ai_custom_models_v1").includes("My-Qwen"), true);

  const initialized = await runtime.initialize(saved.model);
  assert.equal(initialized.ok, true, initialized.error && initialized.error.message);
  assert.equal(runtime.status().readyKey, saved.model.key);
  assert.equal(runtime.status().model.custom, true);
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].modelId, saved.model.modelId);
  assert.equal(calls.create[0].config.appConfig.model_list.length, 2, "prebuilt models plus the custom record");
  const record = calls.create[0].config.appConfig.model_list[1];
  assert.equal(record.model_id, saved.model.modelId);
  assert.equal(record.model, "https://example.com/models/my-qwen");
  assert.equal(record.model_lib, "https://example.com/libs/my-qwen.wasm");
  assert.equal(record.vram_required_MB, 2600);

  const reply = await runtime.generate({ messages: [{ role: "user", content: "Hi" }] });
  assert.equal(reply.ok, true);
  assert.equal(reply.text, "Custom reply");
  assert.equal(reply.model.key, saved.model.key);

  assert.equal(await runtime.customCacheStatus(saved.model), true);
  assert.equal(calls.cache[0].modelId, saved.model.modelId);

  await runtime.unload();
  const byKey = await runtime.initialize(saved.model.key);
  assert.equal(byKey.ok, true, "a saved custom key can be loaded again");
  assert.equal(runtime.status().model.modelId, saved.model.modelId);

  const deleted = runtime.deleteCustomModel(saved.model.key);
  assert.equal(deleted.ok, true);
  assert.equal(runtime.customModels().length, 0);
  assert.equal(runtime.deleteCustomModel("missing").ok, false);

  console.log("custom model test passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
