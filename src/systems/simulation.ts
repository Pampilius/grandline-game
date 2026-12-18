import { moneyDaily } from "./money/bank";
// Advancing time: runs the daily and monthly simulation at day boundaries (midnight).
import { GOODS } from "../data/goods";
import { PROFESSIONS } from "../data/professions";
import type { Rng } from "../core/rng";
import { DAYS_PER_SEASON, MINUTES_PER_DAY, dayIndexOf, seasonOfDay } from "../core/time";
import { type GameState, LOG_LIMIT, type LogEntry } from "../core/state";
import { economyDay, monthlyUpdate, productionPhase } from "./economy";
import { peopleDay } from "./people/daily";
import { boardDay } from "./board/daily";
import { createTrader, driftOutsidePrices, scheduleNextTrader, tradeDay } from "./traders";
import { rollWeather } from "./weather";

export function addLog(state: GameState, kind: LogEntry["kind"], text: string, t = state.time): void {
  state.log.push({ t, kind, text });
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

export function isMarketDay(state: GameState, dayIndex = dayIndexOf(state.time)): boolean {
  return dayIndex % 7 === state.village.marketDay;
}

/** Advance the clock; returns how many day boundaries were crossed. */
export function advance(state: GameState, rng: Rng, minutes: number): number {
  let remaining = Math.max(0, Math.floor(minutes));
  let days = 0;
  while (remaining > 0) {
    const toMidnight = MINUTES_PER_DAY - (state.time % MINUTES_PER_DAY);
    if (remaining >= toMidnight) {
      state.time += toMidnight;
      remaining -= toMidnight;
      const finishedDay = dayIndexOf(state.time) - 1;
      endOfDay(state, rng, finishedDay);
      startOfDay(state, rng, finishedDay + 1);
      days++;
    } else {
      state.time += remaining;
      remaining = 0;
    }
  }
  return days;
}

/** Runs one full simulated day (used by advance and by the generator's warm-up). */
export function endOfDay(state: GameState, rng: Rng, dayIndex: number, quiet = false): void {
  const v = state.village;
  const log = (kind: LogEntry["kind"], text: string) => {
    if (!quiet) addLog(state, kind, text);
  };

  // Trading happens during the day while a ship is in port.
  if (state.world.trader) {
    tradeDay(state);
    state.world.trader.daysLeft--;
    if (state.world.trader.daysLeft <= 0) {
      const t = state.world.trader;
      log("trade", `The ${t.ship} sails away. It bought goods worth ${fmtCoin(t.boughtValue)} and sold ${fmtCoin(t.soldValue)}.`);
      state.world.trader = null;
      scheduleNextTrader(state, rng, dayIndex);
    }
  }

  const res = economyDay(state, dayIndex);
  for (const g of res.newShortages)
    log("economy", `${GOODS[g].name} is running short. The price has jumped to ${v.goods[g].price.toFixed(1)} b.`);
  for (const g of res.endedShortages) log("economy", `${GOODS[g].name} prices have calmed down.`);

  driftOutsidePrices(state, rng);
  peopleDay(state, rng, dayIndex, quiet);
  boardDay(state, rng, dayIndex, quiet);
  if (state.money) for (const t of moneyDaily(state, rng)) state.people.events.push({ title: "Money", text: t, t: state.time });

  // Monthly (every 30 days): population, labour, level.
  if ((dayIndex + 1) % DAYS_PER_SEASON === 0) {
    const r = monthlyUpdate(v, rng);
    if (r.populationChange > 0) log("village", `${r.populationChange} people settled in the village this month.`);
    if (r.populationChange < 0) log("village", `${-r.populationChange} people left the village this month.`);
    for (const m of r.moved)
      log("economy", `${m.n} ${PROFESSIONS[m.from].name.toLowerCase()}s turned to work as ${PROFESSIONS[m.to].name.toLowerCase()}s.`);
    if (r.levelChange > 0) log("village", `${v.name} has grown. It is now a level ${v.level} settlement.`);
    if (r.levelChange < 0) log("village", `${v.name} has shrunk to a level ${v.level} settlement.`);
  }
}

export function startOfDay(state: GameState, rng: Rng, dayIndex: number, quiet = false): void {
  const season = seasonOfDay(dayIndex);
  const prev = state.weather;
  state.weather = rollWeather(rng, state.village.area, season, prev);
  const log = (kind: LogEntry["kind"], text: string) => {
    if (!quiet) addLog(state, kind, text, dayIndex * MINUTES_PER_DAY);
  };
  if (dayIndex % DAYS_PER_SEASON === 0 && dayIndex > 0) log("weather", `${season} has begun.`);
  if (state.weather.kind === "Storm") log("weather", "A storm batters the island. The boats stay in.");
  productionPhase(state, dayIndex);

  if (!state.world.trader && dayIndex >= state.world.nextTraderDay) {
    if (state.weather.kind === "Storm") {
      state.world.nextTraderDay = dayIndex + 1;
      log("trade", "The trader ship everyone expected hasn't come. Probably sheltering from the storm.");
    } else {
      const t = createTrader(state, rng);
      state.world.trader = t;
      log("trade", `The trader ship ${t.ship} (${t.captain}) has docked. It will stay ${t.daysLeft} days.`);
    }
  }
  if (isMarketDay(state, dayIndex)) log("village", "It's market day. The square is full of stalls.");
}

export function fmtCoin(bronze: number): string {
  const b = Math.round(bronze);
  const g = Math.floor(b / 10000);
  const s = Math.floor((b % 10000) / 100);
  const r = b % 100;
  const parts: string[] = [];
  if (g) parts.push(`${g} g`);
  if (s) parts.push(`${s} s`);
  if (r || parts.length === 0) parts.push(`${r} b`);
  return parts.join(" ");
}
