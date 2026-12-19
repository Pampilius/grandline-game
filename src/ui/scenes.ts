// Scene cards: an ink-and-wash drawing of where you are, at the top of the Here view. Built from simple
// shapes (no canon art), the same for the same place, tinted by the hour and the weather.
import type { GameState } from "../core/state";
import { toDate } from "../core/time";
import type { LocationId } from "../data/locations";

const INK = "#2a1f16";
const W = 720, H = 150, GROUND = 118;

function rnd(seed: string): () => number {
  let x = 2166136261;
  for (let i = 0; i < seed.length; i++) { x ^= seed.charCodeAt(i); x = Math.imul(x, 16777619); }
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}

type Kind = "harbour" | "street" | "market" | "tavern" | "lanes" | "fields" | "woods" | "yard" | "grave" | "mine" | "lighthouse" | "hall";

const KIND: Partial<Record<LocationId, Kind>> = {
  harbour: "harbour", fishMarket: "harbour", saltingShed: "harbour", saltworks: "harbour", ropewalk: "harbour", warehouses: "harbour",
  boatShed: "harbour", shipyard: "harbour", marinePost: "harbour", lighthouse: "lighthouse",
  market: "market", square: "market", generalStore: "street", bakery: "street", butcher: "street", tailor: "street", smithy: "street",
  herbalist: "street", clinic: "street", school: "street", mayorsHall: "hall", bank: "hall", auctionHouse: "hall",
  tavern: "tavern", lanes: "lanes", backAlleys: "lanes", blackMarket: "lanes",
  farms: "fields", mill: "fields", granary: "fields", orchard: "fields",
  woodcutters: "woods", tannery: "woods", shrine: "woods", dojo: "yard", militiaYard: "yard",
  graveyard: "grave", mine: "mine",
};

function house(x: number, w: number, h: number, roof: string, lit: boolean): string {
  const y = GROUND - h;
  const win = lit ? "#f3c766" : "#d9c49a";
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e4d2ab" stroke="${INK}" stroke-width="1.2"/>`;
  s += `<path d="M${x - 5} ${y} L${x + w / 2} ${y - h * 0.55} L${x + w + 5} ${y} Z" fill="${roof}" stroke="${INK}" stroke-width="1.2"/>`;
  s += `<rect x="${x + w / 2 - 5}" y="${GROUND - 18}" width="10" height="18" fill="#7a5a3a" stroke="${INK}"/>`;
  if (w > 34) s += `<rect x="${x + 6}" y="${y + 8}" width="8" height="8" fill="${win}" stroke="${INK}"/><rect x="${x + w - 14}" y="${y + 8}" width="8" height="8" fill="${win}" stroke="${INK}"/>`;
  return s;
}

function tree(x: number, h: number, c = "#5d7a4a"): string {
  return `<path d="M${x} ${GROUND} L${x} ${GROUND - h * 0.45}" stroke="${INK}" stroke-width="2"/><ellipse cx="${x}" cy="${GROUND - h * 0.6}" rx="${h * 0.32}" ry="${h * 0.38}" fill="${c}" stroke="${INK}" stroke-width="1"/>`;
}

function waves(y: number, n: number, r: () => number): string {
  let s = "";
  for (let i = 0; i < n; i++) { const x = r() * W, yy = y + r() * (H - y - 4); s += `<path d="M${x} ${yy} q5 -3 10 0 q5 3 10 0" fill="none" stroke="#24425b" stroke-width=".9" opacity=".6"/>`; }
  return s;
}

function boat(x: number, y: number, sc: number, sail: boolean): string {
  return `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M-30 0 L30 0 L22 12 L-22 12 Z" fill="#7a5a3a" stroke="${INK}" stroke-width="1.2"/>
    ${sail ? `<path d="M0 0 L0 -46" stroke="${INK}" stroke-width="1.5"/><path d="M2 -44 Q22 -26 2 -6 Z" fill="#efe4cc" stroke="${INK}"/>` : ""}</g>`;
}

function stall(x: number, c: string): string {
  return `<rect x="${x}" y="${GROUND - 26}" width="46" height="26" fill="#d9c49a" stroke="${INK}"/><path d="M${x - 4} ${GROUND - 26} L${x + 50} ${GROUND - 26} L${x + 46} ${GROUND - 38} L${x} ${GROUND - 38} Z" fill="${c}" stroke="${INK}"/>
    <path d="M${x - 4} ${GROUND - 26} q6 6 11 0 q6 6 11 0 q6 6 11 0 q6 6 11 0 q6 6 10 0" fill="${c}" stroke="${INK}" stroke-width=".8"/>`;
}

