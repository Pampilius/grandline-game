// Talents (design 04 §7): unlocked by achievements, 3 levels, equipped into slots. No DOM.
import { MAX_TALENT_SLOTS, type TalentDef, type TalentId, TALENT_IDS, TALENTS } from "../../data/talents";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { living } from "../people/gossip";
import { playerTier } from "../people/talk";
import { ageYears } from "../player/progress";
import type { Player } from "../player/types";

export interface TalentState {
  /** Unlocked level (1–3) per talent. */
  levels: Partial<Record<TalentId, number>>;
  /** Talents in your slots. */
  equipped: TalentId[];
  /** Active talents: the day you last used a once-a-day one. */
  usedDay: Partial<Record<TalentId, number>>;
}

export function newTalents(): TalentState {
  return { levels: {}, equipped: [], usedDay: {} };
}

/** Talent level if it's equipped, else 0. */
export function talent(p: Player, id: TalentId): number {
  return p.talents.equipped.includes(id) ? p.talents.levels[id] ?? 0 : 0;
}

/** Slots: 3 to start; +1 at 16, +1 at Power tier 3, +1 once you've earned 6 talent levels. */
export function talentSlots(state: GameState): number {
  const p = state.player!;
  let n = 3;
  if (ageYears(p, state.time) >= 16) n++;
  if (playerTier(p) >= 3) n++;
  if (Object.values(p.talents.levels).reduce((s, l) => s + (l ?? 0), 0) >= 6) n++;
  return Math.min(MAX_TALENT_SLOTS, n);
}

/** Progress toward a talent's next level. */
export function talentProgress(state: GameState, id: TalentId): number {
  const p = state.player!;
  const def = TALENTS[id] as TalentDef;
  if (def.counter === "friends") return living(state).filter((n) => n.player.closeness >= 25).length;
  if (def.counter === "shifts") return p.stats.shiftsWorked;
  return p.combat.counters[def.counter] ?? 0;
}

export function unlockText(id: TalentId, level: number): string {
  const def = TALENTS[id] as TalentDef;
  return def.unlock.replace("{n}", String(def.need[Math.min(2, level)]));
}

/** Check for new talent levels. Returns announcements. Called daily and after fights. */
export function checkTalents(state: GameState): string[] {
  const p = state.player!;
  p.combat.counters.peakMoney = Math.max(p.combat.counters.peakMoney ?? 0, Math.floor(p.money));
  const out: string[] = [];
  for (const id of TALENT_IDS) {
    const def = TALENTS[id] as TalentDef;
    const cur = p.talents.levels[id] ?? 0;
    if (cur >= 3) continue;
    const have = talentProgress(state, id);
    let lvl = cur;
    while (lvl < 3 && have >= def.need[lvl]!) lvl++;
    if (lvl > cur) {
      p.talents.levels[id] = lvl;
      if (cur === 0 && p.talents.equipped.length < talentSlots(state)) p.talents.equipped.push(id);
      out.push(cur === 0 ? `New talent: ${def.name}! ${def.effect[0]}` : `${def.name} is now level ${lvl}: ${def.effect[lvl - 1]}`);
    }
  }
  return out;
}

export function equipTalent(state: GameState, id: TalentId, on: boolean): string {
  const p = state.player!;
  const def = TALENTS[id] as TalentDef;
  if (!on) { p.talents.equipped = p.talents.equipped.filter((t) => t !== id); return `You set ${def.name} aside.`; }
  if (!p.talents.levels[id]) return "You haven't earned that talent yet.";
  if (p.talents.equipped.includes(id)) return "It's already in use.";
  if (p.talents.equipped.length >= talentSlots(state)) return "All your talent slots are full.";
  p.talents.equipped.push(id);
  return `${def.name} is in use.`;
}

/** Can an active talent be used right now (outside of the fight's own once-per-fight check)? */
export function talentReadyToday(state: GameState, id: TalentId): boolean {
  const def = TALENTS[id] as TalentDef;
  if (def.cooldown !== "day") return true;
  return state.player!.talents.usedDay[id] !== toDate(state.time).dayIndex;
}
