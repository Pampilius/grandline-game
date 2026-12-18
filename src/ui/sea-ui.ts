import { joinBlocker, joinPirates, militiaHelp, scout, scoutBlocker, stealBlocker, stealOdds, stealShip, takeBlocker, takeShip, targetsHere } from "../systems/sea/heist";
import { cartToHull, hireWright, hireWrightBlocker, hullCartQuote, hullNeedsText, hullReady, wrightPrice } from "../systems/sea/shipwright";
import { SKILLS, type SkillId } from "../data/skills";
import { REP_INFO, type RepTag } from "../data/people";
// Sea UI (Milestone 8): the boat shed, the docks (your vessels, provisions, deckhands, setting sail,
// the trader ship), your crew, and the Phase 1 ending. State in, HTML out, plus wiring.
import type { GameState } from "../core/state";
import { formatDate } from "../core/time";
import { RANGE_TEXT, type VesselKind, VESSELS } from "../data/ships";
import { fullName } from "../systems/people/generate";
import { npcById } from "../systems/people/gossip";
import { ageYears } from "../systems/player/progress";
import {
  ADVANCE_WEEKS, buyFromShed, buyOffer, commissionBlocker, commissionKinds, commissionPrice, DEPOSIT, offerBlocker, orderShip, payBalance, buyProvisions, crewCount, HAND_WAGE, handsAvailable, hireHand, hireHandsBlocker, moveVessel,
  ownDock, payCrew, payHands, payMooring, provisionPrice, provisionsNeeded, releaseCrew, repairAtShed, repairCost, resaleValue, sailBlocker,
  sailChecks, seagoing, sellVessel, setSail, shedBlocker, signOnTrader, stowAway, traderOptions, type Vessel, vesselsAt,
} from "../systems/sea/ships";
import { app } from "./app";
import { esc, onClickAll } from "./dom";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function qualityWord(q: number): string {
  return q >= 80 ? "finely built" : q >= 60 ? "well built" : q >= 40 ? "sound enough" : "badly built";
}

function vesselLine(v: Vessel): string {
  return `<b>${esc(v.name)}</b> <span class="fine">${esc(VESSELS[v.kind].name.toLowerCase())}, ${qualityWord(v.quality)}, condition ${Math.round(v.condition)}%${v.impounded ? ", <span class=\"bad\">held by the harbourmaster</span>" : ""}</span>`;
}

