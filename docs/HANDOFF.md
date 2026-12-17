# Handoff — current state

_Last updated: 2026-12-17 (v0.5.4, Milestone 6 in progress: parts 1–4 of 5 done)_

## Where things stand
- **Milestones 1–5 are done:** a living village; you; people; the island map with creatures,
  bandits, encounters, turn-based combat, gear, captivity and wild activities; and now the notice
  board (contracts), story events and visitors, deeds and monthly rankings with a rival, lost and
  stolen items that really circulate, and the market (weekly auction, listings, buy orders).
- Code map: `src/systems/player/` (you), `src/systems/people/` (villagers), `src/systems/island/`
  (map, travel, groups, encounters, activities), `src/systems/combat/` (gear, fights, outcomes),
  `src/systems/board/` (contracts, events, deeds, market),
  `src/systems/` (economy, simulation, traders, weather), `src/ui/` (screens; island UI in
  `island-ui.ts`, board in `board-ui.ts`). Numbers: `docs/notes/*-model.md`.
- Dev tools: `scripts/sim-report.ts`, `scripts/people-report.ts`, `scripts/fight-report.ts`, `scripts/board-report.ts`, the bot
  kid in `tests/player.test.ts`, the explorer bot in `tests/island.test.ts`.

## Next step
**Milestone 6 — Growth, in progress.** Done: Sniper, proficiencies, per-style loadouts (v0.5.1);
books, mentors, spars, insight, the retired legend, classmates (v0.5.2, `src/systems/growth/`).
talents (v0.5.3, `src/data/talents.ts`, `src/systems/growth/talents.ts`).
training methods, soreness, protein, boosters, routines (v0.5.4).
Next: training methods and boosters; then the two
new area types.

Milestone 6 scope: (`docs/ROADMAP.md`): Sniper, proficiencies, move tiers and loadouts;
books, mentors, insight, school; talents; training methods with ceilings; the two new area types.
Read the design files on skills/attributes and fighting styles first. Hooks from M5: the mentor
event and the wandering smith/bounty hunter visitors are natural places for mentors and books.

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- No sub-proficiencies per weapon type yet; mastery per move only. No Sniper (M6).
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet. No followers yet (M7).
- M5 balance is first-pass: contract pay, NPC outing death rates, auction bidder budgets
  (`docs/notes/board-model.md`). Bandit raids only happen as the fixed day-34 event so far.
- Only one camp-clearing / cove investigation at a time; deliveries only go to known sites.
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
