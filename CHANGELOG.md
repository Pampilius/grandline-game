# Changelog

## v0.9.1 — 2026-12-19 — What an action did
Zohaib: "if i train it doesn't really say what i gain from doing it."
- **After every action, a "What it did" card**, in two parts:
  - **What it did for you:** each skill and attribute it raised and by how much, where it stands
    now, a bar towards the next level and roughly how many more times it would take. Also style XP
    (and how close you are to raising the style), weapon proficiency, talents you're working towards
    (e.g. "Second Wind: 3 of 5, win fights while badly hurt"), and shifts worked at a job.
  - **What it cost and gave:** money, things gained or used up, energy, hunger, stress, health,
    soreness, injuries, people who like you more or less, and what the village calls you.
- **"Last time" in the menus:** once you've done something, its menu entry remembers what it gave
  you (e.g. "Last time: Strength +0.08, Endurance +0.05"), so you can pick what to train.
- **The ship's log** gets a "→" line with the gains after each action. Actions out on the island
  report their gains in "What happened" too.

## v0.9.0 — 2026-12-19 — Milestone 9 complete: A new look (parts 4–5: the island chart, and time)
- **Bigger islands, and they vary:** small (26 × 18 km), medium (32 × 22 km) or large (40 × 28 km),
  where the old island was 20 × 14 km. Bigger villages tend to sit on bigger islands. More island
  means more to find (extra tide pools, glades, clearings, wrecks, sea caves, hermits...) and more
  animals, with the wild heart growing most. Old saves keep the island they had.
- **The island chart:** drawn like a sea chart now, with parchment land, a blue-grey sea, an inked
  coastline, tree and hill marks, a faint grid, a compass rose and a 2 km scale. Unexplored land is
  hatched parchment. It fills the width of the screen.
  - Scroll the wheel to zoom and drag to pan. The buttons zoom, centre on you, or show the whole
    island. Hover for what's there and click to walk. The chart keeps you in view as you go.
- **Time on the island stops by itself** when you get where you were going, when you spot animals or
  people, when the light starts to go (19:00), or when rain or a storm comes in. The reason goes in
  the log. (The clock itself already runs much slower since v0.8.1.)
- Faster pathfinding for the bigger maps. The ship's log no longer writes the same line twice.

## v0.8.3 — 2026-12-19 — Milestone 9, part 3: Menus instead of button walls
- **The verb bar:** what you can do in a place is grouped under Work, Train, Rest, Mingle and Shady.
  Each opens a small menu listing its actions, with times, why something can't be done, and "once /
  3× / 6×". Keys: W, T, R, S and X open them, 1–9 pick an item, Esc closes.
- **People get a menu too:** click someone in "People here" for quick things to say (chat, ask about
  them, any news, ask for help, spar, their favour, come with me, sail with me...) without opening
  the whole conversation. What's said goes into the ship's log. "Talk properly…" opens the full
  conversation for gifts, lessons and the rest.
- **Counters:** the shop, the gear seller, the bank, the boatwright and the rest show one at a time,
  picked by the signs above them, beside the people who are here, instead of a long scroll of panels.

## v0.8.2 — 2026-12-19 — Milestone 9, part 2: The village as a chart
- **The village is a drawn chart now:** every building in its district (farmland at the top, the
  outskirts, the residential lanes, the centre round the square, the harbour along the shore), lanes
  joining them, a compass rose and the gate road out to the island.
- **Click a building to walk there.** Hover for its name, whether it's open, how long the walk is
  and how many people are there. The gate at the top takes you out onto the island.
- **People as tokens:** the faces of people you know where they are right now, and a count of
  strangers. A red pin marks you. Closed places are faded, and the chart darkens at night.
- It's on the Here tab (instead of the "Go somewhere" buttons, which are still there as a list) and,
  large, on the Village tab above the directory.

## v0.8.1 — 2026-12-19 — Milestone 9, part 1: A new look (nautical chart & logbook)
Zohaib's feedback after v0.8.0: the map is too small, time runs too fast, and the screens looked like his
other game. Milestone 9 reworks the look and the way you interact, in steps. Game rules are untouched.
- **Parchment, ink, brass and leather** everywhere: serif type and small caps, paper panels with ruled
  borders, ink-stamp buttons, a leather top bar with a little brass clock face, and ledger-tab navigation.
- **Your captain's card**, with a generated face (built from simple shapes, the same face every time).
  People get faces too: in the "People here" list and in conversations.
