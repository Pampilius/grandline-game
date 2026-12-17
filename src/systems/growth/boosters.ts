// Boosters (design 09 §3): timed bonuses from food, drink and aids. No DOM.
import { type BoostKind, type BoosterDef, type BoosterId, BOOSTER_IDS, BOOSTERS } from "../../data/boosters";
import type { GameState } from "../../core/state";
import { isFestival } from "../people/leaders";
import { eat } from "../player/needs";
import type { Player } from "../player/types";

export type { BoostKind };

export interface Buff {
  id: BoosterId;
  until: number;
}

function active(p: Player, time: number): Buff[] {
  return (p.buffs ?? []).filter((b) => b.until > time);
}

/** Multiplier from active boosters of a kind (1 = none). */
export function boostMult(p: Player, time: number, kind: BoostKind): number {
  let m = 1;
  for (const b of active(p, time)) m *= (BOOSTERS[b.id] as BoosterDef).boosts[kind] ?? 1;
  return m;
}

/** Flat bonus from active boosters of a kind (0 = none). */
export function boostFlat(p: Player, time: number, kind: BoostKind): number {
  let n = 0;
  for (const b of active(p, time)) n += (BOOSTERS[b.id] as BoosterDef).boosts[kind] ?? 0;
  return n;
}

export function activeBuffs(p: Player, time: number): { name: string; hoursLeft: number }[] {
  return active(p, time).map((b) => ({ name: (BOOSTERS[b.id] as BoosterDef).name, hoursLeft: Math.ceil((b.until - time) / 60) }));
}

export function boostersForSale(state: GameState, loc: string): BoosterId[] {
  return BOOSTER_IDS.filter((id) => {
    const d = BOOSTERS[id] as BoosterDef;
    if (!d.sold.includes(loc as never) || !state.village.locations.includes(loc as never)) return false;
    if (d.festival && !isFestival(state)) return false;
    if (d.desert && state.village.area !== "desertSteppe") return false;
    return true;
  });
}

export function boosterPrice(state: GameState, id: BoosterId): number {
  return Math.max(1, Math.round((BOOSTERS[id] as BoosterDef).price * Math.sqrt(state.village.goods.bread.price / 3)));
}

export function buyBooster(state: GameState, p: Player, id: BoosterId): string {
  const price = boosterPrice(state, id);
  if (p.money < price) return "You can't afford it.";
  p.money -= price;
  state.village.coin += price;
  p.boosters[id] = (p.boosters[id] ?? 0) + 1;
  return `You bought ${(BOOSTERS[id] as BoosterDef).name.toLowerCase()} for ${price} b. Use it when you need it.`;
}

/** Eat, drink or wear it now. */
export function useBooster(state: GameState, p: Player, id: BoosterId): string {
  if ((p.boosters[id] ?? 0) < 1) return "You don't have any.";
  const d = BOOSTERS[id] as BoosterDef;
  p.boosters[id] = (p.boosters[id] ?? 0) - 1;
  if ((p.boosters[id] ?? 0) <= 0) delete p.boosters[id];
  p.buffs = active(p, state.time).filter((b) => b.id !== id);
  p.buffs.push({ id, until: state.time + d.hours * 60 });
  if (d.food) eat(p, d.food, d.protein ?? false);
  return `${d.name}: ${d.description}`;
}

/** Called as time passes: buffs that ended may leave you sore. */
export function expireBuffs(p: Player, time: number): string[] {
  const out: string[] = [];
  for (const b of p.buffs ?? []) {
    if (b.until > time) continue;
    const d = BOOSTERS[b.id] as BoosterDef;
    if (d.sore) { p.body.sore = Math.min(100, (p.body.sore ?? 0) + 45); out.push(`The ${d.name.toLowerCase()} wears off. Every muscle aches.`); }
  }
  p.buffs = active(p, time);
  return out;
}
