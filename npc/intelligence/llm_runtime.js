/* NPC intelligence - local LLM runtime v0.1
 *
 * Owns the browser-local model lifecycle: hardware probe, model choice, worker
 * creation, load progress, generation and cancellation. It is a service layer, not
 * an engine module: it has no state slice, registers no events and is not part of
 * save files. The deterministic game stays playable when this layer is unavailable.
 *
 * Inference happens in llm_worker.js through WebLLM/WebGPU. This file contains no
 * network client, no API key and no remote endpoint; the only network traffic is
 * the one-time model-weight download performed by WebLLM, which the browser caches.
 */
(function (global) {
  "use strict";

  const Catalog = (typeof module !== "undefined" && module.exports)
    ? require("./model_catalog.js")
    : global.NpcModelCatalog;

  if (!Catalog) throw new Error("NPC AI: model_catalog.js must load before llm_runtime.js");

  const scriptUrl = (function () {
    try {
      return global.document && global.document.currentScript && global.document.currentScript.src
        ? global.document.currentScript.src : "";
    } catch (_error) {
      return "";
    }
  })();

  const moduleBaseUrl = scriptUrl ? new URL(".", scriptUrl) : null;
  const defaultWorkerUrl = moduleBaseUrl
    ? new URL("llm_worker.js", moduleBaseUrl).href
    : "npc/intelligence/llm_worker.js";
  const defaultLibraryUrl = moduleBaseUrl
    ? new URL("../vendor/web-llm/index.js", moduleBaseUrl).href
    : "npc/vendor/web-llm/index.js";

  const settings = Catalog.settings;
  const READY = "ready";
  const LOADING = "loading";
  const ERROR = "error";
  const IDLE = "idle";

  function errorInfo(code, message, extra) {
    return Object.assign({ code, message }, extra || {});
  }

  function messageOf(error) {
    if (!error) return "Unknown error";
    if (typeof error === "string") return error;
    return error.message || String(error);
  }

  function cleanMessages(messages) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new TypeError("generate() needs a non-empty messages array");
    }
    return messages.map((message) => {
      if (!message || typeof message !== "object" || !message.role || typeof message.content !== "string") {
        throw new TypeError("Every message needs a role and string content");
      }
      if (!["system", "user", "assistant"].includes(message.role)) {
        throw new TypeError(`Unsupported message role "${message.role}"`);
      }
      return { role: message.role, content: message.content };
    });
  }

  function createRuntime(options) {
    const opts = options || {};
    const root = opts.global || global;
    const storage = opts.storage || (function () {
      try {
        if (root.window === root && root.localStorage) return root.localStorage;
      } catch (_error) { /* private mode */ }
      const memory = new Map();
      return {
        getItem: (key) => (memory.has(key) ? memory.get(key) : null),
        setItem: (key, value) => { memory.set(key, String(value)); },
        removeItem: (key) => { memory.delete(key); }
      };
    })();

    const env = {
      workerUrl: opts.workerUrl || defaultWorkerUrl,
      libraryUrl: opts.libraryUrl || defaultLibraryUrl,
      loadLibrary: opts.loadLibrary || null,
      workerFactory: opts.workerFactory || function (url) {
        if (typeof root.Worker !== "function") throw new Error("Web Workers are not available in this browser.");
        return new root.Worker(url, { type: "module", name: "npc-intelligence" });
      },
      emit: opts.emit || function (name, detail) {
        try {
          if (typeof root.dispatchEvent === "function" && typeof root.CustomEvent === "function") {
            root.dispatchEvent(new root.CustomEvent(name, { detail }));
          }
        } catch (_error) { /* a missing event bus must not break inference */ }
      }
    };

    let libraryPromise = null;
    let hardware = null;
    let hardwareChecked = false;
    let state = IDLE;
    let phase = "idle";
    let progress = 0;
    let progressText = "Local AI has not been started.";
    let selectedKey = readSelection();
    let readyKey = null;
    let model = null;
    let engine = null;
    let worker = null;
    let lastError = null;
    let lastResult = null;
    let busy = false;
    let cancelRequested = false;
    let loadToken = 0;
    let abortLoad = null;
    let pendingWorkerError = null;

    function readSelection() {
      try {
        const stored = storage.getItem(settings.storageKey);
        return stored || settings.autoKey;
      } catch (_error) {
        return settings.autoKey;
      }
    }

    function writeSelection(key) {
      try {
        if (key === settings.autoKey) storage.removeItem(settings.storageKey);
        else storage.setItem(settings.storageKey, key);
      } catch (_error) { /* selection is a convenience, never fatal */ }
    }

    function clean(value, max = 240) {
      if (value == null) return "";
      return String(value).trim().slice(0, max);
    }

    function validModelUrl(value) {
      const raw = clean(value, 500);
      if (!raw) return false;
      if (raw.startsWith("/")) return true;
      try {
        const url = new URL(raw);
        if (url.username || url.password) return false;
        return url.protocol === "https:" || url.protocol === "http:";
      } catch (_error) {
        return false;
      }
    }

    function readCustomModels() {
      try {
        const raw = storage.getItem(settings.customStorageKey);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list.map(normaliseCustomModel).filter(Boolean) : [];
      } catch (_error) {
        return [];
      }
    }

    function writeCustomModels(list) {
      try {
        storage.setItem(settings.customStorageKey, JSON.stringify(list));
      } catch (_error) { /* preference only */ }
    }

    function normaliseCustomModel(raw) {
      if (!raw || typeof raw !== "object") return null;
      const modelId = clean(raw.modelId || raw.id, 160);
      const modelUrl = clean(raw.modelUrl || raw.model, 500);
      const modelLibUrl = clean(raw.modelLibUrl || raw.modelLib || raw.model_lib, 500);
      if (!modelId || !validModelUrl(modelUrl) || !validModelUrl(modelLibUrl)) return null;
      const id = clean(raw.id, 80) || modelId.replace(/[^a-z0-9._-]+/gi, "_").slice(0, 60);
      const vramMB = Number(raw.vramMB);
      const downloadMB = Number(raw.downloadMB);
      const minRamGB = Number(raw.minRamGB);
      const capability = ["basic", "standard", "advanced"].includes(raw.capability) ? raw.capability : "standard";
      return {
        key: `custom:${id}`,
        id,
        label: clean(raw.label, 120) || modelId,
        modelId,
        modelUrl,
        modelLibUrl,
        vramMB: Number.isFinite(vramMB) && vramMB > 0 ? Math.round(vramMB) : null,
        downloadMB: Number.isFinite(downloadMB) && downloadMB > 0 ? Math.round(downloadMB) : null,
        minRamGB: Number.isFinite(minRamGB) ? minRamGB : null,
        capability,
        summary: clean(raw.summary, 300) || "User-supplied WebLLM model. Review the source before loading.",
        custom: true,
        license: clean(raw.license, 80) || "Check the model repository"
      };
    }

    function customModels() {
      return readCustomModels().map((model) => JSON.parse(JSON.stringify(model)));
    }

    function customModelByKey(key) {
      const wanted = clean(key, 200);
      return readCustomModels().find((model) => model.key === wanted || model.modelId === wanted) || null;
    }

    function saveCustomModel(input) {
      let model = normaliseCustomModel(input);
      if (!model) {
        return { ok: false, error: errorInfo("invalid_custom_model", "Provide a model id plus a model URL and model library URL (http(s) or a local path).") };
      }
      const list = readCustomModels();
      const index = list.findIndex((entry) => entry.key === model.key || entry.modelId === model.modelId);
      if (index >= 0) {
        model.id = list[index].id;
        model.key = list[index].key;
        list[index] = model;
      } else {
        // Avoid duplicate keys when two entries share an id.
        if (list.some((entry) => entry.key === model.key)) {
          model.id = `${model.id}_${Date.now().toString(36)}`;
          model.key = `custom:${model.id}`;
        }
        list.push(model);
      }
      writeCustomModels(list);
      return { ok: true, model };
    }

    function deleteCustomModel(key) {
      const list = readCustomModels();
      const next = list.filter((model) => model.key !== key && model.modelId !== key);
      if (next.length === list.length) return { ok: false, error: errorInfo("unknown_custom_model", "No saved custom model matches that id.") };
      writeCustomModels(next);
      return { ok: true, removed: list.length - next.length };
    }

    function customAppConfig(lib, model) {
      const base = lib && lib.prebuiltAppConfig ? lib.prebuiltAppConfig : { model_list: [] };
      const record = {
        model: model.modelUrl,
        model_id: model.modelId,
        model_lib: model.modelLibUrl,
        low_resource_required: false
      };
      if (model.vramMB) record.vram_required_MB = model.vramMB;
      return {
        ...base,
        model_list: (base.model_list || []).concat([record])
      };
    }

    async function customCacheStatus(model) {
      if (!model || !model.custom) return false;
      const lib = await loadLibrary();
      if (typeof lib.hasModelInCache !== "function") return false;
      try {
        return await lib.hasModelInCache(model.modelId, customAppConfig(lib, model));
      } catch (_error) {
        return false;
      }
    }

    async function deleteCustomModelCache(model) {
      if (!model || !model.custom) return { ok: false, error: errorInfo("unknown_custom_model", "No custom model to delete.") };
      if (readyKey === model.key) return { ok: false, error: errorInfo("model_loaded", "Unload the model before deleting cached weights.") };
      const lib = await loadLibrary();
      if (typeof lib.deleteModelAllInfoInCache !== "function") {
        return { ok: false, error: errorInfo("unsupported", "This WebLLM build cannot delete cached models.") };
      }
      try {
        await lib.deleteModelAllInfoInCache(model.modelId, customAppConfig(lib, model));
        return { ok: true, model };
      } catch (error) {
        return { ok: false, error: errorInfo("delete_failed", messageOf(error)) };
      }
    }

    function snapshot() {
      return {
        state,
        phase,
        progress,
        progressText,
        ready: state === READY,
        busy,
        hardware,
        selectedKey,
        readyKey,
        model: model ? JSON.parse(JSON.stringify(model)) : null,
        error: lastError,
        lastResult: lastResult ? {
          ok: lastResult.ok,
          cancelled: lastResult.cancelled,
          model: lastResult.model,
          durationMs: lastResult.durationMs,
          usage: lastResult.usage,
          text: lastResult.text
        } : null,
        urls: { worker: env.workerUrl, library: env.libraryUrl }
      };
    }

    function announce(name, extra) {
      const detail = Object.assign(snapshot(), extra || {});
      env.emit("npcai:state", detail);
      if (name) env.emit(name, detail);
      return detail;
    }

    function update(next) {
      if (next.state) state = next.state;
      if (next.phase) phase = next.phase;
      if (next.progress != null) progress = Math.max(0, Math.min(100, Math.round(next.progress)));
      if (next.progressText != null) progressText = next.progressText;
      if (next.lastError !== undefined) lastError = next.lastError;
      if (next.readyKey !== undefined) readyKey = next.readyKey;
      if (next.model !== undefined) model = next.model;
    }

    function loadLibrary() {
      if (env.loadLibrary) {
        if (!libraryPromise) libraryPromise = Promise.resolve().then(() => env.loadLibrary());
        return libraryPromise;
      }
      if (!libraryPromise) {
        libraryPromise = import(env.libraryUrl)
          .then((module) => {
            if (typeof module.CreateWebWorkerMLCEngine !== "function") {
              throw new Error("The local WebLLM bundle did not expose CreateWebWorkerMLCEngine.");
            }
            return module;
          })
          .catch((error) => {
            libraryPromise = null;
            throw error;
          });
      }
      return libraryPromise;
    }

    function browserNavigator() {
      return (root && root.navigator) || {};
    }

    async function detectHardware(force) {
      if (hardwareChecked && !force) return hardware;
      const nav = browserNavigator();
      const webgpu = !!nav.gpu && typeof nav.gpu.requestAdapter === "function";
      let adapter = null;
      let adapterInfo = null;
      let fallbackAdapter = false;
      let reason = "";

      if (!webgpu) {
        reason = "This browser does not expose the WebGPU API.";
      } else {
        try {
          adapter = await nav.gpu.requestAdapter({ powerPreference: "high-performance" });
          if (!adapter) {
            reason = "WebGPU is present but the browser returned no GPU adapter.";
          } else {
            fallbackAdapter = !!adapter.isFallbackAdapter;
            if (adapter.info) {
              adapterInfo = {
                vendor: String(adapter.info.vendor || ""),
                architecture: String(adapter.info.architecture || ""),
                device: String(adapter.info.device || ""),
                description: String(adapter.info.description || "")
              };
            }
          }
        } catch (error) {
          reason = `The GPU adapter could not be opened: ${messageOf(error)}`;
        }
      }

      let storageInfo = null;
      if (nav.storage && typeof nav.storage.estimate === "function") {
        try {
          const estimate = await nav.storage.estimate();
          storageInfo = {
            usageBytes: Number(estimate.usage) || 0,
            quotaBytes: Number(estimate.quota) || 0
          };
        } catch (_error) { storageInfo = null; }
      }

      const memory = Number(nav.deviceMemory);
      hardware = {
        webgpu,
        adapter: !!adapter,
        adapterInfo,
        fallbackAdapter,
        deviceMemoryGB: Number.isFinite(memory) && memory > 0 ? memory : null,
        storage: storageInfo,
        reason,
        checkedAt: new Date().toISOString()
      };
      hardwareChecked = true;
      return hardware;
    }

    function recommendation() {
      return Catalog.recommend(hardware || {});
    }

    function setProgressReport(report) {
      const raw = Number(report && report.progress);
      const percent = Number.isFinite(raw) ? raw * 100 : progress;
      const text = (report && report.text) ? String(report.text) : "Loading the local model...";
      const downloading = /fetch|download|shard|weight|param cache/i.test(text) && !/from cache/i.test(text);
      update({
        state: LOADING,
        phase: downloading ? "downloading" : "initializing",
        progress: percent,
        progressText: text
      });
      env.emit("npcai:progress", {
        phase,
        progress,
        progressText,
        model: model ? { key: model.key, label: model.label } : null
      });
    }

    function failLoad(error, code) {
      update({
        state: ERROR,
        phase: "failed",
        progressText: "The local model could not be started.",
        lastError: error instanceof Error
          ? errorInfo(code || error.code || "initialization_failed", messageOf(error), { name: error.name })
          : error
      });
      readyKey = null;
      engine = null;
      if (worker) {
        try { worker.terminate(); } catch (_error) { /* already gone */ }
      }
      worker = null;
      announce("npcai:error");
      return { ok: false, error: lastError, fallback: model ? (model.custom ? "balanced" : Catalog.fallbackChain(model.key)[0] || null) : null };
    }

    async function teardown() {
      const oldEngine = engine;
      const oldWorker = worker;
      engine = null;
      worker = null;
      readyKey = null;
      if (oldEngine) {
        try { await oldEngine.unload(); } catch (_error) { /* worker may already be gone */ }
      }
      if (oldWorker) {
        try { oldWorker.terminate(); } catch (_error) { /* already gone */ }
      }
    }

    /**
     * Load a model into the worker. `requestedKey` may be "auto" or a catalogue key.
     * Resolves to { ok, cancelled?, error?, model? }. It never starts a second model
     * automatically, so a multi-gigabyte download is never triggered without intent.
     */
    async function initialize(requestedKey) {
      if (busy) return { ok: false, error: errorInfo("busy", "A response is being generated. Stop it before loading a model.") };
      if (state === LOADING) return { ok: false, error: errorInfo("busy", "A model is already loading.") };

      update({ state: IDLE, phase: "probing", progress: 0, progressText: "Checking WebGPU and memory...", lastError: null });
      announce();
      await detectHardware();
      const requested = requestedKey || selectedKey || settings.autoKey;
      let customSpec = null;
      if (requested && typeof requested === "object") {
        customSpec = normaliseCustomModel(requested);
        if (!customSpec) {
          update({
            state: ERROR,
            phase: "unsupported",
            progressText: "The custom model definition is invalid.",
            lastError: errorInfo("invalid_custom_model", "Provide a model id plus a model URL and model library URL (http(s) or a local path)."),
            model: null
          });
          announce("npcai:error");
          return { ok: false, error: lastError };
        }
      } else if (typeof requested === "string" && requested.startsWith("custom:")) {
        customSpec = customModelByKey(requested);
        if (!customSpec) {
          update({
            state: ERROR,
            phase: "unsupported",
            progressText: "The saved custom model could not be found.",
            lastError: errorInfo("unknown_custom_model", "That custom model is no longer saved."),
            model: null
          });
          announce("npcai:error");
          return { ok: false, error: lastError };
        }
      }
      let resolved;
      if (customSpec) {
        if (!hardware.webgpu || !hardware.adapter) {
          resolved = { model: null, reason: "WebGPU is unavailable, so the custom local model cannot load." };
        } else {
          resolved = { model: customSpec, key: customSpec.key, reason: "User-supplied local model." };
        }
      } else {
        resolved = Catalog.resolveModel(hardware, requested);
      }
      if (!resolved.model) {
        update({
          state: ERROR,
          phase: "unsupported",
          progressText: "Local inference is unavailable on this device.",
          lastError: errorInfo("unsupported", resolved.reason),
          model: null
        });
        announce("npcai:error");
        return { ok: false, error: lastError };
      }

      selectedKey = customSpec ? customSpec.key : (requested === settings.autoKey ? settings.autoKey : resolved.key);
      writeSelection(selectedKey);
      update({ model: resolved.model, readyKey: null, lastError: null });

      // Free the previous model before a different one is loaded.
      if (engine || worker) await teardown();

      const token = ++loadToken;
      cancelRequested = false;
      pendingWorkerError = null;
      update({
        state: LOADING,
        phase: "starting",
        progress: 0,
        progressText: "Starting the local inference worker...",
        model: resolved.model
      });
      announce();

      let created = null;
      try {
        worker = env.workerFactory(env.workerUrl);
        worker.onerror = (event) => {
          const message = (event && event.message) || "The inference worker failed to start.";
          if (event && typeof event.preventDefault === "function") event.preventDefault();
          if (state === LOADING && token === loadToken) {
            pendingWorkerError = new Error(message);
            pendingWorkerError.code = "worker_failed";
            if (abortLoad) abortLoad(pendingWorkerError);
          } else if (state === READY) {
            update({ phase: "worker_error", progressText: message, lastError: errorInfo("worker_failed", message) });
            announce("npcai:error");
          }
        };
        if (typeof worker.addEventListener === "function") {
          worker.addEventListener("messageerror", () => {
            const message = "The inference worker sent unreadable data.";
            if (state === LOADING && token === loadToken) {
              pendingWorkerError = new Error(message);
              pendingWorkerError.code = "worker_message_error";
              if (abortLoad) abortLoad(pendingWorkerError);
            }
          });
        }

        const lib = await loadLibrary();
        if (pendingWorkerError) throw pendingWorkerError;
        if (token !== loadToken) throw new Error("cancelled");

        const cancelSignal = new Promise((_resolve, reject) => {
          abortLoad = (reason) => reject(reason || new Error("cancelled"));
        });
        const engineConfig = {
          initProgressCallback: (report) => {
            if (token === loadToken) setProgressReport(report);
          }
        };
        if (resolved.model.custom) {
          engineConfig.appConfig = customAppConfig(lib, resolved.model);
        }
        created = await Promise.race([
          lib.CreateWebWorkerMLCEngine(worker, resolved.model.modelId, engineConfig),
          cancelSignal
        ]);

        if (token !== loadToken) {
          try { await created.unload(); } catch (_error) { /* ignore */ }
          throw new Error("cancelled");
        }

        engine = created;
        readyKey = resolved.model.key;
        update({
          state: READY,
          phase: "ready",
          progress: 100,
          progressText: `${resolved.model.label} is ready on this device.`,
          readyKey,
          lastError: null
        });
        abortLoad = null;
        announce("npcai:ready");
        return { ok: true, model: resolved.model, snapshot: snapshot() };
      } catch (error) {
        abortLoad = null;
        if (token !== loadToken) {
          if (created) { try { await created.unload(); } catch (_error) { /* ignore */ } }
          if (worker) { try { worker.terminate(); } catch (_error) { /* ignore */ } }
          engine = null;
          worker = null;
          readyKey = null;
          return { ok: false, cancelled: true };
        }
        if (messageOf(error) === "cancelled") {
          if (created) { try { await created.unload(); } catch (_error) { /* ignore */ } }
          if (worker) { try { worker.terminate(); } catch (_error) { /* ignore */ } }
          engine = null;
          worker = null;
          readyKey = null;
          update({
            state: IDLE,
            phase: "cancelled",
            progress: 0,
            progressText: "Model loading was cancelled.",
            lastError: null
          });
          announce("npcai:cancelled");
          return { ok: false, cancelled: true };
        }
        return failLoad(error);
      }
    }

    function cancel() {
      if (state === LOADING) {
        loadToken += 1;
        if (abortLoad) {
          try { abortLoad(); } catch (_error) { /* ignore */ }
        }
        abortLoad = null;
        if (worker) {
          try { worker.terminate(); } catch (_error) { /* ignore */ }
        }
        worker = null;
        engine = null;
        readyKey = null;
        update({
          state: IDLE,
          phase: "cancelled",
          progress: 0,
          progressText: "Model loading was cancelled.",
          lastError: null
        });
        announce("npcai:cancelled");
        return true;
      }
      if (busy && engine) {
        cancelRequested = true;
        try { engine.interruptGenerate(); } catch (_error) { /* ignore */ }
        return true;
      }
      return false;
    }

    /**
     * Generate locally. Resolves to a result object; it never throws for expected
     * failures so dialogue code can apply its deterministic fallback.
     */
    async function generate(input) {
      const request = input || {};
      if (state !== READY || !engine) {
        return { ok: false, error: errorInfo("not_ready", "The local model is not ready.") };
      }
      if (busy) {
        return { ok: false, error: errorInfo("busy", "A local response is already being generated.") };
      }

      let messages;
      try {
        messages = cleanMessages(request.messages);
      } catch (error) {
        return { ok: false, error: errorInfo("invalid_request", messageOf(error)) };
      }

      const startedAt = Date.now();
      busy = true;
      cancelRequested = false;
      const requestModel = model ? { key: model.key, label: model.label, modelId: model.modelId } : null;
      update({ phase: "generating", progressText: "Generating locally..." });
      announce("npcai:generating");

      const number = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
      let text = "";
      let usage = null;
      try {
        const payload = {
          messages,
          stream: true,
          stream_options: { include_usage: true },
          temperature: Math.max(0, Math.min(2, number(request.temperature, 0.7))),
          top_p: Math.max(0.01, Math.min(1, number(request.top_p, 0.9))),
          max_tokens: Math.max(1, Math.min(4096, Math.round(number(request.max_tokens, 256)))),
          repetition_penalty: Math.max(0.5, Math.min(2, number(request.repetition_penalty, 1.05))),
          seed: Number.isFinite(Number(request.seed)) ? Number(request.seed) : undefined
        };
        if (request.response_format && request.response_format.type === "json_object") {
          payload.response_format = { type: "json_object" };
          if (request.response_format.schema && typeof request.response_format.schema === "object") {
            payload.response_format.schema = request.response_format.schema;
          }
        }
        const stream = await engine.chat.completions.create(payload);

        if (stream && typeof stream[Symbol.asyncIterator] === "function") {
          for await (const chunk of stream) {
            const delta = chunk && chunk.choices && chunk.choices[0] && chunk.choices[0].delta
              ? chunk.choices[0].delta.content : "";
            if (delta) {
              text += delta;
              env.emit("npcai:chunk", { delta, text });
            }
            if (chunk && chunk.usage) usage = chunk.usage;
          }
        } else if (stream && stream.choices) {
          text = stream.choices[0].message.content || "";
          usage = stream.usage || null;
        }

        let statsText = null;
        try {
          if (typeof engine.runtimeStatsText === "function") statsText = await engine.runtimeStatsText();
        } catch (_error) { statsText = null; }

        const result = {
          ok: true,
          text,
          usage,
          statsText,
          cancelled: !!cancelRequested,
          model: requestModel,
          durationMs: Math.max(0, Date.now() - startedAt)
        };
        lastResult = result;
        update({ phase: READY, progressText: cancelRequested ? "Generation stopped." : "Local model ready." });
        announce("npcai:generated", { result });
        return result;
      } catch (error) {
        const cancelled = !!cancelRequested || messageOf(error) === "cancelled";
        const result = {
          ok: false,
          text,
          cancelled,
          error: errorInfo(cancelled ? "cancelled" : "generation_failed", cancelled ? "Generation was stopped." : messageOf(error)),
          model: requestModel,
          durationMs: Math.max(0, Date.now() - startedAt)
        };
        lastResult = result;
        update({ phase: READY, progressText: cancelled ? "Generation stopped." : "The local model returned an error." });
        announce(cancelled ? "npcai:generationCancelled" : "npcai:generationFailed", { result });
        return result;
      } finally {
        const wasCancelled = cancelRequested;
        busy = false;
        cancelRequested = false;
        update({
          phase: state === READY ? READY : phase,
          progressText: state === READY ? (wasCancelled ? "Generation stopped." : "Local model ready.") : progressText
        });
        announce();
      }
    }

    async function cacheStatus() {
      const lib = await loadLibrary();
      if (typeof lib.hasModelInCache !== "function") throw new Error("The local WebLLM bundle has no cache inspector.");
      const entries = {};
      for (const entry of Catalog.modelList) {
        try {
          entries[entry.key] = await lib.hasModelInCache(entry.modelId);
        } catch (_error) {
          entries[entry.key] = false;
        }
      }
      return entries;
    }

    async function deleteCachedModel(key) {
      if (busy) return { ok: false, error: errorInfo("busy", "Stop the current response first.") };
      const custom = typeof key === "string" && key.startsWith("custom:") ? customModelByKey(key) : null;
      if (custom) return deleteCustomModelCache(custom);
      const entry = Catalog.modelByKey(key);
      if (!entry) return { ok: false, error: errorInfo("unknown_model", `No model named "${key}".`) };
      if (readyKey === key) return { ok: false, error: errorInfo("model_loaded", "Unload the model before deleting its cached weights.") };
      const lib = await loadLibrary();
      if (typeof lib.deleteModelAllInfoInCache !== "function") {
        return { ok: false, error: errorInfo("unsupported", "This WebLLM build cannot delete cached models.") };
      }
      try {
        await lib.deleteModelAllInfoInCache(entry.modelId);
        return { ok: true, model: entry };
      } catch (error) {
        return { ok: false, error: errorInfo("delete_failed", messageOf(error)) };
      }
    }

    async function unload() {
      if (state === LOADING) cancel();
      else if (busy) cancel();
      loadToken += 1;
      await teardown();
      update({
        state: IDLE,
        phase: "idle",
        progress: 0,
        progressText: "The local model is not loaded. Cached weights stay on this device.",
        lastError: null
      });
      announce("npcai:unloaded");
      return { ok: true };
    }

    return {
      version: 1,
      settings,
      detectHardware,
      recommendation,
      initialize,
      generate,
      cancel,
      unload,
      cacheStatus,
      deleteCachedModel,
      customModels,
      saveCustomModel,
      deleteCustomModel,
      customCacheStatus,
      deleteCustomModelCache,
      status: snapshot,
      isReady: () => state === READY,
      urls: { worker: env.workerUrl, library: env.libraryUrl }
    };
  }

  const NpcLlmRuntime = createRuntime();

  global.NpcLlmRuntime = NpcLlmRuntime;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { createRuntime, NpcLlmRuntime };
  }
})(typeof window !== "undefined" ? window : globalThis);
