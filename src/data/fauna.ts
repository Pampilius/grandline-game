// Which creature plays which part on each kind of island (design 13): the game asked of a hunter,
// the pack you cull, the big beast, the bandits, the legend.
import type { AreaTypeId } from "./areaTypes";
import type { CreatureId } from "./creatures";

export interface Fauna {
  /** Small game hunted near the village. */
  small: CreatureId;
  /** Big game for hunting trips (look for game in the wilds). */
  game: CreatureId[];
  /** Pests a farmer pays to be rid of: [creature, what it did]. */
  nuisance: [CreatureId, string][];
  /** Packs to cull. */
  packs: CreatureId[];
  /** The dangerous beast near its cave. */
  big: CreatureId;
  /** Bandits living in the camp. */
  bandits: CreatureId;
  /** The legendary beast (optional feature). */
  legend: CreatureId;
  /** What villagers hunt, weakest first. */
  prey: CreatureId[];
}

export const FAUNA: Record<AreaTypeId, Fauna> = {
  coastalForest: {
    small: "rabbit", game: ["deer", "deer", "boar"], nuisance: [["boar", "is wrecking the fields"], ["fox", "has been killing hens every night"]],
    packs: ["wolf", "wildDog"], big: "bear", bandits: "bandit", legend: "legendaryBoar",
    prey: ["rabbit", "fox", "deer", "wildDog", "boar", "wolf", "bear"],
  },
  mountainHighland: {
    small: "marmot", game: ["mountainGoat", "mountainGoat", "yak"], nuisance: [["lynx", "has been taking goats off the terraces"], ["mountainGoat", "keeps butting people off the high path"]],
    packs: ["wolf"], big: "mountainBear", bandits: "mountainBandit", legend: "whiteBear",
    prey: ["marmot", "mountainGoat", "eagle", "lynx", "wolf", "yak", "mountainBear"],
  },
  desertSteppe: {
    small: "jerboa", game: ["wildCamel", "jerboa"], nuisance: [["desertFox", "is stealing from the date stores"], ["monitorLizard", "bit a herder's child at the oasis"]],
    packs: ["jackal", "hyena"], big: "desertLion", bandits: "steppeRaider", legend: "sandLion",
    prey: ["jerboa", "desertFox", "jackal", "wildCamel", "hyena", "monitorLizard", "desertLion"],
  },
};
