// Fighting moves (design 05 §3). Brawler and Swordsman (Milestone 4), Sniper (Milestone 6).
// power = damage before weapon and strength; acc = accuracy bonus (percentage points).
import type { Proficiency } from "./gear";

export type StyleId = "brawler" | "swordsman" | "sniper";
export const STYLE_IDS: StyleId[] = ["brawler", "swordsman", "sniper"];
export const STYLES: Record<StyleId, { name: string; description: string }> = {
  brawler: { name: "Brawler", description: "Fists, kicks, grapples, throws, clubs. Close range and knockouts." },
  swordsman: { name: "Swordsman", description: "Anything with an edge: knives, hatchets, sabres. Bleeding and parries." },
  sniper: { name: "Sniper", description: "Slingshots, slings, bows, throwing knives, firearms. Far range, first shots, stuns. Bad up close." },
};

/** How you can learn a move besides self-discovery (design 05 §3). */
export type MoveSource = "book" | "mentor" | "insight";

export type Range = "grapple" | "close" | "mid" | "far";
export const RANGES: Range[] = ["grapple", "close", "mid", "far"];
export const RANGE_NAMES: Record<Range, string> = { grapple: "Grappling", close: "Close", mid: "Mid", far: "Far" };

export const MOVE_TIERS = ["", "Basic", "Trained", "Advanced", "Expert", "Master", "Secret", "Legendary"] as const;
/** Highest move tier usable at a style level (design 05 §2). */
export function maxMoveTier(styleLevel: number): number {
  return styleLevel >= 90 ? 7 : styleLevel >= 70 ? 6 : styleLevel >= 50 ? 5 : styleLevel >= 35 ? 4 : styleLevel >= 20 ? 3 : styleLevel >= 10 ? 2 : 1;
}

export interface MoveDef {
  name: string;
  style: StyleId;
  tier: number;
  /** Ranges it works from. */
  ranges: Range[];
  stamina: number;
  /** Momentum gained on a hit (positive) or spent to use it (negative). */
  momentum: number;
  power: number;
  acc: number;
  dmg: "blunt" | "cut";
  /** Weapon it needs: none = bare hands or brawler gear; edged = swordsman weapon; ranged = sniper weapon. */
  weapon: "unarmed" | "edged" | "any" | "ranged";
  /** Only with these weapon types (e.g. Stun Stone: slingshot or sling). */
  profs?: Proficiency[];
  /** Ammunition used per use (ranged). Default 1. */
  ammo?: number;
  stance?: boolean;
  effects?: {
    bleed?: number; // extra bleeding on a hit
    stagger?: number; // chance
    knockdown?: number; // chance
    toRange?: Range; // moves the fight to this range
    grab?: boolean; // starts a grapple
    choke?: boolean; // knockout over turns, only while grappling
    counter?: boolean; // only after you dodged/parried last turn; big bonus
    slow?: boolean; // target can't flee
    disarm?: number;
    hitsAll?: boolean;
    firstTurn?: number; // bonus accuracy on the first turn
    defence?: number; // stance: defence bonus
    blockBlunt?: number; // stance: blunt damage reduction
    accuracy?: number; // stance: accuracy bonus
    backOff?: boolean; // shoot, then step back one range band
    hits?: number; // strikes more than once
  };
  description: string;
  /** How you learn it: "start" or a self-discovery goal. */
  learn: string;
  /** Self-discovery: counter name and how many. */
  discover?: { counter: string; need: number };
  /** Other ways to learn it: books, mentors, watching others (insight). */
  sources?: MoveSource[];
}

