/* Tiny local server for manual browser testing plus model-folder discovery.
   Run: node test/serve.cjs [port]

   Static files are served from the repository root. The /api/models/* endpoints let the
   browser ask this local process to scan a folder the user designates and, for MLC folders,
   serve the model artifacts back to WebLLM. Everything is bound to 127.0.0.1. */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const port = Number(process.argv[2] || 8765);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".wasm": "application/wasm",
  ".bin": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8"
};

// token -> absolute folder, for MLC artifacts served to the browser.
const modelRoots = new Map();
const SERVED_EXTENSIONS = new Set([".json", ".bin", ".wasm", ".txt", ".model", ".params", ".cache", ".gguf"]);
const SKIP_DIRS = new Set(["blobs", "node_modules", ".git", ".cache", "cache"]);

function expandFolder(input) {
  let value = String(input || "").trim();
  if (!value) return "";
  if (value === "~") value = os.homedir();
  else if (value.startsWith("~/") || value.startsWith("~\\")) value = path.join(os.homedir(), value.slice(2));
  value = value.replace(/%([^%]+)%/g, (_, name) => process.env[name] || _);
  return path.resolve(value);
}

function sizeOf(file) {
  try { return fs.statSync(file).size; } catch (_error) { return 0; }
}

function modelToken(folder) {
  for (const [token, existing] of modelRoots) {
    if (existing === folder) return token;
  }
  const token = crypto.randomBytes(8).toString("hex");
  modelRoots.set(token, folder);
  return token;
}

function within(rootFolder, file) {
  const relative = path.relative(rootFolder, file);
  return !!relative && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function firstWasm(folder) {
  try {
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    const found = entries.find((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".wasm"));
    return found ? found.name : "";
  } catch (_error) {
    return "";
  }
}

function readModelId(configFile) {
  try {
    const data = JSON.parse(fs.readFileSync(configFile, "utf8"));
    return String(data.model_id || data.modelId || data.model_type || "").trim();
  } catch (_error) {
    return "";
  }
}

function ollamaName(manifestRoot, file) {
  const relative = path.relative(manifestRoot, file).split(path.sep).join("/");
  const parts = relative.split("/").filter(Boolean);
  const tag = parts.pop() || "latest";
  if (parts[0] === "registry.ollama.ai") parts.shift();
  if (parts[0] === "library") parts.shift();
  return `${parts.join("/") || "model"}:${tag}`;
}

function scanFolder(folder) {
  const models = [];
  const seen = new Set();
  let visited = 0;
  const add = (model) => {
    const key = `${model.kind}:${model.path || model.name}`;
    if (seen.has(key)) return;
    seen.add(key);
    models.push(model);
  };

  const scanOllamaManifests = (manifestRoot) => {
    const walk = (dir) => {
      if (visited > 8000) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_error) { return; }
      for (const entry of entries) {
        visited += 1;
        if (visited > 8000) return;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (!entry.isFile()) continue;
        const name = ollamaName(manifestRoot, full);
        add({
          kind: "ollama",
          name,
          apiModel: name,
          path: full,
          size: sizeOf(full),
          note: "Requires Ollama on 127.0.0.1:11434"
        });
      }
    };
    walk(manifestRoot);
  };

  const walk = (dir, depth) => {
    if (depth > 8 || visited > 8000) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_error) { return; }
    for (const entry of entries) {
      visited += 1;
      if (visited > 8000) return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name.toLowerCase())) continue;
        walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      const lower = entry.name.toLowerCase();
      if (lower.endsWith(".gguf")) {
        add({ kind: "gguf", name: entry.name.replace(/\.gguf$/i, ""), path: full, size: sizeOf(full) });
      } else if (lower === "mlc-chat-config.json") {
        const modelFolder = path.dirname(full);
        const token = modelToken(modelFolder);
        const wasm = firstWasm(modelFolder);
        add({
          kind: "mlc",
          name: path.basename(modelFolder),
          path: modelFolder,
          size: sizeOf(full),
          modelId: readModelId(full) || path.basename(modelFolder),
          serveUrl: `/api/models/serve/${token}/`,
          wasmUrl: wasm ? `/api/models/serve/${token}/${encodeURIComponent(wasm)}` : ""
        });
      }
    }
  };

  const manifests = path.join(folder, "manifests");
  if (fs.existsSync(manifests) && fs.statSync(manifests).isDirectory()) {
    scanOllamaManifests(manifests);
  } else if (path.basename(folder).toLowerCase() === "manifests") {
    scanOllamaManifests(folder);
  }
  walk(folder, 0);
  return models;
}

