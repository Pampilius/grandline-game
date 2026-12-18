import type { Follower } from "../people/followers";
import type { BuildingState } from "../building/base";
import type { BoosterId } from "../../data/boosters";
import type { Buff } from "../growth/boosters";
import type { TalentState } from "../growth/talents";
// Player state types (design 03). JSON-serializable.
import type { BackgroundId, TraitId } from "../../data/backgrounds";
import type { GoodId } from "../../data/goods";
import type { InjuryKind, JobId } from "../../data/jobs";
import type { LocationId } from "../../data/locations";
import type { PersonalityId } from "../../data/personalities";
import type { Aptitude, AttributeId, SkillId } from "../../data/skills";
import type { CaptiveState, CombatPlayerState, EncounterState, FightState, MapPos } from "../combat/types";

export const BODY_PARTS = ["head", "chest", "stomach", "leftArm", "rightArm", "leftLeg", "rightLeg"] as const;
export type BodyPart = (typeof BODY_PARTS)[number];
export const BODY_PART_NAMES: Record<BodyPart, string> = {
  head: "Head", chest: "Chest", stomach: "Stomach", leftArm: "Left arm", rightArm: "Right arm", leftLeg: "Left leg", rightLeg: "Right leg",
};
/** Base max HP of each part for an average 14-year-old (design 03 §4). */
export const BASE_PART_HP: Record<BodyPart, number> = { head: 30, chest: 50, stomach: 40, leftArm: 30, rightArm: 30, leftLeg: 35, rightLeg: 35 };

export interface Stat {
  level: number; // whole number 0–100+
  xp: number; // progress toward the next level
}

export interface SkillState extends Stat {
  aptitude: Aptitude;
}

export interface Injury {
  id: number;
  kind: InjuryKind | "infection" | "venom";
  part: BodyPart;
  severity: 1 | 2 | 3;
  daysLeft: number;
  /** Blood lost per hour. */
  bleeding: number;
  treated: boolean;
}

export interface JobState {
  shifts: number;
  hiredDay: number;
  lastShiftDay: number;
}

export interface Player {
  name: string;
  background: BackgroundId;
  traits: TraitId[];
  startAge: number;
  attributes: Record<AttributeId, Stat>;
  skills: Record<SkillId, SkillState>;
  /** Hidden from the player (cheat button reveals). */
  hidden: {
    personality: PersonalityId;
    conquerorSpark: boolean;
    conquerorEvent: number; // 0–4
    revealed: boolean;
  };
  body: {
    stature: number; // cm
    weight: number; // kg
    /** 7-day rolling food quality 0–1. */
    nutrition: number;
    foodToday: number; // food value eaten today
    proteinToday: number;
    /** Rolling protein 0–1 (muscle needs protein). */
    protein: number;
    /** Muscle soreness 0–100 from hard training (design 05 §6). */
    sore: number;
    /** Water 0–100: only drains out in the desert (design 02 §5: water scarcity). */
    water: number;
    /** Waterskin fills left. */
    skin: number;
  };
  health: {
    parts: Record<BodyPart, number>;
    blood: number; // 0–100
    injuries: Injury[];
    nextInjuryId: number;
  };
  needs: {
    hunger: number; // 100 = full, 0 = starving
    energy: number; // 100 = rested
    stress: number; // 0 = calm
  };
  money: number; // bronze
  inventory: Partial<Record<GoodId, number>>;
  location: LocationId;
  jobs: Partial<Record<JobId, JobState>>;
  homeMeals: { day: number; morning: boolean; evening: boolean };
  stats: { shiftsWorked: number; moneyEarned: number; daysAlive: number };
  /** Set when the character dies. */
  dead: null | { t: number; cause: string; chain: string[] };
  /** Recent things that happened to you, for the death recap. */
  recent: string[];
  /** Fighting styles, moves, gear, maps (Milestone 4). */
  combat: CombatPlayerState;
  /** On the island map (null = in the village). */
  map: MapPos | null;
  fight: FightState | null;
  encounter: EncounterState | null;
  captive: CaptiveState | null;
  camp: { x: number; y: number; fire: boolean } | null;
  /** Talents (Milestone 6). */
  talents: TalentState;
  /** Boosters you carry, and the ones working now. */
  boosters: Partial<Record<BoosterId, number>>;
  buffs: Buff[];
  /** Caches and bases you've built (Milestone 7). */
  building: BuildingState;
  /** Up to 2 people who come out with you (Milestone 7). */
  followers: Follower[];
}

export type ActivityKind = "idle" | "sleep" | "work" | "train" | "travel" | "social" | "study" | "rest";

export interface Activity {
  kind: ActivityKind;
  /** How tiring (1 = normal waking pace). */
  effort: number;
  /** For sleep: how restful (home 1, inn 1, rough 0.6). */
  sleepQuality?: number;
}