/** Here tab: the boat shed, the docks, the tavern. */
export function seaPanel(state: GameState): string {
  const p = state.player!;
  const loc = p.location;
  const sea = state.sea;
  const parts: string[] = [];
  if (loc === "boatShed" || loc === "shipyard") {
    const offers = sea.shed.map((o, i) => ({ o, i })).filter(({ o }) => VESSELS[o.kind].soldAt === loc);
    parts.push(`<h2>${loc === "boatShed" ? "The boatwright" : "The shipyard"}</h2>
      ${offers.length ? `<p class="fine">Name her: <input id="ship-name" maxlength="24" placeholder="(a name, or leave it to luck)"></p>
      <table class="table">${offers.map(({ o, i }) => {
        const why = shedBlocker(state, i);
        return `<tr><td><b>${o.used ? "Used " : "New "}${esc(VESSELS[o.kind].name.toLowerCase())}</b><div class="fine">${esc(VESSELS[o.kind].description)} ${o.used ? `Condition ${o.condition}%, ${qualityWord(o.quality)}.` : ""} Crew ${VESSELS[o.kind].crew}${VESSELS[o.kind].maxCrew > VESSELS[o.kind].crew ? `–${VESSELS[o.kind].maxCrew}` : ""}; mooring ${VESSELS[o.kind].mooring} b a week.</div></td>
          <td class="btns"><button data-buyship="${i}" ${why ? `disabled title="${esc(why)}"` : ""}>Buy (${o.price} b)</button></td></tr>`;
      }).join("")}</table>` : `<p class="fine">Nothing for sale this week.</p>`}
      ${vesselsAt(state, "harbour").length ? `<h3>Your boats</h3><table class="table">${vesselsAt(state, "harbour").map((v) => {
        const rc = repairCost(state, v);
        return `<tr><td>${vesselLine(v)}</td><td class="btns">${rc > 0 ? `<button class="mini" data-repairship="${v.id}" ${p.money < rc ? "disabled" : ""}>Repair (${rc} b)</button>` : ""}<button class="mini" data-sellship="${v.id}" ${v.impounded ? "disabled" : ""}>Sell (${resaleValue(state, v)} b)</button></td></tr>`;
      }).join("")}</table>` : ""}`);
  }
  if (loc === "harbour") {
    const here = vesselsAt(state, "harbour");
    const dock = ownDock(state);
    const sg = seagoing(state);
    const need = Math.max(0, ...sg.map((v) => provisionsNeeded(state, v.kind)));
    const short = Math.max(0, need - sea.provisions);
    const pp = provisionPrice(state);
    parts.push(`<h2>Your boats</h2>
      ${here.length ? `<table class="table">${here.map((v) => `<tr><td>${vesselLine(v)}</td><td class="btns">${v.owed > 0 ? `<button class="mini" data-moor="${v.id}" ${p.money < v.owed ? "disabled" : ""}>Pay mooring (${v.owed} b)</button>` : ""}${dock !== null && !v.impounded ? `<button class="mini" data-todock="${v.id}">Take her to your dock</button>` : ""}</td></tr>`).join("")}</table>` : `<p class="fine">You have nothing moored here.${sea.vessels.length ? " (Your boats are at your dock.)" : ""}</p>`}
      ${vesselsAt(state, "out").map((v) => `<p class="fine">${vesselLine(v)} is out on the island's shore, where you left her.</p>`).join("")}
      ${dock !== null ? vesselsAt(state, dock).map((v) => `<p class="fine">${vesselLine(v)} is at your dock. <button class="mini" data-toharbour="${v.id}">Bring her round</button></p>`).join("") : ""}
      ${sg.length ? `<h3>Provisions</h3><p class="fine">You have ${sea.provisions} person-days aboard; leaving needs ${need} (${crewCount(state)} people). ${pp} b a person-day.</p>
        <div class="chips">${short > 0 ? `<button class="mini" data-prov="${short}" ${p.money < Math.ceil(short * pp) ? "disabled" : ""}>Buy what's needed (${Math.ceil(short * pp)} b)</button>` : ""}<button class="mini" data-prov="10" ${p.money < Math.ceil(10 * pp) ? "disabled" : ""}>+10 (${Math.ceil(10 * pp)} b)</button></div>` : ""}
      ${handsHtml(state)}
      ${sg.map((v) => sailHtml(state, v)).join("")}`);
    const c = sea.commission;
    const o = sea.offer;
    if (o) {
      const why = offerBlocker(state);
      parts.push(`<h3>For sale at the docks</h3><p class="fine">${esc(o.seller)}: a used ${esc(VESSELS[o.kind].name.toLowerCase())}, condition ${o.condition}%, ${qualityWord(o.quality)}. Until day ${o.until + 1}.</p>
        <p class="fine">Name her: <input id="offer-name" maxlength="24" placeholder="(a name, or leave it to luck)"> <button id="buy-offer" ${why ? `disabled title="${esc(why)}"` : ""}>Buy her (${o.price} b)</button></p>`);
    }
    if (c) parts.push(`<h3>Your ship on order</h3><p class="fine">The ${esc(c.name)}, a ${esc(VESSELS[c.kind].name.toLowerCase())}, ordered through Captain ${esc(c.captain)}. ${c.paid} b paid of ${c.price} b. ${c.waitingUntil !== null ? `<b>She's here!</b> Pay the rest by day ${c.waitingUntil + 1}. <button id="pay-balance" ${p.money < c.price - c.paid ? "disabled" : ""}>Pay ${c.price - c.paid} b</button>` : `She should come with ${c.visits > 1 ? `one of the next ${c.visits} traders` : "the next trader"}.`}</p>`);
    else if (state.world.trader) {
      parts.push(`<h3>Order a ship from abroad</h3><p class="fine">Captain ${esc(state.world.trader.captain)} can carry an order to the shipbuilders. ${Math.round(DEPOSIT * 100)}% now, the rest when she arrives, two to four trader visits from now. You'll have to trust the captain.</p>
        <p class="fine">Name her: <input id="order-name" maxlength="24" placeholder="(a name, or leave it to luck)"></p>
        <table class="table">${commissionKinds(state).map((k) => { const why = commissionBlocker(state, k); return `<tr><td><b>${esc(VESSELS[k].name)}</b><div class="fine">${esc(VESSELS[k].description)}</div></td><td class="btns"><button data-order="${k}" ${why ? `disabled title="${esc(why)}"` : ""}>Order (${commissionPrice(state, k)} b; ${Math.ceil(commissionPrice(state, k) * DEPOSIT)} now)</button></td></tr>`; }).join("")}</table>`);
    }
    const tg = targetsHere(state);
    if (tg.length) parts.push(`<h3>Ships in the harbour</h3><table class="table">${tg.map((t) => {
      const sc = sea.scouted[t.key];
      const sb = scoutBlocker(state, t.key), st = stealBlocker(state, t.key);
      const a = t.anchored;
      const tb = a?.kind === "pirates" ? takeBlocker(state, t.key) : null;
      return `<tr><td><b>${esc(t.name)}</b><div class="fine">${t.kind === "trader" ? "The trader's ship" : a ? `${esc(cap(a.crewName))}${a.kind === "pirates" ? `, under ${esc(a.captain)}` : ""}` : ""}: a ${esc(VESSELS[t.vessel].name.toLowerCase())}. ${sc ? `You've watched her: ${sc.watch} on watch at night; it changes around ${String(sc.gap).padStart(2, "0")}:00.` : "You don't know how she's guarded."}${a?.kind === "pirates" ? ` Leaving around day ${a.until + 1}.` : ""}</div></td>
        <td class="btns"><button class="mini" data-scout="${t.key}" ${sb ? `disabled title="${esc(sb)}"` : ""}>Watch her (2 h)</button>
        <button class="mini" data-steal="${t.key}" ${st ? `disabled title="${esc(st)}"` : ""}>Steal her (~${Math.round(stealOdds(state, t.key) * 100)}% unseen)</button>
        ${a?.kind === "pirates" ? `<button class="mini" data-take="${t.key}" ${tb ? `disabled title="${esc(tb)}"` : ""}>Take her by force${militiaHelp(state) ? " (the militia will help)" : ""}</button>` : ""}
        ${st ? `<div class="fine">${esc(st)}</div>` : ""}</td></tr>`;
    }).join("")}</table><p class="fine">A stolen ship means leaving at once, for good. A ship taken from pirates is yours to keep.</p>`);
    const to = traderOptions(state);
    if (to.length) parts.push(`<h3>The ${esc(state.world.trader!.ship)}</h3><table class="table">${to.map((o) => `<tr><td><b>${esc(o.label)}</b><div class="fine">${esc(o.detail)}</div></td><td class="btns"><button data-trader="${o.id}" ${o.blocked ? `disabled title="${esc(o.blocked)}"` : ""}>${o.id === "signOn" ? "Ask the captain" : "Go"}</button>${o.blocked ? `<div class="fine">${esc(o.blocked)}</div>` : ""}</td></tr>`).join("")}</table>`);
  }
  const h = sea.hull;
  if (h && ["boatShed", "shipyard", "carpenter", "woodcutters", "warehouses"].includes(loc)) {
    const q = hullCartQuote(state);
    const wp = wrightPrice(state);
    const wb5 = hireWrightBlocker(state, 5), wb20 = hireWrightBlocker(state, 20);
    parts.push(`<h2>Your ${h.origin === "derelict" ? "wreck" : "hull"}: the ${esc(h.name)}</h2>
      <p class="fine">A ${esc(VESSELS[h.kind].name.toLowerCase())}, ${Math.floor((h.done / h.need) * 100)}% done (${Math.round(h.done)} of ${h.need} hours).${hullReady(h) ? " She has all her materials." : ` Still needs ${esc(hullNeedsText(h))}.`}${sea.wrightDays > 0 ? ` A shipwright is working on her: ${sea.wrightDays} more days.` : ""}</p>
      <div class="chips">${hullReady(h) ? "" : `<button class="mini" id="hull-cart" ${q.blocked ? `disabled title="${esc(q.blocked)}"` : ""}>Cart it all out (${q.cost || "?"} b)</button>${q.blocked ? ` <span class="fine">${esc(q.blocked)}</span>` : ""}`}
      ${loc === "boatShed" || loc === "shipyard" ? `<button class="mini" data-wright="5" ${wb5 ? `disabled title="${esc(wb5)}"` : ""}>Hire a shipwright, 5 days (${wp * 5} b)</button><button class="mini" data-wright="20" ${wb20 ? `disabled title="${esc(wb20)}"` : ""}>20 days (${wp * 20} b)</button>` : ""}</div>`);
  }
  const rec = sea.anchored.filter((a) => a.kind === "pirates" && a.recruiting);
  if (rec.length && (loc === "harbour" || loc === "tavern")) parts.push(`<h3>Pirates looking for hands</h3>${rec.map((a) => { const jb = joinBlocker(state, a); return `<p class="fine">${esc(cap(a.crewName))} under ${esc(a.captain)} want cabin hands. The bottom of the ladder, and no way back. <button class="mini" data-join="${a.id}" ${jb ? `disabled title="${esc(jb)}"` : ""}>Ask to join</button></p>`; }).join("")}`);
  if (loc === "tavern" && seagoing(state).length) parts.push(`<h2>Hands for your ship</h2>${handsHtml(state)}`);
  return parts.length ? `<section class="panel sea-panel">${parts.join("")}</section>` : "";
}

function handsHtml(state: GameState): string {
  if (!seagoing(state).length) return "";
  const why = hireHandsBlocker(state);
  return `<h3>Deckhands</h3><p class="fine">Nameless sailors and dock workers who'll sign on for ${HAND_WAGE} b a week, ${ADVANCE_WEEKS} weeks up front. You have ${state.sea.hands}; ${handsAvailable(state)} more might sign on.</p>
    <button class="mini" id="hire-hand" ${why ? `disabled title="${esc(why)}"` : ""}>Sign on a deckhand</button>${why ? ` <span class="fine">${esc(why)}</span>` : ""}`;
}

function sailHtml(state: GameState, v: Vessel): string {
  const checks = sailChecks(state, v);
  const why = sailBlocker(state, v);
  return `<h3>Set sail on the ${esc(v.name)}</h3>
    <ul class="checks">${checks.map((c) => `<li class="${c.ok ? "ok" : "bad"}">${c.ok ? "✓" : "✗"} ${esc(c.label)}</li>`).join("")}</ul>
    <button class="primary" data-sail="${v.id}" ${why ? `disabled title="${esc(why)}"` : ""}>Leave ${esc(state.village.name)} for good</button>
    <p class="fine">This ends the village part of the game (Phase 1). Your save keeps going from here when the sea is built.</p>`;
}

/** People tab: who's promised to sail with you. */
export function crewPanel(state: GameState): string {
  const sea = state.sea;
  const p = state.player!;
  const rows = sea.crew.map((c) => {
    const n = npcById(state, c.npc);
    if (!n) return "";
    const unpaid = c.kind === "hired" && Math.floor(state.time / 1440) > c.paidUntil;
    return `<tr><td><b>${esc(fullName(n))}</b><div class="fine">${c.kind === "friend" ? "friend, sails for nothing" : `${c.wage} b a week${unpaid ? " · <span class=\"bad\">pay is late</span>" : ""}`}${n.injured > 0 || n.sick > 0 ? " · laid up" : ""} · Sailing ${Math.round(n.skills.sailing ?? 0)}</div></td>
      <td class="btns">${c.kind === "hired" ? `<button class="mini" data-paycrew="${n.id}" ${p.money < c.wage ? "disabled" : ""}>Pay a week (${c.wage} b)</button>` : ""}<button class="mini" data-uncrew="${n.id}">Release</button></td></tr>`;
  }).join("");
  if (!sea.crew.length && !sea.hands && !sea.vessels.length && !sea.hull) return "";
  return `<section class="panel"><h2>Your crew <span class="fine">(${crewCount(state)} counting you)</span></h2>
    ${sea.vessels.length ? `<p class="fine">${sea.vessels.map((v) => `${vesselLine(v)} <button class="mini" data-rename="${v.id}">Rename</button>`).join(" · ")}</p>` : ""}
    ${sea.hull ? `<p class="fine">On the ${sea.hull.origin === "derelict" ? "shore" : "slipway"}: the ${esc(sea.hull.name)}, a ${esc(VESSELS[sea.hull.kind].name.toLowerCase())}, ${Math.floor((sea.hull.done / sea.hull.need) * 100)}% done.</p>` : ""}
    ${rows ? `<table class="table">${rows}</table>` : `<p class="fine">Nobody has promised to sail with you. Ask close friends who'd go to sea; hire others once you have a ship.</p>`}
    ${sea.hands ? `<p class="fine">${sea.hands} deckhand${sea.hands > 1 ? "s" : ""}, paid to day ${sea.handsPaidUntil + 1}. <button class="mini" id="pay-hands" ${p.money < HAND_WAGE * sea.hands ? "disabled" : ""}>Pay them a week (${HAND_WAGE * sea.hands} b)</button></p>` : ""}
  </section>`;
}

const HOW: Record<string, string> = {
  sailed: "sailed away on your own ship",
  sailor: "signed on as a sailor on a trading ship",
  stowaway: "stowed away on a trading ship",
  pirates: "joined a pirate crew as a cabin hand",
  stolen: "sailed away on a stolen ship",
};

const ORIGIN: Record<string, string> = {
  bought: "bought new", used: "bought used and patched up", built: "built with your own hands", derelict: "raised from a wreck",
  stolen: "stolen", taken: "taken from pirates", commissioned: "ordered from a shipyard far away",
};

/** The Phase 1 ending. */
export function departedScreen(state: GameState): string {
  const p = state.player!;
  const d = state.sea.departed!;
  const t = d.day * 1440;
  const top = Object.entries(p.skills).sort((a, b) => b[1].level - a[1].level).slice(0, 5);
  const deeds = Object.entries(state.people.deeds).filter(([, w]) => (w ?? 0) >= 15).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).slice(0, 4);
  const friends = state.people.npcs.filter((n) => n.alive && !n.gone && n.player.closeness >= 55).map((n) => n.first);
  return `<main class="death departed">
    <h1>${esc(p.name)} has left ${esc(state.village.name)}</h1>
    <p class="cause">At ${ageYears(p, t)}, on ${esc(formatDate(t))}, after ${p.stats.daysAlive} days, you ${esc(HOW[d.how] ?? "left")}.</p>
    <section class="panel">
      <div class="msgs">${d.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
      ${d.vessel ? `<p><b>The ${esc(d.vessel.name)}</b>: a ${esc(VESSELS[d.vessel.kind].name.toLowerCase())}, ${esc(ORIGIN[d.vessel.origin] ?? "")}. She can sail ${esc(RANGE_TEXT[VESSELS[d.vessel.kind].range])}.</p>` : `<p>You left without a ship of your own.</p>`}
      ${d.crew.length || d.hands ? `<p>With you: ${esc([...d.crew, ...(d.hands ? [`${d.hands} deckhand${d.hands > 1 ? "s" : ""}`] : [])].join(", "))}.</p>` : `<p>Nobody from the village came with you.</p>`}
      ${friends.length ? `<p class="fine">Left behind: ${esc(friends.join(", "))}.</p>` : ""}
      <p class="fine">Money ${Math.floor(p.money)} b. Best skills: ${top.map(([k, v]) => `${esc(SKILLS[k as SkillId]?.name ?? k)} ${Math.floor(v.level)}`).join(", ")}.${deeds.length ? ` Known in the village as: ${deeds.map(([k]) => esc(REP_INFO[k as RepTag]?.name ?? k)).join(", ")}.` : ""}</p>
    </section>
    <h2>Phase 1 complete</h2>
    <p class="fine">The sea (Phase 2) isn't built yet. Your save stops here and will carry on from this moment when it is. Export it to keep it safe.</p>
    <div class="row gap center">
      <button id="dep-export" class="primary">Export save</button>
      <button id="dep-new">New life in ${esc(state.village.name)}</button>
      <button id="dep-title">Title screen</button>
    </div>
  </main>`;
}

export function wireSea(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  const nameInput = () => (root.querySelector("#ship-name") as HTMLInputElement | null)?.value ?? "";
  onClickAll(root, "[data-buyship]", (el) => { const name = nameInput(); app.change(() => message([buyFromShed(s, app.rng!, Number(el.dataset.buyship), name)])); });
  onClickAll(root, "[data-sellship]", (el) => { if (confirm("Sell her?")) app.change(() => message([sellVessel(s, Number(el.dataset.sellship))])); });
  onClickAll(root, "[data-repairship]", (el) => app.change(() => message([repairAtShed(s, Number(el.dataset.repairship))])));
  onClickAll(root, "[data-moor]", (el) => app.change(() => message([payMooring(s, Number(el.dataset.moor))])));
  onClickAll(root, "[data-todock]", (el) => { const d = ownDock(s); if (d !== null) app.change(() => message([moveVessel(s, Number(el.dataset.todock), d)])); });
  onClickAll(root, "[data-toharbour]", (el) => app.change(() => message([moveVessel(s, Number(el.dataset.toharbour), "harbour")])));
  onClickAll(root, "[data-prov]", (el) => app.change(() => message([buyProvisions(s, Number(el.dataset.prov))])));
  onClickAll(root, "[data-paycrew]", (el) => app.change(() => message([payCrew(s, Number(el.dataset.paycrew))])));
  onClickAll(root, "[data-uncrew]", (el) => app.change(() => message([releaseCrew(s, Number(el.dataset.uncrew))])));
  onClickAll(root, "[data-sail]", (el) => {
    if (!confirm(`Leave ${s.village.name} for good? This ends Phase 1.`)) return;
    app.change(() => message(setSail(s, app.rng!, Number(el.dataset.sail))));
  });
  onClickAll(root, "[data-trader]", (el) => {
    const id = el.dataset.trader;
    if (id === "stowAway" && !confirm("Stow away? If it works, you leave the island for good.")) return;
    if (id === "signOn" && !confirm("Ask to sign on? If the captain says yes, you leave the island for good.")) return;
    app.change(() => message(id === "signOn" ? signOnTrader(s, app.rng!) : stowAway(s, app.rng!)));
  });
  const val = (id: string) => (root.querySelector(`#${id}`) as HTMLInputElement | null)?.value ?? "";
  const bo = root.querySelector("#buy-offer") as HTMLButtonElement | null;
  if (bo) bo.onclick = () => { const name = val("offer-name"); app.change(() => message([buyOffer(s, app.rng!, name)])); };
  const pb = root.querySelector("#pay-balance") as HTMLButtonElement | null;
  if (pb) pb.onclick = () => app.change(() => message([payBalance(s, app.rng!)]));
  onClickAll(root, "[data-order]", (el) => {
    const name = val("order-name");
    if (!confirm("Pay the deposit? If the captain is crooked, you'll never see it again.")) return;
    app.change(() => message([orderShip(s, app.rng!, el.dataset.order as VesselKind, name)]));
  });
  const hc = root.querySelector("#hull-cart") as HTMLButtonElement | null;
  if (hc) hc.onclick = () => app.change(() => message([cartToHull(s)]));
  onClickAll(root, "[data-wright]", (el) => app.change(() => message([hireWright(s, Number(el.dataset.wright))])));
  onClickAll(root, "[data-rename]", (el) => {
    const v = s.sea.vessels.find((x) => x.id === Number(el.dataset.rename));
    const name = v ? prompt("What will you call her?", v.name) : null;
    if (v && name && name.trim()) app.change(() => { v.name = name.replace(/[<>"&]/g, "").trim().slice(0, 24) || v.name; message([`She's the ${v.name} now.`]); });
  });
  onClickAll(root, "[data-scout]", (el) => app.change(() => message(scout(s, app.rng!, el.dataset.scout!))));
  onClickAll(root, "[data-steal]", (el) => { if (confirm("Steal her? If it works, you leave the island for good.")) app.change(() => message(stealShip(s, app.rng!, el.dataset.steal!))); });
  onClickAll(root, "[data-take]", (el) => { if (confirm("Board a pirate ship and fight for her?")) app.change(() => message(takeShip(s, app.rng!, el.dataset.take!))); });
  onClickAll(root, "[data-join]", (el) => { if (confirm("Join the pirates? If they take you, you leave the island for good.")) app.change(() => message(joinPirates(s, app.rng!, Number(el.dataset.join)))); });
  const hh = root.querySelector("#hire-hand") as HTMLButtonElement | null;
  if (hh) hh.onclick = () => app.change(() => message([hireHand(s)]));
  const ph = root.querySelector("#pay-hands") as HTMLButtonElement | null;
  if (ph) ph.onclick = () => app.change(() => message([payHands(s)]));
}
