// Village jobs for the player (design: archived village notes → Village Jobs; 03 §6 age gates).
import type { GoodId } from "./goods";
import type { LocationId } from "./locations";
import type { ProfessionId } from "./professions";
import type { AttributeId, SkillId } from "./skills";
import type { WeatherKind } from "../systems/weather";

export type InjuryKind = "bruise" | "cut" | "burn" | "sprain" | "crush";
export const RANKS = ["Errand kid", "Apprentice", "Journeyman", "Master"] as const;

export interface JobDef {
  name: string;
  location: LocationId;
  /** The village profession you're doing (your work adds to its output). */
  profession: ProfessionId;
  shiftStart: number; // hour
  shiftHours: number;
  /** Pay per shift (bronze) by rank: errand kid, apprentice, journeyman, master. */
  pay: [number, number, number, number];
  /** The skill that decides rank and quality of work. */
  mainSkill: SkillId;
  /** XP per shift (before multipliers). */
  skills: Partial<Record<SkillId, number>>;
  attributes: Partial<Record<AttributeId, number>>;
  requires?: { age?: number; attributes?: Partial<Record<AttributeId, number>>; skills?: Partial<Record<SkillId, number>>; anySkill?: Partial<Record<SkillId, number>> };
  /** Chance of an accident per shift for an untrained, rested worker. */
  danger: number;
  injuries: InjuryKind[];
  /** How tiring the work is (1 = normal). */
  effort: number;
  /** Goods you get to take home after a shift (per shift). */
  perks?: Partial<Record<GoodId, number>>;
  /** No work in this weather. */
  noWorkIn?: WeatherKind[];
  flavor: { good: string[]; bad: string[] };
}

