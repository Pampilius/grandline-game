import { diffGains, gainsLine, snapshot } from "../systems/player/gains";
import { rememberGains, setLatestGains } from "./gains-ui";
import { debugPirates } from "../systems/sea/heist";
import { debugDerelict, debugDock } from "../systems/sea/shipwright";
import { departedScreen, seaPanel, wireSea } from "./sea-ui";
import { addVessel, debugSloop, newSea } from "../systems/sea/ships";
import { debugJail } from "../systems/crime/crime";
import { fencePanel, jailScreen, wireCrime, wireJail } from "./crime-ui";
import { recruit as recruitFollower } from "../systems/people/followers";
import { buildingServicesPanel, wireBuilding } from "./building-ui";
import { moneyPanel, wireMoney } from "./money-ui";
import { debugCollectors as resolveDebugCollectors } from "../systems/money/bank";
import { FAUNA } from "../data/fauna";
import { CREATURES, type CreatureDef } from "../data/creatures";
import { type TalentDef, TALENT_IDS, TALENTS } from "../data/talents";
import { checkTalents } from "../systems/growth/talents";
import { boosterShopPanel, talentsSection, wireTalents } from "./growth-ui";
// Main screen: top bar (date, time, weather, tide), time controls, tabs, debug panel.
import { validateState } from "../core/state";
import { formatClock, formatDate, minutesToNextHigh, tideState, toDate } from "../core/time";
import { isMarketDay } from "../systems/simulation";
import { describeWeather } from "../systems/weather";
import { app, SPEED_LABELS, type Speed } from "./app";
import { byId, esc, maybeById, onClickAll, root } from "./dom";
import { ledgerTab, marketTab, newsTab, villageTab } from "./tabs";
import { characterTab, deathScreen, hereTab, pickCounter, VERBS, youSidebar } from "./player-panels";
import { wireFollowers, conversationPanel, eventModal, peopleHere, peopleTab, type TalkView } from "./people-panels";
import type { TalkKind } from "../systems/people/conversation";
import { showPlayerCreation } from "./player-creation";
import { boardOverlay, boardTab, hasBoardOverlay, wireBoard, wireBoardOverlay } from "./board-ui";
import { captiveScreen, fightingSection, gearShopPanel, hasIslandOverlay, islandOverlay, islandView, mapTab, wireCaptive, wireIsland, wireIslandOverlay } from "./island-ui";
import { availableActions } from "../systems/player/actions";
import { buy, sell } from "../systems/player/shop";
import { injure } from "../systems/player/health";
import { maxPartHp } from "../systems/player/health";
import { BODY_PARTS } from "../systems/player/types";
import { peopleAt } from "../systems/people/schedule";
import { changeCloseness } from "../systems/people/talk";
import { leadersMonthly } from "../systems/people/leaders";
import { enterVillage, leaveVillage } from "../systems/island/travel";
import { makeGroup } from "../systems/island/groups";
import { addGear, equip } from "../systems/combat/gear";
import { duplicate, makeContract } from "../systems/board/contracts";
import { fire as fireEvent } from "../systems/board/events";
import { newItem } from "../systems/board/deeds";
import type { GoodId } from "../data/goods";
import type { LocationId } from "../data/locations";
import { toast } from "./dom";
import { showTitle } from "./title";

type Tab = "here" | "you" | "people" | "board" | "map" | "village" | "ledger" | "market" | "news";
const TABS: Tab[] = ["here", "you", "people", "board", "map", "village", "ledger", "market", "news"];
const captiveLog: string[] = [];
let talk: TalkView | null = null;
let tab: Tab = "here";
let lastMessages: string[] = [];
/** How many times to repeat the next action on the Here tab (a simple routine). */
let repeatTimes = 1;
let debugOpen = false;

export function showMain(): void {
  app.show({ render, onTick });
}

