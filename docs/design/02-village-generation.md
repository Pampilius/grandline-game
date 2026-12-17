# 02 — Village generation

The starting village is **procedurally generated from a seed**. The seed is shown on screen, so a village can be replayed or shared. The generator assembles the village from **hand-written modules** (area types, location modules, roles, creatures, events), so every village is different but built from tested parts.

---

## 1. Generation steps
1. **Seed** → all random choices come from it.
2. **Area type** (pick or random): Coastal Forest, Mountain Highland, Desert Steppe (more later). Every village is on an **island coast**, since you must leave by sea; the area type decides the interior.
3. **Sea and position:** which Blue, and how far from the Grand Line (scales tiers: further = weaker).
4. **Village level (1–3 at start):** sets population and prosperity (see [01](01-world-tiers-rarity.md)).
5. **Resources:** from the area type plus random deposits (fish, timber, iron, copper, salt, stone, clay, herbs, game, fertile land, water).
6. **Optional features** (player toggles at creation: *Random / Include / Exclude*; see §3).
7. **Economy:** industries come from resources and features; professions are assigned to residents (see [08](08-economy.md)).
8. **People:** residents by class and profession; 40–80 interactable characters with roles, personalities, histories and relationships (see [07](07-people-and-relationships.md)).
9. **Map:** village districts plus 5–8 wild zones from the area type; hidden sites (camps, dens, caves, ruins) placed.
10. **History pre-run:** simulate several years at low detail to create relationships, grudges, bases, circulating loot, deeds history and graves.
11. **Opening events:** schedule the fixed and random events for the first days (see [12](12-quests-events-deeds.md)).

---

## 2. Population
- **Population:** 150–950, by village level. **More people = more prosperous** (the village can support them).
- **Who lives there (roughly):**
| Group | Share | Notes |
|---|---|---|
| Ordinary working citizens | ~55% | Fishers, farmers, labourers, servants, shopkeepers' families |
| Skilled tradespeople | ~10–15% | Smiths, carpenters, shipwrights, tailors, cooks, doctors, merchants |
| Fighters | ~8–12% | Militia, hunters, guards, Marines (if a post exists), adventurers, bounty hunters |
| Children (under 14) | ~12–15% | Not workers |
| Elders | ~5–8% | Some retired fighters or masters |
- About **70% are ordinary citizens** doing citizen-level work. **Fighters are always well under 50%.**
- **Classes** (Free Cities-style; shares shift with prosperity): Poor · Working · Middle · Wealthy (see [08](08-economy.md)).
- **Interactable characters:** 40–80 people with names, personalities, dialogue, friendship and full simulation. **Residents** are lighter: they have a profession, a class and a household, and they count in production, consumption, workforce and events. Any resident can be **promoted** to an interactable character when they start to matter (from [Level of detail](sources/zohaib-notes/Level_of_detail.md)).

---

## 3. Optional features (chosen at village creation)
Each can be **Random / Include / Exclude**. Some need a minimum village level.

| Feature | Min level | What it adds |
|---|---|---|
| School | 2 | Education: the best way to learn Literacy, Numeracy, Commerce, Geography, History (see [04](04-skills-aptitude-talents.md)) |
| Marine post | 1 | 5–15 Marines and an officer; order, inspections, suspicion, wanted posters |
| Dojo | 1 | Paid training and a master for Swordsman or Brawler |
| Doctor's clinic | 1 | Healing, medicine, a doctor's assistant job |
| Shrine / temple | 1 | Rest, stress relief, books, history, omens |
| Bank / moneylender | 2 | Deposits and loans (see [08](08-economy.md)) |
| Auction house | 2 | A weekly auction (smaller villages hold it in the square) |
| Shipyard | 2 | Can build real ships; otherwise only small boats (affects [15](15-getting-a-ship.md)) |
| Mine | 1 | Needs an ore deposit; mining jobs, ore |
| Lighthouse | 1 | Ship spotting, a keeper NPC |
| Black market | 2 | Fences and contraband |
| Bandit stronghold | 1 | A large bandit base in the wilds (harder start) |
| Legendary beast | 1 | The island's famous beast (see [13](13-creatures-and-enemies.md)) |
| Retired legend | 1 | A former high-tier fighter living quietly (a possible mentor) |

