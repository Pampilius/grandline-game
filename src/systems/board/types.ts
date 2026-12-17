// The notice board, deeds, events and the village's trading floor (design 12, 08 §4).
// JSON-serializable; lives in GameState.board.
import type { CreatureId } from "../../data/creatures";
import type { GoodId } from "../../data/goods";
import type { LocationId } from "../../data/locations";
import type { GearItem } from "../combat/types";

export type ContractKind = "hunt" | "cull" | "clearBase" | "retrieve" | "find" | "guard" | "investigate" | "gather" | "deliver";

export interface Contract {
  id: number;
  kind: ContractKind;
  title: string;
  text: string;
  /** Who posted it (villager id) or a role/guild name. */
  poster: number | null;
  posterName: string;
  tier: number;
  pay: number;
  /** Day it must be done by; null = permanent. */
  deadline: number | null;
  status: "open" | "accepted" | "ready" | "done" | "failed" | "expired";
  haggled: boolean;
  posted: number;
  /** What it's about. */
  creature?: CreatureId;
  count?: number;
  /** Groups spawned for it. */
  groups?: number[];
  site?: number;
  tile?: { x: number; y: number };
  good?: GoodId;
  qty?: number;
  location?: LocationId;
  /** Lost item it's about. */
  lostId?: number;
  /** Progress counter (nights guarded, groups beaten…). */
  progress: number;
  need: number;
  /** Find: the missing person is with you. */
  carrying?: boolean;
  /** Find: day they'll die out there. */
  doom?: number;
}

export interface LostItem {
  id: number;
  item: GearItem;
  /** Who lost it (villager id) or a name. */
  ownerName: string;
  owner: number | null;
  reward: number;
  /** Where it is now: a group on the map, a site, a villager, or the auction. */
  holder: { kind: "group"; id: number; creature: CreatureId } | { kind: "site"; id: number } | { kind: "fence" } | { kind: "player" } | { kind: "returned" };
  /** What the notice says. */
  hint: string;
  posted: number;
  /** Notice is public (some losses are quiet). */
  noticed: boolean;
}

export interface Deed {
  id: number;
  day: number;
  /** Shown on the board from this day (news takes a day or two). */
  shown: number;
  who: string;
  /** Villager id, -1 for you, null for enemies/visitors. */
  whoId: number | null;
  what: string;
  tier: number;
  rarity?: string;
  where: string;
  kind: "battle" | "find" | "explore" | "contract" | "enemy";
}

export interface Ranking {
  month: number;
  strongest: { name: string; id: number | null; score: number }[];
  hunters: { name: string; id: number | null; kills: number }[];
  finds: string[];
}

export interface StoryChoice {
  id: string;
  label: string;
  detail?: string;
}

export interface StoryEvent {
  id: number;
  key: string;
  title: string;
  text: string;
  choices: StoryChoice[];
  /** Data for the event's handler (who's involved). */
  npc?: number;
  t: number;
}

export interface Visitor {
  key: string;
  name: string;
  arrived: number;
  leaves: number;
  step: number;
  /** Their quest's contract, if any. */
  contract?: number;
}

export type LotItem = { kind: "gear"; item: GearItem } | { kind: "goods"; good: GoodId; qty: number };

export interface Lot {
  id: number;
  item: LotItem;
  seller: number | null; // villager id, -1 = you, null = estate/fence/trader
  sellerName: string;
  start: number;
  value: number;
}

export interface AuctionLive {
  day: number;
  lot: number; // index into lots
  current: number;
  leader: number | null; // villager id, -1 = you
  /** Hidden maximum bids of interested villagers. */
  maxes: { id: number; max: number }[];
  log: string[];
}

export interface Listing {
  id: number;
  item: LotItem;
  seller: number | null; // -1 = you
  sellerName: string;
  price: number;
  until: number;
}

export interface BuyOrder {
  id: number;
  /** -1 = yours, otherwise the villager who wants it. */
  buyer: number;
  buyerName: string;
  good: GoodId;
  qty: number;
  filled: number;
  price: number;
  until: number;
  /** Your orders: goods waiting to be collected and coin held. */
  held: number;
  escrow: number;
}

export interface BoardState {
  contracts: Contract[];
  nextId: number;
  lost: LostItem[];
  deeds: Deed[];
  rankings: Ranking[];
  /** Kills this month (for top hunters). Key "-1" = you. */
  kills: Record<string, number>;
  rival: number | null;
  events: StoryEvent[];
  /** Story beats already used (opening hooks, fixed events). */
  done: string[];
  /** Random event schedule: day → key. */
  schedule: Record<string, string>;
  visitors: Visitor[];
  lots: Lot[];
  auction: AuctionLive | null;
  listings: Listing[];
  orders: BuyOrder[];
}
