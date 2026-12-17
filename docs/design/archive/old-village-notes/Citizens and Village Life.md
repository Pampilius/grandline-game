---
tags: [design, village, citizens, simulation]
status: draft v1 (Claude)
---

# Citizens and Village Life

How the people of the village live, what they do when you're watching and when you're not, and how you find out.
Part of [[Village]]. Builds on [[simulated]] and [[Level of detail]] (every villager is a full Notable).

---

## 1. Population
- **Saltmere:** about 120 people in about 30 households. **Ironhollow:** about 30 people in 8 households.
- **Mix:** about 70% adults, 20% kids and teens (your peers, rivals and future crewmates), 10% elders.
- **Everyone has:** name, age, appearance, household, job, schedule, personality, skills, opinion of you, relationships with each other, wants and worries, sometimes a secret, and a dream.

### Key roles (every run has these, filled by generated people)
| Role | Why they matter |
|---|---|
| Mayor | Power, taxes, laws, quests ([[Village Jobs]] / mayor notes) |
| Militia captain | Law and order, curfew, arrests |
| Marine officer (if a post exists) | The real power, if present |
| Doctor | Healing, medicine, assistant job |
| Smith | Weapons, tools, apprenticeship |
| Barkeep | Rumours, work, information broker |
| Richest merchant | Prices, warehouses, debts, trade |
| Harbourmaster | Ship schedules, passage, fees |
| Boat-builder | Boats, repairs, Shipwright basics |
| Dojo master | Combat training |
| Shrine keeper | History, books, omens |
| Old fisherman | Sea knowledge |
| Retired pirate | Mentor, legends, maps, old enemies |
| Hermit herbalist | Herbs, odd tasks |
| Gang leader (teen or young adult) | Street power, crime |
| Smuggler contact | The hidden economy |
| Village drunk | Surprising knowledge; a tragic or funny past |
| Village beauty / golden boy | Popular; cliques form around them; rivalries |
| Your rival (a kid your age) | Competes with you at everything; may become your nemesis, or crewmate |
| Your best friend (a kid your age) | Your first ally, and your first recruit, or your first loss |

---

## 2. A villager's day (their schedule)
Each villager has a **routine** made of blocks, decided by job, personality, family and the day:

**Example: Haru, dockhand, 32, greedy, drinks**
| Time | Where | Doing |
|---|---|---|
| 05:00–06:00 | Home | Wakes, eats |
| 06:00–12:00 | Docks | Work (unloading) |
| 12:00–13:00 | Fish market stall | Lunch, gossip |
| 13:00–17:00 | Docks / warehouse | Work |
| 17:00–22:00 | The Salted Gull | Drinks, gambling |
| 22:00–23:00 | Back alley | **(Secret)** Takes smuggler money for looking away |
| 23:00–05:00 | Home | Sleeps |

**Schedules change with:**
- **Days of the week:** a rest day (shrine in the morning, family time); market day (everyone at the square)
- **Weather:** rain means fewer people outdoors and the tavern fills; storms mean everyone stays home
- **Seasons:** harvest (everyone in the fields), winter (shorter days)
- **Events:** a festival, a funeral, a trader arriving, a raid
- **Their life:** sick → in bed or at the clinic; fired → at the tavern all day; in debt → doing desperate things

**Why it matters:** if you want to find someone, rob their house while they're out, catch them doing their secret, or avoid them, you need to **learn their schedule**. Your Journal records what you've observed ("Haru: usually at the tavern in the evening").

---

## 3. Villager needs and moods
Each villager tracks a few needs (cheaply, as numbers):
- **Money:** income vs. spending; debt
- **Food:** the household has enough or not (depends on the market and prices!)
- **Health:** sick or injured or fine
- **Social:** friends, family, standing
- **Stress / mood:** goes up with problems, down with good things

When needs go bad, **behaviour changes:**
| Situation | What they might do |
|---|---|
| Can't afford food | Steal, borrow, beg, sell belongings, take a dangerous job, join the bandits |
| In debt to the wrong person | Desperate deals, flee the island, get hurt |
| Sick and poor | Ask for help; get worse; die |
| High stress | Drink, fight, lash out at family, break down |
| Lost job | Tavern all day, crime, leave |
| Wronged by someone | Grudge, revenge, gossip, report to the militia |
| Thriving | Spend money (market demand rises), help others, throw a party |

