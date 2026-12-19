// The island chart (Milestone 9): drawn on a canvas so big islands stay fast. Terrain is painted once
// into a cached bitmap in chart colours (parchment land, blue-grey sea, an inked coastline, hatched
// "unexplored" parchment); markers are drawn on top every frame. Zoom with the wheel or the buttons,
// drag to pan, click to walk (or to pick out a group you can see).
import type { GameState } from "../core/state";
import { SITES, TERRAIN, type TerrainId } from "../data/terrain";
import { hostile } from "../systems/island/groups";
import { isKnown, terrainAt } from "../systems/island/generate";
import { playerTile, shoalsOpen } from "../systems/island/travel";

const INK = "#2a1f16";
const BASE = 16; // px per tile in the cached bitmap

interface View { zoom: number; ox: number; oy: number; key: string }
let view: View | null = null;
let cache: { key: string; canvas: HTMLCanvasElement } | null = null;
let drag: { x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
let selected: number | null = null;

export function chartSelectedGroup(): number | null { return selected; }
export function chartSelectGroup(id: number | null): void { selected = id; }

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function chartColour(t: TerrainId): string {
  return tileColour(t);
}

function tileColour(t: TerrainId): string {
  if (t === "sea") return "#b9c7c4";
  if (t === "shoals") return "#9fb7ae";
  return mix(TERRAIN[t].colour, "#efe2c2", 0.42);
}

/** The terrain bitmap: only redrawn when what you know of the island changes, or the tide turns. */
function terrainBitmap(state: GameState): HTMLCanvasElement {
  const is = state.island;
  const open = shoalsOpen(state);
  const key = `${state.seed}:${is.w}x${is.h}:${is.known.length}:${hashKnown(is.known)}:${open}`;
  if (cache?.key === key) return cache.canvas;
  const c = document.createElement("canvas");
  c.width = is.w * BASE;
  c.height = is.h * BASE;
  const g = c.getContext("2d")!;
  g.fillStyle = "#efe2c2";
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < is.h; y++)
    for (let x = 0; x < is.w; x++) {
      const t = terrainAt(is, x, y);
      const known = t === "sea" || isKnown(is, x, y);
      g.fillStyle = known ? tileColour(t) : "#e6d6b2";
      g.fillRect(x * BASE, y * BASE, BASE, BASE);
      if (!known) {
        g.strokeStyle = "#c9b38a";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x * BASE, (y + 1) * BASE);
        g.lineTo((x + 1) * BASE, y * BASE);
        g.stroke();
      } else if (t === "sea" && (x * 7 + y * 13) % 9 === 0) {
        g.strokeStyle = "#24425b55";
        g.beginPath();
        g.moveTo(x * BASE + 3, y * BASE + 9);
        g.quadraticCurveTo(x * BASE + 6, y * BASE + 6, x * BASE + 9, y * BASE + 9);
        g.quadraticCurveTo(x * BASE + 12, y * BASE + 12, x * BASE + 14, y * BASE + 9);
        g.stroke();
      } else if (t === "shoals") {
        g.fillStyle = open ? "#7a8a7a" : "#5a7a8a88";
        for (const [dx, dy] of [[4, 5], [11, 9], [6, 12]]) g.fillRect(x * BASE + dx!, y * BASE + dy!, 2, 2);
      } else if (TERRAIN[t].band === "deep" || t === "pines" || t === "edge") {
        // Little tree marks for woods.
        g.strokeStyle = "#2a1f1655";
        g.beginPath();
        const cx = x * BASE + 8, cy = y * BASE + 9;
        g.moveTo(cx - 3, cy + 3); g.lineTo(cx, cy - 4); g.lineTo(cx + 3, cy + 3);
        g.stroke();
      } else if (t === "peaks" || t === "foothills" || t === "cliffs") {
        g.strokeStyle = "#2a1f1666";
        g.beginPath();
        const cx = x * BASE + 8, cy = y * BASE + 10;
        g.moveTo(cx - 5, cy + 2); g.lineTo(cx - 1, cy - 4); g.lineTo(cx + 2, cy); g.lineTo(cx + 5, cy + 2);
        g.stroke();
      }
    }
  // The coastline, inked.
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  g.beginPath();
  const sea = (x: number, y: number) => x < 0 || y < 0 || x >= is.w || y >= is.h || terrainAt(is, x, y) === "sea" || terrainAt(is, x, y) === "shoals";
  for (let y = 0; y < is.h; y++)
    for (let x = 0; x < is.w; x++) {
      if (sea(x, y)) continue;
      if (sea(x, y - 1)) { g.moveTo(x * BASE, y * BASE); g.lineTo((x + 1) * BASE, y * BASE); }
      if (sea(x, y + 1)) { g.moveTo(x * BASE, (y + 1) * BASE); g.lineTo((x + 1) * BASE, (y + 1) * BASE); }
      if (sea(x - 1, y)) { g.moveTo(x * BASE, y * BASE); g.lineTo(x * BASE, (y + 1) * BASE); }
      if (sea(x + 1, y)) { g.moveTo((x + 1) * BASE, y * BASE); g.lineTo((x + 1) * BASE, (y + 1) * BASE); }
    }
  g.stroke();
  // A faint chart grid every 5 tiles.
  g.strokeStyle = "#2a1f1614";
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= is.w; x += 5) { g.moveTo(x * BASE, 0); g.lineTo(x * BASE, c.height); }
  for (let y = 0; y <= is.h; y += 5) { g.moveTo(0, y * BASE); g.lineTo(c.width, y * BASE); }
  g.stroke();
  cache = { key, canvas: c };
  return c;
}

