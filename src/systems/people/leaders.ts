// People in charge (design 07 §3): each month they act according to their personality.
// Their decisions change policies the economy and you can feel: taxes, fees, curfews,
// clinic prices, school fees, festivals, guild pay and strikes.
import { GOODS } from "../../data/goods";
import { ROLES, type RoleId } from "../../data/people";
import type { PersonalityId } from "../../data/personalities";
import { PROFESSIONS, type ProfessionId } from "../../data/professions";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { seasonOfDay } from "../../core/time";
import { addLog } from "../simulation";
import { ageOf, fullName } from "./generate";
import { addGossip, living, npcById } from "./gossip";
import type { Npc, Policy } from "./types";

interface Choice {
  id: string;
  /** Utility before personality: how much the situation calls for it. */
  base: (s: GameState) => number;
  likes: Partial<Record<PersonalityId, number>>;
  run: (s: GameState, rng: Rng, n: Npc, day: number) => { title: string; text: string; minor?: boolean } | null;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const pct = (x: number) => `${Math.round(x * 100)}%`;

const GUILD_PROFS: Partial<Record<RoleId, ProfessionId[]>> = {
  fishersHead: ["fisher", "fish_salter"],
  craftsHead: ["smith", "carpenter", "boatwright", "tailor", "ropemaker", "tanner"],
  merchantsHead: ["shopkeeper", "merchant"],
};

function guildChoices(role: RoleId): Choice[] {
  const profs = GUILD_PROFS[role] ?? [];
  const who = role === "fishersHead" ? "fishers" : role === "craftsHead" ? "craftsmen" : "merchants";
  return [
    {
      id: "raisePay", base: (s) => (profs.some((p) => s.people.policy.guildPay[p]) ? 0 : s.people.policy.tax > 0.1 ? 1.2 : 0.4),
      likes: { ambitious: 2, greedy: 2, commanding: 1.5, idealist: 1 },
      run: (s, _r, n) => {
        for (const p of profs) s.people.policy.guildPay[p] = 1.15;
        return { title: `The ${who} want more`, text: `${fullName(n)} got the ${who} a better deal. Their pay is up, and so will be their prices.`, minor: true };
      },
    },
    {
      id: "strike", base: (s) => (s.people.policy.tax > 0.12 ? 2 : 0.15),
      likes: { hotheaded: 3, proud: 2, vengeful: 2, idealist: 1.5, reckless: 1 },
      run: (s, rng, n, day) => {
        const until = day + rng.int(2, 4);
        for (const p of profs) s.people.policy.strikes[p] = until;
        return { title: `The ${who} are on strike`, text: `${fullName(n)} has called the ${who} out on strike for ${until - day} days. Nobody in those trades will work. Expect shortages.` };
      },
    },
    {
      id: "settle", base: (s) => (profs.some((p) => (s.people.policy.guildPay[p] ?? 1) > 1) ? 0.8 : 0),
      likes: { calm: 2, humble: 1.5, cautious: 1, forgiving: 1 },
      run: (s, _r, n) => {
        for (const p of profs) delete s.people.policy.guildPay[p];
        return { title: "Guild pay back to normal", text: `${fullName(n)} agreed to drop the ${possessive(who)} extra pay. Prices should ease.`, minor: true };
      },
    },
    { id: "nothing", base: () => 2, likes: { calm: 1, lazy: 1, traditional: 1, humble: 1 }, run: () => null },
  ];
}

function possessive(w: string): string {
  return w.endsWith("s") ? `${w}'` : `${w}'s`;
}

const CHOICES: Partial<Record<RoleId, Choice[]>> = {
  mayor: [
    {
      id: "raiseTax", base: (s) => (s.village.coin / Math.max(1, s.village.population) < 80 ? 1.5 : 0.5) * (s.people.policy.tax < 0.18 ? 1 : 0),
      likes: { greedy: 3, ambitious: 1.5, proud: 1, ruthless: 1.5 },
      run: (s, _r, n) => {
        s.people.policy.tax = clamp(s.people.policy.tax + 0.03, 0.04, 0.2);
        return { title: "Taxes go up", text: `Mayor ${fullName(n)} has raised taxes to ${pct(s.people.policy.tax)} of everyone's wages, yours included. People are grumbling.` };
      },
    },
    {
      id: "lowerTax", base: (s) => (s.people.policy.tax > 0.06 ? (s.village.prosperity < 55 ? 1.8 : 0.6) : 0),
      likes: { generous: 3, compassionate: 2, idealist: 1.5, cheerful: 1 },
      run: (s, _r, n) => {
        s.people.policy.tax = clamp(s.people.policy.tax - 0.03, 0.04, 0.2);
        return { title: "Taxes come down", text: `Mayor ${fullName(n)} has cut taxes to ${pct(s.people.policy.tax)}. The tavern is cheerful tonight.` };
      },
    },
    {
      id: "festival", base: (s) => (festivalAllowed(s) ? (s.village.prosperity > 60 ? 0.9 : 0.4) : 0),
      likes: { cheerful: 3, gregarious: 2, traditional: 1.5, generous: 1 },
      run: (s, rng, n, day) => {
        s.people.policy.festivalDay = day + rng.int(5, 12);
        s.village.coin = Math.max(0, s.village.coin * 0.985);
        return { title: "A festival is coming", text: `Mayor ${fullName(n)} has announced a festival in the square in ${s.people.policy.festivalDay - day} days. Food, music, and nobody working.` };
      },
    },
    {
      id: "stockpile", base: (s) => (seasonOfDay(Math.floor(s.time / 1440)) === "Autumn" ? 2 : 0.3),
      likes: { cautious: 3, traditional: 1.5, diligent: 1 },
      run: (s, _r, n) => {
        const g = s.village.goods.grain;
        const qty = Math.round(s.village.population * 0.15);
        const cost = qty * GOODS.grain.base;
        if (s.village.coin < cost * 3) return null;
        s.village.coin -= cost;
        g.stock += qty;
        return { title: "Grain for winter", text: `Mayor ${fullName(n)} bought ${qty} sacks of grain from abroad for the granary, "in case of a hard winter".` };
      },
    },
    {
      id: "monument", base: (s) => (s.village.coin / Math.max(1, s.village.population) > 120 ? 1 : 0.1),
      likes: { proud: 3, ambitious: 2 },
      run: (s, _r, n) => {
        s.village.coin *= 0.95;
        return { title: "A statue", text: `Mayor ${fullName(n)} is spending village money on a statue in the square. Of the mayor.` };
      },
    },
    {
      id: "nothing", base: () => 1.2, likes: { lazy: 2, calm: 1, cautious: 0.5 },
      run: () => null,
    },
  ],
  harbourmaster: [
    {
      id: "raiseFees", base: (s) => (s.people.policy.harbourFee < 1.8 ? 0.6 : 0),
      likes: { greedy: 3, proud: 1, suspicious: 1 },
      run: (s, _r, n) => {
        s.people.policy.harbourFee = clamp(s.people.policy.harbourFee + 0.3, 0.5, 2);
        return { title: "Harbour fees up", text: `Harbourmaster ${fullName(n)} raised the harbour fees. Traders may come less often.` };
      },
    },
    {
      id: "lowerFees", base: (s) => (s.people.policy.harbourFee > 0.7 ? (s.village.prosperity < 55 ? 1.5 : 0.5) : 0),
      likes: { ambitious: 2, generous: 2, curious: 1, freespirit: 1 },
      run: (s, _r, n) => {
        s.people.policy.harbourFee = clamp(s.people.policy.harbourFee - 0.3, 0.5, 2);
        return { title: "Harbour fees down", text: `Harbourmaster ${fullName(n)} lowered the harbour fees to bring more traders in.` };
      },
    },
    {
      id: "lookAway", base: () => 0.4, likes: { cunning: 3, greedy: 2 },
      run: (s, _r, n) => {
        addGossip(s, { about: n.id, text: `They say ${fullName(n)} takes coin to look the other way when certain boats come in at night.`, witnesses: [n.id, ...n.ties.slice(0, 2).map((t) => t.id)], heat: 1.2 });
        return null;
      },
    },
    { id: "nothing", base: () => 1.5, likes: { lazy: 1, calm: 1, traditional: 1 }, run: () => null },
  ],
  militiaCaptain: [
    {
      id: "curfew", base: (s) => (s.people.policy.curfewUntil < Math.floor(s.time / 1440) ? (s.village.prosperity < 50 ? 1.5 : 0.4) : 0),
      likes: { commanding: 2, cautious: 2, ruthless: 2, suspicious: 1.5 },
      run: (s, rng, n, day) => {
        s.people.policy.curfewUntil = day + rng.int(7, 14);
        return { title: "Curfew", text: `Militia captain ${fullName(n)} has ordered a curfew: nobody out after 22:00 for the next ${s.people.policy.curfewUntil - day} days. The tavern closes early. Patrols will fine anyone they catch.` };
      },
    },
    {
      id: "patrolsUp", base: (s) => (s.people.policy.patrols < 1.4 ? 0.8 : 0),
      likes: { diligent: 2, brave: 2, commanding: 1 },
      run: (s, _r, n) => {
        s.people.policy.patrols = clamp(s.people.policy.patrols + 0.2, 0.5, 1.5);
        return { title: "More patrols", text: `Captain ${fullName(n)} has the militia walking the lanes day and night. Thieves beware.` };
      },
    },
    {
      id: "patrolsDown", base: (s) => (s.people.policy.patrols > 0.7 ? 0.5 : 0),
      likes: { lazy: 3, greedy: 1 },
      run: (s, _r, n) => {
        s.people.policy.patrols = clamp(s.people.policy.patrols - 0.2, 0.5, 1.5);
        addGossip(s, { about: n.id, text: `The militia's been sleeping on duty. ${fullName(n)} doesn't seem to care.`, witnesses: [n.id], heat: 0.8 });
        return null;
      },
    },
    { id: "nothing", base: () => 1.3, likes: { calm: 1 }, run: () => null },
  ],
  doctor: [
    {
      id: "freeCare", base: (s) => (living(s).filter((x) => x.sick > 0).length > 3 ? 2 : 0.3),
      likes: { compassionate: 4, generous: 2, idealist: 1.5, humble: 1 },
      run: (s, _r, n) => {
        s.people.policy.clinicPrice = 0.5;
        return { title: "Cheap care at the clinic", text: `Doctor ${fullName(n)} is treating people at half price this month.` };
      },
    },
    {
      id: "gouge", base: () => 0.5, likes: { greedy: 4, ruthless: 1.5, cunning: 1 },
      run: (s, _r, n) => {
        s.people.policy.clinicPrice = 1.6;
        return { title: "The clinic's prices", text: `Doctor ${fullName(n)} has raised the clinic's prices. "Medicine isn't free," apparently.` };
      },
    },
    {
      id: "normal", base: (s) => (s.people.policy.clinicPrice !== 1 ? 1.2 : 0.8), likes: { honest: 1, calm: 1, traditional: 1 },
      run: (s) => { s.people.policy.clinicPrice = 1; return null; },
    },
  ],
  teacher: [
    {
      id: "freeLessons", base: (s) => (s.people.policy.schoolFee > 0 ? 0.8 : 0), likes: { compassionate: 3, idealist: 3, generous: 2, humble: 1 },
      run: (s, _r, n) => {
        s.people.policy.schoolFee = 0;
        return { title: "Free lessons", text: `${fullName(n)}, the schoolteacher, says any child can come to lessons for free now. Even you.` };
      },
    },
    {
      id: "richOnly", base: () => 0.4, likes: { greedy: 3, proud: 2, ambitious: 1 },
      run: (s, _r, n) => {
        s.people.policy.schoolFee = 6;
        return { title: "School fees", text: `${fullName(n)} has doubled the school fees. Lessons are for those who can pay.` };
      },
    },
    { id: "normal", base: () => 1, likes: { traditional: 1, calm: 1 }, run: (s) => { s.people.policy.schoolFee = 3; return null; } },
  ],
  shrineKeeper: [
    {
      id: "festival", base: (s) => (festivalAllowed(s) ? 0.7 : 0), likes: { traditional: 3, cheerful: 2, generous: 1 },
      run: (s, rng, n, day) => {
        s.people.policy.festivalDay = day + rng.int(4, 10);
        return { title: "A sea festival", text: `${fullName(n)} of the shrine announced the sea festival in ${s.people.policy.festivalDay - day} days. Offerings, music and food in the square.` };
      },
    },
    { id: "nothing", base: () => 1.5, likes: { calm: 1, humble: 1 }, run: () => null },
  ],
  marineOfficer: [
    {
      id: "inspections", base: () => 0.6, likes: { suspicious: 3, commanding: 2, ruthless: 2 },
      run: (_s, _r, n) => ({ title: "Marine inspections", text: `Marine officer ${fullName(n)} has started searching boats and warehouses. "Pirate sympathisers" are being questioned.` }),
    },
    {
      id: "recruit", base: () => 0.4, likes: { ambitious: 2, idealist: 2, proud: 1 },
      run: (_s, _r, n) => ({ title: "Marine recruitment", text: `Officer ${fullName(n)} is recruiting young people for the Marines. Several village boys and girls signed up.` }),
    },
    { id: "nothing", base: () => 1.5, likes: { calm: 1, lazy: 1 }, run: () => null },
  ],
  fishersHead: guildChoices("fishersHead"),
  craftsHead: guildChoices("craftsHead"),
  merchantsHead: guildChoices("merchantsHead"),
};

/** At most one festival a season. */
function festivalAllowed(s: GameState): boolean {
  const day = Math.floor(s.time / 1440);
  const f = s.people.policy.festivalDay;
  return f < 0 || (f < day && day - f > 50);
}

/** Each month, everyone in charge considers one decision. */
export function leadersMonthly(state: GameState, rng: Rng, day: number, quiet = false): void {
  const pp = state.people;
  // Last month's temporary measures wear off.
  for (const p of Object.keys(pp.policy.guildPay) as ProfessionId[]) if (rng.chance(0.3)) delete pp.policy.guildPay[p];
  if (pp.policy.clinicPrice !== 1 && rng.chance(0.4)) pp.policy.clinicPrice = 1;

  for (const role of Object.keys(pp.roles) as RoleId[]) {
    const n = npcById(state, pp.roles[role]!);
    const choices = CHOICES[role];
    if (!n || !choices || !rng.chance(0.45)) continue;
    const scored = choices.map((c) => {
      const like = (c.likes[n.personality] ?? 0) + n.minor.reduce((s, m) => s + (c.likes[m] ?? 0) * 0.4, 0);
      return { c, u: c.base(state) * (1 + like) * (0.7 + rng.next() * 0.6) };
    });
    scored.sort((a, b) => b.u - a.u);
    const pick = scored[0];
    if (!pick || pick.u <= 0) continue;
    const out = pick.c.run(state, rng, n, day);
    if (out && !quiet) {
      addLog(state, "people", out.text);
      if (!out.minor) pp.events.push({ title: out.title, text: out.text, t: state.time });
      addGossip(state, { about: n.id, text: out.text, witnesses: [n.id, ...n.ties.map((t) => t.id).slice(0, 4)], heat: 1.5 });
    }
  }
}

const OPEN_ROLES = new Set<RoleId>(["mayor", "harbourmaster", "militiaCaptain", "moneylender", "auctionMaster", "innkeeper"]);

export function pickSuccessor(state: GameState, role: RoleId): Npc | null {
  const def = ROLES[role];
  const day = Math.floor(state.time / 1440);
  const candidates = living(state).filter((n) => !n.role && n.household !== 0 && ageOf(n, day) >= 22 && ageOf(n, day) <= 72);
  const best = (c: Npc[]) => c.sort((a, b) => (b.skills.leadership ?? 0) + b.attributes.charisma - (a.skills.leadership ?? 0) - a.attributes.charisma)[0]!;
  for (const prof of def.from) {
    const c = candidates.filter((n) => n.profession === prof);
    if (c.length) return best(c);
  }
  // Some posts anyone respected can take; others need the trade (a doctor, a teacher…).
  if (OPEN_ROLES.has(role)) {
    const c = candidates.filter((n) => n.profession && (n.cls === "middle" || n.cls === "wealthy" || role === "militiaCaptain"));
    if (c.length) return best(c);
    if (candidates.length) return best(candidates.filter((n) => n.profession).length ? candidates.filter((n) => n.profession) : candidates);
  }
  return null;
}

// ---------- Policy effects used elsewhere ----------
export function policy(state: GameState): Policy {
  return state.people.policy;
}

/** Your shift pay after tax and guild deals. Default tax (8%) = no change from listed pay. */
export function payFactor(state: GameState, prof: ProfessionId): number {
  const p = state.people.policy;
  return ((1 - p.tax) / (1 - 0.08)) * (p.guildPay[prof] ?? 1);
}

export function onStrike(state: GameState, prof: ProfessionId): boolean {
  return (state.people.policy.strikes[prof] ?? -1) > Math.floor(state.time / 1440);
}

export function curfewNow(state: GameState): boolean {
  const day = Math.floor(state.time / 1440);
  const hour = Math.floor((state.time % 1440) / 60);
  return state.people.policy.curfewUntil > day && (hour >= 22 || hour < 5);
}

export function isFestival(state: GameState): boolean {
  return state.people.policy.festivalDay === Math.floor(state.time / 1440);
}

export function professionName(p: ProfessionId): string {
  return PROFESSIONS[p].name.toLowerCase();
}
