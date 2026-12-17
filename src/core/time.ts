// Game time. The clock is a single integer: minutes since the start of the run.
// Calendar: 4 seasons × 30 days = 120-day year (design 11). Day 1 of Spring, Year 1 at 06:00.

export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = 24 * 60;
export const DAYS_PER_SEASON = 30;
export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"] as const;
export type Season = (typeof SEASONS)[number];
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS.length;

/** The run starts at 06:00 on day 0 so the first thing the player sees is morning. */
export const START_MINUTE = 6 * MINUTES_PER_HOUR;

export type DayPhase = "Dawn" | "Morning" | "Afternoon" | "Evening" | "Night" | "Deep Night";

export interface CalendarDate {
  /** 0-based day count since start */
  dayIndex: number;
  year: number; // 1-based
  season: Season;
  dayOfSeason: number; // 1-based
  hour: number;
  minute: number;
  phase: DayPhase;
}

export function dayIndexOf(minutes: number): number {
  return Math.floor(minutes / MINUTES_PER_DAY);
}

export function seasonOfDay(dayIndex: number): Season {
  const s = Math.floor((((dayIndex % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR) / DAYS_PER_SEASON);
  return SEASONS[s] ?? "Spring";
}

export function phaseOfHour(hour: number): DayPhase {
  if (hour >= 5 && hour < 7) return "Dawn";
  if (hour >= 7 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 21) return "Evening";
  if (hour >= 21 || hour < 1) return "Night";
  return "Deep Night";
}

export function isDark(hour: number): boolean {
  return hour >= 21 || hour < 5;
}

export function toDate(minutes: number): CalendarDate {
  const dayIndex = dayIndexOf(minutes);
  const inDay = minutes - dayIndex * MINUTES_PER_DAY;
  const hour = Math.floor(inDay / MINUTES_PER_HOUR);
  const minute = inDay % MINUTES_PER_HOUR;
  return {
    dayIndex,
    year: Math.floor(dayIndex / DAYS_PER_YEAR) + 1,
    season: seasonOfDay(dayIndex),
    dayOfSeason: (dayIndex % DAYS_PER_SEASON) + 1,
    hour,
    minute,
    phase: phaseOfHour(hour),
  };
}

export function formatClock(minutes: number): string {
  const d = toDate(minutes);
  return `${String(d.hour).padStart(2, "0")}:${String(d.minute).padStart(2, "0")}`;
}

export function formatDate(minutes: number): string {
  const d = toDate(minutes);
  return `${d.season} ${d.dayOfSeason}, Year ${d.year}`;
}

// ---------- Tides ----------
// Semi-diurnal tide: period ≈ 12h25m. Phase offset comes from the village seed.
export const TIDE_PERIOD_MIN = 745;

export type TideState = "Low" | "Rising" | "High" | "Falling";

/** Tide height in [-1, 1]. */
export function tideHeight(minutes: number, offset: number): number {
  return Math.cos(((minutes + offset) / TIDE_PERIOD_MIN) * 2 * Math.PI);
}

export function tideState(minutes: number, offset: number): TideState {
  const h = tideHeight(minutes, offset);
  const next = tideHeight(minutes + 10, offset);
  if (h > 0.7) return "High";
  if (h < -0.7) return "Low";
  return next > h ? "Rising" : "Falling";
}

/** Minutes until the next high tide (for UI / later Weather Sense). */
export function minutesToNextHigh(minutes: number, offset: number): number {
  const phase = (((minutes + offset) % TIDE_PERIOD_MIN) + TIDE_PERIOD_MIN) % TIDE_PERIOD_MIN;
  return phase === 0 ? 0 : TIDE_PERIOD_MIN - phase;
}
