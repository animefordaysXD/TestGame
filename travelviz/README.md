# TravelViz

Standalone first-person ASCII travel prototype. It is **not** a game module:

- not registered with the engine,
- not loaded by `index.html`,
- reads no game state,
- writes no game state.

## View it

From the repository root:

```sh
npm run serve
```

Open:

```text
http://127.0.0.1:8765/travelviz.html
```

## Controls

- **Start / Pause** advances the journey.
- **Restart** resets progress and look.
- **Look left / right**, arrow keys or A/D turn the view.
- Drag the screen to look around.
- Speed slider changes travel pace.
- From/To fields rename the route.
- Biome, light, weather and party controls rebuild or redraw the scene.

## Renderer

`travelviz/travelviz.js` exposes:

- `TravelViz.create({ seed, origin, destination, biome, party, width, height })`
- `scene.frame(progress, look, { time, weather, party })`
- `TravelViz.frame(scene, progress, look, options)`
- `TravelViz.biomes()`

It is a pseudo-3D ASCII renderer:

- perspective road with curves,
- solid road edges and a central mark,
- deterministic roadside props from a seeded scene,
- sky, stars, clouds, birds, dusk/night lighting,
- rain and mist,
- optional companion silhouettes.

Per-biome palettes and ASCII prop patterns live in `travelviz/data.js`.

`test/travelviz.test.cjs` covers frame size, determinism, progress/look changes and the fact
that the game page does not load the experiment.
