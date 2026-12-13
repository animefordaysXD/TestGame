/* NPC intelligence - local model catalogue v0.1
 *
 * Data + pure selection rules for the browser-local LLM. The catalogue is the only
 * place that names a model id. Weights come from the WebLLM prebuilt list
 * (mlc-ai/*-MLC on Hugging Face) and are fetched once, then cached by the browser.
 *
 * No remote inference endpoint is configured anywhere in this file. A model is
 * either already cached locally or it is downloaded as model weights; prompts and
 * NPC memory are never sent anywhere.
 */
(function (global) {
  "use strict";

  // Ordered largest -> smallest. `key` is stable (used by localStorage and the UI);
  // `modelId` must exist in WebLLM's prebuilt model list.
  const models = [
    {
      key: "quality",
      label: "Qwen2.5 3B Instruct",
      modelId: "Qwen2.5-3B-Instruct-q4f16_1-MLC",
      parameters: "3B",
      downloadMB: 2100,
      vramMB: 2505,
      minRamGB: 8,
      contextWindow: 4096,
      license: "Apache-2.0",
      capability: "standard",
      summary: "Best character consistency and structured JSON of the four. Needs a desktop-class GPU."
    },
    {
      key: "balanced",
      label: "Qwen2.5 1.5B Instruct",
      modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      parameters: "1.5B",
      downloadMB: 1250,
      vramMB: 1630,
      minRamGB: 4,
      contextWindow: 4096,
      license: "Apache-2.0",
      capability: "standard",
      summary: "A good compromise for laptops: shorter answers, still follows a character card."
    },
    {
      key: "light",
      label: "Llama 3.2 1B Instruct",
      modelId: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      parameters: "1B",
      downloadMB: 750,
      vramMB: 879,
      minRamGB: 4,
      contextWindow: 4096,
      license: "Llama 3.2 Community License",
      capability: "basic",
      summary: "Fast fallback for modest hardware. Keep character cards short."
    },
    {
      key: "minimal",
      label: "SmolLM2 360M Instruct",
      modelId: "SmolLM2-360M-Instruct-q4f16_1-MLC",
      parameters: "0.36B",
      downloadMB: 320,
      vramMB: 376,
      minRamGB: 2,
      contextWindow: 4096,
      license: "Apache-2.0",
      capability: "basic",
      summary: "Last-resort model for weak or software-rendered GPUs. Personality drifts; use only to keep AI available."
    }
  ];

  const settings = {
    storageKey: "npc_ai_model_v1",
    customStorageKey: "npc_ai_custom_models_v1",
    autoKey: "auto",
    defaultContextWindow: 4096,
    // Conservative share of system RAM we allow the model to claim.
    maxRamShare: 0.6
  };

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function modelByKey(key) {
    return models.find((model) => model.key === key) || null;
  }

  function modelByModelId(modelId) {
    return models.find((model) => model.modelId === modelId) || null;
  }

  function modelIndex(key) {
    return models.findIndex((model) => model.key === key);
  }

  /** Models smaller than `key`, nearest first. Empty for the smallest model. */
  function fallbackChain(key) {
    const index = modelIndex(key);
    if (index < 0) return [];
    return models.slice(index + 1).map((model) => model.key);
  }

  function normalizeHardware(hardware) {
    const raw = hardware || {};
    const memory = Number(raw.deviceMemoryGB);
    return {
      webgpu: !!raw.webgpu,
      adapter: !!raw.adapter,
      fallbackAdapter: !!raw.fallbackAdapter,
      deviceMemoryGB: Number.isFinite(memory) && memory > 0 ? memory : null
    };
  }

  /**
   * Pick the best model this device can plausibly run.
   * Returns { key, reason }. `key` is null when local inference is unavailable.
   */
  function recommend(hardware) {
    const info = normalizeHardware(hardware);
    if (!info.webgpu) {
      return { key: null, reason: "This browser has no WebGPU support, so a local model cannot run." };
    }
    if (!info.adapter) {
      return { key: null, reason: "WebGPU is advertised, but the browser exposed no GPU adapter." };
    }
    if (info.fallbackAdapter) {
      return { key: "minimal", reason: "Only a software GPU adapter was found. The smallest model is selected to stay usable." };
    }
    if (info.deviceMemoryGB == null) {
      return { key: "quality", reason: "System memory is not reported by this browser; the 3B model is the default on WebGPU hardware. Choose a smaller model if loading fails." };
    }
    if (info.deviceMemoryGB >= 8) {
      return { key: "quality", reason: "8 GB or more of system memory was reported, so the 3B model fits." };
    }
    if (info.deviceMemoryGB >= 4) {
      return { key: "balanced", reason: "4-7 GB of system memory was reported. The 1.5B model is the safer choice." };
    }
    return { key: "minimal", reason: "Less than 4 GB of system memory was reported. Only the smallest model is suitable." };
  }

  /** Resolve an explicit user choice, falling back to the hardware recommendation. */
  function resolveModel(hardware, requestedKey) {
    const recommended = recommend(hardware);
    if (!recommended.key) return { key: null, model: null, reason: recommended.reason, requested: requestedKey || settings.autoKey };
    const requested = requestedKey && requestedKey !== settings.autoKey ? modelByKey(requestedKey) : null;
    if (requestedKey && requestedKey !== settings.autoKey && !requested) {
      return { key: recommended.key, model: modelByKey(recommended.key), reason: `Unknown model "${requestedKey}". Using the recommended model instead.`, requested: requestedKey };
    }
    if (!requested) return { key: recommended.key, model: modelByKey(recommended.key), reason: recommended.reason, requested: settings.autoKey };
    return { key: requested.key, model: requested, reason: "Selected manually.", requested: requestedKey };
  }

  /** Non-blocking warnings for the selected model, e.g. low memory or storage. */
  function compatibility(model, hardware, storage) {
    const info = normalizeHardware(hardware);
    const warnings = [];
    if (!model) return { ok: false, warnings: ["No local model is available."] };
    if (!info.webgpu) warnings.push("WebGPU is unavailable; this model cannot be loaded.");
    if (info.deviceMemoryGB != null && info.deviceMemoryGB < model.minRamGB) {
      warnings.push(`This device reports ${info.deviceMemoryGB} GB of memory; the model recommends ${model.minRamGB} GB.`);
    }
    if (storage && Number.isFinite(Number(storage.quotaBytes)) && Number.isFinite(Number(storage.usageBytes))) {
      const freeMB = Math.max(0, Math.round((Number(storage.quotaBytes) - Number(storage.usageBytes)) / (1024 * 1024)));
      if (freeMB < model.downloadMB * 1.1) {
        warnings.push(`Only about ${freeMB} MB of browser storage is free; this model needs roughly ${model.downloadMB} MB plus working space.`);
      }
    }
    return { ok: info.webgpu && !warnings.some((text) => text.includes("unavailable")), warnings };
  }

  function formatSizeMB(mb) {
    const value = Number(mb);
    if (!Number.isFinite(value) || value <= 0) return "unknown";
    if (value >= 1000) return `${(value / 1000).toFixed(1)} GB`;
    return `${Math.round(value)} MB`;
  }

  function publicCatalog() {
    return {
      version: 1,
      storageKey: settings.storageKey,
      autoKey: settings.autoKey,
      models: models.map(copy)
    };
  }

  const NpcModelCatalog = {
    version: 1,
    settings: copy(settings),
    modelList: models.map(copy),
    modelByKey,
    modelByModelId,
    fallbackChain,
    recommend,
    resolveModel,
    compatibility,
    formatSizeMB,
    catalog: publicCatalog
  };

  global.NpcModelCatalog = NpcModelCatalog;
  if (typeof module !== "undefined" && module.exports) module.exports = NpcModelCatalog;
})(typeof window !== "undefined" ? window : globalThis);
