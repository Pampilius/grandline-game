# Handoff — current state

_Last updated: 2026-12-17 (v0.0.1, design set v2)_

## Where things stand
- **Code:** only the project skeleton (v0.0.1): TypeScript + esbuild into one file
  (`play/GrandLine.html`), seeded RNG, save/load/export/import, error box, debug panel, unit
  tests, soak test, headless-Chrome smoke test. The only "gameplay" is a placeholder day
  counter.
- **Design:** **design set v2 is complete** in `docs/design/` (17 files, merged 2026-12-17
  from Zohaib's notes, three voice notes and two answer rounds). Decision log in
  `docs/design/README.md`. Open questions in `docs/design/16-open-questions.md` (defaults
  in use).

## Next step
- Zohaib reviews design set v2 (or adds more). Then start **Milestone 1: a living village**
  (`docs/ROADMAP.md`): time system, village generator (Coastal Forest), residents and
  Patrician-style economy, trader ships, village map and ledger screens.
- Before coding M1, the placeholder `endDay` and `GameState` will be replaced; bump
  `SAVE_VERSION` (old saves are only test saves, so a clean break is fine; tell Zohaib).

## Known bugs
- None.

## Key decisions (short; full log in docs/design/README.md)
- Phase 1 = village only. Not yet: mayor path, businesses, industry shares, hiring for
  business, difficulty options, rent or money pressure.
- One difficulty (hard). One life per character, saves allowed.
- Procedural village from a seed; 3 area types to start; population 150–950.
- Tiers (10) for people, creatures, moves and bases; rarity (6) for items, treasures and Devil
  Fruits; quality separate.
- 7 attributes incl. Charisma; Kenshi + UnReal World skills; Scroll of Taiwu aptitude,
  mastery and talents.
- 4 fighting styles: Brawler, Swordsman, Sniper, Devil Fruit. Turn-based Taiwu-lite combat.
- Hidden personality (30) from creation points. Conqueror's Haki: natural spark (same odds
  as anyone, ~50–100 worldwide) OR one random personality unlock event. Cheat button.
  Normal Haki: mentor-only, Grand Line+.
- Map: Mount & Blade + Caravaneer 2, real time with pause.
- People in power are never recruitable while in power. The village is mostly cooperative.