function render(): void {
  const s = app.state;
  if (!s) return showTitle();
  if (!s.player) return showPlayerCreation();
  if (s.player.dead) return renderDeath();
  if (s.player.captive) return renderCaptive();
  if (s.sea?.departed) return renderDeparted();
  if (s.crime?.jail) return renderJail();
  captureLog(s);
  root().innerHTML = `
    <header class="bar" id="topbar">${topBar()}</header>
    <nav class="controls">
      <div class="seg" id="speeds">${([0, 1, 2, 3] as Speed[]).map((sp) =>
        `<button data-speed="${sp}" class="${app.speed === sp ? "active" : ""}" title="${SPEED_LABELS[sp]}">${speedIcon(sp)}</button>`).join("")}</div>
      <button id="plus-hour">+1 hour</button>
      <button id="plus-day">+1 day</button>
      <span class="spacer"></span>
      <div class="seg tabs">${TABS.map((t) =>
        `<button data-tab="${t}" class="${tab === t ? "active" : ""}">${tabLabel(t)}</button>`).join("")}</div>
      <span class="spacer"></span>
      <button id="keys-btn" title="Keyboard shortcuts (?)">⌨</button>
      <button id="export">Export save</button>
      <button id="menu">Menu</button>
      <button id="debug">Debug</button>
    </nav>
    <div class="with-side">
      <div id="side">${youSidebar(s)}</div>
      <main class="content" id="tab-content">${tabHtml()}</main>
      <div id="logbook">${logbookHtml()}</div>
    </div>
    ${keysOpen ? keysHelp() : ""}
    ${debugOpen ? debugPanel() : ""}
    <div id="overlay">${overlayHtml()}</div>`;

  onClickAll(root(), "[data-speed]", (el) => { app.setSpeed(Number(el.dataset.speed) as Speed); render(); });
  byId("keys-btn").onclick = () => { keysOpen = !keysOpen; render(); };
  installKeys();
  installMenus();
  onClickAll(root(), "[data-tab]", (el) => { tab = el.dataset.tab as Tab; render(); });
  byId("plus-hour").onclick = () => app.advanceBy(60);
  byId("plus-day").onclick = () => app.advanceBy(24 * 60);
  byId("export").onclick = () => app.exportSave();
  byId("menu").onclick = () => { app.setSpeed(0); showTitle(); };
  byId("debug").onclick = () => { debugOpen = !debugOpen; render(); };
  wireTab();
  wireOverlay();
  if (debugOpen) wireDebug();
}

function overlayHtml(): string {
  const s = app.state;
  if (!s?.player) return "";
  if (hasIslandOverlay(s)) return islandOverlay(s);
  if (hasBoardOverlay(s)) return boardOverlay(s);
  if (talk) return conversationPanel(s, talk);
  const e = s.people.events[0];
  if (e) {
    if (app.speed !== 0) app.setSpeed(0);
    return eventModal(e, s.people.events.length - 1);
  }
  return "";
}

function refreshOverlay(): void {
  const o = maybeById("overlay");
  if (!o) return;
  o.innerHTML = overlayHtml();
  wireOverlay();
}

function wireOverlay(): void {
  const o = maybeById("overlay");
  const s = app.state;
  if (!o || !s) return;
  wireIslandOverlay(o, islandHooks);
  wireBoardOverlay(o, () => render(), (lines) => { lastMessages = lines; app.mapMessages.push(...lines); });
  const ok = o.querySelector<HTMLElement>("#event-ok");
  if (ok) ok.onclick = () => { s.people.events.shift(); app.persist(); refreshOverlay(); };
  const all = o.querySelector<HTMLElement>("#event-all");
  if (all) all.onclick = () => { s.people.events = []; app.persist(); refreshOverlay(); };
  if (!talk) return;
  const close = o.querySelector<HTMLElement>("#talk-close");
  if (close) close.onclick = () => { talk = null; render(); };
  const say = (kind: TalkKind, arg?: number | GoodId | "coin") => {
    if (!talk) return;
    const id = talk.npcId;
    const out = app.talk(id, kind, arg);
    if (out && talk) {
      talk.transcript.push(...out.lines);
      talk.sub = null;
    }
    if (app.state?.player?.dead || app.state?.player?.fight) { talk = null; render(); return; }
    render();
    const tr = maybeById("transcript");
    if (tr) tr.scrollTop = tr.scrollHeight;
  };
  onClickAll(o, "[data-say]", (el) => {
    const kind = el.dataset.say as TalkKind;
    if (kind === "gift" || kind === "other" || kind === "lesson") { talk!.sub = kind; refreshOverlay(); return; }
    say(kind);
  });
  onClickAll(o, "[data-sub]", () => { talk!.sub = null; refreshOverlay(); });
  onClickAll(o, "[data-gift]", (el) => say("gift", el.dataset.gift as GoodId | "coin"));
  onClickAll(o, "[data-ask]", (el) => say("other", Number(el.dataset.ask)));
  onClickAll(o, "[data-lesson]", (el) => say("lesson", Number(el.dataset.lesson)));
}

