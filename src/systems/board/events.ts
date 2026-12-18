import { resolveSalvagers } from "../sea/shipwright";
import { resolveMilitia } from "../crime/crime";
import { resolveLandNotice } from "../building/base";
import { resolveBondage, resolveCollectors } from "../money/bank";
import { FAUNA } from "../../data/fauna";
// Story events (design 12 §3): opening hooks in the first days, fixed beats, randomly scheduled
// events, wandering visitors with quest lines, a mandatory raid. Each has choices.
import { JOBS, type JobId } from "../../data/jobs";
import { LOCATIONS } from "../../data/locations";
import { type GearId } from "../../data/gear";
import { SITES } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { addLog } from "../simulation";
import { gainStyleXp } from "../combat/gear";
import { startFightWith } from "../combat/fight";
import { npcFoe } from "../growth/mentors";
import { ageOf, fullName } from "../people/generate";
import { deed, living, npcById } from "../people/gossip";
import { changeCloseness, jobName } from "../people/talk";
import { trainSkill } from "../player/progress";
import { remember } from "../player/health";
import { hire, hireBlocker, villageJobs } from "../player/work";
import { makeGroup } from "../island/groups";
import { discover } from "../island/travel";
import { held, MAX_HELD, postContract, today } from "./contracts";
import { addDeed, ensureRival, itemName, loseItem, newItem } from "./deeds";
import type { Contract, StoryChoice, StoryEvent } from "./types";

export function pushStory(state: GameState, key: string, title: string, text: string, choices: StoryChoice[], npc?: number): void {
  push(state, key, title, text, choices, npc);
}

function push(state: GameState, key: string, title: string, text: string, choices: StoryChoice[], npc?: number): void {
  const b = state.board;
  b.events.push({ id: b.nextId++, key, title, text, choices, t: state.time, ...(npc !== undefined ? { npc } : {}) });
}

const OK: StoryChoice[] = [{ id: "ok", label: "OK" }];

// ---------- When things happen ----------
const OPENING: [number, string][] = [[1, "firstJob"], [2, "bully"], [3, "mentor"], [4, "stranger"], [6, "lostChild"], [8, "curio"]];
const FIXED: [number, string][] = [[18, "firstFestival"], [30, "raidWarning"], [34, "raid"]];

export function eventsDaily(state: GameState, rng: Rng): void {
  const p = state.player;
  const b = state.board;
  if (!p || p.dead) return;
  const life = p.stats.daysAlive;
  if (!b.done.includes("opening")) {
    for (const [d, key] of OPENING) if (life >= d && !b.done.includes(key)) { b.done.push(key); fire(state, rng, key); break; }
    if (OPENING.every(([, k]) => b.done.includes(k))) b.done.push("opening");
  }
  for (const [d, key] of FIXED) if (life >= d && !b.done.includes(key)) { b.done.push(key); fire(state, rng, key); }
  const key = b.schedule[String(today(state))];
  if (key && !b.done.includes(`random:${today(state)}`)) { b.done.push(`random:${today(state)}`); fire(state, rng, key); }
  // Visitors leave.
  b.visitors = b.visitors.filter((v) => v.leaves > today(state));
}