- **Scene cards:** every place opens with an ink-and-wash drawing of it (the harbour, the market, the
  tavern, the fields, the woods, the graveyard, the mine...), darker at night and in the rain.
- **The ship's log:** a running record of everything that happens to you, in the right-hand column.
- **Keyboard:** Space pauses, 1–3 set the speed, + passes an hour, and a letter opens each tab
  (H here, C character, P people, B board, A chart, V village, L ledger, M market, N news). Esc closes
  windows and ? shows the keys.
- **Time runs much slower:** slow is 5 game minutes a real second (was 20), normal is 20 (was 100),
  fast is 100 (was 600).
- Test fix: the browser smoke test could loop forever when the character died in its bandit fight
  (loading the last save led back into the same fight). That was the occasional hang.

## v0.8.0 — 2026-12-18 — Milestone 8 complete: Leaving (part 4: Stealing, taking, joining). Phase 1 complete.
Every route off the island is in: buy (v0.7.1–v0.7.2), build and raise a wreck (v0.7.3), and now
steal, take by force, or join a pirate crew. Phase 1, the village, is complete.
- **Ships at anchor.** Every so often pirates drop anchor off the village for a few days: the mayor
  pays them to keep it to drinking, and they may be looking for cabin hands. A Marine patrol calls
  now and then in bigger villages, or ones with a Marine post. The trader's ship sits at the docks
  while it's in port, and the smugglers keep a sloop at their cove some nights.
- **Scout first.** Watch a ship from the dark for two hours: how many keep watch, and when the watch
  changes. If they spot you: the militia hear of it, the pirates give you a beating, the smugglers
  don't let you leave.
- **Steal her** at night with crew who've promised to sail with you and your followers (paid deckhands
  won't touch it) and someone who can sail her. Scouting helps, and going at the change of the
  watch helps a lot. If they see you, it's a fight aboard: win and you sail anyway; run and you're
  wanted; lose and it's the militia yard (or worse). **A stolen ship means leaving at once.** The
  trader's ship is a real ship, so it's a route across the Blue, if you dare.
- **Take a pirate ship by force:** board her at night while her crew drink ashore. Your followers fight
  beside you, and the militia come too if their captain trusts you. Win and she's yours to keep:
  battered and without a crew, but yours. The village will remember it.
- **Join the pirates** as a cabin hand when they're recruiting. They have to want you. It ends Phase 1
  at the very bottom of the ladder.
- New foes: sailors, pirates, marines. Trying to steal a ship is a serious crime. Debug: pirates at
  anchor. Saves load.
- Fix: picking a pocket where only small children are about no longer crashes.

## v0.7.3 — 2026-12-18 — Milestone 8, part 3: Building ships, and raising wrecks
- **Build your own** at your dock and slipway: lay the keel of a rowboat (Shipwright 10), a sloop
  (Shipwright 25) or a small ship (Shipwright 40, Carpentry 40). Then the materials: timber, rope,
  cloth for sails, iron, tools and pitch. Carry them out, or have everything carted from the boat
  shed, the carpenter's, the woodcutters' or the warehouses (pitch comes from the boatwright). Then
  the hours: 60 for a rowboat, 500 for a sloop, 2,000 for a ship. Hire one of the village's
  shipwrights at the boat shed to work 6 hours a day.
- **Quality comes from whoever does the work.** Your Shipwright against what the ship asks sets how
  well she's built, and a badly built ship can founder on the way out. A hired shipwright works
  to a steady, middling standard.
- **Derelicts:** storms sometimes throw a hull worth saving up on the wreck shoals (fishermen talk).
  Some islands have an old, well-built hull hidden in a sea cave; an old fisherman might mention it.
  Look her over, claim her, bring materials and work at low tide (Shipwright 25, or hire a
  shipwright). Raised wrecks keep the quality of the old hull.
- **Secrecy:** carting and hired shipwrights get people talking. Salvagers may turn up to take your
  wreck: pay them off, stand your ground, or let her go with everything you put in.
- **Patch up your own boats** wherever they're pulled up or moored at your dock (a log of timber
  and a coil of rope).
- Rename your boats on the People tab. Debug: a dock with Shipwright 45; a wrecked sloop on the
  shoals. Saves load (an old hull may be waiting in a sea cave on your island too).
- Fix: a notice posted by a story event no longer pushes the board past 5 open contracts (the oldest
  notice comes down).

