// Moving on the island map (design 11 §1–3): leaving and entering the village, paths,
// speed (terrain, load, night, weather, injuries), seeing and discovering, maps.
import { BASE_KMH, KM_PER_TILE, MAPS, type MapId, SITES, TERRAIN, type TerrainId } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { tideState, toDate } from "../../core/time";
import { addLog } from "../simulation";
import { gearWeight } from "../combat/gear";
import { carryCapacity, carryWeight } from "../player/shop";
import { trainAttribute, trainSkill } from "../player/progress";
import type { Player } from "../player/types";
import { isKnown, reveal, terrainAt } from "./generate";
import type { Island, Site } from "./types";

export function playerTile(state: GameState): { x: number; y: number } {
  const p = state.player!;
  return p.map ? { x: p.map.x, y: p.map.y } : { x: state.island.vx, y: state.island.vy };
}

export function isNight(state: GameState): boolean {
  const h = toDate(state.time).hour;
  return h >= 21 || h < 5;
}

export function isDusk(state: GameState): boolean {
  const h = toDate(state.time).hour;
  return (h >= 18 && h < 21) || (h >= 5 && h < 7);
}

export function shoalsOpen(state: GameState): boolean {
  const t = tideState(state.time, state.village.tideOffset);
  return t === "Low" || t === "Falling";
}

/** Tiles per hour you walk on this terrain. */
export function tilesPerHour(state: GameState, p: Player, terrain: TerrainId): number {
  let kmh = BASE_KMH * (0.85 + p.skills.athletics.level / 250 + p.attributes.endurance.level / 250);
  kmh *= TERRAIN[terrain].speed || 0.01;
  const load = (carryWeight(p) + gearWeight(p)) / carryCapacity(p);
  if (load > 1.2) kmh *= 0.5;
  else if (load > 0.9) kmh *= 0.8;
  if (isNight(state)) kmh *= 0.8;
  const w = state.weather.kind;
  if (w === "Storm") kmh *= 0.6;
  else if (w === "Rain") kmh *= 0.9;
  else if (w === "Fog") kmh *= 0.85;
  const legs = p.health.injuries.filter((i) => (i.part === "leftLeg" || i.part === "rightLeg") && i.severity >= 2).length;
  if (legs) kmh *= legs >= 2 ? 0.35 : 0.65;
  if (p.traits.includes("lightFooted")) kmh *= 1.1;
  return kmh / KM_PER_TILE;
}

/** Your sight radius in tiles. */
export function sightRange(state: GameState, p: Player, x: number, y: number): number {
  let r = 2 + p.attributes.perception.level / 12 + p.skills.tracking.level / 40;
  r *= TERRAIN[terrainAt(state.island, x, y)].sight;
  if (isNight(state)) r *= state.player?.camp?.fire ? 0.6 : 0.45;
  else if (isDusk(state)) r *= 0.8;
  const w = state.weather.kind;
  if (w === "Fog") r *= 0.5;
  else if (w === "Rain" || w === "Storm") r *= 0.75;
  if (p.traits.includes("keenEyes")) r *= 1.15;
  return Math.max(1, r);
}

// ---------- Paths (A* over 8 neighbours, cost = minutes) ----------
/** Sea within 2 tiles of land: where a small boat can go. */
export function coastalWater(is: Island, x: number, y: number): boolean {
  const t = terrainAt(is, x, y);
  if (t === "shoals") return true;
  if (t !== "sea") return false;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= is.w || ny >= is.h) continue;
      const nt = terrainAt(is, nx, ny);
      if (nt !== "sea" && nt !== "shoals") return true;
    }
  return false;
}

/** Tiles an hour on the water: oars for a rowboat, a sail for a sloop. */
export function rowTilesPerHour(state: GameState, p: Player): number {
  const v = state.sea?.vessels.find((x) => x.id === p.map?.afloat);
  let kmh = v?.kind === "rowboat" ? 2.6 + p.skills.sailing.level / 30 + p.attributes.strength.level / 40 : 4 + p.skills.sailing.level / 15;
  if (isNight(state)) kmh *= 0.8;
  const w = state.weather.kind;
  if (w === "Storm") kmh *= 0.5;
  else if (w === "Fog") kmh *= 0.8;
  return kmh / KM_PER_TILE;
}

function stepMinutes(state: GameState, p: Player, is: Island, x: number, y: number, diag: boolean, goal = false): number {
  const t = terrainAt(is, x, y);
  if (p.map?.afloat !== undefined) {
    // On the water: coastal sea and shoals at rowing speed; land only to step ashore at the end.
    if (coastalWater(is, x, y)) return (60 / rowTilesPerHour(state, p)) * (diag ? 1.41 : 1);
    if (t === "sea") return Infinity;
    return goal ? 15 : Infinity;
  }
  if (t === "sea") return Infinity;
  // Unknown ground: you don't know what it is, plan as if it were forest edge.
  const tt = isKnown(is, x, y) ? t : t === "shoals" ? "shoals" : "edge";
  return (60 / tilesPerHour(state, p, tt)) * (diag ? 1.41 : 1);
}

