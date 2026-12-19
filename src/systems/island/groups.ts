import { shelterAt } from "../building/base";
import { talent } from "../growth/talents";
// Creatures and bandit groups on the island (design 11 §4, 13 §1): spawning within caps,
// moving by behaviour and time of day, noticing you and being noticed.
import { type CreatureDef, type CreatureId, CREATURE_IDS, CREATURES } from "../../data/creatures";
import type { GearId } from "../../data/gear";
import { KM_PER_TILE, TERRAIN, type TerrainId } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { playerTier } from "../people/talk";
import { terrainAt } from "./generate";
import { isNight, playerTile, sightRange } from "./travel";
import type { Group } from "./types";

export function cdef(g: Group | CreatureId): CreatureDef {
  return CREATURES[typeof g === "string" ? g : g.creature] as CreatureDef;
}

export function groupName(g: Group): string {
  const def = cdef(g);
  const n = g.hp.length;
  if (n === 1) return /^[AEIOU]/.test(def.name) ? `an ${def.name.toLowerCase()}` : def.name === "Old One-Tusk" ? def.name : `a ${def.name.toLowerCase()}`;
  return `${n} ${def.plural}`;
}

export function isActive(state: GameState, def: CreatureDef): boolean {
  const h = toDate(state.time).hour;
  switch (def.active) {
    case "day": return h >= 6 && h < 20;
    case "night": return h >= 19 || h < 6;
    case "dusk": return (h >= 4 && h < 10) || (h >= 16 && h < 23);
    default: return true;
  }
}

/** Is this kind of group a danger to you? */
export function hostile(g: Group): boolean {
  const b = cdef(g).behaviour;
  return b === "predator" || b === "robber" || b === "killer" || b === "territorial";
}

function speedTph(def: CreatureDef, t: TerrainId): number {
  const terrain = def.human ? TERRAIN[t].speed : Math.max(0.7, TERRAIN[t].speed);
  return (def.speed / KM_PER_TILE) * (terrain || 0.3);
}

function allowed(def: CreatureDef, t: TerrainId): boolean {
  return (def.terrain[t] ?? 0) > 0 || (def.human && t === "road");
}

// ---------- Spawning ----------
export function spawnGroups(state: GameState, rng: Rng, hours: number): void {
  const is = state.island;
  const season = toDate(state.time).season;
  const you = playerTile(state);
  const feats = state.village.features;
  for (const id of CREATURE_IDS) {
    const def = cdef(id);
    if (def.areas && !def.areas.includes(state.village.area)) continue;
    if (def.home && !is.sites.some((s) => s.kind === def.home)) continue;
    // Bigger islands hold more animals (not quite in proportion: the wild heart grows most).
    let cap = def.cap * (def.season?.[season] ?? 1) * Math.max(1, ((state.island.w * state.island.h) / 1120) * 0.75);
    if (def.home === "banditCamp" && feats.banditStronghold) cap += 1;
    if (!isActive(state, def) && def.active !== "any") cap *= 0.3;
    const have = is.groups.filter((g) => g.creature === id).length;
    if (have >= Math.round(cap) || !rng.chance(Math.min(0.9, 0.25 * hours))) continue;
    const g = makeGroup(state, rng, id, you);
    if (g) is.groups.push(g);
  }
}

