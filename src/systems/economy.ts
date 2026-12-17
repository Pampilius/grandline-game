// Village economy (design 08): Patrician-style production, consumption and prices,
// with Free Cities-style classes, needs, services and prosperity.
import { CLASS_IDS, CLASS_INFO, type ClassId, NEED_IDS, type NeedDef, NEEDS } from "../data/classes";
import { GOOD_IDS, GOODS, type GoodId } from "../data/goods";
import { PROFESSIONS, PROFESSION_IDS, type ProfessionDef, type ProfessionId, SERVICE_IDS, SERVICE_INFO } from "../data/professions";
import type { Rng } from "../core/rng";
import { type Season, seasonOfDay } from "../core/time";
import { type GameState, PRICE_MAX_FACTOR, PRICE_MIN_FACTOR, type Village } from "../core/state";
import type { WeatherState } from "./weather";

/** Upstream producers first, so processors see today's raw goods. */
const PRODUCTION_ORDER: ProfessionId[] = [
  "fisher", "saltworker", "farmer", "gardener", "orchardist", "butcher", "hunter", "woodcutter", "herbalist",
  "miller", "fish_salter", "brewer", "ropemaker", "tanner", "tailor", "smith", "baker", "carpenter", "boatwright",
];
/** Processors may take at most this share of a good that people also eat. */
const PROCESSOR_SHARE_OF_FOOD = 0.5;
const PRICE_SMOOTHING = 0.35;
const DEMAND_ELASTICITY = 1.5;
/** Even durable goods slowly go missing: damp, rats, theft, everyday use. */
const STORAGE_LOSS = 0.003;
const DEMAND_SMOOTHING = 0.2;
const PROSPERITY_SMOOTHING = 0.04;
const TARGET_COIN_PER_CAPITA = 150;
const CHILD_SHARE = 0.14;
const ELDER_SHARE = 0.07;

// ---------- Population helpers ----------
export function totalWorkers(v: Village): number {
  let n = 0;
  for (const c of Object.values(v.workers)) n += c ?? 0;
  return n;
}

export function children(v: Village): number {
  return Math.round(v.population * CHILD_SHARE);
}

export function elders(v: Village): number {
  return Math.round(v.population * ELDER_SHARE);
}

/** Working-age people with no job (they count as poor). */
export function unemployed(v: Village): number {
  return Math.max(0, v.population - children(v) - elders(v) - totalWorkers(v));
}

/** People per class: workers by their profession's class, dependents spread in proportion. */
export function classPopulation(v: Village): Record<ClassId, number> {
  const earners: Record<ClassId, number> = { poor: unemployed(v), working: 0, middle: 0, wealthy: 0 };
  for (const p of PROFESSION_IDS) earners[PROFESSIONS[p].cls] += v.workers[p] ?? 0;
  const totalEarners = CLASS_IDS.reduce((s, c) => s + earners[c], 0) || 1;
  const out = {} as Record<ClassId, number>;
  for (const c of CLASS_IDS) out[c] = (v.population * earners[c]) / totalEarners;
  return out;
}

export function fighters(v: Village): number {
  let n = 0;
  for (const p of PROFESSION_IDS) if ((PROFESSIONS[p] as ProfessionDef).fighter) n += v.workers[p] ?? 0;
  return n;
}

/** Village-wide income multiplier from how much coin is circulating. */
export function incomeMultiplier(v: Village): number {
  const perCapita = v.coin / Math.max(1, v.population);
  return clamp(0.6 + 0.4 * (perCapita / TARGET_COIN_PER_CAPITA), 0.6, 1.2);
}

// ---------- Production ----------
export function professionMultiplier(v: Village, p: ProfessionId, season: Season, weather: WeatherState): number {
  const def = PROFESSIONS[p] as ProfessionDef;
  let m = 1;
  if (def.resource) m *= v.resources[def.resource];
  m *= def.season?.[season] ?? 1;
  m *= def.weather?.[weather.kind] ?? 1;
  // Worn-out tools slow everyone down a little.
  const toolSat = v.needSatisfaction.tools.working;
  m *= 0.85 + 0.15 * toolSat;
  return m;
}

interface DayFlow {
  supply: Record<GoodId, number>; // stock at the start of the day + today's production
  produced: Record<GoodId, number>;
  used: Record<GoodId, number>; // by industry
  wanted: Record<GoodId, number>; // demand before stock limits
  eaten: Record<GoodId, number>; // by people
}

