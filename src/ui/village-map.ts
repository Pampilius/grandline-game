// The village as a drawn chart (Milestone 9): buildings by district along the shore, roads to the
// square, people as tokens where they are right now. Click a building to walk there; click the gate
// to head out onto the island. The layout is the same every time for the same village.
import type { GameState } from "../core/state";
import { toDate } from "../core/time";
import { DISTRICTS, isOpen, LOCATIONS, type LocationDef, type LocationId } from "../data/locations";
import { ageOf, fullName } from "../systems/people/generate";
import { peopleAt } from "../systems/people/schedule";
import { travelMinutes } from "../systems/player/actions";
import { isMarketDay } from "../systems/simulation";
import { esc } from "./dom";
import { face } from "./portrait";

const INK = "#2a1f16";
const VW = 1000, VH = 560;

/** Where each district's buildings go (x, y in the 1000×560 chart). */
const SLOTS: Record<string, [number, number][]> = {
  "Village Center": [[500, 250], [420, 215], [580, 215], [420, 300], [580, 300], [500, 175], [500, 330], [345, 255], [655, 255], [350, 170], [650, 170], [350, 335], [650, 335], [500, 110]],
  Harbour: [[150, 462], [270, 470], [390, 474], [510, 476], [630, 474], [750, 470], [870, 462], [945, 420], [55, 420]],
  Residential: [[230, 250], [770, 250], [220, 330], [780, 330], [250, 170], [760, 170]],
  Farmland: [[90, 90], [210, 70], [90, 190], [330, 60]],
  Outskirts: [[690, 60], [810, 80], [920, 130], [920, 250], [80, 300], [930, 320]],
};

function rnd(seed: string): () => number {
  let x = 2166136261;
  for (let i = 0; i < seed.length; i++) { x ^= seed.charCodeAt(i); x = Math.imul(x, 16777619); }
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}

export function villageLayout(state: GameState): Map<LocationId, { x: number; y: number }> {
  const r = rnd(`layout:${state.village.name}:${state.seed}`);
  const out = new Map<LocationId, { x: number; y: number }>();
  for (const d of DISTRICTS) {
    const slots = [...(SLOTS[d] ?? [])];
    const locs = state.village.locations.filter((l) => LOCATIONS[l].district === d);
    // The square sits in the middle; the rest fill their district's slots.
    locs.sort((a, b) => (a === "square" ? -1 : b === "square" ? 1 : a === "harbour" ? -1 : b === "harbour" ? 1 : 0));
    locs.forEach((l, i) => {
      const s = slots[i] ?? [100 + r() * 800, 100 + r() * 300];
      out.set(l, { x: s[0] + (r() - 0.5) * 24, y: s[1] + (r() - 0.5) * 16 });
    });
  }
  return out;
}

const ROOFS = ["#8e4a32", "#6a3b2a", "#7a6236", "#5c4a37"];