export function fire(state: GameState, rng: Rng, key: string): void {
  const p = state.player!;
  const day = today(state);
  switch (key) {
    case "firstJob": {
      const jobs = villageJobs(state).filter((j) => !hireBlocker(state, p, j) && !p.jobs[j]);
      if (!jobs.length) return;
      const j = rng.pick(jobs);
      const def = JOBS[j];
      const boss = living(state).find((n) => n.profession === def.profession && ageOf(n, day) >= 20);
      const who = boss ? `${fullName(boss)}, the ${jobName(boss)},` : "A foreman";
      push(state, "firstJob", "Work, if you want it", `${who} stops you in the lane. "You're the ${p.background === "orphan" ? "street kid" : "young one"} everyone's been talking about. I need hands at the ${LOCATIONS[def.location].name.toLowerCase()}: ${def.name.toLowerCase()}, starting ${def.shiftStart}:00 every day. Interested?"`,
        [{ id: `hire:${j}`, label: "Take the job", detail: `${def.shiftHours}-hour shifts, about ${def.pay[0]} b a shift.` }, { id: "no", label: "Not now" }], boss?.id);
      return;
    }
    case "bully": {
      const r = ensureRival(state);
      if (!r) return;
      r.player.met = true;
      push(state, "bully", "Trouble in the lane", `${fullName(r)} and two friends block your way. ${r.first} is older, bigger, and enjoying this. "Toll road, kid. Five coins, or you go through me."`,
        [{ id: "pay", label: "Pay 5 b", detail: "Keep your teeth." }, { id: "fight", label: "Go through them", detail: `A fistfight. ${r.first} is stronger than you.` }, { id: "mouth", label: "Mouth off", detail: "Say something you'll be remembered for." }, { id: "walk", label: "Walk around", detail: "They shove you as you pass." }], r.id);
      return;
    }
    case "mentor": {
      const attrs = p.attributes;
      const physical = attrs.strength.level + attrs.endurance.level + attrs.agility.level >= attrs.intelligence.level * 3;
      const roles = physical ? ["militiaCaptain", "headWoodcutter"] : ["teacher", "doctor", "shrineKeeper"];
      let m = roles.map((r) => state.people.roles[r as keyof typeof state.people.roles]).map((id) => (id !== undefined ? npcById(state, id) : undefined)).find((n) => n && n.alive && !n.gone);
      if (!m) m = living(state).find((n) => n.profession === (physical ? "hunter" : "clergy")) ?? living(state).find((n) => ageOf(n, day) > 40);
      if (!m) return;
      push(state, "mentor", "Someone's watching you", `${fullName(m)}, the ${jobName(m)}, has been watching you for days. "You've got something. Most kids your age don't. Come by at dawn tomorrow and I'll show you a few things. Don't make me regret it."`,
        [{ id: "yes", label: "Go at dawn", detail: physical ? "Learn to fight properly." : "Learn something useful." }, { id: "no", label: "Don't bother" }], m.id);
      return;
    }
    case "stranger": {
      const name = rng.pick(["Garr", "Old Bastian", "Morrow"]);
      state.board.visitors.push({ key: "marine", name, arrived: day, leaves: day + 40, step: 0 });
      push(state, "strangerArrives", "A stranger at the tavern", `A one-armed old man in a faded Marine coat has taken the corner table at ${state.village.tavernName}. People say he's looking for something. You could find him there.`, OK);
      return;
    }
    case "lostChild": {
      const parents = living(state).filter((n) => ageOf(n, day) >= 28 && ageOf(n, day) <= 50 && n.household !== 0);
      if (!parents.length) return;
      const parent = rng.pick(parents);
      const child = rng.pick(["Pip", "Lina", "Tam", "Mo", "Rosie", "Bram"]);
      const c = findContract(state, rng, parent.id, fullName(parent), child);
      if (!c) return;
      postContract(state, c);
      push(state, "lostChild", "A child is missing", `${fullName(parent)} is going door to door, white as chalk. Little ${child} went to pick berries at the forest edge yesterday and didn't come back. "Please. Anyone."`,
        [{ id: `take:${c.id}`, label: "I'll find them", detail: "Out on the island. Hurry: the nights are cold." }, { id: "no", label: "Leave it to the grown-ups" }], parent.id);
      return;
    }
    case "curio": {
      push(state, "curio", "A bottle with a map in it", `A trader's boy is showing off a sealed bottle at the harbour. There's a drawing inside: the coast of this island, and a cross. "Forty coins," he says. "Or it goes to the auction."`,
        [{ id: "buy", label: "Buy it (40 b)", detail: p.money >= 40 ? "Open it later." : "You can't afford it." }, { id: "no", label: "Let it go to the auction" }]);
      return;
    }
    case "firstFestival": {
      const pol = state.people.policy;
      if (pol.festivalDay < day) pol.festivalDay = day + 4;
      push(state, "festival", "The spring festival", `Lanterns are going up across the square. The ${state.people.roles.shrineKeeper !== undefined ? "shrine keeper" : "mayor"} has announced the festival in ${pol.festivalDay - day} days: music, dancing, food on sticks, and the year's first boat race.`, OK);
      return;
    }
    case "raidWarning": {
      if (!state.island.sites.some((s) => s.kind === "banditCamp")) return;
      push(state, "raidWarning", "A warning from the woods", "A woodcutter runs into the square, out of breath: he saw a bandit crew sharpening blades and counting farms. \"They'll hit the fields within the week. At night.\"",
        [{ id: "tell", label: "Run and tell the militia", detail: "They'll be ready." }, { id: "ok", label: "Keep your head down" }]);
      return;
    }
    case "raid": {
      if (!state.island.sites.some((s) => s.kind === "banditCamp")) return;
      const warned = state.board.done.includes("warnedMilitia");
      push(state, "raid", "Bandits raid the farms!", `Shouting in the night, torches in the fields. Bandits are raiding the farms${warned ? ", and the militia is already out to meet them" : ""}. Everyone's choosing: fight, hide, or run for help.`,
        [{ id: "defend", label: "Help defend the farms", detail: warned ? "You fight beside the militia." : "You and whoever's brave enough." }, { id: "alarm", label: "Raise the alarm", detail: "Run through the lanes banging on doors." }, { id: "hide", label: "Hide at home", detail: "Not your fight." }]);
      return;
    }
    case "shipwreck": {
      const wreck = state.island.sites.find((s) => s.kind === "wreck");
      if (!wreck) return;
      state.island.lastStorm = day;
      const item = newItem(state, rng.pick(["brassSpyglass", "carvedIdol", "silverCompass"] as GearId[]), 0.9 + rng.next() * 0.2);
      loseItem(state, rng, item, null, "a drowned merchant captain", { kind: "site", id: wreck.id }, `Lost when a merchant ship broke up on the shoals.${wreck.known ? "" : " Somewhere off the cliffs."}`);
      push(state, "shipwreck", "A ship on the rocks", `A merchant ship broke up on the shoals in the night. Nobody survived. By morning, half the village is down at the shore watching the wreckage. The rest is still out there${wreck.known ? ", on the old wreck site" : ""}, waiting for low tide.`, OK);
      return;
    }
    case "fever": {
      const sick = living(state).filter((n) => !n.sick).slice(0, 40);
      for (let i = 0; i < 5 && sick.length; i++) { const n = sick.splice(rng.int(0, sick.length - 1), 1)[0]!; n.sick = rng.int(4, 9); }
      const doc = state.people.roles.doctor;
      const c: Contract = {
        id: state.board.nextId++, kind: "gather", title: "Urgent: medicine for the fever", text: "Fever's spreading in the lanes. Bring medicine (or bitterroot from the herb glade).",
        poster: doc ?? null, posterName: doc !== undefined ? fullName(npcById(state, doc)!) : "The shrine", tier: 2, pay: 70, deadline: day + 8, status: "open", haggled: false, posted: day, progress: 0, need: 4, good: "medicine", qty: 4,
      };
      postContract(state, c);
      push(state, "fever", "Fever in the lanes", "A fever is going round. Five houses have someone in bed, and the clinic is out of medicine. A notice for it is already on the board.", OK);
      return;
    }
    case "famousVisitor": {
      const name = rng.pick(["Hook-Hand Vesna", "Darro the Quiet", "Iron Tilda"]);
      state.board.visitors.push({ key: "bountyHunter", name, arrived: day, leaves: day + 3, step: 0 });
      addDeed(state, { who: name, whoId: null, what: "passed through with a bounty in a sack", tier: 5, where: "the harbour", kind: "battle" });
      push(state, "famous", "A famous visitor", `${name}, a bounty hunter whose name is in the newspapers, has taken a room at ${state.village.tavernName} for a few nights. Everyone pretends not to stare.`, OK);
      return;
    }
    case "strangeTrader": {
      const item = newItem(state, "carvedIdol", 1);
      state.board.lots.push({ id: state.board.nextId++, item: { kind: "gear", item }, seller: null, sellerName: "A foreign trader", start: 120, value: 300 });
      push(state, "strangeTrader", "A strange trader", "A trader with tattoos up both arms sold a black wooden idol to the auction master and left on the next tide without explaining where it came from. It goes under the hammer on market day.", OK);
      return;
    }
    case "wanderingSmith": {
      state.board.visitors.push({ key: "smith", name: "Old Haldis", arrived: day, leaves: day + 7, step: 0 });
      const item = newItem(state, "fineCutlass", 1, "Haldis's cutlass");
      state.board.listings.push({ id: state.board.nextId++, item: { kind: "gear", item }, seller: null, sellerName: "Old Haldis, a wandering smith", price: 380, until: day + 7 });
      push(state, "smith", "A wandering smith", "Old Haldis, a travelling smith, has set up a grindstone by the square for a week. She'll sharpen any blade for 10 b, and one of her own cutlasses is on the listing board.", OK);
      return;
    }
    case "oldSailor": {
      state.board.visitors.push({ key: "sailor", name: "Ned Saltash", arrived: day, leaves: day + 10, step: 0 });
      push(state, "sailor", "An old sailor's stories", `An old sailor, Ned Saltash, is drinking away his last coins at ${state.village.tavernName}. He says he knows where things are hidden on this island. He says a lot of things.`, OK);
      return;
    }
  }
}

