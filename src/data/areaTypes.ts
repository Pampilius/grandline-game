// Area types (design 02 §5). Milestone 1 implements Coastal Forest only;
// Mountain Highland and Desert Steppe arrive in Milestone 6.
import type { Season } from "../core/time";
import type { WeatherKind, Temperature } from "../systems/weather";
import type { ProfessionId, ResourceId } from "./professions";

export interface AreaTypeDef {
  name: string;
  available: boolean;
  description: string;
  weather: Record<Season, { kinds: Partial<Record<WeatherKind, number>>; temperature: Partial<Record<Temperature, number>> }>;
  /** Profession weights for the generator (before features). */
  professions: Partial<Record<ProfessionId, number>>;
  /** Resource richness ranges [min, max] rolled per village. */
  resources: Record<ResourceId, [number, number]>;
  wildZones: { name: string; danger: string; note: string }[];
  /** Trader ships arrive every [min, max] days; storms delay them. */
  traderInterval: [number, number];
}

export const AREA_TYPES = {
  coastalForest: {
    name: "Coastal Forest",
    available: true,
    description: "A fishing island with farmland, deep woods, cliffs and wreck-strewn shoals.",
    weather: {
      Spring: { kinds: { Clear: 3, Cloudy: 3, Windy: 2, Rain: 3, Storm: 0.4, Fog: 1.5 }, temperature: { Cool: 3, Mild: 5, Warm: 1 } },
      Summer: { kinds: { Clear: 6, Cloudy: 2, Windy: 2, Rain: 1.5, Storm: 0.8, Fog: 0.5 }, temperature: { Mild: 2, Warm: 5, Hot: 2 } },
      Autumn: { kinds: { Clear: 2.5, Cloudy: 3, Windy: 3, Rain: 3, Storm: 1.2, Fog: 2 }, temperature: { Cool: 4, Mild: 4, Cold: 1 } },
      Winter: { kinds: { Clear: 2, Cloudy: 4, Windy: 3, Rain: 3, Storm: 1.0, Fog: 1.5 }, temperature: { Cold: 5, Cool: 4, Mild: 0.5 } },
    },
    professions: {
      fisher: 15, fish_salter: 3, saltworker: 3, farmer: 9, gardener: 8, orchardist: 3, butcher: 2.2, hunter: 1.5,
      miller: 1.2, baker: 2, woodcutter: 6, brewer: 1, ropemaker: 1, tanner: 1, tailor: 1.6, smith: 1.2,
      herbalist: 1, carpenter: 2, boatwright: 1, labourer: 9, dockhand: 4, servant: 3.5, sailor: 3,
      shopkeeper: 4, merchant: 1.3, innkeeper: 1.4, guard: 4, official: 1, landowner: 1,
    },
    resources: { fish: [0.55, 1.35], soil: [0.55, 1.3], timber: [0.75, 1.3], salt: [0.6, 1.3], game: [0.6, 1.2], herbs: [0.6, 1.3] },
    wildZones: [
      { name: "Beach and coves", danger: "Low", note: "Beachcombing, shellfish; smugglers at night" },
      { name: "Forest edge", danger: "Low–Medium", note: "Gathering, small game, woodcutting" },
      { name: "Deepwood", danger: "High", note: "Big game, rare herbs, getting lost" },
      { name: "Cliffs and sea caves", danger: "Medium–High", note: "Nests; caves flood at high tide" },
      { name: "Wreck shoals", danger: "High", note: "Salvage after storms" },
    ],
    traderInterval: [7, 20],
  },
  mountainHighland: {
    name: "Mountain Highland",
    available: false,
    description: "Coming in Milestone 6.",
    weather: {
      Spring: { kinds: { Clear: 1 }, temperature: { Cool: 1 } },
      Summer: { kinds: { Clear: 1 }, temperature: { Mild: 1 } },
      Autumn: { kinds: { Clear: 1 }, temperature: { Cool: 1 } },
      Winter: { kinds: { Clear: 1 }, temperature: { Cold: 1 } },
    },
    professions: {},
    resources: { fish: [1, 1], soil: [1, 1], timber: [1, 1], salt: [1, 1], game: [1, 1], herbs: [1, 1] },
    wildZones: [],
    traderInterval: [10, 25],
  },
  desertSteppe: {
    name: "Desert Steppe",
    available: false,
    description: "Coming in Milestone 6.",
    weather: {
      Spring: { kinds: { Clear: 1 }, temperature: { Warm: 1 } },
      Summer: { kinds: { Clear: 1 }, temperature: { Hot: 1 } },
      Autumn: { kinds: { Clear: 1 }, temperature: { Warm: 1 } },
      Winter: { kinds: { Clear: 1 }, temperature: { Mild: 1 } },
    },
    professions: {},
    resources: { fish: [1, 1], soil: [1, 1], timber: [1, 1], salt: [1, 1], game: [1, 1], herbs: [1, 1] },
    wildZones: [],
    traderInterval: [10, 25],
  },
} as const satisfies Record<string, AreaTypeDef>;

export type AreaTypeId = keyof typeof AREA_TYPES;
export const AREA_TYPE_IDS = Object.keys(AREA_TYPES) as AreaTypeId[];

export function areaDef(id: AreaTypeId): AreaTypeDef {
  return AREA_TYPES[id];
}
