# Instructions for Claude (read every session)

This is Zohaib's (GitHub: Pampilius) game: a hard, strategic, UI-driven life-sim and
adventure game in a One Piece-inspired world (Scroll of Taiwu, Kenshi, Free Cities,
Patrician III, Battle Brothers). The player starts as a 14-year-old nobody in a
procedurally generated island village and tries to leave with a ship. Phase 1 = the village.

## Start of every session
1. Read `docs/HANDOFF.md` (current state, known bugs, next step) — always.
2. Read `docs/design/README.md` (index, scope, decision log), then the design files relevant
   to the task. `docs/design/` is the source of truth; Zohaib's own words are in
   `docs/design/sources/` (never edit those). `docs/design/archive/` is superseded.
3. Check `docs/ROADMAP.md` for which milestone we're on.

## How we work
- Zohaib no longer uses Obsidian. He tells Claude things in chat (often long voice notes,
  sent in parts with "more coming" / "done"). Claude saves each voice note and answer round
  verbatim into `docs/design/sources/voice-and-answers/`, then folds decisions into the
  design files and the decision log. Claude may keep its own notes in the repo.
- Voice-transcription slips are common: "hockey" = Haki, "Scroll"/"Taibu" = Scroll of Taiwu,
  "Mountain Blade" = Mount & Blade, "Songs of Six" = Songs of Syx.
- Zohaib wants Claude to reference games that do each system well, and to propose options
  in its questions. Anything he doesn't comment on = agreed.
- The game must be hard and strategic everywhere (Scroll of Taiwu difficulty). Never make
  progress just "spend more time"; make it skill, preparation, items, people and knowledge.
- Design before code. If a request conflicts with or isn't covered by the design, ask or
  propose the design change first, and log decisions in `docs/design/README.md`.
- Small milestones. One system/feature per change. Never rewrite working systems wholesale.
- Bugs: Zohaib reports what he did / what happened / expected / screenshot / console errors.
  Reproduce with a test first when possible, then fix.
- On long multi-step tasks, keep working until the response limit rather than stopping
  early to summarise.

## Code rules
- TypeScript, strict. `src/core` and `src/systems` = game rules, no DOM.
  `src/ui` = rendering only, no game rules. `src/data` = content (islands, NPCs, events)
  as typed data — content additions should not need logic changes.
- All state in one JSON-serializable `GameState`. Changing its shape → bump
  `SAVE_VERSION` and add a migration in `src/core/save.ts`. Never break old saves silently.
- All randomness through `Rng` (seeded). Never `Math.random()` in game logic.
- Every new system gets tests, and must be covered by the soak test (many seeds × many
  days, `validateState` must stay clean). Extend `validateState` with new invariants.
- Add debug-panel shortcuts for new systems (jump to island, spawn event, etc.).
- No canon One Piece character art. Graphics = code-drawn UI, maps, icons.

## Before every commit/delivery — all must pass
`npm run check`  (typecheck → unit tests + soak → build → headless-Chrome smoke test)
Then update `CHANGELOG.md`, `docs/HANDOFF.md`, ROADMAP checkboxes, and bump `version`
in package.json. Commit the built `play/GrandLine.html` (that's what Zohaib plays).
Tell Zohaib what was tested.

## Environment notes
- Chrome at /usr/bin/google-chrome; Python Playwright drives it in `scripts/smoke.py`.
- `npm install` after a fresh clone.
