# Handoff — current state

_Last updated: 2026-12-18 (v0.9.1, Milestone 9 "New look" done, plus the action-gains report)_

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
**Milestone 9 (New look) is done** (v0.8.1–v0.9.0). Zohaib's words are in
`docs/design/sources/voice-and-answers/2026-12-19 map, time and UI feedback.md`. Where things are:
- Style: `src/styles.css`. Faces: `src/ui/portrait.ts`. Scene cards: `src/ui/scenes.ts`.
- The village chart: `src/ui/village-map.ts`. The island chart (canvas, zoom, drag, follow):
  `src/ui/island-canvas.ts`. Island sizes: `ISLAND_SIZES` in `src/systems/island/generate.ts`.
- Verb menus: `verbOf` in `player-panels.ts`. Person menus: `people-panels.ts`. Counters: `player-panels.ts`.
- Ship's log, hotkeys and the clock dial: `main-screen.ts`. Speeds and auto-pause: `app.ts`.

v0.9.1 added the "what it did" report (Zohaib's request, `.../2026-12-19 action feedback.md`):
`src/systems/player/gains.ts` (snapshot/diff, tested in `tests/gains.test.ts`) and `src/ui/gains-ui.ts`
(the card, and "last time" per action id, kept in localStorage).

Ask Zohaib for his reaction and what's next: more polish of the new look (the island actions are still a
button list; conversations, the character sheet and the board could get the same treatment), Phase 1
balance, or Phase 2 (the sea).

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet.
- M7 balance is first-pass: loan rates and collectors, building hours and material costs, base
  threats, follower wages and death rates, crime odds and sentences. Watch feedback.
- Followers only exist on the island map; they don't help in the village or in jail.
- The ship's log lives only in the browser session (not in the save); after a reload it starts empty.
- Ship prices are first-pass (design 15 §5): tune in `src/data/ships.ts`. Steal odds, pirate visit
  rates and the take-by-force fight are first-pass too (`src/systems/sea/heist.ts`).
- The smoke test's old flakiness was found (v0.8.1): when the kid died in the bandit fight, "load last
  save" put them back into the same losing fight, and the script looped. It now heals before the
  fight and stops after two deaths. It also has a 240 s watchdog and saves `FAIL.png` and the
  screen's text when it fails.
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