export function findPath(state: GameState, from: { x: number; y: number }, to: { x: number; y: number }): number[] | null {
  const is = state.island;
  const p = state.player!;
  if (terrainAt(is, to.x, to.y) === "sea" && !(p.map?.afloat !== undefined && coastalWater(is, to.x, to.y))) return null;
  const W = is.w;
  const start = from.y * W + from.x, goal = to.y * W + to.x;
  const g = new Map<number, number>([[start, 0]]);
  const came = new Map<number, number>();
  // A binary heap of [f, tile], smallest f first (big islands made the sorted list too slow).
  const open: [number, number][] = [[0, start]];
  const push = (e: [number, number]) => {
    open.push(e);
    let i = open.length - 1;
    while (i > 0) { const pi = (i - 1) >> 1; if (open[pi]![0] <= e[0]) break; open[i] = open[pi]!; i = pi; }
    open[i] = e;
  };
  const pop = (): [number, number] => {
    const top = open[0]!, last = open.pop()!;
    if (open.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        const mv = (k: number) => (k === i ? last[0] : open[k]![0]);
        if (l < open.length && open[l]![0] < mv(m)) m = l;
        if (r < open.length && open[r]![0] < mv(m)) m = r;
        if (m === i) break;
        open[i] = open[m]!;
        i = m;
      }
      open[i] = last;
    }
    return top;
  };
  const h = (k: number) => Math.hypot((k % W) - to.x, Math.floor(k / W) - to.y) * 7;
  const closed = new Set<number>();
  while (open.length) {
    const [, cur] = pop();
    if (cur === goal) break;
    if (closed.has(cur)) continue;
    closed.add(cur);
    const cx = cur % W, cy = Math.floor(cur / W);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= is.h) continue;
        const nk = ny * W + nx;
        const c = stepMinutes(state, p, is, nx, ny, dx !== 0 && dy !== 0, nk === goal);
        if (!Number.isFinite(c)) continue;
        const ng = (g.get(cur) ?? 0) + c;
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng);
          came.set(nk, cur);
          push([ng + h(nk), nk]);
        }
      }
    if (closed.size > Math.max(2500, is.w * is.h)) break;
  }
  if (!came.has(goal) && goal !== start) return null;
  const path: number[] = [];
  for (let k = goal; k !== start; k = came.get(k)!) path.unshift(k);
  return path;
}

export function pathMinutes(state: GameState, path: number[], from: { x: number; y: number }): number {
  const is = state.island;
  let m = 0;
  let px = from.x, py = from.y;
  for (const k of path) {
    const x = k % is.w, y = Math.floor(k / is.w);
    m += stepMinutes(state, state.player!, is, x, y, x !== px && y !== py, k === path[path.length - 1]);
    px = x; py = y;
  }
  return Math.round(m);
}

// ---------- Leaving and entering the village ----------
export function leaveVillage(state: GameState): string {
  const p = state.player!;
  const is = state.island;
  p.map = { x: is.vx, y: is.vy, path: [], progress: 0, careful: false };
  p.camp = null;
  if (p.combat.gear.some((g) => g.id === "waterskin")) p.body.skin = 2;
  return "You walk out past the last houses. The island opens up in front of you.";
}

export function enterVillage(state: GameState): string {
  const p = state.player!;
  p.map = null;
  p.camp = null;
  p.location = "square";
  const found = state.board.contracts.find((c) => c.kind === "find" && c.carrying && c.status === "accepted");
  if (found) {
    found.status = "ready";
    return `You're back in the village. People come running: ${found.posterName} sobs and won't let go of the child. Collect your reward at the notice board.`;
  }
  return "You're back in the village.";
}

export function atVillage(state: GameState): boolean {
  const p = state.player;
  if (!p?.map) return true;
  return terrainAt(state.island, p.map.x, p.map.y) === "village";
}

