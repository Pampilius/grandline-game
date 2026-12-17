# Player model (Milestone 2) — implementation notes and tuning

Code: `src/systems/player/` (rules), `src/data/{skills,backgrounds,jobs,shops,personalities}.ts` (content).
Tests: `tests/player.test.ts` (includes a 120-day "bot kid" soak). Change numbers here and in code together.

## Creation
- 7 attributes start at 5; 35 points to spend; max 20 at creation. Background and traits add on top.
- Aptitude: everything Fair; 6 points (Good 1, Great 2, Prodigy 3, Poor gives 1 back).
  Grades: Poor ×0.5 growth / limit 40, Fair ×0.75 / 60, Good ×1.0 / 80, Great ×1.25 / 95, Prodigy ×1.5 / 100.
- 9 backgrounds (Marine officer's kid needs a Marine post). Orphan and Drifter have no family home.
- 8 good + 8 bad birth traits; pick one of each.
- Hidden personality (30): scored from where you put attribute points and aptitudes, plus
  background and trait pushes; picked at random from the top 3. Conqueror's spark: 1 in 40,000.
  One of the personality's 5 unlock events is chosen at birth. Debug "Reveal hidden fate" shows it.

## Growth (learn by doing, Kenshi-style)
- XP to next level: `8 + 0.8·L + 0.06·L²`.
- Gain = base × aptitude growth × difficulty × conditions (fed/rested/stressed…) × Quick Learner.
  Difficulty: task level vs your level: ≥+20 → ×2, ≥+5 → ×1.5, ±5 → ×1, ≥−20 → ×0.4, else ×0.05.
  So easy training stops teaching you (push-ups stop at ~18, small log ~22, dojo ~45).
- Above the aptitude limit: ×0.1. Knowledge/Crafting/Sea skills also scale with Intelligence.
- Using a skill gives its attribute 12% of the XP.
- Attribute limit: 35 at 14, +10 per year, Strong-boned +10 / Small Frame −10 for Strength.

## Needs
- Hunger 100 = full. −100/day awake (half asleep), × effort. A day of food = 1 food unit
  (bread 0.45, fish 0.9, vegetables 1.6 per unit bought — same values the village uses).
- Energy: −5/h awake × effort, +13/h asleep × sleep quality (home 1.0, inn 1.0, rough 0.6, collapsed 0.4).
  Can't start a shift under 15 energy. At 0 you collapse (6 h on the ground).
- Stress: work, sleeping rough, personality dislikes raise it; drink, shrine, company, family
  meals lower it. Personality changes what helps.
- Family kids get two free plain meals at home (5–9, 17–21) and a bed. Orphans/drifters don't.

## Health v1
- 7 body parts with HP scaled by age and Toughness. Blood 0–100, regen 2/h when not bleeding.
- Injuries: bruise, cut, burn, sprain, crush (+ infection). Severity 1–3; bleeding per hour;
  heal over days (×1.5 faster when treated). Untreated severity 2+ cuts/burns/crushes: 8%/day infection.
- Death: blood 0, or head/chest/stomach at −max. Collapse: blood < 30, head/chest ≤ 0, energy 0.
- Treatment: bandage yourself (First Aid roll) or the clinic (15 / 45 / 250 b by severity, 120 for infection).
- Death screen shows the last 12 things that happened. The game never saves a dead character,
  so "Load your last save" goes back to before the fatal action.

## Work
- 20 jobs tied to village professions and locations; only jobs whose location exists are offered.
- Ranks: Errand kid → Apprentice (10 shifts + skill 12) → Journeyman (40 + 35) → Master (120 + 65).
- Pay per shift (e.g. dockhand 12/20/30/42 b) × village income multiplier × skill/performance,
  paid out of village coin. Late > 20 min: −20%. Shift window: 30 min early to 60 min late; one a day.
- Accident chance from job danger, skill, tiredness, hunger, Clumsy. Shift events 30% (Bad Luck tilts bad).
- Miss more than 4 days → fired. Your shift adds to the village's production for that trade.

## Shops
- Buy at price × (1.25 − 0.22·haggle) ; sell at price × (0.55 + 0.30·haggle). Haggle = (Haggling + CHA/2)/100.
- Each shop holds cash = village coin × its share, refilling 50%/day toward that. It can't buy past it.
- Buying takes from village stock (the village goes without); selling adds to it.
- Carry limit 15 + STR/2 kg; over it travel is 1.5× slower; can't carry over 1.5×.

## The village day is split
Production runs in the morning (after weather); villagers buy at night. So the market has
today's bread and fish when you shop during the day. Economy balance unchanged (sim-report).

## Bot kid benchmark (tests/player.test.ts)
A fisher's kid who eats family meals, works the docks every day and sleeps at home, 120 days,
4 seeds: survives, ~110 shifts, ~1,100–1,450 b saved, Labouring ~17, Strength 11 → 16.
If changes push this far off, rethink before shipping.
