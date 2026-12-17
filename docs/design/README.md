# Grand Line — Design Set v2

**Source of truth for the game's design.** Merged on 2026-12-17 from Zohaib's own notes, the earlier Obsidian notes, three voice notes, and two rounds of answers. Where earlier material disagrees with this set, **this set wins**.

- Zohaib's original words: [`sources/`](sources/) (never edited; read these when in doubt)
- Superseded earlier notes: [`archive/`](archive/) (kept for ideas only)
- Open questions: [`16-open-questions.md`](16-open-questions.md)

## Scope right now
**Phase 1 = the starting village only**, until the player leaves with a ship. Everything after that (sailing, the Blues, the Grand Line…) is designed later. The world outside the village is simulated in low detail from day 1 so news, rivals and Haki holders exist.

**Not in scope yet** (decided to do later): becoming mayor, running businesses, buying industry shares, hiring employees for businesses, difficulty options.

## Files
| # | File | What it covers |
|---|---|---|
| 00 | [Pillars and references](00-pillars-and-references.md) | Design rules, the difficulty philosophy, which game we borrow what from |
| 01 | [World, tiers and rarity](01-world-tiers-rarity.md) | Tiers for people, creatures, moves and bases; rarity for items, treasures and Devil Fruits; quality; village levels; world simulation scale |
| 02 | [Village generation](02-village-generation.md) | Seeds, area types, population, professions, optional features, locations, wild areas |
| 03 | [Character](03-character.md) | Character creation, attributes, body, health, injuries, needs, age |
| 04 | [Skills, aptitude and talents](04-skills-aptitude-talents.md) | The full skill list, how skills grow, aptitude, mastery, education, books, mentors, talents |
| 05 | [Combat](05-combat.md) | The four fighting styles, turn-based fights, moves, Style XP |
| 06 | [Personality and Haki](06-personality-and-haki.md) | 30 personalities, hidden personality, Conqueror's Haki, normal Haki, Devil Fruits |
| 06b | [Conqueror's unlock events](06b-conqueror-unlock-events.md) | The 5 unlock events for each personality |
| 07 | [People and relationships](07-people-and-relationships.md) | Interactable NPCs vs residents, closeness, tiers, recruiting, crew, people in charge |
| 08 | [Economy](08-economy.md) | Patrician 3 / Free Cities-style economy, classes, services, market, shops, auctions, bank |
| 09 | [Items](09-items.md) | Item categories, rarity vs quality, repair, boosters, materials |
| 10 | [Building and camping](10-building-and-camping.md) | Slot-based building ladder, camps, upkeep, raids |
| 11 | [Map, travel and time](11-map-travel-time.md) | Area map, real time with pause, speed, map knowledge, day/night, weather |
| 12 | [Quests, events and deeds](12-quests-events-deeds.md) | Contracts, events, lost items, the deeds board, rankings, rivals |
| 13 | [Creatures and enemies](13-creatures-and-enemies.md) | Wildlife and bandits for each area type, behaviour, the legendary beast |
| 14 | [Failure, crime and death](14-failure-crime-death.md) | Knockouts, capture, jail, suspicion, one life + saves |
| 15 | [Getting a ship](15-getting-a-ship.md) | Every route off the island |
| 16 | [Open questions](16-open-questions.md) | What's still undecided |

## Decision log (most recent first)
**2026-12-17 (Milestone 5 build, Claude's calls — Zohaib can overrule)**
- The notice board is in the square; the Board tab can be read anywhere but taking, haggling and collecting happen at the board.
- You hold at most 2 contracts; 3–5 are on offer; you can haggle once per contract; missed deadlines cost closeness and leave an "unreliable" deed.
- Opening hooks are timed by your days alive (first job, bully, mentor, stranger, lost child, bottle), then fixed beats (festival, raid warning, raid) and 6 random events scheduled at world start.
- Bully and rival fights are spars (non-lethal; you yield at 60% health). The bandit raid is a real fight.
- Gossip stays truthful for now.
- Weekly auction on market day 10:00–14:00 with NPC bidders and a 10% fee; listing board 5% fee; buy orders hold your money in escrow.
- Lost and stolen items are real objects held by a group, a site or a fence; after ~30 days they are fenced into the auction.
- NPC adventurers really go out; they can die and lose their gear, which becomes a lost-item notice.

**2026-12-17 (Milestone 4 build, Claude's calls — Zohaib can overrule)**
- The island map is a 40 × 28 tile grid (0.5 km a tile) generated from the seed; you click to walk, time runs and pauses itself when something happens.
- Gossip stays truthful for now (Zohaib didn't answer the question about lies; easy to add later).
- Nothing from the wilds enters the village tiles. The village is safe; the farmland at night is not.
- Combat v1 uses one shared range for the whole fight (not per enemy); outnumbered = −5 defence per extra enemy.
- You lose a fight at 35% overall health (pain), not only at head/chest 0, so being chewed on the legs counts.
- Weapons and armour are items with quality and edge; sold at the smithy, carpenter, butcher, woodcutters, tailor, tannery, general store. Gear sub-proficiencies (knife/axe/sabre) come later.
- Style aptitude is chosen at creation from the same aptitude points as skills.
- Rescuers bind your wounds; bandits leave you after an hour; smugglers kill or drown witnesses.

**2026-12-17 (Milestone 3 build, Claude's calls — Zohaib can overrule)**
- 40–80 interactable people (40 + population/20). Children under 10 stay residents.
- Your family (parent in your background's trade, maybe a second parent and a sibling) are real people you live with.
- Closeness is capped at Friend until you do their personal favour; Sworn Companion needs the deep quests of a later milestone.
- Tier v1 comes from physical attributes and defence skills only, until combat (M4) adds styles, moves and gear.
- People in charge act monthly by personality on concrete levers: taxes, harbour fees, curfews, patrols, clinic prices, school fees, festivals (one a season), guild pay and strikes. Big decisions pop up and pause the game.
- Strangers show as "a man (fisher)" until you meet them; people in charge are known by name.
- Loans to some personalities (cunning, greedy, reckless, lazy) may never come back.

**2026-12-17 (Milestone 2 build, Claude's calls — Zohaib can overrule)**
- Character creation: 35 attribute points (base 5, max 20 at 14), 6 aptitude points, 9 backgrounds, one good + one bad birth trait. Numbers in `docs/notes/player-model.md`.
- Attribute limits grow with age (35 at 14, +10 a year) so a kid can't out-train an adult.
- Family kids get a bed and two free plain meals; orphans and drifters sleep rough and can be robbed.
- The game never saves a dead character: "load last save" returns to before the fatal action.
- Debug time-skips move the village only; your character doesn't eat, heal or work.
- Village production now happens in the morning and villagers buy at night, so you can buy today's food during the day.
- Bandages added as a good (tailors make them).

**2026-12-17**
- One difficulty for now: hard, Scroll of Taiwu-style ("easy to fail unless you're mindful"). Becomes "Hard" when difficulties are added.
- Conqueror's Haki: everyone (player included) has the same tiny natural chance of being born with it (~50–100 holders worldwide among millions). Born with it → a mandatory discovery event, at the latest a few days into the Grand Line. Not born with it → one hidden personality-based unlock event (1 of 5, random) is the only way. A cheat button reveals it.
- Normal Haki: mentor-only, impossible before the Grand Line; advanced forms New World+.
- Four fighting styles: **Brawler, Swordsman, Sniper, Devil Fruit**. Turn-based Scroll of Taiwu-lite fights with distance, stamina and moves; rows when a crew exists.
- **Tiers** (10) for people, creatures, moves, bases. **Rarity** (6) for items, treasures, Devil Fruits. **Quality** (condition) separate from rarity.
- Village is **procedurally generated from a seed**; 3 area types to start (Coastal Forest, Mountain Highland, Desert Steppe); population 150–900; ~70% ordinary citizens; optional features chosen at creation (e.g. a school).
- Village level (1–5) controls which tiers live in and visit the village.
- No finite "finds pool": the village has existed for years, so no easy buried treasure; noteworthy lost items and bandit loot are the ongoing source.
- Village is mostly cooperative: rivals exist, but no village-wide battleground.
- People in positions of power are never recruitable while they hold the position.
- Map: Mount & Blade + Caravaneer 2 style, real time with pause; map knowledge bought or explored.
- Deeds board (on the notice board) + monthly rankings.
- Mayor path, businesses, industry shares, money-pressure rent: **not now**.
- Obsidian dropped; the repo is the single home for design.

**2026-11-19**
- One life per character; saving and reloading allowed.
- Charisma added (7 attributes).
- Devil Fruits possible in the village but ultra rare; good ones rarer.

**2026-11-18**
- TypeScript + single HTML file build; tests and smoke test before every delivery.
