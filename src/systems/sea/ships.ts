import type { Anchored, Heist, Scouted } from "./heist";
import type { Derelict, Hull } from "./shipwright";
// Leaving the island (design 15). Vessels you own, the boat shed, mooring, wear, the crew you sign
// on, provisions, and setting sail, which ends Phase 1. Also the other ways to sea: signing on with the
// trader, or stowing away on it.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { PITCH_PRICE, RANGE_TEXT, SHIP_NAMES, VESSEL_KINDS, VESSELS, type VesselKind } from "../../data/ships";
import type { SkillId } from "../../data/skills";
import { ageOf, fullName } from "../people/generate";
import { deed, hasRep, living, npcById } from "../people/gossip";
import { changeCloseness } from "../people/talk";
import type { Npc } from "../people/types";
import { wageFor } from "../people/followers";
import { injure } from "../player/health";
import { ageYears, trainSkill } from "../player/progress";
import { die } from "../player/time";

export type Origin = "bought" | "used" | "built" | "derelict" | "stolen" | "taken" | "commissioned";

export interface Vessel {
  id: number;
  kind: VesselKind;
  name: string;
  /** 0–100: wear and damage. */
  condition: number;
  /** 0–100: how well she was built. Below 40 she may founder. */
  quality: number;
  /** "harbour" (the village docks), the id of your base with a dock, or "out" on the island's shore. */
  where: "harbour" | number | "out";
  /** Where she is when she's "out": pulled up on a beach, or under you on the water. */
  out?: { x: number; y: number };
  origin: Origin;
  /** Unpaid mooring fees at the docks. */
  owed: number;
  /** The harbourmaster is holding her until you pay. */
  impounded: boolean;
  since: number;
}

export interface CrewMember {
  npc: number;
  kind: "friend" | "hired";
  wage: number;
  paidUntil: number;
  joined: number;
}

export interface ShedOffer {
  kind: VesselKind;
  used: boolean;
  condition: number;
  quality: number;
  price: number;
}

/** A ship ordered from the shipbuilders abroad through a trader captain. */
export interface Commission {
  kind: VesselKind;
  name: string;
  price: number;
  paid: number;
  /** Trader visits still to come before she arrives. */
  visits: number;
  captain: string;
  /** A crooked agent never comes back. Hidden. */
  crooked: boolean;
  /** She's here, waiting for the balance, until this day. */
  waitingUntil: number | null;
}

/** A used ship someone in the village (or passing through) wants to sell. */
export interface UsedOffer extends ShedOffer {
  seller: string;
  until: number;
}

export type DepartHow = "sailed" | "sailor" | "stowaway" | "pirates" | "stolen";

export interface Departure {
  day: number;
  how: DepartHow;
  vessel: { kind: VesselKind; name: string; origin: Origin } | null;
  crew: string[];
  hands: number;
  /** What happened on the way out, shown on the ending screen. */
  lines: string[];
}

export interface SeaState {
  vessels: Vessel[];
  nextId: number;
  crew: CrewMember[];
  /** Nameless deckhands signed on, and paid up to this day. */
  hands: number;
  handsPaidUntil: number;
  /** Provisions in person-days. */
  provisions: number;
  /** What the boat shed (and later the shipyard) has for sale this week. */
  shed: ShedOffer[];
  shedWeek: number;
  departed: Departure | null;
  commission: Commission | null;
  offer: UsedOffer | null;
  /** Was a trader in port yesterday (to notice arrivals)? */
  traderHere: boolean;
  /** A ship you're building or raising (one at a time). */
  hull: Hull | null;
  /** Wrecks worth saving that are out there (found or not). */
  derelicts: Derelict[];
  nextDerelict: number;
  /** Days of a hired shipwright's work left. */
  wrightDays: number;
  /** You've heard about the old hull in the sea cave. */
  hullRumour: boolean;
  /** Pirates or a Marine patrol at anchor. */
  anchored: Anchored[];
  nextAnchored: number;
  /** What you learned watching a ship, by target key. */
  scouted: Record<string, Scouted>;
  /** A fight aboard someone else's ship in progress. */
  heist: Heist | null;
  /** The night (day index) the smugglers' sloop is at their cove, or -1. */
  smugglersNight: number;
}

export const HAND_WAGE = 30;
export const ADVANCE_WEEKS = 4;
const day = (s: GameState) => toDate(s.time).dayIndex;

export function newSea(): SeaState {
  return { vessels: [], nextId: 1, crew: [], hands: 0, handsPaidUntil: 0, provisions: 0, shed: [], shedWeek: -1, departed: null, commission: null, offer: null, traderHere: false, hull: null, derelicts: [], nextDerelict: 1, wrightDays: 0, hullRumour: false, anchored: [], nextAnchored: 1, scouted: {}, heist: null, smugglersNight: -1 };
}

