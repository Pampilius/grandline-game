---
tags: [design, simulation]
status: draft
---

# Simulated

How the world, its factions and its people live, change and react, both with and without the player.

Related: [[Political System]] · [[Power System]] · [[Skills]] · [[One Piece Universe]]

---

## 1. Core principles

1. **Simulate what the player can feel. Fake the rest convincingly.**
   A baker on an island you'll never visit doesn't need a daily schedule. But that island's *prosperity, fear and loyalty* should change, so if you ever arrive it feels like the world moved on without you.

2. **Level of detail (LOD).** Things close to the player, or important to the world, are simulated in detail. Things far away or unimportant are simulated as numbers. Things can move up and down in detail (see §3).

3. **Same rules for everyone.** NPC pirate crews earn bounties, recruit, raid, sail and die by the *same* systems as the player. That makes the world feel fair and makes NPC crews feel like real rivals rather than scripted obstacles.

4. **Systems create stories, not scripts.** Most drama should come from simple rules colliding:
   *high taxes → unrest → riot → Marines crack down → Revolutionary cell forms → Revolutionaries liberate island → World Government sends CP agents.*
   Hand-written events add flavour on top (see §10).

5. **Information travels.** The world changes off-screen, and you *learn about it later*: through the newspaper, rumours, wanted posters and Den Den Mushi. NPCs also only know what has reached them.

6. **Nothing happens invisibly.** If the sim does something big, the player must be able to find out (news, rumours, the World Chronicle). A simulation the player can't see is wasted work.

7. **The world must not spiral.** Stabilizers keep it from collapsing (all pirates dead, every island in anarchy, one crew ruling everything). See §13.

---

## 2. Time

The game advances in **days**. Different layers update at different speeds:

| Every… | What updates |
|---|---|
| **Day** | Player actions, ship movement, encounters near the player, injuries/healing, crew mood |
| **Week** | Named NPC decisions, crew/fleet movement, Marine patrol assignments, faction actions, newspaper issue |
| **Month** | Island economies and populations, faction budgets, promotions/demotions, new rookie crews spawning, aging |
| **Year** | Big world rhythms: Reverie-style summits (every few years), the bounty review, Warlord seat reviews, generational changes |

**Order of the daily tick:**
1. Player's chosen action resolves
2. Everything at sea moves
3. Encounters are checked (who meets whom)
4. Encounters near the player resolve in detail; distant ones resolve abstractly
5. Consequences are applied (heat, reputation, opinions, memories)
6. Event triggers are checked
7. News and rumours spread one step

---

## 3. Simulation tiers (level of detail)

### Tier 1: Notables (fully simulated individuals)
Named characters with full stats, personality, goals, relationships and memory. Roughly **300–600 alive at once**.

Examples: pirate captains and notable crew, Marine officers (Commander and up, plus anyone the player interacted with), island rulers and kings, Celestial Dragons, CP agents, Revolutionary commanders, bounty hunters, underworld brokers, famous shipwrights and doctors, the player's own crew.

### Tier 2: Groups (simulated as units)
Pirate crews, Marine units, fleets, Revolutionary cells, merchant companies, bounty hunter bands.
A group has a **leader (Notable)**, a few **named members**, and a **headcount** for everyone else ("41 grunts, average strength 12").
Group stats: size, strength, morale, supplies, money, ship(s), reputation, current goal, location.

### Tier 3: Island populations (statistics)
Islands don't track individual citizens. They track **numbers** (see §4).
When the player walks into a tavern, citizens are **generated on the spot** from the island's stats: a poor, fearful island produces poor, fearful people.

### Tier 4: Seas and regions (aggregates)
East / West / North / South Blue, Paradise, New World, Calm Belt, Red Line.
Each tracks: Marine presence, pirate activity, trade volume, danger, World Government control, and **Heat** (how much attention the region is getting).

### Tier 5: The world
Global state: World Government authority, the balance between the great powers, current era, world events, Warlord seats, Emperor-level territories, the world's attitude toward pirates.

