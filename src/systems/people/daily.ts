// The people's day (design 07 §2): money, mood, illness, friendships and quarrels,
// romance, growing up, new jobs, leaving the island, deaths, newcomers. Runs at midnight.
import { CLASS_INFO } from "../../data/classes";
import { FAMILY_NAMES, FEMALE_NAMES, GIFTABLE, type GoalId, GOALS, MALE_NAMES, ROLES, type RoleId } from "../../data/people";
import { PERSONALITY_IDS } from "../../data/personalities";
import { PROFESSIONS, PROFESSION_IDS, type ProfessionDef, type ProfessionId } from "../../data/professions";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { DAYS_PER_SEASON, DAYS_PER_YEAR, seasonOfDay } from "../../core/time";
import { incomeMultiplier } from "../economy";
import { addLog } from "../simulation";
import { ageOf, fixGoalTargets, fullName, makeAttributes, PROF_SKILLS, roleAvailable, tie, willingnessOf } from "./generate";
import { addGossip, living, npcById, spreadGossip, tasteGossip } from "./gossip";
import { leadersMonthly, pickSuccessor } from "./leaders";
import { whereIs } from "./schedule";
import { questsDaily } from "./talk";
import type { Npc } from "./types";

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function peopleDay(state: GameState, rng: Rng, day: number, quiet = false): void {
  const pp = state.people;
  if (!pp || pp.npcs.length === 0) return;
  const v = state.village;
  const log = (text: string) => { if (!quiet) addLog(state, "people", text); };
  const season = seasonOfDay(day);
  const inc = incomeMultiplier(v) * (1 - pp.policy.tax);
  const foodSat = v.needSatisfaction.food;

  for (const n of living(state)) {
    const age = ageOf(n, day);
    // Reset daily counters with you.
    if (n.player.lastTalkDay !== day) { n.player.talksToday = 0; n.player.giftsToday = 0; }

    // ---- money ----
    if (n.profession && age >= 15) {
      const pay = CLASS_INFO[n.cls].income * 1.6 * inc * (pp.policy.guildPay[n.profession] ?? 1);
      const striking = (pp.policy.strikes[n.profession] ?? -1) > day;
      n.money += striking ? 0 : pay;
    }
    const spendRate = n.personality === "greedy" || n.personality === "cautious" ? 0.85 : n.personality === "reckless" || n.personality === "generous" ? 1.05 : 0.95;
    const living_cost = CLASS_INFO[n.cls].income * (age < 15 ? 0.1 : 1.2) * spendRate * (0.9 + rng.next() * 0.2);
    n.money = Math.max(0, Math.round((n.money - living_cost) * 100) / 100);

    // ---- mood ----
    const fed = foodSat[n.cls];
    let target = 30 + 40 * fed + (v.prosperity - 50) * 0.3;
    if (n.money < 5 && age >= 18) target -= 15;
    if (n.sick || n.injured) target -= 15;
    if (pp.policy.tax > 0.12) target -= (pp.policy.tax - 0.12) * 150;
    if (pp.policy.curfewUntil > day) target -= n.personality === "freespirit" || n.personality === "reckless" ? 12 : 4;
    if (pp.policy.festivalDay === day) target += 20;
    const friends = n.ties.filter((t) => t.score > 30).length;
    target += Math.min(10, friends * 3);
    if (n.personality === "cheerful") target += 10;
    if (n.personality === "brooding") target -= 8;
    n.mood = clamp(n.mood + (target - n.mood) * 0.25, 0, 100);

    // ---- illness and accidents ----
    if (n.sick > 0) n.sick--;
    else {
      let chance = 0.0025 * (season === "Winter" ? 2 : 1) * (fed < 0.6 ? 2 : 1) * (age > 60 ? 2 : 1);
      if (v.features.clinic) chance *= 0.8;
      if (rng.chance(chance)) {
        n.sick = rng.int(3, 10);
        addGossip(state, { about: n.id, text: `${fullName(n)} is sick in bed.`, witnesses: householdOf(state, n), heat: 0.5 });
        if (age > 65 && rng.chance(v.features.clinic ? 0.08 : 0.15)) { die(state, rng, n, day, "died after a short illness", log); continue; }
      }
    }
    if (n.injured > 0) n.injured--;
    else if (n.profession && age >= 15 && rng.chance(DANGER[n.profession] ?? 0.0004)) {
      n.injured = rng.int(3, 14);
      addGossip(state, { about: n.id, text: `${fullName(n)} got hurt at work. ${n.injured > 9 ? "Badly." : "Nothing too bad."}`, witnesses: householdOf(state, n), heat: 0.7 });
    }
    // Old age.
    if (age >= 70 && rng.chance(0.0004 * (age - 66))) { die(state, rng, n, day, "passed away in their sleep", log); continue; }

    // ---- ties ----
    for (const t of n.ties) {
      if (t.kind === "rival") t.score = clamp(t.score + (n.personality === "forgiving" ? 0.15 : n.personality === "vengeful" ? -0.05 : 0.03), -100, 100);
      else if (t.kind === "friend") t.score = clamp(t.score + (rng.next() - 0.52) * 0.6, -100, 100);
    }
    // Ties that went sour become rivalries; rivalries that faded become nothing.
    for (const t of n.ties) {
      if (t.kind === "friend" && t.score < -10) t.kind = "rival";
      if (t.kind === "rival" && t.score > -5 && n.goal !== "revenge") t.kind = "friend";
    }
    // Quarrels, new friends: with people at the same places.
    if (rng.chance(0.012)) socialEvent(state, rng, n);
    // Some people share what they know about the people close to them.
    if (rng.chance(0.02 * (n.personality === "gregarious" || n.personality === "cunning" ? 2 : 1))) {
      const close = n.ties.filter((t) => t.kind !== "rival");
      if (close.length) {
        const about = npcById(state, rng.pick(close).id);
        if (about && about.alive && !about.gone) tasteGossip(state, rng, n, about);
      }
    }
    // Skills grow a little with work.
    if (n.profession && age >= 15) {
      const main = PROF_SKILLS[n.profession]?.[0];
      if (main) n.skills[main] = Math.min(90, (n.skills[main] ?? 0) + 0.02);
    }
    // ---- growing up ----
    if ((day - n.born) % 120 === 0) {
      if (age === 15 && !n.profession) startWork(state, rng, n, log);
    }
    // ---- leaving on a trader ----
    if (state.world.trader && (n.goal === "leave" || n.goal === "sea") && age >= 17 && n.money > 150 && rng.chance(0.01) && n.household !== 0) {
      leave(state, rng, n, day, `left the island on the ${state.world.trader.ship}`, log);
      continue;
    }
  }

  // Jobs that vanished (labour moved) → people find new ones.
  for (const n of living(state)) {
    if (n.profession && (v.workers[n.profession] ?? 0) === 0) {
      const old = n.profession;
      n.profession = pickJob(state, rng);
      log(`${fullName(n)} stopped working as a ${PROFESSIONS[old].name.toLowerCase()}${n.profession ? ` and is now a ${PROFESSIONS[n.profession].name.toLowerCase()}` : ""}.`);
    }
  }

  // Roles left empty get filled.
  for (const r of Object.keys(ROLES) as RoleId[]) {
    if (pp.roles[r] === undefined && roleAvailable(v, r)) {
      const s = pickSuccessor(state, r);
      if (s) {
        s.role = r;
        pp.roles[r] = s.id;
        const text = `${fullName(s)} is the new ${ROLES[r].name.toLowerCase()}.`;
        log(text);
        if (!quiet) pp.events.push({ title: `A new ${ROLES[r].name.toLowerCase()}`, text, t: state.time });
      }
    }
  }

  spreadGossip(state, rng);
  questsDaily(state, rng, day);

  // Romance among adults: sweethearts may marry.
  for (const n of living(state)) {
    const sw = n.ties.find((t) => t.kind === "sweetheart" && t.score > 75);
    if (!sw || n.id > sw.id || !rng.chance(0.004)) continue;
    const o = npcById(state, sw.id);
    if (!o || !o.alive || o.gone) continue;
    tie(n, o, "spouse", Math.min(100, sw.score + 5));
    o.household = n.household;
    o.home = n.home;
    if (n.goal === "love") n.goal = "family";
    if (o.goal === "love") o.goal = "family";
    log(`${fullName(n)} and ${fullName(o)} got married. Half the village was there.`);
    if (!quiet) pp.events.push({ title: "A wedding", text: `${fullName(n)} and ${fullName(o)} were married today at the shrine. There was dancing until the lanterns burned out.`, t: state.time });
  }

  // Monthly: people in charge act, newcomers arrive.
  if ((day + 1) % DAYS_PER_SEASON === 0) {
    leadersMonthly(state, rng, day, quiet);
    const alive = living(state).length;
    const want = Math.max(40, Math.min(80, Math.round(40 + v.population / 20)));
    if (alive < want && rng.chance(0.6)) newcomer(state, rng, day, log);
  }
}

