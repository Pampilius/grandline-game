// Generates the village's interactable people (design 07 §1): households, families,
// people in charge, personalities, goals, tastes, friendships and rivalries.
import { maxMoveTier, type MoveDef, MOVE_IDS, MOVES, type StyleId } from "../../data/moves";
import type { Proficiency } from "../../data/gear";
import { CLASS_IDS, type ClassId } from "../../data/classes";
import type { GoodId } from "../../data/goods";
import type { LocationId } from "../../data/locations";
import {
  FAMILY_NAMES, FEMALE_NAMES, GIFTABLE, type GoalId, GOALS, MALE_NAMES, ROLE_IDS, type RoleId, ROLES, type Willingness, WORKPLACE,
} from "../../data/people";
import { PERSONALITY_IDS, type PersonalityId } from "../../data/personalities";
import { type ProfessionDef, PROFESSIONS, PROFESSION_IDS, type ProfessionId } from "../../data/professions";
import { ATTRIBUTE_IDS, type AttributeId, type SkillId } from "../../data/skills";
import { createRng, type Rng } from "../../core/rng";
import type { GameState, Village } from "../../core/state";
import { DAYS_PER_YEAR } from "../../core/time";
import type { Npc, PeopleState, Policy, TieKind } from "./types";

export const DEFAULT_POLICY: Policy = {
  tax: 0.08, harbourFee: 1, curfewUntil: -1, clinicPrice: 1, schoolFee: 3, festivalDay: -1, strikes: {}, guildPay: {}, patrols: 1,
};

/** The main skill each profession trains. */
export const PROF_SKILLS: Partial<Record<ProfessionId, SkillId[]>> = {
  fisher: ["fishing", "swimming", "weatherSense", "sailing"], fish_salter: ["cooking", "labouring"], saltworker: ["labouring"],
  farmer: ["farming", "labouring"], gardener: ["farming", "herbalism"], orchardist: ["farming", "climbing"], butcher: ["butchery", "commerce"],
  miller: ["labouring", "numeracy"], baker: ["cooking", "commerce"], woodcutter: ["woodcutting", "labouring"], brewer: ["brewing", "commerce"],
  ropemaker: ["tailoring", "labouring"], miner: ["mining", "labouring", "climbing"], tanner: ["leatherworking", "butchery"], tailor: ["tailoring", "commerce"], smith: ["blacksmithing", "labouring"],
  herbalist: ["herbalism", "medicine", "foraging"], carpenter: ["carpentry", "construction"], boatwright: ["shipwright", "carpentry"],
  labourer: ["labouring", "construction"], dockhand: ["labouring", "athletics"], servant: ["cooking", "labouring"], sailor: ["sailing", "navigation", "swimming"],
  shopkeeper: ["commerce", "haggling", "numeracy"], merchant: ["commerce", "haggling", "persuasion", "numeracy", "literacy"],
  innkeeper: ["cooking", "persuasion", "brewing"], guard: ["parry", "dodge", "intimidation", "athletics"], hunter: ["hunting", "tracking", "butchery"],
  marine: ["parry", "dodge", "athletics", "intimidation"], clergy: ["literacy", "history", "persuasion"], doctor: ["medicine", "firstAid", "literacy"],
  teacher: ["literacy", "numeracy", "history", "geography"], official: ["literacy", "numeracy", "persuasion", "leadership"],
  landowner: ["commerce", "leadership", "literacy"],
};

