# Grand Line

A hard, strategic life-sim and adventure game in a One Piece-inspired world.

## Play
Download **`play/GrandLine.html`** and double-click it. It runs in any modern browser, with
no install. Progress saves automatically in your browser; use **Export save** to back it up.

**Current version (v0.5.0, Milestone 5):** create a village from a seed, then a 14-year-old
born there. Work, trade, train, make friends and enemies among 40–80 villagers, and head out onto
the island: explore under fog of war, forage, hunt, camp, salvage wrecks, and survive (or don't)
wolves, bears, bandits and smugglers in turn-based fights as a Brawler or Swordsman. Take
contracts from the notice board, live through the village's events, chase lost and stolen
things, climb the monthly rankings, and bid at the weekly auction.

## Found a bug?
Tell Claude what you did, what happened, what you expected, plus a screenshot.
If a red error box appears, screenshot it. Exporting your save helps too.

## For development
```
npm install
npm run check   # typecheck, tests (incl. 3-year economy soak), build, browser smoke test
npx tsx scripts/sim-report.ts 8 360   # economy report for 8 villages over 3 years
```
Docs: `docs/design/` (the design), `docs/ROADMAP.md` (plan), `docs/HANDOFF.md` (current state),
`docs/notes/` (implementation notes), `CHANGELOG.md`.
