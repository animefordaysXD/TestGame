/* NPC intelligence - optional OpenAI-compatible API provider v0.1
 *
 * This is an EXPLICIT alternative to the local runtime. It is never selected unless the
 * player configures an endpoint and chooses API mode. There is no automatic fallback to
 * it, and no remote request is made by initialize(); only an actual generation (or an
 * explicit connection test) performs network I/O.
 *
 * Prompts, cards and memories are sent to the configured server. The UI must show that
 * warning. The API key is held in memory and optionally in localStorage; it is never
 * written to game saves, logs or status snapshots.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "npc_ai_api_v1";
  const STATES = { IDLE: "idle", READY: "ready", ERROR: "error" };

  function text(value, max = 500) {
    if (value == null) return "";
    return String(value).trim().slice(0, max);
  }

  function messageOf(error) {
    if (!error) return "Unknown error";
    if (typeof error === "string") return error;
    return error.message || String(error);
  }

  function errorInfo(code, message) {
    return { code, message };
  }

  function cleanMessages(messages) {
    if (!Array.isArray(messages) || !messages.length) throw new TypeError("generate() needs a non-empty messages array");
    return messages.map((message) => {
      if (!message || typeof message !== "object" || typeof message.content !== "string" || !message.role) {
        throw new TypeError("Every message needs a role and string content");
      }
      if (!["system", "user", "assistant"].includes(message.role)) {
        throw new TypeError(`Unsupported message role "${message.role}"`);
      }
      return { role: message.role, content: message.content };
    });
  }

  function normalizeBaseUrl(input) {
    const value = text(input, 500).replace(/\/+$/, "");
    if (!value) throw new Error("An API base URL is required.");
    let parsed;
    try { parsed = new URL(value); } catch (_error) { throw new Error("The API base URL is not a valid URL."); }
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("The API base URL must use http:// or https://.");
    if (parsed.username || parsed.password) throw new Error("Put credentials in the API key field, not the URL.");
    return value;
  }

  function chatEndpoint(baseUrl) {
    const base = normalizeBaseUrl(baseUrl);
    return /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
  }

  function isLocalBaseUrl(baseUrl) {
    try {
      const host = new URL(normalizeBaseUrl(baseUrl)).hostname.toLowerCase();
      return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
    } catch (_error) {
      return false;
    }
  }

  function createApiRuntime(options = {}) {
    const root = options.global || global;
    const storage = options.storage || (function () {
      try {
        if (root.window === root && root.localStorage) return root.localStorage;
      } catch (_error) { /* private mode */ }
      const values = new Map();
      return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key)
      };
    })();
    const fetchImpl = options.fetchImpl || (typeof root.fetch === "function" ? root.fetch.bind(root) : null);
    const emit = options.emit || function (name, detail) {
      try {
        if (typeof root.dispatchEvent === "function" && typeof root.CustomEvent === "function") {
          root.dispatchEvent(new root.CustomEvent(name, { detail }));
        }
      } catch (_error) { /* ignore */ }
    };

    let state = STATES.IDLE;
    let phase = "idle";
    let progress = 0;
    let progressText = "API provider is not connected.";
    let busy = false;
    let lastError = null;
    let lastResult = null;
    let config = readConfig();
    let controller = null;
    let cancelRequested = false;

    function readConfig() {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return { baseUrl: "", model: "", apiKey: "", rememberKey: false, capability: "advanced", disableThinking: true };
        const parsed = JSON.parse(raw);
        return {
          baseUrl: text(parsed.baseUrl, 500),
          model: text(parsed.model, 200),
          apiKey: text(parsed.apiKey, 500),
          rememberKey: parsed.rememberKey === true,
          capability: ["basic", "standard", "advanced"].includes(parsed.capability) ? parsed.capability : "advanced",
          disableThinking: parsed.disableThinking !== false
        };
      } catch (_error) {
        return { baseUrl: "", model: "", apiKey: "", rememberKey: false, capability: "advanced", disableThinking: true };
      }
    }

    function writeConfig(next) {
      try {
        if (next.rememberKey) storage.setItem(STORAGE_KEY, JSON.stringify({
          baseUrl: next.baseUrl,
          model: next.model,
          apiKey: next.apiKey,
          rememberKey: true,
          capability: next.capability || "advanced",
          disableThinking: next.disableThinking !== false
        }));
        else storage.setItem(STORAGE_KEY, JSON.stringify({
          baseUrl: next.baseUrl,
          model: next.model,
          apiKey: "",
          rememberKey: false,
          capability: next.capability || "advanced",
          disableThinking: next.disableThinking !== false
        }));
      } catch (_error) { /* storage is a convenience */ }
    }

    function snapshot() {
      return {
        provider: "api",
        state,
        phase,
        progress,
        progressText,
        ready: state === STATES.READY,
        busy,
        hardware: null,
        selectedKey: "api",
        readyKey: state === STATES.READY ? "api" : null,
        model: config.model && state === STATES.READY ? {
          key: "api",
          label: config.model,
          modelId: config.model,
          capability: config.capability || "advanced",
          custom: true
        } : null,
        error: lastError,
        lastResult: lastResult ? {
          ok: lastResult.ok,
          cancelled: lastResult.cancelled,
          model: lastResult.model,
          durationMs: lastResult.durationMs,
          usage: lastResult.usage,
          text: lastResult.text
        } : null,
        config: {
          baseUrl: config.baseUrl,
          model: config.model,
          hasKey: !!config.apiKey,
          rememberKey: !!config.rememberKey,
          capability: config.capability || "advanced",
          disableThinking: config.disableThinking !== false
        },
        urls: { api: config.baseUrl || "" }
      };
    }

    function announce(name) {
      const detail = snapshot();
      emit("npcai:state", detail);
      if (name) emit(name, detail);
      return detail;
    }

    function validateConfig(input) {
      const baseUrl = normalizeBaseUrl(input.baseUrl);
      const model = text(input.model, 200);
      if (!model) throw new Error("An API model name is required.");
      return {
        baseUrl,
        model,
        apiKey: text(input.apiKey, 500),
        rememberKey: input.rememberKey === true,
        capability: ["basic", "standard", "advanced"].includes(input.capability) ? input.capability : (config.capability || "advanced"),
        disableThinking: input.disableThinking !== false
      };
    }

    function configure(input) {
      try {
        const next = validateConfig(input);
        config = next;
        writeConfig(next);
        state = STATES.READY;
        phase = "ready";
        progress = 100;
        progressText = `API provider ready: ${config.model}.`;
        lastError = null;
        announce("npcai:ready");
        return { ok: true, config: snapshot().config };
      } catch (error) {
        state = STATES.ERROR;
        phase = "failed";
        progressText = "The API configuration is invalid.";
        lastError = errorInfo("api_config", messageOf(error));
        announce("npcai:error");
        return { ok: false, error: lastError };
      }
    }

    function initialize(input) {
      return configure({ ...config, ...(input || {}) });
    }

    function disconnect() {
      if (controller) {
        try { controller.abort(); } catch (_error) { /* ignore */ }
      }
      controller = null;
      busy = false;
      state = STATES.IDLE;
      phase = "idle";
      progress = 0;
      progressText = "API provider disconnected. Configuration is kept.";
      lastError = null;
      announce("npcai:unloaded");
      return { ok: true };
    }

    function cancel() {
      if (!busy) return false;
      cancelRequested = true;
      if (controller) {
        try { controller.abort(); } catch (_error) { /* ignore */ }
      }
      return true;
    }

    async function generate(input = {}) {
      if (state !== STATES.READY) return { ok: false, error: errorInfo("not_ready", "The API provider is not connected.") };
      if (busy) return { ok: false, error: errorInfo("busy", "An API response is already being generated.") };
      if (!fetchImpl) return { ok: false, error: errorInfo("unsupported", "fetch is not available in this browser.") };
      let messages;
      try { messages = cleanMessages(input.messages); } catch (error) {
        return { ok: false, error: errorInfo("invalid_request", messageOf(error)) };
      }
      const startedAt = Date.now();
      busy = true;
      cancelRequested = false;
      controller = new AbortController();
      const requestModel = { key: "api", label: config.model, modelId: config.model, capability: config.capability || "advanced" };
      phase = "generating";
      progressText = `Waiting for ${config.model}…`;
      announce("npcai:generating");
      let textOut = "";
      let usage = null;
      try {
        const body = {
          model: config.model,
          messages,
          stream: true,
          temperature: Number.isFinite(Number(input.temperature)) ? Number(input.temperature) : 0.7,
          top_p: Number.isFinite(Number(input.top_p)) ? Number(input.top_p) : 0.9,
          max_tokens: Number.isFinite(Number(input.max_tokens)) ? Math.max(1, Math.round(Number(input.max_tokens))) : 256
        };
        // Ollama/Qwen reasoning models spend the token budget on a hidden reasoning
        // stream and can return empty content. "none" keeps the visible reply.
        if (config.disableThinking !== false && isLocalBaseUrl(config.baseUrl)) body.reasoning_effort = "none";
        if (input.response_format && input.response_format.type === "json_object") {
          body.response_format = { type: "json_object" };
        }
        const headers = { "Content-Type": "application/json" };
        if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
        const response = await fetchImpl(chatEndpoint(config.baseUrl), {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal
        });
        if (!response.ok) {
          let detail = "";
          try { detail = await response.text(); } catch (_error) { detail = ""; }
          throw new Error(`API request failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
        }
        const contentType = response.headers && response.headers.get ? response.headers.get("content-type") || "" : "";
        if (contentType.includes("text/event-stream") && response.body && response.body.getReader) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let done = false;
          while (!done) {
            const chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            let newline;
            while ((newline = buffer.indexOf("\n")) >= 0) {
              let line = buffer.slice(0, newline).replace(/\r$/, "");
              buffer = buffer.slice(newline + 1);
              if (!line.startsWith("data:")) continue;
              const data = line.slice(5).trim();
              if (!data) continue;
              if (data === "[DONE]") { done = true; break; }
              let parsed;
              try { parsed = JSON.parse(data); } catch (_error) { continue; }
              const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta
                ? parsed.choices[0].delta.content : "";
              if (delta) {
                textOut += delta;
                emit("npcai:chunk", { delta, text: textOut });
              }
              if (parsed.usage) usage = parsed.usage;
            }
          }
        } else {
          const parsed = await response.json();
          textOut = parsed.choices && parsed.choices[0] && parsed.choices[0].message
            ? parsed.choices[0].message.content || "" : "";
          usage = parsed.usage || null;
        }
        const result = {
          ok: true,
          text: textOut,
          usage,
          statsText: null,
          cancelled: !!cancelRequested,
          model: requestModel,
          durationMs: Math.max(0, Date.now() - startedAt)
        };
        lastResult = result;
        state = STATES.READY;
        phase = "ready";
        progressText = cancelRequested ? "API generation stopped." : "API provider ready.";
        announce("npcai:generated");
        return result;
      } catch (error) {
        const cancelled = !!cancelRequested || (error && error.name === "AbortError");
        const result = {
          ok: false,
          text: textOut,
          cancelled,
          error: errorInfo(cancelled ? "cancelled" : "api_failed", cancelled ? "Generation was stopped." : messageOf(error)),
          model: requestModel,
          durationMs: Math.max(0, Date.now() - startedAt)
        };
        lastResult = result;
        state = STATES.READY;
        phase = "ready";
        progressText = cancelled ? "API generation stopped." : "API generation failed.";
        announce(cancelled ? "npcai:generationCancelled" : "npcai:generationFailed");
        return result;
      } finally {
        busy = false;
        controller = null;
        cancelRequested = false;
        announce();
      }
    }

    async function testConnection() {
      if (!fetchImpl) return { ok: false, error: errorInfo("unsupported", "fetch is not available.") };
      try {
        const base = normalizeBaseUrl(config.baseUrl);
        const headers = {};
        if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
        const response = await fetchImpl(`${base}/models`, { headers });
        return { ok: response.ok, status: response.status };
      } catch (error) {
        return { ok: false, error: errorInfo("api_test_failed", messageOf(error)) };
      }
    }

    function saveConfig(input) {
      try {
        const next = validateConfig(input);
        config = next;
        writeConfig(next);
        return { ok: true, config: snapshot().config };
      } catch (error) {
        return { ok: false, error: errorInfo("api_config", messageOf(error)) };
      }
    }

    return {
      provider: "api",
      version: 1,
      initialize,
      configure,
      saveConfig,
      generate,
      cancel,
      unload: disconnect,
      disconnect,
      testConnection,
      status: snapshot,
      isReady: () => state === STATES.READY,
      config: () => ({ ...config, apiKey: config.apiKey ? "[set]" : "" }),
      cacheStatus: async () => ({}),
      deleteCachedModel: async () => ({ ok: false, error: errorInfo("unsupported", "The API provider has no local model cache.") }),
      urls: () => ({ api: config.baseUrl || "" })
    };
  }

  const NpcApiRuntime = createApiRuntime();

  global.NpcApiRuntime = NpcApiRuntime;
  if (typeof module !== "undefined" && module.exports) module.exports = { createApiRuntime, NpcApiRuntime };
})(typeof window !== "undefined" ? window : globalThis);