function findContract(state: GameState, rng: Rng, poster: number, posterName: string, child: string): Contract | null {
  const is = state.island;
  const cands: { x: number; y: number }[] = [];
  for (let y = 0; y < is.h; y++) for (let x = 0; x < is.w; x++) {
    const t = is.tiles[y * is.w + x];
    if ((t === "e" || t === "d") && Math.hypot(x - is.vx, y - is.vy) > 6 && Math.hypot(x - is.vx, y - is.vy) < 13) cands.push({ x, y });
  }
  if (!cands.length) return null;
  const tile = rng.pick(cands);
  const day = today(state);
  return {
    id: state.board.nextId++, kind: "find", title: `Find little ${child}`, text: `${child} went into the woods and didn't come back. Somewhere past the fields, at the forest edge or beyond.`,
    poster, posterName, tier: 2, pay: 40, deadline: day + 6, status: "open", haggled: false, posted: day, progress: 0, need: 1, tile, doom: day + 3,
  };
}

// ---------- Choices ----------
export function resolveStory(state: GameState, rng: Rng, eventId: number, choice: string): string[] {
  const b = state.board;
  const ev = b.events.find((e) => e.id === eventId);
  if (!ev) return [];
  b.events = b.events.filter((e) => e.id !== eventId);
  const p = state.player!;
  const npc = ev.npc !== undefined ? npcById(state, ev.npc) : undefined;
  const out: string[] = [];
  if (choice.startsWith("hire:")) {
    const j = choice.slice(5) as JobId;
    out.push(hire(state, p, j));
    if (npc) changeCloseness(npc, 4);
    return out;
  }
  if (choice.startsWith("take:")) {
    const id = Number(choice.slice(5));
    const c = b.contracts.find((x) => x.id === id);
    if (c && held(state).length < MAX_HELD) {
      c.status = "accepted";
      out.push(`You promise to look. ${c.text}`);
      if (npc) changeCloseness(npc, 5);
    } else out.push(`You can't take on more work (${MAX_HELD} at a time). The notice is on the board.`);
    return out;
  }
  if (ev.key.startsWith("landNotice:")) return resolveLandNotice(state, Number(ev.key.slice(11)), choice);
  if (ev.key.startsWith("militia:")) return resolveMilitia(state, rng, ev.key, choice);
  switch (ev.key) {
    case "collectors": return resolveCollectors(state, rng, choice);
    case "bondage": return resolveBondage(state, rng, choice);
    case "salvagers": return resolveSalvagers(state, rng, choice);
    case "bully":
      if (!npc) return out;
      if (choice === "pay") { const t = Math.min(5, Math.floor(p.money)); p.money -= t; p.needs.stress = Math.min(100, p.needs.stress + 6); out.push(`You hand over ${t} b. They laugh all the way down the lane.`); remember(p, `Paid ${npc.first} to leave you alone`); }
      if (choice === "fight") {
        p.fight = startFightWith(p, "bully", 1, null, { spar: { npc: npc.id, why: "bully" } }, { name: npc.first, maxHp: 30 + npc.attributes.toughness, att: 18 + npc.attributes.agility, def: 15 + npc.attributes.agility * 0.6, power: 2 + npc.attributes.strength / 8 });
        out.push(`${npc.first} cracks their knuckles.`);
      }
      if (choice === "mouth") { deed(state, "rude", 1.5, [npc.id, ...npc.ties.map((t) => t.id).slice(0, 3)], npc); changeCloseness(npc, -12); out.push(`You say something about ${npc.first}'s mother. The friends howl. ${npc.first} goes red, but they let you pass. This isn't over.`); }
      if (choice === "walk") { p.health.parts.chest -= 2; p.needs.stress = Math.min(100, p.needs.stress + 4); out.push("They shove you into the wall as you pass. Nothing broken. Just your pride."); }
      return out;
    case "mentor":
      if (!npc) return out;
      if (choice === "yes") {
        changeCloseness(npc, 12);
        npc.player.met = true;
        const fighter = npc.profession === "guard" || npc.profession === "woodcutter" || npc.profession === "hunter";
        if (fighter) { gainStyleXp(p, "brawler", 80); trainSkill(p, "dodge", 4, state.time, 30); out.push(`At dawn ${npc.first} has you running, falling and getting up until you can't. "Again." You learn more in a morning than in a month. (+Brawler XP, Dodge)`); }
        else { trainSkill(p, "literacy", 6, state.time, 40); trainSkill(p, "medicine", 3, state.time, 30); out.push(`${npc.first} sits you down with a book and doesn't let you up until noon. Your head hurts. Good. (+Literacy, Medicine)`); }
        p.needs.energy = Math.max(5, p.needs.energy - 25);
      } else { changeCloseness(npc, -3); out.push(`${npc.first} shrugs. "Your loss."`); }
      return out;
    case "curio":
      if (choice === "buy" && p.money >= 40) {
        p.money -= 40;
        const item = newItem(state, "bottledMap", 1);
        p.combat.gear.push(item);
        out.push("You buy the bottle. Open it from the Character tab when you're ready.");
      } else {
        b.lots.push({ id: b.nextId++, item: { kind: "gear", item: newItem(state, "bottledMap", 1) }, seller: null, sellerName: "A trader's boy", start: 25, value: 60 });
        out.push("It'll be in the next auction.");
      }
      return out;
    case "raidWarning":
      if (choice === "tell") {
        b.done.push("warnedMilitia");
        const cap = state.people.roles.militiaCaptain;
        const n = cap !== undefined ? npcById(state, cap) : undefined;
        if (n) changeCloseness(n, 8);
        deed(state, "kind", 2, n ? [n.id] : []);
        out.push(n ? `${n.first} listens, then starts shouting orders. "Good. Very good."` : "Nobody's in charge of the militia, but people listen.");
      }
      return out;
    case "raid": {
      const warned = b.done.includes("warnedMilitia");
      if (choice === "defend") {
        p.fight = startFightWith(p, FAUNA[state.village.area].bandits, warned ? 1 : 2, null, { village: "raid" });
        out.push("You grab what you can and run toward the torches.");
        return out;
      }
      const loss = choice === "alarm" ? (warned ? 0.05 : 0.15) : warned ? 0.1 : 0.3;
      raidLosses(state, loss);
      if (choice === "alarm") { deed(state, "kind", 2, living(state).slice(0, 8).map((n) => n.id)); out.push(`You run the lanes shouting until your voice breaks. Doors open; people come out with clubs. The bandits take ${loss < 0.1 ? "little" : "some grain"} and run.`); }
      else { p.needs.stress = Math.min(100, p.needs.stress + 10); out.push(`You hide while the fields burn. In the morning, ${Math.round(loss * 100)}% of the grain and vegetables are gone.`); }
      addDeed(state, { who: "Forest bandits", whoId: null, what: "raided the farms", tier: 3, where: "the farms", kind: "enemy" });
      return out;
    }
    case "rivalChallenge":
      if (!npc) return out;
      if (choice === "spar") {
        p.fight = startFightWith(p, "villager", 1, null, { spar: { npc: npc.id, why: "rival" } }, npcFoe(npc));
        out.push(`A crowd forms. ${npc.first} raises their fists.`);
      } else { deed(state, "lazy", 1, [npc.id, ...npc.ties.map((t) => t.id).slice(0, 4)]); out.push(`"Coward," ${npc.first} calls after you, loud enough for the whole square.`); }
      return out;
    case "marineQuest":
      if (choice === "help" && npc === undefined) return startMarineQuest(state, rng);
      return ["He nods slowly. \"Can't blame you.\""];
    case "sailorTale":
      if (choice === "pay") {
        if (p.money < 20) return ["You don't have 20 b."];
        p.money -= 20;
        const hidden = state.island.sites.filter((s) => !s.known && ["smugglerCove", "seaCave", "wreck", "herbGlade", "beeTrees"].includes(s.kind));
        if (hidden.length && rng.chance(0.7)) { const s = rng.pick(hidden); discover(state, s); return [`Ned leans in, breath like a barrel of rum. He describes a place: ${SITES[s.kind].name.toLowerCase()}. It's on your map now.`]; }
        return ["Ned tells you a long story about a sea king and a lighthouse. None of it is true. Your 20 b is gone."];
      }
      return [];
    case "sharpen":
      if (choice === "pay") {
        if (p.money < 10) return ["You don't have 10 b."];
        p.money -= 10;
        for (const g of p.combat.gear) g.edge = 100;
        return ["Haldis puts an edge on everything you carry. It sings."];
      }
      return [];
    case "bountyHunter":
      if (choice === "drink") {
        if (p.money < 5) return ["You can't afford a drink."];
        p.money -= 5;
        gainStyleXp(p, "swordsman", 40);
        gainStyleXp(p, "brawler", 40);
        return ["Over a drink, the hunter shows you how to watch someone's shoulders, not their hands. (+style XP)"];
      }
      return [];
  }
  return out;
}

