# Survival module

Hunger, thirst, fatigue and trail supplies. Content lives in `survival/data.js`; the module
owns the `survival` slice and listens to time and resolved actions.

## Needs

- `hunger`, `thirst`, `fatigue`: 0-100, 100 is comfortable.
- `rations`, `water`: supply counts (max 20).
- Time decay (per game hour): hunger 2, thirst 2.8, fatigue 1.5.
- At zero hunger: 2 damage every 30 minutes. At zero thirst: 3 damage every 30 minutes.
  Damage is announced as `combat:damage` on the main character so the normal HP/death path
  applies.

## Player actions

| action | effect |
|---|---|
| `eat()` | spends one ration, +35 hunger |
| `drink()` | spends one waterskin, +45 thirst |
| `rest()` | +30 fatigue |
| `adjustFatigue(amount, reason)` | adds or restores fatigue for events |
| `addSupplies(rations, water, reason)` | adds counts |

The UI has **Eat** and **Drink** buttons with live counts. The `Rest` area action also adds
fatigue; `town:sleepBegan` pauses decay and starvation damage for the night, and `town:slept`
sets fatigue to 100 and applies a small hunger/thirst cost with a floor of 5. Camp services
call `restAt`/`eat` directly.

## Integration

- `action:resolved` with `supplies` adds rations/water (Hunt, Scavenge).
- `survival:supply` with `{ rations, water }` adds supplies (trade).
- `town:sleepBegan` / `town:slept` make a night's sleep safe and restorative.
- Tick time decays needs; the UI re-renders bars on `tick:end`.

## State

```js
survival: { hunger, thirst, fatigue, rations, water, lastMinutes, lastDamageMinute, sleeping, updatedAtTick }
```

Save/load keeps the values. On load, the elapsed clock is reset to the current minute so a
save is not punished for time spent offline.
