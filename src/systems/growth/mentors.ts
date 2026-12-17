import { boostMult } from "./boosters";
// Mentors, sparring and insight (design 04 §6, 05 §3). Villagers who are good at something can
// teach it: faster than learning alone, and (if they're good enough) past your natural ceiling.
// They have conditions (closeness, money, respect) and personalities that shape the lessons.
import { maxMoveTier, type MoveDef, type MoveId, MOVE_IDS, MOVES, START_MOVES, type StyleId } from "../../data/moves";
import { type Proficiency } from "../../data/gear";
import type { PersonalityId } from "../../data/personalities";
import type { ProfessionId } from "../../data/professions";
import { SKILLS, type SkillId } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { ageOf } from "../people/generate";
import { PROF_SKILLS } from "../people/generate";
import { changeCloseness, gapFactor } from "../people/talk";
import { powerRating } from "../people/tier";
import { whereIs } from "../people/schedule";
import type { Npc } from "../people/types";
import { injure } from "../player/health";
import { trainSkill } from "../player/progress";
import type { Player } from "../player/types";
import { count, gainProf, gainStyleXp, learnMove, styleName } from "../combat/gear";
import { startFightWith } from "../combat/fight";
import type { FightState } from "../combat/types";

// ---------- Who fights, and how well ----------
const FIGHTER_STYLE: Partial<Record<ProfessionId, StyleId>> = {
  guard: "swordsman", marine: "swordsman", woodcutter: "swordsman", butcher: "swordsman",
  hunter: "sniper",
  dockhand: "brawler", labourer: "brawler", miner: "brawler", smith: "brawler", sailor: "brawler", saltworker: "brawler",
};
const FIGHTER_PROF: Partial<Record<ProfessionId, Proficiency>> = {
  guard: "sabre", marine: "sabre", woodcutter: "axe", butcher: "knife", hunter: "bow",
};

export interface Fighter {
  style: StyleId;
  level: number;
  moves: MoveId[];
  prof: Proficiency | null;
}

/** Small stable hash so a villager always knows the same moves. */
function hash(a: number, b: string): number {
  let h = a * 2654435761;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b.charCodeAt(i), 16777619);
  return (h >>> 0) % 1000;
}

/** A villager's fighting: style, level and moves (derived from their trade and body), or null. */
export function fighterOf(n: Npc): Fighter | null {
  if (n.fighter) return n.fighter;
  const style = n.profession ? FIGHTER_STYLE[n.profession] : undefined;
  if (!style) return null;
  const pr = powerRating(n.attributes, n.skills);
  const level = Math.max(1, Math.min(40, Math.round((pr - 6) / 2.2)));
  const tier = maxMoveTier(level);
  const moves = MOVE_IDS.filter((m) => {
    const d = MOVES[m] as MoveDef;
    if (d.style !== style || d.tier > tier) return false;
    if (START_MOVES.includes(m)) return true;
    if (d.profs && !d.profs.includes(FIGHTER_PROF[n.profession!] ?? "fists")) return false;
    return (d.sources?.length ?? 0) > 0 && hash(n.id, m) < 550;
  });
  return { style, level, moves, prof: FIGHTER_PROF[n.profession!] ?? null };
}

// ---------- What they can teach you ----------
export type Lesson =
  | { kind: "skill"; skill: SkillId; level: number }
  | { kind: "style"; style: StyleId; level: number };

export function lessonName(l: Lesson): string {
  return l.kind === "skill" ? SKILLS[l.skill].name : styleName(l.style);
}

/** Everything this person could teach you (if they agree). */
export function lessonsFrom(state: GameState, n: Npc): Lesson[] {
  const p = state.player!;
  const out: Lesson[] = [];
  const skills = new Set<SkillId>(n.profession ? PROF_SKILLS[n.profession] ?? [] : []);
  for (const sk of Object.keys(n.skills) as SkillId[]) if ((n.skills[sk] ?? 0) >= 45) skills.add(sk);
  for (const sk of skills) {
    const lvl = Math.floor(n.skills[sk] ?? 0);
    if (lvl >= 20 && lvl >= p.skills[sk].level + 8) out.push({ kind: "skill", skill: sk, level: lvl });
  }
  const f = fighterOf(n);
  if (f && f.level >= p.combat.styles[f.style].level + 2) out.push({ kind: "style", style: f.style, level: f.level });
  return out;
}