export const JOBS = {
  dockhand: {
    name: "Dockhand", location: "harbour", profession: "dockhand", shiftStart: 6, shiftHours: 6, pay: [12, 20, 30, 42],
    mainSkill: "labouring", skills: { labouring: 3 }, attributes: { strength: 2, endurance: 1 }, danger: 0.035, injuries: ["crush", "bruise", "sprain"], effort: 1.5,
    flavor: { good: ["A sailor tossed you a coin for carrying his sea chest.", "The foreman nodded at you. From him, that's praise."], bad: ["A crate slipped off the hook.", "You worked the whole shift soaked by a wave."] },
  },
  fisherHelper: {
    name: "Fisherman's helper", location: "fishMarket", profession: "fisher", shiftStart: 4, shiftHours: 7, pay: [10, 16, 26, 38],
    mainSkill: "fishing", skills: { fishing: 3, swimming: 1, weatherSense: 1, sailing: 1 }, attributes: { strength: 1, endurance: 1 }, danger: 0.03, injuries: ["cut", "bruise"], effort: 1.3,
    perks: { fish: 2 }, noWorkIn: ["Storm"],
    flavor: { good: ["The nets came up heavy. The old fisherman almost smiled.", "You spotted a shoal before anyone else did."], bad: ["A hook went right through your palm.", "You slipped on the wet deck."] },
  },
  farmhand: {
    name: "Farmhand", location: "farms", profession: "gardener", shiftStart: 6, shiftHours: 7, pay: [10, 15, 23, 32],
    mainSkill: "farming", skills: { farming: 3, labouring: 1 }, attributes: { endurance: 2, strength: 1 }, danger: 0.012, injuries: ["sprain", "cut"], effort: 1.3,
    perks: { vegetables: 0.5 },
    flavor: { good: ["The farmer's wife sent you off with a basket of greens.", "You fixed the fence before the goats got through."], bad: ["The bull didn't like you near its field.", "A sickle slipped."] },
  },
  miner: {
    name: "Mine hand", location: "mine", profession: "miner", shiftStart: 6, shiftHours: 8, pay: [15, 23, 33, 46],
    mainSkill: "mining", skills: { mining: 3, labouring: 1 }, attributes: { strength: 2, toughness: 1, endurance: 1 }, requires: { attributes: { strength: 12 } },
    danger: 0.06, injuries: ["crush", "cut", "bruise"], effort: 1.8, perks: {}, noWorkIn: [],
    flavor: { good: ["You found a fat seam of ore. The foreman wrote your name down.", "Somebody shared their lunch in the dark."], bad: ["Rock dust in your lungs all shift.", "A cart ran over your foot."] },
  },
  woodcutter: {
    name: "Woodcutter", location: "woodcutters", profession: "woodcutter", shiftStart: 7, shiftHours: 7, pay: [14, 21, 30, 42],
    mainSkill: "woodcutting", skills: { woodcutting: 3, labouring: 1 }, attributes: { strength: 2, endurance: 1 }, requires: { attributes: { strength: 10 } },
    danger: 0.045, injuries: ["cut", "crush", "bruise"], effort: 1.6, perks: { firewood: 2 }, noWorkIn: ["Storm"],
    flavor: { good: ["The tree fell exactly where you meant it to.", "The woodcutters let you keep a bundle of kindling."], bad: ["A branch came down closer than you'd like.", "The axe glanced off a knot."] },
  },
  saltworker: {
    name: "Saltworks hand", location: "saltworks", profession: "saltworker", shiftStart: 7, shiftHours: 6, pay: [10, 14, 20, 28],
    mainSkill: "labouring", skills: { labouring: 2 }, attributes: { endurance: 2 }, danger: 0.01, injuries: ["burn", "sprain"], effort: 1.3, noWorkIn: ["Rain", "Storm"],
    flavor: { good: ["The pans dried white and clean today."], bad: ["Salt got into every cut on your hands.", "The sun beat down all shift."] },
  },
  bakerHelper: {
    name: "Baker's helper", location: "bakery", profession: "baker", shiftStart: 2, shiftHours: 6, pay: [10, 16, 24, 34],
    mainSkill: "cooking", skills: { cooking: 3 }, attributes: { endurance: 1 }, danger: 0.02, injuries: ["burn"], effort: 1.1, perks: { bread: 2 },
    flavor: { good: ["The baker let you keep the loaves that came out lopsided.", "The whole street smelled of your bread."], bad: ["You grabbed a hot tray without a cloth.", "Working through the night left you dazed."] },
  },
  kitchenHand: {
    name: "Tavern kitchen hand", location: "tavern", profession: "innkeeper", shiftStart: 16, shiftHours: 6, pay: [10, 15, 22, 30],
    mainSkill: "cooking", skills: { cooking: 3 }, attributes: { agility: 1 }, danger: 0.02, injuries: ["burn", "cut"], effort: 1.1, perks: { bread: 1, fish: 0.5 },
    flavor: { good: ["The cook let you season the stew yourself.", "You ate the leftovers, which were better than most meals."], bad: ["The knife slipped while you were gutting fish.", "Hot fat spat from the pan."] },
  },
  server: {
    name: "Tavern server", location: "tavern", profession: "innkeeper", shiftStart: 17, shiftHours: 6, pay: [8, 12, 18, 26],
    mainSkill: "persuasion", skills: { persuasion: 2, haggling: 1 }, attributes: { charisma: 2, perception: 1 }, danger: 0.02, injuries: ["bruise"], effort: 1.1,
    flavor: { good: ["A table of sailors tipped well and told stories of the Grand Line.", "You caught a regular cheating at dice before the barkeep did."], bad: ["A drunk shoved you into a table.", "Someone left without paying, and the barkeep blamed you."] },
  },
  smithApprentice: {
    name: "Smithy apprentice", location: "smithy", profession: "smith", shiftStart: 6, shiftHours: 7, pay: [10, 15, 26, 45],
    mainSkill: "blacksmithing", skills: { blacksmithing: 3 }, attributes: { strength: 2, toughness: 1 }, requires: { attributes: { strength: 10 } },
    danger: 0.04, injuries: ["burn", "bruise"], effort: 1.5,
    flavor: { good: ["The smith let you finish a nail head on your own.", "You worked the bellows so steadily the smith didn't need to look."], bad: ["A spark landed on your arm.", "The hammer bounced off the anvil."] },
  },
  doctorAssistant: {
    name: "Doctor's assistant", location: "clinic", profession: "doctor", shiftStart: 8, shiftHours: 6, pay: [12, 18, 26, 38],
    mainSkill: "firstAid", skills: { firstAid: 2, medicine: 2, herbalism: 1, literacy: 1 }, attributes: { intelligence: 1, perception: 1 },
    requires: { anySkill: { literacy: 10, herbalism: 10, firstAid: 10 } }, danger: 0.005, injuries: ["cut"], effort: 1.0,
    flavor: { good: ["You stitched a fisherman's hand while the doctor watched.", "The doctor let you read from the medical book."], bad: ["A feverish patient lashed out.", "You saw something you'd rather forget."] },
  },
  herbalistHelper: {
    name: "Herbalist's helper", location: "herbalist", profession: "herbalist", shiftStart: 8, shiftHours: 6, pay: [8, 13, 20, 30],
    mainSkill: "herbalism", skills: { herbalism: 3, foraging: 1 }, attributes: { perception: 1, intelligence: 1 }, danger: 0.008, injuries: ["cut"], effort: 0.9,
    flavor: { good: ["You learned which leaf heals and which one kills.", "The herbalist told you about a plant that only blooms at night."], bad: ["A thorny bramble got the better of you.", "You mixed up two jars and had to start over."] },
  },
  clerk: {
    name: "Merchant's clerk", location: "generalStore", profession: "shopkeeper", shiftStart: 9, shiftHours: 6, pay: [14, 21, 32, 48],
    mainSkill: "commerce", skills: { commerce: 3, numeracy: 2, haggling: 1, literacy: 1 }, attributes: { intelligence: 1, charisma: 1 },
    requires: { skills: { literacy: 20, numeracy: 10 } }, danger: 0, injuries: [], effort: 0.8,
    flavor: { good: ["You found an error in the ledger and saved the merchant money.", "You watched the merchant haggle a trader down by a third."], bad: ["The numbers didn't add up, and you were blamed.", "A customer shouted at you over a price."] },
  },
  messenger: {
    name: "Messenger", location: "mayorsHall", profession: "official", shiftStart: 8, shiftHours: 6, pay: [8, 12, 18, 25],
    mainSkill: "athletics", skills: { athletics: 3 }, attributes: { endurance: 2, agility: 1 }, danger: 0.01, injuries: ["sprain"], effort: 1.3,
    flavor: { good: ["You delivered everything before noon.", "Someone gave you a tip for a letter that clearly mattered."], bad: ["You tripped on the cobbles.", "A dog chased you down the lane."] },
  },
  labourer: {
    name: "Warehouse labourer", location: "warehouses", profession: "labourer", shiftStart: 6, shiftHours: 8, pay: [14, 20, 28, 36],
    mainSkill: "labouring", skills: { labouring: 3 }, attributes: { strength: 2, endurance: 1 }, danger: 0.03, injuries: ["crush", "sprain", "bruise"], effort: 1.6,
    flavor: { good: ["You stacked the sacks so neatly the merchant noticed.", "You found a coin wedged between the floorboards."], bad: ["A sack of salt slipped off the top of the pile.", "Your back is complaining."] },
  },
  carpenterApprentice: {
    name: "Carpenter's apprentice", location: "carpenter", profession: "carpenter", shiftStart: 7, shiftHours: 7, pay: [10, 16, 26, 40],
    mainSkill: "carpentry", skills: { carpentry: 3, construction: 1 }, attributes: { agility: 1, strength: 1 }, requires: { attributes: { strength: 8 } },
    danger: 0.03, injuries: ["cut", "bruise"], effort: 1.3,
    flavor: { good: ["Your joint fit so well the carpenter tapped it twice.", "You planed a board smooth as glass."], bad: ["The saw jumped.", "You hit your thumb more than the nail."] },
  },
  tailorApprentice: {
    name: "Tailor's apprentice", location: "tailor", profession: "tailor", shiftStart: 8, shiftHours: 7, pay: [8, 14, 24, 36],
    mainSkill: "tailoring", skills: { tailoring: 3 }, attributes: { agility: 1, perception: 1 }, danger: 0.008, injuries: ["cut"], effort: 0.9,
    flavor: { good: ["Your stitches were straight enough to sell.", "The tailor let you cut cloth for a real order."], bad: ["The needle found your finger again.", "You cut a bolt of cloth wrong."] },
  },
  boatwrightApprentice: {
    name: "Boatwright's apprentice", location: "boatShed", profession: "boatwright", shiftStart: 7, shiftHours: 7, pay: [12, 18, 28, 42],
    mainSkill: "shipwright", skills: { shipwright: 2, carpentry: 2 }, attributes: { strength: 1, intelligence: 1 }, requires: { attributes: { strength: 10 } },
    danger: 0.03, injuries: ["cut", "crush"], effort: 1.4,
    flavor: { good: ["You caulked a seam that didn't leak a drop.", "The boatwright explained how a keel holds a boat steady."], bad: ["A plank sprang loose and caught you.", "Tar burned your fingers."] },
  },
  ropewalkHand: {
    name: "Ropewalk hand", location: "ropewalk", profession: "ropemaker", shiftStart: 7, shiftHours: 7, pay: [10, 14, 20, 28],
    mainSkill: "labouring", skills: { labouring: 2, tailoring: 1 }, attributes: { strength: 1, endurance: 1 }, danger: 0.015, injuries: ["burn", "cut"], effort: 1.2,
    flavor: { good: ["The rope you twisted held a ship's anchor."], bad: ["Rope burn, all down your palms."] },
  },
  tanneryHand: {
    name: "Tannery hand", location: "tannery", profession: "tanner", shiftStart: 7, shiftHours: 7, pay: [12, 16, 24, 32],
    mainSkill: "leatherworking", skills: { leatherworking: 3 }, attributes: { toughness: 1, endurance: 1 }, danger: 0.015, injuries: ["burn", "cut"], effort: 1.2,
    flavor: { good: ["The hides came out supple and even."], bad: ["The smell will take days to wash out.", "Lye splashed onto your arm."] },
  },
  militiaRecruit: {
    name: "Militia recruit", location: "militiaYard", profession: "guard", shiftStart: 6, shiftHours: 8, pay: [20, 25, 32, 40],
    mainSkill: "athletics", skills: { athletics: 2, dodge: 1, parry: 1 }, attributes: { strength: 1, endurance: 1, toughness: 1 },
    requires: { age: 16, attributes: { strength: 15 } }, danger: 0.03, injuries: ["bruise", "sprain", "cut"], effort: 1.5,
    flavor: { good: ["The captain had you lead the drill.", "You held your spear steady while everyone else wobbled."], bad: ["Sparring got rough.", "A double patrol in the rain."] },
  },
} as const satisfies Record<string, JobDef>;

export type JobId = keyof typeof JOBS;
export const JOB_IDS = Object.keys(JOBS) as JobId[];