## v0.7.2 — 2026-12-18 — Milestone 8, part 2: Buying ships, and rowing round the island
- **The shipyard** (villages that have one) sells small sailing ships, new (~36,000 b) or now and then
  used. The boat shed still sells rowboats and sloops.
- **Order a ship from abroad.** When a trader is in port, its captain can carry an order to the
  shipbuilders: 30% down, the ship comes two to four trader visits later, and you pay the rest within
  14 days or she's sold to someone else. Most captains are honest. Some aren't, and your deposit
  vanishes with them (greedier captains are likelier crooks). Now and then a ship is lost at sea on the
  way, and the builders refund half.
- **Used ships for sale.** Every so often someone at the docks sells a battered sloop or small ship at
  40–70% of new: a captain too old for the sea, a widow, a merchant in debt. The offer lasts 10 days.
  She'll need repairs before she can leave.
- **Take your boat out on the island map.** At the village edge: "Take the … out". Click along the
  coast to row (or sail a sloop: Sailing 10); you cross the shoals at any tide, and nothing on land
  can follow you onto the water. Click a beach to land: the boat stays pulled up where you left her,
  so you come back to push off again. Row into the village docks or tie up at your own dock. Fish
  over the side for better catches. Storms are rough on a small boat, and nobody rows a rowboat
  into one.
- Debug: a rowboat at the docks. Saves load.

## v0.7.1 — 2026-12-18 — Milestone 8, part 1: Vessels, crew and setting sail
- **Boats you own.** The boat shed sells rowboats and fishing sloops, new or used (used ones are cheap
  and battered). Name her when you buy. She's moored at the docks for a weekly fee (three weeks unpaid
  and the harbourmaster chains her to the quay), or at your own dock for free. Boats wear down, storms
  knock them about, and a wreck of a boat can sink at her moorings. The boatwright repairs and buys back.
- **A crew, separate from your two followers.** Ask close friends "Will you sail with me when I leave?":
  only people who'd ever go to sea say yes (eager or open; settled people only for a sworn companion;
  unwilling people never). Once you own a ship you can sign people on for pay (1.5× their wage, four
  weeks up front) and hire nameless deckhands at the docks or the tavern. Nobody honest signs on with
  someone the militia want. Unpaid crew quit. The People tab shows your crew.
- **Setting sail ends Phase 1.** At the docks, a checklist for each ship that can leave the island:
  seaworthy, enough crew, provisions for everyone, someone who can sail her, fit weather. A badly
  built ship can founder on the way out (swim for it). Leaving shows the **Phase 1 ending**: how you
  left, your ship, who came with you, who you left behind. The save keeps that moment for Phase 2.
- **Other ways off the island:** sign on with the trader ship (Sailing 20, and the captain has to want
  you), or stow away on it after dark. If they find you at sea, you work, get beaten, or go over the
  side: swim back or drown.
- Ship prices are scaled to the village economy: a rowboat ~900 b, a sloop ~8,000 b, a small ship
  ~36,000 b (design 15 §5). Debug: a sloop ready to sail. Saves load.

## v0.7.0 — 2026-12-18 — Milestone 7 complete: Building, money and followers (part 4: Crime)
Milestone 7 is done: the bank and moneylender (v0.6.1), building (v0.6.2), followers (v0.6.3) and now crime.
- **Crime is an action where it makes sense:** pick a pocket in a crowd (market, square, tavern,
  fish market, docks); steal from a stall while it's open; break into a house in the lanes or the
  warehouse after 23:00; dig up a grave at night; rob someone alone in the back alleys after dark.
  Skills: Pickpocketing, Stealth, Lockpicking, Agility, Intimidation, Strength.
- **Getting seen:** witnesses remember. The victim turns on you, people who saw it think less of
  you, and the village starts calling you a **Thief** or **Dangerous**. A militiaman nearby means
  you're taken on the spot; a big crime gets you **wanted**.
- **Suspicion is hidden.** You only see its signs: *Watched*, *Under suspicion*, *Wanted*. The
  militia start asking questions (lie, tell the truth, say nothing), then searching you, then come
  to arrest you. Hard work makes it fade.
- **Stolen things carry their owner's mark.** The fence at the black market pays 30–60%. An honest
  shop may recognise them (35%), and a search will find them.
- **Punishment fits the crime, your record and the judge** (the militia captain, or the mayor):
  a warning, a fine, a day in the stocks, days in the cells, hard labour in the quarry, or being
  handed to the Marines. Confessing helps; being caught red-handed and a harsh judge don't. A
  serious sentence costs you your jobs and your family's trust.