function person(x: number, c: string, sc = 1): string {
  return `<g transform="translate(${x} ${GROUND}) scale(${sc})"><circle cx="0" cy="-24" r="4.5" fill="#d8b48a" stroke="${INK}"/><path d="M-6 0 L-5 -18 Q0 -21 5 -18 L6 0 Z" fill="${c}" stroke="${INK}"/></g>`;
}

export function sceneSvg(state: GameState, loc: LocationId): string {
  const kind = KIND[loc] ?? "street";
  const r = rnd(`${state.village.name}:${loc}`);
  const hour = toDate(state.time).hour;
  const night = hour >= 21 || hour < 5;
  const dusk = !night && (hour >= 18 || hour < 7);
  const w = state.weather.kind;
  const parts: string[] = [];
  // Sky.
  const sky = night ? "#3b3a48" : dusk ? "#e9c08a" : w === "Rain" || w === "Storm" ? "#cdc3ad" : w === "Fog" ? "#ddd5c2" : "#f1e4c6";
  parts.push(`<rect width="${W}" height="${H}" fill="${sky}"/>`);
  if (!night && w !== "Rain" && w !== "Storm" && w !== "Fog") parts.push(`<circle cx="${560 + r() * 100}" cy="${30 + (dusk ? 40 : 0)}" r="14" fill="none" stroke="${INK}" stroke-width="1" opacity=".6"/>`);
  if (night) for (let i = 0; i < 14; i++) parts.push(`<circle cx="${r() * W}" cy="${r() * 60}" r=".9" fill="#f1e4c6" opacity=".8"/>`);
  for (let i = 0; i < 3; i++) { const x = r() * W, y = 14 + r() * 30; parts.push(`<path d="M${x} ${y} q12 -10 24 0 q10 -8 20 0 q8 6 -2 6 h-40 q-10 0 -2 -6z" fill="${night ? "#4a4858" : "#f7efdd"}" stroke="${INK}" stroke-width=".7" opacity=".7"/>`); }
  const lit = night || dusk;
  const roofs = ["#8e4a32", "#6a3b2a", "#7a6236", "#5c4a37"];
  switch (kind) {
    case "harbour": case "lighthouse": {
      parts.push(`<rect y="${GROUND - 20}" width="${W}" height="${H - GROUND + 20}" fill="#a9b8b8"/>`, waves(GROUND - 16, 26, r));
      parts.push(`<rect x="0" y="${GROUND - 6}" width="300" height="10" fill="#8a6a46" stroke="${INK}"/>`);
      for (let x = 10; x < 300; x += 28) parts.push(`<rect x="${x}" y="${GROUND + 4}" width="5" height="26" fill="#6a4e32" stroke="${INK}" stroke-width=".7"/>`);
      parts.push(boat(380 + r() * 60, GROUND - 4, 1.2, true), boat(520 + r() * 80, GROUND - 10, 0.8, r() > 0.4));
      if (kind === "lighthouse") parts.push(`<path d="M630 ${GROUND - 8} L644 30 L664 30 L678 ${GROUND - 8} Z" fill="#efe4cc" stroke="${INK}" stroke-width="1.3"/><path d="M634 90 h40 M639 66 h30 M642 46 h24" stroke="#8e2b20" stroke-width="5"/><rect x="644" y="18" width="20" height="12" fill="${lit ? "#f3c766" : "#d9c49a"}" stroke="${INK}"/>`);
      else parts.push(house(40, 60, 40, roofs[1]!, lit), house(140, 50, 34, roofs[0]!, lit));
      if (loc === "marinePost") parts.push(`<path d="M240 ${GROUND - 6} L240 40" stroke="${INK}" stroke-width="2"/><rect x="241" y="40" width="30" height="18" fill="#24425b" stroke="${INK}"/><path d="M248 49 h16" stroke="#efe4cc" stroke-width="2"/>`);
      for (let i = 0; i < 3; i++) { const x = 300 + r() * 380, y = 30 + r() * 40; parts.push(`<path d="M${x} ${y} q4 -4 8 0 q4 -4 8 0" fill="none" stroke="${INK}" stroke-width="1"/>`); }
      break;
    }
    case "market": {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#cbb48a"/>`);
      parts.push(house(10, 70, 52, roofs[0]!, lit), house(600, 80, 56, roofs[2]!, lit));
      const cols = ["#8e2b20", "#24425b", "#a8772a", "#3d6334", "#7a4e2a"];
      for (let x = 110; x < 560; x += 70 + r() * 20) parts.push(stall(x, cols[Math.floor(r() * cols.length)]!));
      if (loc === "square") parts.push(`<ellipse cx="360" cy="${GROUND + 6}" rx="40" ry="8" fill="#9aa9a9" stroke="${INK}"/><rect x="350" y="${GROUND - 30}" width="20" height="30" fill="#bdb09a" stroke="${INK}"/>`);
      if (!night) for (let i = 0; i < 6; i++) parts.push(person(100 + r() * 520, cols[Math.floor(r() * cols.length)]!, 0.9 + r() * 0.3));
      break;
    }
    case "tavern": {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#cbb48a"/>`, house(40, 60, 46, roofs[1]!, lit));
      parts.push(`<rect x="220" y="${GROUND - 72}" width="260" height="72" fill="#d4bd93" stroke="${INK}" stroke-width="1.4"/><path d="M210 ${GROUND - 72} L350 ${GROUND - 112} L490 ${GROUND - 72} Z" fill="${roofs[0]}" stroke="${INK}" stroke-width="1.4"/>`);
      for (const x of [240, 290, 400, 450]) parts.push(`<rect x="${x}" y="${GROUND - 56}" width="22" height="18" fill="${lit ? "#f3c766" : "#d9c49a"}" stroke="${INK}"/>`);
      parts.push(`<rect x="336" y="${GROUND - 34}" width="28" height="34" fill="#6a4e32" stroke="${INK}"/><path d="M490 ${GROUND - 70} h30" stroke="${INK}" stroke-width="2"/><rect x="500" y="${GROUND - 68}" width="34" height="22" fill="#a8772a" stroke="${INK}"/><path d="M509 ${GROUND - 62} q8 10 16 0" stroke="${INK}" fill="none"/>`);
      parts.push(house(580, 70, 40, roofs[2]!, lit));
      if (lit) parts.push(person(300, "#5c3b2a"), person(420, "#24425b", 0.95));
      break;
    }
    case "lanes": {
      const dark = loc === "backAlleys" || loc === "blackMarket";
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="${dark ? "#9c8a6a" : "#cbb48a"}"/>`);
      for (let x = 0; x < W; x += 54 + r() * 20) parts.push(house(x, 44 + r() * 10, 50 + r() * 30, roofs[Math.floor(r() * roofs.length)]!, lit && r() > 0.4));
      if (dark) parts.push(`<rect width="${W}" height="${H}" fill="#2a1f16" opacity=".28"/>`);
      if (loc === "blackMarket") for (const x of [180, 360, 540]) parts.push(`<path d="M${x} ${GROUND - 60} v14" stroke="${INK}"/><circle cx="${x}" cy="${GROUND - 42}" r="5" fill="#f3c766" stroke="${INK}"/>`);
      break;
    }
    case "hall": {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#cbb48a"/>`, house(30, 60, 44, roofs[0]!, lit), house(620, 70, 40, roofs[1]!, lit));
      parts.push(`<rect x="220" y="${GROUND - 80}" width="280" height="80" fill="#e4d2ab" stroke="${INK}" stroke-width="1.5"/><path d="M205 ${GROUND - 80} L360 ${GROUND - 120} L515 ${GROUND - 80} Z" fill="#bfae8e" stroke="${INK}" stroke-width="1.5"/>`);
      for (let x = 236; x < 500; x += 36) parts.push(`<rect x="${x}" y="${GROUND - 74}" width="10" height="74" fill="#f1e4c6" stroke="${INK}"/>`);
      parts.push(`<rect x="200" y="${GROUND - 6}" width="320" height="6" fill="#bdb09a" stroke="${INK}"/>`);
      break;
    }
    case "fields": {
      parts.push(`<rect y="${GROUND - 10}" width="${W}" height="${H - GROUND + 10}" fill="#c7b46a"/>`);
      for (let y = GROUND - 4; y < H; y += 7) parts.push(`<path d="M0 ${y} Q360 ${y - 4} ${W} ${y}" fill="none" stroke="#8a7a3a" stroke-width=".8"/>`);
      parts.push(house(60, 60, 40, roofs[0]!, lit));
      if (loc === "mill") parts.push(`<path d="M480 ${GROUND - 4} L492 40 L516 40 L528 ${GROUND - 4} Z" fill="#e4d2ab" stroke="${INK}" stroke-width="1.3"/><g transform="translate(504 44)">${[0, 90, 180, 270].map((a) => `<rect x="-3" y="-44" width="6" height="40" transform="rotate(${a + 20})" fill="#efe4cc" stroke="${INK}"/>`).join("")}</g>`);
      else if (loc === "orchard") for (let x = 220; x < 700; x += 50) parts.push(tree(x + r() * 10, 44 + r() * 14, "#6f8a4a"));
      else parts.push(`<rect x="420" y="${GROUND - 50}" width="70" height="50" fill="#b08a5a" stroke="${INK}"/><path d="M412 ${GROUND - 50} L455 ${GROUND - 80} L498 ${GROUND - 50} Z" fill="#8e4a32" stroke="${INK}"/>`, tree(620, 60), tree(680, 50));
      break;
    }
    case "woods": {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#a9a074"/>`);
      for (let x = 0; x < W; x += 30 + r() * 30) parts.push(tree(x, 50 + r() * 40, r() > 0.5 ? "#4f6a40" : "#5d7a4a"));
      if (loc === "woodcutters") for (let i = 0; i < 4; i++) parts.push(`<ellipse cx="${300 + i * 22}" cy="${GROUND - 6}" rx="11" ry="6" fill="#a37a4a" stroke="${INK}"/>`);
      if (loc === "shrine") parts.push(`<path d="M320 ${GROUND} V60 M400 ${GROUND} V60" stroke="#8e2b20" stroke-width="7"/><path d="M304 58 Q360 48 416 58" stroke="#8e2b20" stroke-width="8" fill="none"/><path d="M314 72 H406" stroke="#8e2b20" stroke-width="5"/>`);
      if (loc === "tannery") parts.push(house(300, 90, 46, roofs[2]!, lit));
      break;
    }
    case "yard": {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#bba67a"/>`);
      for (let x = 0; x < W; x += 12) parts.push(`<path d="M${x} ${GROUND} V${GROUND - 34} l4 -6 l4 6 V${GROUND}" fill="#9a7a50" stroke="${INK}" stroke-width=".7"/>`);
      for (const x of [220, 330, 440]) parts.push(`<path d="M${x} ${GROUND} V${GROUND - 44} M${x - 14} ${GROUND - 34} H${x + 14}" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${GROUND - 50}" r="7" fill="#d9c49a" stroke="${INK}"/>`);
      if (!night) parts.push(person(270, "#24425b"), person(390, "#6a2e28"));
      break;
    }
    case "grave": {
      parts.push(`<rect y="${GROUND - 6}" width="${W}" height="${H - GROUND + 6}" fill="#a9a074"/>`, tree(90, 80, "#4f5a40"), tree(640, 70, "#4f5a40"));
      for (let i = 0; i < 9; i++) { const x = 170 + i * 50 + r() * 10, h = 18 + r() * 14; parts.push(`<path d="M${x} ${GROUND + 4} V${GROUND - h} q8 -10 16 0 V${GROUND + 4} Z" fill="#c9c2b0" stroke="${INK}"/>`); }
      break;
    }
    case "mine": {
      parts.push(`<path d="M0 ${GROUND} L180 30 L360 60 L520 20 L${W} ${GROUND} Z" fill="#9c8a6a" stroke="${INK}" stroke-width="1.3"/><rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#8a7a5a"/>`);
      parts.push(`<path d="M320 ${GROUND} V${GROUND - 40} Q350 ${GROUND - 62} 380 ${GROUND - 40} V${GROUND} Z" fill="#2a1f16" stroke="${INK}"/><path d="M312 ${GROUND - 42} H388" stroke="#6a4e32" stroke-width="6"/>`);
      parts.push(`<path d="M420 ${GROUND + 10} L560 ${GROUND + 10}" stroke="${INK}" stroke-width="2"/><rect x="450" y="${GROUND - 8}" width="34" height="18" fill="#6a4e32" stroke="${INK}"/>`);
      break;
    }
    default: {
      parts.push(`<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="#cbb48a"/>`);
      for (let x = 10; x < W; x += 90 + r() * 30) parts.push(house(x, 60 + r() * 20, 40 + r() * 24, roofs[Math.floor(r() * roofs.length)]!, lit));
      if (loc === "smithy") parts.push(`<path d="M300 30 q-10 -10 0 -18 q10 -8 0 -16" fill="none" stroke="#6b5843" stroke-width="3" opacity=".5"/><path d="M330 ${GROUND} v-14 h-14 v-8 h40 v8 h-14 v14 z" fill="#4a4a5a" stroke="${INK}"/>`);
      if (!night) for (let i = 0; i < 3; i++) parts.push(person(60 + r() * 600, "#5c3b2a"));
    }
  }
  // Weather.
  if (w === "Rain" || w === "Storm") for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H; parts.push(`<path d="M${x} ${y} l-3 9" stroke="#24425b" stroke-width=".8" opacity=".5"/>`); }
  if (w === "Fog") parts.push(`<rect width="${W}" height="${H}" fill="#efe9dc" opacity=".45"/>`);
  if (night) parts.push(`<rect width="${W}" height="${H}" fill="#14141f" opacity=".35"/>`);
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${parts.join("")}
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${INK}" stroke-width="2"/></svg>`;
}