const DANGER: Partial<Record<ProfessionId, number>> = {
  fisher: 0.002, dockhand: 0.0018, woodcutter: 0.0025, labourer: 0.0015, smith: 0.001, guard: 0.0012, hunter: 0.002, sailor: 0.0015, marine: 0.001,
};

function householdOf(state: GameState, n: Npc): number[] {
  return living(state).filter((o) => o.household === n.household).map((o) => o.id);
}

function socialEvent(state: GameState, rng: Rng, n: Npc): void {
  // Someone they bump into today.
  const t = state.time - (state.time % 1440) - 1440 + 18 * 60;
  const here = whereIs(state, n, t)?.at;
  const others = living(state).filter((o) => o.id !== n.id && whereIs(state, o, t)?.at === here);
  if (!others.length) return;
  const o = rng.pick(others);
  const existing = n.ties.find((x) => x.id === o.id);
  const prickly = ["hotheaded", "proud", "vengeful", "ruthless", "suspicious"].includes(n.personality);
  if (prickly && rng.chance(0.5)) {
    const score = (existing?.score ?? 0) - rng.int(15, 35);
    if (existing) existing.score = Math.max(-100, score);
    else tie(n, o, "rival", Math.max(-100, score));
    const back = o.ties.find((x) => x.id === n.id);
    if (back) back.score = Math.max(-100, back.score - rng.int(10, 30));
    addGossip(state, { about: n.id, text: `${fullName(n)} and ${fullName(o)} had a shouting match ${here === "tavern" ? "at the tavern" : "in public"}.`, witnesses: [n.id, o.id, ...others.slice(0, 3).map((x) => x.id)], heat: 1 });
  } else if (!existing && n.ties.length < 12 && Math.abs(n.born - o.born) < 15 * 120) {
    tie(n, o, "friend", rng.int(20, 40));
  } else if (existing && existing.kind !== "rival") {
    existing.score = Math.min(100, existing.score + rng.int(2, 6));
  }
}