function zeroGoods(): Record<GoodId, number> {
  const r = {} as Record<GoodId, number>;
  for (const g of GOOD_IDS) r[g] = 0;
  return r;
}

const FOOD_GOODS = new Set<GoodId>(NEEDS.food.goods.map((x) => x.good));

function runProduction(v: Village, season: Season, weather: WeatherState, flow: DayFlow, striking: Set<ProfessionId>): void {
  for (const p of PRODUCTION_ORDER) {
    const workers = v.workers[p] ?? 0;
    if (workers <= 0 || striking.has(p)) continue;
    const def = PROFESSIONS[p] as ProfessionDef;
    const capacity = workers * professionMultiplier(v, p, season, weather);
    let runs = capacity;
    const inputs = Object.entries(def.inputs ?? {}) as [GoodId, number][];
    const outputs = Object.entries(def.outputs ?? {}) as [GoodId, number][];

    for (const [g, per] of inputs) flow.wanted[g] += per * capacity;

    // Nobody keeps making what they can't sell: work slows in a glut.
    if (outputs.length > 0) {
      const val = outputs.reduce((s, [g, q]) => s + q * v.goods[g].price, 0);
      const baseVal = outputs.reduce((s, [g, q]) => s + q * GOODS[g].base, 0);
      runs *= clamp((val / baseVal - 0.3) / 0.35, 0.1, 1);
    }

    if (inputs.length > 0 && outputs.length > 0) {
      // Patrician rule: workshops idle when the output isn't worth the inputs.
      const outValue = outputs.reduce((s, [g, q]) => s + q * v.goods[g].price, 0);
      const inValue = inputs.reduce((s, [g, q]) => s + q * v.goods[g].price, 0);
      if (outValue < inValue * 0.9) runs = 0;
    }
    for (const [g, per] of inputs) {
      // Don't take food out of people's mouths when it's already scarce.
      if (FOOD_GOODS.has(g) && v.goods[g].price > GOODS[g].base * 1.25) runs = 0;
      const available = FOOD_GOODS.has(g) ? v.goods[g].stock * PROCESSOR_SHARE_OF_FOOD : v.goods[g].stock;
      runs = Math.min(runs, available / per);
    }
    runs = Math.max(0, runs);
    const used = capacity > 0 ? runs / capacity : 0;
    v.utilization[p] = (v.utilization[p] ?? 1) * 0.9 + used * 0.1;
    for (const [g, per] of inputs) {
      const q = per * runs;
      v.goods[g].stock = Math.max(0, v.goods[g].stock - q);
      flow.used[g] += q;
    }
    for (const [g, per] of outputs) {
      const q = per * runs;
      v.goods[g].stock += q;
      flow.produced[g] += q;
    }
  }
}

// ---------- Consumption ----------
function runConsumption(v: Village, season: Season, flow: DayFlow, tax: number): void {
  const pops = classPopulation(v);
  // Taxes above the usual 8% leave people less to spend (below it, a little more).
  const incomeMult = incomeMultiplier(v) * (1 - (tax - 0.08));
  for (const need of NEED_IDS) {
    const def = NEEDS[need];
    const seasonMult = def.season?.[season] ?? 1;
    const required = {} as Record<ClassId, number>;
    const budget = {} as Record<ClassId, number>;
    const supplied = {} as Record<ClassId, number>;
    for (const c of CLASS_IDS) {
      required[c] = pops[c] * def.perCapita[c] * seasonMult;
      budget[c] = pops[c] * CLASS_INFO[c].income * incomeMult * def.budget[c];
      supplied[c] = 0;
      // What people WANT (by preference, shifted toward cheaper goods), stocked or not:
      // this drives prices and what traders bring.
      if (required[c] > 1e-9) {
        const sum = def.goods.reduce((s, o) => s + appeal(v, o, c), 0);
        if (sum > 0) for (const o of def.goods) flow.wanted[o.good] += (required[c] * appeal(v, o, c)) / sum / o.value;
      }
    }
    // Round 1 (subsistence): every class secures part of its needs, poorest first.
    for (const c of ["poor", "working", "middle", "wealthy"] as ClassId[])
      buy(v, def, c, required[c] * SUBSISTENCE_SHARE, budget, supplied, flow);
    // Round 2: the rest, and the wealthy outbid everyone.
    for (const c of ["wealthy", "middle", "working", "poor"] as ClassId[])
      buy(v, def, c, required[c], budget, supplied, flow);
    for (const c of CLASS_IDS)
      v.needSatisfaction[need][c] = required[c] > 1e-9 ? clamp(supplied[c] / required[c], 0, 1) : 1;
  }
}

