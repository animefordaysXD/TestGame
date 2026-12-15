# Factions module

`factions/data.js` augments `TownData.factions` with general organisations, membership
rules, hidden affiliations, hostility thresholds and location standing.

- **State:** `values` (player-facing faction standing), `memberships` (for content NPCs),
  `discovered`, `locations`, `pendingAttackId` and `last`.
- **Membership:** generated from role + stat archetype + explicit spawn overrides.
  `character.factions.public` and `.hidden` are stored on characters; town/content NPCs use
  `npcMemberships`.
- **Privacy:** `publicView`, `view` and dialogue snapshots expose only public affiliations.
  `membershipFor(id)` includes hidden data for server-side systems and tests.
- **Reveal:** `reveal(id, key)` moves a hidden affiliation into the public list and records
  discovery. Dialogue “Probe their loyalties” fires `factions:probe`.
- **Standing:** `value`, `adjust`, `locationValue`, `adjustLocation`. Town's faction helpers
  delegate here when the module is registered. Killing a beast (`nature: "beast"`) does not
  change standing; killing an intelligent race does.
- **Hostility:** `hostileAt(siteKey)` checks the controlling faction and location against
  configurable thresholds. Extreme hostility spawns enforcers and queues an attack.
  A hostile hidden faction can turn an ordinary NPC.

`node test/factions.test.cjs` covers membership, hidden state, conflicts, hostility,
save/load and town delegation.
