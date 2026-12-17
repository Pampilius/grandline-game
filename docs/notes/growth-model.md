# Growth — model notes (Milestone 6)

Code: `src/systems/growth/` (books, mentors, talents, training, boosters), `src/data/{talents,boosters,fauna}.ts`,
Sniper and proficiency in `src/systems/combat/`, area types in `src/data/{areaTypes,terrain,creatures}.ts`
and `src/systems/island/generate.ts`. Tests: `tests/growth.test.ts`. Benchmarks: `scripts/fight-report.ts <kind>`,
`scripts/sim-report.ts <seeds> <days> <area>`.

## Sniper and proficiency
- Ranged attack: 20 + style×1.5 + PER×0.5 + AGI×0.25 + move + weapon + momentum×3 + mastery×0.1 + prof×0.15.
  −15 at close/grapple range (except Snap Shot, Retreating Shot, Point-Blank), −5 at far (except Aimed Shot).
- With a ranged weapon in hand you start at Far if you saw them first (or on a hunt); melee foes close one band a turn.
  Leg-shot (slowed) foes fail to close half the time.
- Ammo per shot; recovery after a win: arrows 50%, knives 70%, stones and shot 0 (stones are free on beaches).
- Proficiency 0–100 per weapon type (Swordsman: knife, axe, sabre, katana, longsword, greatsword; Sniper: sling,
  bow, throwing, firearms): +0.15 attack per point, damage ×(1 + prof/200), parry +0.1/point for blades.
  Grows per attack by 0.5×tier on a hit (0.2 on a miss) × aptitude growth × (1 − prof/110); capped at the style's
  aptitude ceiling + 5. Background weapons start at 10.
- Loadouts per style: 4 attack moves + 1 stance; +1 slot at style 10, 20, 35.
- Benchmarks (60 fights): kid with a short bow beats 1 bandit ~15%, rabbits ~90%; trained teen with a hunting bow
  beats wild dogs 100%, wolves ~55%, smugglers ~55% (a teen with a cutlass: ~75%, ~65%).

## Books
- Skill books: per hour, skill XP 2.4/(skills−0.5)×1.25 at task level = the book's level (so they stop teaching past
  it), + Literacy 0.3. Rare books break your aptitude ceiling up to their level. Finishing counts once.
- Move books: hours to read (20–45); then a roll 0.45 + INT/100 + Literacy/200; a fail sends you back 25%.
  Needs Literacy and the style level for the move's tier. Not after 22:00.

## Mentors
- Teach a trade skill if theirs ≥ 20 and ≥ yours + 8 (or any skill ≥ 45); a style if their level ≥ yours + 2.
  Fighter levels come from their trade and Power Rating: (PR − 6)/2.2, 1–40.
- Friends (closeness 25+) teach free; acquaintances (5+) for 6 + level×0.4 b; proud, traditional and lone people only
  teach friends; people a tier gap away who'd dismiss you need you to be friends. One lesson a day per mentor.
- Skill lesson: 4 × quality (1.5–2) XP at task level = theirs; masters (60+) break your ceiling up to their level.
  Style lesson: 25 + level×1.5 style XP × quality; their moves taught over 3 lessons (Trained) or 5 (Advanced).
  Strict personalities push harder (+0.2) and bruise you 10% of the time.
- The retired legend: style level 40–55; at Close Friend, 10 lessons raise your style limit by 10.

## Insight
- People use their moves 35% of their attacks (bandits, smugglers, thieves, mountain bandits, raiders, sparring
  partners). After the fight, each seen move you could use: chance (0.06 + PER/300 + INT/400) × (1 + times seen/2),
  ×1.5 in a spar, max 0.9.

## Talents
- 17 talents, 3 levels each (see `src/data/talents.ts` for exact needs). Slots 3; +1 at 16, Power tier 3, and six
  talent levels earned; max 6. Checked daily and after every fight.

## Training
- Methods and ceilings: push-ups 18, shadowboxing (Brawler XP until style 8), wooden-sword drills (until 10), straw
  dummy (until 12), striking post (Brawler until 15), target practice (Sniper until 15), small/medium/heavy logs
  22/32/45, shallows 15, harbour 25, out to the rocks 50, rough sea 65, sand sprints 35, cliff paths 40, mountain paths
  55, trees 30, cliffs 55, boulders 60, waterfall 55, dojo 45.
- Strength/toughness/endurance training × (0.7 + 0.3 × protein). Protein rolls daily: 0.6 old + 0.4 × (protein food
  eaten / 0.35).
- Soreness +12 × strain per hour; −3/h awake, −8/h asleep. 40+: "Sore" (XP ×0.9). 50+: training ×0.7. 60+: +6%
  injury chance. Exhausted (energy < 25): risk doubled.
- Routines: repeat 1/3/6 times; stops on hunger < 25, energy < 20, a new injury, an event, a fight.

## Boosters
- See `src/data/boosters.ts`. Prices scale with √(bread price / 3). Carried, used when you want; bitterroot leaves you
  sore (+45) when it ends.

## Area types
- Same island shape; the interior differs. Mountain: terraces near the village, pines and foothills (n2 > 0.58), peaks
  inland (dist ≥ 4, n1 > 0.5), a river gorge from the middle to the sea. Desert: an oasis, steppe, badlands/dunes in the
  heart, salt flats on one shore. Coastal generation is unchanged (old seeds give the same islands).
- Terrains have a band (fields / woods / wild heart / shore) that decides foraging, hunting and the like.
- Each area has its own creatures (`areas` on the creature) and roles (`src/data/fauna.ts`) for contracts, villager
  hunts, raids and searches.
- Desert water: 7/h on dry ground in the day (3.5 elsewhere), ×1.5 hot, ×0.4 at night or asleep; refill at the oasis,
  the river, wells, the village. Under 30 Thirsty, under 10 Parched (energy drains), at 0 your head takes damage.
  A waterskin holds two drinks (+50 each), filled when you leave the village or at water.
- Economy (8 seeds, a year): mountain poor food 0.6–0.88, desert 0.6–0.79 and fuel 0.72–0.83 (coastal ~0.85+).
  Harder places to grow up, on purpose; watch it.
