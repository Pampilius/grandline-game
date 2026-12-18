// The village's interactable people (design 07). JSON-serializable; lives in GameState.people.
import type { ClassId } from "../../data/classes";
import type { GoodId } from "../../data/goods";
import type { LocationId } from "../../data/locations";
import type { GoalId, QuestHook, RepTag, RoleId, Willingness } from "../../data/people";
import type { PersonalityId } from "../../data/personalities";
import type { ProfessionId } from "../../data/professions";
import type { AttributeId, SkillId } from "../../data/skills";
import type { MoveId, StyleId } from "../../data/moves";
import type { Proficiency } from "../../data/gear";

export type TieKind = "parent" | "child" | "spouse" | "sibling" | "friend" | "rival" | "sweetheart";

export interface Tie {
  id: number;
  kind: TieKind;
  /** −100 (hate) … 100 (love). */
  score: number;
}

export type Fact = "likes" | "dislikes" | "goal" | "personality" | "schedule";

export interface QuestState {
  hook: QuestHook;
  /** Who the quest is about (rival / crush), if anyone. */
  target: number | null;
  status: "offered" | "active" | "done" | "failed";
  since: number; // day
  /** Loans: day the money is due back. */
  repayDay?: number;
  repaid?: boolean;
}

export interface PlayerTie {
  closeness: number; // −100 … 100
  met: boolean;
  lastTalkDay: number;
  talksToday: number;
  giftsToday: number;
  /** What you know about them. */
  known: Fact[];
  quest: QuestState | null;
  /** Recent dialogue lines (indexes into LINES) so they don't repeat. */
  recentLines: number[];
  /** Things they remember about you (short). */
  memories: string[];
  /** Last day they gave you a lesson / sparred with you. */
  lastLessonDay?: number;
  lastSparDay?: number;
  /** You've asked them whether they'd ever go to sea (their pirate willingness is known). */
  knowsSea?: boolean;
}

export interface Npc {
  id: number;
  first: string;
  family: string;
  sex: "m" | "f";
  /** Day index of birth (negative for people born before the game starts). */
  born: number;
  household: number;
  home: LocationId;
  profession: ProfessionId | null;
  role: RoleId | null;
  cls: ClassId;
  personality: PersonalityId;
  minor: PersonalityId[];
  attributes: Record<AttributeId, number>;
  skills: Partial<Record<SkillId, number>>;
  /** Leisure spots they like. */
  haunts: LocationId[];
  likes: GoodId[];
  dislikes: GoodId[];
  goal: GoalId;
  willingness: Willingness;
  money: number;
  mood: number; // 0–100
  /** Days left sick / injured (stay home). */
  sick: number;
  injured: number;
  ties: Tie[];
  player: PlayerTie;
  alive: boolean;
  /** Left the island (or died); kept for history. */
  gone: null | { day: number; why: string };
  /** A fighter set by hand (the retired legend); others are derived from their trade. */
  fighter?: { style: StyleId; level: number; moves: MoveId[]; prof: Proficiency | null };
  /** The retired legend (design 02 §3 feature). */
  legend?: boolean;
}

export interface Gossip {
  id: number;
  /** Who it's about: an NPC id, or -1 for you. */
  about: number;
  text: string;
  /** Reputation tag (for gossip about you). */
  tag?: RepTag;
  /** A fact it reveals about `about` (likes, dislikes…), if any. */
  reveals?: { npc: number; fact: "likes" | "dislikes" | "goal" };
  knownBy: number[];
  /** How juicy it is: spreads faster, fades slower. Grows when exaggerated. */
  heat: number;
  day: number;
  heardByPlayer: boolean;
}

export interface Policy {
  /** Share of wages taken (mayor). Normal 0.08. */
  tax: number;
  /** Harbour fee level 0.5–2 (harbourmaster): high fees keep traders away. */
  harbourFee: number;
  /** Day the curfew ends (militia captain); none if ≤ today. */
  curfewUntil: number;
  /** Clinic price multiplier (doctor). */
  clinicPrice: number;
  /** School lesson fee (teacher). 0 = free for poor kids. */
  schoolFee: number;
  /** Next festival day (shrine keeper / mayor), −1 = none planned. */
  festivalDay: number;
  /** Professions on strike until a day (guild heads). */
  strikes: Partial<Record<ProfessionId, number>>;
  /** Pay multiplier per profession from guild deals. */
  guildPay: Partial<Record<ProfessionId, number>>;
  /** Patrol strength 0.5–1.5 (militia): crime and robbery risk. */
  patrols: number;
}

export interface PendingEvent {
  title: string;
  text: string;
  t: number;
}

export interface PeopleState {
  npcs: Npc[];
  nextId: number;
  gossip: Gossip[];
  nextGossipId: number;
  policy: Policy;
  /** Who holds each role (NPC id). */
  roles: Partial<Record<RoleId, number>>;
  /** Your reputation: tag → weight of deeds. How far it spread is in the gossip. */
  deeds: Partial<Record<RepTag, number>>;
  /** Big events waiting to be shown as pop-ups. */
  events: PendingEvent[];
}
