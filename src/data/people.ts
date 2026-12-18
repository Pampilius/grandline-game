// Content for the village's interactable people (design 07): names, goals, roles,
// reputation tags, gift tastes. No logic here.
import type { FeatureId } from "./features";
import type { GoodId } from "./goods";
import type { LocationId } from "./locations";
import type { PersonalityId } from "./personalities";
import type { ProfessionId } from "./professions";
import type { AttributeId, SkillId } from "./skills";

export const MALE_NAMES = [
  "Abel", "Ansel", "Bart", "Bram", "Cael", "Corin", "Dace", "Davin", "Edda", "Egan", "Fennick", "Garret", "Gil", "Hal",
  "Harlan", "Ivo", "Jory", "Kade", "Kito", "Lem", "Lorcan", "Marlo", "Merrick", "Niko", "Odo", "Orrin", "Pell", "Quill",
  "Rafe", "Renzo", "Rowan", "Sabin", "Silas", "Tamsin", "Teague", "Tobin", "Ulric", "Varo", "Wendel", "Yorik", "Zane",
  "Bosco", "Dunstan", "Falk", "Gaspar", "Hugo", "Iggy", "Jem", "Kazuo", "Luca", "Mako", "Nils", "Osric", "Piet", "Ryo",
] as const;
export const FEMALE_NAMES = [
  "Adra", "Alba", "Brenna", "Cara", "Della", "Elin", "Esme", "Fen", "Greta", "Hana", "Ida", "Isla", "Jessa", "Kaia",
  "Lark", "Lise", "Maren", "Mila", "Nell", "Noor", "Odette", "Pia", "Quinna", "Rhea", "Rosa", "Saffi", "Senna", "Tess",
  "Ula", "Vera", "Wren", "Yara", "Zola", "Agnes", "Bette", "Coral", "Dina", "Etta", "Flora", "Gemma", "Hilde", "Juno",
  "Kiri", "Lotte", "Mina", "Nami", "Opal", "Perla", "Runa", "Sora", "Tilda", "Una", "Viola", "Wilma",
] as const;
export const FAMILY_NAMES = [
  "Anchorwell", "Barnes", "Blackwater", "Brightnet", "Cobb", "Coldharbour", "Driftwood", "Dunmore", "Fairwind", "Fisk",
  "Gullman", "Hale", "Harrow", "Hookley", "Kettle", "Larkin", "Marsh", "Mossgrove", "Netley", "Oakes", "Pike", "Quarry",
  "Reed", "Rook", "Saltash", "Sandley", "Shore", "Skerry", "Stone", "Tarr", "Thorne", "Tidewell", "Vane", "Weller",
  "Whitlock", "Wick", "Yarrow", "Brine", "Corley", "Dorr",
] as const;

// ---------- Voices: how a personality talks ----------
export type Voice = "warm" | "gruff" | "quiet" | "sly" | "bright" | "steady";
export const VOICE: Record<PersonalityId, Voice> = {
  diligent: "steady", lazy: "warm", cautious: "quiet", reckless: "bright", ambitious: "bright", calm: "quiet",
  hotheaded: "gruff", brave: "steady", timid: "quiet", brooding: "quiet", gregarious: "warm", loner: "quiet",
  commanding: "gruff", cheerful: "warm", compassionate: "warm", ruthless: "gruff", honest: "steady", cunning: "sly",
  trusting: "warm", suspicious: "sly", humble: "warm", proud: "gruff", generous: "warm", greedy: "sly",
  forgiving: "warm", vengeful: "gruff", curious: "bright", freespirit: "bright", traditional: "steady", idealist: "bright",
};

/** How quickly a personality warms to people (closeness gain multiplier). */
export const WARMTH: Partial<Record<PersonalityId, number>> = {
  gregarious: 1.4, trusting: 1.3, cheerful: 1.25, generous: 1.15, forgiving: 1.1, humble: 1.1, compassionate: 1.1,
  loner: 0.6, suspicious: 0.6, proud: 0.75, brooding: 0.75, timid: 0.8, ruthless: 0.8, vengeful: 0.85, commanding: 0.9,
};

