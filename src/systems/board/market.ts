// The weekly auction, the listing board and buy orders (design 08 §4). NPCs bid with their own
// money and wants; you can consign, list, and post orders.
import { GEAR, type GearDef, type GearId } from "../../data/gear";
import { GOODS, type GoodId } from "../../data/goods";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { addLog, isMarketDay } from "../simulation";
import { ageOf, fullName } from "../people/generate";
import { living, npcById } from "../people/gossip";
import { trainSkill } from "../player/progress";
import { advancePlayer } from "../player/time";
import { gearDef } from "../combat/gear";
import { atBoard, today } from "./contracts";
import { addDeed, itemName, itemValue, newItem } from "./deeds";
import type { Listing, Lot, LotItem } from "./types";

export function lotName(item: LotItem): string {
  return item.kind === "gear" ? itemName(item.item) : `${item.qty} ${GOODS[item.good].unit}${item.qty === 1 ? "" : "s"} of ${GOODS[item.good].name.toLowerCase()}`;
}

export function lotValue(state: GameState, item: LotItem): number {
  return item.kind === "gear" ? itemValue(item.item) : Math.round(state.village.goods[item.good].price * item.qty);
}

// ---------- The auction ----------
export function auctionPlace(state: GameState): "auctionHouse" | "square" {
  return state.village.locations.includes("auctionHouse") ? "auctionHouse" : "square";
}

export function auctionOpen(state: GameState): boolean {
  const h = toDate(state.time).hour;
  return isMarketDay(state) && h >= 10 && h < 14;
}

export function auctionBlocker(state: GameState): string | null {
  const p = state.player;
  if (!p || p.map) return "You're not in the village.";
  if (!isMarketDay(state)) return "The auction is on market day.";
  const h = toDate(state.time).hour;
  if (h < 10 || h >= 14) return "The auction runs 10:00–14:00 on market day.";
  if (p.location !== auctionPlace(state)) return `The auction is at the ${auctionPlace(state) === "square" ? "square" : "auction house"}.`;
  if (!state.board.lots.length) return "Nothing to sell this week.";
  return null;
}

function bidders(state: GameState, rng: Rng, lot: Lot): { id: number; max: number }[] {
  const day = today(state);
  const v = lot.value;
  const isWeapon = lot.item.kind === "gear" && gearDef(lot.item.item).slot === "weapon";
  const isGoods = lot.item.kind === "goods";
  const pool = living(state).filter((n) => {
    if (ageOf(n, day) < 18 || n.money < v * 0.3 || n.id === lot.seller || n.household === 0) return false;
    if (isGoods) return ["merchant", "shopkeeper", "innkeeper", "brewer", "baker"].includes(n.profession ?? "");
    if (isWeapon) return ["hunter", "guard", "woodcutter", "sailor", "marine"].includes(n.profession ?? "") || n.cls === "wealthy";
    return n.cls === "middle" || n.cls === "wealthy";
  });
  const out: { id: number; max: number }[] = [];
  for (let i = 0; i < 4 && pool.length; i++) {
    const n = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
    out.push({ id: n.id, max: Math.round(Math.min(n.money * 0.6, v * (0.5 + rng.next() * 0.75))) });
  }
  return out;
}

export function increment(current: number): number {
  return Math.max(2, Math.round(current * 0.1));
}

export function startAuction(state: GameState, rng: Rng): string[] {
  const blocked = auctionBlocker(state);
  if (blocked) return [blocked];
  const lot = state.board.lots[0]!;
  state.board.auction = { day: today(state), lot: 0, current: lot.start, leader: null, maxes: bidders(state, rng, lot), log: [`Lot 1: ${lotName(lot.item)}, from ${lot.sellerName}. Opening at ${lot.start} b.`] };
  return [];
}

export function currentLot(state: GameState): Lot | null {
  const a = state.board.auction;
  return a ? state.board.lots[a.lot] ?? null : null;
}

