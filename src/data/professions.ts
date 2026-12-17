// Professions of residents (design 02 / 07 / 08). Producers turn inputs into outputs
// per worker per day; service workers provide village services.
import type { ClassId } from "./classes";
import type { GoodId } from "./goods";
import type { Season } from "../core/time";
import type { WeatherKind } from "../systems/weather";

export const SERVICE_IDS = ["healthcare", "safety", "worship", "entertainment", "education", "trade", "transport"] as const;
export type ServiceId = (typeof SERVICE_IDS)[number];

export const SERVICE_INFO: Record<ServiceId, { name: string; peoplePerWorker: number }> = {
  healthcare: { name: "Healthcare", peoplePerWorker: 120 },
  safety: { name: "Safety", peoplePerWorker: 30 },
  worship: { name: "Worship", peoplePerWorker: 180 },
  entertainment: { name: "Entertainment", peoplePerWorker: 70 },
  education: { name: "Education", peoplePerWorker: 30 }, // children per teacher
  trade: { name: "Trade", peoplePerWorker: 40 },
  transport: { name: "Transport", peoplePerWorker: 40 },
};

/** Which resource richness scales a profession's output. */
export type ResourceId = "fish" | "soil" | "timber" | "salt" | "game" | "herbs" | "ore";

export interface ProfessionDef {
  name: string;
  cls: ClassId;
  inputs?: Partial<Record<GoodId, number>>;
  outputs?: Partial<Record<GoodId, number>>;
  service?: ServiceId;
  resource?: ResourceId;
  season?: Partial<Record<Season, number>>;
  weather?: Partial<Record<WeatherKind, number>>;
  /** Counted as a fighter (design: well under 50% of the village). */
  fighter?: boolean;
}

export const PROFESSIONS = {
  fisher: {
    name: "Fisher", cls: "working", outputs: { fish: 10 }, resource: "fish",
    season: { Winter: 0.6, Summer: 1.1 }, weather: { Storm: 0, Rain: 0.6, Fog: 0.5, Windy: 0.75, Snow: 0.5, Sandstorm: 0.3 },
  },
  fish_salter: { name: "Fish salter", cls: "working", inputs: { fish: 7, salt: 0.7 }, outputs: { salted_fish: 6 } },
  saltworker: {
    name: "Saltworker", cls: "poor", outputs: { salt: 3.5 }, resource: "salt",
    season: { Summer: 1.4, Winter: 0.3, Autumn: 0.8 }, weather: { Rain: 0.1, Storm: 0, Cloudy: 0.6, Fog: 0.5, Snow: 0, Sandstorm: 0.2 },
  },
  farmer: {
    name: "Grain farmer", cls: "working", outputs: { grain: 2.4, hemp: 0.25 }, resource: "soil",
    season: { Spring: 0.5, Summer: 0.9, Autumn: 1.9, Winter: 0.1 },
  },
  gardener: {
    name: "Market gardener", cls: "working", outputs: { vegetables: 2.4, eggs: 0.6 }, resource: "soil",
    season: { Spring: 0.8, Summer: 1.2, Autumn: 1.1, Winter: 0.4 },
  },
  orchardist: {
    name: "Orchard keeper", cls: "working", outputs: { fruit: 2.2, honey: 0.12 }, resource: "soil",
    season: { Spring: 0.3, Summer: 1.2, Autumn: 1.5, Winter: 0 },
  },
  butcher: { name: "Butcher / herder", cls: "working", outputs: { meat: 3, hides: 0.4 }, resource: "game" },
  miller: { name: "Miller", cls: "working", inputs: { grain: 8 }, outputs: { flour: 7 } },
  baker: { name: "Baker", cls: "working", inputs: { flour: 3, firewood: 1 }, outputs: { bread: 48 } },
  woodcutter: {
    name: "Woodcutter", cls: "poor", outputs: { firewood: 9, timber: 0.5 }, resource: "timber",
    weather: { Storm: 0.2, Rain: 0.7, Snow: 0.6, Sandstorm: 0.2 },
  },
  miner: { name: "Miner", cls: "poor", outputs: { iron: 0.3 }, resource: "ore", season: { Winter: 0.8 }, weather: { Snow: 0.7 } },
  brewer: { name: "Brewer", cls: "working", inputs: { grain: 3 }, outputs: { ale: 16 } },
  ropemaker: { name: "Ropemaker", cls: "working", inputs: { hemp: 1.5 }, outputs: { rope: 2 } },
  tanner: { name: "Tanner", cls: "working", inputs: { hides: 1.2 }, outputs: { leather: 1 } },
  tailor: { name: "Tailor", cls: "working", inputs: { cloth: 0.6 }, outputs: { clothing: 0.5, bandages: 1.5 } },
  smith: { name: "Smith", cls: "middle", inputs: { iron: 0.5, firewood: 1.5 }, outputs: { tools: 0.5 } },
  herbalist: { name: "Herbalist", cls: "working", outputs: { medicine: 0.35 }, resource: "herbs", season: { Winter: 0.4 } },
  carpenter: { name: "Carpenter", cls: "working", inputs: { timber: 0.4 } },
  boatwright: { name: "Boatwright", cls: "working", inputs: { timber: 0.3, rope: 0.1 } },
  labourer: { name: "Labourer", cls: "poor" },
  dockhand: { name: "Dockhand", cls: "poor", service: "transport" },
  servant: { name: "Servant", cls: "poor" },
  sailor: { name: "Sailor", cls: "working" },
  shopkeeper: { name: "Shopkeeper", cls: "middle", service: "trade" },
  merchant: { name: "Merchant", cls: "wealthy", service: "trade" },
  innkeeper: { name: "Innkeeper", cls: "middle", service: "entertainment" },
  guard: { name: "Militia guard", cls: "working", service: "safety", fighter: true },
  hunter: { name: "Hunter", cls: "working", outputs: { meat: 1.5, hides: 0.5 }, resource: "game", fighter: true, weather: { Storm: 0, Rain: 0.6, Snow: 0.7, Sandstorm: 0 } },
  marine: { name: "Marine", cls: "working", service: "safety", fighter: true },
  clergy: { name: "Shrine keeper", cls: "middle", service: "worship" },
  doctor: { name: "Doctor", cls: "middle", service: "healthcare" },
  teacher: { name: "Teacher", cls: "middle", service: "education" },
  official: { name: "Official", cls: "middle" },
  landowner: { name: "Landowner", cls: "wealthy" },
} as const satisfies Record<string, ProfessionDef>;

export type ProfessionId = keyof typeof PROFESSIONS;
export const PROFESSION_IDS = Object.keys(PROFESSIONS) as ProfessionId[];

export function professionDef(id: ProfessionId): ProfessionDef {
  return PROFESSIONS[id];
}
