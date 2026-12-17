import { count } from "../combat/gear";
import { talent } from "../growth/talents";
// Buying and selling (design 08 §1, §3–4): the spread, Haggling, and shops' limited cash.
import { GOODS, type GoodId } from "../../data/goods";
import type { LocationId } from "../../data/locations";
import { SHOPS, type ShopDef } from "../../data/shops";
import type { GameState } from "../../core/state";
import type { Player } from "./types";
import { trainSkill } from "./progress";

/** 0–1: how good you are at getting a price (Haggling + half your Charisma). */
export function hagglePower(p: Player): number {
  return Math.min(1, (p.skills.haggling.level + p.attributes.charisma.level * 0.5) / 100);
}

function traitPriceFactor(p: Player): number {
  let f = 1;
  if (p.traits.includes("silverTongue")) f *= 0.97;
  if (p.traits.includes("notoriousFamily")) f *= 1.05;
  return f;
}

/** What you pay per unit. */
export function buyPrice(state: GameState, p: Player, g: GoodId): number {
  return state.village.goods[g].price * (1.25 - 0.22 * hagglePower(p)) * traitPriceFactor(p) * [1, 0.97, 0.95, 0.92][talent(p, "pennyPincher")]!;
}

/** What a shop pays you per unit (0 if it doesn't buy that good). */
export function sellPrice(state: GameState, p: Player, g: GoodId, shop: ShopDef): number {
  const listed = shop.buys === "all" || shop.buys.includes(g);
  if (!listed) return 0;
  const allCut = shop.buys === "all" && !shop.sells.includes(g) ? shop.buyAllFactor ?? 0.85 : 1;
  return ((state.village.goods[g].price * (0.55 + 0.3 * hagglePower(p)) * allCut) / traitPriceFactor(p)) * (1 + talent(p, "hagglersEye") * 0.04);
}

export function shopCash(state: GameState, loc: LocationId): number {
  return state.village.shopCash[loc] ?? 0;
}

/** Shops refill their cash from the village's coin each day. */
export function refreshShopCash(state: GameState): void {
  for (const [loc, def] of Object.entries(SHOPS) as [LocationId, ShopDef][]) {
    if (!state.village.locations.includes(loc)) continue;
    const target = state.village.coin * def.cashShare;
    const cur = state.village.shopCash[loc] ?? target;
    state.village.shopCash[loc] = Math.round(cur + (target - cur) * 0.5);
  }
}

export function carryWeight(p: Player): number {
  let w = 0;
  for (const [g, q] of Object.entries(p.inventory) as [GoodId, number][]) w += GOODS[g].weight * q;
  return w;
}

export function carryCapacity(p: Player): number {
  return 15 + p.attributes.strength.level * 0.5 + [0, 3, 6, 10][talent(p, "logCarrier")]!;
}

export interface TradeResult {
  ok: boolean;
  message: string;
}

export function buy(state: GameState, p: Player, loc: LocationId, g: GoodId, qty: number): TradeResult {
  const shop = SHOPS[loc];
  if (!shop || !shop.sells.includes(g)) return { ok: false, message: "They don't sell that here." };
  const stock = state.village.goods[g].stock;
  if (stock < qty) return { ok: false, message: `Only ${Math.floor(stock)} left in the village.` };
  const unit = buyPrice(state, p, g);
  const cost = Math.ceil(unit * qty);
  if (cost > p.money) return { ok: false, message: "You can't afford that." };
  if (carryWeight(p) + GOODS[g].weight * qty > carryCapacity(p) * 1.5) return { ok: false, message: "You can't carry that much." };
  p.money -= cost;
  state.village.coin += cost;
  state.village.shopCash[loc] = (state.village.shopCash[loc] ?? 0) + cost;
  state.village.goods[g].stock -= qty;
  p.inventory[g] = (p.inventory[g] ?? 0) + qty;
  trainSkill(p, "haggling", Math.min(3, cost / 40), state.time);
  count(p, "goodTrades");
  return { ok: true, message: `Bought ${qty} ${GOODS[g].unit}${qty === 1 ? "" : "s"} of ${GOODS[g].name.toLowerCase()} for ${cost} b.` };
}

export function sell(state: GameState, p: Player, loc: LocationId, g: GoodId, qty: number): TradeResult {
  const shop = SHOPS[loc];
  if (!shop) return { ok: false, message: "Nobody buys here." };
  const have = p.inventory[g] ?? 0;
  if (have < qty) return { ok: false, message: "You don't have that many." };
  const unit = sellPrice(state, p, g, shop);
  if (unit <= 0) return { ok: false, message: "They don't buy that here." };
  const value = Math.floor(unit * qty);
  if (value > shopCash(state, loc)) return { ok: false, message: "The shop doesn't have enough coin to buy that today." };
  p.money += value;
  state.village.coin = Math.max(0, state.village.coin - value);
  state.village.shopCash[loc] = shopCash(state, loc) - value;
  state.village.goods[g].stock += qty;
  const left = have - qty;
  if (left < 0.001) delete p.inventory[g];
  else p.inventory[g] = left;
  trainSkill(p, "haggling", Math.min(3, value / 40), state.time);
  count(p, "goodTrades");
  return { ok: true, message: `Sold ${qty} ${GOODS[g].unit}${qty === 1 ? "" : "s"} of ${GOODS[g].name.toLowerCase()} for ${value} b.` };
}
