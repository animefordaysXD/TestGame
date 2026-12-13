/* Standalone TravelViz renderer. This is a visual experiment, not a game module:
   no Engine, no state slice, no registration in index.html. */
(function (root) {
  "use strict";
  const D = root.TravelVizData || {};
  const SET = D.settings || {};
  const BIOMES = D.biomes && typeof D.biomes === "object" ? D.biomes : {};
  const PATTERNS = D.patterns && typeof D.patterns === "object" ? D.patterns : {};
  const DEFAULT_BIOME = BIOMES.forest ? "forest" : (Object.keys(BIOMES)[0] || "forest");
  const WIDTH = Math.max(40, Math.round(Number(SET.width) || 100));
  const HEIGHT = Math.max(18, Math.round(Number(SET.height) || 30));
  const HORIZON = Math.max(4, Math.round(HEIGHT * clamp(Number(SET.horizonRatio) || 0.42, 0.25, 0.6)));
  const FOV = Math.max(30, Math.min(110, Number(SET.fov) || 66));
  const CAMERA_HEIGHT = Math.max(0.5, Number(SET.cameraHeight) || 1.65);
  const ROAD_HALF = Math.max(2, Number(SET.roadHalfWidth) || 4.2);
  const ROAD_LENGTH = Math.max(20, Number(SET.roadLength) || 100);
  const MAX_LOOK = Math.max(0.1, Number(SET.maxLook) || 0.55);

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function text(value) { return typeof value === "string" ? value.trim() : ""; }
  function hashString(value) {
    let h = 2166136261 >>> 0;
    for (const ch of String(value || "")) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function rngFor(seed) {
    let value = seed >>> 0;
    return function next() {
      value = (value + 0x6D2B79F5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function weighted(rng, list) {
    const total = list.reduce((sum, entry) => sum + Math.max(0, Number(entry.weight) || 1), 0);
    if (!list.length) return null;
    let roll = rng() * total;
    for (const entry of list) {
      roll -= Math.max(0, Number(entry.weight) || 1);
      if (roll < 0) return entry;
    }
    return list[list.length - 1];
  }

  function createScene(options = {}) {
    const biomeKey = BIOMES[options.biome] ? options.biome : DEFAULT_BIOME;
    const biome = BIOMES[biomeKey] || { label: biomeKey, road: [".", ":"], ground: [".", ",", ":"], edge: ["|"], horizon: "..", curve: 1, props: [] };
    const seed = hashString(`${options.seed || ""}|${options.origin || "origin"}|${options.destination || "destination"}|${biomeKey}`);
    const rng = rngFor(seed);
    const props = [];
    let z = 5 + rng() * 4;
    while (z < ROAD_LENGTH + 18) {
      const def = weighted(rng, biome.props || []) || { type: "rock" };
      props.push({
        z,
        side: rng() < 0.5 ? -1 : 1,
        offset: 0.2 + rng() * 4.4,
        type: def.type,
        height: 1.8 + rng() * 3.0,
        sway: rng() * Math.PI * 2
      });
      z += 6 + rng() * 6.5;
    }
    const stars = [];
    for (let i = 0; i < 46; i++) stars.push({ x: Math.floor(rng() * WIDTH), y: Math.floor(rng() * (HORIZON - 2)), ch: rng() < 0.2 ? "+" : "." });
    const clouds = [];
    for (let i = 0; i < 4; i++) clouds.push({ x: Math.floor(rng() * WIDTH), y: 1 + Math.floor(rng() * Math.max(1, HORIZON - 5)), len: 4 + Math.floor(rng() * 9) });
    const rain = [];
    for (let i = 0; i < 42; i++) rain.push({ x: Math.floor(rng() * WIDTH), y: Math.floor(rng() * HEIGHT) });
    const birds = [];
    for (let i = 0; i < 5; i++) birds.push({ x: Math.floor(rng() * WIDTH), y: 2 + Math.floor(rng() * Math.max(1, HORIZON - 5)) });
    return {
      biomeKey, biome, seed, props, stars, clouds, rain, birds,
      origin: text(options.origin) || "Greywatch",
      destination: text(options.destination) || "the road ahead",
      width: Math.max(40, Math.round(Number(options.width) || WIDTH)),
      height: Math.max(18, Math.round(Number(options.height) || HEIGHT)),
      phase: rng() * Math.PI * 2,
      horizonPhase: Math.floor(rng() * 40),
      party: clamp(Math.round(Number(options.party) || 2), 0, 4)
    };
  }

  function curveAt(scene, t) {
    const amp = Number(scene.biome.curve) || 0.8;
    return Math.sin(t * 6.283 + scene.phase) * amp + Math.sin(t * 15.7 + scene.phase * 1.7) * amp * 0.28;
  }

  function noise(x, y, progress) {
    return (Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263) ^ Math.imul(Math.round(progress * 10000) + 7, 2246822519)) >>> 0;
  }

  const put = (buf, x, y, ch) => {
    if (y < 0 || y >= buf.length) return;
    if (x < 0 || x >= buf[y].length) return;
    buf[y][x] = ch;
  };

  function drawSky(buf, scene, progress, time) {
    const W = buf[0].length, H = buf.length;
    const horizon = Math.max(3, Math.round(H * (Number(SET.horizonRatio) || 0.42)));
    const sky = scene.biome.sky || [" ", " ", ".", " "];
    for (let y = 0; y < horizon; y++) {
      const ch = sky[Math.min(sky.length - 1, Math.floor((y / Math.max(1, horizon)) * sky.length))] || " ";
      for (let x = 0; x < W; x++) buf[y][x] = ch;
    }
    if (time === "night") {
      for (const star of scene.stars) put(buf, star.x, star.y, star.ch);
      put(buf, 22, 3, "o");
    } else if (time === "dusk") {
      for (const star of scene.stars.slice(0, 12)) put(buf, star.x, star.y, star.ch);
      put(buf, W - 24, Math.max(2, horizon - 5), "*");
    } else {
      put(buf, W - 22, 3, "O");
    }
    for (const cloud of scene.clouds) {
      const offset = Math.floor(progress * 40);
      for (let i = 0; i < cloud.len; i++) {
        put(buf, (cloud.x + offset + i) % W, cloud.y, i % 3 === 0 ? "-" : "~");
      }
    }
    for (const bird of scene.birds) {
      const x = (bird.x + Math.floor(progress * 30)) % W;
      put(buf, x, bird.y, "v");
      put(buf, x + 2, bird.y, "^");
    }
    const horizonPattern = String(scene.biome.horizon || "..");
    for (let x = 0; x < W; x++) {
      const index = (x + scene.horizonPhase + Math.floor(progress * 50)) % horizonPattern.length;
      const ch = horizonPattern[index] || ".";
      put(buf, x, horizon - 1, ch);
      if ((x + scene.horizonPhase) % 19 === 0) put(buf, x, horizon - 2, ch);
    }
  }

  function drawGround(buf, scene, progress, look) {
    const W = buf[0].length, H = buf.length;
    const horizon = Math.max(3, Math.round(H * (Number(SET.horizonRatio) || 0.42)));
    const focal = W / (2 * Math.tan((FOV * Math.PI / 180) / 2));
    const yawShift = -clamp(look, -MAX_LOOK, MAX_LOOK) * focal * 0.85;
    const road = scene.biome.road || [".", ":"];
    const edge = scene.biome.edge || ["|"];
    const ground = scene.biome.ground || [".", ",", ":"];
    for (let y = horizon; y < H; y++) {
      const d = (y - horizon) / Math.max(1, H - horizon);
      const center = W / 2 + yawShift + curveAt(scene, clamp(progress + d * 0.55, 0, 1.15)) * (0.4 + d * 0.9) * (W / 30);
      const half = 0.5 + d * d * W * 0.29;
      for (let x = 0; x < W; x++) {
        const distance = Math.abs(x - center);
        const n = noise(x, y, progress);
        if (distance <= half) {
          const isCentre = distance < 0.8 && d > 0.15;
          const ch = isCentre ? "=" : (n % 17 === 0 ? road[n % road.length] : " ");
          put(buf, x, y, ch);
        } else if (distance <= half + 0.8) {
          put(buf, x, y, edge[0] || "|");
        } else {
          const index = Math.min(ground.length - 1, Math.floor(d * ground.length) + (n % 2 === 0 ? 0 : 1));
          put(buf, x, y, ground[index] || ".");
        }
      }
    }
  }

  function drawPattern(buf, pattern, centerX, bottomY, heightChars) {
    if (!Array.isArray(pattern) || !pattern.length) return;
    const rows = pattern.length;
    const target = clamp(Math.round(heightChars), 1, 8);
    const drawRows = Math.min(rows, Math.max(1, target));
    const verticalScale = Math.max(1, Math.min(2, Math.floor(target / rows) || 1));
    const horizontalScale = verticalScale;
    const start = 0;
    let y = bottomY - drawRows * verticalScale + 1;
    for (let r = start; r < start + drawRows; r++) {
      const line = String(pattern[r] || "");
      const startX = centerX - Math.floor(line.length * horizontalScale / 2);
      for (let ry = 0; ry < verticalScale; ry++) {
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === " ") continue;
          for (let rx = 0; rx < horizontalScale; rx++) put(buf, startX + i * horizontalScale + rx, y, ch);
        }
        y += 1;
      }
    }
  }

  function drawProps(buf, scene, progress, look, time) {
    const W = buf[0].length, H = buf.length;
    const horizon = Math.max(3, Math.round(H * (Number(SET.horizonRatio) || 0.42)));
    const focal = W / (2 * Math.tan((FOV * Math.PI / 180) / 2));
    const yawShift = -clamp(look, -MAX_LOOK, MAX_LOOK) * focal * 0.85;
    const cameraZ = progress * ROAD_LENGTH;
    const cameraX = curveAt(scene, progress) * ROAD_HALF;
    const props = scene.props.slice().sort((a, b) => b.z - a.z);
    for (const prop of props) {
      const rel = prop.z - cameraZ;
      if (rel < 6 || rel > 110) continue;
      const zNorm = clamp(prop.z / ROAD_LENGTH, 0, 1.2);
      const worldX = curveAt(scene, zNorm) * ROAD_HALF + prop.side * (ROAD_HALF + prop.offset);
      const dx = worldX - cameraX;
      const x = Math.round(W / 2 + yawShift + dx * focal / rel);
      if (x < -20 || x > W + 20) continue;
      const pattern = PATTERNS[prop.type] || PATTERNS.rock || ["#"];
      const groundY = Math.min(H - 1, Math.round(horizon + CAMERA_HEIGHT * focal / rel));
      if (prop.type === "gull") {
        put(buf, x, Math.max(1, horizon - 3 - Math.floor(rel / 14)), "\u005cv");
        continue;
      }
      const heightChars = Math.min(8, prop.height * focal / rel);
      drawPattern(buf, pattern, x, groundY, heightChars);
    }
  }

  function drawParty(buf, scene, progress) {
    if (!scene.party) return;
    const W = buf[0].length, H = buf.length;
    const center = Math.round(W / 2);
    const count = scene.party;
    for (let i = 0; i < count; i++) {
      const x = Math.round(center + (i - (count - 1) / 2) * 7);
      const headY = H - 8 + (i % 2);
      put(buf, x, headY, "o");
      put(buf, x, headY + 1, "|");
      put(buf, x - 1, headY + 2, "/");
      put(buf, x + 1, headY + 2, "\\");
    }
  }

  function drawWeather(buf, scene, progress, weather) {
    const W = buf[0].length, H = buf.length;
    if (weather === "rain") {
      for (let i = 0; i < scene.rain.length; i++) {
        const drop = scene.rain[i];
        const x = (drop.x + Math.floor(progress * 340) + i) % W;
        const y = (drop.y + Math.floor(progress * 170) + i * 3) % H;
        put(buf, x, y, "/");
      }
    } else if (weather === "mist") {
      const horizon = Math.max(3, Math.round(H * (Number(SET.horizonRatio) || 0.42)));
      for (let i = 0; i < 24; i++) {
        const x = (i * 37 + Math.floor(progress * 90)) % W;
        put(buf, x, horizon + (i % 4), "~");
      }
    }
  }

  function frame(scene, progress = 0, look = 0, options = {}) {
    if (!scene) scene = createScene(options);
    const width = scene.width || WIDTH;
    const height = scene.height || HEIGHT;
    const buf = Array.from({ length: height }, () => new Array(width).fill(" "));
    const p = clamp(Number(progress) || 0, 0, 1);
    const yaw = clamp(Number(look) || 0, -MAX_LOOK, MAX_LOOK);
    const time = text(options.time) || "day";
    const weather = text(options.weather) || "clear";
    drawSky(buf, scene, p, time);
    drawGround(buf, scene, p, yaw);
    drawProps(buf, scene, p, yaw, time);
    if (options.party !== false) drawParty(buf, scene, p);
    drawWeather(buf, scene, p, weather);
    return buf.map((line) => line.join("")).join("\n");
  }

  function create(options = {}) {
    const scene = createScene(options);
    return {
      scene,
      frame(progress = 0, look = 0, opts = {}) { return frame(scene, progress, look, { ...options, ...opts }); },
      meta: { origin: scene.origin, destination: scene.destination, biome: scene.biomeKey, label: scene.biome.label },
      width: scene.width,
      height: scene.height
    };
  }

  root.TravelViz = {
    create,
    frame,
    createScene,
    biomes: () => Object.entries(BIOMES).map(([key, value]) => ({ key, label: value.label })),
    settings: { width: WIDTH, height: HEIGHT, horizon: HORIZON, maxLook: MAX_LOOK }
  };
})(typeof window !== "undefined" ? window : globalThis);
