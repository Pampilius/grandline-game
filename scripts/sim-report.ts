// Dev tool: run villages for N days and print economy stats. Usage: npx tsx scripts/sim-report.ts [seeds] [days]
import { createRng } from "../src/core/rng";
import { validateState } from "../src/core/state";
import { GOOD_IDS, GOODS } from "../src/data/goods";
import { generateGame, defaultOptions } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";
import { classPopulation } from "../src/systems/economy";
import { PROFESSIONS } from "../src/data/professions";

const seeds = Number(process.argv[2] ?? 6);
const days = Number(process.argv[3] ?? 360);
const area = (process.argv[4] ?? "coastalForest") as "coastalForest" | "mountainHighland" | "desertSteppe";
for (let seed = 1; seed <= seeds; seed++) {
  const s = generateGame({ ...defaultOptions(seed), area });
  const rng = createRng(s.rngState);
  const v = s.village;
  const start = { pop: v.population, prosp: v.prosperity, coin: v.coin };
  const prospSamples: number[] = [];
  const foodPoor: number[] = [];
  const ratioSum: Record<string, number> = {};
  const fuelPoor: number[] = [];
  for (let d = 0; d < days; d++) {
    advance(s, rng, 1440);
    prospSamples.push(v.prosperity);
    foodPoor.push(v.needSatisfaction.food.poor);
    fuelPoor.push(v.needSatisfaction.fuel.poor);
    for (const g of GOOD_IDS) ratioSum[g] = (ratioSum[g] ?? 0) + v.goods[g].price / GOODS[g].base;
    const p = validateState(s);
    if (p.length) { console.log(`seed ${seed} day ${d}: ${p.join("; ")}`); break; }
  }
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const cp = classPopulation(v);
  console.log(`seed ${seed} ${v.name} L${v.level}: pop ${start.pop}->${v.population} prosp ${start.prosp.toFixed(0)}->${v.prosperity.toFixed(0)} (avg ${avg(prospSamples).toFixed(0)}, min ${Math.min(...prospSamples).toFixed(0)}) coin ${Math.round(start.coin)}->${Math.round(v.coin)} poorFood avg ${avg(foodPoor).toFixed(2)} classes ${Object.entries(cp).map(([k, x]) => k[0] + Math.round(x)).join(" ")}`);
  const ratios = GOOD_IDS.map((g) => `${g}:${((ratioSum[g] ?? 0) / days).toFixed(2)}`).join(" ");
  console.log("   AVG price/base " + ratios + ` | poorFood min ${Math.min(...foodPoor).toFixed(2)} poorFuel avg ${avg(fuelPoor).toFixed(2)} min ${Math.min(...fuelPoor).toFixed(2)}`);
  console.log("   workers " + Object.entries(v.workers).map(([k, n]) => `${k}:${n}`).join(" ") + ` svc ${Object.entries(v.serviceSatisfaction).map(([k,x])=>k.slice(0,4)+":"+(x??0).toFixed(2)).join(" ")}`);
  void PROFESSIONS;
  console.log("   sat " + Object.entries(v.needSatisfaction).map(([n, c]) => `${n}:${Object.values(c).map((x) => x.toFixed(2)).join("/")}`).join(" "));
}
