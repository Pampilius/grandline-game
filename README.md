# Grand Line

A hard, strategic life-sim and adventure game in a One Piece-inspired world.

## Play
Download **`play/GrandLine.html`** and double-click it. It runs in any modern browser, with
no install. Progress saves automatically in your browser; use **Export save** to back it up.

**Current version (v0.3.0, Milestone 3):** create a village from a seed, then a 14-year-old
born there. Work shifts, buy and sell, eat, sleep, train, get hurt and heal. Meet 40–80 people
with personalities, routines, dreams and grudges; make friends, do favours, hear gossip, and live
with the decisions of the people in charge.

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
