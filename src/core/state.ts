// The entire game state lives in ONE plain JSON-serializable object.
// Bump SAVE_VERSION and add a migration in save.ts whenever its shape changes.
import type { AreaTypeId } from "../data/areaTypes";
import { CLASS_IDS, type ClassId, NEED_IDS, type NeedId } from "../data/classes";
import type { FeatureId } from "../data/features";
import { GOOD_IDS, GOODS, type GoodId } from "../data/goods";
import type { LocationId } from "../data/locations";
import type { SeaName } from "../data/names";
import type { ProfessionId, ResourceId, ServiceId } from "../data/professions";
import type { WeatherState } from "../systems/weather";
import type { Player } from "../systems/player/types";

export const SAVE_VERSION = 3;
export const PRICE_MIN_FACTOR = 0.3;
export const PRICE_MAX_FACTOR = 3.5;
export const LOG_LIMIT = 400;

export interface GoodState {
  stock: number;
  price: number;
  /** Smoothed daily demand (people + industry), in units. */
  demand: number;
  produced: number; // last day
  consumed: number; // last day (people + industry)
  /** Price at the end of each of the last 60 days, oldest first. */
  history: number[];
}

export interface Village {
  name: string;
  sea: SeaName;
  area: AreaTypeId;
  level: number;
  features: Record<FeatureId, boolean>;
  resources: Record<ResourceId, number>;
  population: number;
  workers: Partial<Record<ProfessionId, number>>;
  /** How fully each workshop could work recently (0–1): low means it lacked inputs or wasn't worth it. */
  utilization: Partial<Record<ProfessionId, number>>;
  locations: LocationId[];
  tavernName: string;
  goods: Record<GoodId, GoodState>;
  /** Coin held across the village (bronze). Imports cost it, exports earn it. */
  coin: number;
  /** Share of coin that leaves each month: tribute, debts, things bought abroad. */
  outflowRate: number;
  prosperity: number; // 0–100
  needSatisfaction: Record<NeedId, Record<ClassId, number>>;
  serviceSatisfaction: Partial<Record<ServiceId, number>>;
  classSatisfaction: Record<ClassId, number>;
  tideOffset: number;
  /** Weekday (0–6) of the weekly market day. */
  marketDay: number;
  /** Goods currently flagged as short (to avoid repeating alerts). */
  shortages: GoodId[];
  /** Coin each shop has on hand to buy from the player. */
  shopCash: Partial<Record<LocationId, number>>;
  /** Today's market: set in the morning when goods come in, settled at night. */
  today: DayFlowState | null;
}

export interface DayFlowState {
  startStock: Record<GoodId, number>;
  produced: Record<GoodId, number>;
  used: Record<GoodId, number>;
  wanted: Record<GoodId, number>;
}

export interface Trader {
  ship: string;
  captain: string;
  margin: number; // trader's cut, 0.1–0.25
  daysLeft: number;
  exportSpaceKg: number;
  cargo: Partial<Record<GoodId, number>>;
  /** Totals for this visit (for the log). */
  boughtValue: number;
  soldValue: number;
}

export interface LogEntry {
  t: number; // game minutes
  kind: "village" | "trade" | "economy" | "weather" | "world" | "you";
  text: string;
}

export interface GameState {
  saveVersion: number;
  seed: number;
  rngState: number;
  time: number; // minutes since start
  village: Village;
  weather: WeatherState;
  world: {
    /** Outside-world price factor per good (× base). */
    outside: Record<GoodId, number>;
    trader: Trader | null;
    nextTraderDay: number;
  };
  /** null until the player has created their character. */
  player: Player | null;
  log: LogEntry[];
}

export function emptyNeedTable(fill: number): Record<NeedId, Record<ClassId, number>> {
  const t = {} as Record<NeedId, Record<ClassId, number>>;
  for (const n of NEED_IDS) {
    t[n] = {} as Record<ClassId, number>;
    for (const c of CLASS_IDS) t[n][c] = fill;
  }
  return t;
}

/** Checks invariants. Returns a list of problems; empty list = healthy. */
export function validateState(state: GameState): string[] {
  const p: string[] = [];
  const bad = (n: number) => !Number.isFinite(n);
  const v = state.village;
  if (!Number.isInteger(state.time) || state.time < 0) p.push(`time invalid: ${state.time}`);
  if (bad(v.population) || v.population < 50 || v.population > 1000) p.push(`population out of range: ${v.population}`);
  if (bad(v.coin) || v.coin < 0) p.push(`coin invalid: ${v.coin}`);
  if (bad(v.prosperity) || v.prosperity < 0 || v.prosperity > 100) p.push(`prosperity invalid: ${v.prosperity}`);
  if (v.level < 1 || v.level > 5) p.push(`level invalid: ${v.level}`);
  for (const g of GOOD_IDS) {
    const s = v.goods[g];
    if (!s) { p.push(`missing good ${g}`); continue; }
    if (bad(s.stock) || s.stock < 0) p.push(`${g} stock invalid: ${s.stock}`);
    const base = GOODS[g].base;
    if (bad(s.price) || s.price < base * PRICE_MIN_FACTOR - 1e-6 || s.price > base * PRICE_MAX_FACTOR + 1e-6)
      p.push(`${g} price out of range: ${s.price}`);
    if (bad(s.demand) || s.demand < 0) p.push(`${g} demand invalid: ${s.demand}`);
  }
  for (const n of NEED_IDS)
    for (const c of CLASS_IDS) {
      const x = v.needSatisfaction[n][c];
      if (bad(x) || x < 0 || x > 1.0001) p.push(`satisfaction ${n}/${c} invalid: ${x}`);
    }
  let workers = 0;
  for (const [prof, n] of Object.entries(v.workers)) {
    if (bad(n) || n < 0 || !Number.isInteger(n)) p.push(`workers ${prof} invalid: ${n}`);
    workers += n;
  }
  if (workers > v.population) p.push(`more workers (${workers}) than people (${v.population})`);
  if (state.log.length > LOG_LIMIT) p.push(`log too long: ${state.log.length}`);
  const pl = state.player;
  if (pl) {
    if (bad(pl.money) || pl.money < 0) p.push(`player money invalid: ${pl.money}`);
    for (const [k, x] of Object.entries(pl.needs)) if (bad(x) || x < 0 || x > 100) p.push(`player ${k} invalid: ${x}`);
    if (bad(pl.health.blood)) p.push("player blood invalid");
    for (const [k, x] of Object.entries(pl.inventory)) if (bad(x ?? 0) || (x ?? 0) < 0) p.push(`inventory ${k} invalid: ${x}`);
    for (const [k, a] of Object.entries(pl.attributes)) if (bad(a.level) || a.level < 0) p.push(`attribute ${k} invalid`);
    for (const [k, sk] of Object.entries(pl.skills)) if (bad(sk.level) || sk.level < 0 || sk.level > 100) p.push(`skill ${k} invalid`);
  }
  return p;
}