/** You bid: the opening price, or a raise over the leader. NPCs answer. */
export function bid(state: GameState, rng: Rng): void {
  const p = state.player!;
  const a = state.board.auction;
  const lot = currentLot(state);
  if (!a || !lot) return;
  const mine = a.leader === null ? a.current : a.current + increment(a.current);
  if (mine > p.money) { a.log.push("You can't cover that bid."); return; }
  a.current = mine;
  a.leader = -1;
  a.log.push(`You bid ${mine} b.`);
  trainSkill(p, "haggling", 0.3, state.time, 30);
  // The strongest interested villager answers if they still can.
  const rivals = a.maxes.filter((m) => m.max >= mine + increment(mine)).sort((x, y) => y.max - x.max);
  const top = rivals[0];
  if (top) {
    const second = rivals[1]?.max ?? 0;
    // They bid just enough to lead.
    a.current = Math.min(top.max, Math.max(mine + increment(mine), second));
    a.leader = top.id;
    const n = npcById(state, top.id);
    a.log.push(`${n ? fullName(n) : "Someone"} bids ${a.current} b.`);
  }
  advancePlayer(state, rng, 1, { kind: "social", effort: 0.5 });
}

/** Close the current lot ("Going, going, gone") and move to the next. */
export function hammer(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const a = state.board.auction;
  const lot = currentLot(state);
  if (!a || !lot) return [];
  const out: string[] = [];
  if (a.leader === null) {
    // Nobody spoke up yet: the villagers bid among themselves.
    const sorted = a.maxes.filter((m) => m.max >= lot.start).sort((x, y) => y.max - x.max);
    if (sorted[0]) { a.leader = sorted[0].id; a.current = Math.max(lot.start, Math.min(sorted[0].max, (sorted[1]?.max ?? lot.start) + increment(lot.start))); }
  }
  if (a.leader === -1) {
    p.money -= a.current;
    payout(state, lot, a.current);
    receive(state, lot.item);
    out.push(`Sold to you: ${lotName(lot.item)} for ${a.current} b.`);
    addLog(state, "you", `You won ${lotName(lot.item)} at the auction for ${a.current} b.`);
    if (lot.value >= 150) addDeed(state, { who: p.name, whoId: -1, what: `bought ${lotName(lot.item)} at auction`, tier: 0, rarity: lot.item.kind === "gear" ? (GEAR[lot.item.item.id] as GearDef).rarity ?? "Common" : "Common", where: "the auction", kind: "find" });
  } else if (a.leader !== null) {
    const n = npcById(state, a.leader);
    if (n) n.money = Math.max(0, n.money - a.current);
    payout(state, lot, a.current);
    out.push(`Sold to ${n ? fullName(n) : "someone"}: ${lotName(lot.item)} for ${a.current} b.`);
  } else {
    out.push(`No buyers for ${lotName(lot.item)}. It goes on the listing board.`);
    list(state, lot.item, lot.seller, lot.sellerName, Math.round(lot.value * 0.8), 7);
  }
  a.log.push(out[0]!);
  state.board.lots.splice(a.lot, 1);
  advancePlayer(state, rng, 5, { kind: "social", effort: 0.5 });
  const next = state.board.lots[a.lot];
  if (!next || !auctionOpen(state)) {
    state.board.auction = null;
    out.push("The auction is over for this week.");
    return out;
  }
  a.current = next.start;
  a.leader = null;
  a.maxes = bidders(state, rng, next);
  a.log.push(`Next: ${lotName(next.item)}, from ${next.sellerName}. Opening at ${next.start} b.`);
  return out;
}

function payout(state: GameState, lot: Lot, price: number): void {
  const fee = 0.1;
  if (lot.seller === -1) {
    state.player!.money += Math.round(price * (1 - fee));
    addLog(state, "you", `Your ${lotName(lot.item)} sold at auction for ${price} b (minus 10% fee).`);
  } else if (lot.seller !== null) {
    const n = npcById(state, lot.seller);
    if (n) n.money += price * (1 - fee);
  }
  state.village.coin += price * fee;
}