These create **situations the player can step into**: help, exploit, ignore, or profit.

---

## 4. Relationships between villagers
- Every villager has **opinions of other villagers** (–100 to +100) with tags: family, friend, rival, enemy, debtor or creditor, employer or employee, mentor, sweethearts or married (adults), clique-mates
- Relationships **change over time**: arguments, favours, insults, business deals, gossip
- **Gossip about others** spreads through these links
- **Conflicts between villagers** become events and opportunities (§7)

---

## 5. Off-screen vs. on-screen

### What's simulated and when
| Thing | How often | Detail |
|---|---|---|
| Where every villager is | Every hour | Cheap: just their location from the schedule plus changes |
| Villagers' actions and interactions | Each time block (every few hours) | Small rolls: work done, money earned and spent, small social events |
| Villager decisions (bigger choices) | Daily | Utility AI (see [[simulated]]): what to do about their problems and goals |
| Life events | Daily rolls (low chance) | Illness, injury, accident, falling out, a new friend, a job change, a death, a birth, someone arriving or leaving |
| Village-level numbers (prosperity, order, unrest, food stock) | Daily | Updated from everything above |
| Market | Daily (production and consumption), with instant reactions when you trade | See [[Village Economy and Market]] |

### On-screen (when you're there)
When you're **in the same location** as something happening, you **see it directly** in the location panel and the log, with flavor text:
> *The fishmonger's wife is shouting at Haru. "That's the third time the count's been short!" Haru shrugs, but his hand keeps going to his pocket.*

You can **react**: step in, watch, leave, or remember it for later.

### Off-screen (when you're not)
Things still happen. You learn about them in four ways:
1. **Witnesses tell others:** it becomes **gossip** and reaches you if you talk to the right people (§6)
2. **Visible results:** the bakery is closed ("Closed: illness"), a house has broken windows, someone has a black eye, prices changed, a new grave
3. **Public announcements:** the notice board, the mayor's announcements, the shrine bell for a death, festival posters
4. **You never find out.** Some things stay secret forever, unless someone tells you or you investigate.

### Visibility rules (what the game shows you)
| Kind of event | How you learn it |
|---|---|
| Happened in front of you | Immediately, full detail |
| Public (a fire, a death, a raid, an arrest, a festival) | Same day, from anyone; announced in the log |
| Semi-public (a fight in the tavern, someone fired, a big purchase) | Gossip within 1–3 days, through people present and their friends |
| Private (a secret deal, a theft nobody saw, an affair, a debt) | Only by: being there, investigating, a confession, someone who knows telling you (if they trust you), or a rare slip |
| Your own secrets | The same rules work against you: if someone saw, it spreads |

**The "Village Talk" panel:** a list of current rumours you've heard, each with:
- **Source** (who told you)
- **Reliability** (based on the source: the barkeep is usually right, the village drunk is half right, your rival lies about you)
- **Age** ("heard 3 days ago")
- **Status:** unconfirmed / confirmed / proven false

---