function hashKnown(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) if (s.charCodeAt(i) === 49) h = (h * 31 + i) | 0;
  return h;
}

export function islandCanvasHtml(height = 560): string {
  return `<div class="chart-wrap" style="height:${height}px">
    <canvas id="island-canvas"></canvas>
    <div class="chart-tools">
      <button class="mini" data-chart="in" title="Zoom in (wheel)">+</button>
      <button class="mini" data-chart="out" title="Zoom out (wheel)">−</button>
      <button class="mini" data-chart="me" title="Centre on you (F)">◎</button>
      <button class="mini" data-chart="fit" title="Whole island">⤢</button>
    </div>
    <div class="chart-tip" id="chart-tip" hidden></div>
  </div>`;
}

function fitView(state: GameState, w: number, h: number): View {
  const is = state.island;
  const zoom = Math.min(w / is.w, h / is.h);
  return { zoom, ox: (w - is.w * zoom) / 2, oy: (h - is.h * zoom) / 2, key: `${state.seed}:${is.w}` };
}

function clampView(state: GameState, v: View, w: number, h: number): void {
  const is = state.island;
  const min = Math.min(w / is.w, h / is.h) * 0.9;
  v.zoom = Math.max(min, Math.min(48, v.zoom));
  const mw = is.w * v.zoom, mh = is.h * v.zoom;
  v.ox = mw < w ? (w - mw) / 2 : Math.min(40, Math.max(w - mw - 40, v.ox));
  v.oy = mh < h ? (h - mh) / 2 : Math.min(40, Math.max(h - mh - 40, v.oy));
}

/** Centre on you, at a comfortable zoom, the first time; keep the view after that. */
function ensureView(state: GameState, w: number, h: number): View {
  const key = `${state.seed}:${state.island.w}`;
  if (!view || view.key !== key) {
    const fit = fitView(state, w, h);
    view = { ...fit, zoom: Math.max(fit.zoom, 14) };
    centreOn(state, w, h);
  }
  clampView(state, view!, w, h);
  return view!;
}

function centreOn(state: GameState, w: number, h: number): void {
  if (!view) return;
  const you = state.player?.map ? playerTile(state) : { x: state.island.vx, y: state.island.vy };
  view.ox = w / 2 - (you.x + 0.5) * view.zoom;
  view.oy = h / 2 - (you.y + 0.5) * view.zoom;
}