### Promotion and demotion
- **Promotion:** a generated citizen becomes a **Notable** the moment they matter: recruited, spared, wronged, named in an event, or surviving a fight with the player.
  *The bartender you saved from a drunk pirate can show up 50 days later as a bounty hunter, or as your cook.*
- **Demotion:** Notables who die, retire or vanish are moved to the **World Chronicle** (history archive). They stop costing simulation time but can still be referenced ("the late Captain X's treasure").
- Groups that shrink below a threshold dissolve, and their surviving Notables go free-agent.

---

## 4. Islands

Islands are the backbone of the world. Each island is a small machine with these stats:

**Identity**
- Name, sea/region, climate (Grand Line islands have wild climates), size, terrain
- Races present (Humans, Fishmen, Minks, Giants, Longarms, etc.)
- Specialty (shipwrights, weapons, medicine, Dials, spices, Adam wood…)
- Log Pose links (which islands it points to, on Grand Line routes)

**Political status** (links to [[Political System]])
- Affiliation: World Government member / non-member kingdom / pirate territory (whose flag) / lawless / Revolutionary-liberated / Marine-administered
- Ruler (a Notable) and government type
- Heavenly Tribute burden (for WG members)

**Living stats** (0–100 unless noted)
- **Population** (number)
- **Prosperity**: wealth, trade, food
- **Order**: law and security
- **Unrest**: anger of the people
- **Fear**: how scared people are, and of whom
- **Faction sympathy**: separate values for WG, Marines, pirates in general, Revolutionaries
- **Opinion of the player** (plus how much they *know* about the player, see §9)
- **Marine base level**: none / outpost / branch / HQ-level
- **Underworld presence**: smuggling, black market, information brokers

