# People model (Milestone 3) — implementation notes and tuning

Code: `src/systems/people/` (types, generate, family, schedule, daily, gossip, leaders, talk,
conversation, tier). Content: `src/data/people.ts` (names, goals, roles, reputation, values,
tastes) and `src/data/dialogue.ts` (line pools). Tests: `tests/people.test.ts`.
Dev tool: `npx tsx scripts/people-report.ts [seeds] [days]`.

## Who exists
- Interactable people per village: `40 + population/20`, capped 40–80. Generated from their own
  RNG stream (seed ^ constant), so the village itself is the same as before people existed.
- People in charge first (mayor, harbourmaster, militia captain, Marine officer, heads of the
  fishers/craftsmen/merchants, doctor, shrine keeper, moneylender, auction master, teacher, head
  woodcutter, innkeeper — each only if the village has the place/feature/trade), then households
  sampled from the workforce: head, maybe spouse, 0–2 kids aged 10–19, sometimes an elder.
  Younger children are residents (not interactable).
- Each person: core personality + 0–2 minor ones, attributes and skills by age and trade,
  2 haunts, 2 liked and 1 disliked gift goods, a life goal (13), hidden pirate willingness,
  money, mood, ties (family, 1–4 friends, sometimes a rival or sweetheart).
- Your family (backgrounds with a home): a parent in the background's trade, maybe a second
  parent and a sibling. They start as Friends/Close Friends and you know their tastes.
  A new life after death turns the old family into an ordinary household.

## Tiers (v1, until combat in M4)
`PR = 5.2 × (avg(STR, AGI, TOU, END)/10)^1.6 × (1 + best of dodge/parry/unarmed/athletics / 40)`.
You start as Small Fry (PR ~5); most adults are Deckhands; guards and tough labourers Brawlers;
militia captains/Marines can be Seasoned. Closeness gain vs their tier: same/lower ×1, +1 ×0.5,
+2 ×0.25, +3 → talk gives nothing until you've met and they're at least Acquaintance.
Humble (your hidden personality) counts as one tier higher. Family ignores tiers.

## Closeness
Levels: Hostile < −40 ≤ Disliked < −10 ≤ Stranger < 5 ≤ Acquaintance < 25 ≤ Friend < 55 ≤
Close Friend < 85 ≤ Sworn Companion. **Cap 54 until their personal favour is done**, 84 after
(Sworn Companion needs the deep quests of a later milestone).
- Chat: 1.6 × (1, 0.5, 0.2, 0 for 1st–4th talk a day) × their warmth (gregarious 1.4 … loner 0.6)
  × mood × (1 + CHA/100 + Persuasion/200) × tier gap. Takes 1 minute.
- Gifts: liked ≈ +4–14, neutral ≈ +1–4, disliked −4, coin +2.5 (more to the poor/greedy);
  second gift the same day ×0.3. Their reaction teaches you their taste.
- Working the same place: +0.8 a shift with everyone working there (and you meet them).
- Mingling (tavern talk, festival): meet one new person, +0.6 with a few you know.
- What they hear about you: each reputation tag × their personality values (e.g. honest people
  hate "unreliable", traditional people like "pious", diligent like "hard-working").
- Rudeness −10 (×2 for proud/hot-headed/vengeful).

## Talking
Options: chat / introduce, ask about them (routine at Acquaintance, dream at Friend, personality
at Close Friend), any news (gossip they know; strangers only from chatty people), ask about
someone they know (family/friends tell you that person's likes, dislikes or dream once you're
an Acquaintance; their friends will tell you a rival's weak spot at Friend), give a gift, ask for
help (Friend: a few coins, sometimes a meal; once a week), be rude, accept/decline/do their favour.
Lines come from pools by voice (6 voices from 30 personalities), topic and conditions (weather,
time, your hunger/wounds/money, reputation, festival, curfew, taxes, coworker, family…), and
avoid the last 10 lines used.

## Personal favours (quest hooks)
Offered when you reach Friend, from their goal: deliver goods, lend/give money (loans come back
+15% after 14 days — unless they're cunning/greedy/reckless/lazy, 35% they don't), reach a skill
or attribute level, or find out what their rival hates / their sweetheart likes (via gossip or
asking around). Done: +22 closeness, cap lifted, "reliable" (+ "kind") reputation. Offers expire
after 10 days; promises after 40 days → −10 closeness, "unreliable" reputation, pop-up.

## Daily life
Money from class income × tax × guild pay; living costs. Mood from food, prosperity, money,
illness, taxes, curfews, festivals, friends. Illness 0.25%/day (more in winter, hunger, age);
elders can die of it (less with a clinic). Work accidents by trade. Old age deaths from 70.
Friendships drift; quarrels (prickly personalities) make rivals; rivals fade (forgiving faster,
vengeful never). Kids start work at 15. Dreamers with money may leave on a trader. Sweethearts may
marry. Jobs that vanish (labour moves) are replaced. Empty roles are refilled (open roles like
mayor by any respected adult; doctor/teacher/etc. only by that trade). A newcomer may arrive monthly.

## Schedules
Pure functions of time: work hours by trade/role at the workplace (rest every 7th day by id),
night at home (bakers and fishers early, tavern regulars late), sick/injured at home, festival
in the square, strikers in the square, kids at school mornings (poor kids only if lessons are
free), market mornings, then a haunt or home by two-hour block (weather keeps people in).

## Gossip and reputation
Gossip items: about a person (or you), heat, who knows it. Daily each knower may pass it to one
tie (talkative personalities more), 5% overheard by a random person; heat fades (NPC gossip
dropped after 45 days or when cold). Max 80 items. Sources: illness, injuries, quarrels, tastes
and dreams of people close to them, leaders' decisions, newcomers, and your deeds.
Your deeds (hard-working, idle, kind, generous, friendly, drinker, studious, tough, reliable,
unreliable, rude, pious) come from what you do in front of people; witnesses are whoever's
there. Reputation score = deed weight × √(share of people who've heard).

## People in charge
Monthly, each role holder acts with 45% chance, choosing by situation × personality:
mayor (taxes ±3 pts within 4–20%, festival at most one per season, grain for winter, statue, nothing),
harbourmaster (fees ±0.3 → trader interval ×fee; bribes as gossip), militia captain (curfew 7–14
days; patrols ±0.2), doctor (half price / ×1.6 / normal), teacher (free / 6 b / 3 b), shrine
keeper (festival), Marine officer (inspections, recruitment news), guild heads (better pay ×1.15,
strikes 2–4 days that stop production and your shifts, settle).
Effects you feel: shift pay × (1 − tax)/(0.92) × guild pay; strikes block shifts; curfew shuts the
tavern at 22:00 and patrols may fine you (5 b) when you walk around at night; clinic and school
prices; festival action in the square; robbery risk sleeping rough × patrols. Villagers' spending
× (1 − (tax − 8%)). Big decisions pop up as events and pause the game.