function raidLosses(state: GameState, frac: number): void {
  for (const g of ["grain", "vegetables", "flour"] as const) state.village.goods[g].stock *= 1 - frac;
  state.village.coin *= 1 - frac * 0.2;
  addLog(state, "village", `Bandits raided the farms. About ${Math.round(frac * 100)}% of the food stores were lost.`);
}

/** After you win or lose the raid fight. */
export function raidResult(state: GameState, won: boolean): string[] {
  const warned = state.board.done.includes("warnedMilitia");
  if (won) {
    deed(state, "tough", 5, living(state).slice(0, 15).map((n) => n.id));
    deed(state, "kind", 3, living(state).slice(0, 15).map((n) => n.id));
    const pay = 40;
    state.player!.money += pay;
    state.village.coin = Math.max(0, state.village.coin - pay);
    raidLosses(state, warned ? 0.03 : 0.08);
    addDeed(state, { who: state.player!.name, whoId: -1, what: "drove off bandits raiding the farms", tier: 3, where: "the farms", kind: "battle" });
    return [`The bandits break and run for the trees. The mayor presses ${pay} b into your hand. People will talk about this.`];
  }
  raidLosses(state, warned ? 0.12 : 0.3);
  return ["The bandits take what they came for."];
}

// ---------- Visitors at the tavern ----------
export function visitorHere(state: GameState): { name: string; key: string; label: string } | null {
  const p = state.player;
  if (!p || p.map || p.location !== "tavern") return null;
  const v = state.board.visitors.find((x) => x.leaves > today(state));
  if (!v) return null;
  const label = v.key === "marine" ? (v.step === 0 ? `Talk to the old Marine (${v.name})` : `Check in with ${v.name}`) : v.key === "sailor" ? `Listen to ${v.name}` : v.key === "smith" ? `Visit ${v.name}'s grindstone` : `Approach ${v.name}`;
  return { name: v.name, key: v.key, label };
}

