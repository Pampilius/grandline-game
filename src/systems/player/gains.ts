// What an action did (Zohaib, 2026-12-19: "if i train it doesn't really say what i gain"). Take a
// snapshot of the player before an action and compare after: skills and attributes (with progress to
// the next level), style XP, proficiency, talents you're working towards, money, things gained or
// used up, needs, body, jobs, people and reputation. No DOM: the UI draws the result.
import type { GameState } from "../../core/state";
import { GOODS, type GoodId } from "../../data/goods";
import { JOBS, type JobId } from "../../data/jobs";
import { STYLES, styleCost, type StyleId } from "../../data/moves";
import { REP_INFO, type RepTag } from "../../data/people";
import { ATTRIBUTES, type AttributeId, SKILLS, type SkillId } from "../../data/skills";
import { TALENTS, type TalentDef, type TalentId } from "../../data/talents";
import { PROFICIENCIES, type Proficiency } from "../../data/gear";
import { talentProgress } from "../growth/talents";
import { healthFraction } from "./health";
import { xpToNext } from "./progress";

export interface Snapshot {
  skills: Record<string, number>;
  attrs: Record<string, number>;
  styles: Record<string, { level: number; xp: number }>;
  prof: Record<string, number>;
  talents: Record<string, { level: number; progress: number }>;
  money: number;
  inv: Record<string, number>;
  gear: number;
  hunger: number;
  energy: number;
  stress: number;
  health: number;
  sore: number;
  injuries: number;
  shifts: Record<string, number>;
  closeness: Record<number, number>;
  deeds: Record<string, number>;
  time: number;
}

export type GainKind = "skill" | "attr" | "style" | "prof" | "talent" | "money" | "item" | "need" | "body" | "job" | "people" | "rep";

export interface Gain {
  kind: GainKind;
  /** "Athletics", "Energy", "Money"... */
  label: string;
  /** The change, in the gain's own units (levels, points, bronze, kg). */
  delta: number;
  /** "+0.38", "−18", "+24 b". */
  amount: string;
  /** Is this good for you? (Spending energy isn't "bad", but it's shown as a cost.) */
  good: boolean;
  /** Where it stands now, e.g. "12.6", or "4 of 8". */
  now?: string;
  /** Progress towards the next level or unlock, 0–1. */
  progress?: number;
  /** What the progress is towards: "level 13", "Second Wind". */
  towards?: string;
}

const lvl = (s: { level: number; xp: number }) => s.level + Math.min(0.999, s.xp / xpToNext(s.level));

export function snapshot(state: GameState): Snapshot {
  const p = state.player!;
  const skills: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.skills)) skills[k] = lvl(v);
  const attrs: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.attributes)) attrs[k] = lvl(v);
  const styles: Record<string, { level: number; xp: number }> = {};
  for (const [k, v] of Object.entries(p.combat.styles)) styles[k] = { level: v.level, xp: v.xp };
  const prof: Record<string, number> = { ...(p.combat.prof as Record<string, number>) };
  const talents: Record<string, { level: number; progress: number }> = {};
  for (const id of Object.keys(TALENTS) as TalentId[]) talents[id] = { level: p.talents.levels[id] ?? 0, progress: talentProgress(state, id) };
  const shifts: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.jobs)) if (v) shifts[k] = v.shifts;
  const closeness: Record<number, number> = {};
  for (const n of state.people.npcs) if (n.player.met) closeness[n.id] = n.player.closeness;
  return {
    skills, attrs, styles, prof, talents, money: p.money, inv: { ...(p.inventory as Record<string, number>) }, gear: p.combat.gear.length,
    hunger: p.needs.hunger, energy: p.needs.energy, stress: p.needs.stress, health: healthFraction(p, state.time), sore: p.body.sore,
    injuries: p.health.injuries.length, shifts, closeness, deeds: { ...(state.people.deeds as Record<string, number>) }, time: state.time,
  };
}