function receive(state: GameState, item: LotItem): void {
  const p = state.player!;
  if (item.kind === "gear") p.combat.gear.push(item.item);
  else p.inventory[item.good] = Math.round(((p.inventory[item.good] ?? 0) + item.qty) * 10) / 10;
}

/** Market day ends: whatever wasn't auctioned live is sold among the villagers. */
export function auctionDayEnd(state: GameState, rng: Rng): void {
  const b = state.board;
  b.auction = null;
  const lots = b.lots.splice(0, b.lots.length);
  for (const lot of lots) {
    const sorted = bidders(state, rng, lot).filter((m) => m.max >= lot.start).sort((x, y) => y.max - x.max);
    if (sorted[0]) {
      const price = Math.max(lot.start, Math.min(sorted[0].max, (sorted[1]?.max ?? lot.start) + increment(lot.start)));
      const n = npcById(state, sorted[0].id);
      if (n) n.money = Math.max(0, n.money - price);
      payout(state, lot, price);
    } else list(state, lot.item, lot.seller, lot.sellerName, Math.round(lot.value * 0.8), 7);
  }
}

export function consign(state: GameState, item: LotItem, start: number): string {
  const p = state.player!;
  if (item.kind === "gear") {
    p.combat.gear = p.combat.gear.filter((g) => g.uid !== item.item.uid);
    if (p.combat.equipped.weapon === item.item.uid) p.combat.equipped.weapon = null;
    if (p.combat.equipped.armour === item.item.uid) p.combat.equipped.armour = null;
  } else {
    p.inventory[item.good] = (p.inventory[item.good] ?? 0) - item.qty;
    if ((p.inventory[item.good] ?? 0) < 0.01) delete p.inventory[item.good];
  }
  state.board.lots.push({ id: state.board.nextId++, item, seller: -1, sellerName: "you", start: Math.max(1, Math.round(start)), value: lotValue(state, item) });
  return `${lotName(item)} will be sold at the next auction (opening at ${Math.round(start)} b, 10% fee).`;
}

// ---------- Listing board ----------
export function list(state: GameState, item: LotItem, seller: number | null, sellerName: string, price: number, days: number): Listing {
  const l: Listing = { id: state.board.nextId++, item, seller, sellerName, price: Math.max(1, Math.round(price)), until: today(state) + days };
  state.board.listings.push(l);
  if (state.board.listings.length > 20) state.board.listings.shift();
  return l;
}

export function listYours(state: GameState, item: LotItem, price: number, days = 10): string {
  const p = state.player!;
  if (!atBoard(state)) return "List things at the notice board in the square.";
  if (item.kind === "gear") {
    p.combat.gear = p.combat.gear.filter((g) => g.uid !== item.item.uid);
    if (p.combat.equipped.weapon === item.item.uid) p.combat.equipped.weapon = null;
    if (p.combat.equipped.armour === item.item.uid) p.combat.equipped.armour = null;
  }
  list(state, item, -1, "you", price, days);
  return `Listed ${lotName(item)} for ${Math.round(price)} b for ${days} days (5% fee when it sells).`;
}

export function buyListing(state: GameState, id: number): string {
  const p = state.player!;
  const l = state.board.listings.find((x) => x.id === id);
  if (!l) return "Gone.";
  if (!atBoard(state)) return "Buy at the notice board in the square.";
  if (l.seller === -1) {
    state.board.listings = state.board.listings.filter((x) => x.id !== id);
    receive(state, l.item);
    return "You take your listing down.";
  }
  if (p.money < l.price) return "You can't afford it.";
  p.money -= l.price;
  const n = l.seller !== null ? npcById(state, l.seller) : undefined;
  if (n) n.money += l.price;
  else state.village.coin += l.price;
  receive(state, l.item);
  state.board.listings = state.board.listings.filter((x) => x.id !== id);
  return `You bought ${lotName(l.item)} for ${l.price} b.`;
}

