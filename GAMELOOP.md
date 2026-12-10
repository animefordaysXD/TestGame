# Game loop — the Greyreach sandbox

The game is a turn-based, text-first medieval survival RPG. The player is one actor in a
world that does not wait for them: people have personalities, roads cost time, hunger and
thirst tick, and every fight can be avoided, talked through or traded around.

## The loop

```text
             ┌──────────────────────────────────────────────────────┐
             │  ARRIVE  — read the scene, ASCII map and people       │
             └───────────────────────────┬──────────────────────────┘
                                         │
              ┌──────────────────────────┼──────────────────────────┐
              ▼                          ▼                          ▼
      ┌───────────────┐          ┌───────────────┐          ┌───────────────┐
      │ CONVERSE      │          │ TRADE         │          │ VENTURE       │
      │ voice/relation│          │ buy/sell      │          │ actions, roads│
      │ topics, work  │          │ gear/supplies │          │ threats, duels│
      └───────┬───────┘          └───────┬───────┘          └───────┬───────┘
              └──────────────────────────┼──────────────────────────┘
                                         ▼
             ┌──────────────────────────────────────────────────────┐
             │  RESOLVE — time passes, needs drain, loot/coin/quest  │
             └───────────────────────────┬──────────────────────────┘
                                         │
              ┌──────────────────────────┼──────────────────────────┐
              ▼                          ▼                          ▼
      ┌───────────────┐          ┌───────────────┐          ┌───────────────┐
      │ EAT / DRINK   │          │ REST / SLEEP  │          │ TRAVEL        │
      │ restore needs │          │ restore HP/Fat│          │ next location │
      └───────────────┘          └───────────────┘          └───────────────┘
                                         │
                                         └──────────────► next ARRIVE
```

## Playable locations

1. **Greywatch Village** — the hub. The Broken Wheel tavern (rooms, Mara, Pip, the bandit
   bounty), the Hunter's Guild (Garrick, the wood trial), the backstreets (Nell, the errand,
   look for trouble), Kaldra's Forge (Goblin Iron, weapons) and the market (Pelts for the
   Market, supplies). Procedural villagers, watchmen and pedlars fill the square.
2. **Old Stone Road** — the road out. Halvard and the caravan-road work, pilgrims and pedlars
   to talk or trade with, and outlaws who may be fought. Quick travel is one click from the
   village map.
3. **Whispering Wood** — the first farming zone. Hunters and woodcutters, grey wolves and
   goblin raiders, its own scout/forage/rest/hunt action set, forest events and the guild's
   trial. Survival matters most here.
4. **Blackfen Marsh** — the next wild step, reachable from the wood on a three-league road.

The wider map (castle, coast, hills, desert, tundra, mountains) remains travel content and
future expansions.

## What the player does each turn

1. **Read the place.** Scene text, weather, hostility, ASCII map and the People panel.
2. **Choose an interaction.**
   - **Converse** opens a personality-driven dialogue. Voices come from the NPC's
     personality and behavior; relation changes the closing tone. Topics include rumours,
     work, compliments and threats; town NPCs add authored topics and quest hints.
   - **Trade** opens a procedural stock of gear and trail supplies. Buy with gold, sell
     carried goods.
   - **Attack** starts the five-move duel overlay: Attack, trained Skills, Dodge, Block,
     battle Items. A win awards XP and can drop gold, pelts/ears or gear.
   - **Quests** are accepted and turned in at their venue.
3. **Take an area action** (Scout, Scavenge, Rest, Hunt) or **Travel**. The wood uses its own
   hunting/foraging set.
4. **Survive.** Hunger, thirst and fatigue fall with time. Eat rations, drink water, rest.
   At zero hunger or thirst the character takes damage.
5. **Sleep or move on.** A rented tavern room restores HP and fatigue and advances a day.
   Roads start timed journeys with interruption events.
6. **Grow.** Kills grant `max(1, level gap) × race base XP × rank multiplier`; quests grant
   flat XP. Levels grant three manual stat points, so hunting weaker mobs is poor XP while
   higher-rank prey teaches little. Sell pelts at the market, buy consumables and gear, and
   take caravan work when the road opens.

## Survival and economy

- **Gold** starts at 25. Quests, selling loot and bounties bring more in.
- **Rations / water** start at 2 each. Hunt and Scavenge can add them; traders sell them.
- **Hunger / thirst** fall about 2 and 2.8 per game hour; **fatigue** about 1.5.
- **Zero hunger** deals 2 damage every 30 minutes; **zero thirst** deals 3.
- **Sleep** restores HP and fatigue. **Rest** restores some fatigue.
- Equipment has five rarities; traders stock by NPC level and pay half price for goods.

## NPCs

Every non-town NPC is procedurally generated: name, age, gender, personality, traits,
behavior, stats, skills, level, relation and body. Their **voice** is chosen from the
personality, with behavior rules as a fallback. Populace tables fill the three locations
with roles (villager, watchman, pedlar, pilgrim, hunter, woodcutter, outlaw). Town NPCs
are authored but use the same dialogue module with a fixed voice and custom topics.

## Design intent

- **Freedom with consequences.** Talk, trade or fight; each is a real path with costs.
- **Time is the pressure.** Every action and journey advances the clock and drains needs.
- **Data over code.** New voices, topics, trade stock, populace roles and quests live in
  data files.
- **One character model.** Player and NPCs share stats, skills, equipment rules (where
  applicable) and the same dialogue/duel systems.

## Next hooks

- Recruit companions, faction reputation, hirelings and caravans.
- Skill checks in dialogue and travel (INT/CUN/CHA) instead of always-open options.
- More ASCII regions and interiors keyed to the current location.
- Day/night schedules for NPCs and shop hours.
- Skill training and skill points from level-ups; more weapon skill trees.
- Caravan escort jobs with travelling merchants and road ambushes.