export function makeGroup(state: GameState, rng: Rng, id: CreatureId, avoid: { x: number; y: number }, near?: { x: number; y: number; r: number }): Group | null {
  const is = state.island;
  const def = cdef(id);
  const home = def.home ? is.sites.find((s) => s.kind === def.home) : undefined;
  const cands: [number, number, number][] = [];
  for (let y = 0; y < is.h; y++)
    for (let x = 0; x < is.w; x++) {
      const t = terrainAt(is, x, y);
      if (!allowed(def, t)) continue;
      if (near) { if (Math.hypot(x - near.x, y - near.y) > near.r) continue; }
      else {
        if (Math.hypot(x - avoid.x, y - avoid.y) < 5) continue;
        if (Math.hypot(x - is.vx, y - is.vy) < (def.behaviour === "predator" && toDate(state.time).season !== "Winter" ? 6 : 3)) continue;
        if (home && Math.hypot(x - home.x, y - home.y) > 5) continue;
      }
      cands.push([x, y, def.terrain[t] ?? 0.5]);
    }
  if (!cands.length) return null;
  const total = cands.reduce((s, c) => s + c[2], 0);
  let r = rng.next() * total;
  let pick = cands[0]!;
  for (const c of cands) { r -= c[2]; if (r <= 0) { pick = c; break; } }
  const n = rng.int(def.group[0], def.group[1]) + (def.home === "banditCamp" && state.village.features.banditStronghold ? 1 : 0);
  const weapons: (GearId | null)[] = [];
  const hp: number[] = [];
  for (let i = 0; i < n; i++) {
    hp.push(Math.round(def.hp * (0.85 + rng.next() * 0.3)));
    weapons.push(def.weapons ? rng.pick(def.weapons) : null);
  }
  return {
    id: is.nextId++, creature: id, hp, weapons, x: pick[0] + 0.5, y: pick[1] + 0.5, tx: pick[0] + 0.5, ty: pick[1] + 0.5,
    state: "wander", home: home?.id ?? null, seen: false, aware: false, born: toDate(state.time).dayIndex,
  };
}

// ---------- Moving and noticing ----------
export interface GroupEvents {
  spotted: Group[];
  contact: Group | null;
  messages: string[];
}

/** One step (minutes) of every group's life. */
export function moveGroups(state: GameState, rng: Rng, minutes: number, youMoving: boolean): GroupEvents {
  const is = state.island;
  const p = state.player!;
  const you = playerTile(state);
  const yx = you.x + 0.5, yy = you.y + 0.5;
  const out: GroupEvents = { spotted: [], contact: null, messages: [] };
  const sight = sightRange(state, p, you.x, you.y);
  const night = isNight(state);
  const fire = p.camp?.fire ?? false;
  const stealthy = 1 - Math.min(0.6, p.skills.stealth.level / 150 + TERRAIN[terrainAt(is, you.x, you.y)].cover * 0.35) * (youMoving ? 0.6 : 1);
  // A party is a harder target: each follower out here counts for half a tier.
  const myTier = playerTier(p) + p.followers.filter((fl) => { const n = state.people.npcs.find((x) => x.id === fl.npc); return n && !n.gone && n.injured <= 0 && n.sick <= 0 && fl.order !== "back"; }).length * 0.5;
  const shelter = shelterAt(state);
  for (const g of is.groups) {
    const def = cdef(g);
    const d = Math.hypot(g.x - yx, g.y - yy);
    const active = isActive(state, def);
    // Do they notice you?
    let gs = def.sight * (night ? (def.active === "night" ? 1.2 : 0.6) : 1) * stealthy;
    if (fire && night && def.human) gs *= 2.2;
    if (night) gs *= 1 - talent(p, "nightOwl") * 0.15;
    if (shelter > 0) gs *= 1 - shelter * (def.human ? 0.7 : 0.9);
    if (!g.aware && d <= gs && (active || d < 1.5)) {
      g.aware = true;
      g.state = reaction(g, def, d, myTier, active, fire && night);
    }
    if (g.aware && d > gs * 2.5 && g.state !== "home") { g.aware = false; g.state = "wander"; }
    // Do you notice them?
    const visible = d <= sight * (1 + (g.hp.length - 1) * 0.12) * (def.tier >= 4 ? 1.2 : 1);
    if (visible && !g.seen) { g.seen = true; out.spotted.push(g); }
    if (!visible) g.seen = false;
    // Move.
    const px = g.x, py = g.y;
    const here = terrainAt(is, Math.floor(g.x), Math.floor(g.y));
    const tph = speedTph(def, here) * (minutes / 60);
    if (g.state === "hunt") {
      // Animals won't come into a fire's light.
      if (fire && night && !def.human && !def.fearless && d < 2) step(g, yx, yy, -tph * 0.2);
      else step(g, yx, yy, tph);
    } else if (g.state === "flee") {
      step(g, yx, yy, -tph);
      if (d > sight * 2 + 2) { g.state = "wander"; g.aware = false; }
    } else if (g.state === "wander" && (active || rng.chance(0.2))) {
      if (Math.hypot(g.tx - g.x, g.ty - g.y) < 0.3) pickTarget(state, rng, g, def);
      step(g, g.tx, g.ty, tph * 0.35);
    }
    g.x = Math.max(0, Math.min(is.w - 0.01, g.x));
    g.y = Math.max(0, Math.min(is.h - 0.01, g.y));
    // Nothing from the wilds walks into the village (or into the sea).
    const nt = terrainAt(is, Math.floor(g.x), Math.floor(g.y));
    if (nt === "village" || nt === "sea" || Math.hypot(g.x - (is.vx + 0.5), g.y - (is.vy + 0.5)) < 1.6) { g.x = px; g.y = py; if (g.state === "hunt") { g.state = "wander"; g.aware = false; } }
    const nd = Math.hypot(g.x - yx, g.y - yy);
    if (!out.contact && g.state === "hunt" && nd < 0.6) out.contact = g;
  }
  // Groups far away and out of sight fade out (they went elsewhere).
  is.groups = is.groups.filter((g) => g.contract !== undefined || (g.loot?.length ?? 0) > 0 || g.seen || g.state === "hunt" || Math.hypot(g.x - yx, g.y - yy) < 12 || !rng.chance(0.02 * (minutes / 15)));
  return out;
}