export function talkToVisitor(state: GameState): void {
  const v = state.board.visitors.find((x) => x.leaves > today(state));
  if (!v) return;
  if (v.key === "marine") {
    if (v.step === 0) {
      push(state, "marineQuest", v.name, `The old man looks at you for a long time. "Thirty years in the Marines. They gave me a medal for the arm I left at sea. Bandits took it off me on the road here. Took the coin too, but I don't care about the coin." He taps the table. "Get it back, and I'll make it worth your while."`,
        [{ id: "help", label: "I'll get it back", detail: "A personal quest: find the bandits who have it." }, { id: "no", label: "Sorry, old man" }]);
    } else {
      push(state, "marineCheck", v.name, `${v.name} raises his cup. "Any luck? They'll still have it. Bandits love shiny things."`, OK);
    }
  } else if (v.key === "sailor") {
    push(state, "sailorTale", v.name, `"Buy an old man a drink, and I'll tell you where things are hidden," says ${v.name}. "Twenty coins. Cheap, for a secret."`, [{ id: "pay", label: "Pay 20 b" }, { id: "no", label: "No thanks" }]);
  } else if (v.key === "smith") {
    push(state, "sharpen", v.name, `${v.name} works the grindstone with her foot. "Ten coins and I'll put an edge on everything you carry."`, [{ id: "pay", label: "Pay 10 b" }, { id: "no", label: "Not now" }]);
  } else {
    push(state, "bountyHunter", v.name, `${v.name} sits alone with a bottle, back to the wall. They notice you before you've taken two steps.`, [{ id: "drink", label: "Buy them a drink (5 b)" }, { id: "no", label: "Leave them be" }]);
  }
}

