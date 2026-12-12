# Summons module

Architectural foundation for pets, familiars and summoned creatures. It is deliberately not
connected to party or combat in the current build.

- `create(ownerId, templateKey, options)` adds an active pet/summon record.
- `dismiss(id)` removes it.
- `list()` / `combatants(ownerId)` expose active and combat-eligible entries.
- `templates()` lists data-driven definitions.
- Timed summons expire on tick.

Pets and summons are separate from `characters` and `party`; future summon combat can consume
`combatants()` without turning them into persistent NPCs.

`node test/travel-summons.test.cjs` proves the module is dormant and does not interfere with a
normal battle.
