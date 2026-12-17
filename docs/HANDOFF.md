# Handoff — current state

_Last updated: 2026-12-17 (v0.4.0, Milestone 4 done)_

## Where things stand
- **Milestones 1–4 are done:** a living village; you; people; and now the island map with
  creatures, bandits, encounters, turn-based combat (Brawler, Swordsman), gear, losing outcomes,
  captivity, and wild activities.
- Code map: `src/systems/player/` (you), `src/systems/people/` (villagers), `src/systems/island/`
  (map, travel, groups, encounters, activities), `src/systems/combat/` (gear, fights, outcomes),
  `src/systems/` (economy, simulation, traders, weather), `src/ui/` (screens; island UI in
  `island-ui.ts`). Numbers: `docs/notes/*-model.md`.
- Dev tools: `scripts/sim-report.ts`, `scripts/people-report.ts`, `scripts/fight-report.ts`, the bot
  kid in `tests/player.test.ts`, the explorer bot in `tests/island.test.ts`.

## Next step
**Milestone 5 — Board and deeds** (`docs/ROADMAP.md`). Read design 12 (quests and events) first.
Natural hooks from M4: the head woodcutter / militia captain can post beast and bandit contracts;
"tough" reputation and fights won feed deeds; the bandit camp and smuggler cove are quest sites.

## Known issues / watch list
- Balance is first-pass: the wilds are very deadly for a fresh kid at night (by design) — watch
  feedback. `scripts/fight-report.ts` shows the benchmark numbers.
- No sub-proficiencies per weapon type yet; mastery per move only. No Sniper (M6).
- Groups only simulate while you're on the island; they don't raid the village.
- Gossip doesn't lie yet. No followers yet (M7).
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
