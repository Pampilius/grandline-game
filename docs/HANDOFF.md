# Handoff — current state

_Last updated: 2026-12-18 (v0.7.3, Milestone 8 in progress: parts 1–3 of 4 done)_

## Where things stand
- **Milestones 1–7 are done:** a living village; you; people; the island and combat; the board,
  events, deeds and market; growth (Sniper, loadouts, books, mentors, spars, insight, talents,
  training, boosters, routines, mountain and desert islands); and M7: the bank and moneylender,
  building (cache → cabin and dock, fittings, upkeep, raids, land notices), followers (2, friends or
  hired, orders, wages, pirate willingness) and crime (6 crimes, witnesses, hidden suspicion, the
  militia, the fence, punishments, the jail screen).
- Code map: `src/systems/player/` (you), `src/systems/people/` (villagers), `src/systems/island/`
  (map, travel, groups, encounters, activities), `src/systems/combat/` (gear, fights, outcomes),
  `src/systems/board/` (contracts, events, deeds, market), `src/systems/growth/` (books, mentors,
  talents, training, boosters), `src/systems/money/` (bank), `src/systems/building/` (bases),
  `src/systems/crime/` (crime, jail), `src/systems/people/followers.ts`,
  `src/systems/` (economy, simulation, traders, weather), `src/ui/` (screens; island UI in
  `island-ui.ts`, board in `board-ui.ts`). Numbers: `docs/notes/*-model.md`.
- Dev tools: `scripts/people-report.ts`, `scripts/fight-report.ts [kind]`, `scripts/board-report.ts`, `scripts/sim-report.ts <seeds> <days> <area>`, the bot
  kid in `tests/player.test.ts`, the explorer bot in `tests/island.test.ts`.

## Next step
**Milestone 8 — Leaving, in progress** (`docs/ROADMAP.md`, design 15 §5 has every M8 decision).
Done: part 1 (v0.7.1): `src/systems/sea/ships.ts` (vessels, the boat shed, mooring, crew, deckhands,
provisions, setting sail, foundering, signing on / stowing away on the trader, the Phase 1 ending in
`src/ui/sea-ui.ts`), `src/data/ships.ts`. Part 2 (v0.7.2): the shipyard, trader commissions, used-ship
offers (`ships.ts`), and rowing on the map (`src/systems/sea/rowing.ts`; `MapPos.afloat`, coastal water
in `travel.ts`). Part 3 (v0.7.3): `src/systems/sea/shipwright.ts` (keels at your dock, derelicts from
storms and the old sea-cave hull, carting, hired shipwrights, quality from skill, salvagers, patching).
Next: part 4 (stealing a ship, taking one by force, joining pirates) and v0.8.0, Phase 1 complete.

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet.
- M7 balance is first-pass: loan rates and collectors, building hours and material costs, base
  threats, follower wages and death rates, crime odds and sentences. Watch feedback.
- Followers only exist on the island map; they don't help in the village or in jail.
- Ship prices are first-pass (design 15 §5): tune in `src/data/ships.ts`.
- Crime is only in the village; you can't rob people you meet in the wilds (that's fighting).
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
