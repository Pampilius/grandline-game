import { talent } from "../growth/talents";
// Jobs and work shifts (design: Village Jobs). Your work adds to the village's production,
// and your wages come out of the village's coin.
import { JOB_IDS, JOBS, type JobDef, type JobId, RANKS } from "../../data/jobs";
import { PROFESSIONS, type ProfessionDef } from "../../data/professions";
import type { GoodId } from "../../data/goods";
import type { AttributeId, SkillId } from "../../data/skills";
import { SKILLS } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { dayIndexOf, toDate } from "../../core/time";
import { incomeMultiplier } from "../economy";
import { onStrike, payFactor } from "../people/leaders";
import { coworkersBond } from "../people/talk";
import { injure, remember } from "./health";
import { performanceMultiplier } from "./needs";
import { ageYears, skillFactor, trainAttribute, trainSkill } from "./progress";
import type { Player } from "./types";

const RANK_TASK_LEVEL = [10, 25, 45, 70];

export function jobRank(p: Player, id: JobId): number {
  const j = JOBS[id] as JobDef;
  const st = p.jobs[id];
  if (!st) return 0;
  const skill = p.skills[j.mainSkill].level;
  if (st.shifts >= 120 && skill >= 65) return 3;
  if (st.shifts >= 40 && skill >= 35) return 2;
  if (st.shifts >= 10 && skill >= 12) return 1;
  return 0;
}

export function rankName(rank: number): string {
  return RANKS[rank] ?? RANKS[0];
}

/** Jobs that exist in this village. */
export function villageJobs(state: GameState): JobId[] {
  return JOB_IDS.filter((j) => state.village.locations.includes((JOBS[j] as JobDef).location));
}

/** Why you can't be hired (null = you can). */
export function hireBlocker(state: GameState, p: Player, id: JobId): string | null {
  const j = JOBS[id] as JobDef;
  if (p.jobs[id]) return "You already work here.";
  const req = j.requires;
  if (!req) return null;
  if (req.age && ageYears(p, state.time) < req.age) return `They only take people aged ${req.age} and up.`;
  for (const [a, n] of Object.entries(req.attributes ?? {}) as [AttributeId, number][])
    if (p.attributes[a].level < n) return `You need ${a[0]!.toUpperCase() + a.slice(1)} ${n} (you have ${p.attributes[a].level}).`;
  for (const [s, n] of Object.entries(req.skills ?? {}) as [SkillId, number][])
    if (p.skills[s].level < n) return `You need ${SKILLS[s].name} ${n} (you have ${p.skills[s].level}).`;
  const any = Object.entries(req.anySkill ?? {}) as [SkillId, number][];
  if (any.length && !any.some(([s, n]) => p.skills[s].level >= n))
    return `You need one of: ${any.map(([s, n]) => `${SKILLS[s].name} ${n}`).join(", ")}.`;
  return null;
}

export function hire(state: GameState, p: Player, id: JobId): string {
  const day = dayIndexOf(state.time);
  p.jobs[id] = { shifts: 0, hiredDay: day, lastShiftDay: day };
  const j = JOBS[id] as JobDef;
  return `You're hired as a ${j.name.toLowerCase()}. Shifts start at ${j.shiftStart}:00 and last ${j.shiftHours} hours.`;
}

export function quit(p: Player, id: JobId): string {
  delete p.jobs[id];
  return `You quit your job as a ${(JOBS[id] as JobDef).name.toLowerCase()}.`;
}

/** Why you can't start a shift now (null = you can). Late by up to 1 hour is allowed (less pay). */
export function shiftBlocker(state: GameState, p: Player, id: JobId): string | null {
  const j = JOBS[id] as JobDef;
  const st = p.jobs[id];
  if (!st) return "You don't work here.";
  const d = toDate(state.time);
  if (st.lastShiftDay === d.dayIndex && st.shifts > 0) return "You've already worked a shift today.";
  if (j.noWorkIn?.includes(state.weather.kind)) return `No work in this weather (${state.weather.kind.toLowerCase()}).`;
  if (onStrike(state, j.profession)) return `The ${PROFESSIONS[j.profession].name.toLowerCase()}s are on strike. No work until it's over.`;
  if (p.needs.energy < 15) return "You're too exhausted to work. Sleep first.";
  const late = d.hour * 60 + d.minute - j.shiftStart * 60;
  if (late < -30) return `Your shift starts at ${j.shiftStart}:00.`;
  if (late > 60) return `Too late. Your shift started at ${j.shiftStart}:00.`;
  return null;
}

export interface ShiftResult {
  pay: number;
  messages: string[];
  injured: boolean;
}

