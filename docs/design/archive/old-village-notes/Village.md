---
tags: [design, village, index]
status: draft v1 (Claude). Edit freely.
---

# Village

The starting phase of the game: a **life simulator** in a small, dangerous village in one of the four Blues. You're 14, weak, and nobody important. The goal is to **get to sea with a ship**, by buying one, stealing one, or (very rarely) finding one.

Builds on: [[Premise]] · [[simulated]] · [[Level of detail]] · [[Systems create stories]] · [[Stabilizers]] · [[One Piece universe]] · [[power systems]]

## Notes in this set
| Note | What it covers |
|---|---|
| [[Stats, Skills and Body]] | Attributes, all skills, body and stature, health and injuries, multipliers |
| [[Training]] | Log training, running, swimming, sparring, mentors, overtraining |
| [[Village Map]] | Every area and location, travel times, danger by time of day |
| [[Citizens and Village Life]] | How villagers live, what happens on and off screen, gossip, what you can see |
| [[Dialogue and Flavor]] | Conversation system, flavor text, barks, unique NPC tasks with unique rewards |
| [[Village Jobs]] | Every job in detail: shifts, pay, promotions, perks, dangers |
| [[Village Economy and Market]] | Patrician-style market, goods, production, prices, trading and flipping |
| [[Items]] | Weapons, ranged, clothing, tools, food, medicine, materials, valuables, books, uniques |
| [[Creatures and Enemies]] | Animals, beasts, bandits, pirates, Marines: stats and behaviour |
| [[Getting a Ship]] | Every route off the island, and what each costs |
| [[Capture, Failure and Death]] | Everything that can go wrong, and what happens after |
| [[Devil Fruit Finds]] | The ultra-rare chance of finding a Devil Fruit in the village |
| [[Village Questions]] | Things for Zohaib to decide |

## Design pillars
1. **The world is stronger than you.** Adults are stronger than a 14-year-old. Beasts are stronger than adults. Bandits fight dirty. You get stronger slowly, through effort.
2. **Effort is rewarded, carelessness is punished.** Training, working and learning always pay off over time. Rushing into the forest at night does not.
3. **Knowledge is power.** The rules of the world are fixed and learnable. The details (who's a smuggler, where the bandit camp is, which trader cheats) change each run.
4. **The village lives without you.** People work, argue, get sick, steal, gossip, fall into debt and die whether you're there or not.
5. **Many ways to make money.** Jobs, hunting, gathering, crafting, flipping items, trading goods, odd jobs for unique NPCs, crime.
6. **Lots of flavor.** Places, people, weather and time of day all have their own text. NPCs talk differently depending on who they are and what they think of you.

## The core loop
```
Wake up → eat → choose how to spend the day
   ├─ Work a job (money + job skills + contacts)
   ├─ Train (stats + combat skills)
   ├─ Explore / hunt / gather (resources, danger, discoveries)
   ├─ Trade / flip / craft (money, Trade skill)
   ├─ Talk / help people / unique tasks (opinion, rewards, knowledge, recruits)
   └─ Crime (fast money, high risk)
→ Evening: tavern, rumours, people
→ Night: sleep (or something dangerous)
→ The world updates → repeat
```
Weeks pass, you grow, the village changes, and eventually you leave, or die trying.

## Time
- **Time moves in hours.** A day runs from 05:00 to 05:00. Actions cost hours: a work shift is 4–8h, walking to the forest edge is 1h, a conversation is a few minutes (or free).
- The UI shows the **time of day** as: Dawn (05–07) · Morning (07–12) · Afternoon (12–17) · Evening (17–21) · Night (21–01) · Deep Night (01–05)
- **Sleep:** 6–9 hours. Less means Tired the next day; more is wasted time.
- **Calendar:** 4 seasons × 30 days = 120-day year (or a real 365, to decide in [[Village Questions]]). Seasons change weather, work, prices and danger.
- **Weather:** Clear, Cloudy, Windy, Rain, Storm, Fog, plus Hot or Cold by season. Weather changes travel, fishing, farming, trader arrivals, training and danger.

## The goal: getting a ship
Details in [[Getting a Ship]]. The main routes:
- **Buy one:** the long, honest grind. Needs money, plus reaching a shipbuilding town.
- **Steal one:** from pirates, smugglers or a merchant. Needs strength, planning and allies.
- **Find a derelict:** extremely rare. A wreck after a storm, or a hidden hull, that can be repaired.
- **Build one:** shipwright skill, materials and time. Risky if done badly.
- **Unwanted routes:** being captured and pressed into service on a pirate ship (see [[Capture, Failure and Death]]).
