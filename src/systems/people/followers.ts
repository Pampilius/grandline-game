// Followers (design 07 §5): up to 2 people who come out onto the island with you. Close friends come
// for free; others can be hired for weekly pay (late pay drops morale; no pay and they leave, steal or
// talk). They fight beside you on loose orders, grow, get hurt or killed, and remember what you did.
// Every villager also has a hidden willingness to be a pirate: ask them about the sea to find out.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { CREATURES, type CreatureDef } from "../../data/creatures";
import type { Willingness } from "../../data/people";
import { ageOf } from "./generate";
import { living, npcById } from "./gossip";
import { changeCloseness } from "./talk";
import type { Npc } from "./types";
import type { Player } from "../player/types";
import type { FightState } from "../combat/types";
import { fighterOf, npcFoe } from "../growth/mentors";
import { remember } from "../player/health";

export type Order = "fight" | "guard" | "back";

export interface Follower {
  npc: number;
  kind: "friend" | "hired";
  /** Weekly wage (hired help). */
  wage: number;
  /** Paid up to (and including) this day. */
  paidUntil: number;
  /** 0–100. Low morale: they leave. */
  morale: number;
  order: Order;
  joined: number;
}

export interface Ally {
  npc: number;
  name: string;
  hp: number;
  maxHp: number;
  att: number;
  def: number;
  power: number;
  order: Order;
  out: null | "down" | "dead" | "fled";
  /** Damage dealt this fight (for the report). */
  dealt: number;
}

export const MAX_FOLLOWERS = 2;

const day = (s: GameState) => toDate(s.time).dayIndex;

export function followerNpcs(state: GameState): Npc[] {
  return state.player!.followers.map((f) => npcById(state, f.npc)).filter((n): n is Npc => !!n && !n.gone);
}

export function isFollower(state: GameState, n: Npc): Follower | undefined {
  return state.player!.followers.find((f) => f.npc === n.id);
}

/** Can they come out with you right now? (Hurt or sick followers stay home.) */
export function canCome(n: Npc): boolean {
  return !n.gone && n.injured <= 0 && n.sick <= 0;
}

/** Weekly wage they'd want. */
export function wageFor(n: Npc): number {
  const f = fighterOf(n);
  const base = 18 + (f?.level ?? 0) * 2.5 + Math.max(0, n.attributes.strength + n.attributes.agility - 20) * 0.6;
  return Math.round(base * (n.personality === "greedy" ? 1.4 : n.personality === "generous" ? 0.85 : 1));
}

/** Why they won't come, or null. */
export function recruitBlocker(state: GameState, n: Npc, kind: "friend" | "hired"): string | null {
  const p = state.player!;
  const d = day(state);
  if (isFollower(state, n)) return "They're already with you.";
  if (p.followers.length >= MAX_FOLLOWERS) return `You can only bring ${MAX_FOLLOWERS} people along.`;
  const age = ageOf(n, d);
  if (age < 12) return "They're too young.";
  if (age > 62) return "Their wandering days are over.";
  if (n.role) return "They have the village to run.";
  if (!canCome(n)) return "They're in no state to go anywhere.";
  if (kind === "friend") {
    if (n.player.closeness < 55) return "Only close friends will follow you around for nothing.";
    if (n.personality === "cautious" && n.player.closeness < 70) return "\"Out there? With you? Ask me again when I trust you with my life.\"";
    return null;
  }
  if (age < 16) return "Too young to hire.";
  if (n.player.closeness < 5) return "They don't know you.";
  if (p.money < wageFor(n)) return `They want ${wageFor(n)} b a week, paid up front.`;
  if (n.personality === "proud" && n.player.closeness < 25) return "\"I'm not for sale. Not to a kid.\"";
  return null;
}

export function recruit(state: GameState, n: Npc, kind: "friend" | "hired"): string {
  const p = state.player!;
  const why = recruitBlocker(state, n, kind);
  if (why) return why;
  const d = day(state);
  const wage = kind === "hired" ? wageFor(n) : 0;
  if (wage) { p.money -= wage; n.money += wage; }
  p.followers.push({ npc: n.id, kind, wage, paidUntil: d + 6, morale: kind === "friend" ? 80 : 60, order: "fight", joined: d });
  n.player.memories.push(kind === "friend" ? "Agreed to come along with you" : `Hired by you for ${wage} b a week`);
  return kind === "friend" ? `${n.first} grins. "About time you asked."` : `${n.first} pockets ${wage} b. "A week, then. Where are we going?"`;
}

export function dismiss(state: GameState, npcId: number): string {
  const p = state.player!;
  const f = p.followers.find((x) => x.npc === npcId);
  const n = npcById(state, npcId);
  if (!f || !n) return "They're not with you.";
  p.followers = p.followers.filter((x) => x !== f);
  return `${n.first} heads home.`;
}