function startMarineQuest(state: GameState, rng: Rng): string[] {
  const v = state.board.visitors.find((x) => x.key === "marine");
  if (!v) return [];
  v.step = 1;
  const p = state.player!;
  const you = { x: state.island.vx, y: state.island.vy };
  const bandits = FAUNA[state.village.area].bandits;
  const g = makeGroup(state, rng, bandits, you);
  if (!g) return ["He sighs. \"Gone already, I suppose.\""];
  g.hp = g.hp.slice(0, 2);
  g.weapons = g.weapons.slice(0, 2);
  state.island.groups.push(g);
  const item = newItem(state, "marineMedal", 1, `${v.name}'s medal`);
  const lost = loseItem(state, rng, item, null, v.name, { kind: "group", id: g.id, creature: bandits }, "Carried by a bandit crew roaming the wilds.");
  const c: Contract = {
    id: state.board.nextId++, kind: "retrieve", title: `${v.name}'s medal`, text: "Get the old Marine's medal back from the bandit crew that took it.", poster: null, posterName: v.name,
    tier: 3, pay: 120, deadline: v.leaves, status: held(state).length < MAX_HELD ? "accepted" : "open", haggled: true, posted: today(state), progress: 0, need: 1, lostId: lost.id,
  };
  postContract(state, c);
  void p;
  return [`"Good." He grips your hand with the one he has left. "A crew of two, maybe three. They roam the woods. Be careful, kid."${c.status === "open" ? " (You already hold two contracts; this one is on the board.)" : ""}`];
}

