// Hunger, energy, stress and the conditions they cause (design 03 §5).
import { NEEDS } from "../../data/classes";
import { GOODS, type GoodId } from "../../data/goods";
import type { Activity, Player } from "./types";
import { isBleeding } from "./health";

export interface Condition {
  name: string;
  good: boolean;
  /** Multiplier on XP gains. */
  xp: number;
  /** Multiplier on work performance. */
  perf: number;
}

export function conditions(p: Player): Condition[] {
  const c: Condition[] = [];
  const n = p.needs;
  if (n.hunger >= 80) c.push({ name: "Well Fed", good: true, xp: 1.1, perf: 1.05 });
  else if (n.hunger < 10) c.push({ name: "Starving", good: false, xp: 0.6, perf: 0.6 });
  else if (n.hunger < 35) c.push({ name: "Hungry", good: false, xp: 0.9, perf: 0.9 });
  if (n.energy >= 80) c.push({ name: "Well Rested", good: true, xp: 1.1, perf: 1.05 });
  else if (n.energy < 10) c.push({ name: "Exhausted", good: false, xp: 0.6, perf: 0.6 });
  else if (n.energy < 30) c.push({ name: "Tired", good: false, xp: 0.9, perf: 0.85 });
  if (n.stress >= 70) c.push({ name: "Stressed", good: false, xp: 0.85, perf: 0.9 });
  else if (n.stress <= 15) c.push({ name: "In High Spirits", good: true, xp: 1.05, perf: 1 });
  if ((p.body.water ?? 100) < 10) c.push({ name: "Parched", good: false, xp: 0.6, perf: 0.6 });
  else if ((p.body.water ?? 100) < 30) c.push({ name: "Thirsty", good: false, xp: 0.85, perf: 0.85 });
  if ((p.body.sore ?? 0) >= 40) c.push({ name: "Sore", good: false, xp: 0.9, perf: 0.92 });
  if (isBleeding(p)) c.push({ name: "Bleeding", good: false, xp: 0.9, perf: 0.85 });
  const bad = p.health.injuries.filter((i) => i.severity >= 2).length;
  if (bad > 0) c.push({ name: "Injured", good: false, xp: 0.9, perf: Math.max(0.5, 1 - 0.15 * bad) });
  if (p.health.injuries.some((i) => i.kind === "infection")) c.push({ name: "Feverish", good: false, xp: 0.7, perf: 0.7 });
  if (p.health.injuries.some((i) => i.kind === "venom" && !i.treated)) c.push({ name: "Poisoned", good: false, xp: 0.5, perf: 0.5 });
  return c;
}

export function conditionXpMultiplier(p: Player): number {
  return conditions(p).reduce((m, c) => m * c.xp, 1);
}

export function performanceMultiplier(p: Player): number {
  return conditions(p).reduce((m, c) => m * c.perf, 1);
}

const HUNGER_PER_HOUR = 100 / 24;
const ENERGY_PER_WAKING_HOUR = 100 / 20;
const ENERGY_PER_SLEEP_HOUR = 100 / 7.5;

export function needsTick(p: Player, hours: number, a: Activity, mods: { hunger?: number; fatigue?: number } = {}): void {
  const n = p.needs;
  const sleeping = a.kind === "sleep";
  let hunger = HUNGER_PER_HOUR * hours * (sleeping ? 0.5 : Math.max(1, a.effort)) * (mods.hunger ?? 1);
  if (p.traits.includes("ironStomach")) hunger *= 0.85;
  n.hunger = clamp(n.hunger - hunger);
  if (sleeping) n.energy = clamp(n.energy + ENERGY_PER_SLEEP_HOUR * (a.sleepQuality ?? 1) * hours);
  else n.energy = clamp(n.energy - ENERGY_PER_WAKING_HOUR * a.effort * hours * (mods.fatigue ?? 1));
  // Soreness fades with time, faster in sleep.
  if (p.body.sore) p.body.sore = Math.max(0, p.body.sore - (sleeping ? 8 : 3) * hours);

  let stress = 0;
  if (n.hunger < 10) stress += 1.2;
  else if (n.hunger < 30) stress += 0.6;
  if (n.energy < 20) stress += 0.5;
  stress += p.health.injuries.filter((i) => i.severity >= 2).length * 0.3;
  if (sleeping) stress -= 1.0 * (a.sleepQuality ?? 1);
  if (a.kind === "rest") stress -= 0.5;
  if (stress > 0 && p.traits.includes("hotBlooded")) stress *= 1.3;
  n.stress = clamp(n.stress + stress * hours);
}

/** Food value of a good for the player (same units as villagers: 1.0 = a day's food). */
export function foodValue(g: GoodId): number {
  return NEEDS.food.goods.find((x) => x.good === g)?.value ?? 0;
}

export const PROTEIN_FOODS: GoodId[] = ["fish", "salted_fish", "meat", "eggs"];

/** Eat food worth `value` (food units). */
export function eat(p: Player, value: number, protein: boolean): void {
  p.needs.hunger = clamp(p.needs.hunger + value * 100);
  p.body.foodToday += value;
  if (protein) p.body.proteinToday += value;
}

/** Edible goods in the inventory, perishables first. */
export function edibleInInventory(p: Player): GoodId[] {
  return (Object.keys(p.inventory) as GoodId[])
    .filter((g) => (p.inventory[g] ?? 0) > 0.001 && foodValue(g) > 0)
    .sort((a, b) => GOODS[b].spoil - GOODS[a].spoil);
}

export function clamp(x: number, lo = 0, hi = 100): number {
  return x < lo ? lo : x > hi ? hi : x;
}