// ---------- Prices ----------
/** Ships cost more when timber, rope and cloth are dear. */
export function materialFactor(state: GameState): number {
  const g = state.village.goods;
  const r = (id: "timber" | "rope" | "cloth", base: number) => (g[id]?.price ?? base) / base;
  return Math.max(0.75, Math.min(1.5, 0.5 * r("timber", 20) + 0.25 * r("rope", 30) + 0.25 * r("cloth", 60)));
}

export function newPrice(state: GameState, kind: VesselKind): number {
  return Math.round((VESSELS[kind].price * materialFactor(state)) / 10) * 10;
}

export function pitchPrice(state: GameState): number {
  return Math.round(PITCH_PRICE * materialFactor(state));
}

/** What a vessel would fetch if you sold it. */
export function resaleValue(state: GameState, v: Vessel): number {
  return Math.round(newPrice(state, v.kind) * 0.5 * (0.3 + 0.7 * v.condition / 100) * (0.6 + 0.4 * v.quality / 100));
}

export function repairCost(state: GameState, v: Vessel): number {
  return Math.round(((100 - v.condition) / 100) * newPrice(state, v.kind) * 0.3);
}

export function vesselsAt(state: GameState, where: Vessel["where"]): Vessel[] {
  return state.sea.vessels.filter((v) => v.where === where);
}

export function seagoing(state: GameState): Vessel[] {
  return state.sea.vessels.filter((v) => VESSELS[v.kind].range !== "coast");
}

// ---------- The boat shed ----------
export function refreshShed(state: GameState, rng: Rng): void {
  const s = state.sea;
  s.shed = [];
  if (!state.village.locations.includes("boatShed") && !state.village.locations.includes("shipyard")) return;
  const kinds: VesselKind[] = ["rowboat", "sloop"];
  if (state.village.locations.includes("shipyard")) kinds.push("ship");
  for (const kind of kinds) {
    if (kind !== "ship" && !state.village.locations.includes("boatShed")) continue;
    s.shed.push({ kind, used: false, condition: 100, quality: rng.int(65, 85), price: newPrice(state, kind) });
    if (rng.chance(kind === "rowboat" ? 0.5 : kind === "sloop" ? 0.25 : 0.2)) {
      const condition = rng.int(30, 70);
      const frac = 0.4 + (condition - 30) / 40 * 0.3;
      s.shed.push({ kind, used: true, condition, quality: rng.int(40, 75), price: Math.round((newPrice(state, kind) * frac) / 10) * 10 });
    }
  }
}

export function shedBlocker(state: GameState, i: number): string | null {
  const p = state.player!;
  const o = state.sea.shed[i];
  if (!o) return "It's been sold.";
  if (p.location !== VESSELS[o.kind].soldAt) return VESSELS[o.kind].soldAt === "shipyard" ? "Go to the shipyard." : "Go to the boat shed.";
  if (p.money < o.price) return "You can't afford it.";
  return null;
}

export function buyFromShed(state: GameState, rng: Rng, i: number, name?: string): string {
  const why = shedBlocker(state, i);
  if (why) return why;
  const o = state.sea.shed[i]!;
  const p = state.player!;
  p.money -= o.price;
  state.village.coin += o.price;
  state.sea.shed.splice(i, 1);
  const v = addVessel(state, rng, o.kind, o.used ? "used" : "bought", o.condition, o.quality, name);
  return `You buy the ${VESSELS[o.kind].name.toLowerCase()} for ${o.price} b and name her the ${v.name}. She's moored at the docks.`;
}

export function addVessel(state: GameState, rng: Rng, kind: VesselKind, origin: Origin, condition: number, quality: number, name?: string, where: Vessel["where"] = "harbour"): Vessel {
  const s = state.sea;
  const clean = (name ?? "").replace(/[<>"&]/g, "").trim().slice(0, 24);
  const v: Vessel = { id: s.nextId++, kind, name: clean || rng.pick(SHIP_NAMES), condition, quality, where, origin, owed: 0, impounded: false, since: day(state) };
  s.vessels.push(v);
  return v;
}

export function sellVessel(state: GameState, id: number): string {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v) return "No such boat.";
  if (p.location !== "boatShed" && p.location !== "shipyard") return "Only the boatwright buys boats.";
  if (v.where !== "harbour") return "Bring her round to the docks first.";
  if (v.impounded) return "The harbourmaster is holding her.";
  const price = resaleValue(state, v);
  p.money += price;
  state.village.coin = Math.max(0, state.village.coin - price);
  state.sea.vessels = state.sea.vessels.filter((x) => x !== v);
  return `You sell the ${v.name} for ${price} b.`;
}

export function repairAtShed(state: GameState, id: number): string {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v) return "No such boat.";
  if (p.location !== "boatShed" && p.location !== "shipyard") return "Go to the boatwright.";
  if (v.where !== "harbour") return "She's not at the docks.";
  const c = repairCost(state, v);
  if (c <= 0) return "She doesn't need anything.";
  if (p.money < c) return `That would cost ${c} b.`;
  p.money -= c;
  state.village.coin += c;
  v.condition = 100;
  return `The boatwright's people patch the ${v.name} up for ${c} b.`;
}