const PROF_ATTRS: Partial<Record<ProfessionId, Partial<Record<AttributeId, number>>>> = {
  dockhand: { strength: 10, endurance: 8 }, miner: { strength: 10, toughness: 6, endurance: 6 }, labourer: { strength: 8, endurance: 8 }, woodcutter: { strength: 10, endurance: 6 },
  saltworker: { endurance: 6, strength: 4 }, fisher: { endurance: 6, agility: 3 }, sailor: { agility: 6, endurance: 6 },
  smith: { strength: 10, toughness: 5 }, guard: { strength: 8, agility: 6, toughness: 6, endurance: 4 },
  marine: { strength: 10, agility: 8, toughness: 8, endurance: 8 }, hunter: { perception: 8, agility: 6, endurance: 4 },
  farmer: { strength: 5, endurance: 6 }, merchant: { charisma: 8, intelligence: 6 }, official: { intelligence: 8, charisma: 6 },
  doctor: { intelligence: 12, perception: 4 }, teacher: { intelligence: 12 }, clergy: { intelligence: 6, charisma: 4 },
  innkeeper: { charisma: 8 }, shopkeeper: { charisma: 4, intelligence: 4 }, landowner: { charisma: 6, intelligence: 4 },
};

export function peopleCount(population: number): number {
  return Math.max(40, Math.min(80, Math.round(40 + population / 20)));
}

export function emptyPeople(): PeopleState {
  return { npcs: [], nextId: 1, gossip: [], nextGossipId: 1, policy: { ...DEFAULT_POLICY, strikes: {}, guildPay: {} }, roles: {}, deeds: {}, events: [] };
}

interface Gen {
  state: GameState;
  v: Village;
  rng: Rng;
  people: PeopleState;
  used: Partial<Record<ProfessionId, number>>;
  usedNames: Set<string>;
  nextHousehold: number;
}

/** Generate people for a village. Uses its own RNG stream so the village itself is unchanged. */
export function generatePeople(state: GameState): PeopleState {
  const rng = createRng((state.seed ^ 0x5eed_9e0b) >>> 0);
  const g: Gen = { state, v: state.village, rng, people: emptyPeople(), used: {}, usedNames: new Set(), nextHousehold: 1 };
  const target = peopleCount(state.village.population);

  // 1. People in charge first, each with a household.
  for (const role of ROLE_IDS) {
    if (!roleAvailable(state.village, role)) continue;
    const def = ROLES[role];
    const prof = def.from.find((p) => (g.v.workers[p] ?? 0) - (g.used[p] ?? 0) > 0) ?? def.from[0]!;
    const head = makeHousehold(g, prof, 32, 62);
    head.role = role;
    if (role === "mayor" || role === "moneylender") head.cls = higherClass(head.cls);
    g.people.roles[role] = head.id;
  }
  // 2. Everyone else, as households, sampled from the village's workforce.
  let guard = 0;
  while (g.people.npcs.length < target && guard++ < 500) {
    const prof = pickProfession(g);
    makeHousehold(g, prof, 20, 58);
  }
  // Trim overshoot from the last households (keep heads).
  while (g.people.npcs.length > target + 3) {
    const last = g.people.npcs[g.people.npcs.length - 1]!;
    removeNpc(g.people, last.id);
  }
  // 3. Friends, rivals and sweethearts.
  makeSocialTies(g);
  // 4. Goals that need someone else (revenge → rival, love → sweetheart).
  for (const n of g.people.npcs) fixGoalTargets(g, n);
  if (state.village.features.retiredLegend) addRetiredLegend(state, g.people);
  return g.people;
}

