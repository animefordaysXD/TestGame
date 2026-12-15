# Bounty module

Bounties are optional data on hostile NPC instances (`bounty: { amount, source, claimed }`).
The module owns `{ claims, last, updatedAtTick }` and never creates a second NPC record.

- **Kill:** `combat:ended` with `winnerId: "main"` and `outcome: "kill"` pays the configured
  percentage (50% by default) once and marks the bounty claimed.
- **Live delivery:** a restrained prisoner handed over at the crime jail pays the full
  bounty minus the configured jail fee. The prisoner is marked `delivered`, disappears from
  the remains list and cannot be delivered/claimed again.
- **Eligibility:** only mobs with a positive `bounty` carry one. Bestiary raiders currently
  use 25/40/60 gold; ordinary beasts and most hostiles do not.
- **API:** `bountyFor(id)`, `claimKill(id)`, `deliver(id)`, `jailFee`, `status`.

`test/bounty.test.cjs` covers rope requirements, kill half-pay, jail-only delivery, fee/net
calculation, duplicate rejection and delivered-prisoner cleanup.