function listingsDaily(state: GameState, rng: Rng): void {
  const day = today(state);
  const keep: Listing[] = [];
  for (const l of state.board.listings) {
    const value = lotValue(state, l.item);
    if (l.seller === -1) {
      // Villagers browse your listings.
      if (rng.chance(0.25) && l.price <= value * (0.7 + rng.next() * 0.6)) {
        state.player!.money += Math.round(l.price * 0.95);
        state.village.coin += l.price * 0.05;
        addLog(state, "you", `Your ${lotName(l.item)} sold on the listing board for ${l.price} b.`);
        continue;
      }
      if (day >= l.until) { receive(state, l.item); addLog(state, "you", `Your listing for ${lotName(l.item)} expired; it's back in your things.`); continue; }
    } else {
      if (day >= l.until || rng.chance(0.06)) continue; // sold to someone else, or withdrawn
    }
    keep.push(l);
  }
  state.board.listings = keep;
}

// ---------- Buy orders ----------
export function postOrder(state: GameState, good: GoodId, qty: number, price: number, days: number): string {
  const p = state.player!;
  if (!atBoard(state)) return "Post orders at the notice board in the square.";
  const cost = Math.round(qty * price * 100) / 100;
  if (p.money < cost) return `You need ${Math.ceil(cost)} b up front.`;
  if (state.board.orders.filter((o) => o.buyer === -1).length >= 3) return "You can have 3 orders at most.";
  p.money -= cost;
  state.board.orders.push({ id: state.board.nextId++, buyer: -1, buyerName: "you", good, qty, filled: 0, price, until: today(state) + days, held: 0, escrow: cost });
  return `Posted: buying ${qty} ${GOODS[good].name.toLowerCase()} at ${price} b each. ${Math.ceil(cost)} b held until it's filled or expires.`;
}

export function collectOrder(state: GameState, id: number): string {
  const p = state.player!;
  const o = state.board.orders.find((x) => x.id === id);
  if (!o || o.buyer !== -1) return "Not yours.";
  if (!atBoard(state)) return "Collect at the notice board in the square.";
  const got = o.held;
  p.inventory[o.good] = Math.round(((p.inventory[o.good] ?? 0) + got) * 10) / 10;
  o.held = 0;
  let refund = 0;
  if (today(state) >= o.until || o.filled >= o.qty) {
    refund = o.escrow;
    p.money += refund;
    o.escrow = 0;
    state.board.orders = state.board.orders.filter((x) => x.id !== id);
  }
  return `You collect ${got} ${GOODS[o.good].name.toLowerCase()}${refund > 0.5 ? ` and ${Math.round(refund)} b left over` : ""}.`;
}

export function fillNpcOrder(state: GameState, id: number): string {
  const p = state.player!;
  const o = state.board.orders.find((x) => x.id === id);
  if (!o || o.buyer === -1) return "Gone.";
  if (!atBoard(state)) return "Sell at the notice board in the square.";
  const have = Math.floor(p.inventory[o.good] ?? 0);
  const n = Math.min(have, o.qty - o.filled);
  if (n <= 0) return `You don't have any ${GOODS[o.good].name.toLowerCase()}.`;
  const buyer = npcById(state, o.buyer);
  const pay = Math.round(n * o.price);
  p.inventory[o.good] = (p.inventory[o.good] ?? 0) - n;
  if ((p.inventory[o.good] ?? 0) < 0.01) delete p.inventory[o.good];
  p.money += pay;
  if (buyer) buyer.money = Math.max(0, buyer.money - pay);
  o.filled += n;
  if (o.filled >= o.qty) state.board.orders = state.board.orders.filter((x) => x.id !== id);
  return `You sold ${n} ${GOODS[o.good].name.toLowerCase()} to ${o.buyerName} for ${pay} b.`;
}

