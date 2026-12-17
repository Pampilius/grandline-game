# 11 — Map, travel and time

A mix of **Mount & Blade** (moving icons on a map, real time with pause, smaller groups move faster) and **Caravaneer 2** (locations discovered by buying maps, quests or exploring; simple 2D map that's practical to build).

---

## 1. Two map levels
1. **Village map:** districts and locations (click to go; short walks).
2. **Island map:** the village plus the wild **zones** of the area type ([02](02-village-generation.md)): a simple top-down 2D map drawn in code. Your icon moves across it. **Creatures and groups** (animal packs, bandit patrols, hunters, traders' caravans, Marines) also move on it as icons.
- **Real time with pause.** Time runs while you travel; pause any time; the game auto-pauses on important events (an encounter, a spotted group, a message).

## 2. Map knowledge (fog of war)
- At the start you know the village and the nearest zones roughly.
- **Discover locations by:**
  - **Exploring** (Perception, Tracking, time spent searching)
  - **Buying maps** from the general store, hunters, the harbourmaster or old sailors (maps vary in completeness and accuracy; some are wrong)
  - **Quests and rumours** (a "?" appears where something was mentioned)
- **Hidden sites** (bandit camps, dens, caves, ruins) must be found; contracts may point roughly at them.

## 3. Speed
**Your speed** = base (Athletics, Endurance) × party size × load × terrain × time of day × injuries × weather.
| Factor | Values |
|---|---|
| Party size | Alone ×1.0 · +1 follower ×0.95 · +2 ×0.9 (always as slow as the slowest member) |
| Load | Normal ×1.0 · heavy ×0.8 · overloaded ×0.5 |
| Terrain | Road ×1.0 · field ×0.85 · forest ×0.6 · deep forest ×0.4 · mountain ×0.4 · dunes ×0.35 · beach ×0.8 |
| Night | ×0.8 (and you spot things later) |
| Injuries | Leg injuries ×0.3–0.7 |

**Who's faster than you (alone, unhurt, normal load):**
| Faster than you | Slower than you |
|---|---|
| Wolves, wild dogs, hyena packs, charging boars (short bursts), horse- or camel-mounted raiders, eagles | Most adult bandit groups, armoured Marines, bears over distance, most herds, caravans, groups carrying loot |

So **alone you can usually avoid a fight if you spot it first**. The danger comes from predators, mounted raiders, ambushes, and night, when you spot them too late.

## 4. Encounters
- Every moving group has a **detection range** (Perception, time, weather, terrain); so do you.
- When groups meet: **fight**, **evade** (a chase: speed against speed, with terrain and Stealth), **talk** (bandits may demand a toll; hunters may share news), or **hide**.
- Hostile animals may **run you down** if they're faster and hungry.
- Contracts can **spawn** targets ([12](12-quests-events-deeds.md)), with caps so zones don't overflow.

---

## 5. Time
- **Realistic action times:**
| Action | Time |
|---|---|
| Asking a question, a short chat | Under a minute |
| Buying or selling a few things | 1–3 minutes |
| A meal | 15–30 minutes |
| A lesson, a training session | 1–3 hours |
| A work shift | 4–8 hours |
| Reading a book session | 1–2 hours |
| Foraging or fishing session | 1–3 hours |
| Sleep | 6–9 hours |
| Walking across the village | 5–20 minutes |
- **Day and night:** Dawn · Morning · Afternoon · Evening · Night · Deep Night. **Night is much more dangerous in the wilds** (predators, bandits, getting lost) and in back alleys.
- **Calendar:** 4 seasons × 30 days = a **120-day year** (default; see [16](16-open-questions.md)).
- **Weather:** Clear, Cloudy, Windy, Rain, Storm, Fog, plus Hot, Cold or Snow by area and season. Weather affects travel, fishing, farming, traders, training, danger and prices.
- **Seasons:** change work, prices, animal behaviour (bears in autumn, wolves near the village in winter), bandit raids and festivals.
- **Tides** (coastal): open and close caves, pools and the wreck shoals.
- **Desert:** heat by day, cold at night, sandstorms, flash floods after rare rain.
