import { talent } from "./talents";
// Books (design 04 §5, 05 §3): bought, found, won at auction. Read an hour at a time over days.
// Skill books teach up to their level (rare ones past your natural ceiling); move books teach a move.
import { type BookInfo, GEAR, type GearDef } from "../../data/gear";
import { maxMoveTier, type MoveDef, MOVES } from "../../data/moves";
import { SKILLS } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { trainSkill } from "../player/progress";
import type { Player } from "../player/types";
import { count, learnMove, styleName } from "../combat/gear";
import type { GearItem } from "../combat/types";
import { boostMult } from "./boosters";

export function bookInfo(item: GearItem): BookInfo | null {
  return (GEAR[item.id] as GearDef).book ?? null;
}

export function books(p: Player): GearItem[] {
  return p.combat.gear.filter((g) => bookInfo(g));
}

/** Why you can't read this now (or null). */
export function readBlocker(p: Player, item: GearItem): string | null {
  const b = bookInfo(item);
  if (!b) return "That's not a book.";
  if (p.skills.literacy.level < b.literacy) return `Too hard to read yet (Literacy ${b.literacy}).`;
  if (b.kind === "move" && b.move) {
    const def = MOVES[b.move] as MoveDef;
    if (p.combat.moves[b.move]) return "You already know everything in it.";
    if (def.tier > maxMoveTier(p.combat.styles[def.style].level)) return `Too advanced for you yet (${styleName(def.style)} level ${[0, 1, 10, 20, 35, 50, 70, 90][def.tier]}).`;
  }
  if (b.kind === "skill" && (b.skills ?? []).every((sk) => p.skills[sk].level >= (b.upTo ?? 0))) return "It has nothing more to teach you.";
  return null;
}

/** What the book teaches, in a few words. */
export function bookTeaches(item: GearItem): string {
  const b = bookInfo(item);
  if (!b) return "";
  if (b.kind === "move" && b.move) return `teaches ${(MOVES[b.move] as MoveDef).name}`;
  return `${(b.skills ?? []).map((s) => SKILLS[s].name).join(", ")} up to ${b.upTo}${b.breaksCeiling ? ", past your natural limit" : ""}`;
}

/** Read for `hours` hours. Returns messages. */
export function readBook(state: GameState, rng: Rng, uid: number, hours = 1): string[] {
  const p = state.player!;
  const item = p.combat.gear.find((g) => g.uid === uid);
  if (!item) return ["You don't have that book."];
  const b = bookInfo(item)!;
  const blocked = readBlocker(p, item);
  if (blocked) return [blocked];
  const name = (GEAR[item.id] as GearDef).name;
  const before = item.read ?? 0;
  item.read = before + hours;
  const study = boostMult(p, state.time, "study") * (1 + talent(p, "quickStudy") * 0.2);
  const out: string[] = [];
  // Reading itself teaches you to read.
  trainSkill(p, "literacy", 0.3 * hours * study, state.time, b.literacy + 10);
  if (b.kind === "skill") {
    for (const sk of b.skills ?? []) {
      const up = trainSkill(p, sk, (2.4 / Math.max(1, (b.skills ?? []).length - 0.5)) * 1.25 * hours * study, state.time, b.upTo, b.breaksCeiling ? b.upTo : undefined);
      if (up) out.push(`${SKILLS[sk].name} is now ${p.skills[sk].level}.`);
    }
    if (before < b.hours && item.read >= b.hours) {
      count(p, "booksDone");
      out.unshift(`You finish ${name}. You'll get more from it if you read it again.`);
    } else out.unshift(`You read ${name} for ${hours === 1 ? "an hour" : `${hours} hours`}.`);
    return out;
  }
  // Move books: work through it, then try what it describes.
  const move = b.move!;
  const def = MOVES[move] as MoveDef;
  if (item.read < b.hours) return [`You read ${name} and practise the drawings in your head. (${Math.floor(item.read)} of ${b.hours} hours)`];
  const chance = Math.min(0.95, 0.45 + p.attributes.intelligence.level / 100 + p.skills.literacy.level / 200);
  if (rng.chance(chance)) {
    learnMove(p, move);
    count(p, "booksDone");
    return [`You finish ${name} and try it in the yard until it works. You've learned ${def.name}!`];
  }
  item.read = b.hours * 0.75;
  return [`You reach the end of ${name}, but something doesn't click. You'll have to go over the hard parts again.`];
}

/** Book progress text for the UI. */
export function bookProgress(item: GearItem): string {
  const b = bookInfo(item);
  if (!b) return "";
  const r = Math.floor(item.read ?? 0);
  return r >= b.hours ? "read" : `${r} of ${b.hours} hours read`;
}