// ---------- Reputation ----------
export const REP_TAGS = [
  "hardWorking", "lazy", "kind", "generous", "sociable", "drinker", "studious", "tough", "reliable", "unreliable", "rude", "pious",
  "thief", "violent",
] as const;
export type RepTag = (typeof REP_TAGS)[number];
export const REP_INFO: Record<RepTag, { name: string; good: boolean; gossip: string }> = {
  hardWorking: { name: "Hard-working", good: true, gossip: "{player} never misses a shift." },
  lazy: { name: "Idle", good: false, gossip: "{player} just hangs around all day doing nothing." },
  kind: { name: "Kind", good: true, gossip: "{player} helped {other} when nobody else would." },
  generous: { name: "Generous", good: true, gossip: "{player} gives gifts like it's a festival." },
  sociable: { name: "Friendly", good: true, gossip: "{player} knows half the village by name already." },
  drinker: { name: "Drinker", good: false, gossip: "{player} is at the tavern again. At that age!" },
  studious: { name: "Studious", good: true, gossip: "{player} has their nose in books and lessons." },
  tough: { name: "Tough", good: true, gossip: "{player} carries logs up the hill for fun. Strange kid." },
  reliable: { name: "Reliable", good: true, gossip: "If {player} says they'll do it, it gets done." },
  unreliable: { name: "Unreliable", good: false, gossip: "{player} promised {other} something and never came through." },
  rude: { name: "Rude", good: false, gossip: "{player} was rude to {other}. In public, too." },
  pious: { name: "Pious", good: true, gossip: "{player} sits in the shrine more than the old folks do." },
  thief: { name: "Thief", good: false, gossip: "{player} was caught with their hand where it shouldn't be. {other} saw it." },
  violent: { name: "Dangerous", good: false, gossip: "{player} beat {other} for the money in their pockets." },
};

/** Which reputation tags each personality likes (+) or dislikes (−) in you. */
export const VALUES: Partial<Record<PersonalityId, Partial<Record<RepTag, number>>>> = {
  diligent: { hardWorking: 2, lazy: -2, reliable: 1, thief: -2 },
  lazy: { hardWorking: -0.5, sociable: 1, drinker: 0.5 },
  cautious: { reliable: 1, drinker: -1, rude: -1, thief: -2, violent: -2 },
  reckless: { tough: 1.5, drinker: 0.5, studious: -0.5, thief: 0.5 },
  ambitious: { hardWorking: 1, tough: 1, lazy: -1.5 },
  calm: { rude: -1, kind: 0.5 },
  hotheaded: { tough: 1.5, rude: -0.5 },
  brave: { tough: 2, kind: 0.5 },
  timid: { tough: -0.5, kind: 1.5, rude: -2, violent: -3 },
  brooding: { studious: 1, sociable: -0.5 },
  gregarious: { sociable: 2, drinker: 0.5 },
  loner: { sociable: -0.5, studious: 0.5 },
  commanding: { reliable: 1.5, hardWorking: 1, unreliable: -2, thief: -2.5 },
  cheerful: { sociable: 1.5, kind: 1, rude: -1.5 },
  compassionate: { kind: 2, generous: 1, rude: -2, violent: -2 },
  ruthless: { tough: 1.5, kind: -0.5 },
  honest: { reliable: 2, unreliable: -2.5 },
  cunning: { reliable: -0.5, generous: 0.5, thief: 0.5 },
  trusting: { kind: 1, unreliable: -2.5, thief: -3 },
  suspicious: { generous: -0.5, reliable: 1.5 },
  humble: { kind: 1, rude: -1.5 },
  proud: { tough: 1, lazy: -1, rude: -2 },
  generous: { generous: 1.5, kind: 1 },
  greedy: { generous: 1, hardWorking: 0.5 },
  forgiving: { kind: 1 },
  vengeful: { rude: -2.5, unreliable: -1.5 },
  curious: { studious: 2 },
  freespirit: { tough: 0.5, hardWorking: -0.5, sociable: 0.5 },
  traditional: { pious: 2, hardWorking: 1, drinker: -1.5, thief: -2.5, violent: -1.5 },
  idealist: { kind: 1.5, reliable: 1 },
};

// ---------- Goals ----------
export type GoalId =
  | "mastery" | "family" | "wealth" | "sea" | "revenge" | "knowledge" | "faith" | "protect" | "leave" | "fame" | "love" | "quiet" | "debt";

