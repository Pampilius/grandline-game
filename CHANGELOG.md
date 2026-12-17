# Changelog

## v0.1.0 — 2026-12-17 — Milestone 1: a living village
- **New village screen:** pick a seed (or roll one), size, sea and 13 optional features
  (school, Marine post, dojo, shipyard, legendary beast…) with a live preview. Same seed +
  options = same village.
- **Coastal Forest villages** generated from the seed: name, 150–600 people, 30 professions,
  up to 40 locations, resource richness, tavern name, market day.
- **Time:** real time with pause (3 speeds), +1 hour / +1 day, 120-day year with 4 seasons,
  day phases, daily weather, tides.
- **Economy (Patrician III / Free Cities-style):** 25 goods; production chains
  (grain → flour → bread, fish + salt → salted fish…); four classes (poor, working, middle,
  wealthy) buying food, firewood, drink, clothing, tools, medicine, luxuries within budgets;
  prices from supply vs demand; spoilage; shortages and gluts; services; prosperity;
  monthly population change and people switching trades; village level can grow or shrink.
- **Trader ships** arrive every 1–3 weeks, buy surplus and sell imports at outside-world prices.
- **Screens:** Village map (districts, locations, open/closed by the hour), Ledger
  (population, classes and needs, services, work), Market (prices, 30-day trends, stock,
  trader), News (everything that happened).
- **Debug panel:** skip 7/30/120 days, bring a trader, force a storm, state check.
- Old v0.0.1 test saves can't be loaded (a clear message says so).
- Tested: typecheck, 16 unit tests, 3-year soak across 16 villages, headless-Chrome
  click-through of every screen.

## Design set v2 — 2026-12-17 (docs only, no code change)
- Full game design for Phase 1 (the village) in `docs/design/`: 17 files merged from Zohaib's notes, voice notes and two answer rounds.
- Zohaib's original notes and voice notes saved in `docs/design/sources/`; old Obsidian notes archived.
- Roadmap rewritten into Milestones 1–8 for the village phase.

## v0.0.1 — 2026-11-18
- Project skeleton: build into a single playable file, saving/loading, export/import saves,
  on-screen error reporting, debug panel, automated tests.
- Placeholder: home village with a day counter.
