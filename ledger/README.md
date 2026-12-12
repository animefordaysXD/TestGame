# Ledger module

`ledger/data.js` defines recognition rules. `ledger/ledger.js` stores player-selected NPC
records while the actual identity remains in `characters.named`.

- `eligible(id)` rejects beasts and characters without names.
- `record(id)` saves a temporary NPC and writes the ledger entry.
- `entryFor(id)` merges current name, occupation, relation, location, activity, public factions,
  companion state and classifications.
- `note(id, kind)` increments recognition counters. Shipped rules create a Rival after five
  non-lethal fights, a Trading Partner after ten trades and a Rescued classification.
- Hidden faction memberships are never copied into ledger views.
- Events: `ledger:recorded`, `ledger:recognized`.

`node test/ledger-party.test.cjs` covers eligibility, rival recognition and save/load.