export type QuestHook =
  | { kind: "deliver"; good: GoodId; qty: number }
  | { kind: "money"; amount: number; repay: boolean }
  | { kind: "skill"; skill: SkillId; level: number }
  | { kind: "attribute"; attr: AttributeId; level: number }
  | { kind: "learnFact"; about: "rival" | "crush"; fact: "likes" | "dislikes" };

export interface GoalDef {
  name: string;
  /** What they say about it once you're friends. */
  says: string[];
  /** Pirate willingness push (positive = more willing). */
  pirate: number;
  /** Personal quest hook offered at Friend. {good}, {qty}, {amount}, {skill}, {level}, {target} are filled in. */
  hook: { ask: string; done: string; make: (prof: ProfessionId | null) => QuestHook[] };
  /** Who tends to have this goal. */
  weight: Partial<Record<PersonalityId, number>>;
}

const craftInput = (prof: ProfessionId | null): GoodId => {
  switch (prof) {
    case "smith": return "iron";
    case "carpenter": case "boatwright": return "timber";
    case "tailor": return "cloth";
    case "tanner": return "hides";
    case "ropemaker": return "hemp";
    case "baker": return "flour";
    case "brewer": return "grain";
    case "fisher": case "sailor": return "rope";
    default: return "tools";
  }
};

