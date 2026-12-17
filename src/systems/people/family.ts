// Your own family as real people in the village (backgrounds with a family home).
import type { BackgroundId } from "../../data/backgrounds";
import { FAMILY_NAMES, FEMALE_NAMES, MALE_NAMES } from "../../data/people";
import { PERSONALITY_IDS } from "../../data/personalities";
import { PROFESSIONS, type ProfessionDef, type ProfessionId } from "../../data/professions";
import { createRng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { DAYS_PER_YEAR, toDate } from "../../core/time";
import type { Player } from "../player/types";
import { makeAttributes, PROF_SKILLS, tie, willingnessOf } from "./generate";
import type { Npc } from "./types";

const PARENT_JOB: Partial<Record<BackgroundId, ProfessionId>> = {
  fisher: "fisher", farmer: "farmer", smith: "smith", merchant: "merchant", doctor: "servant", marine: "marine", hunter: "hunter",
};

/** Household id used for the player's family. */
export const PLAYER_HOUSEHOLD = 0;

export function playerFamily(state: GameState): Npc[] {
  return state.people.npcs.filter((n) => n.household === PLAYER_HOUSEHOLD && n.alive && !n.gone);
}

/** Adds a parent (and maybe a second parent and a sibling) who share your home. */
export function addPlayerFamily(state: GameState, p: Player): void {
  // A previous character's family stays in the village as an ordinary household.
  const old = state.people.npcs.filter((n) => n.household === PLAYER_HOUSEHOLD);
  if (old.length) {
    const hh = Math.max(0, ...state.people.npcs.map((n) => n.household)) + 1;
    for (const n of old) {
      n.household = hh;
      n.player = { closeness: 0, met: false, lastTalkDay: -1, talksToday: 0, giftsToday: 0, known: [], quest: null, recentLines: [], memories: [] };
    }
  }
  const job = PARENT_JOB[p.background];
  if (!job) return;
  const rng = createRng((state.seed ^ 0xfa111e5 ^ p.name.length * 7919) >>> 0);
  const day = toDate(state.time).dayIndex;
  const family = rng.pick(FAMILY_NAMES);
  const cls = (PROFESSIONS[job] as ProfessionDef).cls;
  const make = (sex: "m" | "f", age: number, prof: ProfessionId | null, closeness: number): Npc => {
    const n: Npc = {
      id: state.people.nextId++,
      first: rng.pick(sex === "m" ? MALE_NAMES : FEMALE_NAMES),
      family, sex,
      born: day - Math.round(age * DAYS_PER_YEAR + rng.int(0, DAYS_PER_YEAR - 1)),
      household: PLAYER_HOUSEHOLD, home: "lanes", profession: prof, role: null, cls,
      personality: rng.pick(PERSONALITY_IDS), minor: [],
      attributes: makeAttributes(rng, age, prof),
      skills: Object.fromEntries((prof ? PROF_SKILLS[prof] ?? [] : []).map((k, i) => [k, Math.round((20 + (age - 20)) * (1 - i * 0.2))])),
      haunts: ["square", "market"], likes: ["honey", "fruit"], dislikes: ["rum"], goal: "family", willingness: "unwilling",
      money: cls === "middle" ? 200 : cls === "wealthy" ? 800 : 40, mood: 60, sick: 0, injured: 0, ties: [],
      player: { closeness, met: true, lastTalkDay: -1, talksToday: 0, giftsToday: 0, known: ["likes", "dislikes", "goal", "schedule"], quest: null, recentLines: [], memories: [] },
      alive: true, gone: null,
    };
    n.willingness = willingnessOf(n, rng);
    state.people.npcs.push(n);
    return n;
  };
  const parentSex = rng.chance(0.5) ? "m" : "f";
  const a = make(parentSex, rng.int(34, 46), job, rng.int(45, 75));
  const members: Npc[] = [a];
  if (rng.chance(0.65)) {
    const b = make(parentSex === "m" ? "f" : "m", rng.int(32, 48), rng.chance(0.5) ? null : "servant", rng.int(45, 75));
    tie(a, b, "spouse", rng.int(40, 90));
    members.push(b);
  }
  if (rng.chance(0.5)) {
    const sib = make(rng.chance(0.5) ? "m" : "f", rng.pick([10, 11, 12, 16, 17]), null, rng.int(20, 70));
    for (const m of members) tie(m, sib, "parent", rng.int(50, 90));
  }
}

/** "your mother", "your brother"… for your own family, else null. */
export function kinToPlayer(state: GameState, n: Npc): string | null {
  if (n.household !== PLAYER_HOUSEHOLD) return null;
  const age = Math.floor((toDate(state.time).dayIndex - n.born) / DAYS_PER_YEAR);
  if (age >= 25) return n.sex === "m" ? "your father" : "your mother";
  return n.sex === "m" ? "your brother" : "your sister";
}
