# War module

An independent squad-battle simulator: Total War-style command, not Mount & Blade-style
individual combat. It owns the `war` slice, depends on no other module, and can be registered
in its own engine or dropped into another game.

The whole battle is deterministic for a given engine seed and order sequence. Individual
soldiers are never simulated one by one; a squad carries its strength, morale, fatigue,
formation, position and orders.

## Quick start

```js
const engine = new Engine({ seed: 20261207 });
const war = createWarModule();
engine.register(war);

war.start({ battle: "old_stone_road" }); // deployment
war.begin();

const status = war.status();
const spears = status.squads.find((squad) => squad.side === "player" && squad.unit === "spearmen");
const mages = status.squads.find((squad) => squad.unit === "battle_mages");
const orcs = status.squads.find((squad) => squad.unit === "orc_warriors");
const enemy = status.squads.find((squad) => squad.side === "enemy");

war.order(spears.id, "advance");
war.order(spears.id, "hold");
war.order(spears.id, "charge", { targetId: "sq_5" });
war.order(spears.id, "volley");           // only ranged units
war.order(spears.id, "fallback");
war.formation(spears.id, "square");
war.ability(mages.id, "battle_magic", { targetId: enemy.id });
war.ability(orcs.id, "war_cry");

war.advance(5);          // five 5-second battle ticks
const result = war.autoResolve();
```

Open `war.html` from the project server (`npm run serve`) for the ASCII command demo.
It loads only `engine.js`, `war/data.js` and `war/war.js`.

## Data

`war/data.js` is strict JSON and holds:

- `settings` — grid size, tick seconds, maximum ticks, rout thresholds, log cap.
- `units` — infantry, ranged, cavalry and caster templates with attack, defense, armor, speed,
  charge, frontage, range, ammo, morale, discipline, abilities and a display glyph.
- `formations` — line, column, square and loose, with frontage/speed/defense/charge and
  cavalry/ranged defense multipliers.
- `terrain` — plain, road, mud, woods and hill, with speed/defense/ranged/morale modifiers.
- `abilities` — data-driven battle magic, war cries, shield walls and rallies, with target,
  radius, range, cooldown, duration and buff values.
- `battles` — named deployment presets. `old_stone_road` ships with battle mages, orcs and
  five player squads against four enemy squads.

## Battle model

Each tick (default 5 seconds):

1. Squads move toward their ordered point or target.
2. Ranged squads with line of sight and ammo fire a volley; reload pauses the next volley.
3. Engaged squads exchange melee casualties using attack, defense, armor, cohesion,
   fatigue, morale, formation, terrain, flanking and charge bonuses.
   Abilities can be used between ticks: battle magic damages an area; war cry, shield wall
   and rally buff nearby allies. Buffs modify attack/defense/speed until they expire.
   Enemy squads use their own abilities automatically when the lines come into range.
4. Morale falls from casualties, flanking, nearby routs and losses; a squad that breaks
   routs toward its own edge and leaves the battle.
5. The battle ends when one army has no formed squads, its army morale collapses, or the
   maximum tick count is reached.

`autoResolve()` runs the same rules to completion and returns the result. It is not a
separate statistical formula.

## API

| call | effect |
|---|---|
| `start({ battle })` | deploy a preset; `start({ player, enemy, ... })` accepts custom sides |
| `begin()` | move from deployment to fighting |
| `order(squadId, type, options)` | `advance`, `hold`, `charge`, `volley`, `fallback`; advance can take `{ x, y }`, charge/volley `{ targetId }` |
| `formation(squadId, key)` | change line/column/square/loose |
| `ability(squadId, key, options)` | cast battle magic / war cry / shield wall / rally; damage needs `{ targetId }` |
| `advance(ticks)` | simulate battle ticks and return status |
| `autoResolve(maxTicks?)` | fight to a result; returns `{ winner, reason, tick, player, enemy }` |
| `status()` | JSON-safe summary for a UI |
| `battle()` | deep copy of the whole slice |
| `squads(side?)` | squad list, optionally filtered |
| `clear()` | reset the battlefield |

## Events

Requests are method calls; the module emits:

- `war:started`, `war:began`, `war:cleared`
- `war:order`, `war:formation`, `war:ability`
- `war:volley`, `war:clash`, `war:routed`
- `war:tick` every battle tick
- `war:ended` with the result

## State

```js
war: {
  active, phase, battleKey, name, terrain,
  width, height, tickSeconds, tick, nextSquadId,
  sides: { player: { name, morale, initial }, enemy: { ... } },
  squads: {
    sq_1: {
      id, side, unit, name, soldiers, initialSoldiers,
      morale, fatigue, cohesion, ammo, reload,
      x, y, facing, formation, order, status,
      engagedWith, shock, charging, cooldowns, buffs
    }
  },
  log: [{ tick, text }],
  result, startedAtTick, endedAtTick
}
```

The slice is JSON-safe and survives save/load. Loading a battle and continuing with the same
orders produces the same result because all randomness comes from `engine.rng`.

## Extending it

This module is deliberately presentation-free. Possible next layers:

- a Canvas renderer for individual dots and banners;
- a Three.js `InstancedMesh` renderer that draws one soldier per instance while the module
  still simulates squads;
- a campaign layer for recruiting armies, supplies, generals and strategic movement;
- terrain tiles and obstacles, which need pathfinding added to movement;
- a test scenario / editor section for custom battles.

## Test

```sh
node test/war.test.cjs
```

Covers setup validation, orders, formation changes, movement, volleys, melee, morale,
abilities and cooldowns, buffs, auto-resolve, determinism and save/load.