const SUBSISTENCE_SHARE = 0.6;

function appeal(v: Village, o: NeedDef["goods"][number], c: ClassId): number {
  return o.pref[c] * Math.pow(GOODS[o.good].base / v.goods[o.good].price, DEMAND_ELASTICITY);
}

/** One class buys toward a target amount of a need, within its remaining budget. */
function buy(
  v: Village,
  def: NeedDef,
  c: ClassId,
  target: number,
  budget: Record<ClassId, number>,
  supplied: Record<ClassId, number>,
  flow: DayFlow,
): void {
  // Two passes: preferred goods first, then whatever is left.
  for (let pass = 0; pass < 2 && supplied[c] < target - 1e-9 && budget[c] > 1e-9; pass++) {
    const remainingNeed = target - supplied[c];
    const options = def.goods
      .map((o) => ({ ...o, availValue: v.goods[o.good].stock * o.value }))
      .filter((o) => o.availValue > 1e-9 && o.pref[c] > 0);
    const w = (o: (typeof options)[number]) => appeal(v, o, c) * Math.sqrt(o.availValue);
    const weightSum = options.reduce((s, o) => s + w(o), 0);
    if (weightSum <= 0) return;
    const plan = options.map((o) => {
      const shareValue = (remainingNeed * w(o)) / weightSum;
      return { good: o.good, value: o.value, units: Math.min(shareValue / o.value, v.goods[o.good].stock) };
    });
    const cost = plan.reduce((s, x) => s + x.units * v.goods[x.good].price, 0);
    const scale = cost > budget[c] ? budget[c] / cost : 1;
    for (const x of plan) {
      const u = x.units * scale;
      v.goods[x.good].stock = Math.max(0, v.goods[x.good].stock - u);
      flow.eaten[x.good] += u;
      supplied[c] += u * x.value;
      budget[c] -= u * v.goods[x.good].price;
    }
  }
}

// ---------- Prices ----------
/** Price from supply vs demand: what's on offer today against what people want plus a safety stock. */
export function targetPrice(good: GoodId, supply: number, demand: number): number {
  const def = GOODS[good];
  const wanted = Math.max(0.5, demand * (1 + def.stockDays));
  const ratio = wanted / Math.max(supply, wanted * 0.02);
  return def.base * clamp(Math.pow(ratio, 0.8), PRICE_MIN_FACTOR, PRICE_MAX_FACTOR);
}

export function desiredStock(good: GoodId, demand: number): number {
  return Math.max(1, demand * GOODS[good].stockDays);
}

function updatePrices(v: Village, flow: DayFlow): void {
  for (const g of GOOD_IDS) {
    const s = v.goods[g];
    const def = GOODS[g];
    s.produced = flow.produced[g];
    s.consumed = flow.used[g] + flow.eaten[g];
    s.demand = s.demand * (1 - DEMAND_SMOOTHING) + flow.wanted[g] * DEMAND_SMOOTHING;
    const target = targetPrice(g, flow.supply[g], s.demand);
    s.price = clamp(s.price + PRICE_SMOOTHING * (target - s.price), def.base * PRICE_MIN_FACTOR, def.base * PRICE_MAX_FACTOR);
    // Spoilage happens overnight, after the day's prices are set from what was left unsold.
    s.stock = Math.max(0, s.stock * (1 - Math.max(def.spoil, STORAGE_LOSS)));
    s.history.push(round2(s.price));
    if (s.history.length > 60) s.history.shift();
  }
}