function isOllamaFolder(folder) {
  const base = path.basename(folder).toLowerCase();
  return base === "manifests"
    || (base === "models" && fs.existsSync(path.join(folder, "manifests")))
    || folder.toLowerCase().includes(`${path.sep}.ollama${path.sep}`);
}

async function ollamaApiModels() {
  try {
    const response = await fetch("http://127.0.0.1:11434/api/tags", { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return [];
    const data = await response.json();
    return (Array.isArray(data.models) ? data.models : []).map((model) => ({
      kind: "ollama",
      name: model.name,
      apiModel: model.name,
      path: "",
      size: Number(model.size) || 0,
      note: "Requires Ollama on 127.0.0.1:11434"
    }));
  } catch (_error) {
    return [];
  }
}

function corsHeaders(req) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600"
  };
}

function jsonResponse(req, res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders(req)
  });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch (_error) { resolve(null); }
    });
    req.on("error", () => resolve(null));
  });
}

function serveModelFile(req, res, urlPath) {
  const rest = urlPath.slice("/api/models/serve/".length);
  const slash = rest.indexOf("/");
  const token = slash >= 0 ? rest.slice(0, slash) : rest;
  const relative = slash >= 0 ? decodeURIComponent(rest.slice(slash + 1)) : "";
  const folder = modelRoots.get(token);
  if (!folder) { res.writeHead(404, corsHeaders(req)); res.end("Unknown model folder"); return; }
  const file = path.resolve(folder, relative);
  if (!within(folder, file)) { res.writeHead(403, corsHeaders(req)); res.end("Forbidden"); return; }
  const ext = path.extname(file).toLowerCase();
  if (!SERVED_EXTENSIONS.has(ext)) { res.writeHead(403, corsHeaders(req)); res.end("Unsupported model file"); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, corsHeaders(req)); res.end("Not found"); return; }
    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
      ...corsHeaders(req)
    });
    res.end(data);
  });
}

http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);

  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }

  if (req.method === "POST" && urlPath === "/api/models/scan") {
    const body = await readJson(req);
    const folder = expandFolder(body && body.folder);
    if (!folder) { jsonResponse(req, res, 400, { ok: false, error: "A folder path is required." }); return; }
    let stat;
    try { stat = fs.statSync(folder); } catch (_error) { stat = null; }
    if (!stat || !stat.isDirectory()) {
      jsonResponse(req, res, 404, { ok: false, error: `Folder not found: ${folder}` });
      return;
    }
    try {
      const models = scanFolder(folder);
      if (isOllamaFolder(folder)) {
        for (const model of await ollamaApiModels()) {
          const existing = models.find((entry) => entry.kind === "ollama" && entry.name === model.name);
          if (existing) {
            existing.size = model.size || existing.size;
            existing.apiModel = model.apiModel || existing.apiModel;
          } else {
            models.push(model);
          }
        }
      }
      jsonResponse(req, res, 200, { ok: true, folder, models });
    } catch (error) {
      jsonResponse(req, res, 500, { ok: false, error: error.message || String(error) });
    }
    return;
  }

  if (req.method === "GET" && urlPath.startsWith("/api/models/serve/")) {
    serveModelFile(req, res, urlPath);
    return;
  }

  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end("Forbidden"); return; }

  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, {
      "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
}).listen(port, "127.0.0.1", () => console.log(`Serving ${root} at http://127.0.0.1:${port}/`));