**How islands change (monthly)**
- High tribute + low prosperity → **Unrest rises**
- High unrest + low order → **riots**, then **revolt**
- High unrest anywhere → a **Revolutionary cell** may form secretly
- Pirate raids → prosperity drops, fear rises, Marine attention rises
- A strong Marine base → piracy drops, order rises; but a **corrupt commander** raises unrest instead
- A pirate-protected island (under someone's flag) → raids stop, tribute goes to the protector, and the WG and Marines dislike it
- Trade flowing in → prosperity rises
- Everything slowly **drifts back toward normal** unless pushed (a stabilizer)

**Economy (simple but alive)**
- Each island **produces** some goods and **wants** others
- Prices on each island come from supply versus demand, so you can buy cheap on one island and sell high on another
- Merchant traffic is simulated as **flows** between islands (Tier 4), not individual ships, unless the player meets one
- Wars, blockades, raids and storms shock supply, and prices react

---

## 5. Factions

Each major faction is an **AI agent** with goals, resources and a list of possible actions. Once a week it looks at the world and decides what to do.

### 5.1 World Government
- **Resources:** Authority (legitimacy), Funds (from Heavenly Tribute), CP agents, influence over the Marines
- **Goals:** keep order, keep the member nations obedient, suppress the Revolutionaries, bury forbidden history, keep the great powers balanced
- **Tracks a Threat Score for every Notable and group.** This is the heart of the bounty system (see §8).
- **Actions:**
  - Raise or issue bounties
  - Assign Marine priorities to regions
  - Send CP agents to investigate, assassinate or recruit
  - Offer a **Warlord seat** to a strong pirate (legalized pirate with a revoked bounty), or revoke one
  - **Cover up** incidents: the newspaper reports a false story
  - Increase tribute and admit or punish member nations
  - Authorize a **Buster Call** (the extreme response)
- **Weakness:** each cover-up, defeat or scandal lowers Authority. Low Authority means more unrest worldwide, more Revolutionary growth and bolder pirates.

### 5.2 Marines
- **Structure:** bases on islands, fleets per sea, a rank hierarchy of Notables (Captain → Commodore → Rear Admiral → Vice Admiral → Admiral → Fleet Admiral)
- **Every officer has a Justice style** (personality):
  - *Absolute Justice*: ruthless and efficient; civilians are acceptable losses
  - *Moral Justice*: fair, protects civilians, may let a "good" pirate go
  - *Lazy Justice*: does the minimum, avoids big fights
  - *Corrupt*: takes bribes, abuses the island, can be bought
  - *Glory-seeker*: hunts high bounties for promotion and takes reckless risks
- **Patrol allocation (weekly):** Marines spread their forces across regions according to **Heat**. Regions with lots of pirate activity get more ships.
- **Escalation ladder** (how hard they come after a target, based on Threat Score):
  1. Local base garrison
  2. Patrol ship led by a Captain or Commander
  3. Squadron led by a Rear Admiral or Vice Admiral
  4. A Vice Admiral fleet, or a monster-tier officer
  5. An Admiral
  6. Buster Call
- **Careers:** officers who catch pirates get **promoted**; officers who fail get **demoted** or reassigned. An officer you humiliated *remembers*, and may come back stronger and obsessed. This is how nemeses are born.
- **Marines can defect, go rogue or become bounty hunters** under the right conditions.

### 5.3 NPC pirate crews
- Same rules as the player: bounty, crew, ship, reputation, territory
- **Every captain has an archetype and a dream:**
  - *Dreamer*: chasing a goal; adventurous, avoids needless cruelty
  - *Plunderer*: money first; raids weak islands
  - *Tyrant*: wants territory and to be feared; oppresses islands
  - *Glory Hound*: wants fame; picks fights with strong rivals
  - *Survivalist*: careful; avoids the Marines; trades and smuggles
- **Life cycle:** form in a Blue → grow (raids, recruits, bounty) → enter the Grand Line → most get **crushed in Paradise** (caught, killed, disbanded, or settle down) → very few reach the **New World** → rare ones join an Emperor's fleet or become one
- **Relationships between crews:** rivalry, alliance, subordinate crew (swearing under a bigger flag), grudges, debts
- **Emperor-level crews** hold **territories** (islands under their flag). When one falls, there's a **power vacuum**: nearby crews fight over the territory, and the WG and Marines try to grab it.

### 5.4 Revolutionary Army
- A hidden network. Most of its presence is **secret cells** inside unhappy islands.
- **Grows where unrest is high and WG Authority is low**
- **Actions:** recruit locals, spread propaganda (raises unrest), sabotage, incite uprisings, liberate islands, rescue prisoners
- The WG hunts them with CP agents. Cells can be discovered and wiped out.
- The player can **notice** signs of them (rumours, odd recruiters) and later contact, help or betray them.

### 5.5 Celestial Dragons
- A small set of **Notables** with extreme power and unpredictable whims
- They act **rarely**, but every action is a big event:
  - Visit an island, which brings terror and bowing in the streets; anyone who looks at them wrong suffers
  - Seize people, demand treasure, or shoot someone for fun
  - Demand punishment of a kingdom or person
- **Harming a Celestial Dragon** is a world-level incident: an Admiral is dispatched, the bounty jumps enormously, and the newspaper explodes. Some players will *want* that. It should be possible, and terrifying.
- Their mere presence makes local Marines and the WG extremely protective.

### 5.6 Other groups (Tier 2, lighter AI)
- **Bounty hunters:** independent; hunt pirates whose bounty is worth more than the risk; can be hired, or can hunt *you*
- **Underworld:** brokers, smugglers, black markets, auction houses; buy and sell stolen goods, information and favours
- **Kingdoms:** non-WG and WG nations with their own politics (links to [[Political System]]); succession crises, wars between kingdoms
- **Merchants and shipwrights:** sell goods and ships, can be raided, can become allies
- **Other races' homelands** (Fishmen, Minks, Giants…), each with its own attitude toward humans, pirates and the WG

---

## 6. Notables (individual NPCs)

### What each Notable has
- **Identity:** name, age, race, home island, faction, role, appearance description (text)
- **Stats and skills:** links to [[Skills]]
- **Power:** Devil Fruit, Haki types and levels, fighting style (links to [[Power System]])
- **Personality traits** (each a –100 to +100 scale):
  - Ambition · Loyalty · Cruelty ↔ Mercy · Honor · Greed · Courage · Sense of Justice · Pride
- **Dream / goals:** one long-term dream plus 1–3 current goals
- **Relationships:** an opinion score toward other Notables plus tags (rival, friend, sworn sibling, owes a debt, grudge, crush, mentor, nemesis)
- **Memory:** a short list of important events, *especially with the player*:
  - "You spared my life at Shells Town" (+ big opinion)
  - "You burned my village" (– huge opinion, may become a lifelong hunter)
  - "You stole my bounty" (rival)
- **Status:** location, health, injuries (some permanent), imprisoned, missing, dead
- **Reputation:** bounty, fame, infamy

### How Notables decide (Utility AI)
Once a week, each Notable looks at the actions available to them and **scores each one**:

> score = how much it helps their goals × how much it fits their personality × how possible it is right now × a bit of randomness

Then they do the highest-scoring action.

Example: a Glory-Hound captain with high Pride and low Mercy hears that a rookie (the player) beat his rival. Hunting the player scores high, so he sails toward the player's last known location.

The same system drives Marines, pirates, Revolutionaries and your own crew. It produces believable behaviour without writing a script for each person.

### Life and death
- Notables **age**. Old officers retire and old pirates settle down or die.
- **New rookies spawn** every month (more in the Blues, fewer in the New World) to keep the world populated.
- **Inherited Will:** when an important Notable dies, someone close to them may inherit their dream (a student, child, crewmate or friend). That gives the world generations and legacies.
- Death is **permanent** for NPCs. A dead Emperor stays dead, and the world reshapes around it.

---

## 7. The player's crew (simulated, not obedient)
- Crew members are Notables with their own personalities, dreams and opinions **of the captain**
- **Morale and loyalty** rise and fall based on your choices: cruelty upsets merciful crew, cowardice upsets brave crew, ignoring their dreams upsets everyone
- Crew can: request help with a personal goal (a crew quest), argue with each other, **leave**, **betray** you (sell you out to the Marines if loyalty is low and greed is high), or **die for you** if loyalty is very high
- Crew members grow skills from what they do. A cook who fights a lot becomes a fighting cook.

---

## 8. Bounties and Threat Score

A bounty is **not** a power level. It's how much the World Government *fears or hates* you.

**Threat Score rises from:**
- Defeating Marines (more for higher ranks)
- Defying or embarrassing the WG
- Raiding WG-member islands
- Freeing prisoners or enslaved people
- Associating with Revolutionaries or wanted people
- Knowing forbidden things (e.g. reading Poneglyphs)
- Fame (lots of people talking about you)
- **Attacking a Celestial Dragon** (a huge jump)

**Threat Score falls slowly** if you lie low.

**The bounty is updated when the WG reviews it** (on big incidents, plus regular reviews), so there's a delay: you do something big, and a few days later the newspaper announces your new bounty.

**What a bounty does:**
- Sets which level of the Marine escalation ladder comes after you
- Attracts bounty hunters
- Makes people recognize you (if posters have reached them)
- Attracts recruits who admire infamy, and scares off timid ones
- Opens doors: underworld contacts, Warlord offers, alliance offers from big crews

---

## 9. Information, news and knowledge

**Nobody knows everything instantly.**

- Every event gets a **newsworthiness** score
- **The newspaper** arrives every few days with the most newsworthy events in the world. That's how the player learns about off-screen changes: "Rookie crew wiped out at sea," "New Warlord appointed," "Kingdom X in revolt."
- The **WG can censor or fake** news: a cover-up appears as a false story. Rumours may reveal the truth.
- **Rumours** spread island to island along trade routes, with a delay, and can be wrong or exaggerated
- **Wanted posters** spread from Marine bases outward, region by region
- **Each island tracks how much it knows about the player** (unknown → heard rumours → recognizes face → legend). An island in another Blue may have never heard of you.
- **NPCs act on what they know**, not on the truth. A Marine officer chases your *last reported* position. A hiding spot works until someone talks.
- Information is also a **commodity**: buy it from brokers, sell it, plant false rumours.

---

## 10. Events

There are two kinds, and they work together.

**Systemic events** happen when sim numbers cross a threshold:
- Unrest > 80 → riot. Prosperity < 15 → famine. Heat too high → Marine sweep of the region.
- Two rival crews in the same port → a brawl.
- A Celestial Dragon visit plus an angry island → an incident.

**Authored events** are hand-written scenes (Fort of Chains style). Each has:
- **Conditions:** where, when, and which kinds of people need to be present
- **Roles filled from the sim:** "the local Marine commander," "a crew member with high Mercy," "a captain with a grudge against you." The event uses whoever actually fits, so the same event plays out differently every time.
- **Choices** that check skills, traits and reputation
- **Outcomes** that feed back into the sim (opinions, memories, island stats, Threat Score, Heat)

This mix means the same authored event feels different each playthrough, because different people fill the roles.

---

## 11. Encounters and off-screen conflict

- **At sea:** each day, moving groups that cross paths may meet. The chance depends on region danger, Heat and whether anyone is hiding or hunting.
- **Near the player:** full detail, with choices, combat and consequences
- **Far from the player:** resolved with a quick abstract formula (strength + leader power + morale + randomness). Results include casualties, captures, deaths, bounty changes and a newspaper entry if newsworthy.
- **Big wars** (Emperor vs Emperor, a Marine–Emperor clash, a Revolutionary uprising) play out over **weeks** as a series of abstract battles, reported in the news. The player can choose to join, profit from, or avoid them.

---

## 12. Balance of power (world level)

Track a few world-level meters:
- **WG Authority:** legitimacy and control
- **Marine strength:** overall military power
- **Pirate pressure:** total pirate activity, especially at the top
- **Revolutionary momentum**
- **The three great powers' balance:** WG/Marines vs Warlords vs Emperors

These meters react to each other:
- When an Emperor falls, pirate pressure drops briefly, then spikes as crews fight over the territory
- When Authority drops, Revolutionary momentum rises and Warlords may go rogue
- When Marine strength drops (after a costly war), pirates get bolder everywhere and the WG raises tribute

**Eras:** the world gradually drifts into different "moods" (e.g. a Golden Age of piracy, a crackdown era, a revolution era) based on these meters. Each era changes spawn rates, Marine behaviour and newspaper tone.

---

## 13. Stabilizers (so the world doesn't break)

- **Drift to normal:** island stats slowly move back toward their baseline unless pushed
- **Spawn control:** new rookies spawn faster when there are few pirates and slower when there are many
- **Budget recovery:** the WG and Marines slowly rebuild after losses
- **Vacancy filling:** empty seats (Warlord, Emperor territory, Admiral, island ruler) get filled over time
- **Caps:** no single NPC crew can control more than X% of the world's islands
- **The player is not the main character to the world:** the world shouldn't wait for you, but the strongest NPC threats shouldn't hunt a weak rookie either (the escalation ladder handles this)

---

## 14. World Chronicle (history)

- Every important event is written into a **searchable history log**: who, what, where, when
- Dead and retired Notables live here
- The player can read it in-game, like an encyclopedia of *this* playthrough's world
- It powers callbacks: rumours about old legends, treasures left by dead captains, children seeking revenge for parents
- It's also a great debugging and testing tool

---

## 15. Scale (first targets, tweakable)

| Thing | Rough number |
|---|---|
| Islands | 100–200 (more added later) |
| Notables alive | 300–600 |
| Pirate crews (NPC) | 60–150 |
| Marine bases | 40–80 |
| Celestial Dragons (named) | 10–20 |
| Revolutionary cells | 10–40 (hidden) |

All of these numbers should be easy to change in the data files.

---

## 16. Questions to decide

- [ ] How many days should a typical playthrough last? (This sets aging speed and how often big events happen.)
- [ ] Can the player *ever* be hunted by Admiral-level threats early, or is that strictly gated by bounty?
- [ ] How permanent is the player's death: game over, or continue as a crew member (Inherited Will)?
- [ ] Do canon characters exist in the world, or only original ones with canon *roles* (Emperors, Admirals, etc.)?
- [ ] How visible should the simulation be? (Full world map with crew positions, or fog of war and knowledge only?)
- [ ] Should the player be able to *become* a Warlord, Emperor, or WG-affiliated pirate?
- [ ] Is joining the Revolutionaries a full path for a pirate player, or only an alliance?
