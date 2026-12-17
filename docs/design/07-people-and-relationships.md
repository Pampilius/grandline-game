# 07 — People and relationships

Simulated like **Scroll of Taiwu** and **Tale of Immortal**: a village of procedurally generated people with personalities, goals, relationships and tiers, who live their lives with or without you. Friendship and recruiting work like **Hero's Adventure: Road to Passion**.

---

## 1. Two kinds of people
| | Interactable characters | Residents |
|---|---|---|
| How many | 40–80 per village | Everyone else (100–900) |
| Have | Name, personality, tier, skills, aptitudes, goals, schedule, relationships, memories, dialogue | Profession, class, household, rough skill level |
| Simulated | Fully: decisions, events, deeds | As groups: production, consumption, workforce, needs, events in aggregate |
| Can become friends or crew | Yes (with rules) | Only after being promoted |

**Residents still matter:** every craftsman, miner, shipwright, fisher and farmer counts in the economy ([08](08-economy.md)): how much is produced, what services exist, who can do a job you need (e.g. how many shipwrights could help repair a hull).

**Promotion:** a resident becomes interactable when they start to matter (you help them, hurt them, recruit them, they find something, they're needed for a role).

## 2. What interactable characters do
- **Schedules:** home → work → tavern…, changing with the weather, season and events. Learning schedules matters.
- **Needs and moods:** money, food, health, social life, stress. When needs go bad, behaviour changes (borrowing, stealing, taking dangerous work, drinking, leaving).
- **Goals:** each has life goals (a craft, a family, wealth, adventure, revenge, a dream of the sea) and short-term goals.
- **Decisions:** Utility AI: they weigh options by goals, personality and situation (see [simulated](sources/zohaib-notes/simulated.md)).
- **Relationships with each other:** family, friends, rivals, employer and employee, mentor and student, sweethearts or married (adults).
- **Deeds:** fighters, hunters and adventurers among them explore, hunt, fight bases and find things, competing with you ([12](12-quests-events-deeds.md)).
- **Life events:** illness, injury, accidents, promotions, births, deaths, arrivals, departures.

**The village is mostly cooperative.** Rivalries, arguments and occasional fights exist, but most people work together and help each other. The simulation keeps hostility rare: grudges usually show as gossip, competition and cold shoulders, not violence. Killings among villagers are rare, serious events.

---

## 3. People in charge (responsible figures)
They run the village's services and economy. They are **always interactable**, and **their personality decides how they act**. You learn about their actions through pop-up events, news and gossip.

| Role | Responsible for | Example actions (driven by personality) |
|---|---|---|
| Mayor | Taxes, laws, public works, defence funding | A greedy mayor raises taxes; a cautious one stockpiles grain; a proud one spends on a monument |
| Harbourmaster | Docks, fees, trader schedules | Raises fees; bans a ship; bribed to look away |
| Militia captain | Order, patrols, curfew | Crackdowns, curfews, hunting the bandits (or not) |
| Marine officer (if present) | Inspections, arrests, wanted posters | Strict searches, recruitment drives; corrupt ones take bribes |
| Guild heads (fishers, craftsmen, merchants) | Wages, prices, guild rules | Strikes, price agreements, banning outsiders |
| Doctor | Healthcare | Free care in an outbreak, or price-gouging |
| Shrine keeper | Worship, festivals, records | Organising festivals, sheltering people |
| Moneylender / banker | Deposits, loans | Calling in debts, raising interest |
| Auction master | Auctions | Banning sellers, rigging lots, special auctions |
| Schoolteacher (if a school exists) | Education | Free lessons for poor kids, or only for the rich |
| Head hunter / head of the woodcutters, miners… | Their workforce | Organise hunts, deal with beasts or cave-ins |
(Claude may add or make roles optional as the design grows.)

**Never recruitable while in power.** People in these positions can't be recruited however close you are, unless they leave the position (fired, retired, voted out, the role passes to someone else).

---

## 4. Closeness (friendship)
| Level | How it feels | Unlocks |
|---|---|---|
| Stranger | They don't know you | Basic talk and trade |
| Acquaintance | They know your name | Small favours, rumours |
| Friend | They like you | Personal quest lines start, better prices, training together |
| Close Friend | They trust you | Secrets, loans, teaching, following you around |
| Sworn Companion | Bonded for life | Joins your crew for free (if willing), deep personal quests |

**How closeness grows:** talking (small), gifts they like (each person has hidden likes and dislikes), helping them, their personal quests (the biggest), time together (training, hunting, working), sharing their values (personality), standing up for them, and being in their circle (family, guild, friends).
**How it drops:** stealing, lying (if discovered), hurting their people, acting against their values, rumours, neglect.

### Tier gap (Scroll of Taiwu-style)
| Their tier compared with yours | Closeness gain |
|---|---|
| Same or lower | Normal |
| 1 tier above | ×0.5 |
| 2 tiers above | ×0.25 |
| 3+ tiers above | Only through special events or quests |
The closer your tier gets to theirs, the easier it becomes. High-tier people simply don't take a weak kid seriously.

---

## 5. Recruiting and crew
### Willingness to be a pirate
Every interactable character has a hidden **pirate willingness**:
| Willingness | Behaviour |
|---|---|
| **Eager** | Dreams of the sea; joins as soon as you're close enough and have a credible plan |
| **Open** | Will join a captain they trust, if their own goal fits |
| **Indifferent** | Only with a strong personal reason (their goal, escape, revenge, debt) |
| **Unwilling** | Won't become a pirate even as a Sworn Companion (but may help you in other ways) |
| **Never** | Opposed (Marines' families, loyalists); may turn on you if you push |

### Joining
- **Friends join for free** if they're willing and close enough (Close Friend or Sworn Companion), especially if your journey fits their goal.
- **Hired help** (non-friends) costs **weekly pay**. Pay late and morale drops; don't pay and they leave, steal or sell you out.
- **People in power** can't be recruited while in power (§3).
- **Each recruit** has skills they're good and bad at, aptitudes, a personality, a goal, and a reason for joining. Break the promise behind that reason and loyalty falls.

### In the village (before the ship)
- Up to **2 followers** can come with you (hunting, quests, fights, exploring).
- Followers act on their own in fights (loose orders), grow skills, can be injured or killed, and remember what you did.

---

## 6. Reputation and gossip
- **Village reputation** with tags (Hard-working, Troublemaker, Thief, Brave, Kind, Strange, Dangerous…), built from what people saw and what spread.
- **Gossip** spreads from witnesses through relationships, gets exaggerated, and reaches the tavern. Secrets stay secret only if no one saw, or the people who saw like you.
- **Rivals:** NPCs who repeatedly compete with you become rivals: competitive, sometimes spiteful, rarely violent. You can challenge them, outdo them, buy from them, or team up for a hunt.
- **Rankings** (monthly, on the notice board): see [12](12-quests-events-deeds.md).

## 7. Dialogue
- A conversation panel: Chat, Ask about…, Ask for work, Trade, Give gift, Ask for help, Persuade/Intimidate/Deceive, Spar/Challenge, Personal quest, Recruit, Leave.
- **Talking takes under a minute** of game time; longer only for real activities (a lesson, a shared meal).
- Lines are picked from pools filtered by personality, closeness, time, weather, recent events, your state and reputation, so people rarely repeat themselves. Some people lie; rumours can be wrong.
