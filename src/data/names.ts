// Name pools for procedural generation.
export const VILLAGE_PREFIX = [
  "Salt", "Gull", "Drift", "Kelp", "Tide", "Brine", "Mist", "Pebble", "Shell", "Gale", "Reed", "Fern",
  "Oar", "Anchor", "Heron", "Cormorant", "Foam", "Coral", "Weed", "Wreck", "Shoal", "Lantern", "Pine", "Moss",
] as const;
export const VILLAGE_SUFFIX = ["mere", "haven", "wick", "port", "bay", "holm", "cove", "ford", "stead", "by", "sand", "hollow"] as const;

export const TAVERN_NAMES = [
  "The Salted Gull", "The Drowned Anchor", "The Lucky Mackerel", "The Crooked Oar", "The Sleeping Kraken",
  "The Three Herrings", "The Rusty Hook", "The Broken Mast", "The Grinning Eel", "The Tidewater Inn",
] as const;

export const TRADER_SHIPS = [
  "Fair Wind", "Silver Herring", "Mother's Promise", "Old Barnacle", "Merry Gale", "Golden Bushel",
  "Steady Keel", "Blue Heron", "Coin Purse", "Patient Tortoise",
] as const;

export const CAPTAIN_NAMES = [
  "Captain Dorran", "Captain Mils", "Captain Hesketh", "Captain Yara", "Captain Bolt", "Captain Fennick",
  "Captain Oda-Rhee", "Captain Lusk", "Captain Prell", "Captain Wenna",
] as const;

export const SEAS = ["East Blue", "West Blue", "North Blue", "South Blue"] as const;
export type SeaName = (typeof SEAS)[number];
