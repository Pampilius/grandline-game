// Main screen: top bar (date, time, weather, tide), time controls, tabs, debug panel.
import { validateState } from "../core/state";
import { formatClock, formatDate, minutesToNextHigh, tideState, toDate } from "../core/time";
import { isMarketDay } from "../systems/simulation";
import { describeWeather } from "../systems/weather";
import { app, SPEED_LABELS, type Speed } from "./app";
import { byId, esc, maybeById, onClickAll, root } from "./dom";
import { ledgerTab, marketTab, newsTab, villageTab } from "./tabs";
import { showTitle } from "./title";

type Tab = "village" | "ledger" | "market" | "news";
let tab: Tab = "village";
let debugOpen = false;

export function showMain(): void {
  app.show({ render, onTick });
}

function render(): void {
  const s = app.state;
  if (!s) return showTitle();
  root().innerHTML = `
    <header class="bar" id="topbar">${topBar()}</header>
    <nav class="controls">
      <div class="seg" id="speeds">${([0, 1, 2, 3] as Speed[]).map((sp) =>
        `<button data-speed="${sp}" class="${app.speed === sp ? "active" : ""}" title="${SPEED_LABELS[sp]}">${speedIcon(sp)}</button>`).join("")}</div>
      <button id="plus-hour">+1 hour</button>
      <button id="plus-day">+1 day</button>
      <span class="spacer"></span>
      <div class="seg tabs">${(["village", "ledger", "market", "news"] as Tab[]).map((t) =>
        `<button data-tab="${t}" class="${tab === t ? "active" : ""}">${tabLabel(t)}</button>`).join("")}</div>
      <span class="spacer"></span>
      <button id="export">Export save</button>
      <button id="menu">Menu</button>
      <button id="debug">Debug</button>
    </nav>
    <main class="content" id="tab-content">${tabHtml()}</main>
    ${debugOpen ? debugPanel() : ""}`;

  onClickAll(root(), "[data-speed]", (el) => { app.setSpeed(Number(el.dataset.speed) as Speed); render(); });
  onClickAll(root(), "[data-tab]", (el) => { tab = el.dataset.tab as Tab; render(); });
  byId("plus-hour").onclick = () => app.advanceBy(60);
  byId("plus-day").onclick = () => app.advanceBy(24 * 60);
  byId("export").onclick = () => app.exportSave();
  byId("menu").onclick = () => { app.setSpeed(0); showTitle(); };
  byId("debug").onclick = () => { debugOpen = !debugOpen; render(); };
  if (debugOpen) wireDebug();
}

function onTick(daysPassed: number, hourChanged: boolean): void {
  const bar = maybeById("topbar");
  if (bar) bar.innerHTML = topBar();
  // Redraw tab content when something it shows may have changed.
  const needs = daysPassed > 0 || (hourChanged && tab === "village");
  if (needs) {
    const c = maybeById("tab-content");
    if (c) {
      const scroll = c.scrollTop;
      c.innerHTML = tabHtml();
      c.scrollTop = scroll;
    }
    if (debugOpen) {
      const d = maybeById("debug-state");
      if (d) d.innerHTML = stateCheck();
    }
  }
}

function topBar(): string {
  const s = app.state;
  if (!s) return "";
  const d = toDate(s.time);
  const tide = tideState(s.time, s.village.tideOffset);
  const nextHigh = Math.round(minutesToNextHigh(s.time, s.village.tideOffset) / 60);
  const market = isMarketDay(s) ? `<span class="tag good">Market day</span>` : "";
  const trader = s.world.trader ? `<span class="tag trade">Trader in port</span>` : "";
  return `
    <span class="village-title">${esc(s.village.name)}</span>
    <span>${esc(formatDate(s.time))}</span>
    <span class="clock">${formatClock(s.time)} <span class="fine">${d.phase}</span></span>
    <span>${esc(describeWeather(s.weather))}</span>
    <span title="Next high tide in about ${nextHigh} h">Tide: ${tide}</span>
    ${market}${trader}`;
}

function tabHtml(): string {
  const s = app.state;
  if (!s) return "";
  switch (tab) {
    case "village": return villageTab(s);
    case "ledger": return ledgerTab(s);
    case "market": return marketTab(s);
    case "news": return newsTab(s);
  }
}

function tabLabel(t: Tab): string {
  return { village: "Village", ledger: "Ledger", market: "Market", news: "News" }[t];
}

function speedIcon(sp: Speed): string {
  return ["⏸", "▶", "▶▶", "▶▶▶"][sp] ?? "";
}

// ---------- Debug panel ----------
function stateCheck(): string {
  const s = app.state;
  if (!s) return "";
  const p = validateState(s);
  return p.length === 0 ? "State check: ✅ healthy" : "State check: ❌ " + esc(p.join("; "));
}

function debugPanel(): string {
  const s = app.state;
  return `
    <aside class="panel debug">
      <h2>Debug</h2>
      <p id="debug-state">${stateCheck()}</p>
      <p class="fine">Seed ${s?.seed ?? ""}</p>
      <button id="dbg-7">Skip 7 days</button>
      <button id="dbg-30">Skip 30 days</button>
      <button id="dbg-120">Skip 1 year</button>
      <button id="dbg-trader">Bring a trader tomorrow</button>
      <button id="dbg-storm">Make today stormy</button>
      <button id="dbg-reset" class="danger">Delete save &amp; restart</button>
    </aside>`;
}

function wireDebug(): void {
  byId("dbg-7").onclick = () => app.advanceBy(7 * 1440);
  byId("dbg-30").onclick = () => app.advanceBy(30 * 1440);
  byId("dbg-120").onclick = () => app.advanceBy(120 * 1440);
  byId("dbg-trader").onclick = () => {
    const s = app.state;
    if (!s || s.world.trader) return;
    s.world.nextTraderDay = toDate(s.time).dayIndex + 1;
    app.persist();
  };
  byId("dbg-storm").onclick = () => {
    const s = app.state;
    if (!s) return;
    s.weather = { ...s.weather, kind: "Storm" };
    render();
  };
  byId("dbg-reset").onclick = () => {
    if (!window.confirm("Delete your save and go back to the title screen?")) return;
    debugOpen = false;
    app.quitToTitle(true);
    showTitle();
  };
}
