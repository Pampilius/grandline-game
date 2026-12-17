# Board, events, deeds and market — model notes (Milestone 5)

Code: `src/systems/board/` (types, setup, contracts, deeds, events, market, daily). UI:
`src/ui/board-ui.ts`. Dev tool: `npx tsx scripts/board-report.ts <seed> <days>`.

## Daily order
`boardDay` runs at the end of every day, after the people day:
contracts → NPC outings → bandit robberies → fencing → loot-carrying beasts → market →
story events → "ready" checks → (on the 1st of the month) rival + rankings.

## Contracts (the notice board in the square)
- 3–5 open at once (max 5); you hold at most **2**. The same job is never posted twice at once
  (and only one camp-clearing / cove investigation at a time).
- Kinds: hunt (boar/fox, bear if there's a cave), cull (wolves / wild dogs), clear the bandit camp
  (2 groups, tier 4, double pay), investigate the smuggler cove (watch at night), guard
  (2–3 nights, 21:00–02:00, 45% a night that thieves come), gather (medicine, hides, meat, honey,
  fruit, firewood in the cold months; pay = value × 1.6), deliver (to a known site), retrieve
  (a stolen item), find (the lost child).
- Pay by tier: 15 / 35 / 75 / 170 / 450 / 1200 b (tiers 1–6).
- Haggle **once** per contract: skill, Charisma, reputation, the poster's desperation and your
  closeness → pay × 1.1–1.3, or nothing.
- Unaccepted contracts come down after 14 days. A missed deadline fails: closeness −6 with the
  poster and an "unreliable" deed.
- Taking a hunt/cull/clear spawns tagged groups (gold ring on the map) that never despawn.
  If you don't know where the camp/cove is, you get a vague "believed" location.
- Collect at the board: the poster pays (or the village chest), + closeness, + reputation, a deed.

## Events
- Opening hooks by days alive: 1 a first job, 2 a bully, 3 a mentor watching, 4 a stranger at the
  tavern, 6 a lost child, 8 a bottle with a map.
- Fixed: day 18 the first festival, 30 a raid warning, 34 a bandit raid on the farms.
- Random (scheduled at world start, days 14–110, ≥ 7 days apart): famous visitor, shipwreck,
  fever, strange trader, wandering smith, old sailor.
- Visitors stay a few days at the tavern (talk to them there).
- Fights from events are mostly **spars** (bully, rival): non-lethal; they yield below 35%,
  you yield below 60% health. The raid is a real fight.

## Deeds, lost items, rankings
- Deeds show 1–2 days after they happen (news travels). Filters by kind.
- NPC adventurers (hunters, guards, woodcutters, sailors, marines, bold youths, your rival) go out:
  success → deeds and kills, slight growth, 6% a valuable find (goes to auction);
  failure → injury, or death with their blade lost in the den (a lost-item notice).
- Bandits rob middle/wealthy villagers; the loot sits in the camp or with a crew.
- Loot is real: beat the group holding it or search the site (50% the residents come out).
- Lost items not recovered are fenced after ~30 days (5%/day) and turn up at the auction.
- Return a lost item: the owner's reward, closeness +15, "kind"/"reliable", a deed.
- Monthly rankings: strongest (power + recent deeds × 5), top hunters (kills), finds.
  Kills reset monthly. A rival (similar age, ambitious) is picked; outrank them and they challenge you.

## Market
- Weekly auction on market day, 10:00–14:00, at the auction house (or the square). Lots: trader
  goods, estate items, fenced loot, consignments. Up to 4 NPC bidders with a max of
  min(money × 0.6, value × 0.5–1.25); increments 10% (min 2 b); 5 minutes per lot;
  unsold time auto-settles at day end. 10% seller fee.
- Listing board: villagers buy your listing 25%/day if the price is reasonable; 5% fee.
- Buy orders: up to 3 yours, money held in escrow; filled when your price ≥ 95% of market;
  unfilled money comes back. NPCs post orders at 1.25–1.55× price that you can fill.
