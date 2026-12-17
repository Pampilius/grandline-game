# Handoff — current state

_Last updated: 2026-12-17 (v0.2.0, Milestone 2 done)_

## Where things stand
- **Milestone 1 (a living village)** and **Milestone 2 (You)** are done.
- You create a village, then a 14-year-old (background, attribute/aptitude points, traits;
  hidden personality and Conqueror's spark rolled). You live in the village: walk between
  places, eat, sleep, work shifts at 20 jobs, buy and sell, train, get hurt, heal, die.
- Player rules: `src/systems/player/` (types, creation, progress, needs, health, time, shop,
  work, actions). Every action goes through `advancePlayer`, which ticks the village too.
  Numbers and tuning: `docs/notes/player-model.md`. Economy: `docs/notes/economy-model.md`.
- Dev tools: `npx tsx scripts/sim-report.ts [seeds] [days]` (economy); the bot kid in
  `tests/player.test.ts` (survivability benchmark).

## Next step
**Milestone 3 — People** (`docs/ROADMAP.md`). Read the M3 design files first. Things M2 left
ready for it: the tavern "talk with the regulars" and "gossip" actions are placeholders for
real NPCs; jobs have a boss/foreman in flavour text only; relationships, friends and rivals
don't exist yet.

## Known issues / watch list
- Balance is first-pass. A family kid working the docks daily saves ~10–15 b a day and never
  goes hungry; an orphan on the same wage spends most of it on food. Watch Zohaib's feedback.
- Personality effects are only stress tweaks so far (work, social, shrine, sleeping rough).
- The Here tab's action list is rebuilt every click; action indexes are positional (same
  state → same order), keep it that way or switch to ids.
- Fruit and eggs are often scarce (price 2–3.5×) in late winter/spring (intended).
- Craft goods (rope, leather, timber) usually sit in a glut at 30% price.
- Debug skips don't tick the player (no eating/healing) but the player still ages.

## Key decisions (short; full log in docs/design/README.md)
- Phase 1 = village only. Not yet: mayor path, businesses, industry shares, hiring for
  business, difficulty options, rent or money pressure.
- One difficulty (hard). One life per character, saves allowed.
- Procedural village from a seed; 3 area types (Coastal Forest built; Mountain Highland and
  Desert Steppe in M6); population 150–950.
- Tiers (10) for people, creatures, moves and bases; rarity (6) for items, treasures and Devil
  Fruits; quality separate.
- 7 attributes incl. Charisma; Kenshi + UnReal World skills; Scroll of Taiwu aptitude,
  mastery and talents. 4 fighting styles: Brawler, Swordsman, Sniper, Devil Fruit.
- Hidden personality (30). Conqueror's Haki: natural spark (same odds as anyone) OR one
  random personality unlock event; cheat button. Normal Haki: mentor-only, Grand Line+.
- Map: Mount & Blade + Caravaneer 2, real time with pause.