// ---------- Satisfaction, services, prosperity ----------
function updateWellbeing(v: Village): void {
  const pops = classPopulation(v);
  let weightTotal = 0;
  for (const n of NEED_IDS) weightTotal += NEEDS[n].weight;
  for (const c of CLASS_IDS) {
    let s = 0;
    for (const n of NEED_IDS) s += NEEDS[n].weight * Math.pow(v.needSatisfaction[n][c], 1.5);
    v.classSatisfaction[c] = s / weightTotal;
  }
  const kids = children(v);
  for (const sv of SERVICE_IDS) {
    let workers = 0;
    for (const p of PROFESSION_IDS) if ((PROFESSIONS[p] as ProfessionDef).service === sv) workers += v.workers[p] ?? 0;
    const demandPeople = sv === "education" ? kids : v.population;
    v.serviceSatisfaction[sv] = clamp((workers * SERVICE_INFO[sv].peoplePerWorker) / Math.max(1, demandPeople), 0, 1);
  }
  const popTotal = CLASS_IDS.reduce((s, c) => s + pops[c], 0) || 1;
  // Unmet needs hurt more than met needs help (sat^1.5).
  const needsScore = CLASS_IDS.reduce((s, c) => s + Math.pow(v.classSatisfaction[c], 1.5) * pops[c], 0) / popTotal;
  const services = Object.values(v.serviceSatisfaction);
  const servicesScore = services.length ? services.reduce((s, x) => s + (x ?? 0), 0) / services.length : 0;
  const wealthScore = clamp(v.coin / Math.max(1, v.population) / (TARGET_COIN_PER_CAPITA * 2), 0, 1);
  // A healthy market has few goods stuck at shortage prices.
  const marketScore = GOOD_IDS.filter((g) => v.goods[g].price < GOODS[g].base * 2).length / GOOD_IDS.length;
  const target = 100 * (0.5 * needsScore * needsScore + 0.2 * servicesScore + 0.15 * wealthScore + 0.15 * marketScore) - 8;
  v.prosperity = clamp(v.prosperity + PROSPERITY_SMOOTHING * (clamp(target, 0, 100) - v.prosperity), 0, 100);
}

// ---------- Monthly: population and labour ----------
/** How much the market wants a profession's work: >1 means its outputs are scarce. */
export function professionPressure(v: Village, p: ProfessionId): number {
  const def = PROFESSIONS[p] as ProfessionDef;
  const outs = Object.entries(def.outputs ?? {}) as [GoodId, number][];
  if (outs.length === 0) return 1;
  const value = outs.reduce((s, [g, q]) => s + q * v.goods[g].price, 0);
  const baseValue = outs.reduce((s, [g, q]) => s + q * GOODS[g].base, 0);
  const ins = Object.entries(def.inputs ?? {}) as [GoodId, number][];
  const inValue = ins.reduce((s, [g, q]) => s + q * v.goods[g].price, 0);
  const inBase = ins.reduce((s, [g, q]) => s + q * GOODS[g].base, 0);
  return (value - inValue) / Math.max(1, baseValue - inBase);
}

export interface MonthlyReport {
  populationChange: number;
  moved: { from: ProfessionId; to: ProfessionId; n: number }[];
  levelChange: number;
  outflow: number;
}

export const LEVEL_THRESHOLDS = [0, 250, 400, 600, 800]; // population needed for level 1..5

export function levelForPopulation(pop: number): number {
  let lvl = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) if (pop >= LEVEL_THRESHOLDS[i]!) lvl = i + 1;
  return lvl;
}