function wireTab(): void {
  const s = app.state;
  const c = maybeById("tab-content");
  if (!s?.player || !c) return;
  wireIsland(c, islandHooks);
  wireTalents(c, (lines) => { lastMessages = lines; });
  wireMoney(c, (lines) => { lastMessages = lines; });
  wireCrime(c, (lines) => { lastMessages = lines; });
  wireSea(c, (lines) => { lastMessages = lines; });
  wireFollowers(c, (lines) => { lastMessages = lines; });
  wireBuilding(c, (lines) => { if (app.state?.player?.map) app.mapMessages.push(...lines); else lastMessages = lines; });
  wireBoard(c, () => render());
  onClickAll(c, "[data-act]", (el) => {
    const a = availableActions(s)[Number(el.dataset.act)];
    if (!a) return;
    app.setSpeed(0);
    const before = snapshot(s);
    const out = repeatTimes > 1 ? app.doRepeat(a.id, repeatTimes) : app.doAction(a);
    if (out) {
      const g = app.state?.player ? diffGains(app.state, before) : [];
      setLatestGains(g);
      rememberGains(a.id, g);
      showMessages(out.messages, out.advance.message, gainsLine(g));
    }
  });
  onClickAll(c, "[data-repeat]", (el) => { repeatTimes = Number(el.dataset.repeat); render(); });
  onClickAll(c, "[data-go]", (el) => {
    app.setSpeed(0);
    const out = app.goTo(el.dataset.go as LocationId);
    setLatestGains([]);
    if (out) {
      tab = "here";
      showMessages(out.messages, out.advance.message);
    }
  });
  onClickAll(c, "[data-verb]", (el) => toggleMenu(el.dataset.verb!));
  onClickAll(c, "[data-counter]", (el) => { if (app.state?.player) { pickCounter(app.state.player.location, Number(el.dataset.counter)); render(); } });
  onClickAll(c, "[data-pmenu]", (el) => toggleMenu(`p${el.dataset.pmenu}`));
  onClickAll(c, "[data-qtalk]", (el) => {
    const [id, kind] = el.dataset.qtalk!.split(":");
    app.setSpeed(0);
    const s0 = app.state!;
    const n = s0.people.npcs.find((x) => x.id === Number(id));
    const before = snapshot(s0);
    const out = app.talk(Number(id), kind as TalkKind);
    if (!out) return;
    if (app.state?.player) setLatestGains(diffGains(app.state, before));
    const who = n ? n.first : "They";
    lastMessages = out.lines.map((l) => (l.who === "you" ? `You: ${l.text}` : l.who === "them" ? `${who}: ${l.text}` : l.text));
    render();
  });
  onClickAll(c, "[data-talk]", (el) => {
    app.setSpeed(0);
    talk = { npcId: Number(el.dataset.talk), transcript: [], sub: null };
    refreshOverlay();
  });
  onClickAll(c, "[data-buy]", (el) => trade("buy", el.dataset.buy as GoodId, el.dataset.q ?? "1"));
  onClickAll(c, "[data-sell]", (el) => trade("sell", el.dataset.sell as GoodId, el.dataset.q ?? "1"));
}

function trade(kind: "buy" | "sell", g: GoodId, q: string): void {
  const s = app.state;
  const p = s?.player;
  if (!s || !p) return;
  app.change(() => {
    const qty = q === "all" ? Math.floor((p.inventory[g] ?? 0) * 100) / 100 : Number(q);
    const r = kind === "buy" ? buy(s, p, p.location, g, qty) : sell(s, p, p.location, g, qty);
    lastMessages = [r.message];
  });
}

function showMessages(msgs: string[], extra: string | null, gains = ""): void {
  lastMessages = extra ? [...msgs, extra] : msgs;
  if (app.state?.player) {
    captureLog(app.state);
    if (gains) logLine(app.state.time, `→ ${gains}`);
    const lb = maybeById("logbook");
    if (lb) lb.innerHTML = logbookHtml();
  }
  const c = maybeById("tab-content");
  if (c && tab === "here" && app.state?.player && !app.state.player.dead) {
    c.innerHTML = tabHtml();
    wireTab();
  } else render();
}

const islandHooks = {
  render: () => render(),
  message: (lines: string[]) => { lastMessages = lines; app.mapMessages.push(...lines); render(); },
};

function renderDeparted(): void {
  const s = app.state!;
  app.setSpeed(0);
  app.persist();
  root().innerHTML = departedScreen(s);
  byId("dep-export").onclick = () => app.exportSave();
  byId("dep-new").onclick = () => {
    s.player = null;
    s.sea = newSea();
    lastMessages = [];
    tab = "here";
    app.persist();
    showPlayerCreation();
  };
  byId("dep-title").onclick = () => showTitle();
}

