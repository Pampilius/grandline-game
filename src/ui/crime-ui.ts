// Crime UI (Milestone 7): the fence at the black market, the jail screen. State in, HTML out, plus wiring.
import type { GameState } from "../core/state";
import { toDate } from "../core/time";
import { fence, fencePrice, jailDay, jailOptions, type JailChoice, stolenGear } from "../systems/crime/crime";
import { gearDef } from "../systems/combat/gear";
import { app } from "./app";
import { esc, onClickAll } from "./dom";

export function fencePanel(state: GameState): string {
  const p = state.player!;
  if (p.location !== "blackMarket") return "";
  const hot = stolenGear(state);
  return `<section class="panel"><h2>The fence</h2>
    <p class="fine">No questions. Fences pay 30–60% of what a thing is worth. Honest shops may recognise stolen goods.</p>
    ${hot.length ? `<div class="chips">${hot.map((g) => `<button class="mini" data-fence="${g.uid}">${esc(g.name ?? gearDef(g).name)} (~${fencePrice(g)} b)</button>`).join("")}</div>` : `<p class="fine">You have nothing he'd want.</p>`}
  </section>`;
}

export function jailScreen(state: GameState, log: string[]): string {
  const p = state.player!;
  const j = state.crime.jail!;
  const d = toDate(state.time).dayIndex;
  return `<main class="death captive">
    <h1>${j.labour ? "Hard labour" : "In jail"}</h1>
    <p class="cause">For ${esc(j.reason)}. Day ${d - j.since + 1}; ${Math.max(0, j.until - d)} days to go.</p>
    <p class="fine">Hunger ${Math.round(p.needs.hunger)} · Energy ${Math.round(p.needs.energy)} · Stress ${Math.round(p.needs.stress)} · Money ${Math.floor(p.money)} b</p>
    ${log.length ? `<section class="panel"><div class="msgs">${log.slice(-6).map((l) => `<p>${esc(l)}</p>`).join("")}</div></section>` : ""}
    <div class="jail-opts">${jailOptions(state).map((o, i) => `<button data-jail="${o.id}" ${o.blocked ? `disabled title="${esc(o.blocked)}"` : ""} class="${i === 0 ? "primary" : ""}">${esc(o.label)}${o.blocked ? ` <span class="fine">(${esc(o.blocked)})</span>` : ""}</button>`).join("")}</div>
    <p class="fine">Escaping needs Lockpicking, Stealth and Agility, and makes you a wanted runaway. A greedy guard can be bought.</p>
  </main>`;
}

export function wireJail(root: ParentNode, log: string[], rerender: () => void): void {
  const s = app.state;
  if (!s?.player) return;
  onClickAll(root, "[data-jail]", (el) => {
    app.change(() => { log.push(...jailDay(s, app.rng!, el.dataset.jail as JailChoice)); });
    rerender();
  });
}

export function wireCrime(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  onClickAll(root, "[data-fence]", (el) => app.change(() => message([fence(s, app.rng!, Number(el.dataset.fence))])));
}