function icon(loc: LocationId, x: number, y: number, open: boolean, r: () => number): string {
  const roof = ROOFS[Math.floor(r() * ROOFS.length)]!;
  const fill = open ? "#efe2c2" : "#d6c39c";
  const house = (w: number, h: number, rf = roof) => `<rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="${fill}" stroke="${INK}" stroke-width="1.2"/><path d="M${x - w / 2 - 4} ${y - h} L${x} ${y - h - h * 0.7} L${x + w / 2 + 4} ${y - h} Z" fill="${rf}" stroke="${INK}" stroke-width="1.2"/>`;
  switch (loc) {
    case "square": return `<ellipse cx="${x}" cy="${y - 8}" rx="30" ry="14" fill="#d8c8a2" stroke="${INK}" stroke-dasharray="3 2"/><circle cx="${x}" cy="${y - 9}" r="6" fill="#9aa9a9" stroke="${INK}"/>`;
    case "market": return `${[-18, 0, 18].map((d, i) => `<path d="M${x + d - 9} ${y - 12} L${x + d + 9} ${y - 12} L${x + d + 7} ${y - 20} L${x + d - 7} ${y - 20} Z" fill="${["#8e2b20", "#24425b", "#a8772a"][i]}" stroke="${INK}"/><rect x="${x + d - 8}" y="${y - 12}" width="16" height="10" fill="${fill}" stroke="${INK}"/>`).join("")}`;
    case "lighthouse": return `<path d="M${x - 8} ${y} L${x - 5} ${y - 34} L${x + 5} ${y - 34} L${x + 8} ${y} Z" fill="#efe4cc" stroke="${INK}" stroke-width="1.2"/><path d="M${x - 7} ${y - 10} h14 M${x - 6} ${y - 22} h12" stroke="#8e2b20" stroke-width="3"/><rect x="${x - 5}" y="${y - 40}" width="10" height="6" fill="#f3c766" stroke="${INK}"/>`;
    case "mill": return `${house(18, 16)}<g transform="translate(${x} ${y - 26})">${[0, 90, 180, 270].map((a) => `<rect x="-2" y="-18" width="4" height="16" transform="rotate(${a + 25})" fill="#efe4cc" stroke="${INK}" stroke-width=".8"/>`).join("")}</g>`;
    case "farms": return `<path d="M${x - 34} ${y} L${x - 26} ${y - 26} L${x + 34} ${y - 26} L${x + 26} ${y} Z" fill="#c7b46a" stroke="${INK}"/>${[0, 1, 2, 3].map((i) => `<path d="M${x - 30 + i * 4} ${y - 6 - i * 5} H${x + 30 - i * 2}" stroke="#8a7a3a"/>`).join("")}`;
    case "orchard": return [-14, 0, 14].map((d) => `<circle cx="${x + d}" cy="${y - 14}" r="8" fill="#6f8a4a" stroke="${INK}"/><path d="M${x + d} ${y - 6} V${y}" stroke="${INK}"/>`).join("");
    case "woodcutters": return [-12, 2, 14].map((d) => `<path d="M${x + d} ${y} L${x + d - 8} ${y - 8} L${x + d - 3} ${y - 8} L${x + d - 9} ${y - 18} L${x + d - 3} ${y - 18} L${x + d} ${y - 28} L${x + d + 3} ${y - 18} L${x + d + 9} ${y - 18} L${x + d + 3} ${y - 8} L${x + d + 8} ${y - 8} Z" fill="#4f6a40" stroke="${INK}" stroke-width=".8"/>`).join("");
    case "graveyard": return [-14, -4, 6, 16].map((d, i) => `<path d="M${x + d} ${y} V${y - 10 - (i % 2) * 3} q4 -5 8 0 V${y} Z" fill="#c9c2b0" stroke="${INK}"/>`).join("");
    case "mine": return `<path d="M${x - 30} ${y} L${x - 8} ${y - 30} L${x + 6} ${y - 22} L${x + 30} ${y} Z" fill="#9c8a6a" stroke="${INK}"/><path d="M${x - 6} ${y} V${y - 9} Q${x} ${y - 15} ${x + 6} ${y - 9} V${y} Z" fill="${INK}"/>`;
    case "shrine": return `<path d="M${x - 12} ${y} V${y - 22} M${x + 12} ${y} V${y - 22}" stroke="#8e2b20" stroke-width="3.5"/><path d="M${x - 17} ${y - 23} Q${x} ${y - 27} ${x + 17} ${y - 23}" stroke="#8e2b20" stroke-width="4" fill="none"/><path d="M${x - 13} ${y - 16} H${x + 13}" stroke="#8e2b20" stroke-width="2.5"/>`;
    case "harbour": return `<rect x="${x - 34}" y="${y - 4}" width="68" height="8" fill="#8a6a46" stroke="${INK}"/><path d="M${x - 10} ${y + 10} L${x + 14} ${y + 10} L${x + 10} ${y + 16} L${x - 6} ${y + 16} Z" fill="#7a5a3a" stroke="${INK}"/><path d="M${x + 2} ${y + 10} V${y - 8}" stroke="${INK}"/><path d="M${x + 3} ${y - 7} Q${x + 12} ${y + 1} ${x + 3} ${y + 8} Z" fill="#efe4cc" stroke="${INK}" stroke-width=".8"/>`;
    case "shipyard": case "boatShed": return `${house(loc === "shipyard" ? 40 : 28, 16, "#5c4a37")}<path d="M${x - 16} ${y + 6} Q${x} ${y + 14} ${x + 16} ${y + 6}" fill="none" stroke="${INK}" stroke-width="1.3"/>`;
    case "militiaYard": case "dojo": return `${house(26, 16)}<path d="M${x - 24} ${y} H${x + 24}" stroke="${INK}" stroke-dasharray="2 2"/>${[-20, 20].map((d) => `<path d="M${x + d} ${y} V${y - 12} M${x + d - 4} ${y - 9} H${x + d + 4}" stroke="${INK}" stroke-width="1.6"/>`).join("")}`;
    case "mayorsHall": case "bank": case "auctionHouse": return `<rect x="${x - 22}" y="${y - 20}" width="44" height="20" fill="${fill}" stroke="${INK}" stroke-width="1.3"/><path d="M${x - 26} ${y - 20} L${x} ${y - 32} L${x + 26} ${y - 20} Z" fill="#bfae8e" stroke="${INK}" stroke-width="1.3"/>${[-15, -5, 5, 15].map((d) => `<path d="M${x + d} ${y - 18} V${y}" stroke="${INK}" stroke-width="1.6"/>`).join("")}`;
    case "tavern": return `${house(32, 18)}<path d="M${x + 16} ${y - 14} h7" stroke="${INK}"/><rect x="${x + 19}" y="${y - 13}" width="9" height="7" fill="#a8772a" stroke="${INK}" stroke-width=".8"/>`;
    case "warehouses": return `${house(44, 16, "#5c4a37")}<path d="M${x - 22} ${y - 8} H${x + 22}" stroke="${INK}" stroke-width=".6"/>`;
    case "lanes": case "backAlleys": return [-14, 0, 14].map((d) => `<rect x="${x + d - 6}" y="${y - 14 - (d === 0 ? 4 : 0)}" width="12" height="${14 + (d === 0 ? 4 : 0)}" fill="${fill}" stroke="${INK}"/><path d="M${x + d - 8} ${y - 14 - (d === 0 ? 4 : 0)} L${x + d} ${y - 22 - (d === 0 ? 4 : 0)} L${x + d + 8} ${y - 14 - (d === 0 ? 4 : 0)} Z" fill="${ROOFS[(d + 14) % 4]}" stroke="${INK}"/>`).join("");
    case "marinePost": return `${house(26, 16, "#24425b")}<path d="M${x + 16} ${y} V${y - 34}" stroke="${INK}" stroke-width="1.5"/><rect x="${x + 16}" y="${y - 34}" width="14" height="9" fill="#24425b" stroke="${INK}"/>`;
    default: return house(24 + Math.floor(r() * 10), 15);
  }
}

