// Small DOM helpers shared by all screens. No game rules here.

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`UI element #${id} missing`);
  return el as T;
}

export function maybeById<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function root(): HTMLElement {
  return byId("app");
}

/** Attach a click handler to every element matching a selector inside a container. */
export function onClickAll(container: ParentNode, selector: string, fn: (el: HTMLElement) => void): void {
  container.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    el.onclick = () => fn(el);
  });
}

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

/** Colour class for a 0–1 satisfaction value. */
export function satClass(x: number): string {
  return x >= 0.85 ? "good" : x >= 0.6 ? "ok" : x >= 0.35 ? "warn" : "bad";
}

export function bar(x: number, label?: string): string {
  const w = Math.max(0, Math.min(100, x * 100));
  return `<span class="meter ${satClass(x)}" title="${esc(label ?? pct(x))}"><span style="width:${w.toFixed(0)}%"></span></span>`;
}

/** Tiny inline SVG line chart for price history. */
export function sparkline(values: number[], base: number): string {
  if (values.length < 2) return `<svg class="spark" viewBox="0 0 60 18"></svg>`;
  const vals = values.slice(-30);
  const lo = Math.min(base * 0.5, ...vals);
  const hi = Math.max(base * 1.5, ...vals);
  const x = (i: number) => (i / (vals.length - 1)) * 60;
  const y = (v: number) => 17 - ((v - lo) / (hi - lo || 1)) * 16;
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 60 18" preserveAspectRatio="none">
    <line x1="0" x2="60" y1="${y(base).toFixed(1)}" y2="${y(base).toFixed(1)}" class="spark-base"/>
    <polyline points="${pts}" class="spark-line"/></svg>`;
}

export function showError(e: unknown): void {
  const msg = e instanceof Error ? `${e.message}\n\n${e.stack ?? ""}` : String(e);
  console.error(e);
  const box = document.createElement("pre");
  box.className = "error-box";
  box.textContent = "Something went wrong. Screenshot this for Claude (click to close):\n\n" + msg;
  box.onclick = () => box.remove();
  document.body.appendChild(box);
}

export function toast(text: string): void {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
