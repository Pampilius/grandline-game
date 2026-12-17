# 01 — World, tiers and rarity

Three separate scales are used across every system:
- **Tier:** how *strong or important* something is: people, creatures, bases, fighting moves, talents.
- **Rarity:** how *rare and valuable* something is: items, treasures, Devil Fruits.
- **Quality:** what *condition* an item is in: Ruined → Masterwork. A Legendary sword can be badly rusted.

---

## 1. Tiers (people, creatures, bases)
Tier is derived from a character's or creature's overall **Power Rating** (computed from attributes, style levels, moves, Haki, Devil Fruit and gear). It's a label for players and a rule for the simulation (who appears where, who can befriend whom).

| Tier | Name | Power Rating | Examples |
|---|---|---|---|
| 1 | **Small Fry** | 0–10 | Village kid (you at the start), untrained villager, rabbit, seagull |
| 2 | **Deckhand** | 10–25 | Average adult, bully teen, wild dog, fox, bandit recruit |
| 3 | **Brawler** | 25–50 | Tough dockhand, hunter, militia guard, bandit raider, wolf, boar |
| 4 | **Seasoned** | 50–100 | Militia captain, bandit lieutenant, veteran hunter, bear, pirate officer of a weak crew |
| 5 | **Officer** | 100–200 | Bandit chief, Marine lieutenant in the Blues, legendary beast of a weak island, a Blue rookie captain |
| 6 | **Captain-class** | 200–400 | Strong Blue pirate captain, Marine captain, a rare Haki user in the Blues |
| 7 | **Commander-class** | 400–1,000 | Paradise rookies, Vice Admiral level, top Blue legends |
| 8 | **Warlord-class** | 1,000–3,000 | Warlords, top New World commanders |
| 9 | **Admiral-class** | 3,000–8,000 | Admirals, Emperor commanders, the Five Elders' guards |
| 10 | **Emperor-class** | 8,000+ | Emperors (Yonko), the Five Elders (Gorosei), the Fleet Admiral |

**Rules**
- Power Rating grows roughly **exponentially** with tier: the jump from tier 4 to 5 is as hard as everything before it.
- **Tier gaps matter everywhere:** fight odds, friendship gain, who will even talk to you seriously, what news reaches you.
- **Bases** (bandit camps, smuggler coves, beast dens) have a tier from their strongest member and their numbers.
- **Admirals and the Five Elders are roughly equal to Emperors**, slightly above or below, so neither side can beat the other (from [political systems](sources/zohaib-notes/political_systems.md)).
- **Distance from the Grand Line** scales strength in the Blues (from [One Piece universe](sources/zohaib-notes/One_Piece_universe.md)): the further away, the weaker the typical pirates and Marines.

## 2. Tiers for moves and talents
| Tier | Move / talent tier name |
|---|---|
| 1 | Basic |
| 2 | Trained |
| 3 | Advanced |
| 4 | Expert |
| 5 | Master |
| 6 | Secret |
| 7 | Legendary |

In the village you'll mostly see Basic–Advanced moves, Expert rarely, and Master and above essentially never (books of that tier don't exist in small villages).

---

## 3. Rarity (items, treasures, Devil Fruits)
| Rarity | Colour | Meaning | Sword grade (shown for blades) |
|---|---|---|---|
| **Common** | Grey | Everyday | — |
| **Uncommon** | Green | Better than everyday; found in any decent shop | — |
| **Rare** | Blue | Worth noting; a village may have a few | Graded |
| **Epic** | Purple | A village treasure; people talk about it | Skillful Grade |
| **Legendary** | Orange | Famous across a sea | Great Grade |
| **Mythical** | Red | World-famous | Supreme Grade |

**Devil Fruit rarity** (see [06](06-personality-and-haki.md)):
| Rarity | Fruit type |
|---|---|
| Rare | Weak or odd Paramecia |
| Epic | Useful Paramecia, normal Zoan |
| Legendary | Strong Paramecia, Ancient Zoan |
| Mythical | Logia, Mythical Zoan |

## 4. Quality (condition) and durability
| Quality | Effect on item stats | Who can make it |
|---|---|---|
| Ruined | ×0.3 (barely works) | — |
| Worn / Rusty | ×0.6 | — |
| Crude | ×0.85 | Novice crafters |
| Standard | ×1.0 | Journeyman crafters |
| Fine | ×1.15 | Expert crafters |
| Masterwork | ×1.3 | Master crafters only |

- **Durability** drops with use; at 0 the item breaks.
- **Blades also have an Edge value** that dulls with use. **Sharpening** restores Edge; **repair** restores durability; **restoration** raises quality (e.g. Rusty → Standard).
- **Higher rarity and quality = higher cost and skill to repair.** A village smith can't properly repair an Epic blade; a botched repair can lower its quality.
- Rarity and quality multiply: a Fine Rare cutlass is better than a Rusty Epic one until someone restores the Epic one.

---

## 5. Village level and who lives there
Every village has a **level (1–5)** based on its prosperity, population and economy. It decides which tiers live there and which tiers visit.

| Level | Name | Population | Native tiers | Typical visitors | Reasons strong people come |
|---|---|---|---|---|---|
| 1 | Hamlet | 150–250 | 1–3 (a 4 if born or retired here) | Up to 4 | Passing through, family, hiding |
| 2 | Village | 250–400 | 1–4 | Up to 5 | Trade, hunting a beast, recruiting |
| 3 | Town | 400–600 | 1–5 | Up to 6 | Auctions, bounties, Marine inspections |
| 4 | Port town | 600–800 | Up to 6 | Up to 7 | Big trade, rare auctions, rumours of treasure or a Devil Fruit |
| 5 | City-like | 800–950 | Up to 7 | Up to 8 | Political business, major auctions, bases |

- Starting villages are usually **level 1–3** (depends on the seed and the options picked).
- **High-tier people need a reason to be somewhere.** Anyone above the village's normal range is either *born here*, *retired here*, *hiding here*, or *visiting for a reason the game can show you* (an event or rumour explains it).
- As prosperity rises or falls over time, the level can change, and so does who shows up.

---

## 6. The world simulation (scale)
- **World population:** millions (abstract). Only a few thousand are ever fully simulated characters at once (see [Level of detail](sources/zohaib-notes/Level_of_detail.md)).
- The world outside the village runs **from day 1 in low detail**: pirate crews rise and fall, Marines move, news happens. The player learns about it through news, traders and rumours.
- **Before the game starts,** the village and region are simulated for **several years in fast low-detail mode**. This creates real histories: relationships, grudges, existing bandit camps, loot already circulating, past deeds on the board, dead people in the graveyard. That's why there's no easy buried treasure lying around.
- **Haki in the world:**
  - Conqueror's Haki: **about 50–100 people in the entire world**, mostly in the Grand Line and especially the New World
  - Normal Haki: a handful per Blue (veteran officers, strong captains), more in Paradise, common among the top tiers of the New World
  - Never in a poor village unless someone was born there or is passing through
