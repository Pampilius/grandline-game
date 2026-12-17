// Training (design 05 §6): no gyms. Logs, rocks, sand, cliffs, the sea, a straw dummy, other people.
// Every method has a ceiling (past it, it teaches almost nothing). Muscle needs protein and rest;
// training while exhausted or sore risks sprains and torn muscles. Boosters can help.
import type { AttributeId, SkillId } from "../../data/skills";
import type { StyleId } from "../../data/moves";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { injure } from "../player/health";
import { trainAttribute, trainSkill } from "../player/progress";
import type { Player } from "../player/types";
import { gainStyleXp, hasKit, styleName } from "../combat/gear";
import { boostMult } from "./boosters";

const MUSCLE: AttributeId[] = ["strength", "toughness", "endurance"];

/** How much physical training teaches right now for an attribute. */
export function trainingMult(p: Player, time: number, attr: AttributeId): number {
  let m = boostMult(p, time, "training");
  if (MUSCLE.includes(attr)) m *= (0.7 + 0.3 * (p.body.protein ?? 0.6)) * boostMult(p, time, "muscle");
  if ((p.body.sore ?? 0) >= 50) m *= 0.7;
  if (attr === "strength" && hasKit(p, "weightedVest")) m *= 1.2;
  return m;
}

export interface Workout {
  attrs?: Partial<Record<AttributeId, number>>;
  skills?: Partial<Record<SkillId, number>>;
  /** Style XP (small), only below a style level. */
  style?: { style: StyleId; xp: number; upTo: number };
  ceiling: number;
  hours: number;
  /** 0–2: how hard on the body (soreness). */
  strain: number;
  /** Chance of hurting yourself (before tiredness and soreness). */
  risk: number;
  injury?: "sprain" | "crush" | "bruise" | "cut";
  /** Extra severity for the injury (falls, rough sea). */
  sevBias?: number;
}

/** Do a workout. Returns lines. */
export function workout(state: GameState, rng: Rng, w: Workout): string[] {
  const p = state.player!;
  const out: string[] = [];
  for (const [a, base] of Object.entries(w.attrs ?? {}) as [AttributeId, number][]) {
    trainAttribute(p, a, base * w.hours * trainingMult(p, state.time, a), state.time, w.ceiling);
  }
  for (const [sk, base] of Object.entries(w.skills ?? {}) as [SkillId, number][]) trainSkill(p, sk, base * w.hours * boostMult(p, state.time, "training"), state.time, w.ceiling);
  if (w.style) {
    const st = p.combat.styles[w.style.style];
    const got = gainStyleXp(p, w.style.style, w.style.xp * w.hours * (st.level < w.style.upTo ? 1 : 0.05));
    if (got >= 1) out.push(`+${Math.round(got)} ${styleName(w.style.style)} XP.`);
    else out.push(`It doesn't teach you much ${styleName(w.style.style)} any more. You need a real opponent.`);
  }
  if (hasKit(p, "weightedVest") && w.strain > 0) p.needs.energy = Math.max(0, p.needs.energy - 4 * w.hours);
  p.body.sore = Math.min(100, (p.body.sore ?? 0) + 12 * w.strain * w.hours);
  let danger = w.risk;
  if (p.needs.energy < 25) danger = Math.max(danger, 0.05) * 2;
  if ((p.body.sore ?? 0) >= 60) danger += 0.06;
  if (danger > 0 && rng.chance(danger)) {
    const kind = (p.body.sore ?? 0) >= 60 && w.injury === undefined ? "sprain" : w.injury ?? "sprain";
    out.push(`${(p.body.sore ?? 0) >= 60 ? "Your aching body gives way" : "You pushed too hard"}: ${injure(p, rng, kind, w.sevBias ?? 0)}.`);
  }
  if ((p.body.sore ?? 0) >= 60 && !out.some((l) => l.includes("aching"))) out.push("You're very sore. Rest, or you'll tear something.");
  return out;
}
