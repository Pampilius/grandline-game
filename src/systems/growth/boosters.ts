// Boosters (design 09 §3): timed bonuses from food, drink and aids. Filled in later in Milestone 6.
import type { Player } from "../player/types";

export type BoostKind = "study" | "training" | "muscle" | "xp" | "stamina" | "healing" | "fatigue" | "courage" | "luck" | "social" | "craft";

/** Multiplier from active boosters of a kind (1 = none). */
export function boostMult(_p: Player, _time: number, _kind: BoostKind): number {
  return 1;
}