export function payMooring(state: GameState, id: number): string {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v || v.owed <= 0) return "You owe nothing.";
  if (p.location !== "harbour") return "Pay at the docks.";
  if (p.money < v.owed) return `You owe ${v.owed} b.`;
  p.money -= v.owed;
  state.village.coin += v.owed;
  const was = v.impounded;
  v.owed = 0;
  v.impounded = false;
  return was ? `You pay the harbourmaster. The ${v.name} is yours to use again.` : "You pay the mooring.";
}

/** Move a vessel between the docks and your own dock (free mooring). */
export function moveVessel(state: GameState, id: number, to: "harbour" | number): string {
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v) return "No such boat.";
  if (v.impounded) return "The harbourmaster is holding her.";
  if (typeof to === "number" && !state.player!.building.bases.some((b) => b.id === to && b.structure === "dock")) return "You have no dock there.";
  v.where = to;
  return to === "harbour" ? `You bring the ${v.name} round to the village docks.` : `You take the ${v.name} round to your own dock. No more mooring fees.`;
}

/** The first of your docks, if you've built one. */
export function ownDock(state: GameState): number | null {
  return state.player!.building.bases.find((b) => b.structure === "dock")?.id ?? null;
}

// ---------- Ordering a ship from abroad, through a trader ----------
export const DEPOSIT = 0.3;

export function commissionKinds(state: GameState): VesselKind[] {
  const out: VesselKind[] = ["ship"];
  if (!state.village.locations.includes("boatShed")) out.unshift("sloop");
  return out;
}

export function commissionPrice(state: GameState, kind: VesselKind): number {
  return Math.round((newPrice(state, kind) * 1.15) / 10) * 10;
}

export function commissionBlocker(state: GameState, kind: VesselKind): string | null {
  const p = state.player!;
  if (p.location !== "harbour") return "Go to the docks.";
  if (!state.world.trader) return "There's no trader in port.";
  if (state.sea.commission) return "You already have a ship on order.";
  if (p.money < Math.ceil(commissionPrice(state, kind) * DEPOSIT)) return `The deposit is ${Math.ceil(commissionPrice(state, kind) * DEPOSIT)} b.`;
  return null;
}

