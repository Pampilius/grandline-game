// Generated faces (no canon art): ink-sketch portraits built from simple shapes, the same face for
// the same person every time. Used on the captain's card, people lists, conversations and tokens.

export interface FaceOpts {
  seed: string | number;
  sex?: "m" | "f";
  age?: number;
  /** Draw a darker frame (the player, or someone important). */
  ring?: "brass" | "ink" | "red" | undefined;
  size?: number;
  title?: string;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function picker(seed: string | number): (n: number) => number {
  let x = hash(String(seed)) || 1;
  return (n: number) => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000 * n; };
}

const SKIN = ["#f1d2b0", "#e3b98f", "#cf9f73", "#b07f55", "#8d6142", "#6b4630"];
const HAIR = ["#1d1611", "#3a2619", "#5b3a22", "#7a4e2a", "#a5743c", "#c99a5a", "#8a3b22", "#2c2c34"];
const CLOTH = ["#24425b", "#5c3b2a", "#6a2e28", "#3d5a3a", "#4a4a5a", "#7a6236", "#2f3b3f"];
const INK = "#2a1f16";

/** An SVG face, about 64×64. */
export function face(o: FaceOpts): string {
  const r = picker(o.seed);
  const pick = <T>(a: T[]): T => a[Math.floor(r(a.length))]!;
  const sex = o.sex ?? (r(1) < 0.5 ? "m" : "f");
  const age = o.age ?? 25;
  const size = o.size ?? 56;
  const skin = pick(SKIN);
  let hair = pick(HAIR);
  if (age > 55) hair = r(1) < 0.6 ? "#bdb7ab" : "#e6e1d6";
  else if (age > 42 && r(1) < 0.4) hair = "#8f877a";
  const cloth = pick(CLOTH);
  const w = 15 + r(5), h = 19 + r(4);
  const cx = 32, cy = 31;
  const parts: string[] = [];
  // Shoulders and collar.
  parts.push(`<path d="M6 64 Q10 ${50 + r(3)} 32 ${48 + r(2)} Q54 ${50 + r(3)} 58 64 Z" fill="${cloth}" stroke="${INK}" stroke-width="1"/>`);
  parts.push(`<path d="M26 50 L32 56 L38 50" fill="none" stroke="${INK}" stroke-width=".8" opacity=".7"/>`);
  // Neck.
  parts.push(`<rect x="${cx - 5}" y="${cy + h - 6}" width="10" height="10" fill="${skin}" stroke="${INK}" stroke-width=".7"/>`);
  // Long hair behind the head.
  const long = sex === "f" ? r(1) < 0.8 : r(1) < 0.12;
  if (long) parts.push(`<path d="M${cx - w - 3} ${cy - 2} Q${cx - w - 6} ${cy + h + 6} ${cx - w + 2} ${cy + h + 8} L${cx + w - 2} ${cy + h + 8} Q${cx + w + 6} ${cy + h + 6} ${cx + w + 3} ${cy - 2} Z" fill="${hair}" stroke="${INK}" stroke-width=".8"/>`);
  // Head.
  const jaw = sex === "m" ? 0.9 + r(0.25) : 0.75 + r(0.15);
  parts.push(`<path d="M${cx - w} ${cy - 4} Q${cx - w} ${cy - h} ${cx} ${cy - h} Q${cx + w} ${cy - h} ${cx + w} ${cy - 4} Q${cx + w * jaw} ${cy + h * 0.75} ${cx} ${cy + h - 2} Q${cx - w * jaw} ${cy + h * 0.75} ${cx - w} ${cy - 4} Z" fill="${skin}" stroke="${INK}" stroke-width="1.1"/>`);
  // Ears.
  parts.push(`<ellipse cx="${cx - w}" cy="${cy}" rx="2.4" ry="3.6" fill="${skin}" stroke="${INK}" stroke-width=".8"/><ellipse cx="${cx + w}" cy="${cy}" rx="2.4" ry="3.6" fill="${skin}" stroke="${INK}" stroke-width=".8"/>`);
  // Eyes and brows.
  const ey = cy - 2 + r(2), ex = 6 + r(2);
  const eyeKind = Math.floor(r(3));
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    if (eyeKind === 0) parts.push(`<circle cx="${x}" cy="${ey}" r="1.4" fill="${INK}"/>`);
    else if (eyeKind === 1) parts.push(`<path d="M${x - 2.4} ${ey} Q${x} ${ey - 1.8} ${x + 2.4} ${ey}" fill="none" stroke="${INK}" stroke-width="1.1"/><circle cx="${x}" cy="${ey - .2}" r=".9" fill="${INK}"/>`);
    else parts.push(`<ellipse cx="${x}" cy="${ey}" rx="2" ry="1.3" fill="#fff8ea" stroke="${INK}" stroke-width=".7"/><circle cx="${x}" cy="${ey}" r=".9" fill="${INK}"/>`);
    const tilt = (r(2) - 1) * 1.2;
    parts.push(`<path d="M${x - 2.8} ${ey - 3.6 + s * tilt * 0.4} L${x + 2.8} ${ey - 3.6 - s * tilt * 0.4}" stroke="${hair === "#e6e1d6" ? "#8f877a" : hair}" stroke-width="${sex === "m" ? 1.5 : 1}" stroke-linecap="round"/>`);
  }
  // Nose and mouth.
  const nl = 4 + r(3);
  parts.push(`<path d="M${cx} ${ey + 1} L${cx - 1.5} ${ey + nl} L${cx + .5} ${ey + nl + .5}" fill="none" stroke="${INK}" stroke-width=".8" opacity=".8"/>`);
  const my = ey + nl + 4 + r(1.5), mw = 3 + r(2.5), smile = r(2.4) - 0.8;
  parts.push(`<path d="M${cx - mw} ${my} Q${cx} ${my + smile} ${cx + mw} ${my}" fill="none" stroke="${INK}" stroke-width="1"/>`);
  // Age lines.
  if (age > 45) parts.push(`<path d="M${cx - ex - 4} ${ey + 2} l-2 1 M${cx + ex + 4} ${ey + 2} l2 1 M${cx - 4} ${cy - h + 7} h8" stroke="${INK}" stroke-width=".5" opacity=".6"/>`);
  // Beard.
  if (sex === "m" && age >= 18 && r(1) < 0.4) {
    const bc = hair;
    parts.push(`<path d="M${cx - w * jaw + 1} ${cy + 2} Q${cx - w * 0.6} ${cy + h + 3} ${cx} ${cy + h + 2} Q${cx + w * 0.6} ${cy + h + 3} ${cx + w * jaw - 1} ${cy + 2} Q${cx} ${my + 3} ${cx - w * jaw + 1} ${cy + 2} Z" fill="${bc}" stroke="${INK}" stroke-width=".7" opacity=".95"/>`);
  }
  // Hair on top: cropped, swept, spiky, bald, or a bandana.
  const style = Math.floor(r(5));
  if (style === 4 && age > 30 && sex === "m") {
    parts.push(`<path d="M${cx - w + 1} ${cy - 6} Q${cx - w} ${cy - 12} ${cx - w + 4} ${cy - 13}" fill="none" stroke="${hair}" stroke-width="2.5"/><path d="M${cx + w - 1} ${cy - 6} Q${cx + w} ${cy - 12} ${cx + w - 4} ${cy - 13}" fill="none" stroke="${hair}" stroke-width="2.5"/>`);
  } else if (style === 3) {
    const band = pick(["#8e2b20", "#24425b", "#3d6334", "#a8772a"]);
    parts.push(`<path d="M${cx - w - 1} ${cy - 7} Q${cx} ${cy - h - 7} ${cx + w + 1} ${cy - 7} Q${cx} ${cy - h + 2} ${cx - w - 1} ${cy - 7} Z" fill="${band}" stroke="${INK}" stroke-width=".9"/><path d="M${cx + w - 1} ${cy - 8} l6 4 l-2 4" fill="${band}" stroke="${INK}" stroke-width=".8"/>`);
  } else if (style === 2) {
    let d = `M${cx - w - 1} ${cy - 5}`;
    for (let i = 0; i <= 6; i++) { const x = cx - w + (i * 2 * w) / 6; d += ` L${x - 2} ${cy - h - 2 - r(5)} L${x + 1} ${cy - h + 5}`; }
    d += ` L${cx + w + 1} ${cy - 5} Q${cx} ${cy - h + 1} ${cx - w - 1} ${cy - 5} Z`;
    parts.push(`<path d="${d}" fill="${hair}" stroke="${INK}" stroke-width=".8"/>`);
  } else {
    const sweep = style === 1 ? 5 : -3;
    parts.push(`<path d="M${cx - w - 1} ${cy - 3} Q${cx - w - 2} ${cy - h - 3} ${cx + sweep} ${cy - h - 3} Q${cx + w + 3} ${cy - h - 1} ${cx + w + 1} ${cy - 3} Q${cx + w - 2} ${cy - h + 6} ${cx + sweep} ${cy - h + 5} Q${cx - w + 3} ${cy - h + 7} ${cx - w - 1} ${cy - 3} Z" fill="${hair}" stroke="${INK}" stroke-width=".9"/>`);
  }
  // A scar, sometimes.
  if (r(1) < 0.12) { const sx = cx + (r(1) < 0.5 ? -1 : 1) * (ex + 1); parts.push(`<path d="M${sx - 2} ${ey - 5} L${sx + 2} ${ey + 4}" stroke="#8e2b20" stroke-width=".9" opacity=".8"/>`); }
  const ring = o.ring === "brass" ? "#a8772a" : o.ring === "red" ? "#8e2b20" : "#5c4a37";
  return `<svg class="face" viewBox="0 0 64 64" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">${o.title ? `<title>${o.title}</title>` : ""}
    <defs><clipPath id="fc${hash(String(o.seed)) % 100000}"><circle cx="32" cy="32" r="30"/></clipPath></defs>
    <circle cx="32" cy="32" r="31" fill="#e8d6b0"/>
    <g clip-path="url(#fc${hash(String(o.seed)) % 100000})">${parts.join("")}</g>
    <circle cx="32" cy="32" r="30.5" fill="none" stroke="${ring}" stroke-width="${o.ring ? 2.4 : 1.2}"/>
  </svg>`;
}
