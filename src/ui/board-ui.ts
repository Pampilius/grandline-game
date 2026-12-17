// Notice board UI (Milestone 5): contracts, announcements, lost items, deeds, rankings,
// the auction, listings and buy orders, and story-event pop-ups with choices.
import { GOOD_IDS, GOODS, type GoodId } from "../data/goods";
import { RARITIES } from "../data/gear";
import { LOCATIONS } from "../data/locations";
import type { GameState } from "../core/state";
import { formatDate, MINUTES_PER_DAY, toDate } from "../core/time";
import { isMarketDay } from "../systems/simulation";
import {
  abandon, acceptBlocker, acceptContract, atBoard, collect, collectBlocker, haggle, held, openContracts, siteName,
} from "../systems/board/contracts";
import { itemName, itemValue, playerHasLost, returnLost, visibleDeeds } from "../systems/board/deeds";
import { openBottle, resolveStory } from "../systems/board/events";
import {
  auctionBlocker, auctionPlace, bid, buyListing, collectOrder, consign, currentLot, fillNpcOrder, hammer, increment, listYours, lotName, lotValue, postOrder, startAuction,
} from "../systems/board/market";
import type { Contract, LotItem } from "../systems/board/types";
import { npcById } from "../systems/people/gossip";
import { fullName } from "../systems/people/generate";
import { TIER_NAMES } from "../systems/people/tier";
import { gearDef } from "../systems/combat/gear";
import { app } from "./app";
import { esc, onClickAll } from "./dom";

let deedFilter: "all" | "tier3" | "finds" = "all";
let boardMsg: string[] = [];

function tierLabel(t: number): string {
  return t <= 0 ? "" : `Tier ${t} · ${TIER_NAMES[t] ?? ""}`;
}

function days(state: GameState, d: number | null): string {
  if (d === null) return "no deadline";
  const left = d - toDate(state.time).dayIndex;
  return left <= 0 ? "due today" : `${left} day${left === 1 ? "" : "s"} left`;
}

function contractCard(state: GameState, c: Contract, mine: boolean): string {
  const blocked = mine ? collectBlocker(state, c) : acceptBlocker(state, c);
  let target = "";
  if (mine) {
    if (c.kind === "deliver" || c.kind === "investigate" || c.kind === "clearBase") target = `Where: ${siteName(state, c.site).toLowerCase()} (marked on your map${state.island.sites.find((s) => s.id === c.site)?.known ? "" : " roughly"}).`;
    if (c.kind === "find") target = c.carrying ? "They're with you: bring them back to the village." : "Search the forest edge past the fields (marked “!” on your map, roughly).";
    if (c.kind === "hunt" || c.kind === "cull") target = "Look for it on the island (marked with a ring when you see it).";
    if (c.kind === "guard") target = `Keep watch at the ${LOCATIONS[c.location!].name.toLowerCase()} from 21:00.`;
    if (c.kind === "gather") target = `You have ${Math.floor(state.player!.inventory[c.good!] ?? 0)} of ${c.qty}.`;
    if (c.kind === "retrieve") target = "Beat whoever has it, or search where it is.";
  }
  const progress = c.need > 1 && mine ? ` · ${c.progress}/${c.need}` : "";
  const status = c.status === "ready" ? `<span class="tag good">Done: collect your pay</span>` : mine ? `<span class="tag">In progress${progress}</span>` : "";
  return `<div class="contract ${c.status}">
    <div class="row-between"><b>${esc(c.title)}</b><span class="pay">${c.pay} b</span></div>
    <p>${esc(c.text)}</p>
    <p class="fine">${esc(c.posterName)} · ${esc(tierLabel(c.tier))} · ${esc(days(state, c.deadline))} ${status}</p>
    ${target ? `<p class="fine">${esc(target)}</p>` : ""}
    <div class="row gap">${mine
      ? `<button data-collect="${c.id}" ${blocked ? "disabled" : ""} title="${esc(blocked ?? "")}" class="${c.status === "ready" ? "primary" : ""}">Collect pay</button><button class="mini" data-abandon="${c.id}">Give up</button>`
      : `<button data-accept="${c.id}" ${blocked ? "disabled" : ""} title="${esc(blocked ?? "")}">Take it</button><button data-haggle="${c.id}" ${c.haggled || !atBoard(state) ? "disabled" : ""}>Haggle</button>`}</div>
    ${blocked && !mine && atBoard(state) ? `<p class="fine warn-text">${esc(blocked)}</p>` : ""}
  </div>`;
}