/** The retired legend (design 02 §3): an old fighter living quietly. The best mentor on the island. */
export function addRetiredLegend(state: GameState, people: PeopleState): Npc {
  const rng = createRng((state.seed ^ 0x1e9e7d) >>> 0);
  const g: Gen = { state, v: state.village, rng, people, used: {}, usedNames: new Set(people.npcs.map((n) => `${n.first} ${n.family}`)), nextHousehold: Math.max(0, ...people.npcs.map((n) => n.household)) + 1 };
  const n = makeNpc(g, { family: rng.pick(FAMILY_NAMES), household: g.nextHousehold++, home: "lanes", cls: "working", age: rng.int(58, 71), profession: null });
  n.legend = true;
  n.personality = rng.pick(["calm", "proud", "traditional", "brooding", "humble", "loner"] as PersonalityId[]);
  n.attributes = { strength: rng.int(38, 50), agility: rng.int(36, 48), toughness: rng.int(40, 52), endurance: rng.int(30, 42), perception: rng.int(40, 55), intelligence: rng.int(25, 45), charisma: rng.int(15, 35) };
  n.skills = { ...n.skills, dodge: rng.int(55, 70), parry: rng.int(55, 70), athletics: rng.int(35, 50), unarmedDefence: rng.int(45, 60), intimidation: rng.int(40, 60) };
  const style = rng.pick(["brawler", "swordsman", "sniper"] as StyleId[]);
  const level = rng.int(40, 55);
  const prof: Proficiency | null = style === "swordsman" ? rng.pick(["sabre", "katana", "longsword"] as Proficiency[]) : style === "sniper" ? "bow" : null;
  n.fighter = { style, level, prof, moves: MOVE_IDS.filter((m) => { const d = MOVES[m] as MoveDef; return d.style === style && d.tier <= maxMoveTier(level) && (!d.profs || (prof !== null && d.profs.includes(prof))); }) };
  n.haunts = ["shrine", "harbour", "graveyard"];
  n.goal = "peace" in GOALS ? ("peace" as GoalId) : n.goal;
  n.willingness = "unwilling";
  return n;
}

export function roleAvailable(v: Village, role: RoleId): boolean {
  const def = ROLES[role];
  if (def.feature && !v.features[def.feature]) return false;
  if (def.needs && !(v.workers[def.needs] ?? 0)) return false;
  if (!v.locations.includes(def.at)) return false;
  return true;
}

function higherClass(c: ClassId): ClassId {
  const i = CLASS_IDS.indexOf(c);
  return CLASS_IDS[Math.min(CLASS_IDS.length - 1, i + 1)]!;
}