export function payWages(state: GameState, npcId: number): string {
  const p = state.player!;
  const f = p.followers.find((x) => x.npc === npcId);
  const n = npcById(state, npcId);
  if (!f || !n || f.kind !== "hired") return "You don't pay them.";
  if (p.money < f.wage) return `You need ${f.wage} b.`;
  p.money -= f.wage;
  n.money += f.wage;
  f.paidUntil = Math.max(f.paidUntil, day(state)) + 7;
  f.morale = Math.min(100, f.morale + 10);
  return `You pay ${n.first} ${f.wage} b for another week.`;
}

export function setOrder(state: GameState, npcId: number, order: Order): void {
  const f = state.player!.followers.find((x) => x.npc === npcId);
  if (f) f.order = order;
}

/** Pay, morale, injuries: once a day. Returns news. */
export function followersDaily(state: GameState, rng: Rng): string[] {
  const p = state.player;
  if (!p) return [];
  const out: string[] = [];
  const d = day(state);
  for (const f of [...p.followers]) {
    const n = npcById(state, f.npc);
    if (!n || n.gone) { p.followers = p.followers.filter((x) => x !== f); continue; }
    if (f.kind === "hired" && d > f.paidUntil) {
      const late = d - f.paidUntil;
      f.morale -= 8;
      if (late === 1) out.push(`${n.first}'s wages are due (${f.wage} b).`);
      if (late >= 7 || f.morale <= 10) {
        p.followers = p.followers.filter((x) => x !== f);
        changeCloseness(n, -10);
        n.player.memories.push("You didn't pay what you owed");
        if ((n.personality === "greedy" || n.personality === "cunning" || n.personality === "ruthless") && rng.chance(0.5) && p.money > 5) {
          const take = Math.floor(p.money * 0.25);
          p.money -= take;
          out.push(`${n.first} quit over the unpaid wages, and ${take} b went missing from your things the same day.`);
        } else out.push(`${n.first} quit: you didn't pay.`);
        continue;
      }
    }
    if (f.kind === "friend") f.morale = Math.max(0, Math.min(100, f.morale + (n.player.closeness >= 55 ? 1 : -3)));
    if (f.morale <= 10) { p.followers = p.followers.filter((x) => x !== f); out.push(`${n.first} has had enough. They won't come out with you any more.`); }
  }
  return out;
}

// ---------- In fights ----------
/** Followers who are out on the island with you join real fights (not spars). */
export function alliesFor(state: GameState): Ally[] {
  const p = state.player!;
  if (!p.map && !state.sea?.heist) return [];
  return p.followers
    .map((f) => ({ f, n: npcById(state, f.npc) }))
    .filter((x): x is { f: Follower; n: Npc } => !!x.n && canCome(x.n) && x.f.order !== "back")
    .map(({ f, n }) => {
      const s = npcFoe(n);
      return { npc: n.id, name: n.first, hp: s.maxHp, maxHp: s.maxHp, att: s.att, def: s.def, power: s.power * 1.6, order: f.order, out: null, dealt: 0 };
    });
}

/** Your people act: each swings at someone (guards stay close and help your defence instead). */
export function alliesTurn(f: FightState, rng: Rng): void {
  for (const a of f.allies ?? []) {
    if (a.out) continue;
    const targets = f.foes.map((x, i) => (x.out ? -1 : i)).filter((i) => i >= 0);
    if (!targets.length) return;
    const ti = rng.pick(targets);
    const foe = f.foes[ti]!;
    const def = CREATURES[foe.creature] as CreatureDef;
    const att = a.att * (a.order === "guard" ? 0.8 : 1);
    const chance = Math.max(0.05, Math.min(0.95, 0.55 + (att - (foe.def ?? def.def)) / 100));
    if (!rng.chance(chance)) { f.log.push(`${a.name} swings at the ${foe.name.toLowerCase()} and misses.`); continue; }
    const dmg = Math.max(0.5, a.power * (0.8 + rng.next() * 0.4) * 2.2 - def.armour);
    foe.hp -= dmg;
    a.dealt += dmg;
    f.log.push(`${a.name} hits the ${foe.name.toLowerCase()}: ${dmg.toFixed(0)} damage.`);
    if (foe.hp <= 0 && !foe.out) { foe.out = def.human && rng.chance(0.6) ? "ko" : "dead"; f.log.push(`The ${foe.name.toLowerCase()} goes down.`); }
  }
}

