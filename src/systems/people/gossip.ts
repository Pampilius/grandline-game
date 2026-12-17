// Gossip and reputation (design 07 §6). Gossip starts with witnesses, spreads along
// friendships and families each day, heats up as it's retold, and fades. What people hear
// about you changes how they feel about you, depending on their values.
import { GOODS, type GoodId } from "../../data/goods";
import { GOALS, REP_INFO, REP_TAGS, type RepTag, VALUES } from "../../data/people";
import type { Rng } from "../../core/rng";
import { type GameState, GOSSIP_LIMIT } from "../../core/state";
import { toDate } from "../../core/time";
import { fullName } from "./generate";
import type { Gossip, Npc } from "./types";

const TALKATIVE: Record<string, number> = {
  gregarious: 1.7, cheerful: 1.3, cunning: 1.3, greedy: 1.1, vengeful: 1.2, curious: 1.2, proud: 1.1,
  loner: 0.35, timid: 0.6, honest: 0.8, calm: 0.7, brooding: 0.6, cautious: 0.8, suspicious: 0.9,
};

export function living(state: GameState): Npc[] {
  return state.people.npcs.filter((n) => n.alive && !n.gone);
}

export function npcById(state: GameState, id: number): Npc | undefined {
  return state.people.npcs.find((n) => n.id === id);
}

export function addGossip(
  state: GameState,
  g: { about: number; text: string; witnesses: number[]; heat: number; tag?: RepTag; reveals?: Gossip["reveals"] },
): Gossip {
  const pp = state.people;
  const item: Gossip = {
    id: pp.nextGossipId++,
    about: g.about,
    text: g.text,
    knownBy: [...new Set(g.witnesses)],
    heat: g.heat,
    day: toDate(state.time).dayIndex,
    heardByPlayer: false,
    ...(g.tag ? { tag: g.tag } : {}),
    ...(g.reveals ? { reveals: g.reveals } : {}),
  };
  pp.gossip.push(item);
  trimGossip(state);
  return item;
}

function trimGossip(state: GameState): void {
  const pp = state.people;
  if (pp.gossip.length <= GOSSIP_LIMIT) return;
  // Drop the coldest NPC gossip first; gossip about you is kept (one item per tag).
  pp.gossip.sort((a, b) => (a.about === -1 ? 1 : 0) - (b.about === -1 ? 1 : 0) || a.heat - b.heat);
  pp.gossip = pp.gossip.slice(pp.gossip.length - GOSSIP_LIMIT);
}

/** Something you did that people may talk about. Witnesses are the people who saw it. */
export function deed(state: GameState, tag: RepTag, weight: number, witnesses: number[], other?: Npc): void {
  const pp = state.people;
  pp.deeds[tag] = Math.min(100, (pp.deeds[tag] ?? 0) + weight);
  const p = state.player;
  if (!p) return;
  let g = pp.gossip.find((x) => x.about === -1 && x.tag === tag);
  const text = REP_INFO[tag].gossip.replace("{player}", p.name).replace("{other}", other ? other.first : "someone");
  if (!g) g = addGossip(state, { about: -1, tag, text, witnesses: [], heat: 0.3 });
  else if (other) g.text = text;
  g.heat = Math.min(3, g.heat + weight * 0.05);
  for (const w of witnesses) learn(state, g, w);
}

/** Someone hears a piece of gossip. */
function learn(state: GameState, g: Gossip, who: number): boolean {
  if (g.knownBy.includes(who)) return false;
  g.knownBy.push(who);
  const n = npcById(state, who);
  if (!n) return true;
  if (g.about === -1 && g.tag) {
    // How they feel about what they heard depends on their values.
    const v = (VALUES[n.personality]?.[g.tag] ?? 0) + n.minor.reduce((s, m) => s + (VALUES[m]?.[g.tag!] ?? 0) * 0.5, 0);
    if (v !== 0) n.player.closeness = clamp(n.player.closeness + v * 1.5, -100, 100);
  }
  return true;
}