function reaction(g: Group, def: CreatureDef, d: number, myTier: number, active: boolean, fire: boolean): Group["state"] {
  switch (def.behaviour) {
    case "flee": return "flee";
    case "defend": return "rest";
    case "territorial": return d < 1.6 ? "hunt" : "wander";
    case "predator": {
      if (!active) return d < 1 ? "hunt" : "rest";
      if (fire) return "wander";
      // Packs pick on the weak: they won't stalk someone much stronger.
      return myTier <= def.tier + (g.hp.length >= 3 ? 1 : 0) ? "hunt" : "flee";
    }
    case "robber": return myTier <= def.tier + 1 ? "hunt" : "wander";
    case "killer": return "hunt";
  }
}

function step(g: Group, tx: number, ty: number, dist: number): void {
  const dx = tx - g.x, dy = ty - g.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const m = dist >= 0 ? Math.min(dist, d) : dist;
  g.x += (dx / d) * m;
  g.y += (dy / d) * m;
}

function pickTarget(state: GameState, rng: Rng, g: Group, def: CreatureDef): void {
  const is = state.island;
  const home = g.home !== null ? is.sites.find((s) => s.id === g.home) : undefined;
  const cx = home ? home.x : g.x, cy = home ? home.y : g.y;
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(cx + rng.int(-4, 4)), y = Math.floor(cy + rng.int(-4, 4));
    if (x < 0 || y < 0 || x >= is.w || y >= is.h) continue;
    if (!allowed(def, terrainAt(is, x, y))) continue;
    g.tx = x + 0.5;
    g.ty = y + 0.5;
    return;
  }
}

export function groupAt(state: GameState, id: number): Group | undefined {
  return state.island.groups.find((g) => g.id === id);
}

export function removeGroup(state: GameState, id: number): void {
  state.island.groups = state.island.groups.filter((g) => g.id !== id);
}

/** Rough direction words from you to a group. */
export function direction(state: GameState, g: Group): string {
  const you = playerTile(state);
  const dx = g.x - (you.x + 0.5), dy = g.y - (you.y + 0.5);
  const d = Math.hypot(dx, dy);
  if (d < 0.8) return "right here";
  const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const dirs = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"];
  const i = Math.round(((a + 360) % 360) / 45) % 8;
  return `${dirs[i]}, about ${d < 1.5 ? "a tile" : `${Math.round(d)} tiles`} away`;
}
