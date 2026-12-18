# Handoff — current state

_Last updated: 2026-12-18 (v0.6.3, Milestone 7 in progress: parts 1–3 of 4 done)_

## Where things stand
- **Milestones 1–6 are done:** a living village; you; people; the island and combat; the board,
  events, deeds and market; and growth: Sniper and weapon skill, per-style loadouts, books,
  mentors, spars, insight, the retired legend, talents, training methods with soreness and protein,
  boosters, routines, and the Mountain Highland and Desert Steppe area types.
- Code map: `src/systems/player/` (you), `src/systems/people/` (villagers), `src/systems/island/`
  (map, travel, groups, encounters, activities), `src/systems/combat/` (gear, fights, outcomes),
  `src/systems/board/` (contracts, events, deeds, market), `src/systems/growth/` (books, mentors,
  talents, training, boosters),
  `src/systems/` (economy, simulation, traders, weather), `src/ui/` (screens; island UI in
  `island-ui.ts`, board in `board-ui.ts`). Numbers: `docs/notes/*-model.md`.
- Dev tools: `scripts/people-report.ts`, `scripts/fight-report.ts [kind]`, `scripts/board-report.ts`, `scripts/sim-report.ts <seeds> <days> <area>`, the bot
  kid in `tests/player.test.ts`, the explorer bot in `tests/island.test.ts`.

## Next step
**Milestone 7 — in progress.** Done: bank and moneylender (v0.6.1, `src/systems/money/bank.ts`); building (v0.6.2, `src/systems/building/base.ts`, `src/data/buildings.ts`). followers (v0.6.3, `src/systems/people/followers.ts`). Next: crime, suspicion and jail.

**Milestone 7 — Building, money and followers** (`docs/ROADMAP.md`): the building ladder (cache →
treehouse → hut → cabin → dock), the bank / moneylender, followers (up to 2), crime, suspicion and jail.
Read design 10 (building and camping), 08 (bank), 07 (followers) and 14 (crime) first. Hooks from M6:
mentors and spar partners are natural first followers; routines could become multi-day schedules
once you have a base.

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet. No followers yet (M7).
- M5 balance is first-pass: contract pay, NPC outing death rates, auction bidder budgets
  (`docs/notes/board-model.md`). Bandit raids only happen as the fixed day-34 event so far.
- Only one camp-clearing / cove investigation at a time; deliveries only go to known sites.
- M6 balance is first-pass (`docs/notes/growth-model.md`): Sniper vs melee, mentor fees, talent needs,
  the mountain/desert economies (poorer than the coast by design), apex predators' frequency.
- Hunger and water are separate; water only matters in the desert wilds.
- `jobName` for people without a trade estimates age from birth relative to day 0.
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
