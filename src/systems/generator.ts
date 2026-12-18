import { seedOldHull } from "./sea/shipwright";
import { newSea } from "./sea/ships";
import { newCrime } from "./crime/crime";
import { initMoney } from "./money/bank";
// Village generator (design 02). Everything comes from the seed, so the same seed and
// options always give the same village.
import { AREA_TYPES, type AreaTypeDef, type AreaTypeId } from "../data/areaTypes";
import { CLASS_IDS } from "../data/classes";
import { FEATURE_IDS, FEATURES, type FeatureChoice, type FeatureDef, type FeatureId } from "../data/features";
import { GOOD_IDS, GOODS, type GoodId } from "../data/goods";
import { LOCATION_IDS, LOCATIONS, type LocationDef, type LocationId } from "../data/locations";
import { SEAS, type SeaName, TAVERN_NAMES, VILLAGE_PREFIX, VILLAGE_SUFFIX } from "../data/names";
import { PROFESSIONS, type ProfessionId, type ResourceId } from "../data/professions";
import { createRng, type Rng } from "../core/rng";
import { START_MINUTE } from "../core/time";
import { emptyNeedTable, type GameState, type GoodState, SAVE_VERSION, type Village } from "../core/state";
import { children, elders } from "./economy";
import { endOfDay, startOfDay } from "./simulation";
import { emptyPeople, generatePeople } from "./people/generate";
import { emptyIsland, generateIsland } from "./island/generate";
import { emptyBoard, initBoard } from "./board/setup";
import { scheduleNextTrader } from "./traders";
import { rollWeather } from "./weather";

export interface VillageOptions {
  seed: number;
  area: AreaTypeId;
  level: "random" | 1 | 2 | 3;
  sea: "random" | SeaName;
  features: Partial<Record<FeatureId, FeatureChoice>>;
}

export const POPULATION_BY_LEVEL: Record<number, [number, number]> = { 1: [150, 249], 2: [250, 399], 3: [400, 599] };
/** Days of pre-history simulated before the player arrives, so prices and stocks have settled. */
export const WARMUP_DAYS = 45;

export function defaultOptions(seed: number): VillageOptions {
  return { seed, area: "coastalForest", level: "random", sea: "random", features: {} };
}

export function randomSeed(): number {
  // UI-only helper (not game logic): picks a fresh seed for a new village.
  return Math.floor(Math.random() * 2 ** 31);
}

