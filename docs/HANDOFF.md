# Handoff — current state

_Last updated: 2026-12-17 (v0.3.0, Milestone 3 done)_

## Where things stand
- **Milestones 1–3 are done:** a living village, you (creation, needs, health, jobs, shops,
  training), and people (40–80 interactable villagers with routines, ties, dreams, conversations,
  closeness with tier gaps, favours, gossip, reputation, people in charge with policies).
- Code map: `src/systems/player/` (you), `src/systems/people/` (everyone else), `src/systems/`
  (economy, simulation, traders, weather), `src/ui/` (screens). Numbers and tuning:
  `docs/notes/economy-model.md`, `docs/notes/player-model.md`, `docs/notes/people-model.md`.
- Dev tools: `npx tsx scripts/sim-report.ts`, `npx tsx scripts/people-report.ts`, the bot kid in
  `tests/player.test.ts`.

## Next step
**Milestone 4 — The wilds and combat v1** (`docs/ROADMAP.md`). Read design 05, 11, 13, 14 first.
Hooks M3 left for it: tier v1 (`src/systems/people/tier.ts`) should be replaced by a Power Rating
that includes fighting styles, moves and gear; "tough" reputation and the head woodcutter /
militia captain roles are natural sources of hunts and bandit news; "Spar/Challenge" is the
missing conversation option.

## Known issues / watch list
- First-pass balance on closeness gains, favour rewards and leader decision rates (~10 pop-ups a
  year). Watch Zohaib's feedback.
- `jobName` for people without a trade estimates age from birth relative to day 0.
- Gossip doesn't lie yet (design says rumours can be wrong); exaggeration is only "heat".
- No follower/recruiting yet (M7). Pirate willingness is generated but hidden and unused.
- Balance from M2 still first-pass (food costs vs wages for orphans).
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
