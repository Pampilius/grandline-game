// Fighting moves (design 05 §3). Brawler and Swordsman for Milestone 4; Sniper in Milestone 6.
// power = damage before weapon and strength; acc = accuracy bonus (percentage points).

export type StyleId = "brawler" | "swordsman";
export const STYLE_IDS: StyleId[] = ["brawler", "swordsman"];
export const STYLES: Record<StyleId, { name: string; description: string }> = {
  brawler: { name: "Brawler", description: "Fists, kicks, grapples, throws, clubs. Close range and knockouts." },
  swordsman: { name: "Swordsman", description: "Anything with an edge: knives, hatchets, sabres. Bleeding and parries." },
};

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
  /** Weapon it needs: none = bare hands or brawler gear; edged = swordsman weapon. */
  weapon: "unarmed" | "edged" | "any";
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
  };
  description: string;
  /** How you learn it: "start" or a self-discovery goal. */
  learn: string;
  /** Self-discovery: counter name and how many. */
  discover?: { counter: string; need: number };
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
  whirlwind: { name: "Whirlwind", style: "swordsman", tier: 3, ranges: ["close"], stamina: 18, momentum: -3, power: 6, acc: -5, dmg: "cut", weapon: "edged", effects: { hitsAll: true, bleed: 1 }, description: "Spin and cut everyone around you. Spends 3 momentum.", learn: "Win 10 fights against groups", discover: { counter: "groupWins", need: 10 } },
} satisfies Record<string, MoveDef>;

export type MoveId = keyof typeof MOVES;
export const MOVE_IDS = Object.keys(MOVES) as MoveId[];
export const START_MOVES: MoveId[] = MOVE_IDS.filter((m) => (MOVES[m] as MoveDef).learn === "start");

/** Style XP needed to raise a style from `level` to the next (design 05 §2). */
export function styleCost(level: number): number {
  return Math.round(100 * Math.max(1, level) ** 1.6);
}
