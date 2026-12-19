# Grand Line

A hard, strategic life-sim and adventure game in a One Piece-inspired world.

## Play
Download **`play/GrandLine.html`** and double-click it. It runs in any modern browser, with
no install. Progress saves automatically in your browser; use **Export save** to back it up.

**Current version (v0.9.0, Milestone 9: a new look):** create a village from a seed on a coastal-forest,
mountain or desert island, then a 14-year-old born there. Work, trade, train, make friends and
enemies among 40–80 villagers, and head out onto the island: explore under fog of war, forage,
hunt, camp, salvage, and survive (or don't) its animals and bandits in turn-based fights as a
Brawler, Swordsman or Sniper. Take contracts from the notice board, chase lost and stolen things,
bid at the auction. Grow by training, books, mentors, sparring and watching others fight, and earn
talents by doing hard things. Save or borrow at the bank (or the moneylender), build a hideout from
a cache to a cabin and a dock, take up to two friends or hired hands out with you, and steal if you
dare: suspicion, the militia, the fence and the cells. And then leave: buy a boat or a ship, order one
from abroad, build one at your own dock, raise a wreck, steal one, take one from pirates, or sign on,
stow away or join a pirate crew. Gather a crew, load provisions and set sail. That ends Phase 1.
It all looks like a captain's logbook and sea charts now: a drawn village you click around, menus
instead of button walls, a zoomable island chart, faces for everyone, and keyboard shortcuts (press ?).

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
