# Loot module

`loot/data.js` defines `profiles` and `roleProfiles`. `loot/loot.js` turns a defeated
human NPC into a corpse containing coin, items and equipment.

- Profile lookup: role -> archetype -> species -> nature -> `default`.
- `generate(character, { hostility })` returns `{ gold, items[], equipment[], profile,
  hostility, level }`; it does not touch state.
- `attach(character)` stores the result on `characters.attachRemains`. Loot moves to the
  player only through `characters.lootRemains`.
- Level raises coin and the rarity band (`settings.rarityByLevel`). Guaranteed entries are
  actual carried gear; random entries can be a catalogue key or a kind/type/rarity filter.
- Named NPCs (in `characters.named`) also receive the `named` special drops.
- Bestiary creatures (`mobKey`) and encounter enemies are skipped so their own loot paths do
  not pay twice.

`node test/loot.test.cjs` covers profession identity, level scaling, guaranteed gear,
named drops and corpse-only awards.
