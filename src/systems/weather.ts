// Daily weather (design 11). Weather is rolled once per day from the area type's
// seasonal table, with persistence: tomorrow tends to resemble today.
import { Rng } from "../core/rng";
import { Season } from "../core/time";
import { AREA_TYPES, AreaTypeId } from "../data/areaTypes";

export const WEATHER_KINDS = ["Clear", "Cloudy", "Windy", "Rain", "Storm", "Fog", "Snow", "Sandstorm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];
export type Temperature = "Cold" | "Cool" | "Mild" | "Warm" | "Hot";

export interface WeatherState {
  kind: WeatherKind;
  temperature: Temperature;
}

const PERSISTENCE = 0.4; // chance to keep yesterday's weather before rolling

export function rollWeather(
  rng: Rng,
  area: AreaTypeId,
  season: Season,
  yesterday: WeatherState | null,
): WeatherState {
  const table = AREA_TYPES[area].weather[season];
  let kind: WeatherKind;
  if (yesterday && yesterday.kind !== "Storm" && rng.chance(PERSISTENCE)) {
    kind = yesterday.kind; // storms rarely last more than a day
  } else {
    kind = weightedPick(rng, table.kinds);
  }
  const temperature = weightedPick(rng, table.temperature);
  return { kind, temperature };
}

export function weightedPick<K extends string>(rng: Rng, weights: Partial<Record<K, number>>): K {
  const entries = Object.entries(weights) as [K, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) throw new Error("weightedPick: no positive weights");
  let roll = rng.next() * total;
  for (const [k, w] of entries) {
    roll -= w;
    if (roll < 0) return k;
  }
  return entries[entries.length - 1]![0];
}

export function describeWeather(w: WeatherState): string {
  return `${w.kind}, ${w.temperature.toLowerCase()}`;
}