export function generateGame(opts: VillageOptions): GameState {
  const rng = createRng(opts.seed);
  const area = AREA_TYPES[opts.area] as AreaTypeDef;
  if (!area.available) throw new Error(`${area.name} villages aren't available yet.`);

  // Features first: an "include" can force the level up to its minimum.
  let level = opts.level === "random" ? weighted(rng, { 1: 0.4, 2: 0.4, 3: 0.2 }) : opts.level;
  for (const f of FEATURE_IDS) if (opts.features[f] === "include") level = Math.max(level, FEATURES[f].minLevel);
  const features = {} as Record<FeatureId, boolean>;
  for (const f of FEATURE_IDS) {
    const def = FEATURES[f] as FeatureDef;
    const choice = opts.features[f] ?? "random";
    features[f] = choice === "include" ? true : choice === "exclude" ? false : level >= def.minLevel && rng.chance(def.chance);
  }

  const [popLo, popHi] = POPULATION_BY_LEVEL[level] ?? [150, 249];
  const population = rng.int(popLo, popHi);
  const resources = {} as Record<ResourceId, number>;
  for (const [r, [lo, hi]] of Object.entries(area.resources) as [ResourceId, [number, number]][])
    // A resource the area never has (ore on the coast) costs no roll, so old seeds stay the same.
    resources[r] = hi <= 0 ? 0 : round2(lo + rng.next() * (hi - lo));

  const village: Village = {
    name: rng.pick(VILLAGE_PREFIX) + rng.pick(VILLAGE_SUFFIX),
    sea: opts.sea === "random" ? rng.pick(SEAS) : opts.sea,
    area: opts.area,
    level,
    features,
    resources,
    population,
    workers: {},
    utilization: {},
    locations: [],
    tavernName: rng.pick(TAVERN_NAMES),
    goods: {} as Record<GoodId, GoodState>,
    coin: population * (110 + rng.int(0, 80)),
    outflowRate: 0.06 + rng.int(0, 8) / 100,
    prosperity: 50,
    needSatisfaction: emptyNeedTable(1),
    serviceSatisfaction: {},
    classSatisfaction: { poor: 1, working: 1, middle: 1, wealthy: 1 },
    tideOffset: rng.int(0, 744),
    marketDay: rng.int(0, 6),
    shortages: [],
    shopCash: {},
    today: null,
  };

  assignWorkers(village, area, rng);
  village.locations = pickLocations(village);
  for (const g of GOOD_IDS) village.goods[g] = initialGood(village, g, rng);

  const outside = {} as Record<GoodId, number>;
  for (const g of GOOD_IDS) outside[g] = round2(0.85 + rng.next() * 0.3);

  const state: GameState = {
    saveVersion: SAVE_VERSION,
    seed: opts.seed,
    rngState: 0,
    time: 0,
    village,
    weather: rollWeather(rng, opts.area, "Winter", null),
    world: { outside, trader: null, nextTraderDay: 0 },
    player: null,
    people: emptyPeople(),
    island: emptyIsland(),
    board: emptyBoard(),
    crime: newCrime(),
    sea: newSea(),
    money: { kind: "lender", cash: 0, lender: null, deposit: 0, loans: [], nextLoanId: 1, standing: 0, earned: 0, lawCase: false },
    log: [],
  };
  void CLASS_IDS;

  // Pre-history: late autumn and winter, so the economy has settled when the player arrives.
  scheduleNextTrader(state, rng, -WARMUP_DAYS);
  for (let d = -WARMUP_DAYS; d < 0; d++) {
    startOfDay(state, rng, d, true);
    endOfDay(state, rng, d, true);
  }
  state.village.shortages = [];
  state.people = generatePeople(state);
  state.island = generateIsland(state);
  state.board = initBoard(state);
  state.money = initMoney(state);
  seedOldHull(state, createRng(opts.seed + 7717));
  // Day 0 begins.
  startOfDay(state, rng, 0, true);
  state.time = START_MINUTE;
  state.log = [{ t: START_MINUTE, kind: "village", text: `You wake up in ${village.name}, ${describeVillage(village)}` }];
  state.rngState = rng.getState();
  return state;
}

function assignWorkers(v: Village, area: AreaTypeDef, rng: Rng): void {
  const workingAge = v.population - children(v) - elders(v);
  const employed = Math.round(workingAge * 0.92);
  const weights: Partial<Record<ProfessionId, number>> = { ...area.professions };
  for (const f of FEATURE_IDS) {
    if (!v.features[f]) continue;
    const def = FEATURES[f] as FeatureDef;
    for (const [p, w] of Object.entries(def.professions ?? {}) as [ProfessionId, number][]) weights[p] = (weights[p] ?? 0) + w;
  }
  // Bigger villages have more trade and wealth.
  const tradeBoost = 1 + (v.level - 1) * 0.25;
  for (const p of ["merchant", "shopkeeper", "landowner", "innkeeper"] as ProfessionId[]) weights[p] = (weights[p] ?? 0) * tradeBoost;
  // A little variety per village.
  for (const p of Object.keys(weights) as ProfessionId[]) weights[p] = (weights[p] ?? 0) * (0.75 + rng.next() * 0.5);

  const total = Object.values(weights).reduce((s, w) => s + (w ?? 0), 0);
  const exact = (Object.entries(weights) as [ProfessionId, number][]).map(([p, w]) => ({ p, x: (employed * w) / total }));
  let assigned = 0;
  for (const e of exact) {
    const n = Math.floor(e.x);
    if (n > 0) v.workers[e.p] = n;
    assigned += n;
  }
  // Largest remainders get the leftover jobs.
  exact.sort((a, b) => (b.x % 1) - (a.x % 1));
  for (let i = 0; assigned < employed && i < exact.length; i++, assigned++) {
    const p = exact[i]!.p;
    v.workers[p] = (v.workers[p] ?? 0) + 1;
  }
  // Every village has someone keeping order and someone in the mayor's hall.
  for (const p of ["guard", "official"] as ProfessionId[]) if (!v.workers[p]) v.workers[p] = 1;
  void PROFESSIONS;
}

