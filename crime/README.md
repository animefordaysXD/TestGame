# Crime and jail module

`crime/data.js` defines action severity, fines, jail minutes, authorities and jail/release
sites. `crime/crime.js` records crimes and runs the jail loop.

## Stages

`commit(action, context)` stores four independent flags:

- `criminal` - the action was a crime by classification.
- `witnessed` - at least one living NPC or venue NPC saw it.
- `reported` - a witness reported it to an authority in that jurisdiction.
- `known` - authorities can attribute it to the player.

A witnessed crime in the wilderness has no authority to report to, so it stays
`known: false`. An unwitnessed town crime is also unknown.

## Consequences

- Guards/knights that defeat the player call `jailPlayer`. The sentence sums active known
  crimes: severity drives fine and minutes.
- The player is moved to the jail site and set `captured`.
- `payFine` needs enough gold; `serveTime(minutes)` advances the game clock; `labor()` gives a
  larger sentence credit.
- `release` resolves the charges and moves the player back to `releaseSite`.
- The jail overlay lists charges, sentence, served time, gold and the three actions.
- Killing a beast (`nature: "beast"`) is not murder and creates no charge.
- Actual death is handled by `mainCharacter.setDefeat` and the Game Over overlay, not jail.

## Deferred

Scamming and pickpocketing are not implemented. Future theft should call
`commit("theft", ...)` and use the same witness/report/known stages.

`node test/crime.test.cjs` and `test/defeat.test.cjs` cover classification, attribution,
capture, sentence scaling, fines, time and labour.