export function setDestination(state: GameState, x: number, y: number): string {
  const p = state.player!;
  if (!p.map) return "You're in the village.";
  const path = findPath(state, p.map, { x, y });
  if (!path) return p.map.afloat !== undefined ? "You can't row there: too far from shore, or inland." : "You can't get there on foot.";
  p.map.path = path;
  p.map.progress = 0;
  p.camp = null;
  return path.length ? `About ${formatMinutes(pathMinutes(state, path, p.map))} away.` : "You're already there.";
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${Math.max(1, Math.round(m))} min`;
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** Walk for up to `minutes` along the path. Returns minutes actually walked and what happened. */
export function walk(state: GameState, rng: Rng, minutes: number): { walked: number; events: string[]; arrived: boolean } {
  const p = state.player!;
  const is = state.island;
  const events: string[] = [];
  const pos = p.map;
  if (!pos || !pos.path.length) return { walked: 0, events, arrived: true };
  let left = minutes;
  let walked = 0;
  while (left > 0 && pos.path.length) {
    const next = pos.path[0]!;
    const nx = next % is.w, ny = Math.floor(next / is.w);
    const t = terrainAt(is, nx, ny);
    const afloat = pos.afloat !== undefined;
    if (t === "shoals" && !shoalsOpen(state) && !afloat) {
      events.push("The tide is in. The shoals are under water; you can't go on until it falls.");
      pos.path = [];
      break;
    }
    const need = stepMinutes(state, p, is, nx, ny, nx !== pos.x && ny !== pos.y, pos.path.length === 1) * (pos.careful ? 1.5 : 1);
    if (!Number.isFinite(need)) { pos.path = []; break; }
    const use = Math.min(left, need - pos.progress);
    pos.progress += use;
    left -= use;
    walked += use;
    if (pos.progress >= need - 1e-6) {
      const boat = afloat ? state.sea.vessels.find((v) => v.id === pos.afloat) : undefined;
      if (afloat && !coastalWater(is, nx, ny)) {
        // Stepping ashore: the boat is pulled up where the water ends.
        if (boat) { boat.where = "out"; boat.out = { x: pos.x, y: pos.y }; }
        delete pos.afloat;
        events.push(`You run the ${boat?.name ?? "boat"} up on the shore and step out.`);
      }
      pos.x = nx;
      pos.y = ny;
      pos.path.shift();
      pos.progress = 0;
      if (pos.afloat !== undefined && boat) {
        boat.out = { x: nx, y: ny };
        trainSkill(p, "sailing", 0.12, state.time, boat.kind === "rowboat" ? 20 : 35);
        if (state.weather.kind === "Storm" && rng.chance(boat.kind === "rowboat" ? 0.05 : 0.025)) {
          boat.condition = Math.max(1, boat.condition - rng.int(6, 15));
          p.needs.energy = Math.max(0, p.needs.energy - 8);
          events.push(`A wave nearly swamps the ${boat.name}. You bail until your arms burn (condition ${Math.round(boat.condition)}%).`);
        }
      }
      events.push(...arriveAt(state, rng, nx, ny));
      if (t !== "road" && t !== "village" && pos.afloat === undefined) trainSkill(p, "athletics", 0.08, state.time, 15);
    }
  }
  return { walked, events, arrived: pos.path.length === 0 };
}

/** You step onto a tile: you see around you, and may find hidden places. */
export function arriveAt(state: GameState, rng: Rng, x: number, y: number): string[] {
  const p = state.player!;
  const is = state.island;
  const out: string[] = [];
  const r = sightRange(state, p, x, y);
  reveal(is, x, y, Math.min(r, 3.5) * (p.map?.careful ? 1.3 : 1));
  for (const s of is.sites) {
    if (s.known) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    const careful = p.map?.careful ? 2 : 1;
    const chance = d < 0.5 ? 0.9 : d < 1.6 ? (0.15 + p.attributes.perception.level / 150 + p.skills.tracking.level / 150) * careful : 0;
    if (chance > 0 && rng.chance(chance)) {
      discover(state, s);
      out.push(`You found something: ${SITES[s.kind].name}. ${SITES[s.kind].description}`);
      trainAttribute(p, "perception", 0.5, state.time, 30);
    }
  }
  return out;
}

export function discover(state: GameState, s: Site): void {
  s.known = true;
  delete s.believedX;
  delete s.believedY;
  reveal(state.island, s.x, s.y, 1.5);
  addLog(state, "you", `You discovered ${SITES[s.kind as keyof typeof SITES].name.toLowerCase()}.`);
}

export function siteAt(state: GameState, x: number, y: number): Site | undefined {
  return state.island.sites.find((s) => s.known && s.x === x && s.y === y);
}

// ---------- Maps ----------
export function buyMap(state: GameState, rng: Rng, id: MapId): string {
  const p = state.player!;
  const def = MAPS[id];
  if (p.combat.maps.includes(id)) return "You already have this map.";
  if (p.money < def.price) return "You can't afford it.";
  p.money -= def.price;
  state.village.coin += def.price;
  p.combat.maps.push(id);
  const is = state.island;
  const known = is.known.split("");
  let n = 0;
  for (let k = 0; k < is.w * is.h; k++) {
    const t = terrainAt(is, k % is.w, Math.floor(k / is.w));
    if (def.terrain.includes(t) && known[k] !== "1" && rng.chance(def.coverage)) { known[k] = "1"; n++; }
  }
  is.known = known.join("");
  const marked: string[] = [];
  for (const s of is.sites) {
    const chance = def.sites[s.kind];
    if (s.known || !chance || !rng.chance(chance)) continue;
    if (rng.chance(def.wrong)) {
      // Marked in the wrong place: you'll find nothing there.
      s.believedX = Math.max(0, Math.min(is.w - 1, s.x + rng.int(-6, 6)));
      s.believedY = Math.max(0, Math.min(is.h - 1, s.y + rng.int(-5, 5)));
    } else {
      s.known = true;
    }
    marked.push(SITES[s.kind].name.toLowerCase());
  }
  return `You bought the ${def.name.toLowerCase()} for ${def.price} b. It shows ${n} new stretches of land${marked.length ? ` and marks: ${marked.join(", ")}` : ""}.`;
}
