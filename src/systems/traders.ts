// Trader ships (design 08 §3): they arrive every 7–20 days, stay 2–4 days, buy the
// village's surplus and sell imports at outside-world prices plus their margin.
import { areaDef } from "../data/areaTypes";
import { GOOD_IDS, GOODS, type GoodId } from "../data/goods";
import { CAPTAIN_NAMES, TRADER_SHIPS } from "../data/names";
import type { Rng } from "../core/rng";
import { seasonOfDay } from "../core/time";
import type { GameState, Trader } from "../core/state";
import { clamp, desiredStock } from "./economy";

export function outsidePrice(state: GameState, g: GoodId): number {
  return GOODS[g].base * state.world.outside[g];
}

/** Outside prices wander slowly, pulled back toward normal. */
export function driftOutsidePrices(state: GameState, rng: Rng): void {
  for (const g of GOOD_IDS) {
    const f = state.world.outside[g];
    const shock = (rng.next() - 0.5) * 0.06;
    state.world.outside[g] = clamp(f + shock + (1 - f) * 0.03, 0.6, 1.6);
  }
}

export function scheduleNextTrader(state: GameState, rng: Rng, fromDay: number): void {
  const [lo, hi] = areaDef(state.village.area).traderInterval;
  let gap = rng.int(lo, hi);
  if (seasonOfDay(fromDay) === "Winter") gap += 3;
  // High harbour fees keep traders away (harbourmaster's decision).
  gap = Math.round(gap * (state.people?.policy.harbourFee ?? 1));
  state.world.nextTraderDay = fromDay + gap;
}

export function createTrader(state: GameState, rng: Rng): Trader {
  const cargo: Partial<Record<GoodId, number>> = {};
  for (const g of GOOD_IDS) {
    if (!GOODS[g].importable) continue;
    // Bring enough of each import for a couple of weeks, give or take.
    const want = desiredStock(g, state.village.goods[g].demand);
    const amount = Math.round(want * (0.4 + rng.next() * 1.4));
    if (amount > 0) cargo[g] = amount;
  }
  return {
    ship: rng.pick(TRADER_SHIPS),
    captain: rng.pick(CAPTAIN_NAMES),
    margin: 0.1 + rng.next() * 0.15,
    daysLeft: rng.int(2, 4),
    exportSpaceKg: rng.int(3000, 7000),
    cargo,
    boughtValue: 0,
    soldValue: 0,
  };
}

/** One day of trading while a ship is in port. Returns a short summary or null. */
export function tradeDay(state: GameState): void {
  const t = state.world.trader;
  if (!t) return;
  const v = state.village;
  // Exports: the trader buys what the village has too much of.
  for (const g of GOOD_IDS) {
    const s = v.goods[g];
    const def = GOODS[g];
    if (def.spoil > 0.05) continue; // fresh food doesn't survive the voyage
    const pay = outsidePrice(state, g) * (1 - t.margin);
    const desired = desiredStock(g, s.demand);
    if (s.stock > desired * 1.1 && s.price <= pay) {
      const qty = Math.floor(Math.min(s.stock - desired, t.exportSpaceKg / def.weight));
      if (qty <= 0) continue;
      s.stock -= qty;
      t.exportSpaceKg -= qty * def.weight;
      v.coin += qty * pay;
      t.boughtValue += qty * pay;
    }
  }
  // Imports: the trader sells what the village lacks, if the village can pay.
  for (const g of GOOD_IDS) {
    const have = t.cargo[g] ?? 0;
    if (have <= 0) continue;
    const s = v.goods[g];
    const sell = outsidePrice(state, g) * (1 + t.margin);
    const desired = desiredStock(g, s.demand);
    if (s.stock < desired * 0.9 || s.price > sell * 1.05) {
      const budget = v.coin * 0.25;
      const qty = Math.floor(Math.min(desired * 1.2 - s.stock, have, budget / sell));
      if (qty <= 0) continue;
      s.stock += qty;
      t.cargo[g] = have - qty;
      v.coin -= qty * sell;
      t.soldValue += qty * sell;
    }
  }
  v.coin = Math.max(0, v.coin);
}
