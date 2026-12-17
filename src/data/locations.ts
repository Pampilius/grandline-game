// Village location modules (design 02 §4). The generator includes a module when its
// requirement is met. Hours: [open, close] in whole hours; close < open wraps past midnight;
// null = always open.
import type { FeatureId } from "./features";
import type { ProfessionId } from "./professions";

export const DISTRICTS = ["Village Center", "Harbour", "Residential", "Farmland", "Outskirts"] as const;
export type District = (typeof DISTRICTS)[number];

export interface LocationDef {
  name: string;
  district: District;
  hours: [number, number] | null;
  /** Always present, or present if a feature is on, or if the village has workers of a profession. */
  requires: "core" | { feature: FeatureId } | { profession: ProfessionId };
  /** Professions that work here (for the map's worker counts). */
  workers?: ProfessionId[];
  description: string;
  /** Market days only (auction). */
  marketDayOnly?: boolean;
}

export const LOCATIONS = {
  square: { name: "Village square", district: "Village Center", hours: null, requires: "core", description: "The well, the old anchor monument, and the notice board." },
  market: { name: "Market street", district: "Village Center", hours: [6, 18], requires: "core", workers: ["shopkeeper"], description: "Stalls of food, cloth, tools and junk." },
  generalStore: { name: "General store", district: "Village Center", hours: [7, 19], requires: "core", workers: ["shopkeeper", "merchant"], description: "Basic goods, rope, lamp oil. Buys most things, cheaply." },
  tavern: { name: "Tavern", district: "Village Center", hours: [11, 2], requires: "core", workers: ["innkeeper", "brewer"], description: "Drink, food, rumours, gambling, rooms upstairs." },
  mayorsHall: { name: "Mayor's hall", district: "Village Center", hours: [8, 17], requires: "core", workers: ["official"], description: "Taxes, petitions, records and the small treasury." },
  militiaYard: { name: "Militia yard", district: "Village Center", hours: [6, 20], requires: "core", workers: ["guard"], description: "Barracks, training dummies, the armoury shed." },
  smithy: { name: "Smithy", district: "Village Center", hours: [6, 18], requires: { profession: "smith" }, workers: ["smith"], description: "Forge, anvil, weapon rack. Repairs and sharpening." },
  bakery: { name: "Bakery", district: "Village Center", hours: [2, 14], requires: { profession: "baker" }, workers: ["baker"], description: "Bread from before dawn." },
  butcher: { name: "Butcher", district: "Village Center", hours: [6, 15], requires: { profession: "butcher" }, workers: ["butcher"], description: "Hanging meat, hides, the smell of salt." },
  tailor: { name: "Tailor", district: "Village Center", hours: [8, 18], requires: { profession: "tailor" }, workers: ["tailor"], description: "Clothes, repairs, bolts of imported cloth." },
  harbour: { name: "Docks", district: "Harbour", hours: null, requires: "core", workers: ["dockhand", "sailor"], description: "Fishing boats, the trader berth, cargo." },
  fishMarket: { name: "Fish market", district: "Harbour", hours: [4, 11], requires: { profession: "fisher" }, workers: ["fisher"], description: "The dawn fish auction. Cheapest fish in the morning." },
  saltingShed: { name: "Salting shed", district: "Harbour", hours: [6, 18], requires: { profession: "fish_salter" }, workers: ["fish_salter"], description: "Barrels of salted fish for export." },
  saltworks: { name: "Saltworks", district: "Harbour", hours: [6, 18], requires: { profession: "saltworker" }, workers: ["saltworker"], description: "Shallow pans drying seawater in the sun." },
  ropewalk: { name: "Ropewalk", district: "Harbour", hours: [7, 18], requires: { profession: "ropemaker" }, workers: ["ropemaker"], description: "A long shed where hemp becomes rope." },
  warehouses: { name: "Warehouses", district: "Harbour", hours: [6, 20], requires: "core", workers: ["labourer"], description: "Merchants' storage. Rentable corners." },
  boatShed: { name: "Boat shed", district: "Harbour", hours: [7, 18], requires: { profession: "boatwright" }, workers: ["boatwright"], description: "Rowboats and sloops built and repaired." },
  shipyard: { name: "Shipyard", district: "Harbour", hours: [6, 19], requires: { feature: "shipyard" }, description: "A slipway that can build real ships." },
  lighthouse: { name: "Lighthouse", district: "Harbour", hours: null, requires: { feature: "lighthouse" }, description: "Its keeper sees ships long before anyone else." },
  lanes: { name: "Residential lanes", district: "Residential", hours: null, requires: "core", workers: ["servant"], description: "Houses, yards, washing lines, gossip." },
  backAlleys: { name: "Back alleys", district: "Residential", hours: null, requires: "core", description: "Behind the tavern and warehouses. Not safe at night." },
  carpenter: { name: "Carpenter's workshop", district: "Residential", hours: [7, 18], requires: { profession: "carpenter" }, workers: ["carpenter"], description: "Furniture, beams, repairs." },
  herbalist: { name: "Herbalist", district: "Residential", hours: [8, 18], requires: { profession: "herbalist" }, workers: ["herbalist"], description: "Dried plants, remedies, odd smells." },
  mine: { name: "The mine", district: "Outskirts", hours: [6, 18], requires: { profession: "miner" }, workers: ["miner"], description: "A black mouth in the hillside, rails, carts, and lamp smoke." },
  dojo: { name: "Dojo", district: "Residential", hours: [6, 20], requires: { feature: "dojo" }, description: "A training floor and a strict master." },
  blackMarket: { name: "Black market", district: "Residential", hours: [22, 4], requires: { feature: "blackMarket" }, description: "Fences and contraband, if you know the knock." },
  school: { name: "School", district: "Village Center", hours: [8, 14], requires: { feature: "school" }, workers: ["teacher"], description: "Lessons in letters, numbers and the wider world." },
  clinic: { name: "Clinic", district: "Village Center", hours: [7, 19], requires: { feature: "clinic" }, workers: ["doctor"], description: "Two cots and a medicine cabinet." },
  bank: { name: "Moneylender", district: "Village Center", hours: [9, 16], requires: { feature: "bank" }, description: "Deposits, loans, and a very strong door." },
  auctionHouse: { name: "Auction house", district: "Village Center", hours: [10, 16], requires: { feature: "auctionHouse" }, marketDayOnly: true, description: "The weekly auction on market day." },
  farms: { name: "Farms", district: "Farmland", hours: [5, 20], requires: { profession: "farmer" }, workers: ["farmer", "gardener"], description: "Fields of grain and vegetables, hens, hemp." },
  mill: { name: "Windmill", district: "Farmland", hours: [6, 18], requires: { profession: "miller" }, workers: ["miller"], description: "Grain becomes flour." },
  granary: { name: "Granary", district: "Farmland", hours: [7, 17], requires: "core", description: "The village's grain reserve." },
  orchard: { name: "Orchard and beehives", district: "Farmland", hours: [6, 19], requires: { profession: "orchardist" }, workers: ["orchardist"], description: "Fruit trees and humming hives." },
  shrine: { name: "Shrine", district: "Outskirts", hours: [5, 20], requires: { feature: "shrine" }, workers: ["clergy"], description: "Quiet, incense, a small library." },
  graveyard: { name: "Graveyard", district: "Outskirts", hours: null, requires: "core", description: "The village's dead, and a few old pirate graves." },
  tannery: { name: "Tannery", district: "Outskirts", hours: [7, 17], requires: { profession: "tanner" }, workers: ["tanner"], description: "Kept downwind for a reason." },
  woodcutters: { name: "Woodcutters' camp", district: "Outskirts", hours: [6, 18], requires: { profession: "woodcutter" }, workers: ["woodcutter"], description: "Stumps, logs, and the path into the forest." },
  marinePost: { name: "Marine post", district: "Outskirts", hours: null, requires: { feature: "marinePost" }, workers: ["marine"], description: "A small fort above the harbour. Wanted posters on the gate." },
} as const satisfies Record<string, LocationDef>;

export type LocationId = keyof typeof LOCATIONS;
export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];

export function locationDef(id: LocationId): LocationDef {
  return LOCATIONS[id];
}

export function isOpen(def: LocationDef, hour: number, isMarketDay: boolean): boolean {
  if (def.marketDayOnly && !isMarketDay) return false;
  if (def.hours === null) return true;
  const [open, close] = def.hours;
  return open <= close ? hour >= open && hour < close : hour >= open || hour < close;
}
