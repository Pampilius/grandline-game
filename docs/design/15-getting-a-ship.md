# 15 — Getting a ship

The goal of the village phase (from the [Premise](sources/zohaib-notes/Premise.md)): get a ship, by buying it, stealing it, building it, or (very rarely) finding one. Every route is hard and tests different skills.

---

## 1. Vessels
| Vessel | Crew | Can it leave the island? | Price (new) |
|---|---|---|---|
| Rowboat / dinghy | 1–2 | Around the island only | 30–80 s |
| Fishing sloop | 1–4 | To nearby islands in good weather | 3–6 g |
| **Small sailing ship** (caravel-sized) | 4–15 | **Across a Blue**: the real goal | 12–25 g |
| Brigantine or larger | 15+ | Anywhere | 40 g+ (not realistic in the village) |
- Used or damaged ships cost 40–70% of new but need repairs.
- A ship also needs sails, rigging, an anchor, supplies, and **at least a minimal crew** (friends who are willing, or paid hands).
- **Only villages with a shipyard** (optional feature, level 2+) can build or sell real ships. Without one, the village boat-builder makes rowboats and sloops, and real ships must be bought in a **shipbuilding country** (one or a few per Blue), reached by trader passage or your own sloop.

## 2. Routes
| Route | How | Hard because |
|---|---|---|
| **Buy** | Earn (jobs, hunting, trading, salvage, contracts) → reach a shipyard → buy → crew it | Money: honest work plus trading takes roughly 300–500 days; scams; theft |
| **Upgrade path** | Buy a sloop first, trade between islands, upgrade | Storms and pirates at sea |
| **Steal** | From pirates at anchor, smugglers, a merchant, (insanely) a Marine patrol ship | Needs a crew, Sailing, scouting, a plan; the owners hunt you; you may never come home |
| **Take by force** | Defeat a pirate crew that raided the village and take their ship | Real strength, allies, maybe the village's help |
| **Find a derelict** | After storms, the wreck shoals may hold a repairable wreck (~1–2% of wrecks); an intact ghost ship is rarer still; quest chains may lead to a hidden old hull | Luck, then heavy repairs and secrecy (others may claim it) |
| **Build** | Shipwright apprentice → dock and slipway ([10](10-building-and-camping.md)) → materials → months of work | Skill (Shipwright 40+ for a real ship), materials, time; badly built ships sink |

**Repairing a derelict small ship (approx.):** 20–60 bundles of seasoned timber, 5–15 barrels of pitch, 10–30 boxes of nails, 20–50 coils of rope, 10–30 bolts of sailcloth, Shipwright 25+ (or pay a shipwright, who may talk), weeks of work.

## 3. Other ways to sea (without owning a ship)
- **Join a pirate crew** as a cabin hand when one recruits in the village (brutal; bottom of the ladder)
- **Pressed into service** when captured ([14](14-failure-crime-death.md))
- **Sailor on a merchant ship** (honest work; your friends stay behind)
- **Stowaway** (if caught: beaten, put to work, or thrown overboard)

## 4. When the village phase ends
When you sail away with your own ship (or are taken). The village keeps living in the simulation, and you can return later.

---

## 5. How Milestone 8 builds it (Claude's calls, 2026-12-18; Zohaib can overrule)

### Prices (scaled to the economy as it actually runs)
The table in §1 prices a small ship at 12–25 g, which is 12–25 *years* of unskilled wages and two to five
times all the coin in a whole village. The other target in this file, "roughly 300–500 days of honest
work plus trading", is the one Zohaib confirmed (open question 3), so the prices follow it. All of them
are in `src/data/ships.ts`, so they're easy to retune.

| Vessel | Crew to sail | Leaves the island? | New | Used (needs repairs) |
|---|---|---|---|---|
| Rowboat | 1 | No: around the island | ~900 b | 40–70% |
| Fishing sloop | 2 | Yes: nearby islands, fair weather | ~8,000 b | 40–70% |
| Small sailing ship | 4 | Yes: across the Blue | ~36,000 b | 40–70% |