function pickJob(state: GameState, rng: Rng): ProfessionId | null {
  const v = state.village;
  const opts = PROFESSION_IDS.filter((p) => (v.workers[p] ?? 0) > 2 && (PROFESSIONS[p] as ProfessionDef).cls !== "wealthy");
  return opts.length ? rng.pick(opts) : null;
}

function startWork(state: GameState, rng: Rng, n: Npc, log: (t: string) => void): void {
  const parents = n.ties.filter((t) => t.kind === "parent").map((t) => npcById(state, t.id)).filter((x): x is Npc => !!x);
  const pj = parents.find((p) => p.profession && (state.village.workers[p.profession] ?? 0) > 0)?.profession;
  n.profession = pj && rng.chance(0.6) ? pj : pickJob(state, rng);
  if (n.profession) log(`${fullName(n)} turned 15 and started work as an apprentice ${PROFESSIONS[n.profession].name.toLowerCase()}.`);
}

function clearRole(state: GameState, n: Npc): void {
  if (n.role) {
    delete state.people.roles[n.role];
    n.role = null;
  }
}

function die(state: GameState, rng: Rng, n: Npc, day: number, how: string, log: (t: string) => void): void {
  n.alive = false;
  n.gone = { day, why: how };
  const role = n.role;
  clearRole(state, n);
  state.village.population = Math.max(60, state.village.population - 1);
  log(`${fullName(n)} ${how}, aged ${ageOf(n, day)}.${role ? ` The village needs a new ${ROLES[role].name.toLowerCase()}.` : ""}`);
  for (const t of n.ties) {
    const o = npcById(state, t.id);
    if (o && t.score > 30) o.mood = Math.max(0, o.mood - 25);
  }
  if (n.player.met && n.player.closeness > 25) state.people.events.push({ title: "A death in the village", text: `${fullName(n)} ${how}. You knew them.`, t: state.time });
  removeTiesTo(state, rng, n.id);
}

