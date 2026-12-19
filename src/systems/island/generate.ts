// Island generation (design 02 §5, 11 §1): a coastal-forest island around the village, from
// its own RNG stream so the village and people stay the same for a seed.
import { bandOf, SITES, type SiteKind, TERRAIN, TERRAIN_BY_CODE, type TerrainId } from "../../data/terrain";
import { createRng, type Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import type { Island, Site } from "./types";

export const ISLAND_W = 40;
export const ISLAND_H = 28;

export function terrainAt(is: Island, x: number, y: number): TerrainId {
  if (x < 0 || y < 0 || x >= is.w || y >= is.h) return "sea";
  return TERRAIN_BY_CODE[is.tiles[y * is.w + x] ?? "~"] ?? "sea";
}

export function isKnown(is: Island, x: number, y: number): boolean {
  return is.known[y * is.w + x] === "1";
}

export function reveal(is: Island, x: number, y: number, r: number): number {
  const arr = is.known.split("");
  let n = 0;
  for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++)
    for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
      if (i < 0 || j < 0 || i >= is.w || j >= is.h) continue;
      if ((i - x) ** 2 + (j - y) ** 2 > r * r) continue;
      const k = j * is.w + i;
      if (arr[k] !== "1") { arr[k] = "1"; n++; }
    }
  if (n) is.known = arr.join("");
  return n;
}

function valueNoise(rng: Rng, w: number, h: number, cell: number): (x: number, y: number) => number {
  const gw = Math.ceil(w / cell) + 2;
  const gh = Math.ceil(h / cell) + 2;
  const g: number[] = [];
  for (let i = 0; i < gw * gh; i++) g.push(rng.next());
  const at = (i: number, j: number) => g[j * gw + i] ?? 0;
  return (x, y) => {
    const fx = x / cell, fy = y / cell;
    const i = Math.floor(fx), j = Math.floor(fy);
    const tx = fx - i, ty = fy - j;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(i, j) * (1 - sx) + at(i + 1, j) * sx;
    const b = at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx;
    return a * (1 - sy) + b * sy;
  };
}

/** Island sizes (Milestone 9): small, medium, large. Bigger villages tend to sit on bigger islands. */
export const ISLAND_SIZES = { small: [52, 36], medium: [64, 44], large: [80, 56] } as const;

function islandSize(state: GameState, rng: Rng): readonly [number, number] {
  const lvl = state.village.level;
  const r = rng.next();
  const large = 0.1 + lvl * 0.08, small = Math.max(0.1, 0.45 - lvl * 0.08);
  return r < small ? ISLAND_SIZES.small : r < 1 - large ? ISLAND_SIZES.medium : ISLAND_SIZES.large;
}