/** Does this enemy go for one of your people instead of you? Returns the ally, if so. */
export function pickAllyTarget(f: FightState, rng: Rng): Ally | null {
  const up = (f.allies ?? []).filter((a) => !a.out);
  for (const a of up) if (rng.chance(a.order === "guard" ? 0.45 : 0.3)) return a;
  return null;
}

/** An enemy attacks one of your people. */
export function hitAlly(f: FightState, a: Ally, foeName: string, atkName: string, power: number, acc: number, rng: Rng): void {
  const chance = Math.max(0.05, Math.min(0.95, 0.5 + (acc - a.def) / 100));
  if (!rng.chance(chance)) { f.log.push(`The ${foeName.toLowerCase()} goes for ${a.name}, who dodges.`); return; }
  const dmg = Math.max(0.5, power * (0.8 + rng.next() * 0.4));
  a.hp -= dmg;
  f.log.push(`The ${foeName.toLowerCase()} turns on ${a.name} (${atkName.replace(/^uses /, "")}): ${dmg.toFixed(0)} damage.`);
  if (a.hp <= 0) { a.out = "down"; f.log.push(`${a.name} is down!`); }
}

/** Guards make you harder to hit. */
export function guardBonus(f: FightState): number {
  return (f.allies ?? []).filter((a) => !a.out && a.order === "guard").length * 6;
}

/** After the fight: wounds, deaths, growth, memories. */
export function alliesAfter(state: GameState, f: FightState, rng: Rng, lost: boolean): string[] {
  const p = state.player!;
  const out: string[] = [];
  for (const a of f.allies ?? []) {
    const n = npcById(state, a.npc);
    if (!n) continue;
    const fol = p.followers.find((x) => x.npc === a.npc);
    if (a.out === "down") {
      const lethal = !lost ? 0.05 : 0.25;
      if (rng.chance(lethal)) {
        n.gone = { day: day(state), why: "died fighting beside you" };
        p.followers = p.followers.filter((x) => x.npc !== a.npc);
        p.needs.stress = Math.min(100, p.needs.stress + 35);
        remember(p, `${n.first} ${n.family} died fighting beside you`);
        for (const other of living(state)) if (other.household === n.household) changeCloseness(other, -25);
        out.push(`${n.first} doesn't get up. ${n.first} ${n.family} is dead.`);
        continue;
      }
      n.injured = Math.max(n.injured, rng.int(4, 14));
      if (fol) fol.morale = Math.max(0, fol.morale - 15);
      out.push(`${n.first} is badly hurt and will need ${n.injured} days to recover.`);
    } else if (a.hp < a.maxHp * 0.6) {
      n.injured = Math.max(n.injured, rng.int(1, 3));
      out.push(`${n.first} took some knocks.`);
    }
    // Fighting together: they grow, and you grow closer.
    if (!lost) {
      n.attributes.toughness += 0.15;
      n.attributes.agility += 0.1;
      n.skills.dodge = (n.skills.dodge ?? 0) + 0.4;
      changeCloseness(n, 1.5);
      if (fol) fol.morale = Math.min(100, fol.morale + 4);
      if (a.dealt > 0) n.player.memories.push("Fought beside you");
    }
  }
  return out;
}

/** You ran: anyone still fighting is left behind. */
export function leftBehind(state: GameState, f: FightState, rng: Rng): string[] {
  const out: string[] = [];
  for (const a of f.allies ?? []) {
    if (a.out) continue;
    const n = npcById(state, a.npc);
    if (!n) continue;
    a.out = rng.chance(0.7) ? "fled" : "down";
    changeCloseness(n, -6);
    n.player.memories.push("You ran and left me");
    out.push(a.out === "fled" ? `${n.first} gets away too, but won't forget you ran first.` : `${n.first} didn't get away in time.`);
  }
  return out;
}

// ---------- Would they ever sail with you? ----------
const SEA_LINES: Record<Willingness, string> = {
  eager: "\"The sea? I dream about it every night. Name the day.\"",
  open: "\"With the right captain... maybe. If it took me where I want to go.\"",
  indifferent: "\"I've got my life here. It'd take a lot to make me leave.\"",
  unwilling: "\"Pirates? No. I'll help you how I can, but not that.\"",
  never: "\"Don't even joke about that. People like that should hang.\"",
};

export function askAboutSea(_state: GameState, n: Npc): string {
  if (n.player.closeness < 25) return "\"Why do you want to know?\" They change the subject.";
  n.player.knowsSea = true;
  return SEA_LINES[n.willingness];
}

export function seaHint(n: Npc): string | null {
  return n.player.knowsSea ? { eager: "dreams of the sea", open: "might sail with the right captain", indifferent: "settled here", unwilling: "won't be a pirate", never: "hates pirates" }[n.willingness] : null;
}

export type { Player };