/** Apply the results of a finished shift. */
export function finishShift(state: GameState, rng: Rng, p: Player, id: JobId, lateMinutes: number): ShiftResult {
  const j = JOBS[id] as JobDef;
  const st = p.jobs[id]!;
  const rank = jobRank(p, id);
  const skill = p.skills[j.mainSkill].level;
  const perf = performanceMultiplier(p);
  const msgs: string[] = [];

  // Pay comes out of the village's coin.
  let pay = j.pay[rank]! * incomeMultiplier(state.village) * (0.85 + 0.3 * Math.min(1, skillFactor(skill)) * perf) * payFactor(state, j.profession) * (talent(p, "tireless") >= 3 ? 1.05 : 1);
  if (lateMinutes > 20) {
    pay *= 0.8;
    msgs.push("You were late, and it came out of your pay.");
  }

  // Shift event.
  if (rng.chance(0.3)) {
    const badLuck = p.traits.includes("badLuck") ? 0.65 : 0.4;
    if (rng.chance(badLuck)) {
      msgs.push(rng.pick(j.flavor.bad));
      if (rng.chance(0.5)) { pay *= 0.85; msgs.push("The boss docked your pay."); }
      p.needs.stress = Math.min(100, p.needs.stress + 5);
    } else {
      msgs.push(rng.pick(j.flavor.good));
      if (rng.chance(0.5)) { pay *= 1.3; msgs.push("You got a little extra for it."); }
      p.needs.stress = Math.max(0, p.needs.stress - 3);
    }
  }

  // Accidents: inexperience, tiredness, hunger and clumsiness all make them likelier.
  let risk = j.danger * (1 - Math.min(0.8, skill / 120));
  if (p.needs.energy < 30) risk *= 1.8;
  if (p.needs.hunger < 30) risk *= 1.2;
  if (p.traits.includes("clumsy")) risk *= 1.5;
  let injured = false;
  if (j.injuries.length && rng.chance(risk)) {
    const text = injure(p, rng, rng.pick(j.injuries), p.needs.energy < 20 ? 0.15 : 0);
    msgs.push(`Accident at work: ${text}.`);
    injured = true;
  }

  msgs.push(...coworkersBond(state, rng, j.location));
  pay = Math.max(1, Math.round(Math.min(pay, state.village.coin)));
  state.village.coin -= pay;
  p.money += pay;
  p.stats.moneyEarned += pay;
  p.stats.shiftsWorked++;
  st.shifts++;
  st.lastShiftDay = dayIndexOf(state.time);

  // XP: harder ranks teach more.
  const hours = j.shiftHours / 6;
  for (const [s, base] of Object.entries(j.skills) as [SkillId, number][]) trainSkill(p, s, base * hours, state.time, RANK_TASK_LEVEL[rank]);
  for (const [a, base] of Object.entries(j.attributes) as [AttributeId, number][]) trainAttribute(p, a, base * hours * 0.8, state.time, RANK_TASK_LEVEL[rank]! * 0.6);

  // Your work adds to the village's production.
  const def = PROFESSIONS[j.profession] as ProfessionDef;
  let runs = (j.shiftHours / 8) * skillFactor(skill) * perf;
  for (const [g, per] of Object.entries(def.inputs ?? {}) as [GoodId, number][]) runs = Math.min(runs, state.village.goods[g].stock / per);
  for (const [g, per] of Object.entries(def.inputs ?? {}) as [GoodId, number][]) state.village.goods[g].stock -= per * runs;
  for (const [g, per] of Object.entries(def.outputs ?? {}) as [GoodId, number][]) state.village.goods[g].stock += per * runs;

  // Perks: a share of what you made.
  for (const [g, q] of Object.entries(j.perks ?? {}) as [GoodId, number][]) {
    if (state.village.goods[g].stock >= q) {
      state.village.goods[g].stock -= q;
      p.inventory[g] = (p.inventory[g] ?? 0) + q;
    }
  }

  // Personality: some people love hard work, some hate it.
  const per = p.hidden.personality;
  if (per === "diligent" || per === "ambitious") p.needs.stress = Math.max(0, p.needs.stress - 3);
  if (per === "lazy" || per === "freespirit") p.needs.stress = Math.min(100, p.needs.stress + 4);

  const newRank = jobRank(p, id);
  if (newRank > rank) msgs.push(`You've been promoted to ${rankName(newRank).toLowerCase()}.`);
  msgs.unshift(`Shift done: earned ${pay} b.`);
  remember(p, `Worked a shift as a ${j.name.toLowerCase()}`);
  return { pay, messages: msgs, injured };
}

/** Fired after 4 days without showing up. */
export function checkMissedShifts(p: Player, today: number): string[] {
  const msgs: string[] = [];
  for (const id of Object.keys(p.jobs) as JobId[]) {
    const st = p.jobs[id]!;
    if (today - st.lastShiftDay > 4) {
      delete p.jobs[id];
      msgs.push(`You stopped showing up, so you've lost your job as a ${(JOBS[id] as JobDef).name.toLowerCase()}.`);
    }
  }
  return msgs;
}
