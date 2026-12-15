# Residence module

`residence/residence.js` maps the existing saved-NPC character cards to twenty houses.
It owns only `{ houses, assignments, last, updatedAtTick }`; cards, memories and named
characters remain in `npc/` and `characters/`.

- `npc:cardSaved` with `created: true` assigns the first free house.
- `npc:cardRemoved` releases the house.
- `normalize()` reconciles assignments against the cards on every load, removes duplicates
  and assigns unassigned cards in journal order.
- The journal cap is twenty. A new 21st card is rejected with
  **"Your journal is full. Forget someone?"**; edits to existing cards are allowed.
- `enter(index)` returns the card and named character when present. The UI falls back to a
  dialogue profile built from the card if only the card survives.
- `list`, `houseFor`, `npcFor`, `capacity`, `count`, `free`, `status` are public.

`test/residence.test.cjs` covers assignment, entry, the 21st rejection, deletion/reuse and
save/load.
