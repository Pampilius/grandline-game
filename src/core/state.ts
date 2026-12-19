import type { SeaState } from "../systems/sea/ships";
import type { CrimeState } from "../systems/crime/crime";
import { STRUCTURES } from "../data/buildings";
import type { MoneyState } from "../systems/money/bank";
import { BOOSTERS } from "../data/boosters";
import { MAX_TALENT_SLOTS, TALENTS } from "../data/talents";
import { loadoutSlots, type MoveDef, MOVES } from "../data/moves";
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
import type { PeopleState } from "../systems/people/types";
import type { Island } from "../systems/island/types";
import type { BoardState } from "../systems/board/types";

export const SAVE_VERSION = 19;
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
  kind: "village" | "trade" | "economy" | "weather" | "world" | "you" | "people";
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
  /** The village's interactable people, gossip, policies and your reputation. */
  people: PeopleState;
  /** The island map outside the village (Milestone 4). */
  island: Island;
  /** Notice board, deeds, events, auction, listings, orders (Milestone 5). */
  board: BoardState;
  /** Bank or moneylender: your savings and loans (Milestone 7). */
  money: MoneyState;
  /** Crime, suspicion and jail (Milestone 7). */
  crime: CrimeState;
  /** Your boats and ships, your crew, and whether you've left (Milestone 8). */
  sea: SeaState;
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
  const ppl = state.people;
  if (!ppl) p.push("people missing");
  else {
    const ids = new Set<number>();
    for (const n of ppl.npcs) {
      if (ids.has(n.id)) p.push(`duplicate person id ${n.id}`);
      ids.add(n.id);
      if (n.id >= ppl.nextId) p.push(`person id ${n.id} >= nextId`);
      if (bad(n.money) || n.money < 0) p.push(`${n.first} money invalid: ${n.money}`);
      if (bad(n.mood) || n.mood < 0 || n.mood > 100) p.push(`${n.first} mood invalid: ${n.mood}`);
      if (bad(n.player.closeness) || n.player.closeness < -100 || n.player.closeness > 100) p.push(`${n.first} closeness invalid`);
      for (const t of n.ties) {
        if (bad(t.score) || t.score < -100 || t.score > 100) p.push(`${n.first} tie score invalid`);
        if (t.id === n.id) p.push(`${n.first} tied to themselves`);
      }
      if (n.ties.length > 40) p.push(`${n.first} has too many ties`);
    }
    for (const n of ppl.npcs) for (const t of n.ties) if (!ids.has(t.id)) p.push(`${n.first} tied to missing person ${t.id}`);
    if (ppl.npcs.filter((n) => n.legend).length > 1) p.push("more than one retired legend");
    for (const [r, id] of Object.entries(ppl.roles)) {
      const holder = ppl.npcs.find((n) => n.id === id);
      if (!holder) p.push(`role ${r} held by missing person`);
      else if (!holder.alive || holder.gone) p.push(`role ${r} held by someone gone`);
      else if (holder.role !== r) p.push(`role ${r} holder doesn't know it`);
    }
    if (ppl.gossip.length > GOSSIP_LIMIT) p.push(`too much gossip: ${ppl.gossip.length}`);
    const pol = ppl.policy;
    if (bad(pol.tax) || pol.tax < 0 || pol.tax > 0.3) p.push(`tax invalid: ${pol.tax}`);
    if (bad(pol.clinicPrice) || pol.clinicPrice < 0.3 || pol.clinicPrice > 3) p.push(`clinic price invalid`);
    if (bad(pol.harbourFee) || pol.harbourFee < 0.3 || pol.harbourFee > 3) p.push(`harbour fee invalid`);
    const living = ppl.npcs.filter((n) => n.alive && !n.gone).length;
    if (living < 20) p.push(`too few people left: ${living}`);
    if (living > 100) p.push(`too many people: ${living}`);
  }
  const is = state.island;
  if (!is || is.tiles.length !== is.w * is.h || is.known.length !== is.w * is.h) p.push("island map malformed");
  else {
    if (is.groups.length > 40 * Math.max(1, ((is.w * is.h) / 1120) * 0.75)) p.push(`too many groups on the island: ${is.groups.length}`);
    for (const g of is.groups) {
      if (bad(g.x) || bad(g.y) || g.x < -0.5 || g.y < -0.5 || g.x > is.w || g.y > is.h) p.push(`group ${g.id} off the map`);
      if (!g.hp.length || g.hp.some((h) => bad(h))) p.push(`group ${g.id} has bad health`);
    }
    if (pl?.map && (pl.map.x < 0 || pl.map.y < 0 || pl.map.x >= is.w || pl.map.y >= is.h)) p.push("player off the island map");
  }
  if (pl) {
    for (const g of pl.combat.gear) if (bad(g.quality) || bad(g.edge)) p.push(`gear ${g.id} invalid`);
    for (const [k, st] of Object.entries(pl.combat.styles)) if (bad(st.level) || st.level < 1 || bad(st.xp) || st.xp < 0) p.push(`style ${k} invalid`);
    if (!pl.combat.styles.sniper) p.push("no sniper style");
    if (bad(pl.body.water) || pl.body.water < 0 || pl.body.water > 100 || bad(pl.body.skin) || pl.body.skin < 0) p.push("water invalid");
    if (bad(pl.body.sore) || pl.body.sore < 0 || pl.body.sore > 100) p.push("soreness invalid");
    if (bad(pl.body.protein) || pl.body.protein < 0 || pl.body.protein > 1) p.push("protein invalid");
    for (const b of pl.buffs) if (!(b.id in BOOSTERS) || bad(b.until)) p.push(`buff ${b.id} invalid`);
    for (const [k, v] of Object.entries(pl.boosters)) if (!(k in BOOSTERS) || bad(v) || v < 0) p.push(`booster ${k} invalid`);
    if (!pl.followers) p.push("no followers list");
    else {
      if (pl.followers.length > 2) p.push("too many followers");
      for (const f of pl.followers) {
        const n = state.people.npcs.find((x) => x.id === f.npc);
        if (!n) p.push(`follower ${f.npc} missing`);
        if (bad(f.morale) || bad(f.wage)) p.push(`follower ${f.npc} invalid`);
      }
    }
    if (!pl.building) p.push("no building state");
    else for (const b of pl.building.bases) {
      if (bad(b.condition) || b.condition < 0 || b.condition > 100) p.push(`base ${b.id} condition invalid`);
      if (b.structure && b.fittings.length > STRUCTURES[b.structure].slots) p.push(`base ${b.id} has too many fittings`);
      for (const [g, q] of Object.entries(b.goods)) if (bad(q) || q < -0.01) p.push(`base ${b.id} ${g} invalid`);
      if (b.project && (bad(b.project.done) || b.project.done > b.project.need + 0.01)) p.push(`base ${b.id} project invalid`);
      if (!b.structure && !b.project) p.push(`base ${b.id} is empty`);
    }
    if (!pl.talents) p.push("no talents");
    else {
      if (pl.talents.equipped.length > MAX_TALENT_SLOTS) p.push("too many talents equipped");
      for (const t of pl.talents.equipped) if (!pl.talents.levels[t]) p.push(`talent ${t} equipped but not earned`);
      for (const [t, l] of Object.entries(pl.talents.levels)) if (!(t in TALENTS) || !l || l < 1 || l > 3) p.push(`talent ${t} level invalid`);
    }
    for (const g of pl.combat.gear) if (g.read !== undefined && (bad(g.read) || g.read < 0)) p.push(`book ${g.id} read invalid`);
    for (const st of Object.values(pl.combat.styles)) if (st.bonusCap !== undefined && (st.bonusCap < 0 || st.bonusCap > 20)) p.push("style bonus cap invalid");
    for (const [k, v] of Object.entries(pl.combat.prof)) if (bad(v) || v < 0 || v > 100) p.push(`proficiency ${k} invalid`);
    for (const [k, v] of Object.entries(pl.combat.ammo)) if (bad(v) || v < 0) p.push(`ammo ${k} invalid`);
    for (const [k, lo] of Object.entries(pl.combat.loadouts)) {
      if (!lo) continue;
      const lvl = pl.combat.styles[k as keyof typeof pl.combat.styles]?.level ?? 1;
      const attacks = lo.filter((m) => !(MOVES[m] as MoveDef).stance).length;
      if (attacks > loadoutSlots(lvl) || lo.length - attacks > 1) p.push(`loadout ${k} too big`);
      for (const m of lo) if (!pl.combat.moves[m] || (MOVES[m] as MoveDef).style !== k) p.push(`loadout ${k} has ${m}`);
    }
    if (pl.fight && pl.fight.foes.some((f) => bad(f.hp))) p.push("fight foe hp invalid");
  }
  const b = state.board;
  if (!b) p.push("board missing");
  else {
    const open = b.contracts.filter((c) => c.status === "open").length;
    const held = b.contracts.filter((c) => c.status === "accepted" || c.status === "ready").length;
    if (open > 6) p.push(`too many open contracts: ${open}`);
    if (held > 2) p.push(`holding too many contracts: ${held}`);
    if (b.contracts.length > 60) p.push("contract history not trimmed");
    if (b.deeds.length > 120) p.push("deeds not trimmed");
    for (const c of b.contracts) if (bad(c.pay) || c.pay < 0) p.push(`contract ${c.id} pay invalid`);
    for (const o of b.orders) if (bad(o.escrow) || o.escrow < -0.01 || o.filled > o.qty) p.push(`order ${o.id} invalid`);
    for (const l of b.listings) if (bad(l.price) || l.price <= 0) p.push(`listing ${l.id} invalid`);
    if (b.lots.length > 30) p.push("too many auction lots");
    if (b.lost.length > 40) p.push("lost items not trimmed");
  }
  const cr = state.crime;
  if (!cr) p.push("no crime state");
  else {
    if (bad(cr.suspicion) || cr.suspicion < 0 || cr.suspicion > 100) p.push("suspicion invalid");
    if (cr.jail && state.player?.map) p.push("in jail and out on the island");
    if (cr.jail && cr.jail.until < cr.jail.since) p.push("jail time invalid");
  }
  const m = state.money;
  if (!m) p.push("no bank state");
  else {
    if (bad(m.cash) || bad(m.deposit) || m.deposit < -0.01) p.push("bank money invalid");
    if (m.loans.length > 2) p.push("too many loans");
    for (const l of m.loans) if (bad(l.owed) || l.owed < 0 || bad(l.rate)) p.push(`loan ${l.id} invalid`);
    if (m.kind === "lender" && m.deposit > 0) p.push("moneylender holding deposits");
  }
  const sea = state.sea;
  if (!sea) p.push("no sea state");
  else {
    const vids = new Set<number>();
    for (const v of sea.vessels) {
      if (vids.has(v.id) || v.id >= sea.nextId) p.push(`vessel id ${v.id} invalid`);
      vids.add(v.id);
      if (bad(v.condition) || v.condition < 0 || v.condition > 100) p.push(`${v.name} condition invalid`);
      if (bad(v.quality) || v.quality < 0 || v.quality > 100) p.push(`${v.name} quality invalid`);
      if (bad(v.owed) || v.owed < 0) p.push(`${v.name} mooring owed invalid`);
      if (typeof v.where === "number" && !state.player?.building.bases.some((b) => b.id === v.where)) p.push(`${v.name} moored at a missing base`);
      if (v.where === "out" && !v.out) p.push(`${v.name} is out but nowhere`);
    }
    if (bad(sea.provisions) || sea.provisions < 0) p.push("provisions invalid");
    if (sea.hands < 0 || sea.hands > 8) p.push("deckhands invalid");
    if (sea.hull) {
      const h = sea.hull;
      if (bad(h.done) || h.done < 0 || h.done > h.need + 0.01) p.push("hull progress invalid");
      if (h.qHours > 0 && (bad(h.qSum) || h.qSum / h.qHours > 100.01)) p.push("hull quality invalid");
      if (h.base !== null && !state.player?.building.bases.some((b) => b.id === h.base)) p.push("hull on a missing base");
      if (h.derelict !== null && !sea.derelicts.some((d) => d.id === h.derelict)) p.push("hull from a missing derelict");
    }
    for (const d of sea.derelicts) if (!state.island.sites.some((st) => st.id === d.siteId)) p.push("derelict at a missing site");
    if (sea.wrightDays < 0) p.push("shipwright days invalid");
    if (sea.anchored.length > 2) p.push("too many ships at anchor");
    if (sea.heist && !state.player?.fight) p.push("a ship fight with no fight");
    const crewIds = new Set<number>();
    for (const c of sea.crew) {
      if (crewIds.has(c.npc)) p.push("someone on the crew twice");
      crewIds.add(c.npc);
      if (!ppl?.npcs.some((n) => n.id === c.npc)) p.push("crew member missing");
    }
    if (sea.departed && state.player?.map) p.push("departed but out on the island");
    const af = state.player?.map?.afloat;
    if (af !== undefined && !sea.vessels.some((v) => v.id === af && v.where === "out")) p.push("afloat in a boat that isn't out");
  }
  return p;
}

export const GOSSIP_LIMIT = 80;