export function generateIsland(state: GameState): Island {
  const rng = createRng((state.seed ^ 0x15_1a_9d) >>> 0);
  const [W, H] = islandSize(state, rng);
  /** Distances that were tuned for the old 40-wide island grow with the island. */
  const S = W / ISLAND_W;
  const n1 = valueNoise(rng, W, H, 7);
  const n2 = valueNoise(rng, W, H, 3);
  const t: TerrainId[] = new Array(W * H).fill("sea");
  const idx = (x: number, y: number) => y * W + x;
  // 1. Land: a noisy ellipse.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - W / 2 + 0.5) / (W * 0.46), dy = (y - H / 2 + 0.5) / (H * 0.44);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.84 + (n1(x, y) - 0.5) * 0.3 + (n2(x, y) - 0.5) * 0.1) t[idx(x, y)] = "farmland";
    }
  // Keep only the biggest landmass.
  keepLargest(t, W, H);
  // 2. Distance from the sea.
  const dist = coastDistance(t, W, H);
  // 3. The village on the south coast.
  let vx = Math.floor(W / 2), vy = 0;
  {
    const cands: [number, number][] = [];
    for (let x = Math.floor(W * 0.3); x < W * 0.7; x++)
      for (let y = H - 1; y > H / 2; y--) if (t[idx(x, y)] !== "sea" && dist[idx(x, y)] === 1) { cands.push([x, y]); break; }
    if (cands.length) [vx, vy] = rng.pick(cands);
  }
  // 4. Cliffs on the far side of the coast, beaches elsewhere.
  const cliffAngle = -Math.PI / 2 + (rng.next() - 0.5) * 1.6; // roughly north
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = idx(x, y);
      if (t[k] === "sea") continue;
      const a = Math.atan2(y - H / 2, x - W / 2);
      const nearCliffSide = Math.abs(angleDiff(a, cliffAngle)) < 0.75;
      if (dist[k] === 1) t[k] = nearCliffSide ? "cliffs" : "beach";
      else if (dist[k] === 2 && nearCliffSide && rng.chance(0.4)) t[k] = "cliffs";
    }
  // 5. Interior: fields near the village, then the middle ground, then the wild heart of the island.
  const area = state.village.area;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = idx(x, y);
      if (t[k] !== "farmland") continue;
      const dv = Math.hypot(x - vx, y - vy);
      const n = n2(x, y);
      const far = (dist[k] ?? 0) >= 4 && dv > 10 * S && n1(x, y) > 0.42;
      if (area === "mountainHighland") {
        // Terraces by the village; pines and foothills up the slopes; bare peaks at the top.
        if (dv < 6 + n * 2.5) t[k] = "terraces";
        else if ((dist[k] ?? 0) >= 4 && n1(x, y) > 0.5) t[k] = "peaks";
        else t[k] = n > 0.58 ? "foothills" : "pines";
      } else if (area === "desertSteppe") {
        // A green oasis by the village; steppe; badlands and dunes in the heart.
        if (dv < 4.5 + n * 2) t[k] = "oasis";
        else if (far || (dist[k] ?? 0) >= 5) t[k] = n > 0.55 ? "badlands" : "dunes";
        else t[k] = "steppe";
      } else {
        if (dv < 6.5 + n * 3) t[k] = "farmland";
        else if (far) t[k] = "deep";
        else t[k] = "edge";
      }
    }
  // A river gorge runs from the mountain's heart to the sea; the desert has salt flats on one shore.
  if (area === "mountainHighland") {
    let gx = Math.floor(W / 2 + (rng.next() - 0.5) * 6), gy = Math.floor(H / 2 + (rng.next() - 0.5) * 4);
    const dir = rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < 40 * S; i++) {
      const k = idx(clampI(gx, W), clampI(gy, H));
      if (t[k] === "sea" || t[k] === "beach" || t[k] === "cliffs") break;
      if (Math.hypot(gx - vx, gy - vy) > 3) t[k] = "gorge";
      if (rng.chance(0.6)) gx += dir; else gy += rng.chance(0.5) ? 1 : -1;
    }
  }
  if (area === "desertSteppe") {
    const saltAngle = Math.PI / 2 + (rng.next() - 0.5) * 1.4;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = idx(x, y);
        if (t[k] !== "beach" && !(dist[k] === 2 && t[k] !== "sea" && t[k] !== "cliffs")) continue;
        if (Math.hypot(x - vx, y - vy) < 6) continue;
        const a = Math.atan2(y - H / 2, x - W / 2);
        if (Math.abs(angleDiff(a, saltAngle)) < 0.9 && (dist[k] ?? 0) <= 2) t[k] = "saltflats";
      }
  }
  // 6. Shoals: sea next to the cliffs.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = idx(x, y);
      if (t[k] !== "sea") continue;
      let nearCliff = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (t[idx(clampI(x + dx, W), clampI(y + dy, H))] === "cliffs") nearCliff = true;
      if (nearCliff && rng.chance(0.55)) t[k] = "shoals";
    }
  // 7. Village tiles.
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]] as const) {
    const x = vx + dx, y = vy + dy;
    if (x >= 0 && y >= 0 && x < W && y < H && t[idx(x, y)] !== "sea") t[idx(x, y)] = "village";
  }
  const is: Island = { w: W, h: H, tiles: t.map((x) => TERRAIN[x].code).join(""), known: "0".repeat(W * H), vx, vy, sites: [], groups: [], nextId: 1, lastStorm: -99 };
  // 8. Sites.
  const place = (kind: SiteKind, minDist0: number, maxDist0 = 99): Site | null => {
    const def = SITES[kind];
    const minDist = minDist0 * S, maxDist = maxDist0 * S;
    const cands: [number, number][] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!def.terrain.includes(terrainAt(is, x, y))) continue;
        const d = Math.hypot(x - vx, y - vy);
        if (d < minDist || d > maxDist) continue;
        if (is.sites.some((s) => Math.hypot(s.x - x, s.y - y) < 3)) continue;
        cands.push([x, y]);
      }
    if (!cands.length) return null;
    const [x, y] = rng.pick(cands);
    const s: Site = { id: is.nextId++, kind, x, y, known: def.known };
    is.sites.push(s);
    return s;
  };
  place("tidePools", 3, 10);
  place("tidePools", 8);
  const clearing = place("clearing", 5, 11);
  place("herbGlade", 9);
  if (area !== "desertSteppe") place("beeTrees", 6);
  if (area === "coastalForest" && rng.chance(0.6)) place("beeTrees", 8);
  if (area !== "desertSteppe") place("wolfDen", 12);
  place("bearCave", 11);
  place("banditCamp", 11);
  if (area === "mountainHighland") {
    place("waterfall", 5);
    place("quarry", 4, 12);
    place("oldMine", 8);
    place("eagleNest", 10);
  }
  if (area === "desertSteppe") {
    place("forgottenWell", 8);
    if (rng.chance(0.7)) place("forgottenWell", 12);
    place("ruins", 10);
    place("hyenaDen", 10);
  }
  place("smugglerCove", 9);
  place("seaCave", 5);
  if (rng.chance(0.5)) place("seaCave", 8);
  place("wreck", 4);
  if (rng.chance(0.5)) place("wreck", 6);
  if (rng.chance(0.6)) place("hermitHut", 10);
  if (state.village.features.legendaryBeast) place("beastLair", 12);
  // More island, more to find.
  const extra = Math.round((W * H) / (ISLAND_W * ISLAND_H)) - 1;
  for (let i = 0; i < extra; i++) {
    place("tidePools", 10);
    place("herbGlade", 9);
    place("clearing", 8);
    if (area !== "desertSteppe") place("beeTrees", 8);
    if (rng.chance(0.6)) place("wreck", 8);
    if (rng.chance(0.4)) place("seaCave", 8);
    if (area === "mountainHighland" && rng.chance(0.5)) place("oldMine", 9);
    if (area === "desertSteppe" && rng.chance(0.6)) place("forgottenWell", 10);
    if (rng.chance(0.4)) place("hermitHut", 10);
  }
  // 9. A road from the village to the clearing (or inland).
  const end = clearing ?? { x: vx, y: Math.max(0, vy - 8) };
  road(is, vx, vy - 1, end.x, end.y);
  // 10. What a village kid knows: the village, the fields, the road and the nearby shore.
  reveal(is, vx, vy, 5);
  const known = is.known.split("");
  for (let k = 0; k < W * H; k++) {
    const tt = TERRAIN_BY_CODE[is.tiles[k]!];
    if (tt && (bandOf(tt) === "farmland" || tt === "road" || tt === "village")) known[k] = "1";
  }
  is.known = known.join("");
  for (const s of is.sites) if (s.known) reveal(is, s.x, s.y, 1.5);
  return is;
}

