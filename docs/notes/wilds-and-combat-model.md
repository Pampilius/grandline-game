# The wilds and combat (Milestone 4) — implementation notes and tuning

Code: `src/systems/island/` (generate, travel, groups, map) and `src/systems/combat/` (types, gear,
fight, outcomes). Content: `src/data/terrain.ts`, `creatures.ts`, `moves.ts`, `gear.ts`.
Tests: `tests/island.test.ts` (incl. an explorer bot roaming for 60 days).
Dev tool: `npx tsx scripts/fight-report.ts` (win rates for a fresh kid and a trained teen).

## The island map
- 40 × 28 tiles, 0.5 km each, from its own RNG stream (seed ^ constant). Noisy ellipse, largest
  landmass kept. Village on the south coast; beaches on the coast, cliffs on the far (northern)
  side with wreck shoals off them; farmland ~6–9 tiles round the village; forest edge, then
  deepwood in the interior; a road from the village to the woodcutters' clearing.
- Sites: tide pools ×2, clearing (known), herb glade, bee trees, wolf den, bear cave, bandit camp,
  smuggler cove, sea caves, wrecks, hermit's hut (60%), the beast's lair (legendary beast feature).
- You start knowing the village, farmland, road, nearby shore and the known sites. Walking reveals
  ~your sight radius; "search carefully" is 1.5× slower but reveals more and finds hidden sites.
- Maps: coast (general store 25 b), woods (woodcutters 45 b), shoals (harbour 30 b), old
  smuggler's map (black market/tavern 80 b, 35% of its marks are in the wrong place).

## Moving
Tiles/hour = 8 × (0.85 + Athletics/250 + END/250) × terrain (road 1, farmland .85, beach .8,
edge .6, cliffs .45, shoals .45, deep .4) × load × night .8 × weather (storm .6, rain .9, fog .85)
× leg wounds (.65/.35) × Light-footed 1.1. Shoals only at low or falling tide.
Click a tile: A* path, time runs (Normal speed) and stops by itself on arrival, when you spot
something dangerous, or when something reaches you.

## Groups
Spawned within caps (× season), only when they're active (nocturnal ×0.3 cap by day), at least
5 tiles from you, wolves/bears/bandits/smugglers/One-Tusk near their home site. They wander at 35%
speed, rest when inactive, and never enter the village tiles. Noticing you: their sight × night
(nocturnal 1.2, others .6) × your stealth (Stealth, cover, ×0.6 if you stand still); a fire at
night makes humans see you from 2.2× further but keeps animals back. Reactions: prey flees,
snakes/crabs defend their spot, territorial (boar, bear) charge within 1.6 tiles, predators hunt
anyone not much stronger (packs of 3+ count a tier higher), bandits approach to rob, smugglers
hunt at night. You see them at your sight radius (bigger groups and tier-4+ further).

## Encounters
Ambush (they reached you unseen: they strike first) or met. Options: fight, run (speed vs theirs,
stealth, cover), pay (bandits ask 60% of your coin), talk (Persuasion/Deception, CHA, tier gap),
give up (bandits take everything). Seen groups can be approached, avoided, or stalked
(Stealth/Hunting/cover vs their sight): success = you strike first; failure = prey bolts.

## Combat v1
Ranges grappling/close/mid/far. Your stamina = 40 + END×1.2 + Athletics×0.4, starts scaled by energy;
moves cost it, Defend restores 10, +2 a turn. Momentum 0–5: built by light moves, spent by heavy ones
(+25% damage each). Hit chance 55% + (attack − defence)/100, clamped 5–95%.
Your attack = 20 + style level×1.5 + AGI×0.5 + PER×0.2 + move + weapon + momentum×3 + mastery/10.
Your defence = best of dodge (15 + Dodge/2 + AGI×0.4) and parry (15 + weapon parry + Parry×0.4 +
style level + AGI×0.3), + stance, +15 defending, −15 down, −5 per extra enemy, −armour agility.
Damage = power × weapon (× quality × edge) × strength factor × momentum × mastery × 0.8–1.2 × body
part (head 1.5, body 1, limbs 0.6), 7% crits ×1.6, minus armour. Cuts bleed (enemies: hp per turn;
you: real injuries via the health system). Enemies hit your real body parts; repeated cuts on the
same part worsen one wound. You go down when head/chest hit 0, blood < 30, or overall health < 35%.
Morale: hurt enemies flee or surrender, but only if they aren't much stronger than you; prey in a
hunt bolts ~45% a turn unless slowed. Style XP per fight scales with enemy tier^1.3; spend it to
raise a style (100 × level^1.6). Move tiers unlock at style 10/20/35/50/70/90. Self-discovery moves:
Headbutt, Hip Throw, Rear Choke, Cross Counter, Iron Body, Riposte, Hamstring Cut, Disarm, Draw Slash,
Whirlwind (practice counters).

Benchmarks (fight-report, 60 fights each): a fresh kid with a knife beats a rabbit on a hunt ~60%,
crabs ~95%, one bandit ~15%, wild dog packs ~35%, a boar ~15%, wolves ~0%, bears 0%. A trained teen
(25 in all attributes, styles 10, cutlass, jerkin) beats wolves ~90%, bandit groups ~60%, a bear ~20%
(it usually runs), Old One-Tusk never.

## Losing (design 14)
Animals maul you to death unless someone hears (35% near the village in daylight, much less far
away or at night, more with family and friends); rescuers bind your wounds and carry you home.
Bandits rob you (70–100% of coin, 50% your weapon) and 40% drag you to their camp. Smugglers kill
you (55%) or throw you into the sea (swim for it). Death screens show a hint.
Captivity: each day escape (Lockpicking, Stealth, AGI, days worked), work (food; after 6 days they
may let you go), or wait (family pays the ransom after 2 days if they can; a close friend might).

## Wild activities
Forage (Foraging, Herbalism, PER; season; herb glade/tide pools richer; bitterroot = medicine),
look for game (Tracking/Hunting; dusk better; snares catch rabbits), fish from the rocks, salvage
wrecks (low tide; much better within 3 days of a storm; rare cutlass), take honey (stings; bears),
search sea caves (low tide), visit the hermit, camp (fire or dark), sleep at camp (quality from
Camping, bedroll, fire, weather), eat, bandage, take medicine, hide and watch.
