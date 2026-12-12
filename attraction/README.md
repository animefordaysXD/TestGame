# Attraction module

`attraction/data.js` decides which creatures care about which corpses. `attraction/attraction.js`
runs the check when the player arrives at a site.

- A corpse is `animal`, `humanoid` or `monstrous`.
- A profile lists compatible `corpseTypes`; empty or `ignoreCorpses` means it ignores bodies.
  `territorial` profiles only respond inside their `territory` sites. `livingPreference`
  marks creatures that hunt the living rather than gather at corpses.
- Chance = profile chance x corpse weight x freshness x remaining attraction budget.
- An existing compatible creature is marked `investigating`; otherwise a new
  `source: "attraction"` creature is spawned at the edge (`distant: true`) with the corpse id.
- Caps and cooldowns: `maxAttractionsPerCorpse`, `maxInvestigatorsPerCorpse`,
  `maxInvestigatorsPerLocation`, `cooldownTicks`, `maxCorpseAgeTicks`.
- On a later visit an investigator may turn hostile (`attraction:confront`).

The site is the distance unit in this text game: there is no grid path or line of sight.

`node test/attraction.test.cjs` covers typing, per-creature compatibility, spawning,
existing-creature investigation, caps and freshness.
