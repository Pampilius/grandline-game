# Handoff — current state

_Last updated: 2026-12-17 (v0.1.0, Milestone 1 done)_

## Where things stand
- **Milestone 1 (a living village) is done.** You can create a Coastal Forest village from a
  seed with optional features, then watch it live: time with pause and 3 speeds, seasons,
  weather, tides, a Patrician/Free Cities-style economy (production chains, classes and needs,
  prices, spoilage, services, prosperity, population change, labour moving between trades),
  trader ships, and four screens (Village map, Ledger, Market, News) plus a debug panel.
- There is **no player character yet**. That's Milestone 2.
- Design: `docs/design/` (v2). Economy implementation notes and tuning targets:
  `docs/notes/economy-model.md`. Dev tool: `npx tsx scripts/sim-report.ts [seeds] [days]`.

## Next step
**Milestone 2 — You** (`docs/ROADMAP.md`): character creation (background, attribute and
aptitude points, birth traits, hidden personality, Conqueror's spark roll), attributes and
skills that grow by use, needs and conditions, health v1, jobs and work shifts, shops with the
buy/sell spread and cash limits, food and sleep. The player's actions should plug into the
economy (wages from professions, buying from village stock at village prices).

## Known issues / watch list
- Fruit and eggs are often scarce (price 2–3.5×) in late winter and spring. That's intended
  seasonality, but keep an eye on it when the player has to buy food.
- Craft goods (rope, leather, timber) usually sit in a glut at 30% price; fine for now, and
  a money-making opportunity for the player later (buy cheap, sell to traders).
- Shops don't have their own cash reserves yet; the village has one coin pool. Milestone 2
  needs per-shop cash for "shops can't buy everything from you".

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
