# Party module

The party is a small directly accompanying group, not an army or company.

- `recruit(id)` checks relation, role restrictions, state, party size and optional payment.
  Acceptance is based on relation, reputation and personality.
- `eligibility(id)` returns the reason a recruit cannot join.
- `members()` returns live member views; `combatants()` returns at most four companions.
- `setFormation(id, "front" | "back")` persists until changed.
- `dismiss(id)` removes the member but keeps the named character identity.
- The player plus four companions is the five-combatant cap used by the battle layer.

`node test/ledger-party.test.cjs` covers recruitment, refusals, restrictions, formation,
dismissal and save/load.
