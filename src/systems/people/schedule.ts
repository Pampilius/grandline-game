// Where people are (design 07 §2): home → work → leisure, changing with the weather, market
// days, festivals, strikes and illness. Pure functions of state and time (no randomness used),
// so you can learn people's routines.
import { isOpen, LOCATIONS, type LocationDef, type LocationId } from "../../data/locations";
import { ROLES } from "../../data/people";
import type { GameState } from "../../core/state";
import { formatDate, MINUTES_PER_DAY, toDate } from "../../core/time";
import { isMarketDay } from "../simulation";
import { ageOf, workplaceOf } from "./generate";
import type { Npc } from "./types";

export type Whereabouts = { at: LocationId; doing: "home" | "sleeping" | "working" | "leisure" | "sick" | "festival" | "strike" | "school" };

/** Work hours by profession (start, end). Defaults to the workplace's opening hours. */
const WORK_HOURS: Partial<Record<string, [number, number]>> = {
  fisher: [4, 11], baker: [2, 10], farmer: [5, 15], gardener: [5, 15], orchardist: [6, 15], dockhand: [6, 14], labourer: [7, 16],
  guard: [7, 17], marine: [7, 17], innkeeper: [11, 23], brewer: [9, 17], servant: [6, 18], sailor: [6, 13], woodcutter: [6, 15],
  hunter: [5, 13], clergy: [6, 14], teacher: [8, 14], doctor: [8, 18], official: [9, 16], merchant: [8, 18], shopkeeper: [7, 17],
};

function hash(...xs: number[]): number {
  let h = 2166136261;
  for (const x of xs) {
    h ^= x & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= x >>> 16;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function restDay(n: Npc): number {
  return n.id % 7;
}

export function workHours(n: Npc): [number, number] | null {
  if (n.role) return ROLES[n.role].hours;
  if (!n.profession) return null;
  return WORK_HOURS[n.profession] ?? [7, 17];
}

function inRange(hour: number, [a, b]: [number, number]): boolean {
  return a <= b ? hour >= a && hour < b : hour >= a || hour < b;
}

export function whereIs(state: GameState, n: Npc, time = state.time): Whereabouts | null {
  if (!n.alive || n.gone) return null;
  const d = toDate(time);
  const hour = d.hour;
  const day = d.dayIndex;
  const v = state.village;
  const pol = state.people.policy;
  const home = n.home;
  if (n.sick > 0 || n.injured > 0) return { at: home, doing: "sick" };
  const age = ageOf(n, day);
  const lateOwl = n.haunts.includes("tavern") && age >= 18;
  const bed: [number, number] = n.profession === "baker" ? [19, 2] : n.profession === "fisher" ? [21, 4] : lateOwl ? [1, 6] : age < 16 ? [21, 6] : [22, 5];
  const working = workHours(n);
  const workAt = workplaceOf(n, v);
  const isRest = day % 7 === restDay(n);
  // Work first: shifts that run through the night (baker) beat bedtime.
  const strike = n.profession ? (pol.strikes[n.profession] ?? -1) > day : false;
  if (working && workAt && !isRest && inRange(hour, working)) {
    const weatherOff = state.weather.kind === "Storm" && (n.profession === "fisher" || n.profession === "sailor" || n.profession === "dockhand");
    if (strike) return { at: "square", doing: "strike" };
    if (!weatherOff) return { at: workAt, doing: "working" };
  }
  if (inRange(hour, bed)) {
    // Night owls at the tavern until it closes.
    if (lateOwl && (hour >= 22 || hour < 1) && v.locations.includes("tavern") && pol.curfewUntil <= day) return { at: "tavern", doing: "leisure" };
    return { at: home, doing: "sleeping" };
  }
  if (pol.festivalDay === day && hour >= 11 && hour < 22) return { at: "square", doing: "festival" };
  // Kids at school in the morning.
  if (age < 15 && v.locations.includes("school") && !isRest && hour >= 8 && hour < 14 && (n.cls !== "poor" || pol.schoolFee === 0)) return { at: "school", doing: "school" };
  // Market mornings pull people to the market.
  if (isMarketDay(state, day) && hour >= 8 && hour < 12 && hash(n.id, day, 1) < 0.5 && v.locations.includes("market")) return { at: "market", doing: "leisure" };
  // Leisure: pick a haunt for this two-hour block, or stay home.
  const block = Math.floor(hour / 2);
  const r = hash(n.id, day, block);
  const goOut = state.weather.kind === "Storm" ? 0.15 : state.weather.kind === "Rain" ? 0.45 : 0.7;
  if (r < goOut && n.haunts.length) {
    const spot = n.haunts[Math.floor(hash(n.id, day, block, 7) * n.haunts.length)] ?? n.haunts[0]!;
    const def = LOCATIONS[spot] as LocationDef;
    if (v.locations.includes(spot) && isOpen(def, hour, isMarketDay(state, day))) return { at: spot, doing: "leisure" };
  }
  return { at: home, doing: "home" };
}

export function peopleAt(state: GameState, loc: LocationId, time = state.time): { npc: Npc; w: Whereabouts }[] {
  const out: { npc: Npc; w: Whereabouts }[] = [];
  for (const n of state.people.npcs) {
    const w = whereIs(state, n, time);
    if (w && w.at === loc) out.push({ npc: n, w });
  }
  return out;
}

export function doingText(w: Whereabouts): string {
  return { home: "at home", sleeping: "asleep", working: "working", leisure: "passing time", sick: "ill in bed", festival: "at the festival", strike: "on strike", school: "at lessons" }[w.doing];
}

/** A plain-words description of someone's routine (what you learn with the "schedule" fact). */
export function routineText(state: GameState, n: Npc): string {
  const wh = workHours(n);
  const at = workplaceOf(n, state.village);
  const parts: string[] = [];
  const today = toDate(state.time).dayIndex;
  const nextRest = today + ((restDay(n) - (today % 7) + 7) % 7);
  if (wh && at) parts.push(`works at the ${LOCATIONS[at].name.toLowerCase()} ${wh[0]}:00–${wh[1]}:00, resting every 7th day (next: ${formatDate(nextRest * MINUTES_PER_DAY).replace(/, Year \d+/, "")})`);
  if (n.haunts.length) parts.push(`spends free time at the ${n.haunts.map((h) => LOCATIONS[h].name.toLowerCase()).join(" or ")}`);
  parts.push(`lives in the ${LOCATIONS[n.home].name.toLowerCase()}`);
  return parts.join("; ");
}