const sign = (n: number, digits = 0) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(digits)}`;

export function diffGains(state: GameState, a: Snapshot, b: Snapshot = snapshot(state)): Gain[] {
  const out: Gain[] = [];
  // Skills and attributes, with progress to the next whole level.
  const levels = (kind: "skill" | "attr", before: Record<string, number>, after: Record<string, number>, name: (k: string) => string) => {
    for (const k of Object.keys(after)) {
      const d = (after[k] ?? 0) - (before[k] ?? 0);
      if (Math.abs(d) < 0.005) continue;
      const now = after[k]!;
      const whole = Math.floor(now);
      out.push({
        kind, label: name(k), delta: d, amount: sign(d, 2), good: d > 0, now: now.toFixed(2),
        progress: now - whole,
        towards: Math.floor(before[k] ?? 0) < whole ? `level ${whole} reached!` : `level ${whole + 1}${d > 0 ? ` (~${Math.max(1, Math.ceil((whole + 1 - now) / d))} more like this)` : ""}`,
      });
    }
  };
  levels("skill", a.skills, b.skills, (k) => SKILLS[k as SkillId]?.name ?? k);
  levels("attr", a.attrs, b.attrs, (k) => ATTRIBUTES[k as AttributeId]?.name ?? k);
  // Combat styles: XP into a pool you spend to raise the style.
  for (const k of Object.keys(b.styles)) {
    const x0 = a.styles[k], x1 = b.styles[k]!;
    if (!x0) continue;
    const gained = x1.level > x0.level ? x1.xp + 1 : x1.xp - x0.xp;
    if (Math.abs(gained) < 0.05 && x1.level === x0.level) continue;
    const cost = styleCost(x1.level);
    out.push({
      kind: "style", label: `${STYLES[k as StyleId]?.name ?? k} style`, delta: gained, amount: `${sign(gained, 1)} XP`, good: gained > 0,
      now: `${x1.xp.toFixed(1)} of ${cost} XP`, progress: Math.min(1, x1.xp / Math.max(1, cost)), towards: x1.xp >= cost ? `ready to raise to ${x1.level + 1}` : `raising it to ${x1.level + 1}`,
    });
  }
  for (const k of Object.keys(b.prof)) {
    const d = (b.prof[k] ?? 0) - (a.prof[k] ?? 0);
    if (Math.abs(d) < 0.05) continue;
    out.push({ kind: "prof", label: `${PROFICIENCIES[k as Proficiency]?.name ?? k} proficiency`, delta: d, amount: sign(d, 1), good: d > 0, now: (b.prof[k] ?? 0).toFixed(1), progress: (b.prof[k] ?? 0) / 100, towards: "100" });
  }
  // Talents you're working towards.
  for (const id of Object.keys(b.talents) as TalentId[]) {
    const t0 = a.talents[id], t1 = b.talents[id]!;
    if (!t0 || (t1.progress <= t0.progress && t1.level === t0.level)) continue;
    const def = TALENTS[id] as TalentDef;
    const need = def.need[Math.min(2, t1.level)] ?? 0;
    if (t1.level > t0.level) out.push({ kind: "talent", label: def.name, delta: 1, amount: t0.level ? `level ${t1.level}` : "unlocked!", good: true, now: def.effect[t1.level - 1] ?? "" });
    else if (t1.level < 3) out.push({ kind: "talent", label: def.name, delta: t1.progress - t0.progress, amount: sign(t1.progress - t0.progress), good: true, now: `${t1.progress} of ${need}`, progress: Math.min(1, t1.progress / Math.max(1, need)), towards: def.unlock.replace("{n}", String(need)) });
  }
  // Money and things.
  const dm = b.money - a.money;
  if (Math.abs(dm) >= 0.5) out.push({ kind: "money", label: "Money", delta: dm, amount: `${sign(dm)} b`, good: dm > 0, now: `${Math.floor(b.money)} b` });
  for (const k of new Set([...Object.keys(a.inv), ...Object.keys(b.inv)])) {
    const d = (b.inv[k] ?? 0) - (a.inv[k] ?? 0);
    if (Math.abs(d) < 0.05) continue;
    const g = GOODS[k as GoodId];
    out.push({ kind: "item", label: g?.name ?? k, delta: d, amount: `${sign(d, d % 1 ? 1 : 0)}${g ? ` ${g.unit}` : ""}`, good: d > 0 });
  }
  if (b.gear !== a.gear) out.push({ kind: "item", label: "Gear", delta: b.gear - a.gear, amount: `${sign(b.gear - a.gear)} item${Math.abs(b.gear - a.gear) > 1 ? "s" : ""}`, good: b.gear > a.gear });
  // Your body and needs.
  const need = (label: string, d: number, upIsGood: boolean, now: number) => {
    if (Math.abs(d) < 1) return;
    out.push({ kind: "need", label, delta: d, amount: sign(d), good: upIsGood ? d > 0 : d < 0, now: `${Math.round(now)}` });
  };
  need("Energy", b.energy - a.energy, true, b.energy);
  need("Hunger", b.hunger - a.hunger, true, b.hunger);
  need("Stress", b.stress - a.stress, false, b.stress);
  if (Math.abs(b.health - a.health) >= 0.01) out.push({ kind: "body", label: "Health", delta: b.health - a.health, amount: `${sign((b.health - a.health) * 100)}%`, good: b.health > a.health, now: `${Math.round(b.health * 100)}%` });
  if (Math.abs(b.sore - a.sore) >= 2) out.push({ kind: "body", label: "Soreness", delta: b.sore - a.sore, amount: sign(b.sore - a.sore), good: b.sore < a.sore, now: `${Math.round(b.sore)}` });
  if (b.injuries > a.injuries) out.push({ kind: "body", label: "Injuries", delta: b.injuries - a.injuries, amount: `+${b.injuries - a.injuries}`, good: false });
  // Jobs: shifts towards a raise.
  for (const k of Object.keys(b.shifts)) {
    const d = (b.shifts[k] ?? 0) - (a.shifts[k] ?? 0);
    if (d <= 0) continue;
    out.push({ kind: "job", label: JOBS[k as JobId]?.name ?? k, delta: d, amount: `+${d} shift${d > 1 ? "s" : ""}`, good: true, now: `${b.shifts[k]} worked` });
  }
  // People: who likes you more (or less).
  for (const id of Object.keys(b.closeness).map(Number)) {
    const d = (b.closeness[id] ?? 0) - (a.closeness[id] ?? b.closeness[id] ?? 0);
    if (Math.abs(d) < 1) continue;
    const n = state.people.npcs.find((x) => x.id === id);
    out.push({ kind: "people", label: n ? n.first : "Someone", delta: d, amount: `${sign(d)} closeness`, good: d > 0, now: `${Math.round(b.closeness[id] ?? 0)}` });
  }
  // What the village says about you.
  for (const k of Object.keys(b.deeds)) {
    const d = (b.deeds[k] ?? 0) - (a.deeds[k] ?? 0);
    if (Math.abs(d) < 1) continue;
    const info = REP_INFO[k as RepTag];
    out.push({ kind: "rep", label: `Known as ${info?.name ?? k}`, delta: d, amount: sign(d), good: (info?.good ?? true) === d > 0 });
  }
  // Most interesting first: growth, then progress, then the rest.
  const order: GainKind[] = ["talent", "skill", "attr", "style", "prof", "job", "money", "item", "people", "rep", "body", "need"];
  return out.sort((x, y) => order.indexOf(x.kind) - order.indexOf(y.kind) || Math.abs(y.delta) - Math.abs(x.delta));
}

/** One line for the log: "Athletics +0.38, Strength +0.10 · Energy −18 · +24 b". */
export function gainsLine(gains: Gain[]): string {
  if (!gains.length) return "";
  return gains.slice(0, 8).map((g) => (g.kind === "money" ? g.amount : `${g.label} ${g.amount}`)).join(", ");
}
