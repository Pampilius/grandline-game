# Handoff — current state

_Last updated: 2026-12-18 (v0.8.0, Milestone 8 done: Phase 1 complete)_

## Where things stand
- **Milestones 1–8 are done (Phase 1 complete).** M8, leaving: vessels and the boat shed, crew,
  provisions, setting sail and the ending screen, the shipyard, trader commissions, used ships, rowing on
  the map, building and raising wrecks, stealing, taking by force, joining pirates (`src/systems/sea/`).
- Before that, **milestones 1–7:** a living village; you; people; the island and combat; the board,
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
**Phase 1 is complete.** The roadmap has nothing after M8 yet. Ask Zohaib what's next. Likely options:
- **Balance and polish of Phase 1** from his playtesting (ship prices, how hard each route is, crime and
  building numbers).
- **Phase 2, the sea** (design not written yet): sailing between islands, the world sim, bounties.
  Saves already keep the departed state (`state.sea.departed`) for it.
- Smaller Phase 1 gaps on the watch list below (gossip that lies, groups raiding the village).
Design for M8 is in design 15 §5; code in `src/systems/sea/` (`ships.ts`, `rowing.ts`, `shipwright.ts`,
`heist.ts`) and `src/ui/sea-ui.ts`.

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet.
- M7 balance is first-pass: loan rates and collectors, building hours and material costs, base
  threats, follower wages and death rates, crime odds and sentences. Watch feedback.
- Followers only exist on the island map; they don't help in the village or in jail.
- Ship prices are first-pass (design 15 §5): tune in `src/data/ships.ts`. Steal odds, pirate visit
  rates and the take-by-force fight are first-pass too (`src/systems/sea/heist.ts`).
- The smoke test very occasionally failed or froze around the island walk (1 in ~10 runs; it never
  happened in 22 traced runs, and a node fuzz of the same walk found nothing slow). It now has a 240 s
  watchdog and saves `FAIL.png` plus the screen's text when it fails, so the next failure says where.
- The pirates who lose their ship don't come back for revenge yet; stolen-ship pursuit is a Phase 2 thing.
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
