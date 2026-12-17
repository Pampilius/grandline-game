# Personalities data

`src/data/personalities.ts` is generated from the tables in `docs/design/06-personality-and-haki.md`
(§1) and `docs/design/06b-conqueror-unlock-events.md`. If the design tables change, regenerate it
with the small Python snippet in the Milestone 2 commit (parses the markdown tables) or edit
both by hand. The ids are the lowercase names (e.g. `freespirit`, `hotheaded`).