Prices move with the village's timber, rope and cloth prices.

### Owning a vessel
- A vessel has a name (you choose it), a **condition** and a **quality** (how well it was built).
  It's moored at the docks (a weekly mooring fee; three weeks unpaid and the harbourmaster holds it)
  or at your own dock (free).
- Condition falls slowly, and faster in storms. The boatwright repairs for a price, or you repair it
  yourself at your dock with materials.
- You can sell it back to the boat shed or shipyard for about half its value.

### The crew (separate from the 2 followers)
- **Friends sign on for nothing** if they're willing: "eager" or "open" people who are Close Friends
  (closeness 55+). "Settled" (indifferent) people only for a Sworn Companion. Unwilling people never.
- **Hired hands**: any adult who'd go to sea (not unwilling) and knows you a little, at 1.5× their
  follower wage, **four weeks paid up front**. The tavern and docks also have nameless deckhands for
  hire if the village has sailors. Nobody honest signs on with someone the militia want.
- People in power never join (design 07).

### Setting sail (the end of Phase 1)
To sail away you need:
- a vessel that can leave the island (a sloop or a small ship), condition 60+;
- the crew it needs, counting you;
- **provisions** for everyone (10 days; 5 for a sloop), bought at the docks;
- someone aboard with enough **Sailing** (15 for a sloop, 25 for a ship);
- weather fit to sail (a sloop only in fair weather; nobody in a storm).

A badly built ship can founder on the way out: you wash back up on the island, if you live.
Sailing away **ends Phase 1**: an ending screen tells how you got your ship, who came with you, and
what you leave behind. The save keeps that state, so it can carry on when the sea (Phase 2) is built.

### Other ways to sea (§3)
- **Sign on as a sailor** on the trader ship (Sailing 20+, not wanted). Your friends stay behind.
- **Stow away** on the trader at night (Stealth and Agility). If they find you at sea, they put you to
  work, beat you, or throw you overboard (you may swim back to the island, or drown).
- **Join a pirate crew** as a cabin hand when one is in port and recruiting.
All of these end Phase 1 too, without a ship of your own.

### Buying
- The **boat shed** (boatwright) sells rowboats and sloops, new or used.
- The **shipyard** (village feature) sells small ships, new or used.
- Without a shipyard you can **commission a ship through a trader**: a 30% deposit, the ship arrives
  2–4 trader visits later. A greedy or cunning captain may never come back with it.
- Now and then a **used ship is offered for sale** (a captain retiring, a widow selling, a debtor), at
  40–70% of new, in poor condition.

### Building and derelicts
- At your **dock and slipway**: build a rowboat (Shipwright 10), a sloop (Shipwright 25) or a small
  ship (Shipwright 40). The materials are timber, rope, cloth (sailcloth), iron (nails and fittings) and
  pitch (bought from the boatwright). It takes hundreds to thousands of hours; hired shipwrights and
  carpenters help. The ship's quality comes from the skill of whoever did the work. Below 40 it may sink.
- **Derelicts**: after storms, a wreck site sometimes (about 1.5% per wreck per storm) holds a hull that
  could be saved. The old hidden hull in a sea cave can also come up in rumours and treasure maps.
  Repairs: ~20–60 timber, 5–15 pitch, 10–30 iron, 20–50 rope, 10–30 cloth, Shipwright 25 (or a hired
  shipwright, who may talk), weeks of work. If others learn of it, someone may try to claim it first.

### Stealing and taking
- **Ships you can steal:** a pirate ship at anchor, the smugglers' sloop at their cove, the trader's
  ship, or (insanely) a Marine patrol ship.
- **Scout first** (how many aboard, when the watch changes). Then go at night with a crew and someone who
  can sail. Getting caught means a fight against the crew aboard.
- **A stolen ship means leaving at once.** The owners hunt you, and the village won't take you back.
- **Taking by force:** pirates sometimes drop anchor and lean on the village. Beat their crew and then
  their captain (with followers, and the militia if the village is with you), and their ship is yours.
  It's damaged and needs a crew.