export function monthlyUpdate(v: Village, rng: Rng): MonthlyReport {
  const report: MonthlyReport = { populationChange: 0, moved: [], levelChange: 0, outflow: 0 };
  // 0. Coin leaves the island: tribute, debts and things bought abroad.
  report.outflow = Math.round(v.coin * v.outflowRate);
  v.coin -= report.outflow;
  // 1. Labour moves toward scarce goods (Patrician-style).
  const producers = PRODUCTION_ORDER.filter((p) => (v.workers[p] ?? 0) > 0 && Object.keys((PROFESSIONS[p] as ProfessionDef).outputs ?? {}).length > 0);
  const ranked = producers.map((p) => ({ p, pr: professionPressure(v, p) })).sort((a, b) => a.pr - b.pr);
  const low = ranked.filter((x) => x.pr < 0.75);
  // Only trades that can actually work (inputs available) attract new hands.
  const high = ranked.filter((x) => x.pr > 1.25 && (v.utilization[x.p] ?? 1) > 0.75).reverse();
  for (let i = 0; i < Math.min(low.length, high.length, 4); i++) {
    const from = low[i]!.p;
    const to = high[i]!.p;
    const n = Math.min(Math.floor((v.workers[from] ?? 0) * 0.12), Math.max(1, Math.ceil((v.workers[to] ?? 0) * 0.25)));
    if (n <= 0 || (v.workers[from] ?? 0) - n < 1) continue;
    v.workers[from] = (v.workers[from] ?? 0) - n;
    v.workers[to] = (v.workers[to] ?? 0) + n;
    report.moved.push({ from, to, n });
  }
  // 2. Population drifts with prosperity.
  const rate = clamp(((v.prosperity - 58) / 40) * 0.015, -0.02, 0.015) + (rng.next() - 0.5) * 0.004;
  const delta = Math.round(v.population * rate);
  const newPop = clamp(v.population + delta, 100, 950);
  const change = newPop - v.population;
  v.population = newPop;
  report.populationChange = change;
  // Keep workers consistent with the new working-age population.
  const workingAge = v.population - children(v) - elders(v);
  const targetWorkers = Math.round(workingAge * 0.92);
  let diff = targetWorkers - totalWorkers(v);
  if (diff > 0) {
    // Newcomers take scarce work first, otherwise labouring.
    const best = high[0]?.p ?? "labourer";
    v.workers[best] = (v.workers[best] ?? 0) + Math.ceil(diff / 2);
    v.workers.labourer = (v.workers.labourer ?? 0) + Math.floor(diff / 2);
  } else {
    // People leave: labourers and the least-needed trades first.
    const leaveOrder: ProfessionId[] = ["labourer", "servant", ...low.map((x) => x.p), "dockhand", "sailor"];
    for (const p of leaveOrder) {
      while (diff < 0 && (v.workers[p] ?? 0) > 1) {
        v.workers[p] = (v.workers[p] ?? 0) - 1;
        diff++;
      }
      if (diff >= 0) break;
    }
  }
  // 3. Level follows population, with a little hysteresis.
  const lvl = levelForPopulation(v.population);
  if (lvl > v.level && v.prosperity > 55) { report.levelChange = lvl - v.level; v.level = lvl; }
  else if (lvl < v.level && v.prosperity < 45) { report.levelChange = lvl - v.level; v.level = lvl; }
  return report;
}

// ---------- The daily tick ----------
export interface DailyResult {
  newShortages: GoodId[];
  endedShortages: GoodId[];
}

const WATCHED_SHORTAGES: GoodId[] = ["bread", "fish", "firewood", "vegetables", "salted_fish", "medicine", "tools", "clothing"];

/** Morning: the day's goods come in (fishers land their catch, bakers bring bread...). */
export function productionPhase(state: GameState, dayIndex: number): void {
  const v = state.village;
  const flow: DayFlow = { supply: zeroGoods(), produced: zeroGoods(), used: zeroGoods(), wanted: zeroGoods(), eaten: zeroGoods() };
  const startStock = zeroGoods();
  for (const g of GOOD_IDS) startStock[g] = v.goods[g].stock;
  const strikes = state.people?.policy.strikes ?? {};
  const striking = new Set((Object.keys(strikes) as ProfessionId[]).filter((p) => (strikes[p] ?? -1) > dayIndex));
  runProduction(v, seasonOfDay(dayIndex), state.weather, flow, striking);
  v.today = { startStock, produced: flow.produced, used: flow.used, wanted: flow.wanted };
}

/** Night: villagers buy what's left, prices settle, the day is booked. */
export function economyDay(state: GameState, dayIndex: number): DailyResult {
  const v = state.village;
  const season = seasonOfDay(dayIndex);
  if (!v.today) productionPhase(state, dayIndex);
  const today = v.today!;
  const flow: DayFlow = { supply: zeroGoods(), produced: today.produced, used: today.used, wanted: today.wanted, eaten: zeroGoods() };
  for (const g of GOOD_IDS) flow.supply[g] = today.startStock[g] + flow.produced[g];
  v.today = null;
  runConsumption(v, season, flow, state.people?.policy.tax ?? 0.08);
  updatePrices(v, flow);
  // Sailors bring in wages from outside.
  v.coin += (v.workers.sailor ?? 0) * 4;
  updateWellbeing(v);

  const result: DailyResult = { newShortages: [], endedShortages: [] };
  for (const g of WATCHED_SHORTAGES) {
    const ratio = v.goods[g].price / GOODS[g].base;
    const flagged = v.shortages.includes(g);
    if (!flagged && ratio > 2.2) { v.shortages.push(g); result.newShortages.push(g); }
    else if (flagged && ratio < 1.4) { v.shortages = v.shortages.filter((x) => x !== g); result.endedShortages.push(g); }
  }
  return result;
}

// ---------- utils ----------
export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