export const MOVES = {
  // ---------- Brawler ----------
  jab: { name: "Jab", style: "brawler", tier: 1, ranges: ["close"], stamina: 4, momentum: 1, power: 3, acc: 12, dmg: "blunt", weapon: "unarmed", description: "Quick and accurate. Builds momentum.", learn: "start" },
  haymaker: { name: "Haymaker", style: "brawler", tier: 1, ranges: ["close"], stamina: 10, momentum: -2, power: 8, acc: -8, dmg: "blunt", weapon: "unarmed", effects: { stagger: 0.3 }, description: "Everything you've got. Spends 2 momentum.", learn: "start" },
  lowKick: { name: "Low Kick", style: "brawler", tier: 1, ranges: ["close"], stamina: 6, momentum: 1, power: 4, acc: 4, dmg: "blunt", weapon: "any", effects: { slow: true }, description: "Kick the legs. They can't run away as easily.", learn: "start" },
  shoulderCharge: { name: "Shoulder Charge", style: "brawler", tier: 1, ranges: ["mid"], stamina: 9, momentum: 1, power: 4, acc: 0, dmg: "blunt", weapon: "any", effects: { toRange: "close", knockdown: 0.15 }, description: "Close the distance and slam into them.", learn: "start" },
  clinch: { name: "Clinch", style: "brawler", tier: 1, ranges: ["close"], stamina: 7, momentum: 1, power: 1, acc: 5, dmg: "blunt", weapon: "unarmed", effects: { grab: true, toRange: "grapple" }, description: "Grab hold. From a grapple you can throw or choke.", learn: "start" },
  headbutt: { name: "Headbutt", style: "brawler", tier: 1, ranges: ["grapple", "close"], stamina: 8, momentum: 1, power: 6, acc: 0, dmg: "blunt", weapon: "any", effects: { stagger: 0.4 }, description: "Hurts you a little too.", learn: "Land 25 hits while grappling", discover: { counter: "grappleHits", need: 25 } },
  hipThrow: { name: "Hip Throw", style: "brawler", tier: 2, ranges: ["grapple"], stamina: 12, momentum: 2, power: 7, acc: 0, dmg: "blunt", weapon: "unarmed", effects: { knockdown: 0.7, toRange: "close" }, description: "Throw them to the ground.", learn: "Start 30 grapples", discover: { counter: "grabs", need: 30 } },
  rearChoke: { name: "Rear Choke", style: "brawler", tier: 2, ranges: ["grapple"], stamina: 14, momentum: -1, power: 2, acc: -5, dmg: "blunt", weapon: "unarmed", effects: { choke: true }, description: "Choke them out. Knocks out instead of killing.", learn: "Win 5 fights with your bare hands", discover: { counter: "unarmedWins", need: 5 } },
  crossCounter: { name: "Cross Counter", style: "brawler", tier: 2, ranges: ["close"], stamina: 8, momentum: 2, power: 7, acc: 10, dmg: "blunt", weapon: "unarmed", effects: { counter: true, stagger: 0.4 }, description: "Only right after you dodge. Punishes their attack.", learn: "Dodge 40 attacks in fights", discover: { counter: "dodges", need: 40 } },
  bodyBlow: { name: "Body Blow", style: "brawler", tier: 2, ranges: ["close", "grapple"], stamina: 8, momentum: 1, power: 6, acc: 4, dmg: "blunt", weapon: "unarmed", effects: { stagger: 0.25 }, description: "Dig into the ribs. Wears them down.", learn: "From a book, a teacher, or watching someone use it", sources: ["book", "mentor", "insight"] },
  suplex: { name: "Suplex", style: "brawler", tier: 3, ranges: ["grapple"], stamina: 16, momentum: -2, power: 11, acc: 0, dmg: "blunt", weapon: "unarmed", effects: { knockdown: 1, stagger: 0.5, toRange: "close" }, description: "Lift them and drive them into the ground. Spends 2 momentum.", learn: "From a teacher", sources: ["mentor"] },
  ironBody: { name: "Iron Body", style: "brawler", tier: 2, ranges: ["grapple", "close", "mid", "far"], stamina: 3, momentum: 0, power: 0, acc: 0, dmg: "blunt", weapon: "any", stance: true, effects: { blockBlunt: 0.3, defence: -5 }, description: "Stance: take less blunt damage, but you're easier to hit.", learn: "Take 60 blunt hits and stay standing", discover: { counter: "bluntTaken", need: 60 } },
  // ---------- Swordsman ----------
  quickCut: { name: "Quick Cut", style: "swordsman", tier: 1, ranges: ["close"], stamina: 5, momentum: 1, power: 4, acc: 10, dmg: "cut", weapon: "edged", effects: { bleed: 0.5 }, description: "A fast slash. Builds momentum.", learn: "start" },
  thrust: { name: "Thrust", style: "swordsman", tier: 1, ranges: ["mid", "close"], stamina: 6, momentum: 1, power: 5, acc: 4, dmg: "cut", weapon: "edged", effects: { bleed: 1 }, description: "Reach in from mid range.", learn: "start" },
  overheadCleave: { name: "Overhead Cleave", style: "swordsman", tier: 1, ranges: ["close"], stamina: 12, momentum: -2, power: 10, acc: -10, dmg: "cut", weapon: "edged", effects: { bleed: 1.5, stagger: 0.2 }, description: "A heavy chop. Spends 2 momentum.", learn: "start" },
  guardStance: { name: "Guard Stance", style: "swordsman", tier: 1, ranges: ["grapple", "close", "mid", "far"], stamina: 2, momentum: 0, power: 0, acc: 0, dmg: "cut", weapon: "edged", stance: true, effects: { defence: 12 }, description: "Stance: blade up. Much harder to hit.", learn: "start" },
  riposte: { name: "Riposte", style: "swordsman", tier: 2, ranges: ["close", "mid"], stamina: 7, momentum: 2, power: 7, acc: 12, dmg: "cut", weapon: "edged", effects: { counter: true, bleed: 1 }, description: "Only right after you parry or dodge.", learn: "Parry or dodge 40 attacks with a blade in hand", discover: { counter: "bladeDefends", need: 40 } },
  hamstring: { name: "Hamstring Cut", style: "swordsman", tier: 2, ranges: ["close"], stamina: 8, momentum: 1, power: 4, acc: 0, dmg: "cut", weapon: "edged", effects: { slow: true, bleed: 1 }, description: "Cut the legs. They can't run.", learn: "Land 80 cuts", discover: { counter: "cuts", need: 80 } },
  disarm: { name: "Disarm", style: "swordsman", tier: 2, ranges: ["close"], stamina: 9, momentum: 1, power: 1, acc: -5, dmg: "cut", weapon: "edged", effects: { disarm: 0.5 }, description: "Knock the weapon out of their hand.", learn: "Win 5 fights against armed people", discover: { counter: "armedWins", need: 5 } },
  drawSlash: { name: "Draw Slash", style: "swordsman", tier: 2, ranges: ["close", "mid"], stamina: 8, momentum: 2, power: 7, acc: 5, dmg: "cut", weapon: "edged", effects: { firstTurn: 25, bleed: 1 }, description: "Strike as the fight begins. Deadly on the first turn.", learn: "Strike first in 15 fights", discover: { counter: "firstStrikes", need: 15 } },
  lowSweep: { name: "Low Sweep", style: "swordsman", tier: 2, ranges: ["close"], stamina: 9, momentum: 1, power: 3, acc: 2, dmg: "cut", weapon: "edged", effects: { knockdown: 0.4, slow: true }, description: "Cut low and take their footing.", learn: "From a book, a teacher, or watching someone use it", sources: ["book", "mentor", "insight"] },
  flurryCut: { name: "Flurry Cut", style: "swordsman", tier: 3, ranges: ["close"], stamina: 14, momentum: -2, power: 4, acc: 4, dmg: "cut", weapon: "edged", effects: { hits: 3, bleed: 0.5 }, description: "Three quick cuts in one breath. Spends 2 momentum.", learn: "From a book or a teacher", sources: ["book", "mentor"] },
  crescentCut: { name: "Crescent Cut", style: "swordsman", tier: 3, ranges: ["mid", "close"], stamina: 13, momentum: -2, power: 9, acc: 6, dmg: "cut", weapon: "edged", effects: { bleed: 2, stagger: 0.3 }, description: "A long, sweeping arc that reaches further than it should. Spends 2 momentum.", learn: "From a teacher", sources: ["mentor"] },
  whirlwind: { name: "Whirlwind", style: "swordsman", tier: 3, ranges: ["close"], stamina: 18, momentum: -3, power: 6, acc: -5, dmg: "cut", weapon: "edged", effects: { hitsAll: true, bleed: 1 }, description: "Spin and cut everyone around you. Spends 3 momentum.", learn: "Win 10 fights against groups", discover: { counter: "groupWins", need: 10 } },
  // ---------- Sniper ----------
  aimedShot: { name: "Aimed Shot", style: "sniper", tier: 1, ranges: ["far", "mid"], stamina: 6, momentum: 1, power: 6, acc: 12, dmg: "cut", weapon: "ranged", description: "Take your time and make it count.", learn: "start" },
  snapShot: { name: "Snap Shot", style: "sniper", tier: 1, ranges: ["mid", "close"], stamina: 4, momentum: 1, power: 4, acc: 2, dmg: "cut", weapon: "ranged", description: "No time to aim. Works closer in.", learn: "start" },
  legShot: { name: "Leg Shot", style: "sniper", tier: 1, ranges: ["far", "mid"], stamina: 6, momentum: 1, power: 3, acc: 0, dmg: "cut", weapon: "ranged", effects: { slow: true }, description: "Aim for the legs. They can't run or close in as fast.", learn: "start" },
  steadyBreath: { name: "Steady Breath", style: "sniper", tier: 1, ranges: ["grapple", "close", "mid", "far"], stamina: 2, momentum: 0, power: 0, acc: 0, dmg: "cut", weapon: "ranged", stance: true, effects: { accuracy: 10, defence: -5 }, description: "Stance: slow your breathing. More accurate, easier to hit.", learn: "start" },
  stunStone: { name: "Stun Stone", style: "sniper", tier: 2, ranges: ["far", "mid", "close"], stamina: 7, momentum: 1, power: 4, acc: 4, dmg: "blunt", weapon: "ranged", profs: ["sling"], effects: { stagger: 0.6 }, description: "A stone to the temple. They reel.", learn: "Hit 60 times with stones", discover: { counter: "stoneHits", need: 60 }, sources: ["book", "mentor", "insight"] },
  retreatingShot: { name: "Retreating Shot", style: "sniper", tier: 2, ranges: ["close", "mid"], stamina: 9, momentum: 1, power: 4, acc: 0, dmg: "cut", weapon: "ranged", effects: { backOff: true }, description: "Shoot and step back in one motion.", learn: "Back off 40 times in fights", discover: { counter: "backoffs", need: 40 }, sources: ["book", "mentor", "insight"] },
  pinningArrow: { name: "Pinning Arrow", style: "sniper", tier: 2, ranges: ["far", "mid"], stamina: 8, momentum: 1, power: 5, acc: 2, dmg: "cut", weapon: "ranged", profs: ["bow"], effects: { slow: true, knockdown: 0.25, bleed: 1 }, description: "Pin a foot or a sleeve. They stumble and can't run.", learn: "Land 80 arrows", discover: { counter: "arrowHits", need: 80 }, sources: ["book", "mentor"] },
  pointBlank: { name: "Point-Blank Shot", style: "sniper", tier: 2, ranges: ["close", "grapple"], stamina: 6, momentum: -2, power: 12, acc: 10, dmg: "cut", weapon: "ranged", profs: ["firearms"], effects: { stagger: 0.5, bleed: 2 }, description: "The muzzle against them. Spends 2 momentum.", learn: "From a teacher", sources: ["mentor"] },
  doubleNock: { name: "Double Nock", style: "sniper", tier: 3, ranges: ["far", "mid"], stamina: 12, momentum: -2, power: 5, acc: -4, dmg: "cut", weapon: "ranged", profs: ["bow"], ammo: 2, effects: { hits: 2, bleed: 0.5 }, description: "Two arrows on one string. Spends 2 momentum.", learn: "From a book or a teacher", sources: ["book", "mentor"] },
  fanOfKnives: { name: "Fan of Knives", style: "sniper", tier: 3, ranges: ["mid", "close"], stamina: 14, momentum: -2, power: 4, acc: 0, dmg: "cut", weapon: "ranged", profs: ["throwing"], ammo: 3, effects: { hitsAll: true, bleed: 1 }, description: "Three knives at once, at everyone in front of you. Spends 2 momentum.", learn: "From a book or a teacher", sources: ["book", "mentor"] },
} satisfies Record<string, MoveDef>;

export type MoveId = keyof typeof MOVES;
export const MOVE_IDS = Object.keys(MOVES) as MoveId[];
export const START_MOVES: MoveId[] = MOVE_IDS.filter((m) => (MOVES[m] as MoveDef).learn === "start");

/** Attack-move slots in a loadout at a style level (plus one stance slot). Design 05 §3. */
export function loadoutSlots(styleLevel: number): number {
  return 4 + (styleLevel >= 10 ? 1 : 0) + (styleLevel >= 20 ? 1 : 0) + (styleLevel >= 35 ? 1 : 0);
}

/** Style XP needed to raise a style from `level` to the next (design 05 §2). */
export function styleCost(level: number): number {
  return Math.round(100 * Math.max(1, level) ** 1.6);
}