export function boardTab(state: GameState): string {
  const p = state.player!;
  const b = state.board;
  const here = atBoard(state);
  const mine = held(state);
  const open = openContracts(state);
  const announcements = state.log.filter((l) => l.kind === "people").slice(-6).reverse();
  const lost = b.lost.filter((l) => l.noticed && l.holder.kind !== "returned").slice(-8).reverse();
  let deeds = visibleDeeds(state);
  if (deedFilter === "tier3") deeds = deeds.filter((d) => d.tier >= 3);
  if (deedFilter === "finds") deeds = deeds.filter((d) => d.kind === "find" && d.rarity && RARITIES.indexOf(d.rarity as never) >= 1);
  const rank = b.rankings[b.rankings.length - 1];
  const rival = b.rival !== null ? npcById(state, b.rival) : undefined;
  return `<div class="board-grid">
    <div class="stack">
      <section class="panel">
        <h2>Notice board</h2>
        <p class="fine">${here ? "You're standing at the board in the square." : `The board is in the square. You can read what you remember of it, but to take work, collect pay or trade you need to be there.${p.map ? "" : ` <button class="mini" data-go="square">Go to the square</button>`}`}</p>
        ${boardMsg.length ? `<div class="msgs">${boardMsg.map((m) => `<p>${esc(m)}</p>`).join("")}</div>` : ""}
        <h3>Your contracts (${mine.length} of 2)</h3>
        ${mine.map((c) => contractCard(state, c, true)).join("") || `<p class="fine">None. You can hold two at a time.</p>`}
        <h3>On offer</h3>
        ${open.map((c) => contractCard(state, c, false)).join("") || `<p class="fine">Nothing posted right now. Check back in a day or two.</p>`}
      </section>
      <section class="panel">
        <h2>Lost and stolen</h2>
        ${lost.map((l) => `<div class="contract"><b>${esc(itemName(l.item))}</b> <span class="fine">${esc(gearDef(l.item).rarity ?? "")} · reward ${l.reward} b · ${esc(l.ownerName)}</span><p class="fine">${esc(l.hint)}${l.holder.kind === "fence" ? " (Rumour says a fence has it now: watch the auction.)" : ""}</p>
          ${playerHasLost(state, l.id) ? `<button data-return="${l.id}" ${here ? "" : "disabled title=\"At the notice board\""}>Return it (${l.reward} b)</button>` : ""}</div>`).join("") || `<p class="fine">No notices.</p>`}
      </section>
      <section class="panel">
        <h2>Announcements</h2>
        <ul class="plain">${announcements.map((l) => `<li><span class="fine">${esc(formatDate(l.t))}:</span> ${esc(l.text)}</li>`).join("") || "<li class=\"fine\">Nothing new.</li>"}</ul>
      </section>
    </div>
    <div class="stack">
      ${marketPanel(state)}
      <section class="panel">
        <h2>Rankings ${rank ? `<span class="fine">(posted ${esc(formatDate((rank.month + 1) * 30 * MINUTES_PER_DAY - MINUTES_PER_DAY))})</span>` : ""}</h2>
        ${rank ? `<h3>Strongest in the village</h3><ol>${rank.strongest.map((e) => `<li class="${e.id === -1 ? "you-row" : e.id === b.rival ? "rival-row" : ""}">${esc(e.name)} <span class="fine">${e.score}${e.id === b.rival ? " · your rival" : ""}</span></li>`).join("")}</ol>
          <h3>Top hunters this month</h3><ol>${rank.hunters.map((e) => `<li class="${e.id === -1 ? "you-row" : ""}">${esc(e.name)} <span class="fine">${e.kills} kills</span></li>`).join("") || "<li class=\"fine\">Nobody hunted.</li>"}</ol>
          ${rank.finds.length ? `<h3>Notable finds</h3><ul class="plain">${rank.finds.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}`
          : `<p class="fine">The first rankings go up at the end of the month.</p>`}
        ${rival ? `<p class="fine">Your rival: <b>${esc(fullName(rival))}</b>.</p>` : ""}
      </section>
      <section class="panel">
        <h2>Deeds</h2>
        <div class="seg small">${(["all", "tier3", "finds"] as const).map((f) => `<button data-deedf="${f}" class="${deedFilter === f ? "active" : ""}">${f === "all" ? "All" : f === "tier3" ? "Tier 3+" : "Rare finds"}</button>`).join("")}</div>
        <ul class="plain deeds">${deeds.slice(0, 25).map((d) => `<li><span class="fine">${esc(formatDate(d.day * MINUTES_PER_DAY))}</span> <b class="${d.whoId === -1 ? "good-text" : d.kind === "enemy" ? "bad-text" : ""}">${esc(d.who)}</b> ${esc(d.what)}${d.where ? ` <span class="fine">(${esc(d.where)})</span>` : ""}${d.tier >= 1 ? ` <span class="tag">T${d.tier}</span>` : ""}${d.rarity && d.rarity !== "Common" ? ` <span class="tag">${esc(d.rarity)}</span>` : ""}</li>`).join("") || "<li class=\"fine\">Nothing yet.</li>"}</ul>
      </section>
    </div>
  </div>`;
}

function marketPanel(state: GameState): string {
  const p = state.player!;
  const b = state.board;
  const here = atBoard(state);
  const day = toDate(state.time).dayIndex;
  const nextMarket = day + ((state.village.marketDay - (day % 7) + 7) % 7);
  const ab = auctionBlocker(state);
  const sellables: { key: string; label: string; item: LotItem }[] = [
    ...p.combat.gear.filter((g) => g.uid !== p.combat.equipped.weapon || true).map((g) => ({ key: `g${g.uid}`, label: `${itemName(g)} (~${itemValue(g)} b)`, item: { kind: "gear" as const, item: g } })),
    ...(Object.keys(p.inventory) as GoodId[]).filter((g) => (p.inventory[g] ?? 0) >= 1).map((g) => ({ key: `i${g}`, label: `${Math.floor(p.inventory[g] ?? 0)} ${GOODS[g].name.toLowerCase()}`, item: { kind: "goods" as const, good: g, qty: Math.floor(p.inventory[g] ?? 0) } })),
  ];
  return `<section class="panel">
    <h2>Auction, listings and orders</h2>
    <p class="fine">Auction: ${isMarketDay(state) ? "<b>today</b>" : esc(formatDate(nextMarket * MINUTES_PER_DAY))}, 10:00–14:00 at the ${auctionPlace(state) === "square" ? "square" : "auction house"}. ${b.lots.length} lot${b.lots.length === 1 ? "" : "s"}: ${esc(b.lots.slice(0, 6).map((l) => lotName(l.item)).join(", ") || "none yet")}.</p>
    <button id="auction-go" ${ab ? "disabled" : ""} title="${esc(ab ?? "")}">${ab ? esc(ab) : "Join the auction"}</button>
    <h3>Listing board</h3>
    <table class="table">${b.listings.map((l) => `<tr><td>${esc(lotName(l.item))}<div class="fine">${esc(l.sellerName)} · until ${esc(formatDate(l.until * MINUTES_PER_DAY))}</div></td><td class="num">${l.price} b</td><td class="btns"><button data-buylist="${l.id}" ${here && (l.seller === -1 || p.money >= l.price) ? "" : "disabled"}>${l.seller === -1 ? "Take down" : "Buy"}</button></td></tr>`).join("") || "<tr><td class=\"fine\">Nothing listed.</td></tr>"}</table>
    <h3>Buy orders</h3>
    <table class="table">${b.orders.map((o) => `<tr><td>${esc(o.buyer === -1 ? "You" : o.buyerName)}: ${o.qty} ${esc(GOODS[o.good].name.toLowerCase())} at ${o.price} b <div class="fine">${o.filled}/${o.qty} filled · until ${esc(formatDate(o.until * MINUTES_PER_DAY))}${o.buyer === -1 && o.held ? ` · ${o.held} waiting for you` : ""}</div></td>
      <td class="btns">${o.buyer === -1 ? `<button data-collectorder="${o.id}" ${here ? "" : "disabled"}>Collect</button>` : `<button data-fill="${o.id}" ${here && (p.inventory[o.good] ?? 0) >= 1 ? "" : "disabled"}>Sell to them</button>`}</td></tr>`).join("") || "<tr><td class=\"fine\">No orders.</td></tr>"}</table>
    ${here ? `<div class="trade-forms">
      <h3>Sell something</h3>
      <div class="row gap"><select id="sell-what">${sellables.map((x) => `<option value="${x.key}">${esc(x.label)}</option>`).join("")}</select>
        <input id="sell-price" type="number" min="1" placeholder="price" style="width:6rem">
        <button id="list-it" ${sellables.length ? "" : "disabled"}>List it</button><button id="consign-it" ${sellables.length ? "" : "disabled"}>Consign to auction</button></div>
      <h3>Post a buy order</h3>
      <div class="row gap"><select id="order-good">${GOOD_IDS.map((g) => `<option value="${g}">${esc(GOODS[g].name)} (now ${state.village.goods[g].price.toFixed(1)} b)</option>`).join("")}</select>
        <input id="order-qty" type="number" min="1" value="5" style="width:4.5rem"><input id="order-price" type="number" min="0.1" step="0.1" placeholder="b each" style="width:6rem">
        <button id="order-post">Post</button></div>
      <p class="fine">Orders fill over the days when your price beats the market. You pay up front; what's left comes back when it expires.</p>
    </div>` : ""}
  </section>`;
}

// ---------- Overlays ----------
export function boardOverlay(state: GameState): string {
  const ev = state.board.events[0];
  if (ev) {
    if (app.speed !== 0) app.setSpeed(0);
    return `<div class="modal-back"><section class="panel event-pop story">
      <h2>${esc(ev.title)}</h2>
      <p>${esc(ev.text)}</p>
      <div class="talk-opts">${ev.choices.map((c) => `<button data-story="${ev.id}" data-choice="${esc(c.id)}" title="${esc(c.detail ?? "")}">${esc(c.label)}${c.detail ? `<span class="fine"> · ${esc(c.detail)}</span>` : ""}</button>`).join("")}</div>
    </section></div>`;
  }
  const a = state.board.auction;
  const lot = currentLot(state);
  if (a && lot) {
    const p = state.player!;
    const leader = a.leader === -1 ? "you" : a.leader !== null ? (npcById(state, a.leader) ? fullName(npcById(state, a.leader)!) : "someone") : "nobody yet";
    const next = a.leader === null ? a.current : a.current + increment(a.current);
    return `<div class="modal-back"><section class="panel talk auction">
      <header class="talk-head"><div><h2>Auction · lot ${a.lot + 1} of ${state.board.lots.length + a.lot}</h2>
        <p><b>${esc(lotName(lot.item))}</b> <span class="fine">from ${esc(lot.sellerName)}${lot.item.kind === "gear" && gearDef(lot.item.item).rarity ? ` · ${esc(gearDef(lot.item.item).rarity!)}` : ""} · worth about ${lotValue(state, lot.item)} b</span></p>
        <p>Current bid: <b>${a.current} b</b> · leading: <b>${esc(leader)}</b> · your money: ${Math.floor(p.money)} b</p></div>
        <button id="auction-leave">Leave</button></header>
      <div class="transcript" id="auction-log">${a.log.slice(-10).map((l) => `<p>${esc(l)}</p>`).join("")}</div>
      <div class="talk-opts">
        <button id="auction-bid" class="primary" ${a.leader === -1 || next > p.money ? "disabled" : ""}>Bid ${next} b</button>
        <button id="auction-hammer">${a.leader === -1 ? "Going, going… gone (yours)" : "Let it go"}</button>
      </div>
    </section></div>`;
  }
  return "";
}

export function hasBoardOverlay(state: GameState): boolean {
  return state.board.events.length > 0 || (!!state.board.auction && !!currentLot(state));
}

// ---------- Wiring ----------
export function wireBoard(root: HTMLElement, rerender: () => void): void {
  const s = app.state;
  if (!s?.player) return;
  const p = s.player;
  const say = (lines: string[]) => { boardMsg = lines.filter(Boolean); };
  onClickAll(root, "[data-accept]", (el) => { app.doIt(() => say([acceptContract(s, app.rng!, Number(el.dataset.accept))])); });
  onClickAll(root, "[data-haggle]", (el) => { app.doIt(() => say([haggle(s, app.rng!, Number(el.dataset.haggle))])); });
  onClickAll(root, "[data-collect]", (el) => { app.doIt(() => say([collect(s, Number(el.dataset.collect))])); });
  onClickAll(root, "[data-abandon]", (el) => { if (window.confirm("Give up this contract? People will remember.")) app.doIt(() => say([abandon(s, Number(el.dataset.abandon))])); });
  onClickAll(root, "[data-return]", (el) => { app.doIt(() => say([returnLost(s, Number(el.dataset.return))])); });
  onClickAll(root, "[data-deedf]", (el) => { deedFilter = el.dataset.deedf as typeof deedFilter; rerender(); });
  onClickAll(root, "[data-buylist]", (el) => { app.doIt(() => say([buyListing(s, Number(el.dataset.buylist))])); });
  onClickAll(root, "[data-collectorder]", (el) => { app.doIt(() => say([collectOrder(s, Number(el.dataset.collectorder))])); });
  onClickAll(root, "[data-fill]", (el) => { app.doIt(() => say([fillNpcOrder(s, Number(el.dataset.fill))])); });
  onClickAll(root, "[data-openbottle]", () => { app.doIt(() => say([openBottle(s, app.rng!)])); });
  const go = root.querySelector<HTMLElement>("#auction-go");
  if (go) go.onclick = () => { app.setSpeed(0); app.doIt(() => say(startAuction(s, app.rng!))); };
  const pick = (): LotItem | null => {
    const v = (root.querySelector<HTMLSelectElement>("#sell-what"))?.value ?? "";
    if (v.startsWith("g")) { const g = p.combat.gear.find((x) => x.uid === Number(v.slice(1))); return g ? { kind: "gear", item: g } : null; }
    if (v.startsWith("i")) { const good = v.slice(1) as GoodId; return { kind: "goods", good, qty: Math.floor(p.inventory[good] ?? 0) }; }
    return null;
  };
  const priceOf = (item: LotItem) => { const raw = Number((root.querySelector<HTMLInputElement>("#sell-price"))?.value); return raw > 0 ? raw : lotValue(s, item); };
  const listBtn = root.querySelector<HTMLElement>("#list-it");
  if (listBtn) listBtn.onclick = () => { const item = pick(); if (!item) return; app.doIt(() => { if (item.kind === "goods") { p.inventory[item.good] = (p.inventory[item.good] ?? 0) - item.qty; if ((p.inventory[item.good] ?? 0) < 0.01) delete p.inventory[item.good]; } say([listYours(s, item, priceOf(item))]); }); };
  const consignBtn = root.querySelector<HTMLElement>("#consign-it");
  if (consignBtn) consignBtn.onclick = () => { const item = pick(); if (!item) return; app.doIt(() => say([consign(s, item, priceOf(item) * 0.5)])); };
  const orderBtn = root.querySelector<HTMLElement>("#order-post");
  if (orderBtn) orderBtn.onclick = () => {
    const good = (root.querySelector<HTMLSelectElement>("#order-good"))!.value as GoodId;
    const qty = Math.max(1, Math.floor(Number((root.querySelector<HTMLInputElement>("#order-qty"))!.value) || 1));
    const price = Number((root.querySelector<HTMLInputElement>("#order-price"))!.value) || Math.round(s.village.goods[good].price * 1.1 * 10) / 10;
    app.doIt(() => say([postOrder(s, good, qty, price, 10)]));
  };
}

export function wireBoardOverlay(o: HTMLElement, rerender: () => void, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  onClickAll(o, "[data-story]", (el) => {
    const out = app.doIt(() => resolveStory(s, app.rng!, Number(el.dataset.story), el.dataset.choice ?? "ok"));
    if (out.length) message(out);
  });
  const bidBtn = o.querySelector<HTMLElement>("#auction-bid");
  if (bidBtn) bidBtn.onclick = () => { app.doIt(() => bid(s, app.rng!)); };
  const ham = o.querySelector<HTMLElement>("#auction-hammer");
  if (ham) ham.onclick = () => { app.doIt(() => { boardMsg = hammer(s, app.rng!); }); };
  const leave = o.querySelector<HTMLElement>("#auction-leave");
  if (leave) leave.onclick = () => { s.board.auction = null; rerender(); };
}