export function drawIsland(state: GameState): void {
  const c = document.getElementById("island-canvas") as HTMLCanvasElement | null;
  if (!c?.parentElement) return;
  const wrap = c.parentElement;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
  }
  const v = ensureView(state, w, h);
  const g = c.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#b9c7c4";
  g.fillRect(0, 0, w, h);
  const is = state.island;
  const bmp = terrainBitmap(state);
  g.imageSmoothingEnabled = v.zoom < BASE;
  g.drawImage(bmp, v.ox, v.oy, is.w * v.zoom, is.h * v.zoom);
  const z = v.zoom;
  const X = (x: number) => v.ox + x * z, Y = (y: number) => v.oy + y * z;
  const p = state.player!;
  // Village.
  g.font = `600 ${Math.max(11, z * 0.8)}px Palatino Linotype, Georgia, serif`;
  g.textAlign = "center";
  const label = (text: string, x: number, y: number, colour = INK) => {
    g.lineWidth = 3; g.strokeStyle = "#efe2c2"; g.strokeText(text, x, y);
    g.fillStyle = colour; g.fillText(text, x, y);
  };
  g.fillStyle = "#8e4a32";
  g.strokeStyle = INK;
  g.lineWidth = 1;
  for (const [dx, dy] of [[-0.6, 0], [0.4, -0.3], [-0.1, -0.7]] as const) {
    const bx = X(is.vx + 0.5 + dx), by = Y(is.vy + 0.5 + dy), s = Math.max(4, z * 0.35);
    g.fillRect(bx - s / 2, by - s / 2, s, s); g.strokeRect(bx - s / 2, by - s / 2, s, s);
  }
  label(state.village.name, X(is.vx + 0.5), Y(is.vy + 1.9));
  // Sites.
  g.font = `${Math.max(12, z * 0.85)}px serif`;
  for (const s of is.sites) {
    const def = SITES[s.kind];
    if (s.known) label(def.icon, X(s.x + 0.5), Y(s.y + 0.8));
    else if (s.believedX !== undefined && s.believedY !== undefined) label("?", X(s.believedX + 0.5), Y(s.believedY + 0.8), "#a8641c");
  }
  if (state.sea?.derelicts) for (const d of state.sea.derelicts) {
    const s = is.sites.find((x) => x.id === d.siteId);
    if (s && d.found) label("⚓", X(s.x + 0.9), Y(s.y + 0.4), "#24425b");
  }
  // Contract marks.
  g.font = `800 ${Math.max(13, z)}px serif`;
  for (const ct of state.board.contracts) {
    if (ct.kind === "find" && ct.status === "accepted" && !ct.carrying && ct.tile) {
      const ox = ((ct.id * 7) % 3) - 1, oy = ((ct.id * 11) % 3) - 1;
      label("!", X(ct.tile.x + ox + 0.5), Y(ct.tile.y + oy + 0.8), "#a8772a");
    }
  }
  // Your bases.
  g.font = `${Math.max(12, z * 0.8)}px serif`;
  for (const b of p.building?.bases ?? []) label(b.structure === "dock" ? "⚓" : b.structure === "cache" ? "▫" : "⌂", X(b.x + 0.5), Y(b.y + 0.8), "#5c3b2a");
  // Boats pulled up on the shore.
  for (const vsl of state.sea?.vessels ?? []) if (vsl.where === "out" && vsl.out && vsl.id !== p.map?.afloat) label("⛵", X(vsl.out.x + 0.5), Y(vsl.out.y + 0.8));
  if (p.camp) label(p.camp.fire ? "🔥" : "⛺", X(p.camp.x + 0.5), Y(p.camp.y + 0.2));
  // Your path.
  if (p.map?.path.length) {
    g.strokeStyle = "#9b2c22";
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(X(p.map.x + 0.5), Y(p.map.y + 0.5));
    for (const k of p.map.path) g.lineTo(X((k % is.w) + 0.5), Y(Math.floor(k / is.w) + 0.5));
    g.stroke();
    g.setLineDash([]);
  }
  // Groups you can see.
  for (const gr of is.groups) {
    if (!gr.seen) continue;
    const danger = hostile(gr) ? (gr.aware && gr.state === "hunt" ? "#d2463c" : "#e98a4f") : "#e9d36a";
    const r = Math.max(6, z * 0.42);
    g.beginPath();
    g.arc(X(gr.x), Y(gr.y), r, 0, Math.PI * 2);
    g.fillStyle = danger;
    g.fill();
    g.lineWidth = selected === gr.id ? 3 : gr.contract !== undefined ? 3 : 1.5;
    g.strokeStyle = gr.contract !== undefined ? "#a8772a" : INK;
    g.stroke();
    g.fillStyle = INK;
    g.font = `700 ${Math.max(10, r)}px sans-serif`;
    g.fillText(String(gr.hp.length), X(gr.x), Y(gr.y) + r * 0.38);
  }
  // You.
  if (p.map) {
    const you = playerTile(state);
    const r = Math.max(6, z * 0.38);
    g.beginPath();
    g.arc(X(you.x + 0.5), Y(you.y + 0.5), r, 0, Math.PI * 2);
    g.fillStyle = "#9b2c22";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "#efe2c2";
    g.stroke();
    if (p.map.afloat !== undefined) { g.font = `${Math.max(12, z * 0.8)}px serif`; label("⛵", X(you.x + 0.5), Y(you.y - 0.4)); }
  }
  // Compass rose and scale.
  g.save();
  g.translate(w - 38, 42);
  g.strokeStyle = INK; g.lineWidth = 1;
  g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.stroke();
  g.fillStyle = INK;
  g.beginPath(); g.moveTo(0, -22); g.lineTo(4, 0); g.lineTo(0, 22); g.lineTo(-4, 0); g.closePath(); g.fill();
  g.fillStyle = "#a8772a";
  g.beginPath(); g.moveTo(-22, 0); g.lineTo(0, 3); g.lineTo(22, 0); g.lineTo(0, -3); g.closePath(); g.fill();
  g.font = "600 11px serif"; g.fillStyle = INK; g.fillText("N", 0, -25);
  g.restore();
  const kmPx = z * 2; // 0.5 km a tile
  g.strokeStyle = INK; g.lineWidth = 2;
  g.beginPath(); g.moveTo(14, h - 16); g.lineTo(14 + kmPx * 2, h - 16); g.stroke();
  g.font = "11px serif"; g.textAlign = "left"; label("2 km", 14, h - 22);
  g.textAlign = "center";
  // Frame.
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
}