function pickProfession(g: Gen): ProfessionId {
  const weights = PROFESSION_IDS.map((p) => Math.max(0, (g.v.workers[p] ?? 0) - (g.used[p] ?? 0)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return "labourer";
  let r = g.rng.next() * total;
  for (let i = 0; i < PROFESSION_IDS.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return PROFESSION_IDS[i]!;
  }
  return PROFESSION_IDS[PROFESSION_IDS.length - 1]!;
}

function homeFor(g: Gen, prof: ProfessionId | null, cls: ClassId): LocationId {
  if (prof === "farmer" || prof === "gardener" || prof === "orchardist" || prof === "landowner") return "farms";
  if (cls === "poor" && g.rng.chance(0.4)) return "backAlleys";
  return "lanes";
}

function makeHousehold(g: Gen, prof: ProfessionId, minAge: number, maxAge: number): Npc {
  const hh = g.nextHousehold++;
  const family = g.rng.pick(FAMILY_NAMES);
  const cls = (PROFESSIONS[prof] as ProfessionDef).cls;
  const home = homeFor(g, prof, cls);
  const headAge = g.rng.int(minAge, maxAge);
  const head = makeNpc(g, { family, household: hh, home, cls, age: headAge, profession: prof });
  // Spouse
  if (headAge >= 24 && g.rng.chance(0.6)) {
    const age = Math.max(20, headAge + g.rng.int(-6, 5));
    const sp = makeNpc(g, { family, household: hh, home, cls, age, profession: pickSpouseJob(g, cls), sex: head.sex === "m" ? "f" : "m" });
    tie(head, sp, "spouse", g.rng.int(35, 95));
  }
  // Children aged 10–19 (younger ones are residents, not interactable)
  if (headAge >= 30) {
    const kids = g.rng.int(0, headAge >= 38 ? 2 : 1);
    const adults = g.people.npcs.filter((n) => n.household === hh);
    for (let i = 0; i < kids; i++) {
      const age = Math.min(headAge - 18, g.rng.int(10, 19));
      if (age < 10) continue;
      const job = age >= 15 ? apprenticeJob(g, prof) : null;
      const kid = makeNpc(g, { family, household: hh, home, cls, age, profession: job });
      for (const a of adults) tie(a, kid, "parent", g.rng.int(30, 95));
      for (const s of g.people.npcs.filter((n) => n.household === hh && n.id !== kid.id && !adults.includes(n))) tie(s, kid, "sibling", g.rng.int(10, 85));
    }
  }
  // An elder living with them
  if (g.rng.chance(0.18)) {
    const elder = makeNpc(g, { family, household: hh, home, cls, age: Math.max(headAge + 22, g.rng.int(60, 82)), profession: null });
    tie(elder, head, "parent", g.rng.int(40, 95));
  }
  return head;
}

function pickSpouseJob(g: Gen, cls: ClassId): ProfessionId | null {
  if (g.rng.chance(0.35)) return null;
  const p = pickProfession(g);
  return (PROFESSIONS[p] as ProfessionDef).cls === cls || g.rng.chance(0.4) ? p : null;
}

function apprenticeJob(g: Gen, parentProf: ProfessionId): ProfessionId | null {
  if ((g.v.workers[parentProf] ?? 0) - (g.used[parentProf] ?? 0) > 0 && g.rng.chance(0.6)) return parentProf;
  if (g.rng.chance(0.5)) return pickProfession(g);
  return null;
}

interface NpcSpec {
  family: string;
  household: number;
  home: LocationId;
  cls: ClassId;
  age: number;
  profession: ProfessionId | null;
  sex?: "m" | "f";
}

function makeNpc(g: Gen, s: NpcSpec): Npc {
  const rng = g.rng;
  const sex = s.sex ?? (rng.chance(0.5) ? "m" : "f");
  let first = rng.pick(sex === "m" ? MALE_NAMES : FEMALE_NAMES) as string;
  for (let i = 0; i < 6 && g.usedNames.has(`${first} ${s.family}`); i++) first = rng.pick(sex === "m" ? MALE_NAMES : FEMALE_NAMES);
  g.usedNames.add(`${first} ${s.family}`);
  if (s.profession) g.used[s.profession] = (g.used[s.profession] ?? 0) + 1;
  const personality = rng.pick(PERSONALITY_IDS);
  const minor: PersonalityId[] = [];
  const nMinor = rng.int(0, 2);
  while (minor.length < nMinor) {
    const m = rng.pick(PERSONALITY_IDS);
    if (m !== personality && !minor.includes(m)) minor.push(m);
  }
  const attributes = makeAttributes(rng, s.age, s.profession);
  const skills = makeSkills(rng, s.age, s.profession);
  const goal = pickGoal(rng, personality, s.age);
  const n: Npc = {
    id: g.people.nextId++,
    first, family: s.family, sex,
    born: -Math.round(s.age * DAYS_PER_YEAR + rng.int(0, DAYS_PER_YEAR - 1)),
    household: s.household, home: s.home, profession: s.profession, role: null, cls: s.cls,
    personality, minor, attributes, skills,
    haunts: pickHaunts(g, personality, s.age, s.profession),
    likes: [], dislikes: [],
    goal,
    willingness: "indifferent",
    money: startMoney(rng, s.cls, s.age),
    mood: rng.int(45, 75),
    sick: 0, injured: 0,
    ties: [],
    player: { closeness: 0, met: false, lastTalkDay: -1, talksToday: 0, giftsToday: 0, known: [], quest: null, recentLines: [], memories: [] },
    alive: true, gone: null,
  };
  const [likes, dislikes] = pickTastes(rng, n, s.age);
  n.likes = likes;
  n.dislikes = dislikes;
  n.willingness = willingnessOf(n, rng);
  g.people.npcs.push(n);
  return n;
}

export function makeAttributes(rng: Rng, age: number, prof: ProfessionId | null): Record<AttributeId, number> {
  const a = {} as Record<AttributeId, number>;
  const youth = age < 18 ? 0.45 + (age - 10) * 0.07 : 1;
  const old = age > 55 ? Math.max(0.55, 1 - (age - 55) * 0.02) : 1;
  for (const k of ATTRIBUTE_IDS) {
    const physical = k === "strength" || k === "agility" || k === "toughness" || k === "endurance";
    let v = rng.int(12, 24) * youth * (physical ? old : 1);
    v += (PROF_ATTRS[prof ?? "labourer"]?.[k] ?? 0) * (prof ? 1 : 0) * youth;
    a[k] = Math.max(3, Math.min(70, Math.round(v)));
  }
  return a;
}

function makeSkills(rng: Rng, age: number, prof: ProfessionId | null): Partial<Record<SkillId, number>> {
  const s: Partial<Record<SkillId, number>> = {};
  const years = Math.max(0, age - 15);
  if (prof) {
    const list = PROF_SKILLS[prof] ?? [];
    list.forEach((k, i) => {
      const lvl = Math.round(Math.min(85, (10 + years * 1.6) * (1 - i * 0.18) * (0.75 + rng.next() * 0.5)));
      s[k] = Math.max(s[k] ?? 0, lvl);
    });
  }
  // A hobby or two.
  const hobbies: SkillId[] = ["fishing", "swimming", "music", "gambling", "cooking", "climbing", "herbalism", "literacy", "athletics", "persuasion", "haggling"];
  for (let i = 0; i < rng.int(1, 2); i++) {
    const k = rng.pick(hobbies);
    s[k] = Math.max(s[k] ?? 0, rng.int(5, Math.max(8, Math.min(40, age))));
  }
  return s;
}

function pickGoal(rng: Rng, p: PersonalityId, age: number): GoalId {
  const ids = Object.keys(GOALS) as GoalId[];
  const w = ids.map((id) => {
    let x = 0.4 + (GOALS[id].weight[p] ?? 0);
    if (age < 20 && (id === "sea" || id === "fame" || id === "leave" || id === "knowledge")) x *= 2;
    if (age < 18 && (id === "love" || id === "debt" || id === "family")) x = 0;
    if (age > 55 && (id === "quiet" || id === "family" || id === "faith")) x *= 2;
    if (age > 55 && (id === "sea" || id === "fame")) x *= 0.3;
    return x;
  });
  const total = w.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < ids.length; i++) {
    r -= w[i]!;
    if (r <= 0) return ids[i]!;
  }
  return "quiet";
}

function pickHaunts(g: Gen, p: PersonalityId, age: number, prof: ProfessionId | null): LocationId[] {
  const has = (l: LocationId) => g.v.locations.includes(l);
  const opts: [LocationId, number][] = [
    ["tavern", age >= 18 ? (["gregarious", "cheerful", "hotheaded", "greedy", "reckless", "lazy"].includes(p) ? 4 : 1.5) : 0],
    ["shrine", has("shrine") ? (["traditional", "humble", "calm", "brooding", "compassionate"].includes(p) ? 4 : 0.7) : 0],
    ["square", 2],
    ["market", 1.2],
    ["harbour", (["loner", "freespirit", "curious", "brooding"].includes(p) ? 3 : 1) + (prof === "fisher" || prof === "sailor" ? 1 : 0)],
    ["graveyard", ["brooding", "loner"].includes(p) ? 1.5 : 0.1],
    ["dojo", has("dojo") ? (["brave", "proud", "ambitious", "hotheaded"].includes(p) ? 3 : 0.4) : 0],
    ["school", has("school") && age < 18 ? 2 : 0],
    ["backAlleys", ["cunning", "suspicious", "ruthless"].includes(p) ? 1.5 : 0.1],
  ];
  const out: LocationId[] = [];
  for (let i = 0; i < 2; i++) {
    const avail = opts.filter(([l, w]) => w > 0 && has(l) && !out.includes(l));
    const total = avail.reduce((a, [, w]) => a + w, 0);
    let r = g.rng.next() * total;
    for (const [l, w] of avail) {
      r -= w;
      if (r <= 0) { out.push(l); break; }
    }
  }
  return out.length ? out : ["square"];
}

function startMoney(rng: Rng, cls: ClassId, age: number): number {
  const base = { poor: [5, 30], working: [20, 120], middle: [100, 500], wealthy: [500, 3000] }[cls] as [number, number];
  const m = rng.int(base[0], base[1]);
  return age < 16 ? Math.round(m * 0.1) : m;
}

function pickTastes(rng: Rng, n: Npc, age: number): [GoodId[], GoodId[]] {
  const weight = (g: GoodId): number => {
    let w = 1;
    if ((g === "rum" || g === "ale") && age < 18) return 0;
    if ((g === "rum" || g === "ale") && ["gregarious", "hotheaded", "reckless", "lazy", "cheerful"].includes(n.personality)) w = 3;
    if ((g === "honey" || g === "fruit") && age < 20) w = 3;
    if ((g === "spices" || g === "clothing") && (n.cls === "middle" || n.cls === "wealthy")) w = 2.5;
    if (g === "tools" && n.profession && ["smith", "carpenter", "boatwright", "woodcutter", "farmer"].includes(n.profession)) w = 3;
    if (g === "rope" && (n.profession === "sailor" || n.profession === "fisher")) w = 2;
    return w;
  };
  const pick = (exclude: GoodId[]): GoodId => {
    const pool = GIFTABLE.filter((g) => !exclude.includes(g));
    const ws = pool.map(weight);
    const total = ws.reduce((a, b) => a + b, 0);
    let r = rng.next() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= ws[i]!;
      if (r <= 0) return pool[i]!;
    }
    return pool[0]!;
  };
  const l1 = pick([]);
  const l2 = pick([l1]);
  const d1 = pick([l1, l2]);
  return [[l1, l2], [d1]];
}