const jailLog: string[] = [];
function renderJail(): void {
  const s = app.state!;
  app.setSpeed(0);
  root().innerHTML = jailScreen(s, jailLog);
  wireJail(root(), jailLog, () => {
    if (!app.state?.crime.jail) { lastMessages = [...jailLog.slice(-3)]; jailLog.length = 0; tab = "here"; }
    render();
  });
}

function renderCaptive(): void {
  const s = app.state!;
  app.setSpeed(0);
  root().innerHTML = captiveScreen(s, captiveLog);
  wireCaptive(root(), captiveLog, () => {
    if (!app.state?.player?.captive) { captiveLog.length = 0; tab = "here"; }
    render();
  });
}

function renderDeath(): void {
  const s = app.state!;
  app.setSpeed(0);
  root().innerHTML = deathScreen(s);
  byId("death-load").onclick = () => {
    const r = app.loadSaved();
    if (!r.ok) { toast(r.error ?? "No save found."); return; }
    lastMessages = ["You loaded your last save."];
    tab = "here";
    render();
  };
  byId("death-new").onclick = () => {
    s.player = null;
    lastMessages = [];
    tab = "here";
    app.persist();
    showPlayerCreation();
  };
  byId("death-title").onclick = () => showTitle();
}

function onTick(daysPassed: number, hourChanged: boolean): void {
  const s = app.state;
  if (s?.player?.dead) return renderDeath();
  const bar = maybeById("topbar");
  if (bar) bar.innerHTML = topBar();
  const side = maybeById("side");
  if (side && s?.player) side.innerHTML = youSidebar(s);
  if (s?.player) {
    const before = logbook.length;
    captureLog(s);
    const lb = maybeById("logbook");
    if (lb && logbook.length !== before) lb.innerHTML = logbookHtml();
  }
  if ((s?.people.events.length || s?.board.events.length) && !talk && !maybeById("event-ok") && !maybeById("overlay")?.querySelector("[data-story]")) refreshOverlay();
  // Redraw tab content when something it shows may have changed.
  const onMap = !!s?.player?.map && (tab === "here" || tab === "map");
  const needs = onMap || daysPassed > 0 || (hourChanged && (tab === "village" || tab === "here" || tab === "you"));
  if (needs) {
    const c = maybeById("tab-content");
    if (c) {
      const scroll = c.scrollTop;
      c.innerHTML = tabHtml();
      c.scrollTop = scroll;
      wireTab();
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
    <span>${dial(d.hour, d.minute)} <span class="clock">${formatClock(s.time)}</span> <span class="fine">${d.phase}</span></span>
    <span>${esc(formatDate(s.time))}</span>
    <span>${esc(describeWeather(s.weather))}</span>
    <span title="Next high tide in about ${nextHigh} h">Tide: ${tide}</span>
    ${market}${trader}`;
}

function tabHtml(): string {
  const s = app.state;
  if (!s) return "";
  switch (tab) {
    case "here": return s.player ? (s.player.map ? islandView(s) : hereTab(s, lastMessages, peopleHere(s), repeatTimes, [gearShopPanel(s), boosterShopPanel(s), moneyPanel(s), seaPanel(s), buildingServicesPanel(s), fencePanel(s)])) : "";
    case "map": return s.player ? mapTab(s) : "";
    case "board": return s.player ? boardTab(s) : "";
    case "people": return s.player ? peopleTab(s) : "";
    case "you": return s.player ? characterTab(s) + fightingSection(s) + talentsSection(s) : "";
    case "village": return villageTab(s, !!s.player);
    case "ledger": return ledgerTab(s);
    case "market": return marketTab(s);
    case "news": return newsTab(s);
  }
}

function tabLabel(t: Tab): string {
  const label = { here: "Here", you: "Character", people: "People", board: "Board", map: "Chart", village: "Village", ledger: "Ledger", market: "Market", news: "News" }[t];
  const k = TAB_KEYS[t];
  const i = label.toLowerCase().indexOf(k);
  return i < 0 ? label : `${esc(label.slice(0, i))}<u>${esc(label[i]!)}</u>${esc(label.slice(i + 1))}`;
}

// ---------- Context menus ----------
function openMenuEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".ctx-menu:not([hidden])");
}

function closeMenus(): void {
  document.querySelectorAll<HTMLElement>(".ctx-menu").forEach((m) => { m.hidden = true; });
  document.querySelectorAll<HTMLElement>(".verb.open, .person.open").forEach((b) => b.classList.remove("open"));
}

function toggleMenu(id: string): void {
  const m = document.querySelector<HTMLElement>(`.ctx-menu[data-menu="${id}"]`);
  if (!m) return;
  const was = !m.hidden;
  closeMenus();
  if (was) return;
  m.hidden = false;
  m.previousElementSibling?.classList.add("open");
  // Keep it on screen.
  const r = m.getBoundingClientRect();
  if (r.right > window.innerWidth - 8) m.style.left = `${Math.min(0, window.innerWidth - 8 - r.right)}px`;
}

let menusInstalled = false;
function installMenus(): void {
  if (menusInstalled) return;
  menusInstalled = true;
  document.addEventListener("mousedown", (e) => {
    const t = e.target as HTMLElement | null;
    if (!t?.closest(".verb-wrap, .person-wrap")) closeMenus();
  });
}

// ---------- Hotkeys ----------
const TAB_KEYS: Record<Tab, string> = { here: "h", you: "c", people: "p", board: "b", map: "a", village: "v", ledger: "l", market: "m", news: "n" };
let keysOpen = false;
let keysInstalled = false;

function keysHelp(): string {
  return `<aside class="panel keys-help"><h2>Keyboard</h2><dl class="facts tight">
    <dt><kbd>Space</kbd></dt><dd>Pause / go</dd>
    <dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Slow, normal, fast</dd>
    <dt><kbd>+</kbd></dt><dd>An hour passes</dd>
    ${TABS.map((t) => `<dt><kbd>${TAB_KEYS[t].toUpperCase()}</kbd></dt><dd>${esc(tabLabel(t).replace(/<\/?u>/g, ""))}</dd>`).join("")}
    ${VERBS.map((v) => `<dt><kbd>${v.key.toUpperCase()}</kbd></dt><dd>${esc(v.label)} menu (Here)</dd>`).join("")}
    <dt><kbd>1</kbd>–<kbd>9</kbd></dt><dd>Pick from an open menu</dd>
    <dt><kbd>Esc</kbd></dt><dd>Close a window or menu</dd>
    <dt><kbd>?</kbd></dt><dd>This help</dd></dl></aside>`;
}

function installKeys(): void {
  if (keysInstalled) return;
  keysInstalled = true;
  document.addEventListener("keydown", (e) => {
    const s = app.state;
    if (!s?.player || s.player.dead || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
    if (!maybeById("tab-content")) return;
    const k = e.key.toLowerCase();
    const menu = openMenuEl();
    if (menu) {
      if (k === "escape") { closeMenus(); return; }
      if (/^[1-9]$/.test(k)) {
        e.preventDefault();
        const items = Array.from(menu.querySelectorAll<HTMLButtonElement>("button.action"));
        const b = items[Number(k) - 1];
        if (b && !b.disabled) b.click();
        return;
      }
    }
    if (tab === "here" && !s.player.map && !talk && !maybeById("overlay")?.innerHTML.trim()) {
      const verb = VERBS.find((v) => v.key === k);
      if (verb && document.querySelector(`[data-verb="${verb.id}"]`)) { toggleMenu(verb.id); return; }
    }
    if (k === "escape") {
      if (talk) { talk = null; render(); } else if (keysOpen || debugOpen) { keysOpen = false; debugOpen = false; render(); }
      return;
    }
    if (talk || maybeById("overlay")?.innerHTML.trim()) return;
    if (k === " ") { e.preventDefault(); app.setSpeed(app.speed === 0 ? 1 : 0); render(); return; }
    if (k === "1" || k === "2" || k === "3") { app.setSpeed(Number(k) as Speed); render(); return; }
    if (k === "+" || k === "=") { app.advanceBy(60); return; }
    if (k === "?") { keysOpen = !keysOpen; render(); return; }
    const to = TABS.find((x) => TAB_KEYS[x] === k);
    if (to) { tab = to; render(); }
  });
}

// ---------- The ship's log ----------
interface LogLine { t: number; text: string; fresh: boolean }
const logbook: LogLine[] = [];
let loggedMsgs: string[] | null = null;
let loggedMapTail = "";
const seenEvents = new WeakSet<object>();

function logLine(t: number, text: string): void {
  if (!text) return;
  // The same line often arrives twice (as an action result and as a map message): write it once.
  if (logbook.slice(-6).some((l) => l.text === text && Math.abs(l.t - t) <= 5)) return;
  logbook.push({ t, text, fresh: true });
  if (logbook.length > 150) logbook.splice(0, logbook.length - 150);
}

/** Everything that happens to you ends up in the log: action results, the map's messages, events. */
function captureLog(s: NonNullable<typeof app.state>): void {
  for (const l of logbook) l.fresh = false;
  if (lastMessages !== loggedMsgs) { for (const m of lastMessages) logLine(s.time, m); loggedMsgs = lastMessages; }
  const mm = app.mapMessages;
  if (mm.length) {
    const at = mm.lastIndexOf(loggedMapTail);
    for (const m of mm.slice(at + 1)) logLine(s.time, m);
    loggedMapTail = mm[mm.length - 1]!;
  }
  for (const e of s.people.events) if (!seenEvents.has(e)) { seenEvents.add(e); logLine(e.t ?? s.time, `${e.title}: ${e.text}`); }
}

function logbookHtml(): string {
  const items = [...logbook].reverse().slice(0, 80);
  return `<aside class="panel logbook"><h2>Ship's log <span class="fine">${logbook.length ? "" : "empty"}</span></h2>
    <ol>${items.map((l) => `<li class="${l.fresh ? "fresh" : ""}"><span class="when">${esc(formatDate(l.t))}, ${formatClock(l.t)}</span>${esc(l.text)}</li>`).join("") || `<li class="fine">Whatever happens to you is written here.</li>`}</ol></aside>`;
}

/** A little brass clock face for the top bar. */
function dial(hour: number, minute: number): string {
  const a = ((hour % 12) + minute / 60) * 30, b = minute * 6;
  const hand = (deg: number, len: number, w: number) => { const r = (deg - 90) * Math.PI / 180; return `<line x1="12" y1="12" x2="${12 + Math.cos(r) * len}" y2="${12 + Math.sin(r) * len}" stroke="#2a1f16" stroke-width="${w}" stroke-linecap="round"/>`; };
  const night = hour >= 20 || hour < 6;
  return `<svg class="dial" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${night ? "#8a8aa0" : "#f1e4c6"}" stroke="#d6a64a" stroke-width="2"/>${hand(a, 6, 2)}${hand(b, 9, 1.2)}</svg>`;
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
      <p class="fine">Skips move the village only. You don't eat, heal or work (you still age).</p>
      <button id="dbg-7">Skip 7 days</button>
      <button id="dbg-30">Skip 30 days</button>
      <button id="dbg-120">Skip 1 year</button>
      <button id="dbg-trader">Bring a trader tomorrow</button>
      <button id="dbg-storm">Make today stormy</button>
      ${s?.player ? `<h3>You</h3>
      <button id="dbg-fate">Reveal hidden fate (cheat)</button>
      <button id="dbg-money">+100 b</button>
      <button id="dbg-heal">Heal fully, fill needs</button>
      <button id="dbg-hurt">Give yourself a bad cut</button>
      <h3>People</h3>
      <button id="dbg-meet">Meet everyone here (+20 closeness)</button>
      <button id="dbg-leaders">People in charge act now</button>
      <button id="dbg-festival">Festival today</button>
      <button id="dbg-curfew">Curfew for 7 days</button>
      <h3>Island and fighting</h3>
      <button id="dbg-wolves">A pack near me (wolves, hyenas…)</button>
      <button id="dbg-bandits">Bandits near me</button>
      <button id="dbg-reveal">Reveal the whole island</button>
      <button id="dbg-gear">Cutlass, jerkin, bandages, medicine</button>
      <button id="dbg-xp">+500 style XP each</button>
      <button id="dbg-bow">Hunting bow, 40 arrows, 40 stones</button>
      <button id="dbg-books">Five books, Literacy 40</button>
      <button id="dbg-talents">Earn every talent (level 1)</button>
      <button id="dbg-debt">An overdue loan (collectors come)</button>
      <button id="dbg-follow">Two close friends follow you</button>
      <button id="dbg-rowboat">A rowboat at the docks</button>
      <button id="dbg-dock">A dock, Shipwright 45, tools</button>
      <button id="dbg-derelict">A wrecked sloop on the shoals</button>
      <button id="dbg-pirates">Pirates at anchor, recruiting</button>
      <button id="dbg-sloop">A sloop at the docks, a deckhand, provisions, Sailing 20, fair weather</button>
      <button id="dbg-suspect">Suspicion 80 (the militia take an interest)</button>
      <button id="dbg-arrest">Thrown in jail (3 days, burglary)</button>
      <button id="dbg-builder">Builder: skills 50, tools, 2000 b, ladder unlocked</button>
      <h3>Board</h3>
      <button id="dbg-contracts">Post 5 contracts</button>
      <button id="dbg-event">Next story event</button>
      <button id="dbg-auction">Market day now, 10:00, with lots</button>
      <button id="dbg-money500">+500 b</button>` : ""}
      <button id="dbg-reset" class="danger">Delete save &amp; restart</button>
    </aside>`;
}

function wireDebug(): void {
  byId("dbg-7").onclick = () => app.debugSkip(7 * 1440);
  byId("dbg-30").onclick = () => app.debugSkip(30 * 1440);
  byId("dbg-120").onclick = () => app.debugSkip(120 * 1440);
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
  const s0 = app.state;
  if (s0?.player) {
    const p = s0.player;
    byId("dbg-fate").onclick = () => {
      if (!p.hidden.revealed && !window.confirm("This is a cheat. Reveal your hidden personality and Conqueror's fate? It can't be hidden again.")) return;
      p.hidden.revealed = true;
      tab = "you";
      app.persist();
      render();
    };
    byId("dbg-money").onclick = () => app.change(() => { p.money += 100; });
    byId("dbg-heal").onclick = () => app.change(() => {
      p.health.injuries = [];
      p.health.blood = 100;
      for (const b of BODY_PARTS) p.health.parts[b] = maxPartHp(p, b, s0.time);
      p.needs = { hunger: 100, energy: 100, stress: 0 };
    });
    byId("dbg-hurt").onclick = () => app.change(() => { lastMessages = [`Debug: ${injure(p, app.rng!, "cut", 1)}`]; });
    byId("dbg-meet").onclick = () => app.change(() => {
      for (const { npc } of peopleAt(s0, p.location)) { npc.player.met = true; changeCloseness(npc, 20); }
    });
    byId("dbg-leaders").onclick = () => app.change(() => leadersMonthly(s0, app.rng!, toDate(s0.time).dayIndex));
    byId("dbg-festival").onclick = () => app.change(() => { s0.people.policy.festivalDay = toDate(s0.time).dayIndex; });
    byId("dbg-curfew").onclick = () => app.change(() => { s0.people.policy.curfewUntil = toDate(s0.time).dayIndex + 7; });
    const spawnNear = (kind: "pack" | "bandits") => app.change(() => {
      const id = kind === "pack" ? FAUNA[s0.village.area].packs[0]! : FAUNA[s0.village.area].bandits;
      if (!p.map) leaveVillage(s0);
      const g = makeGroup(s0, app.rng!, id, { x: p.map!.x, y: p.map!.y }, { x: p.map!.x, y: p.map!.y, r: 4 });
      if (g) { g.x = p.map!.x + 3.5; g.y = p.map!.y + 0.5; g.seen = true; s0.island.groups.push(g); app.mapMessages.push(`Debug: ${g.hp.length} ${kind === "pack" ? (CREATURES[id] as CreatureDef).plural : "bandits"} nearby.`); }
      tab = "here";
    });
    byId("dbg-wolves").onclick = () => spawnNear("pack");
    byId("dbg-bandits").onclick = () => spawnNear("bandits");
    byId("dbg-reveal").onclick = () => app.change(() => { s0.island.known = "1".repeat(s0.island.w * s0.island.h); for (const site of s0.island.sites) site.known = true; });
    byId("dbg-gear").onclick = () => app.change(() => {
      const c = addGear(p.combat, "cutlass", 1);
      const a = addGear(p.combat, "leatherJerkin", 1);
      equip(p, c.uid, "weapon");
      equip(p, a.uid, "armour");
      p.inventory.bandages = (p.inventory.bandages ?? 0) + 5;
      p.inventory.medicine = (p.inventory.medicine ?? 0) + 2;
    });
    byId("dbg-xp").onclick = () => app.change(() => { for (const st of Object.values(p.combat.styles)) st.xp += 500; });
    byId("dbg-rowboat").onclick = () => app.change(() => { addVessel(s0, app.rng!, "rowboat", "bought", 100, 75); lastMessages = ["A rowboat is moored at the docks. Head out onto the map and take her out."]; });
    byId("dbg-dock").onclick = () => app.change(() => { lastMessages = [debugDock(s0)]; });
    byId("dbg-derelict").onclick = () => app.change(() => { lastMessages = [debugDerelict(s0)]; });
    byId("dbg-pirates").onclick = () => app.change(() => { lastMessages = [debugPirates(s0, app.rng!)]; });
    byId("dbg-sloop").onclick = () => app.change(() => { if (p.map) enterVillage(s0); p.location = "harbour"; s0.weather.kind = "Clear"; lastMessages = [debugSloop(s0, app.rng!)]; });
    byId("dbg-suspect").onclick = () => app.change(() => { s0.crime.suspicion = 80; });
    byId("dbg-arrest").onclick = () => app.change(() => { if (p.map) enterVillage(s0); lastMessages = debugJail(s0); });
    byId("dbg-follow").onclick = () => app.change(() => {
      const d = toDate(s0.time).dayIndex;
      const pool = s0.people.npcs.filter((n) => !n.gone && !n.role && n.injured <= 0 && n.sick <= 0 && (d - n.born) / 120 >= 16 && (d - n.born) / 120 <= 50 && !p.followers.some((f) => f.npc === n.id));
      for (const n of pool.slice(0, 2 - p.followers.length)) { n.player.met = true; n.player.closeness = 60; lastMessages = [recruitFollower(s0, n, "friend")]; }
    });
    byId("dbg-builder").onclick = () => app.change(() => {
      for (const k of ["construction", "carpentry", "climbing", "camping", "stealth", "trapping", "farming", "shipwright"] as const) p.skills[k].level = Math.max(p.skills[k].level, 50);
      Object.assign(p.inventory, { tools: 2, rope: 2, hides: 2, iron: 1 });
      for (const b of ["leanTo", "treehouse", "hut"] as const) if (!p.building.built.includes(b)) p.building.built.push(b);
      p.money += 2000;
    });
    byId("dbg-debt").onclick = () => app.change(() => {
      const d = toDate(s0.time).dayIndex;
      s0.money.loans = [{ id: s0.money.nextLoanId++, principal: 60, owed: 70, rate: 0.08, taken: d - 20, due: d - 8, collateral: [], guarantor: null, stage: 2 }];
      if (p.map) enterVillage(s0);
      lastMessages = resolveDebugCollectors(s0);
    });
    byId("dbg-talents").onclick = () => app.change(() => {
      for (const id of TALENT_IDS) p.combat.counters[(TALENTS[id] as TalentDef).counter] = Math.max(p.combat.counters[(TALENTS[id] as TalentDef).counter] ?? 0, (TALENTS[id] as TalentDef).need[0]);
      lastMessages = checkTalents(s0);
    });
    byId("dbg-books").onclick = () => app.change(() => {
      for (const b of ["primer", "herbBook", "streetFighter", "footworkBook", "flurryBook"] as const) addGear(p.combat, b, 1);
      p.skills.literacy.level = Math.max(p.skills.literacy.level, 40);
    });
    byId("dbg-bow").onclick = () => app.change(() => {
      const b = addGear(p.combat, "huntingBow", 1);
      equip(p, b.uid, "weapon");
      p.combat.ammo.arrows = (p.combat.ammo.arrows ?? 0) + 40;
      p.combat.ammo.stones = (p.combat.ammo.stones ?? 0) + 40;
    });
    byId("dbg-contracts").onclick = () => app.change(() => { for (let i = 0; i < 8; i++) { const c = makeContract(s0, app.rng!); if (c && !duplicate(s0, c) && s0.board.contracts.filter((x) => x.status === "open").length < 5) s0.board.contracts.push(c); } tab = "board"; });
    byId("dbg-event").onclick = () => app.change(() => {
      const keys = ["firstJob", "bully", "mentor", "stranger", "lostChild", "curio", "firstFestival", "raidWarning", "raid", "shipwreck", "fever", "famousVisitor", "strangeTrader", "wanderingSmith", "oldSailor"];
      const next = keys.find((k) => !s0.board.done.includes(`dbg:${k}`)) ?? keys[0]!;
      s0.board.done.push(`dbg:${next}`);
      fireEvent(s0, app.rng!, next);
    });
    byId("dbg-auction").onclick = () => app.change(() => {
      const d = toDate(s0.time);
      s0.village.marketDay = d.dayIndex % 7;
      if (d.hour < 10 || d.hour >= 14) s0.time += ((10 - d.hour + 24) % 24) * 60 - d.minute;
      for (const id of ["silverCompass", "brassSpyglass", "huntersKnife"] as const) s0.board.lots.push({ id: s0.board.nextId++, item: { kind: "gear", item: newItem(s0, id, 1) }, seller: null, sellerName: "debug", start: 30, value: 150 });
      if (!p.map) p.location = s0.village.locations.includes("auctionHouse") ? "auctionHouse" : "square";
      tab = "board";
    });
    byId("dbg-money500").onclick = () => app.change(() => { p.money += 500; });
  }
  byId("dbg-reset").onclick = () => {
    if (!window.confirm("Delete your save and go back to the title screen?")) return;
    debugOpen = false;
    app.quitToTitle(true);
    showTitle();
  };
}