/** Lesson fee for people who aren't your friends yet. */
export function lessonFee(n: Npc, l: Lesson): number {
  return Math.round(6 + l.level * 0.4 + (n.personality === "greedy" ? 6 : 0));
}

const STRICT: PersonalityId[] = ["diligent", "commanding", "ruthless", "proud", "traditional", "hotheaded"];
const GENTLE: PersonalityId[] = ["compassionate", "calm", "cheerful", "generous", "forgiving", "humble"];

/** Will they teach you? Null = yes; otherwise why not. Friends teach free; acquaintances for a fee. */
export function lessonBlocker(state: GameState, n: Npc, l: Lesson): string | null {
  const p = state.player!;
  const c = n.player.closeness;
  const day = toDate(state.time).dayIndex;
  if (ageOf(n, day) < 16) return "They're just a kid themselves.";
  if (n.player.lastLessonDay === day) return "One lesson a day. Come back tomorrow.";
  if (c < 5) return "They don't know you well enough to teach you.";
  if (gapFactor(state, n) === 0 && c < 25) return "They don't take a kid like you seriously. Be their friend first.";
  if (c < 25) {
    if (n.personality === "proud" || n.personality === "traditional" || n.personality === "loner") return "They only teach people they trust. Be their friend first.";
    const fee = lessonFee(n, l);
    if (p.money < fee) return `They want ${fee} b for a lesson.`;
  }
  const w = whereIs(state, n);
  if (w?.doing === "working" && l.kind === "style") return "Not while they're working.";
  if (p.needs.energy < 20) return "You're too tired for a lesson.";
  return null;
}

/** A two-hour lesson. Returns lines of what happened. */
export function takeLesson(state: GameState, rng: Rng, n: Npc, l: Lesson): string[] {
  const p = state.player!;
  const day = toDate(state.time).dayIndex;
  const out: string[] = [];
  const friend = n.player.closeness >= 25;
  if (!friend) {
    const fee = lessonFee(n, l);
    p.money -= fee;
    n.money += fee;
    out.push(`You pay ${n.first} ${fee} b.`);
  }
  n.player.lastLessonDay = day;
  const strict = STRICT.includes(n.personality);
  const gentle = GENTLE.includes(n.personality);
  // A teacher's quality: what they know, how clearly they explain it, how hard they push.
  const quality = (1.5 + Math.min(0.3, n.attributes.intelligence / 150) + (strict ? 0.2 : 0)) * (n.mood < 30 ? 0.8 : 1);
  if (l.kind === "skill") {
    // Masters (Expert and up) can take you past your natural ceiling, up to their own level.
    const breaks = l.level >= 60 ? l.level : undefined;
    const up = trainSkill(p, l.skill, 4 * quality * boostMult(p, state.time, "study"), state.time, l.level, breaks);
    out.push(`${n.first} shows you how they do it. ${strict ? "Again. And again. No praise." : gentle ? "Patiently, step by step." : "Sharp, practical advice."}`);
    if (up) out.push(`${SKILLS[l.skill].name} is now ${p.skills[l.skill].level}.`);
  } else {
    const f = fighterOf(n)!;
    const xp = gainStyleXp(p, l.style, (25 + l.level * 1.5) * quality);
    out.push(`${n.first} drills you in ${styleName(l.style)} until your arms shake. (+${Math.round(xp)} ${styleName(l.style)} XP)`);
    if (f.prof) gainProf(p, f.prof, 1.5);
    // Teaching a move takes a few lessons.
    const teachable = f.moves.filter((m) => !p.combat.moves[m] && (MOVES[m] as MoveDef).sources?.includes("mentor") && (MOVES[m] as MoveDef).tier <= maxMoveTier(p.combat.styles[l.style].level));
    const m = teachable[0];
    if (m) {
      const key = `teach:${m}`;
      count(p, key);
      const need = (MOVES[m] as MoveDef).tier >= 3 ? 5 : 3;
      if ((p.combat.counters[key] ?? 0) >= need) {
        learnMove(p, m);
        out.push(`At last it clicks: ${n.first} has taught you ${(MOVES[m] as MoveDef).name}!`);
      } else out.push(`${n.first} is teaching you ${(MOVES[m] as MoveDef).name}. (${p.combat.counters[key]} of ${need} lessons)`);
    }
    if (strict && rng.chance(0.1)) out.push(`${n.first} doesn't pull a punch: ${injure(p, rng, "bruise")}.`);
    // A real master can push you past your talent (design 04 §4: ceilings can be broken).
    if (l.level >= 35 && n.player.closeness >= 55) {
      const st = p.combat.styles[l.style];
      count(p, `master:${l.style}`);
      if ((p.combat.counters[`master:${l.style}`] ?? 0) >= 10 && (st.bonusCap ?? 0) < 10) {
        st.bonusCap = 10;
        out.push(`${n.first} looks at you for a long time. "You were never meant to get this far. Good. Let's go further." (Your ${styleName(l.style)} limit rises by 10.)`);
      }
    }
  }
  changeCloseness(n, 1 + (gentle ? 0.5 : 0));
  return out;
}