export function orderShip(state: GameState, rng: Rng, kind: VesselKind, name?: string): string {
  const why = commissionBlocker(state, kind);
  if (why) return why;
  const p = state.player!;
  const t = state.world.trader!;
  const price = commissionPrice(state, kind);
  const deposit = Math.ceil(price * DEPOSIT);
  p.money -= deposit;
  const clean = (name ?? "").replace(/[<>"&]/g, "").trim().slice(0, 24) || rng.pick(SHIP_NAMES);
  state.sea.commission = {
    kind, name: clean, price, paid: deposit, visits: rng.int(2, 4), captain: t.captain,
    crooked: rng.chance(0.06 + (t.margin - 0.1) * 1.3), waitingUntil: null,
  };
  return `Captain ${t.captain} writes it all down: a ${VESSELS[kind].name.toLowerCase()} called the ${clean}, from the shipbuilders abroad, ${price} b in all. "${deposit} now. She'll come with one of the next few traders." You'll have to trust them.`;
}

export function payBalance(state: GameState, rng: Rng): string {
  const p = state.player!;
  const c = state.sea.commission;
  if (!c || c.waitingUntil === null) return "Nothing's waiting for you.";
  if (p.location !== "harbour") return "Go to the docks.";
  const owe = c.price - c.paid;
  if (p.money < owe) return `You owe ${owe} b on her.`;
  p.money -= owe;
  const v = addVessel(state, rng, c.kind, "commissioned", 100, rng.int(70, 90), c.name);
  state.sea.commission = null;
  return `You pay the last ${owe} b. The ${v.name} is yours: new rope, new canvas, smelling of pitch.`;
}

function commissionDaily(state: GameState, rng: Rng, out: string[]): void {
  const s = state.sea;
  const d = day(state);
  const c = s.commission;
  const arrived = !!state.world.trader && !s.traderHere;
  s.traderHere = !!state.world.trader;
  if (c && c.waitingUntil !== null && d > c.waitingUntil) {
    out.push(`Nobody paid for the ${c.name}, so she was sold to someone else. Your ${c.paid} b deposit is gone.`);
    s.commission = null;
    return;
  }
  if (!c || !arrived || c.waitingUntil !== null) return;
  c.visits--;
  if (c.visits > 0) { out.push(`The ${state.world.trader!.ship} brings word: your ${c.name} is ${c.visits === 1 ? "nearly ready" : "still on the slipway"}.`); return; }
  if (c.crooked) {
    out.push(`You ask every trader about the ${c.name}. Nobody has heard of her, or of an agent called Captain ${c.captain}. Your ${c.paid} b is gone.`);
    s.commission = null;
    return;
  }
  if (rng.chance(0.03)) {
    const back = Math.floor(c.paid / 2);
    state.player!.money += back;
    out.push(`Terrible news: the ${c.name} was lost in a storm on her way to you. The shipbuilders send back half your deposit (${back} b).`);
    s.commission = null;
    return;
  }
  c.waitingUntil = d + 14;
  out.push(`Your ship has come! The ${c.name} is at the docks. Pay the ${c.price - c.paid} b you still owe within 14 days, or she's sold to someone else.`);
}

// ---------- Used ships offered for sale ----------
const SELLERS = [
  "An old captain who says his knees won't take another voyage",
  "A widow whose husband's boat is rotting at the quay",
  "A merchant who owes money and needs coin fast",
  "A captain passing through who lost half his crew to fever",
];

function offerDaily(state: GameState, rng: Rng, out: string[]): void {
  const s = state.sea;
  const d = day(state);
  if (s.offer && d > s.offer.until) { s.offer = null; return; }
  if (s.offer || !rng.chance(0.015)) return;
  const kind: VesselKind = state.village.level >= 2 && rng.chance(0.3) ? "ship" : "sloop";
  const frac = 0.4 + rng.next() * 0.3;
  const condition = rng.int(25, 55);
  s.offer = { kind, used: true, condition, quality: rng.int(40, 75), price: Math.round((newPrice(state, kind) * frac) / 10) * 10, seller: rng.pick(SELLERS), until: d + 10 };
  out.push(`At the docks: ${s.offer.seller.charAt(0).toLowerCase()}${s.offer.seller.slice(1)} is selling a ${VESSELS[kind].name.toLowerCase()} for ${s.offer.price} b. She needs work. The offer stands for 10 days.`);
}

export function offerBlocker(state: GameState): string | null {
  const p = state.player!;
  const o = state.sea.offer;
  if (!o) return "Nothing's for sale.";
  if (p.location !== "harbour") return "Go to the docks.";
  if (p.money < o.price) return "You can't afford it.";
  return null;
}

export function buyOffer(state: GameState, rng: Rng, name?: string): string {
  const why = offerBlocker(state);
  if (why) return why;
  const o = state.sea.offer!;
  const p = state.player!;
  p.money -= o.price;
  state.village.coin += o.price;
  state.sea.offer = null;
  const v = addVessel(state, rng, o.kind, "used", o.condition, o.quality, name);
  return `You shake on it: ${o.price} b, and the ${VESSELS[o.kind].name.toLowerCase()} is yours. You name her the ${v.name}. She needs work.`;
}

// ---------- The crew ----------
export function crewNpcs(state: GameState): Npc[] {
  return state.sea.crew.map((c) => npcById(state, c.npc)).filter((n): n is Npc => !!n && n.alive && !n.gone);
}

export function onCrew(state: GameState, n: Npc): CrewMember | undefined {
  return state.sea.crew.find((c) => c.npc === n.id);
}

/** Everyone who'd sail: you, the crew who are fit to, and the deckhands. */
export function crewCount(state: GameState): number {
  return 1 + crewNpcs(state).filter((n) => n.injured <= 0 && n.sick <= 0).length + state.sea.hands;
}

export function crewWage(n: Npc): number {
  return Math.round(wageFor(n) * 1.5);
}

export function crewBlocker(state: GameState, n: Npc, kind: "friend" | "hired"): string | null {
  const p = state.player!;
  if (onCrew(state, n)) return "They've already signed on.";
  const age = ageOf(n, day(state));
  if (n.role) return "They have the village to run.";
  if (age < 14) return "They're too young.";
  if (age > 60) return "Their sailing days are over.";
  if (state.crime.wanted) return "\"With the militia after you? No.\"";
  if (state.sea.crew.length >= VESSELS.ship.maxCrew - 1) return "That's more crew than any ship you could have.";
  const w = n.willingness;
  if (kind === "friend") {
    if (n.player.closeness < 55) return "Only close friends would go to sea with you for nothing.";
    if (w === "never" || w === "unwilling") return "They'd never sail as a pirate. Not even with you.";
    if (w === "indifferent" && n.player.closeness < 85) return "\"My life is here. It'd take more than friendship to change that.\"";
    if (n.personality === "cautious" && n.player.closeness < 70) return "\"I'd need to trust you with my life out there.\"";
    return null;
  }
  if (age < 16) return "Too young to sign on for pay.";
  if (w === "never" || w === "unwilling") return "\"Sail with a pirate? Not for any money.\"";
  if (n.player.closeness < 5) return "They don't know you.";
  if (!seagoing(state).length) return "\"Show me the ship first.\"";
  if (p.money < crewWage(n) * ADVANCE_WEEKS) return `They want ${crewWage(n)} b a week, ${ADVANCE_WEEKS} weeks up front.`;
  return null;
}

export function signOn(state: GameState, n: Npc, kind: "friend" | "hired"): string {
  const why = crewBlocker(state, n, kind);
  if (why) {
    if (/pirate/i.test(why)) n.player.knowsSea = true;
    return why;
  }
  const p = state.player!;
  const d = day(state);
  const wage = kind === "hired" ? crewWage(n) : 0;
  if (wage) { p.money -= wage * ADVANCE_WEEKS; n.money += wage * ADVANCE_WEEKS; }
  state.sea.crew.push({ npc: n.id, kind, wage, paidUntil: d + ADVANCE_WEEKS * 7 - 1, joined: d });
  n.player.knowsSea = true;
  n.player.memories.push(kind === "friend" ? "Promised to sail with you when you leave" : `Signed on as your crew for ${wage} b a week`);
  return kind === "friend"
    ? (n.willingness === "eager" ? "\"Finally! Just tell me when.\"" : "\"...Alright. When you've got a ship, I'm in.\"")
    : `"${ADVANCE_WEEKS} weeks paid. I'm yours till the money runs out."`;
}

export function releaseCrew(state: GameState, npcId: number): string {
  const c = state.sea.crew.find((x) => x.npc === npcId);
  const n = npcById(state, npcId);
  if (!c || !n) return "They're not on your crew.";
  state.sea.crew = state.sea.crew.filter((x) => x !== c);
  if (c.kind === "friend") changeCloseness(n, -3);
  return `${n.first} is off your crew.`;
}

export function payCrew(state: GameState, npcId: number): string {
  const p = state.player!;
  const c = state.sea.crew.find((x) => x.npc === npcId);
  const n = npcById(state, npcId);
  if (!c || !n || c.kind !== "hired") return "Nothing to pay.";
  if (p.money < c.wage) return "You can't afford it.";
  p.money -= c.wage;
  n.money += c.wage;
  c.paidUntil = Math.max(c.paidUntil, day(state) - 1) + 7;
  return `You pay ${n.first} a week.`;
}

/** Nameless deckhands from the docks and the tavern: how many would sign on. */
export function handsAvailable(state: GameState): number {
  const w = state.village.workers;
  let n = Math.floor((w.sailor ?? 0) / 2) + Math.floor((w.dockhand ?? 0) / 4);
  if (hasRep(state, "thief") || hasRep(state, "violent")) n = Math.floor(n / 2);
  return Math.max(0, Math.min(8, n) - state.sea.hands);
}

export function hireHandsBlocker(state: GameState): string | null {
  const p = state.player!;
  if (p.location !== "harbour" && p.location !== "tavern") return "Deckhands are found at the docks and the tavern.";
  if (!seagoing(state).length) return "Nobody signs on without a ship to sign on to.";
  if (state.crime.wanted) return "Nobody honest signs on with someone the militia want.";
  if (handsAvailable(state) <= 0) return "Nobody else here wants to go.";
  if (p.money < HAND_WAGE * ADVANCE_WEEKS) return `A deckhand wants ${HAND_WAGE * ADVANCE_WEEKS} b up front.`;
  return null;
}

export function hireHand(state: GameState): string {
  const why = hireHandsBlocker(state);
  if (why) return why;
  const p = state.player!;
  const d = day(state);
  // Everyone's pay runs to the same day; a new hand is paid to then (at least 4 weeks).
  const until = Math.max(state.sea.handsPaidUntil, d + ADVANCE_WEEKS * 7 - 1);
  const weeks = Math.max(ADVANCE_WEEKS, Math.ceil((until - d + 1) / 7));
  p.money -= HAND_WAGE * weeks;
  state.village.coin += HAND_WAGE * weeks;
  state.sea.hands++;
  state.sea.handsPaidUntil = until;
  return `A weathered deckhand takes your ${HAND_WAGE * weeks} b and spits on the deal.`;
}

export function payHands(state: GameState): string {
  const p = state.player!;
  const cost = HAND_WAGE * state.sea.hands;
  if (!cost) return "No hands to pay.";
  if (p.money < cost) return "You can't afford it.";
  p.money -= cost;
  state.village.coin += cost;
  state.sea.handsPaidUntil = Math.max(state.sea.handsPaidUntil, day(state) - 1) + 7;
  return `You pay the deckhands a week (${cost} b).`;
}

// ---------- Provisions ----------
/** Price per person-day: salted fish, bread and water barrels. */
export function provisionPrice(state: GameState): number {
  const g = state.village.goods;
  return Math.round((0.4 * (g.salted_fish?.price ?? 9) + 1.5 * (g.bread?.price ?? 2) + 1) * 10) / 10;
}

export function provisionsNeeded(state: GameState, kind: VesselKind): number {
  return VESSELS[kind].provisionDays * crewCount(state);
}

export function buyProvisions(state: GameState, personDays: number): string {
  const p = state.player!;
  if (p.location !== "harbour") return "Provisions are loaded at the docks.";
  const n = Math.max(0, Math.floor(personDays));
  const cost = Math.ceil(n * provisionPrice(state));
  if (!n) return "Nothing to buy.";
  if (p.money < cost) return "You can't afford it.";
  p.money -= cost;
  state.village.coin += cost;
  state.sea.provisions += n;
  return `Barrels of salted fish, hard bread and water go aboard: ${n} days' worth for one person (${cost} b).`;
}

// ---------- Setting sail ----------
export interface SailCheck { label: string; ok: boolean; why?: string }

function bestSailing(state: GameState): { who: string; level: number } {
  const p = state.player!;
  let best = { who: "you", level: p.skills.sailing.level };
  for (const n of crewNpcs(state)) {
    const l = n.skills.sailing ?? 0;
    if (l > best.level) best = { who: n.first, level: l };
  }
  // Deckhands know their ropes.
  if (state.sea.hands > 0 && best.level < 20) best = { who: "a deckhand", level: 20 };
  return best;
}

export function sailChecks(state: GameState, v: Vessel): SailCheck[] {
  const p = state.player!;
  const def = VESSELS[v.kind];
  const w = state.weather.kind;
  const crew = crewCount(state);
  const need = provisionsNeeded(state, v.kind);
  const sail = bestSailing(state);
  const atBoat = v.where === "harbour" ? p.location === "harbour" : !!p.map && p.building.bases.some((b) => b.id === v.where && b.x === p.map!.x && b.y === p.map!.y);
  return [
    { label: `She can leave the island (${RANGE_TEXT[def.range]})`, ok: def.range !== "coast", why: "A rowboat can't leave the island." },
    { label: `You're aboard (${v.where === "harbour" ? "at the village docks" : v.where === "out" ? "she's pulled up on the shore" : "at your dock"})`, ok: atBoat && v.where !== "out", why: v.where === "out" ? "Moor her at the docks or your dock first." : "Go to where she's moored." },
    { label: `Seaworthy (condition ${Math.round(v.condition)}%, needs 60%)`, ok: v.condition >= 60 && !v.impounded, why: v.impounded ? "The harbourmaster is holding her." : "She'd never make it. Repair her first." },
    { label: `Crew ${crew} of ${def.crew} needed`, ok: crew >= def.crew, why: "Sign on more crew." },
    { label: `Provisions ${state.sea.provisions} of ${need} person-days`, ok: state.sea.provisions >= need, why: "Buy provisions at the docks." },
    { label: `Sailing ${Math.round(sail.level)} (${sail.who}), needs ${def.sailing}`, ok: sail.level >= def.sailing, why: "Nobody aboard can sail her." },
    { label: `Weather: ${w}`, ok: w !== "Storm" && !(v.kind === "sloop" && (w === "Rain" || w === "Fog")), why: v.kind === "sloop" ? "A sloop only sails in fair weather." : "Nobody sails into a storm." },
    { label: "You're not in jail or out cold", ok: !state.crime.jail && !p.dead && !p.captive, why: "" },
  ];
}

export function sailBlocker(state: GameState, v: Vessel): string | null {
  const bad = sailChecks(state, v).find((c) => !c.ok);
  return bad ? (bad.why || bad.label) : null;
}

/** Sail away. Badly built ships may founder on the way out. Returns lines (or the reason you can't). */
export function setSail(state: GameState, rng: Rng, id: number): string[] {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v) return ["No such ship."];
  const why = sailBlocker(state, v);
  if (why) return [why];
  const lines: string[] = [];
  // Badly built or battered ships can founder.
  const risk = Math.max(0, (40 - v.quality) / 50) + Math.max(0, (75 - v.condition) / 150);
  const sail = bestSailing(state);
  const def = VESSELS[v.kind];
  if (rng.chance(Math.max(0, risk - (sail.level - def.sailing) / 200))) return founder(state, rng, v);
  const crew = crewNpcs(state).filter((n) => n.injured <= 0 && n.sick <= 0);
  state.sea.provisions -= provisionsNeeded(state, v.kind);
  lines.push(`The ${v.name} slips her moorings ${toDate(state.time).hour < 7 ? "before dawn" : "on the tide"}.`);
  if (crew.length) lines.push(`${crew.map((n) => n.first).join(", ")} ${crew.length > 1 ? "are" : "is"} at the rail with you.`);
  trainSkill(p, "sailing", 4, state.time, 40);
  depart(state, "sailed", v, crew, lines);
  return lines;
}

function founder(state: GameState, rng: Rng, v: Vessel): string[] {
  const p = state.player!;
  const lines = [`Half a mile out, the ${v.name}'s seams open. She goes down by the head in minutes.`];
  state.sea.vessels = state.sea.vessels.filter((x) => x !== v);
  state.sea.provisions = 0;
  const swim = p.skills.swimming.level / 100 + p.attributes.endurance.level / 200 + 0.45;
  if (!rng.chance(Math.min(0.97, swim))) {
    die(state, `Drowned when the ${v.name} foundered off ${state.village.name}.`);
    return [...lines, "The water is very cold. You don't make it back."];
  }
  lines.push(injure(p, rng, "bruise"));
  p.needs.energy = Math.min(p.needs.energy, 5);
  p.location = "harbour";
  if (p.map) p.map = null;
  for (const n of crewNpcs(state)) {
    changeCloseness(n, -8);
    n.player.memories.push(`Nearly drowned when your ${v.name} sank`);
  }
  lines.push("You drag yourself up the shingle, half-drowned. Everyone made it ashore. The village will be talking about this for years.");
  return lines;
}

export function departNow(state: GameState, how: DepartHow, v: Vessel | null, crew: Npc[], lines: string[]): void {
  depart(state, how, v, crew, lines);
}

function depart(state: GameState, how: DepartHow, v: Vessel | null, crew: Npc[], lines: string[]): void {
  const p = state.player!;
  const d = day(state);
  for (const n of crew) {
    n.gone = { day: d, why: `Sailed away with ${p.name}${v ? ` on the ${v.name}` : ""}.` };
    n.player.memories.push("Left the island with you");
  }
  // Family and friends left behind.
  for (const n of living(state)) if (!n.gone && n.player.closeness >= 25) n.player.memories.push(`Watched you leave the island (day ${d})`);
  state.sea.departed = {
    day: d, how, vessel: v ? { kind: v.kind, name: v.name, origin: v.origin } : null,
    crew: crew.map((n) => fullName(n)), hands: how === "sailed" || how === "stolen" ? state.sea.hands : 0, lines,
  };
  if (v) state.sea.vessels = state.sea.vessels.filter((x) => x !== v);
  p.map = null;
  state.sea.crew = state.sea.crew.filter((c) => !crew.some((n) => n.id === c.npc));
  p.followers = p.followers.filter((f) => !crew.some((n) => n.id === f.npc));
}

export function departed(state: GameState): boolean {
  return !!state.sea?.departed;
}

// ---------- Other ways to sea: the trader ship ----------
export function traderOptions(state: GameState): { id: "signOn" | "stowAway"; label: string; detail: string; blocked: string | null }[] {
  const p = state.player!;
  const t = state.world.trader;
  if (p.location !== "harbour" || !t) return [];
  const age = ageYears(p, state.time);
  const h = toDate(state.time).hour;
  const night = h >= 22 || h < 4;
  return [
    {
      id: "signOn", label: `Sign on with the ${t.ship}`, detail: `Captain ${t.captain} sometimes takes on a hand. You'd leave everyone behind.`,
      blocked: age < 15 ? "\"Come back when you've a beard, kid.\"" : p.skills.sailing.level < 20 ? "You'd need Sailing 20 to be any use aboard." : state.crime.wanted ? "Not with the militia after you." : null,
    },
    {
      id: "stowAway", label: `Stow away on the ${t.ship}`, detail: "Slip aboard after dark and hide in the hold. Stealth and Agility. If they find you at sea...",
      blocked: night ? null : "Only after dark (22:00–04:00).",
    },
  ];
}

export function signOnTrader(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const o = traderOptions(state).find((x) => x.id === "signOn");
  if (!o || o.blocked) return [o?.blocked ?? "There's no ship in port."];
  const t = state.world.trader!;
  const chance = 0.25 + p.skills.sailing.level / 120 + p.attributes.charisma.level / 300 + (hasRep(state, "hardWorking") ? 0.1 : 0) - (hasRep(state, "thief") ? 0.25 : 0);
  if (!rng.chance(chance)) {
    return [`Captain ${t.captain} looks you over and shakes ${rng.chance(0.5) ? "his" : "her"} head. "Not this trip."`];
  }
  const lines = [`Captain ${t.captain} spits on ${rng.chance(0.5) ? "his" : "her"} palm and shakes your hand. You sail with the tide as the newest hand on the ${t.ship}.`];
  depart(state, "sailor", null, [], lines);
  return lines;
}

export function stowAway(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const o = traderOptions(state).find((x) => x.id === "stowAway");
  if (!o || o.blocked) return [o?.blocked ?? "There's no ship in port."];
  const t = state.world.trader!;
  const sneak = (p.skills.stealth.level + p.attributes.agility.level) / 2;
  trainSkill(p, "stealth" as SkillId, 2, state.time, 40);
  // Getting aboard unseen.
  if (!rng.chance(0.35 + sneak / 100)) {
    state.crime.suspicion = Math.min(100, state.crime.suspicion + 15);
    return ["A sailor on watch catches you halfway up the cable.", "They haul you off and throw you down on the dock. The militia will hear of it.", injure(p, rng, "bruise")];
  }
  const lines = [`You slip aboard the ${t.ship} in the dark and wedge yourself behind the water casks.`];
  // At sea: do they find you?
  if (rng.chance(0.3 + sneak / 140)) {
    lines.push("Nobody finds you until the island is long gone. By then it's too late to turn back.");
    depart(state, "stowaway", null, [], lines);
    return lines;
  }
  lines.push("On the third day the cook finds you.");
  const r = rng.next();
  if (r < 0.45) {
    lines.push(`Captain ${t.captain} puts you to work in the galley and the bilges for your passage.`);
    depart(state, "stowaway", null, [], lines);
  } else if (r < 0.8) {
    lines.push("They beat you black and blue and put you to work. You'll be put ashore at the next port.", injure(p, rng, "bruise", 0.3));
    depart(state, "stowaway", null, [], lines);
  } else {
    lines.push("The captain doesn't feed stowaways. Two sailors throw you over the side.");
    const swim = p.skills.swimming.level / 90 + p.attributes.endurance.level / 150 + 0.25;
    if (!rng.chance(Math.min(0.95, swim))) {
      die(state, `Thrown overboard from the ${t.ship}. Drowned within sight of ${state.village.name}.`);
      lines.push("You swim until you can't.");
      return lines;
    }
    lines.push("You swim for hours. Somehow, the current carries you back to the island.", injure(p, rng, "bruise"));
    p.needs.energy = Math.min(p.needs.energy, 3);
    p.location = "harbour";
    deed(state, "tough", 3, living(state).slice(0, 5).map((n) => n.id));
  }
  return lines;
}

// ---------- Days passing ----------
export function seaDaily(state: GameState, rng: Rng): string[] {
  const s = state.sea;
  const p = state.player;
  if (!p || s.departed) return [];
  const out: string[] = [];
  const d = day(state);
  const week = Math.floor(d / 7);
  if (s.shedWeek !== week) { s.shedWeek = week; refreshShed(state, rng); }
  commissionDaily(state, rng, out);
  offerDaily(state, rng, out);
  const storm = state.weather.kind === "Storm";
  for (const v of s.vessels) if (typeof v.where === "number" && !p.building.bases.some((b) => b.id === v.where)) {
    v.where = "harbour";
    v.since = d;
    out.push(`With your dock gone, the ${v.name} drifted. The harbour boys towed her in to the village docks.`);
  }
  for (const v of [...s.vessels]) {
    let wear = 0.06;
    if (storm) wear += v.where === "harbour" ? rng.next() * (v.kind === "ship" ? 2 : 4) : rng.next() * 3;
    v.condition = Math.max(0, v.condition - wear);
    if (v.condition <= 0) {
      s.vessels = s.vessels.filter((x) => x !== v);
      out.push(`The ${v.name} sank at her moorings. Nothing's left but a mast sticking out of the water.`);
      continue;
    }
    if (storm && wear > 2.5) out.push(`The storm knocked the ${v.name} about at her moorings (condition ${Math.round(v.condition)}%).`);
    if (v.where === "harbour" && (d - v.since) % 7 === 6) {
      v.owed += VESSELS[v.kind].mooring;
      if (!v.impounded && v.owed >= VESSELS[v.kind].mooring * 3) {
        v.impounded = true;
        out.push(`The harbourmaster has chained the ${v.name} to the quay until you pay the ${v.owed} b you owe.`);
      }
    }
  }
  // Crew: the dead and gone drop off; unpaid hired crew quit.
  for (const c of [...s.crew]) {
    const n = npcById(state, c.npc);
    if (!n || !n.alive || n.gone) { s.crew = s.crew.filter((x) => x !== c); continue; }
    if (c.kind === "hired" && d > c.paidUntil + 7) {
      s.crew = s.crew.filter((x) => x !== c);
      changeCloseness(n, -10);
      out.push(`${n.first} quit your crew. Nobody paid them for a week.`);
    }
    if (c.kind === "friend" && n.player.closeness < 40) {
      s.crew = s.crew.filter((x) => x !== c);
      out.push(`${n.first} doesn't want to sail with you any more.`);
    }
  }
  if (s.hands > 0 && d > s.handsPaidUntil + 7) {
    out.push(`Your ${s.hands} deckhand${s.hands > 1 ? "s" : ""} drifted off to other work. Nobody paid them.`);
    s.hands = 0;
  }
  return out;
}

/** Debug: a sloop at the docks, a deckhand, provisions and enough Sailing to leave. */
export function debugSloop(state: GameState, rng: Rng): string {
  const p = state.player!;
  addVessel(state, rng, "sloop", "bought", 100, 80, "Debug Gull");
  s(state).hands = Math.max(s(state).hands, 1);
  s(state).handsPaidUntil = day(state) + 27;
  s(state).provisions += 40;
  p.skills.sailing.level = Math.max(p.skills.sailing.level, 20);
  return "A sloop, a deckhand, provisions and Sailing 20.";
}
const s = (state: GameState) => state.sea;

export { VESSEL_KINDS };