function leave(state: GameState, rng: Rng, n: Npc, day: number, how: string, log: (t: string) => void): void {
  n.gone = { day, why: how };
  clearRole(state, n);
  state.village.population = Math.max(60, state.village.population - 1);
  log(`${fullName(n)} ${how}.`);
  if (n.player.met && n.player.closeness > 25) state.people.events.push({ title: "Gone", text: `${fullName(n)} ${how}. They said to tell you goodbye.`, t: state.time });
  removeTiesTo(state, rng, n.id);
}

/** Dead or departed people keep their own ties (history) but others stop pointing at them. */
function removeTiesTo(state: GameState, rng: Rng, id: number): void {
  for (const o of state.people.npcs) {
    if (o.id === id) continue;
    o.ties = o.ties.filter((t) => t.id !== id);
  }
  const gone = npcById(state, id);
  if (gone) gone.ties = [];
  for (const o of living(state)) fixGoalTargets({ rng, people: state.people }, o);
}

function newcomer(state: GameState, rng: Rng, day: number, log: (t: string) => void): void {
  const prof = pickJob(state, rng);
  const cls = prof ? (PROFESSIONS[prof] as ProfessionDef).cls : "poor";
  const hh = Math.max(0, ...state.people.npcs.map((n) => n.household)) + 1;
  const n = makeNewcomer(state, rng, day, prof, cls, hh);
  state.people.npcs.push(n);
  log(`A newcomer, ${fullName(n)}, has settled in the village${prof ? ` to work as a ${PROFESSIONS[prof].name.toLowerCase()}` : ""}.`);
  addGossip(state, { about: n.id, text: `There's a new face in the village: ${fullName(n)}. Nobody knows where they came from.`, witnesses: living(state).slice(0, 3).map((x) => x.id), heat: 1 });
}


function makeNewcomer(state: GameState, rng: Rng, day: number, prof: ProfessionId | null, cls: Npc["cls"], hh: number): Npc {
  const sex = rng.chance(0.5) ? "m" : "f";
  const age = rng.int(18, 45);
  const goals = Object.keys(GOALS) as GoalId[];
  const n: Npc = {
    id: state.people.nextId++,
    first: rng.pick(sex === "m" ? MALE_NAMES : FEMALE_NAMES), family: rng.pick(FAMILY_NAMES), sex,
    born: day - Math.round(age * DAYS_PER_YEAR),
    household: hh, home: cls === "poor" ? "backAlleys" : "lanes", profession: prof, role: null, cls,
    personality: rng.pick(PERSONALITY_IDS), minor: [],
    attributes: makeAttributes(rng, age, prof),
    skills: Object.fromEntries((prof ? PROF_SKILLS[prof] ?? [] : []).map((k, i) => [k, Math.round((12 + (age - 18)) * (1 - i * 0.2))])),
    haunts: ["tavern", "harbour", "square"].filter((l) => state.village.locations.includes(l as never)).slice(0, 2) as Npc["haunts"],
    likes: [rng.pick(GIFTABLE)], dislikes: [], goal: rng.pick(goals.filter((g) => g !== "love" && g !== "revenge")), willingness: "indifferent",
    money: rng.int(20, 120), mood: 55, sick: 0, injured: 0, ties: [],
    player: { closeness: 0, met: false, lastTalkDay: -1, talksToday: 0, giftsToday: 0, known: [], quest: null, recentLines: [], memories: [] },
    alive: true, gone: null,
  };
  const second = GIFTABLE.filter((g) => !n.likes.includes(g));
  n.likes.push(rng.pick(second));
  n.dislikes = [rng.pick(second.filter((g) => !n.likes.includes(g)))];
  if (age < 18) n.likes = n.likes.map((g) => (g === "rum" || g === "ale" ? "honey" : g));
  n.willingness = willingnessOf(n, rng);
  return n;
}
