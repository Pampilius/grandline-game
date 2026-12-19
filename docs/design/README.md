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
**2026-12-19 (Zohaib)** — every action should show what it did and what it helped towards. Built: a "what it
did" card after each action (growth with progress bars and "~N more like this", then costs and gains),
"last time" in the menus, and gain lines in the ship's log.

**2026-12-19 (Zohaib, after playing v0.8.0)** — the map is too small (the island and how it's drawn), time
passes too fast, and the UI looks too much like his other game. Chosen: nautical chart & logbook style;
much slower clock with auto-pause; PC (mouse + keyboard). Claude's plan, not objected to: village as a
drawn map, context menus instead of button lists, hotkeys, scene cards, generated faces. → Milestone 9.
Built (Claude's calls): speeds 5 / 20 / 100 game minutes a real second; islands small 52×36, medium 64×44,
large 80×56 tiles (0.5 km each; the old one was 40×28), with site distances, extra sites and animal caps
scaling with size; on the island the clock pauses on arrival, on sighting a group, at 19:00 and when rain
or a storm starts; actions grouped Work / Train / Rest / Mingle / Shady; hotkeys letters for tabs and verbs.

**2026-12-18 (Milestone 8 build, Claude's calls — Zohaib can overrule)**
- Ship prices follow the confirmed "300–500 days of work" target rather than the 12–25 g in design 15 §1 (which is more than a whole village's coin): rowboat ~900 b, sloop ~8,000 b, small ship ~36,000 b. Full M8 rules are in design 15 §5.
- Leaving on a sloop counts as finishing Phase 1 (it can reach nearby islands); a rowboat can't leave.
- The crew is separate from the 2 followers. Friends sign on free if willing (eager or open at Close Friend; indifferent only as Sworn Companion; unwilling never). Hired crew get 1.5× wage, 4 weeks up front. Nameless deckhands come from the village's sailors and dockhands.
- Ordering through a trader: 30% deposit, 2–4 trader visits, 14 days to pay the rest; the agent is crooked 6–26% of the time depending on the captain's margin; 3% lost at sea (half refunded).
- Boats on the island map: rowboats and sloops move on sea within 2 tiles of land and over the shoals at any tide; land groups can't reach you on the water; you land by clicking a beach and the boat stays there.
- Building: quality = average over the work of 45 + (Shipwright − required) × 1.6 + small Carpentry/Intelligence terms; hired shipwrights work at 65. A raised derelict's quality is 60% the old hull's, 40% the repair work's. One hull at a time.
- Ships at anchor: pirates 1.2%/day after day 20 (3–6 days, tribute 5% of the village's coin, 60% recruiting); a Marine patrol 0.5%/day with a Marine post or level 3+; the smugglers' sloop at their cove 30% of nights.
- Stealing needs night, enough people (you, promised crew, followers; not paid deckhands) and Sailing. Unseen chance ≈ 0.2 + ((Stealth+Agility)/2 + scouting 15 + right hour 20 − watch×6 [− 30 Marines]) / 100. A failed theft is a fight with the watch. Losing to the trader's sailors or marines = arrest for "trying to steal a ship" (weight 5).
- Taking a pirate ship: fight the watch +1 at night (2 fewer if the militia help: their captain at closeness 25+ and you're known as tough, or 55+). The ship is kept (condition 40–60); you don't have to leave.
- Sailing away, signing on with the trader, stowing away, stealing a ship and joining pirates all end Phase 1 with an ending screen. The save keeps the departed state for Phase 2.

**2026-12-18 (Milestone 7 build, Claude's calls — Zohaib can overrule)**
- Money: a village with a bank gets a bank (open 9–16): savings earn 0.4% a week, loans 3% a week over 4 weeks. Without one, the richest greedy/ruthless/cunning merchant, landowner or innkeeper is the moneylender: 8% a week over 2 weeks.
- No loan on your own name before 16. Pledged gear counts for half its value (60% with the lender); a close friend (closeness 55+, adult, with money) can vouch. At most 2 loans.
- Late loans: a reminder 3 days before, a 5% fee at 1 day late, collateral sold and the guarantor pays (and stops liking you) at 7 days, debt collectors (pay / beg for time / run / fight), and at 21 days the bank goes to the law (you're wanted) while the lender takes it out of your hide in work.
- Building: the ladder is cache (up to 3) → lean-to → treehouse → hut → cabin, plus a dock on a beach (needs a hut and a harbour permit or a hidden cove). At most 2 real bases. Every step needs skills, materials and your hours; materials can be carted from the carpenter, woodcutters or warehouses at shop price plus a carting fee, which makes the site known.
- A hut or cabin within 12 tiles of the village is on village land: the mayor's men give 7 days to buy the land or pay, or it's torn down.
- Threats to a base scale with what's kept there and who knows about it: thieves, animals drawn by food (honey above all), bandits for big known houses.
- Followers: at most 2, only on the island map. Friends come free at closeness 55 (cautious: 70); others are hired weekly (age 16+, wage from their fighting level, greedy ×1.4); proud people won't work for a kid. Orders: attack, guard you, stay back. A week unpaid and they quit, and some steal on the way.
- Crime: weights pickpocket/stall/fencing 1, grave/debt 2, burglary/warehouse/escape 3, mugging 4. Punishment = weight + priors (max 3) + red-handed − confessed ± the judge's personality: warning → fine → stocks → cells → labour → the Marines (if there's a post).
- Suspicion is a hidden 0–100 number; the player sees only Watched (30+), Under suspicion (60+), Wanted. It fades with time and hard work.
- Stolen gear is marked with its owner. The fence pays 30–60%; an honest shop recognises it 35% of the time.

**2026-12-17 (Milestone 6 build, Claude's calls — Zohaib can overrule)**
- With a ranged weapon in hand you start a fight far away if you saw them first; up close bows and slings are clumsy (−15). Stones are free on beaches; arrows and knives can be picked up after a win.
- Proficiency is tracked only for Swordsman and Sniper weapon types (Brawler has none, per design 05). It's capped near the style's aptitude ceiling.
- Loadouts: each style keeps its own moves; 4 moves + 1 stance, +1 slot at style levels 10, 20, 35.
- Books are gear items you own (so they can be lost, stolen, auctioned). Reading is an hour at a time, not after 22:00. Move books need the style level for the move's tier.
- Mentors are ordinary villagers who are much better than you; friends teach free, acquaintances for a fee, proud/traditional/loner people only friends. One lesson per mentor per day. Masters (Expert+) break skill ceilings; the retired legend can raise a style's limit by 10.
- Insight works on any person who fights you with real moves, including bandits; you can only pick up moves of a tier your style allows.
- Talent slots: 3; +1 at age 16, +1 at Power tier 3, +1 after six talent levels; max 6. 17 talents, chosen so each one's unlock is something the game already tracks.
- Muscle needs protein (fish, meat, eggs) and rest; soreness is a new body stat. Boosters are bought and carried, then used.
- Routines are "do it 3 or 6 times" with automatic stops, not multi-day schedules (those can come with followers and building).
- Mountain and desert islands keep the same island shape; only the interior, sites, creatures and economy change. Coastal generation is unchanged.
- Water is a need only out in the desert wilds. A waterskin holds two drinks.
- New professions: miners (mountain mines), with a player job as a mine hand.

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