export function willingnessOf(n: Npc, rng: Rng): Willingness {
  if (n.profession === "marine" || n.role === "marineOfficer" || n.role === "militiaCaptain") return "never";
  let s = GOALS[n.goal].pirate + rng.int(-1, 1);
  const p = n.personality;
  if (p === "freespirit" || p === "reckless") s += 2;
  if (p === "curious" || p === "brave" || p === "idealist" || p === "ambitious") s += 1;
  if (p === "traditional" || p === "timid" || p === "cautious") s -= 2;
  if (p === "honest" || p === "humble") s -= 1;
  const age = -n.born / DAYS_PER_YEAR;
  if (age > 50) s -= 2;
  if (s >= 4) return "eager";
  if (s >= 2) return "open";
  if (s >= -1) return "indifferent";
  if (s >= -3) return "unwilling";
  return "never";
}

export function tie(a: Npc, b: Npc, kind: TieKind, score: number): void {
  const reverse: Record<TieKind, TieKind> = { parent: "child", child: "parent", spouse: "spouse", sibling: "sibling", friend: "friend", rival: "rival", sweetheart: "sweetheart" };
  if (a.id === b.id) return;
  a.ties = a.ties.filter((t) => t.id !== b.id);
  b.ties = b.ties.filter((t) => t.id !== a.id);
  a.ties.push({ id: b.id, kind, score });
  b.ties.push({ id: a.id, kind: reverse[kind], score: Math.max(-100, Math.min(100, Math.round(score * (0.8 + ((a.id * 7 + b.id * 13) % 5) / 10)))) });
}