---

## 4. Village locations (modules)
Every village has the **core**; other modules appear based on level, resources, area type and features.

**Core (always):** your home · square and notice board · market street (stalls) · general store · tavern/inn · mayor's hall · harbour/docks · residential lanes · back alleys · militia yard · graveyard

**By economy and resources:** fish market · warehouses · net-mender · boat shed · smithy · carpenter · tailor · butcher/smokehouse · tannery · bakery · mill · brewery · granary · farms · orchard · pasture · woodcutters' camp · quarry · mine · saltworks · ropewalk · charcoal kilns · beekeeper · date grove (desert) · caravan yard (desert) · herbalist

**By features:** school · clinic · shrine · dojo · bank · auction house · shipyard · lighthouse · Marine post · black market

Each location module defines: opening hours, workers (professions), services, what it buys and sells, jobs, events, and danger by time of day.

---

## 5. Area types (3 to start)
Each area type defines terrain zones, resources, weather, creatures and bandits. Full creature lists are in [13](13-creatures-and-enemies.md).

### Coastal Forest
| Zone | Features | Danger |
|---|---|---|
| Beach and coves | Beachcombing, shellfish, swimming | Low; smugglers at night |
| Farmland | Fields, orchards, pasture | Low; raids in bad seasons |
| Forest edge | Gathering, small game, woodcutting | Low–Medium |
| Deepwood | Big game, rare herbs, getting lost | High |
| Cliffs and sea caves | Climbing, nests, caves that flood at high tide | Medium–High |
| Wreck shoals | Salvage after storms | High |
| Hidden sites | Smuggler cove, beast den, wolf den, hermit's hut | Varies |
- **Resources:** fish, timber, salt, shellfish, game, herbs, honey
- **Weather:** rain, storms, fog
- **Bandits:** forest bandits, smugglers, wreckers

### Mountain Highland
| Zone | Features | Danger |
|---|---|---|
| Terraced fields | Farming, goats | Low |
| Pine woods | Timber, game, herbs | Medium |
| Foothills and quarry | Stone, boulder training | Medium |
| Mines (active / abandoned) | Ore, collapses, bad air | Medium–High |
| River gorge and waterfall | Fishing, waterfall training | Medium |
| High pass | The road over the mountain, ambushes | High |
| Peaks | Eagles, cold, views of the sea | High |
| Hidden sites | Bandit fort, bear caves, an old hermitage | Varies |
- **Resources:** iron, copper, stone, timber, furs, river fish, herbs
- **Weather:** cold, snow, avalanches (winter), clear thin air
- **Bandits:** mountain bandits who charge tolls on the pass

### Desert Steppe
| Zone | Features | Danger |
|---|---|---|
| Oasis and date groves | Water, farming | Low |
| Grass steppe | Grazing, game, riders | Medium |
| Dry riverbeds (wadis) | Paths, flash floods after rain | Medium |
| Rocky badlands | Caves, lizards, ambush spots | High |
| Dunes | Getting lost, heat, sandstorms | High |
| Salt flats | Salt, mirages | Medium |
| Ancient ruins | Archaeology hooks (later), traps | High |
| Hidden sites | Raider camp, hyena dens, a forgotten well | Varies |
- **Resources:** salt, dates, camel and goat products, copper, glass sand, incense, spices (rare)
- **Weather:** heat, cold nights, sandstorms, rare rain (flash floods), **water scarcity** (water is a real need in the wilds)
- **Bandits:** steppe raiders on camels or horses (fast and hard to outrun)

---

## 6. What the player sees at creation
1. Pick or randomize: **area type**, **sea**, **optional features**, **seed**.
2. Preview: village name, level, population, main industries, and a short description ("A struggling fishing hamlet under a Marine post, with a bandit stronghold in the hills").
3. Then character creation ([03](03-character.md)).