export const GOALS: Record<GoalId, GoalDef> = {
  mastery: {
    name: "Master their craft",
    says: ["One day people will sail here just to buy my work.", "I'm not good yet. Good isn't the same as master."],
    pirate: -1,
    hook: { ask: "I'm trying something new, but I'm short on materials. Could you bring me {qty} {good}?", done: "This is exactly what I needed. Come by when it's finished!", make: (p) => [{ kind: "deliver", good: craftInput(p), qty: 2 }] },
    weight: { diligent: 3, proud: 2, ambitious: 1.5, traditional: 1.5, curious: 1 },
  },
  family: {
    name: "Look after their family",
    says: ["Everything I do is for my family.", "As long as there's food on the table and nobody's sick, I'm happy."],
    pirate: -2,
    hook: { ask: "Things are tight at home this week. If you could bring {qty} {good}, I'd owe you.", done: "The little ones will eat well tonight. Thank you, truly.", make: () => [{ kind: "deliver", good: "bread", qty: 6 }, { kind: "deliver", good: "fish", qty: 3 }, { kind: "deliver", good: "vegetables", qty: 2 }] },
    weight: { compassionate: 2, generous: 1.5, traditional: 2, humble: 1.5, honest: 1, trusting: 1 },
  },
  wealth: {
    name: "Get rich",
    says: ["Money's the only thing on this island that never lies to you.", "Give me ten years and I'll own half this harbour."],
    pirate: 0,
    hook: { ask: "I've got a deal lined up, but I'm short {amount} b. Lend it to me and I'll pay you back with a bit extra in two weeks.", done: "Pleasure doing business. Here's your share.", make: () => [{ kind: "money", amount: 60, repay: true }, { kind: "money", amount: 100, repay: true }] },
    weight: { greedy: 4, ambitious: 2, cunning: 1.5 },
  },
  sea: {
    name: "Sail the open sea",
    says: ["Have you ever wondered what's past the horizon? I think about it every night.", "One day I'm getting on a ship and I'm not coming back."],
    pirate: 3,
    hook: { ask: "I'm getting ready, for when the day comes. Bring me {qty} {good}? Don't tell anyone.", done: "Ha! One step closer. You and me, someday. Out there.", make: () => [{ kind: "deliver", good: "rope", qty: 1 }, { kind: "deliver", good: "salted_fish", qty: 3 }] },
    weight: { freespirit: 4, reckless: 2, curious: 2, idealist: 1.5, brave: 1 },
  },
  revenge: {
    name: "Get even with someone",
    says: ["Some debts aren't paid in coin.", "I don't forget. Ever."],
    pirate: 1,
    hook: { ask: "{target} wronged me, and one day they'll pay. Find out what {target} hates. Ask around, listen at the tavern.", done: "Good. Very good. I won't forget this.", make: () => [{ kind: "learnFact", about: "rival", fact: "dislikes" }] },
    weight: { vengeful: 5, hotheaded: 1.5, ruthless: 1.5, proud: 1 },
  },
  knowledge: {
    name: "Learn everything",
    says: ["Did you know the tides follow the moon? Nobody here cares. I care.", "There's a library on some island in the Grand Line. Imagine."],
    pirate: 1,
    hook: { ask: "Nobody here can talk about books with me. Learn to read properly (Literacy {level}) and we'll swap stories.", done: "Finally! Someone to talk to. Here, I marked the good pages for you.", make: () => [{ kind: "skill", skill: "literacy", level: 20 }] },
    weight: { curious: 4, brooding: 1.5, cautious: 1, idealist: 1 },
  },
  faith: {
    name: "Keep the old ways",
    says: ["The sea gives and the sea takes. We give thanks either way.", "The shrine was here before the village. It'll be here after."],
    pirate: -2,
    hook: { ask: "The shrine offerings are thin this season. Would you bring {qty} {good} for the altar?", done: "The sea will remember your kindness. So will I.", make: () => [{ kind: "deliver", good: "honey", qty: 1 }, { kind: "deliver", good: "fruit", qty: 2 }] },
    weight: { traditional: 3, humble: 1.5, calm: 1.5, honest: 1, timid: 1 },
  },
  protect: {
    name: "Protect the village",
    says: ["Bandits, beasts, pirates. Somebody has to stand in the way.", "I'd rather bleed than watch this place burn."],
    pirate: -1,
    hook: { ask: "Weak arms won't hold a line. Get your Strength to {level} and come train with me.", done: "Now that's a grip. You'll do.", make: () => [{ kind: "attribute", attr: "strength", level: 20 }] },
    weight: { brave: 3, commanding: 2, idealist: 1.5, diligent: 1, traditional: 1 },
  },
  leave: {
    name: "Leave the island",
    says: ["This rock is too small for me.", "I'm saving every coin for a ticket off this island."],
    pirate: 2,
    hook: { ask: "I need {amount} b more for passage on the next trader. Could you spare it? I'll send word from wherever I end up.", done: "I won't forget you. Whatever happens.", make: () => [{ kind: "money", amount: 40, repay: false }] },
    weight: { freespirit: 2, ambitious: 1.5, brooding: 1.5, reckless: 1 },
  },
  fame: {
    name: "Be someone",
    says: ["One day they'll write my name in the newspaper.", "Nobody remembers a quiet life."],
    pirate: 2,
    hook: { ask: "I'm putting on a show at the festival. I need {qty} {good} to look the part.", done: "They're going to talk about this for years!", make: () => [{ kind: "deliver", good: "clothing", qty: 1 }] },
    weight: { proud: 2, ambitious: 2, gregarious: 1.5, reckless: 1 },
  },
  love: {
    name: "Win someone's heart",
    says: ["Do you think... no. Forget it.", "Some people make the whole harbour feel warmer, you know?"],
    pirate: -1,
    hook: { ask: "Don't laugh. I want to give {target} a gift, but I don't know what they like. Could you find out?", done: "Really? You're the best. Not a word to anyone!", make: () => [{ kind: "learnFact", about: "crush", fact: "likes" }] },
    weight: { cheerful: 1.5, trusting: 1.5, gregarious: 1, timid: 1, idealist: 1 },
  },
  quiet: {
    name: "A quiet life",
    says: ["A warm fire, a full belly, no trouble. That's all.", "Excitement is for people who've never had any."],
    pirate: -3,
    hook: { ask: "Winter's coming and my back's not what it was. Could you bring me {qty} {good}?", done: "Bless you. My old bones thank you.", make: () => [{ kind: "deliver", good: "firewood", qty: 4 }] },
    weight: { lazy: 3, calm: 2, timid: 1.5, humble: 1, cautious: 1.5 },
  },
  debt: {
    name: "Get out of debt",
    says: ["I owe more than I'll earn this year.", "Don't ever borrow money. Promise me."],
    pirate: 1,
    hook: { ask: "The moneylender's at my door. If you could lend me {amount} b, I'll pay it back. I swear.", done: "You've saved me. I'll pay you back, every coin.", make: () => [{ kind: "money", amount: 50, repay: true }] },
    weight: { reckless: 1.5, lazy: 1, trusting: 1, greedy: 0.5 },
  },
};

export type Willingness = "eager" | "open" | "indifferent" | "unwilling" | "never";

// ---------- Gift tastes ----------
/** Goods people can like or dislike as gifts, with base chance weights. */
export const GIFTABLE: GoodId[] = ["honey", "spices", "rum", "ale", "fruit", "meat", "eggs", "clothing", "tools", "salted_fish", "bread", "fish", "vegetables", "leather", "rope"];