## 6. Gossip
- When someone **witnesses** something, they remember it. Each day, they may tell people they talk to (family, friends, clique-mates, the barkeep).
- **How fast and far it spreads** depends on how juicy it is, how talkative the people are, and whether the witness is scared to talk (smuggler business, the mayor's secrets).
- **Gossip changes as it spreads:** details get exaggerated or mixed up, especially through talkative or dishonest people. "Zohaib hit a bully" can become "Zohaib beat three older boys bloody" (good for your reputation, bad if the Marines hear it).
- **The barkeep** collects most gossip; buying drinks or working at the tavern is the best way to hear it.
- **You can start gossip:** tell people things (true or false) with Deception and Persuasion, to raise or ruin someone's reputation.

---

## 7. Village events (generated by the simulation)
Systemic events, from people's needs and relationships colliding ([[Systems create stories]]):

| Event | Comes from | What you can do |
|---|---|---|
| **Argument → fight** | Two villagers with a grudge meet, especially drunk | Watch, break it up (Persuasion / Brawling), bet on it, take a side |
| **Theft** | A desperate villager | Catch them (reward), cover for them (favour), blackmail, ignore |
| **Debt collection** | A creditor runs out of patience | Pay for them (big opinion), help them flee, side with the creditor |
| **Illness spreads** | Sickness plus poor food and crowding | Help the doctor (Medicine XP), fetch herbs, avoid catching it |
| **Accident** | Dangerous jobs plus tiredness | First aid; take over their job; family needs help |
| **Someone goes missing** | Forest, sea, bandits, or ran away | Search (Tracking); find them alive or dead; find out why |
| **A family can't afford food** | Prices plus no income | Give food (opinion), hire them, ignore |
| **A kid gets bullied** | Gang, cliques | Defend (opinion with the kid, enmity with the bullies); recruit the kid |
| **Job opening** | Someone quit, died or was fired | Apply first (beat others to it) |
| **A secret comes out** | Investigation or slip | The village reacts; you profit, protect, or are exposed |
| **Clique conflict** | Rival cliques ([[Village - suggestions]] §8) | Take sides, mediate, profit |
| **A newcomer arrives** | A trader, drifter, Marine or fugitive | New friend, new danger, new opportunity |
| **Someone leaves** | Dreams, debt, fear | A recruit lost, or a chance (they sell their stuff cheap) |
| **A death** | Age, illness, violence, sea | Funeral (everyone there); inheritance; a vacancy; grief |
| **A wedding / a birth** | Adult relationships | Celebrations (good mood, market demand), gift opportunities |
| **Price shock** | The market | Hoarders get rich; families struggle |
| **Crime wave** | Low order plus desperation | The militia cracks down (curfew, searches) |

**Event rate:** a small village has about **2–5 notable events per day** across all its people. Most are minor; you'll only witness or hear about a few. That's what makes it feel alive.

---

## 8. Opinion of you
Each villager's opinion of you (–100 to +100), plus **why** (a memory list):

| Raises opinion | Lowers opinion |
|---|---|
| Helping them or their family | Stealing from them (if they know) |
| Gifts they like (each person has likes and dislikes) | Hurting their friends or family |
| Good work (employers) | Being lazy or late (employers) |
| Sharing their values (a brave act impresses brave people) | Acting against their values (cruelty upsets merciful people) |
| Standing up for them | Insults, lies discovered |
| Being in their clique | Being in a rival clique |
| Time spent together | Bad reputation spreading about you |

**Opinion unlocks things:** better prices, secrets, unique tasks, training, recruitment, protection, alibis, loans.
**Opinion is hidden as a number** but shown as a **mood word plus description**: Hostile · Cold · Wary · Neutral · Friendly · Warm · Trusting · Devoted.

**Village reputation** (separate from individual opinions): what the village *generally* thinks of you, built from gossip. Tags like: *Hard-working, Troublemaker, Thief, Brave, Strange, Kind, Dangerous, Liar, Pirate-lover.* Strangers and newcomers react to your reputation before they know you.

---

## 9. Kids and teens
Your peers get special attention, because they're your **future crew, rivals and friends**:
- 10–20 kids aged 10–18 in the village
- They have their own cliques (street kids, rich kids, dojo kids), rivalries and dreams ("I want to be a Marine," "I want to see the Grand Line," "I want to be the best cook in the world")
- **They grow up with you:** their skills improve with their jobs and training, their personalities develop based on events (and on you)
- **They make choices** too: some join the Marines, some leave on trader ships, some get hurt, some go bad
- Your relationship with them can be: friend, rival, sworn sibling, mentor or student, enemy

---

## 10. Simulation guardrails (so the village stays fun)
- **Stabilizers** ([[Stabilizers]]): new families arrive if the population falls; job vacancies get filled; a disaster's damage slowly recovers
- **Key roles always get refilled:** if the doctor dies, a new one arrives within a season (maybe worse, maybe better)
- **Not too much at once:** events are spaced so the player isn't flooded
- **The player can't see everything,** but always sees **enough** to know the village is alive