export function ageOf(n: Npc, day: number): number {
  return Math.floor((day - n.born) / DAYS_PER_YEAR);
}

function makeSocialTies(g: Gen): void {
  const { rng } = g;
  const all = g.people.npcs;
  const close = (a: Npc, b: Npc) => Math.abs(ageOf(a, 0) - ageOf(b, 0)) <= (ageOf(a, 0) < 20 ? 3 : 12);
  for (const n of all) {
    const want = rng.int(1, n.personality === "gregarious" ? 4 : n.personality === "loner" ? 1 : 3);
    let friends = n.ties.filter((t) => t.kind === "friend").length;
    for (let i = 0; i < 12 && friends < want; i++) {
      const o = rng.pick(all);
      if (o.id === n.id || o.household === n.household || n.ties.some((t) => t.id === o.id) || !close(n, o)) continue;
      const sameWork = o.profession && o.profession === n.profession;
      const sameHaunt = o.haunts.some((h) => n.haunts.includes(h));
      if (!sameWork && !sameHaunt && !rng.chance(0.25)) continue;
      tie(n, o, "friend", rng.int(25, 75));
      friends++;
    }
    const rivalChance = n.personality === "proud" || n.personality === "vengeful" || n.personality === "hotheaded" || n.personality === "ambitious" ? 0.35 : 0.1;
    if (rng.chance(rivalChance)) {
      for (let i = 0; i < 10; i++) {
        const o = rng.pick(all);
        if (o.id === n.id || o.household === n.household || n.ties.some((t) => t.id === o.id)) continue;
        if (!(o.profession && o.profession === n.profession) && !close(n, o)) continue;
        tie(n, o, "rival", -rng.int(25, 70));
        break;
      }
    }
  }
  // A few sweethearts among unattached adults.
  const single = all.filter((n) => ageOf(n, 0) >= 18 && ageOf(n, 0) <= 45 && !n.ties.some((t) => t.kind === "spouse" || t.kind === "sweetheart"));
  for (const n of single) {
    if (!rng.chance(0.12) || n.ties.some((t) => t.kind === "sweetheart")) continue;
    const o = single.find((x) => x.id !== n.id && x.sex !== n.sex && x.household !== n.household && Math.abs(ageOf(x, 0) - ageOf(n, 0)) <= 6 && !x.ties.some((t) => t.kind === "sweetheart") && !n.ties.some((t) => t.id === x.id));
    if (o) tie(n, o, "sweetheart", rng.int(40, 80));
  }
}

