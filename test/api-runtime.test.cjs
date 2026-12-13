/* Node tests for the optional OpenAI-compatible API provider (Phase 4).
   Run: node test/api-runtime.test.cjs */
const assert = require("node:assert/strict");
const { createApiRuntime } = require("../npc/intelligence/api_runtime.js");

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values
  };
}

function sseResponse(chunks, usage) {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: chunk } }] })}\n\n`));
      }
      if (usage) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [], usage })}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    }
  });
  return {
    ok: true,
    status: 200,
    headers: { get: (name) => (name.toLowerCase() === "content-type" ? "text/event-stream" : null) },
    body,
    json: async () => ({})
  };
}

(async () => {
  const calls = [];
  const storage = memoryStorage();
  const events = [];
  const runtime = createApiRuntime({
    global: {},
    storage,
    emit: (name, detail) => events.push({ name, detail }),
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/models")) return { ok: true, status: 200, json: async () => ({ data: [] }) };
      return sseResponse(["Hello", " from API"], { total_tokens: 5 });
    }
  });

  assert.equal(runtime.isReady(), false);
  assert.equal(calls.length, 0, "creating the provider performs no network I/O");

  const bad = runtime.initialize({ baseUrl: "ftp://example.com", model: "x" });
  assert.equal(bad.ok, false);
  assert.equal(runtime.status().error.code, "api_config");

  const badModel = runtime.initialize({ baseUrl: "http://127.0.0.1:1234/v1", model: "" });
  assert.equal(badModel.ok, false);

  const urlCredentials = runtime.initialize({ baseUrl: "http://user:pass@127.0.0.1:1234/v1", model: "m" });
  assert.equal(urlCredentials.ok, false, "credentials must not be embedded in the URL");

  const ready = runtime.initialize({
    baseUrl: "http://127.0.0.1:1234/v1/",
    model: "local-model",
    apiKey: "secret-key",
    rememberKey: false
  });
  assert.equal(ready.ok, true);
  assert.equal(runtime.isReady(), true);
  assert.equal(calls.length, 0, "initialization itself does not contact the API");
  const status = runtime.status();
  assert.equal(status.provider, "api");
  assert.equal(status.readyKey, "api");
  assert.equal(status.config.baseUrl, "http://127.0.0.1:1234/v1");
  assert.equal(status.config.hasKey, true);
  assert.equal(status.config.disableThinking, true, "thinking is disabled by default for local reasoning models");
  assert.equal(JSON.stringify(status).includes("secret-key"), false, "the key is never in a status snapshot");
  assert.equal(storage.values.has("npc_ai_api_v1"), true);
  assert.equal(storage.values.get("npc_ai_api_v1").includes("secret-key"), false,
    "an unremembered key is not written to localStorage");

  const result = await runtime.generate({
    messages: [
      { role: "system", content: "You are a guard." },
      { role: "user", content: "Hello." }
    ],
    temperature: 0.4,
    max_tokens: 64
  });
  assert.equal(result.ok, true);
  assert.equal(result.text, "Hello from API");
  assert.equal(result.usage.total_tokens, 5);
  assert.equal(result.model.modelId, "local-model");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://127.0.0.1:1234/v1/chat/completions");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.headers.Authorization, "Bearer secret-key");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.model, "local-model");
  assert.equal(body.stream, true);
  assert.equal(body.reasoning_effort, "none", "local reasoning models are asked for visible content");
  assert.equal(body.messages.length, 2);
  assert.ok(events.some((entry) => entry.name === "npcai:chunk"));
  assert.ok(events.some((entry) => entry.name === "npcai:generated"));
  assert.equal(events.some((entry) => JSON.stringify(entry.detail || {}).includes("secret-key")), false);

  // Concurrent requests are refused.
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const slow = createApiRuntime({
    global: {},
    storage: memoryStorage(),
    emit: () => {},
    fetchImpl: async () => {
      await gate;
      return sseResponse(["done"]);
    }
  });
  slow.initialize({ baseUrl: "https://example.com/v1", model: "m" });
  const first = slow.generate({ messages: [{ role: "user", content: "One" }] });
  const duplicate = await slow.generate({ messages: [{ role: "user", content: "Two" }] });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.error.code, "busy");
  release();
  assert.equal((await first).ok, true);

  // HTTP failures are local results, not crashes.
  const failing = createApiRuntime({
    global: {},
    storage: memoryStorage(),
    emit: () => {},
    fetchImpl: async () => ({ ok: false, status: 401, text: async () => "bad key", headers: { get: () => "text/plain" } })
  });
  failing.initialize({ baseUrl: "https://example.com/v1", model: "m" });
  const failed = await failing.generate({ messages: [{ role: "user", content: "Hi" }] });
  assert.equal(failed.ok, false);
  assert.match(failed.error.message, /401/);
  assert.equal(failing.status().state, "ready");

  // JSON mode is forwarded, schema is not part of the OpenAI protocol.
  const jsonCalls = [];
  const jsonRuntime = createApiRuntime({
    global: {},
    storage: memoryStorage(),
    emit: () => {},
    fetchImpl: async (url, options) => {
      jsonCalls.push(JSON.parse(options.body));
      return sseResponse(["{}"]);
    }
  });
  jsonRuntime.initialize({ baseUrl: "https://example.com/v1", model: "m" });
  await jsonRuntime.generate({
    messages: [{ role: "user", content: "JSON" }],
    response_format: { type: "json_object", schema: { type: "object" } }
  });
  assert.deepEqual(jsonCalls[0].response_format, { type: "json_object" });

  const noThinkCalls = [];
  const noThinkRuntime = createApiRuntime({
    global: {},
    storage: memoryStorage(),
    emit: () => {},
    fetchImpl: async (url, options) => {
      noThinkCalls.push(JSON.parse(options.body));
      return sseResponse(["ok"]);
    }
  });
  noThinkRuntime.initialize({ baseUrl: "https://example.com/v1", model: "m", disableThinking: false });
  await noThinkRuntime.generate({ messages: [{ role: "user", content: "Hi" }] });
  assert.equal(noThinkCalls[0].reasoning_effort, undefined, "thinking can be left enabled");

  const remoteCalls = [];
  const remoteRuntime = createApiRuntime({
    global: {},
    storage: memoryStorage(),
    emit: () => {},
    fetchImpl: async (url, options) => {
      remoteCalls.push(JSON.parse(options.body));
      return sseResponse(["ok"]);
    }
  });
  remoteRuntime.initialize({ baseUrl: "https://example.com/v1", model: "m" });
  await remoteRuntime.generate({ messages: [{ role: "user", content: "Hi" }] });
  assert.equal(remoteCalls[0].reasoning_effort, undefined, "reasoning_effort is not sent to remote endpoints by default");

  const test = await runtime.testConnection();
  assert.equal(test.ok, true);
  assert.equal(calls.some((entry) => entry.url.endsWith("/models")), true);

  const disconnected = runtime.disconnect();
  assert.equal(disconnected.ok, true);
  assert.equal(runtime.isReady(), false);
  assert.equal(runtime.status().config.baseUrl, "http://127.0.0.1:1234/v1");

  console.log("api runtime test passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