- **The jail screen:** serve a day, pay bail, ask a friend to pay it, bribe the guard (greedy ones
  take it), try to escape (you'll be a wanted runaway), or talk to the other prisoners.
- **Debts go to the law:** three weeks behind on a bank loan and you're wanted. A moneylender
  doesn't go to the law: he puts you to work.
- Debug: suspicion 80, and a straight trip to the cells. Saves load.

## v0.6.3 — 2026-12-18 — Milestone 7, part 3: Followers
- **Up to 2 people can come out to the island with you.** Close friends come for nothing ("Ask
  them to come out with you"); anyone else you can **hire by the week** (talk to them; paid up
  front). Proud people won't be hired by a kid; cautious ones need to trust you with their life.
- **They fight beside you** on loose orders: **attack**, **guard you** (enemies go for them more and
  you're harder to hit) or **stay back**. Enemies turn on them too; they get hurt (days to
  recover) or killed. Win together and they get tougher and closer to you. Run and leave them,
  and they remember.
- **A follower on their feet drags you away** from animals that would have killed you.
- A party is a harder target: bandits and packs think twice.
- **Wages:** pay weekly on the People tab. Late pay drops morale; a week unpaid and they quit (some
  help themselves to your money on the way out). Friends drift off if the friendship fades.
- **"Would you ever go to sea?"**: ask a friend and you'll learn whether they'd ever be a pirate
  (eager, open, settled here, unwilling, or dead against it). It shows on the People tab.
- The People tab shows who's with you, their state, morale, pay and orders. Debug: two followers.
  Saves load.

## v0.6.2 — 2026-12-18 — Milestone 7, part 2: Building
- **The building ladder**, on the island map: a **hidden cache** (up to 3) → a **lean-to camp** →
  a **treehouse** (in the woods; most animals can't reach you) → a **hut** → a **cabin with
  workshop**, and a **dock and slipway** on the shore (with the harbourmaster's permission, or near a
  hidden cove). Each step needs the skills (Camping; Carpentry, Construction, Climbing), the
  materials (firewood, hides, timber, rope, iron, hemp, cloth, tools) and many hours of your work,
  and you must have built the step before.
- **Materials:** carry them out and add them, or pay to have them **carted** from the carpenter's,
  the woodcutters' or the warehouses (shop prices plus carting; the carters will talk). Tools in your
  bag to work; they break. **Hire a carpenter** for 5 days to work 6 hours a day on your site.
- **Fittings** in slots (treehouse 1, hut 3, cabin 6): storage chest, a proper bed, fireplace,
  water barrel, drying rack, workbench, training yard, lookout, palisade and traps, hidden
  compartment, herb garden, beehives.
- **Living there:** store goods and gear, sleep there (better than a camp, and things find you far
  less), train in your yard, drink from your barrel.
- **Upkeep and threats:** weather wears it down (repair with timber); food spoils unless dried;
  thieves come for what you keep (more if people know where it is); food draws animals (bears love
  honey); big known houses draw bandits. A house on village land near the village gets a notice from
  the mayor's men: buy the land, pay a fine, or it comes down. Building something big makes the deeds board.
- Debug: builder skills, tools and money. Saves load.

## v0.6.1 — 2026-12-18 — Milestone 7, part 1: The bank and the moneylender
- **Bank (villages that have one):** deposit your money at the moneylender's office (9:00–16:00).
  Savings can't be robbed and earn a little interest. Withdraw any time it's open, if the office
  has the cash: the bank's own money is limited by how rich the village is.
- **Loans:** need security. Pledge things you own (they keep them until you pay) or get a close
  friend to vouch for you. No loans on your own name until 16; after that, a little more with a job
  and a good record. Bank: 3% a week, 4 weeks. Moneylender: 8% a week, 2 weeks.
- **Paying late:** a 5% fee, then they sell what you pledged and make your guarantor pay (they won't
  forget it), then **debt collectors** find you in the village: pay, talk, fight or run. After three
  weeks it goes to the law (or the lender's heavies). Pay on time and you get better terms next time.
- **Villages without a bank** have a moneylender: a villager you have to find (often at the tavern).
  Loans only, worse terms, rougher collectors.
- Savings and debts show next to your money. Debug: an overdue loan. Saves load.

## v0.6.0 — 2026-12-17 — Milestone 6: Growth (complete)
- **Two new kinds of island:**
  - **Mountain Highland:** terraced fields, pine woods, foothills with a quarry and an abandoned
    mine, a river gorge with a waterfall, cold peaks with an eagle's nest. Marmots, mountain goats,
    rock vipers, eagles, mountain oxen, lynxes, wolves, mountain bears, rare snow leopards,
    mountain bandits on the road, and (optionally) the White Bear. Snow in winter. Miners, and a
    mine-hand job for you. Mountain paths, waterfall training, boulders at the quarry.
  - **Desert Steppe:** an oasis with date groves, grass steppe, rocky badlands, dunes and salt
    flats. Sand hares, desert foxes, scorpions, sand vipers, jackals, hyenas (with a den), wild
    camels, monitor lizards, rare desert lions, mounted steppe raiders, and (optionally) the Sand
    Lion. Sandstorms. **Water matters out in the desert:** you get thirsty fast in the heat; drink at
    the oasis, wells and the river; carry a waterskin. Ancient ruins and forgotten wells to find.
  - Pick the area type when you make a village. Contracts, villagers' hunts, raids and the beast
    all use each island's own creatures. Both are harder places to grow up than the coast.
- Map legend shows the island's own terrain; "% of the island known" counts land only (it could
  pass 100% before).
- Saves load (ore deposits and water added).
- Includes everything from v0.5.1–v0.5.4: Sniper and weapon skill, per-style loadouts, books,
  mentors, spars, insight, the retired legend, talents, new training, soreness, protein, boosters
  and routines.

## v0.5.4 — 2026-12-17 — Milestone 6, part 4: Training, soreness, protein, boosters, routines
- **New ways to train**, each with a ceiling: shadowboxing at home, wooden-sword drills, the
  straw dummy, the striking post and target practice at the militia yard; out on the island, sand
  sprints, swimming in the shallows / out to the rocks / in the rough sea, running the cliff paths,
  climbing cliffs and trees, lifting boulders. The dangerous ones need skill or Strength first.
- **Muscle needs protein and rest:** strength, toughness and endurance training teaches up to 30%
  less if you haven't been eating fish, meat or eggs. Hard training makes you **sore**; sore
  muscles learn less and tear more easily. Training exhausted is still a bad idea.
- **Boosters:** fish stew (+5% XP), grilled meat (+25% muscle), rice balls (fight stamina), strong
  tea (tire half as fast), ginger tonic (heal faster), hunter's jerky (hunger), spiced rum (fight
  through pain, worse aim), focus tea (+20% study), bitterroot (+25% training, then very sore), a
  lucky charm, festival sweets (people warm to you). Buy them, carry them, use them when it matters.
  A weighted training vest at the smithy.
- **Routines:** on the Here tab, choose to do something once, 3 or 6 times in a row. It stops by
  itself if you get hurt, hungry, exhausted, or something happens.
- Saves load (no boosters, not sore).

## v0.5.3 — 2026-12-17 — Milestone 6, part 3: Talents
- **17 talents**, each with 3 levels earned by doing hard things: Hard to Kill, Second Wind,
  Fearless, Iron Fists, Keen Edge, Dead Eye, Patient Hunter, Night Owl, Log Carrier, Quick Study,
  Haggler's Eye, Penny Pincher, Village Darling, Steady Hands, Scavenger, Born on the Sea, Tireless.
- **Slots:** 3 to start; one more at 16, at Power tier 3, and once you've earned six talent levels
  (6 at most). Only talents in your slots work. Swap them on the Character tab.
- **Active talents** (Second Wind, Fearless) appear as buttons in fights, once per fight.
- New talents and levels pop up when you earn them (checked daily and after every fight).
- Debug: earn every talent at level 1. Saves load with no talents yet.

## v0.5.2 — 2026-12-17 — Milestone 6, part 2: Books, mentors, insight, school
- **Books:** 19 books. Skill books (a primer, an almanac, herbs, knots and stars, ledgers, surgery,
  tales of the Grand Line…) teach up to their level; two rare ones teach past your natural limit.
  Move books teach Body Blow, Low Sweep, Stun Stone, Pinning Arrow, Flurry Cut, Double Nock and
  Fan of Knives. You need the Literacy for each book and the style level for the move. Read an hour
  at a time from the Here tab (not after 22:00). Sold in shops; rare ones come with traders to the
  auction.
- **Mentors:** anyone who's much better than you at their trade skill or their fighting style can
  teach you (Ask for a lesson…). Friends teach free; acquaintances want paying; proud,
  traditional and lone types only teach friends; people far stronger ignore you until you're
  friends. Two hours, one lesson a day each. Strict teachers push harder (and hit harder). Fighters
  teach their moves over 3–5 lessons. Masters (Expert and up) teach past your natural limit.
- **The retired legend** (village feature): an old fighter at level 40–55 in one style. Once you're
  close friends, ten lessons raise your limit in that style by 10.
- **Friendly spars:** ask fighters (guards, marines, hunters, dockhands…) to spar. Nobody gets hurt
  badly; you get style XP and they like you a little more.
- **Insight:** people fight with real moves now (bandits, smugglers, thieves, sparring partners).
  Watch a move a few times and you may work it out yourself, if your style level allows its tier.
- **School:** classmates. You sit next to other kids and get to know them.
- Debug: five books and Literacy 40. Saves load (the legend moves in if your village has one).

## v0.5.1 — 2026-12-17 — Milestone 6, part 1: Sniper, weapon skill, loadouts
- **Sniper style:** slingshots, slings, short and hunting bows, throwing knives and (on the black
  market) a flintlock pistol. Aimed Shot, Snap Shot, Leg Shot, Steady Breath to start; Stun Stone,
  Retreating Shot and Pinning Arrow to work out; Point-Blank Shot, Double Nock and Fan of Knives
  from books and teachers. With a ranged weapon in hand you start fights far away if you saw them
  first; up close you're clumsy.
- **Ammunition:** stones (free on any beach, or cheap at the store), arrows, throwing knives,
  powder and shot. Some arrows and most knives can be picked up after a fight.
- **Weapon skill (proficiency):** knife, axe, sabre, katana, longsword, greatsword; slingshot and
  sling, bow, throwing, firearms. Grows as you use that kind of weapon and makes you hit more
  often and harder. New blades: longsword (smithy), katana and greatsword (rare).
- **Loadouts per style:** each style keeps its own moves; 4 move slots + 1 stance, one more slot at
  style levels 10, 20 and 35. Newly learned moves go in if there's room.
- **New moves to learn later:** Body Blow, Suplex, Low Sweep, Flurry Cut, Crescent Cut.
- Farmers' and orphans' kids start with a slingshot; hunters' kids with a short bow.
- Debug: hunting bow with arrows and stones. Milestone 5 saves load (Sniper added at level 1).

## v0.5.0 — 2026-12-17 — Milestone 5: The board and deeds
- **The notice board (Board tab):** hunts, culls, clearing the bandit camp, watching the smuggler
  cove, guarding warehouses and farms at night, gathering, deliveries, retrieving stolen things,
  finding a lost child. 3–5 on offer, you hold 2. Haggle once. Deadlines matter: fail one and the
  poster remembers. Contract targets are marked with a gold ring on the map.
- **Story events:** your first days have hooks (a job offer, a bully, someone watching you train,
  a stranger at the tavern, a missing child, a bottle with a map), then a festival, a raid warning
  and a bandit raid on the farms. Random events later: a famous visitor, a shipwreck, fever, a
  strange trader, a wandering smith, an old sailor's stories. Visitors stay at the tavern.
- **Spars:** the bully and your rival fight you without killing you.
- **Deeds and rankings:** villagers really go out hunting and fighting; their deeds (and yours)
  reach the board a day or two later. Monthly rankings: strongest, top hunters, finds. You get a rival.
- **Lost and stolen things:** dead hunters' blades lie in dens, bandits rob villagers and keep
  the loot. Find it (beat the holder or search the place) and return it for a reward — or sell it.
  Unfound items get fenced and turn up at auction.
- **Market:** a weekly auction on market day (10:00–14:00) with villagers bidding against you,
  a listing board to sell your things, and buy orders (yours and the villagers').
- **New items:** valuables with rarity (compass, signet ring, spyglass, locket, medal, a bottled
  map, a carved idol), a fine cutlass and a hunter's knife.
- **Debug:** post contracts, next story event, market day now (with lots), +500 b.
- Milestone 4 saves load and get a notice board, an event schedule and a market.

## v0.4.0 — 2026-12-17 — Milestone 4: The wilds and combat v1
- **The island map:** every village now sits on a generated island: beaches, farmland, forest
  edge, deepwood, cliffs and wreck shoals, with hidden places to find (wolf den, bear cave,
  bandit camp, smuggler cove, sea caves, wrecks, herb glade, bee trees, a hermit…). Fog of war:
  you know the fields and the nearby shore; explore or buy maps (some are wrong).
- **Walking out there takes real time:** terrain, night, weather, load and leg wounds slow you.
  Click the map to walk; the game pauses itself when you arrive or something happens.
- **Things live out there:** rabbits, crabs, snakes, vipers, foxes, wild dog packs, deer, boars,
  wolf packs, bears, forest bandits, smugglers, and (with the legendary beast feature) Old One-Tusk.
  They keep to their hours and seasons, notice you (or not), stalk you, flee, or guard their ground.
- **Encounters:** ambushes, demands, chases. Fight, run, pay, talk your way out, or give up.
  Odds estimates get better with Perception and experience.
- **Turn-based fights:** Brawler and Swordsman with 20 moves (8 basic, the rest worked out through
  practice), four ranges, stamina, momentum, stances, grapples, chokes, bleeding, knockdowns,
  morale. Hits land on your real body parts. Style XP from fights; raise styles to unlock moves.
- **Gear:** knives, cleavers, hatchets, cutlasses, clubs, belaying pins, iron knuckles, a wooden
  sword, padded vests, leather jerkins, bedrolls, tinderboxes and snares. Backgrounds start with
  something. Blades dull with use.
- **Losing:** mauled, rescued (and carried home), robbed, dragged to the bandit camp (escape,
  work, or wait for a ransom), thrown into the sea, or killed. Death screens give a hint.
- **Out in the wilds:** forage, look for game and stalk it, fish from the rocks, salvage wrecks
  after storms, take honey, search sea caves, visit the hermit, make camp (with or without a fire),
  sleep outdoors, eat, bandage, take medicine (now also an antidote for venom).
- **Screens:** the Here tab becomes the island map when you're outside; a Map tab; fight,
  encounter and captivity screens; a Fighting section on the Character tab (styles, moves and
  loadout, gear); gear and maps in shops; style aptitudes at character creation.
- **Debug:** wolves or bandits near you, reveal the whole island, a cutlass and armour, style XP.
- Milestone 3 saves load and get their island generated from the seed.
- Tested: typecheck; 50 unit tests (10 new: island generation, paths, maps, fight odds, losing
  outcomes, captivity, styles and discoveries, a 60-day explorer bot in 3 villages, save migration);
  3-year village soak; headless-Chrome click-through incl. the island, an ambush and a fight.

## v0.3.0 — 2026-12-17 — Milestone 3: People
- **40–80 real people per village**, with families, a personality (30), a life dream (13),
  tastes, money, mood, a hidden willingness to go to sea, friends, rivals and sweethearts.
  **Your own family** lives with you.
- **Routines:** people work, rest every 7th day, go to their favourite spots, sleep, get sick,
  go to school, crowd the market, shelter from storms. Learn someone's routine to find them.
- **Conversations:** introduce yourself, chat (lines change with their personality, the weather,
  the time, your state and your reputation), ask about them, ask about people they know, hear
  their gossip, give gifts (they like some things and hate others), ask friends for help, be rude.
- **Closeness** from Stranger to Close Friend, slower with people stronger than you
  (Scroll of Taiwu tier gaps). Coworkers get to know you on shifts.
- **Personal favours:** friends ask for something tied to their dream (goods, a loan, learning
  to read, finding out what their rival hates…). Doing it is the only way to become close friends;
  forgetting it costs you. Some people don't repay loans.
- **People in charge act by personality:** taxes, harbour fees, curfews and patrols, clinic and
  school prices, festivals, guild pay deals and strikes. You feel all of it (pay, prices, closed
  tavern, fines at night, no work during a strike). Big news pops up and pauses the game.
- **Life goes on:** quarrels, new friendships, weddings, illness, accidents, deaths, kids starting
  work, people leaving on trader ships, newcomers, new office holders.
- **Gossip and reputation:** what you do in front of people spreads through their friends and
  families. You get known as hard-working, idle, kind, generous, a drinker, studious, tough,
  reliable, rude… and people react according to their values. The tavern's gossip is real now.
- **Screens:** People here (Here tab), conversation panel, People tab (people you know, people in
  charge, village rules, your reputation), reputation on the Character tab, event pop-ups.
- **Debug:** meet everyone here, make the people in charge act, festival today, curfew.
- Milestone 2 saves load and get people generated from their seed.
- Tested: typecheck; 40 unit tests (11 new for people); 3-year soak across 16 villages with
  people invariants; economy report unchanged; headless-Chrome click-through incl. talking,
  the People tab, pop-ups and death.

## v0.2.0 — 2026-12-17 — Milestone 2: You
- **Character creation:** name, 9 backgrounds (fisher, farmer, smith, orphan, merchant,
  doctor's apprentice, Marine officer's kid, hunter, drifter), 35 attribute points, 6 aptitude
  points across 50 skills, one good and one bad birth trait, Randomize. Your hidden personality
  (30) comes from how you spend your points; Conqueror's spark is rolled at birth (1 in 40,000).
- **Learn by doing:** 7 attributes and 50 skills grow with use. Hard tasks teach more, easy ones
  stop teaching; aptitude sets speed and limit; attribute limits rise with age.
- **Needs and conditions:** hunger, energy, stress; Well Fed, Tired, Exhausted, Stressed,
  Bleeding, Feverish… change how fast you learn and how well you work.
- **Health v1:** 7 body parts, blood, bleeding, bruises/cuts/burns/sprains/crushes, infection,
  healing over days, collapse, death with a "what led here" recap. Bandage yourself or pay the clinic.
- **Jobs:** 20 jobs across the village (dockhand, fisherman's helper, farmhand, baker's helper,
  smith's apprentice, clerk, militia recruit…), shift times, ranks from Errand kid to Master,
  pay from the village's coin, accidents, shift events, getting fired for not showing up.
- **Shops:** buy above and sell below market price (Haggling and Charisma narrow it); shops have
  limited cash; buying takes real village stock. Carry weight.
- **Things to do:** sleep at home, at the inn or rough; family meals; tavern meals, drinks,
  gossip and talk; shrine; clinic; school lessons; dojo class; log carrying; swimming; chores;
  running laps; carrying water. Walking between places takes time.
- **Screens:** "You" sidebar, Here tab (actions, shop, jobs, travel), Character tab
  (attributes, skills, body, traits, bag), click-to-go on the Village map, death screen.
- **Debug:** reveal hidden fate (cheat), +100 b, heal, give yourself a wound.
- Milestone 1 saves load and go straight to character creation.
- Tested: typecheck; 29 unit tests incl. a 120-day "bot kid" who works the docks and survives
  in 4 villages; 3-year economy soak across 16 villages; headless-Chrome click-through
  (village → character → wait → travel → job board → character tab → cheat → bleeding to
  death → load save).

## v0.1.0 — 2026-12-17 — Milestone 1: a living village
- **New village screen:** pick a seed (or roll one), size, sea and 13 optional features
  (school, Marine post, dojo, shipyard, legendary beast…) with a live preview. Same seed +
  options = same village.
- **Coastal Forest villages** generated from the seed: name, 150–600 people, 30 professions,
  up to 40 locations, resource richness, tavern name, market day.
- **Time:** real time with pause (3 speeds), +1 hour / +1 day, 120-day year with 4 seasons,
  day phases, daily weather, tides.
- **Economy (Patrician III / Free Cities-style):** 25 goods; production chains
  (grain → flour → bread, fish + salt → salted fish…); four classes (poor, working, middle,
  wealthy) buying food, firewood, drink, clothing, tools, medicine, luxuries within budgets;
  prices from supply vs demand; spoilage; shortages and gluts; services; prosperity;
  monthly population change and people switching trades; village level can grow or shrink.
- **Trader ships** arrive every 1–3 weeks, buy surplus and sell imports at outside-world prices.
- **Screens:** Village map (districts, locations, open/closed by the hour), Ledger
  (population, classes and needs, services, work), Market (prices, 30-day trends, stock,
  trader), News (everything that happened).
- **Debug panel:** skip 7/30/120 days, bring a trader, force a storm, state check.
- Old v0.0.1 test saves can't be loaded (a clear message says so).
- Tested: typecheck, 16 unit tests, 3-year soak across 16 villages, headless-Chrome
  click-through of every screen.

## Design set v2 — 2026-12-17 (docs only, no code change)
- Full game design for Phase 1 (the village) in `docs/design/`: 17 files merged from Zohaib's notes, voice notes and two answer rounds.
- Zohaib's original notes and voice notes saved in `docs/design/sources/`; old Obsidian notes archived.
- Roadmap rewritten into Milestones 1–8 for the village phase.

## v0.0.1 — 2026-11-18
- Project skeleton: build into a single playable file, saving/loading, export/import saves,
  on-screen error reporting, debug panel, automated tests.
- Placeholder: home village with a day counter.
