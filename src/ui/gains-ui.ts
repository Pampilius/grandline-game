// Showing what an action did, and remembering it for next time (Zohaib, 2026-12-19).
import { type Gain, gainsLine } from "../systems/player/gains";
import { esc } from "./dom";

let latest: Gain[] = [];
const memory = new Map<string, string>();
const KEY = "grandline.lastGains";

try {
  const raw = localStorage.getItem(KEY);
  if (raw) for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, string>)) memory.set(k, v);
} catch { /* no storage: fine */ }

export function setLatestGains(g: Gain[]): void { latest = g; }
export function latestGains(): Gain[] { return latest; }

/** Remember what an action gave you (growth and pay only), to show it in the menu next time. */
export function rememberGains(actionId: string, g: Gain[]): void {
  const useful = g.filter((x) => ["skill", "attr", "style", "prof", "talent", "money", "job", "item"].includes(x.kind));
  if (!useful.length) return;
  memory.set(actionId, gainsLine(useful));
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(memory))); } catch { /* ignore */ }
}

export function lastTime(actionId: string): string | undefined { return memory.get(actionId); }

/** The "What it did" card. */
export function gainsCard(g: Gain[]): string {
  if (!g.length) return "";
  const row = (x: Gain) => `<div class="gain ${x.good ? "up" : "down"} k-${x.kind}">
    <span class="g-label">${esc(x.label)}</span><span class="g-amt">${esc(x.amount)}</span>
    <span class="g-now">${x.now ? esc(x.now) : ""}</span>
    ${x.progress !== undefined ? `<span class="g-bar" title="${esc(`towards ${x.towards ?? ""}`)}"><i style="width:${Math.round(Math.max(0, Math.min(1, x.progress)) * 100)}%"></i></span><span class="g-to">${x.towards ? `→ ${esc(x.towards)}` : ""}</span>` : `<span class="g-bar empty"></span><span class="g-to"></span>`}
  </div>`;
  const growth = g.filter((x) => ["talent", "skill", "attr", "style", "prof", "job"].includes(x.kind));
  const rest = g.filter((x) => !growth.includes(x));
  return `<div class="gains">
    ${growth.length ? `<div class="g-head">What it did for you</div>${growth.map(row).join("")}` : `<div class="g-head">Nothing learned this time.</div>`}
    ${rest.length ? `<div class="g-head">What it cost and gave</div>${rest.map(row).join("")}` : ""}
  </div>`;
}