export interface ChartHooks {
  /** A click on a tile (when not dragging). */
  tile: (x: number, y: number) => void;
  /** A click on a group you can see. */
  group: (id: number) => void;
}

/** Wire the canvas: wheel zoom, drag to pan, click, hover tips. Call after every render. */
export function wireIslandCanvas(state: GameState, hooks: ChartHooks): void {
  const c = document.getElementById("island-canvas") as HTMLCanvasElement | null;
  if (!c) return;
  drawIsland(state);
  const toTile = (e: MouseEvent) => {
    const r = c.getBoundingClientRect();
    const v = view!;
    return { fx: (e.clientX - r.left - v.ox) / v.zoom, fy: (e.clientY - r.top - v.oy) / v.zoom };
  };
  c.onwheel = (e) => {
    e.preventDefault();
    if (!view) return;
    const r = c.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const f = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    const z0 = view.zoom;
    view.zoom = z0 * f;
    clampView(state, view, c.clientWidth, c.clientHeight);
    const k = view.zoom / z0;
    view.ox = mx - (mx - view.ox) * k;
    view.oy = my - (my - view.oy) * k;
    clampView(state, view, c.clientWidth, c.clientHeight);
    drawIsland(state);
  };
  c.onmousedown = (e) => {
    if (!view || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy, moved: false };
  };
  c.onmousemove = (e) => {
    const tip = document.getElementById("chart-tip");
    if (drag && view) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        view.ox = drag.ox + dx;
        view.oy = drag.oy + dy;
        clampView(state, view, c.clientWidth, c.clientHeight);
        drawIsland(state);
        if (tip) tip.hidden = true;
        return;
      }
    }
    if (!tip || !view) return;
    const { fx, fy } = toTile(e);
    const x = Math.floor(fx), y = Math.floor(fy);
    const is = state.island;
    if (x < 0 || y < 0 || x >= is.w || y >= is.h) { tip.hidden = true; return; }
    const t = terrainAt(is, x, y);
    const known = t === "sea" || isKnown(is, x, y);
    const site = is.sites.find((s) => s.known && s.x === x && s.y === y);
    const grp = is.groups.find((gr) => gr.seen && Math.hypot(gr.x - fx, gr.y - fy) < 0.6);
    tip.textContent = grp ? `${grp.hp.length} × ${grp.creature}${hostile(grp) ? " (dangerous)" : ""}` : known ? `${TERRAIN[t].name}${site ? ` · ${SITES[site.kind].name}` : ""}${TERRAIN[t].danger ? ` · danger ${TERRAIN[t].danger.toLowerCase()}` : ""}` : "Unexplored";
    tip.hidden = false;
    const r = c.getBoundingClientRect();
    tip.style.left = `${e.clientX - r.left + 14}px`;
    tip.style.top = `${e.clientY - r.top + 12}px`;
  };
  c.onmouseleave = () => { const tip = document.getElementById("chart-tip"); if (tip) tip.hidden = true; };
  c.onmouseup = (e) => {
    const d = drag;
    drag = null;
    if (!d || d.moved || !view) return;
    const { fx, fy } = toTile(e);
    const grp = state.island.groups.find((gr) => gr.seen && Math.hypot(gr.x - fx, gr.y - fy) < 0.7);
    if (grp) { selected = grp.id; hooks.group(grp.id); return; }
    const x = Math.floor(fx), y = Math.floor(fy);
    if (x < 0 || y < 0 || x >= state.island.w || y >= state.island.h) return;
    hooks.tile(x, y);
  };
  for (const b of Array.from(document.querySelectorAll<HTMLElement>("[data-chart]"))) {
    b.onclick = () => {
      if (!view) return;
      const w = c.clientWidth, h = c.clientHeight;
      const a = b.dataset.chart;
      if (a === "in" || a === "out") {
        const k = a === "in" ? 1.35 : 1 / 1.35;
        view.zoom *= k;
        view.ox = w / 2 - (w / 2 - view.ox) * k;
        view.oy = h / 2 - (h / 2 - view.oy) * k;
      } else if (a === "me") centreOn(state, w, h);
      else if (a === "fit") { const f = fitView(state, w, h); view.zoom = f.zoom; view.ox = f.ox; view.oy = f.oy; }
      clampView(state, view, w, h);
      drawIsland(state);
    };
  }
}

/** Keep you in view while you walk: nudge the chart if you're near its edge. */
export function followYou(state: GameState): void {
  const c = document.getElementById("island-canvas") as HTMLCanvasElement | null;
  if (!c || !view || !state.player?.map || drag) return;
  const you = playerTile(state);
  const sx = view.ox + (you.x + 0.5) * view.zoom, sy = view.oy + (you.y + 0.5) * view.zoom;
  const w = c.clientWidth, h = c.clientHeight, m = Math.min(90, w / 5);
  if (sx < m || sy < m || sx > w - m || sy > h - m) centreOn(state, w, h);
}

export function centreChart(state: GameState): void {
  const c = document.getElementById("island-canvas") as HTMLCanvasElement | null;
  if (!c) return;
  centreOn(state, c.clientWidth, c.clientHeight);
  drawIsland(state);
}
