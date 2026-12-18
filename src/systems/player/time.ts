import { heistDaily } from "../sea/heist";
import { shipwrightDaily } from "../sea/shipwright";
import { seaDaily } from "../sea/ships";
import { crimeDaily } from "../crime/crime";
import { followersDaily } from "../people/followers";
import { buildingDaily } from "../building/base";
import { terrainAt } from "../island/generate";
import { TERRAIN } from "../../data/terrain";
import { isNight } from "../island/travel";
import { boostMult, expireBuffs } from "../growth/boosters";
import { checkTalents } from "../growth/talents";
// Advancing time with the player in it: the village simulates, and the player's needs and
// health tick along. Interrupts when the player collapses or dies.
import type { Rng } from "../../core/rng";
import { MINUTES_PER_DAY, dayIndexOf, DAYS_PER_SEASON } from "../../core/time";
import { GOODS, type GoodId } from "../../data/goods";
import type { GameState } from "../../core/state";
import { addLog, advance } from "../simulation";
import { checkCrisis, healthDaily, healthTick, remember } from "./health";
import { needsTick } from "./needs";
import { ageYears } from "./progress";
import type { Activity, Player } from "./types";
import { refreshShopCash } from "./shop";
import { checkMissedShifts } from "./work";

const CHUNK = 15; // minutes

export interface AdvanceResult {
  minutes: number;
  interrupted: null | "dead" | "collapse";
  message: string | null;
  days: number;
}

export function advancePlayer(state: GameState, rng: Rng, minutes: number, activity: Activity): AdvanceResult {
  const p = state.player;
  let done = 0;
  let days = 0;
  if (!p || p.dead) {
    days = advance(state, rng, minutes);
    return { minutes, interrupted: null, message: null, days };
  }
  while (done < minutes) {
    const step = Math.min(CHUNK, minutes - done);
    const beforeDay = dayIndexOf(state.time);
    const d = advance(state, rng, step);
    done += step;
    needsTick(p, step / 60, activity, { hunger: boostMult(p, state.time, "hunger"), fatigue: boostMult(p, state.time, "fatigue") });
    if (p.buffs.length) for (const m of expireBuffs(p, state.time)) addLog(state, "you", m);
    thirst(state, p, step / 60, activity);
    healthTick(p, step / 60, activity.kind === "sleep", state.time);
    if (d > 0) {
      days += d;
      for (let i = 0; i < d; i++) playerDaily(state, rng, beforeDay + i);
    }
    const crisis = checkCrisis(p, state.time);
    if (crisis?.kind === "dead") {
      die(state, crisis.cause);
      return { minutes: done, interrupted: "dead", message: crisis.cause, days };
    }
    if (crisis?.kind === "collapse" && activity.kind !== "sleep") {
      remember(p, crisis.cause);
      addLog(state, "you", crisis.cause);
      // You lie where you fell until your body recovers a little.
      const r = advancePlayer(state, rng, 6 * 60, { kind: "sleep", effort: 0, sleepQuality: 0.4 });
      return { minutes: done + r.minutes, interrupted: r.interrupted ?? "collapse", message: r.message ?? crisis.cause, days: days + r.days };
    }
  }
  return { minutes: done, interrupted: null, message: null, days };
}

/** Water (design 02 §5): out in the desert it drains fast; anywhere else you drink freely. */
function thirst(state: GameState, p: NonNullable<GameState["player"]>, hours: number, activity: { kind: string; effort: number }): void {
  if (!p.map || state.village.area !== "desertSteppe") { p.body.water = 100; return; }
  const t = terrainAt(state.island, p.map.x, p.map.y);
  if (TERRAIN[t].water || t === "village") { p.body.water = 100; return; }
  const hot = state.weather.temperature === "Hot" ? 1.5 : state.weather.temperature === "Warm" ? 1.15 : 0.8;
  const night = isNight(state) ? 0.4 : 1;
  const rate = (TERRAIN[t].dry ? 7 : 3.5) * hot * night * (activity.kind === "sleep" ? 0.4 : Math.max(0.6, activity.effort)) * boostMult(p, state.time, "thirst");
  p.body.water = Math.max(0, (p.body.water ?? 100) - rate * hours);
  if (p.body.water < 10) p.needs.energy = Math.max(0, p.needs.energy - 4 * hours);
  if (p.body.water <= 0) p.health.parts.head -= 1.2 * hours;
}

/** Runs once per finished day (at midnight). */
function playerDaily(state: GameState, rng: Rng, finishedDay: number): void {
  const p = state.player;
  if (!p) return;
  p.stats.daysAlive++;
  for (const t of checkTalents(state)) state.people.events.push({ title: "A new talent", text: t, t: state.time });
  for (const t of buildingDaily(state, rng)) state.people.events.push({ title: "Building", text: t, t: state.time });
  for (const t of followersDaily(state, rng)) state.people.events.push({ title: "Your followers", text: t, t: state.time });
  if (state.crime) crimeDaily(state, rng);
  if (state.sea) for (const t of heistDaily(state, rng)) state.people.events.push({ title: "At anchor", text: t, t: state.time });
  if (state.sea) for (const t of shipwrightDaily(state, rng)) state.people.events.push({ title: "Shipwright", text: t, t: state.time });
  if (state.sea) for (const t of seaDaily(state, rng)) state.people.events.push({ title: "Your boat", text: t, t: state.time });
  // Food in your bag spoils like food in the market.
  for (const g of Object.keys(p.inventory) as GoodId[]) {
    const q = p.inventory[g] ?? 0;
    const left = q * (1 - GOODS[g].spoil);
    if (left < 0.05) delete p.inventory[g];
    else p.inventory[g] = Math.round(left * 100) / 100;
  }
  // Nutrition: a rolling average of how well you ate.
  const ate = Math.min(1, p.body.foodToday);
  p.body.nutrition = p.body.nutrition * 0.85 + ate * 0.15;
  p.body.foodToday = 0;
  p.body.protein = (p.body.protein ?? 0.6) * 0.6 + Math.min(1, p.body.proteinToday / 0.35) * 0.4;
  p.body.proteinToday = 0;
  for (const m of healthDaily(p, rng, boostMult(p, state.time, "healing"))) addLog(state, "you", m);
  // Growth: a little each month until 20, more if well fed.
  if ((finishedDay + 1) % DAYS_PER_SEASON === 0 && ageYears(p, state.time) < 20) {
    const grow = p.body.nutrition > 0.75 ? 1.2 : p.body.nutrition > 0.5 ? 0.7 : 0.3;
    p.body.stature = Math.round((p.body.stature + grow) * 10) / 10;
    p.body.weight = Math.round((p.body.weight + grow * 0.6 * p.body.nutrition) * 10) / 10;
  }
  const yearsBefore = p.startAge + Math.floor(finishedDay / 120);
  if (ageYears(p, (finishedDay + 1) * MINUTES_PER_DAY) > yearsBefore) addLog(state, "you", `You turned ${ageYears(p, (finishedDay + 1) * MINUTES_PER_DAY)} today.`);
  for (const m of checkMissedShifts(p, finishedDay + 1)) addLog(state, "you", m);
  refreshShopCash(state);
}

export function die(state: GameState, cause: string): void {
  const p = state.player;
  if (!p || p.dead) return;
  p.dead = { t: state.time, cause, chain: [...p.recent] };
  addLog(state, "you", `${p.name} died. ${cause}`);
}

export function isPlayerAlive(p: Player | null): p is Player {
  return !!p && !p.dead;
}