function pickLocations(v: Village): LocationId[] {
  return LOCATION_IDS.filter((id) => {
    const def = LOCATIONS[id] as LocationDef;
    if (def.requires === "core") return true;
    if ("feature" in def.requires) return v.features[def.requires.feature];
    return (v.workers[def.requires.profession] ?? 0) > 0;
  });
}

function initialGood(v: Village, g: GoodId, rng: Rng): GoodState {
  const def = GOODS[g];
  // Rough first guess at demand; the warm-up corrects it.
  const demand = Math.max(0.5, v.population * 0.01 * (def.category === "Food" ? 30 / def.base : 1));
  const stock = demand * def.stockDays * (0.6 + rng.next() * 0.8);
  return { stock, price: def.base, demand, produced: 0, consumed: 0, history: [] };
}

export function describeVillage(v: Village): string {
  const size = ["", "a small hamlet", "a village", "a town", "a port town", "a busy city"][v.level] ?? "a village";
  const main = mainIndustries(v).slice(0, 2).join(" and ").toLowerCase();
  const extras: string[] = [];
  if (v.features.marinePost) extras.push("under the eye of a Marine post");
  if (v.features.banditStronghold) extras.push("with a bandit stronghold in the hills");
  const beast = v.area === "mountainHighland" ? "the white bear of the peaks" : v.area === "desertSteppe" ? "the lion of the dunes" : "the beast of the woods";
  if (v.features.legendaryBeast) extras.push(`where parents still warn their kids about ${beast}`);
  const mood = v.prosperity > 65 ? "thriving" : v.prosperity > 45 ? "getting by" : "struggling";
  return `${size} of ${v.population} people in the ${v.sea}, living on ${main}. Folk say it's ${mood}${extras.length ? ", " + extras.join(", ") : ""}.`;
}

export function mainIndustries(v: Village): string[] {
  const producers: [string, number][] = [
    ["Fishing", v.workers.fisher ?? 0],
    ["Farming", (v.workers.farmer ?? 0) + (v.workers.orchardist ?? 0)],
    ["Salt", (v.workers.saltworker ?? 0) + (v.workers.fish_salter ?? 0)],
    ["Timber", v.workers.woodcutter ?? 0],
    ["Mining", (v.workers.miner ?? 0) * 1.2],
    ["Herding", (v.workers.butcher ?? 0) * 1.5],
    ["Trade", (v.workers.merchant ?? 0) * 4 + (v.workers.shopkeeper ?? 0) + (v.workers.sailor ?? 0)],
    ["Crafts", (v.workers.smith ?? 0) + (v.workers.tailor ?? 0) + (v.workers.ropemaker ?? 0) + (v.workers.tanner ?? 0) + (v.workers.carpenter ?? 0)],
  ];
  return producers.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}

function weighted(rng: Rng, w: Record<number, number>): number {
  const entries = Object.entries(w).map(([k, v]) => [Number(k), v] as [number, number]);
  const total = entries.reduce((s, [, x]) => s + x, 0);
  let r = rng.next() * total;
  for (const [k, x] of entries) {
    r -= x;
    if (r < 0) return k;
  }
  return entries[entries.length - 1]![0];
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