/** Make sure goals that need another person have one: revenge needs a rival, love a crush. */
export function fixGoalTargets(g: { rng: Rng; people: PeopleState }, n: Npc): void {
  const { rng, people } = g;
  const alive = people.npcs.filter((o) => o.alive && !o.gone && o.id !== n.id && o.household !== n.household);
  if (n.goal === "revenge" && !n.ties.some((t) => t.kind === "rival")) {
    const o = alive.find((x) => !n.ties.some((t) => t.id === x.id) && Math.abs(x.born - n.born) < 20 * DAYS_PER_YEAR);
    if (o) tie(n, o, "rival", -rng.int(50, 85));
    else n.goal = "quiet";
  }
  if (n.goal === "love" && !n.ties.some((t) => t.kind === "sweetheart")) {
    const age = -n.born / DAYS_PER_YEAR;
    const o = alive.find((x) => x.sex !== n.sex && Math.abs(x.born - n.born) < 6 * DAYS_PER_YEAR && -x.born / DAYS_PER_YEAR >= 18 && !x.ties.some((t) => t.kind === "spouse") && !n.ties.some((t) => t.id === x.id));
    if (o && age >= 18) tie(n, o, "sweetheart", rng.int(30, 60));
    else n.goal = "fame";
  }
}

function removeNpc(p: PeopleState, id: number): void {
  p.npcs = p.npcs.filter((n) => n.id !== id);
  for (const n of p.npcs) n.ties = n.ties.filter((t) => t.id !== id);
  for (const r of Object.keys(p.roles) as RoleId[]) if (p.roles[r] === id) delete p.roles[r];
}

export function workplaceOf(n: Npc, v: Village): LocationId | null {
  if (n.role) {
    const at = ROLES[n.role].at;
    if (v.locations.includes(at)) return at;
  }
  if (!n.profession) return null;
  const w = WORKPLACE[n.profession];
  return w && v.locations.includes(w) ? w : null;
}

export function fullName(n: Npc): string {
  return `${n.first} ${n.family}`;
}