// ---------- Friendly spars (and insight) ----------
export function sparBlocker(state: GameState, n: Npc): string | null {
  const f = fighterOf(n);
  const day = toDate(state.time).dayIndex;
  if (!f) return "They don't fight.";
  if (n.player.closeness < 5) return "They don't know you well enough.";
  if (n.player.lastSparDay === day) return "You've already sparred today.";
  if (n.injured > 0 || n.sick > 0) return "They're in no state to fight.";
  if (whereIs(state, n)?.doing === "working") return "Not while they're working.";
  if (state.player!.needs.energy < 25) return "You're too tired.";
  return null;
}

/** Stats for a villager in a fight (spars, rivals). */
export function npcFoe(n: Npc): { name: string; maxHp: number; att: number; def: number; power: number; moves: MoveId[] } {
  const f = fighterOf(n);
  const lvl = f?.level ?? 1;
  return {
    name: n.first, maxHp: 30 + n.attributes.toughness * 1.2,
    att: 15 + n.attributes.agility + (n.skills.dodge ?? 0) * 0.5 + lvl * 0.8,
    def: 12 + n.attributes.agility * 0.7 + (n.skills.dodge ?? 0) * 0.4 + lvl * 0.5,
    power: 2 + n.attributes.strength / 7 + lvl * 0.06,
    moves: f?.moves ?? [],
  };
}

export function startSpar(state: GameState, n: Npc): FightState {
  const p = state.player!;
  n.player.lastSparDay = toDate(state.time).dayIndex;
  return startFightWith(p, "villager", 1, null, { spar: { npc: n.id, why: "friendly" } }, npcFoe(n));
}

/** After a fight: did watching them teach you anything? (Design 05 §3: insight.) */
export function insightChecks(p: Player, f: FightState, rng: Rng): string[] {
  const out: string[] = [];
  for (const m of new Set(f.seen ?? [])) {
    const def = MOVES[m] as MoveDef;
    if (p.combat.moves[m] || !def.sources?.includes("insight")) continue;
    if (def.tier > maxMoveTier(p.combat.styles[def.style].level)) continue;
    const key = `insight:${m}`;
    count(p, key);
    const seen = p.combat.counters[key] ?? 1;
    const chance = (0.06 + p.attributes.perception.level / 300 + p.attributes.intelligence.level / 400) * (1 + seen / 2) * (f.spar ? 1.5 : 1);
    if (rng.chance(Math.min(0.9, chance))) {
      learnMove(p, m);
      out.push(`You watched how they did it, and you think you can do it too. You've learned ${def.name}!`);
    } else if (seen === 1) out.push(`You notice how they used ${def.name}. If you see it again, you might work it out.`);
  }
  return out;
}