function ordersDaily(state: GameState, rng: Rng): void {
  const v = state.village;
  const day = today(state);
  for (const o of state.board.orders) {
    if (o.buyer !== -1 || o.filled >= o.qty || day >= o.until) continue;
    // Sellers fill your order when it beats the market price.
    const g = v.goods[o.good];
    const ratio = o.price / Math.max(0.01, g.price);
    if (ratio < 0.95) continue;
    const can = Math.floor(Math.min(o.qty - o.filled, g.stock * 0.12 * ratio * ratio, o.escrow / o.price + 1e-9));
    const n = Math.max(0, Math.min(can, rng.int(1, Math.max(1, can))));
    if (n <= 0) continue;
    g.stock -= n;
    o.filled += n;
    o.held += n;
    o.escrow = Math.max(0, o.escrow - n * o.price);
    v.coin += n * o.price;
  }
  // Villagers post their own orders now and then.
  const npcOrders = state.board.orders.filter((o) => o.buyer !== -1);
  for (const o of npcOrders) if (day >= o.until) state.board.orders = state.board.orders.filter((x) => x.id !== o.id);
  if (npcOrders.length < 3 && rng.chance(0.2)) {
    const wants: [GoodId, string[]][] = [["hides", ["tanner", "tailor"]], ["meat", ["innkeeper", "butcher"]], ["honey", ["baker", "herbalist"]], ["fish", ["fish_salter", "innkeeper"]], ["firewood", ["baker", "smith"]], ["medicine", ["doctor", "herbalist"]]];
    const [good, profs] = rng.pick(wants);
    const buyer = living(state).find((n) => n.profession && profs.includes(n.profession) && n.money > 30);
    if (buyer) {
      const price = Math.round(Math.max(GOODS[good].base, v.goods[good].price) * (1.25 + rng.next() * 0.3) * 10) / 10;
      state.board.orders.push({ id: state.board.nextId++, buyer: buyer.id, buyerName: fullName(buyer), good, qty: rng.int(2, 6), filled: 0, price, until: day + rng.int(7, 14), held: 0, escrow: 0 });
    }
  }
}

// ---------- Daily ----------
const RARE_BOOKS: GearId[] = ["navigatorLog", "fieldSurgery", "flurryBook", "archerBook", "knifeBook", "talesBook", "katana"];

export function marketDaily(state: GameState, rng: Rng, dayIndex: number): void {
  // The day that just ended was market day: settle the auction.
  if (dayIndex % 7 === state.village.marketDay) auctionDayEnd(state, rng);
  // Before market day: estates of the dead and traders' curiosities join the lots.
  if ((dayIndex + 1) % 7 === state.village.marketDay) {
    if (state.world.trader && rng.chance(0.6)) {
      const good = rng.pick(["spices", "rum", "honey", "tools"] as GoodId[]);
      state.board.lots.push({ id: state.board.nextId++, item: { kind: "goods", good, qty: rng.int(3, 8) }, seller: null, sellerName: `the trader ${state.world.trader.ship}`, start: Math.round(GOODS[good].base * 3), value: Math.round(state.village.goods[good].price * 5) });
    }
    // Now and then a trader brings a rare book (design 04 §5: rare books break ceilings, teach moves).
    if (state.world.trader && rng.chance(0.2)) {
      const item = newItem(state, rng.pick(RARE_BOOKS), 0.9 + rng.next() * 0.2);
      const value = (GEAR[item.id] as GearDef).price;
      state.board.lots.push({ id: state.board.nextId++, item: { kind: "gear", item }, seller: null, sellerName: `the trader ${state.world.trader.ship}`, start: Math.round(value * 0.35), value });
    }
    for (const n of state.people.npcs) {
      if (n.alive || !n.gone || n.gone.day < dayIndex - 7 || n.money < 20) continue;
      if (state.board.lots.some((l) => l.sellerName === `the estate of ${fullName(n)}`)) continue;
      const good = rng.pick(["clothing", "tools", "rope"] as GoodId[]);
      state.board.lots.push({ id: state.board.nextId++, item: { kind: "goods", good, qty: rng.int(1, 3) }, seller: null, sellerName: `the estate of ${fullName(n)}`, start: Math.round(GOODS[good].base), value: Math.round(GOODS[good].base * 2.5) });
    }
  }
  listingsDaily(state, rng);
  ordersDaily(state, rng);
}
