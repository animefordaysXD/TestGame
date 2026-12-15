# Party module

The party is a small directly accompanying group, not an army or company.

- Named residents with `journalExempt: true` must first pass the `named` module's individual
  recruitment requirements/obligations. Once those pass, the normal consideration/decision,
  relation, party-size and payment checks still apply. The named identity is preserved and no
  journal card is created.
- `recruit(id)` checks relation (45+), role restrictions, state, party size and optional
  payment. The first ask never succeeds: the NPC enters a consideration period (144 ticks by
  default). Asking again during that cooldown is rejected; once it expires the decision
  needs relation 45 + 10 and is based on relation, reputation, personality and prior
  refusals. Each refusal starts a 288-tick cooldown and lowers later chances.
- `offerStatus(id)` returns `{ stage, waitTicks, ready, needed, relation, attempts, refusals }`
  for the UI. Offers persist in the party slice.
- `eligibility(id)` returns the reason a recruit cannot join plus the current offer status.
- `members()` returns live member views; `combatants()` returns at most four companions.
- `setFormation(id, "front" | "back")` persists until changed.
- `dismiss(id)` removes the member but keeps the named character identity.
- The player plus four companions is the five-combatant cap used by the battle layer.

`node test/ledger-party.test.cjs` covers recruitment, refusals, restrictions, formation,
dismissal and save/load.