function road(is: Island, x0: number, y0: number, x1: number, y1: number): void {
  let x = x0, y = y0;
  const arr = is.tiles.split("");
  for (let i = 0; i < 4 * (is.w + is.h) && (x !== x1 || y !== y1); i++) {
    if (Math.abs(x1 - x) > Math.abs(y1 - y)) x += Math.sign(x1 - x);
    else y += Math.sign(y1 - y);
    const k = y * is.w + x;
    const tt = TERRAIN_BY_CODE[arr[k]!];
    if (tt && ["farmland", "edge", "deep"].includes(bandOf(tt)) && tt !== "gorge") arr[k] = TERRAIN.road.code;
  }
  is.tiles = arr.join("");
}

function clampI(v: number, n: number): number {
  return Math.max(0, Math.min(n - 1, v));
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function keepLargest(t: TerrainId[], W: number, H: number): void {
  const comp = new Array(W * H).fill(-1);
  const sizes: number[] = [];
  for (let k = 0; k < W * H; k++) {
    if (t[k] === "sea" || comp[k] !== -1) continue;
    const id = sizes.length;
    let size = 0;
    const q = [k];
    comp[k] = id;
    while (q.length) {
      const c = q.pop()!;
      size++;
      const x = c % W, y = Math.floor(c / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nk = ny * W + nx;
        if (t[nk] !== "sea" && comp[nk] === -1) { comp[nk] = id; q.push(nk); }
      }
    }
    sizes.push(size);
  }
  const best = sizes.indexOf(Math.max(...sizes));
  for (let k = 0; k < W * H; k++) if (t[k] !== "sea" && comp[k] !== best) t[k] = "sea";
}

function coastDistance(t: TerrainId[], W: number, H: number): number[] {
  const d = new Array(W * H).fill(Infinity);
  const q: number[] = [];
  for (let k = 0; k < W * H; k++) if (t[k] === "sea") { d[k] = 0; q.push(k); }
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi]!;
    const x = c % W, y = Math.floor(c / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx;
      if (d[nk] > d[c] + 1) { d[nk] = d[c] + 1; q.push(nk); }
    }
  }
  // Edges of the grid count as sea.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = Math.min(d[y * W + x], x + 1, y + 1, W - x, H - y);
  return d;
}

/** Island for saves made before Milestone 4. */
export function emptyIsland(): Island {
  return { w: 0, h: 0, tiles: "", known: "", vx: 0, vy: 0, sites: [], groups: [], nextId: 1, lastStorm: -99 };
}