/** Once a day: gossip spreads to friends and family, heats up, and fades. */
export function spreadGossip(state: GameState, rng: Rng): void {
  const pp = state.people;
  const today = toDate(state.time).dayIndex;
  const alive = living(state);
  const people = new Map(alive.map((n) => [n.id, n]));
  const ids = alive.map((n) => n.id);
  for (const g of pp.gossip) {
    if (g.knownBy.length < alive.length) {
      const tellers = g.knownBy.slice();
      for (const id of tellers) {
        const n = people.get(id);
        if (!n || !n.ties.length) continue;
        // Today they bring it up with someone close (or don't).
        const talk = (TALKATIVE[n.personality] ?? 1) * Math.min(1.5, 0.35 + g.heat * 0.35);
        if (!rng.chance(Math.min(0.9, 0.45 * talk))) continue;
        const t = n.ties[Math.floor(rng.next() * n.ties.length)]!;
        if (t.kind !== "rival" && t.id !== g.about && learn(state, g, t.id) && rng.chance(0.08)) g.heat = Math.min(3, g.heat + 0.15); // retold with a twist
        // Overheard at the tavern or the market.
        if (rng.chance(0.05)) learn(state, g, ids[Math.floor(rng.next() * ids.length)]!);
      }
    }
    g.heat = Math.max(0, g.heat - (g.about === -1 ? 0.01 : 0.04));
  }
  pp.gossip = pp.gossip.filter((g) => g.about === -1 || (g.heat > 0.02 && today - g.day < 45));
  // Deeds slowly fade from memory.
  for (const t of REP_TAGS) if (pp.deeds[t]) pp.deeds[t] = Math.max(0, pp.deeds[t]! * 0.995 - 0.01);
}

/** Your reputation: each tag's strength (0–100) = what you did × how far the word spread. */
export function reputation(state: GameState): { tag: RepTag; score: number; known: number }[] {
  const pp = state.people;
  const total = Math.max(1, living(state).length);
  const out: { tag: RepTag; score: number; known: number }[] = [];
  for (const tag of REP_TAGS) {
    const w = pp.deeds[tag] ?? 0;
    if (w <= 0) continue;
    const g = pp.gossip.find((x) => x.about === -1 && x.tag === tag);
    const known = g ? g.knownBy.length / total : 0;
    out.push({ tag, score: Math.round(Math.min(100, w) * Math.sqrt(known)), known });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function hasRep(state: GameState, tag: RepTag, min = 15): boolean {
  return reputation(state).some((r) => r.tag === tag && r.score >= min);
}

/** A rumour someone at this place could tell you (prefers ones you haven't heard). */
export function pickRumour(state: GameState, rng: Rng, tellers: Npc[]): Gossip | null {
  const ids = new Set(tellers.map((n) => n.id));
  const pool = state.people.gossip.filter((g) => !g.heardByPlayer && g.about !== -1 && g.knownBy.some((k) => ids.has(k)));
  if (!pool.length) return null;
  pool.sort((a, b) => b.heat - a.heat);
  return pool[Math.min(pool.length - 1, Math.floor(rng.next() * Math.min(3, pool.length)))] ?? null;
}

/** You hear a rumour: you learn what it reveals. Returns the text to show. */
export function hearRumour(state: GameState, g: Gossip): string {
  g.heardByPlayer = true;
  if (g.reveals) {
    const n = npcById(state, g.reveals.npc);
    if (n && !n.player.known.includes(g.reveals.fact)) n.player.known.push(g.reveals.fact);
  }
  const hot = g.heat > 1.5 ? "Everyone's talking about it: " : "";
  return hot + g.text;
}

/** Facts a person knows about the people close to them. */
export function tasteGossip(state: GameState, rng: Rng, teller: Npc, about: Npc): void {
  const fact = rng.pick(["likes", "dislikes", "goal"] as const);
  const text =
    fact === "likes" ? `${fullName(about)} goes soft for ${goodWord(about.likes[0])}. Everyone knows.`
      : fact === "dislikes" ? `${fullName(about)} can't stand ${goodWord(about.dislikes[0])}.`
        : `${fullName(about)} wants to ${goalWord(about)}. Keeps talking about it.`;
  if (state.people.gossip.some((g) => g.reveals?.npc === about.id && g.reveals.fact === fact)) return;
  addGossip(state, { about: about.id, text, witnesses: [teller.id], heat: 0.6, reveals: { npc: about.id, fact } });
}

function goodWord(g: GoodId | undefined): string {
  return g ? GOODS[g].name.toLowerCase() : "nothing";
}
function goalWord(n: Npc): string {
  return GOALS[n.goal].name.toLowerCase();
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