export interface VillageMapOpts { height?: number; tokens?: boolean; interactive?: boolean }

export function villageMap(state: GameState, o: VillageMapOpts = {}): string {
  const p = state.player;
  const v = state.village;
  const layout = villageLayout(state);
  const r = rnd(`draw:${v.name}`);
  const hour = toDate(state.time).hour;
  const market = isMarketDay(state);
  const night = hour >= 21 || hour < 5;
  const parts: string[] = [];
  // Land, sea and coast.
  parts.push(`<rect width="${VW}" height="${VH}" fill="#efe2c2"/>`);
  let coast = `M0 ${VH} L0 470`;
  for (let x = 0; x <= VW; x += 50) coast += ` L${x} ${490 + Math.sin(x / 90) * 8 + r() * 5}`;
  coast += ` L${VW} ${VH} Z`;
  parts.push(`<path d="${coast}" fill="#b9c7c4" stroke="${INK}" stroke-width="1.6"/>`);
  for (let i = 0; i < 40; i++) { const x = r() * VW, y = 506 + r() * 50; parts.push(`<path d="M${x} ${y} q6 -3 12 0 q6 3 12 0" fill="none" stroke="#24425b" stroke-width=".8" opacity=".55"/>`); }
  // Hills and trees at the edges for texture.
  for (let i = 0; i < 26; i++) { const x = r() * VW, y = 8 + r() * 40; parts.push(`<path d="M${x - 10} ${y + 8} Q${x} ${y - 6} ${x + 10} ${y + 8}" fill="none" stroke="#8a7559" stroke-width=".9"/>`); }
  // Roads: everything to the square, and the gate road out to the island.
  const sq = layout.get("square") ?? { x: 500, y: 250 };
  const gate = { x: 560, y: 6 };
  const road = (a: { x: number; y: number }, b: { x: number; y: number }) => `<path d="M${a.x} ${a.y} Q${(a.x + b.x) / 2 + (a.y - b.y) * 0.08} ${(a.y + b.y) / 2} ${b.x} ${b.y}" fill="none" stroke="#c9b38a" stroke-width="9" stroke-linecap="round"/>`;
  const roadLine = (a: { x: number; y: number }, b: { x: number; y: number }) => `<path d="M${a.x} ${a.y} Q${(a.x + b.x) / 2 + (a.y - b.y) * 0.08} ${(a.y + b.y) / 2} ${b.x} ${b.y}" fill="none" stroke="#8a7559" stroke-width="1" stroke-dasharray="4 4"/>`;
  // A tree of lanes: each building joins the nearest place already on the road network.
  const roads: string[] = [road(sq, gate)], lines: string[] = [roadLine(sq, gate)];
  const joined: { x: number; y: number }[] = [sq, { x: (sq.x + gate.x) / 2, y: (sq.y + gate.y) / 2 }];
  const todo = [...layout.entries()].filter(([l]) => l !== "square").map(([, pt]) => pt);
  while (todo.length) {
    let bi = 0, bj = 0, bd = Infinity;
    todo.forEach((pt, i) => joined.forEach((q, j) => { const d = Math.hypot(pt.x - q.x, pt.y - q.y); if (d < bd) { bd = d; bi = i; bj = j; } }));
    const pt = todo.splice(bi, 1)[0]!;
    roads.push(road(pt, joined[bj]!));
    lines.push(roadLine(pt, joined[bj]!));
    joined.push(pt);
  }
  parts.push(...roads, ...lines);
  // District names.
  const labels: Record<string, [number, number]> = { "Village Center": [500, 400], Harbour: [500, 548], Residential: [140, 215], Farmland: [150, 28], Outskirts: [840, 28] };
  for (const d of DISTRICTS) if (v.locations.some((l) => LOCATIONS[l].district === d) && labels[d]) parts.push(`<text x="${labels[d]![0]}" y="${labels[d]![1]}" class="vm-district">${esc(d)}</text>`);
  // The gate out.
  parts.push(`<g class="vm-loc" data-leave="1"><title>Out to the island</title><path d="M${gate.x - 14} ${gate.y + 34} V${gate.y + 14} H${gate.x + 14} V${gate.y + 34}" fill="none" stroke="${INK}" stroke-width="2.5"/><text x="${gate.x + 22}" y="${gate.y + 28}" class="vm-label" text-anchor="start">To the island ↑</text></g>`);
  // Buildings, people and you.
  for (const [l, pt] of layout) {
    const def = LOCATIONS[l] as LocationDef;
    const open = isOpen(def, hour, market);
    const here = p && !p.map && p.location === l;
    const name = l === "tavern" ? v.tavernName : def.name;
    const mins = p && !p.map && !here ? travelMinutes(p, p.location, l) : 0;
    const ppl = o.tokens === false ? [] : peopleAt(state, l);
    const tip = `${name}${open ? "" : " (closed)"}${mins ? ` · ${mins} min walk` : ""}${ppl.length ? ` · ${ppl.length} here` : ""}\n${def.description}`;
    parts.push(`<g class="vm-loc ${open ? "" : "closed"} ${here ? "here" : ""}" ${here || o.interactive === false ? "" : `data-go="${l}"`}><title>${esc(tip)}</title>
      <circle cx="${pt.x}" cy="${pt.y - 10}" r="34" fill="transparent"/>${icon(l, pt.x, pt.y, open || !night, r)}
      <text x="${pt.x}" y="${pt.y + 16}" class="vm-label">${esc(name)}</text></g>`);
    if (ppl.length) {
      const known = ppl.filter(({ npc }) => npc.player.met).slice(0, 3);
      const strangers = ppl.length - known.length;
      known.forEach(({ npc }, i) => parts.push(`<g transform="translate(${pt.x + 18 + i * 13} ${pt.y - 44})" class="vm-token"><title>${esc(fullName(npc))}</title>${face({ seed: `npc:${npc.id}:${state.seed}`, sex: npc.sex, age: ageOf(npc, toDate(state.time).dayIndex), size: 18 })}</g>`));
      if (strangers > 0) parts.push(`<g class="vm-token"><circle cx="${pt.x - 24}" cy="${pt.y - 36}" r="8" fill="#f6ecd6" stroke="${INK}"/><text x="${pt.x - 24}" y="${pt.y - 32.5}" class="vm-count">${strangers}</text></g>`);
    }
    if (here) parts.push(`<g class="vm-you"><path d="M${pt.x} ${pt.y - 40} q-9 -12 0 -20 q9 8 0 20 z" fill="#9b2c22" stroke="${INK}"/><circle cx="${pt.x}" cy="${pt.y - 52}" r="3" fill="#f1e4c6"/></g>`);
  }
  if (night) parts.push(`<rect width="${VW}" height="${VH}" fill="#14141f" opacity=".18" pointer-events="none"/>`);
  // A compass rose.
  parts.push(`<g transform="translate(950 205)" opacity=".8"><circle r="20" fill="none" stroke="${INK}"/><path d="M0 -24 L5 0 L0 24 L-5 0 Z" fill="${INK}"/><path d="M-24 0 L0 4 L24 0 L0 -4 Z" fill="#a8772a" stroke="${INK}" stroke-width=".6"/><text y="-28" class="vm-label">N</text></g>`);
  return `<svg class="village-map" viewBox="0 0 ${VW} ${VH}" style="max-height:${o.height ?? 560}px" xmlns="http://www.w3.org/2000/svg">${parts.join("")}
    <rect x="1" y="1" width="${VW - 2}" height="${VH - 2}" fill="none" stroke="${INK}" stroke-width="2"/></svg>`;
}
