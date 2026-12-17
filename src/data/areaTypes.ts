// Area types (design 02 §5): Coastal Forest (Milestone 1), Mountain Highland and Desert Steppe
// (Milestone 6). Every village is on an island coast; the area type decides the interior.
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
    resources: { fish: [0.55, 1.35], soil: [0.55, 1.3], timber: [0.75, 1.3], salt: [0.6, 1.3], game: [0.6, 1.2], herbs: [0.6, 1.3], ore: [0, 0] },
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
    available: true,
    description: "A mountain rising out of the sea: terraced fields, pine woods, a mine, a gorge, and cold peaks.",
    weather: {
      Spring: { kinds: { Clear: 3, Cloudy: 3, Windy: 3, Rain: 2.5, Storm: 0.3, Fog: 2.5, Snow: 0.8 }, temperature: { Cold: 2, Cool: 5, Mild: 2 } },
      Summer: { kinds: { Clear: 6, Cloudy: 2, Windy: 2, Rain: 2, Storm: 0.6, Fog: 1 }, temperature: { Cool: 2, Mild: 5, Warm: 2 } },
      Autumn: { kinds: { Clear: 3, Cloudy: 3, Windy: 3, Rain: 2.5, Storm: 0.8, Fog: 2, Snow: 1 }, temperature: { Cold: 3, Cool: 5, Mild: 1 } },
      Winter: { kinds: { Clear: 2.5, Cloudy: 3, Windy: 3, Snow: 4, Storm: 0.6, Fog: 1.5 }, temperature: { Cold: 7, Cool: 2 } },
    },
    professions: {
      fisher: 12, fish_salter: 2, saltworker: 0.6, farmer: 8, gardener: 9, orchardist: 2.5, butcher: 5, hunter: 2,
      miller: 1.2, baker: 2, woodcutter: 6, miner: 4, brewer: 1, ropemaker: 0.6, tanner: 1.5, tailor: 1.6, smith: 2.2,
      herbalist: 1.2, carpenter: 2, boatwright: 0.7, labourer: 6, dockhand: 2.5, servant: 3, sailor: 1.6,
      shopkeeper: 4, merchant: 1.3, innkeeper: 1.4, guard: 4.5, official: 1, landowner: 1,
    },
    resources: { fish: [0.6, 1.1], soil: [0.6, 1.05], timber: [0.9, 1.4], salt: [0.25, 0.55], game: [0.9, 1.35], herbs: [0.7, 1.3], ore: [0.7, 1.3] },
    wildZones: [
      { name: "Terraced fields", danger: "Low", note: "Farming, goats" },
      { name: "Pine woods", danger: "Medium", note: "Timber, game, herbs" },
      { name: "Foothills and quarry", danger: "Medium", note: "Stone, boulder training, the old mine" },
      { name: "River gorge and waterfall", danger: "Medium", note: "Fishing, waterfall training" },
      { name: "Peaks", danger: "High", note: "Eagles, cold, views of the sea" },
    ],
    traderInterval: [10, 24],
  },
  desertSteppe: {
    name: "Desert Steppe",
    available: true,
    description: "A dry island: an oasis, grass steppe, badlands, dunes and salt flats. Water is life out there.",
    weather: {
      Spring: { kinds: { Clear: 7, Cloudy: 1, Windy: 3, Sandstorm: 1, Rain: 0.4 }, temperature: { Mild: 2, Warm: 5, Hot: 2 } },
      Summer: { kinds: { Clear: 8, Cloudy: 0.5, Windy: 2, Sandstorm: 1.5 }, temperature: { Warm: 2, Hot: 7 } },
      Autumn: { kinds: { Clear: 6, Cloudy: 1.5, Windy: 3, Sandstorm: 1, Rain: 0.8, Storm: 0.3 }, temperature: { Mild: 3, Warm: 5, Hot: 1 } },
      Winter: { kinds: { Clear: 6, Cloudy: 2, Windy: 3, Rain: 1, Storm: 0.3, Fog: 0.5 }, temperature: { Cool: 3, Mild: 5, Warm: 1 } },
    },
    professions: {
      fisher: 14, fish_salter: 3, saltworker: 3, farmer: 4, gardener: 7, orchardist: 5, butcher: 5, hunter: 1,
      miller: 1, baker: 2, woodcutter: 7, miner: 1.5, brewer: 0.6, ropemaker: 0.6, tanner: 1.5, tailor: 1.6, smith: 1.2,
      herbalist: 0.8, carpenter: 1.2, boatwright: 0.8, labourer: 5, dockhand: 4, servant: 3.5, sailor: 3,
      shopkeeper: 4.5, merchant: 2, innkeeper: 1.4, guard: 4, official: 1, landowner: 1.2,
    },
    resources: { fish: [0.7, 1.25], soil: [0.5, 0.9], timber: [0.5, 0.8], salt: [0.9, 1.5], game: [0.6, 1.0], herbs: [0.4, 0.8], ore: [0.2, 0.6] },
    wildZones: [
      { name: "Oasis and date groves", danger: "Low", note: "Water, farming" },
      { name: "Grass steppe", danger: "Medium", note: "Grazing, game, riders" },
      { name: "Rocky badlands", danger: "High", note: "Caves, lizards, ambush spots, ruins" },
      { name: "Dunes", danger: "High", note: "Getting lost, heat, sandstorms" },
      { name: "Salt flats", danger: "Medium", note: "Salt, mirages" },
    ],
    traderInterval: [9, 22],
  },
} as const satisfies Record<string, AreaTypeDef>;

export type AreaTypeId = keyof typeof AREA_TYPES;
export const AREA_TYPE_IDS = Object.keys(AREA_TYPES) as AreaTypeId[];

export function areaDef(id: AreaTypeId): AreaTypeDef {
  return AREA_TYPES[id];
}