/** Open the map in a bottle: it marks a hidden place (or nothing). */
export function openBottle(state: GameState, rng: Rng): string {
  const p = state.player!;
  const item = p.combat.gear.find((g) => g.id === "bottledMap");
  if (!item) return "You don't have it.";
  p.combat.gear = p.combat.gear.filter((g) => g.uid !== item.uid);
  const hidden = state.island.sites.filter((s) => !s.known && ["seaCave", "smugglerCove", "wreck", "herbGlade"].includes(s.kind));
  if (!hidden.length || rng.chance(0.25)) return "You break the wax. The paper inside is blank but for a child's drawing of a whale.";
  const s = rng.pick(hidden);
  // The cross is near, but not exactly on it.
  s.believedX = Math.max(0, Math.min(state.island.w - 1, s.x + rng.int(-1, 1)));
  s.believedY = Math.max(0, Math.min(state.island.h - 1, s.y + rng.int(-1, 1)));
  return `You break the wax. A rough map of the coast, and a cross near what must be a ${SITES[s.kind].name.toLowerCase()}. It's marked on your map with a "?".`;
}

export function pendingStory(state: GameState): StoryEvent | undefined {
  return state.board.events[0];
}

export function describeItem(id: GearId): string {
  return itemName({ uid: 0, id, quality: 1, edge: 100 });
}