// ---------- People in charge ----------
export type RoleId =
  | "mayor" | "harbourmaster" | "militiaCaptain" | "marineOfficer" | "fishersHead" | "craftsHead" | "merchantsHead"
  | "doctor" | "shrineKeeper" | "moneylender" | "auctionMaster" | "teacher" | "headWoodcutter" | "innkeeper";

export interface RoleDef {
  name: string;
  /** Professions that can hold it, in order of preference. */
  from: ProfessionId[];
  feature?: FeatureId;
  /** Only if the village has workers of this profession. */
  needs?: ProfessionId;
  /** Where they work. */
  at: LocationId;
  /** Workday hours at that place. */
  hours: [number, number];
  responsible: string;
}

export const ROLES: Record<RoleId, RoleDef> = {
  mayor: { name: "Mayor", from: ["official", "landowner", "merchant"], at: "mayorsHall", hours: [9, 16], responsible: "Taxes, laws, public works, defence money" },
  harbourmaster: { name: "Harbourmaster", from: ["official", "sailor", "merchant"], at: "harbour", hours: [6, 15], responsible: "Docks, harbour fees, trader ships" },
  militiaCaptain: { name: "Militia captain", from: ["guard"], at: "militiaYard", hours: [7, 17], responsible: "Order, patrols, curfews" },
  marineOfficer: { name: "Marine officer", from: ["marine"], feature: "marinePost", at: "marinePost", hours: [7, 17], responsible: "Inspections, arrests, wanted posters" },
  fishersHead: { name: "Head of the fishers", from: ["fisher"], needs: "fisher", at: "fishMarket", hours: [4, 11], responsible: "Fishers' wages, prices and rules" },
  craftsHead: { name: "Head of the craftsmen", from: ["smith", "carpenter", "boatwright", "tailor"], at: "smithy", hours: [7, 17], responsible: "Craftsmen's wages and prices" },
  merchantsHead: { name: "Head of the merchants", from: ["merchant", "shopkeeper"], at: "generalStore", hours: [8, 18], responsible: "Shop prices and outsiders" },
  doctor: { name: "Doctor", from: ["doctor"], feature: "clinic", at: "clinic", hours: [8, 18], responsible: "Healthcare and its prices" },
  shrineKeeper: { name: "Shrine keeper", from: ["clergy"], feature: "shrine", at: "shrine", hours: [6, 18], responsible: "Worship, festivals, records" },
  moneylender: { name: "Moneylender", from: ["merchant", "landowner", "shopkeeper"], feature: "bank", at: "bank", hours: [9, 16], responsible: "Deposits and loans" },
  auctionMaster: { name: "Auction master", from: ["merchant", "shopkeeper", "official"], feature: "auctionHouse", at: "auctionHouse", hours: [10, 16], responsible: "Auctions" },
  teacher: { name: "Schoolteacher", from: ["teacher"], feature: "school", at: "school", hours: [8, 14], responsible: "Lessons and who gets them" },
  headWoodcutter: { name: "Head woodcutter", from: ["woodcutter"], needs: "woodcutter", at: "woodcutters", hours: [6, 16], responsible: "The woodcutters, the forest's dangers" },
  innkeeper: { name: "Innkeeper", from: ["innkeeper"], at: "tavern", hours: [11, 23], responsible: "The tavern: rooms, food, gossip" },
};
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];

/** Where each profession works (for schedules). */
export const WORKPLACE: Partial<Record<ProfessionId, LocationId>> = {
  fisher: "fishMarket", fish_salter: "saltingShed", saltworker: "saltworks", farmer: "farms", gardener: "farms",
  orchardist: "orchard", butcher: "butcher", miller: "mill", baker: "bakery", woodcutter: "woodcutters", brewer: "tavern",
  ropemaker: "ropewalk", miner: "mine", tanner: "tannery", tailor: "tailor", smith: "smithy", herbalist: "herbalist", carpenter: "carpenter",
  boatwright: "boatShed", labourer: "warehouses", dockhand: "harbour", servant: "lanes", sailor: "harbour",
  shopkeeper: "market", merchant: "generalStore", innkeeper: "tavern", guard: "militiaYard", hunter: "woodcutters",
  marine: "marinePost", clergy: "shrine", doctor: "clinic", teacher: "school", official: "mayorsHall", landowner: "farms",
};
