import { villageMap } from "./village-map";
// Tab contents for the main screen. Pure functions: state in, HTML out.
import { AREA_TYPES } from "../data/areaTypes";
import { CLASS_IDS, CLASS_INFO, NEED_IDS, NEEDS } from "../data/classes";
import { FEATURE_IDS, FEATURES, type FeatureDef } from "../data/features";
import { GOOD_IDS, GOODS, type GoodCategory, type GoodId } from "../data/goods";
import { DISTRICTS, isOpen, LOCATIONS, type LocationDef } from "../data/locations";
import { PROFESSIONS, PROFESSION_IDS, type ProfessionDef, SERVICE_IDS, SERVICE_INFO } from "../data/professions";
import type { GameState } from "../core/state";
import { DAYS_PER_SEASON, formatDate, MINUTES_PER_DAY, toDate } from "../core/time";
import { classPopulation, children, elders, fighters, incomeMultiplier, unemployed } from "../systems/economy";
import { mainIndustries } from "../systems/generator";
import { fmtCoin, isMarketDay } from "../systems/simulation";
import { outsidePrice } from "../systems/traders";
import { bar, esc, pct, satClass, sparkline } from "./dom";

const LEVEL_NAMES = ["", "Hamlet", "Village", "Town", "Port town", "City"];

// ---------- Village (map) ----------
export function villageTab(s: GameState, canTravel = false): string {
  const v = s.village;
  const hour = toDate(s.time).hour;
  const market = isMarketDay(s);
  const districts = DISTRICTS.map((d) => {
    const locs = v.locations.filter((l) => LOCATIONS[l].district === d);
    if (locs.length === 0) return "";
    return `<section class="district">
      <h2>${esc(d)}</h2>
      ${locs.map((l) => {
        const def = LOCATIONS[l] as LocationDef;
        const open = isOpen(def, hour, market);
        const name = l === "tavern" ? `${v.tavernName} (tavern)` : def.name;
        const workers = (def.workers ?? []).map((p) => (v.workers[p] ?? 0) > 0 ? `${v.workers[p]} ${PROFESSIONS[p].name.toLowerCase()}${v.workers[p] === 1 ? "" : "s"}` : "").filter(Boolean);
        const hours = def.hours === null ? "Always open" : `${def.hours[0]}:00–${def.hours[1]}:00${def.marketDayOnly ? ", market day" : ""}`;
        const here = s.player?.location === l;
        return `<div class="loc ${open ? "open" : "closed"} ${here ? "here-loc" : ""}">
          <div class="loc-head"><b>${esc(name)}</b><span>${here ? `<span class="tag trade">You are here</span>` : canTravel ? `<button class="mini" data-go="${l}">Go</button>` : ""}<span class="tag ${open ? "good" : ""}">${open ? "Open" : "Closed"}</span></span></div>
          <div class="fine">${esc(def.description)}</div>
          <div class="fine">${esc(hours)}${workers.length ? " · " + esc(workers.join(", ")) : ""}</div>
        </div>`;
      }).join("")}
    </section>`;
  }).join("");
  const wild = AREA_TYPES[v.area].wildZones.map((z) =>
    `<div class="loc closed"><div class="loc-head"><b>${esc(z.name)}</b><span class="tag">${esc(z.danger)} danger</span></div><div class="fine">${esc(z.note)}</div></div>`).join("");
  return `<section class="panel"><h2>${esc(v.name)} <span class="fine">${canTravel ? "click a building to walk there" : ""}</span></h2>${villageMap(s, { height: 640, interactive: canTravel })}</section>
  <h2 class="mt">Directory</h2>
  <div class="village-grid">${districts}
    <section class="district"><h2>The wilds</h2><p class="fine">Exploring the island comes in Milestone 4.</p>${wild}</section>
  </div>`;
}

// ---------- Ledger ----------
export function ledgerTab(s: GameState): string {
  const v = s.village;
  const pops = classPopulation(v);
  const feats = FEATURE_IDS.filter((f) => v.features[f]).map((f) => (FEATURES[f] as FeatureDef).name);
  const overview = `
    <section class="panel">
      <h2>${esc(v.name)}</h2>
      <dl class="facts">
        <dt>Settlement</dt><dd>${esc(LEVEL_NAMES[v.level] ?? "")} (level ${v.level}) · ${esc(AREA_TYPES[v.area].name)} · ${esc(v.sea)}</dd>
        <dt>Population</dt><dd>${v.population} (${children(v)} children, ${elders(v)} elders, ${unemployed(v)} without work)</dd>
        <dt>Prosperity</dt><dd>${bar(v.prosperity / 100, `${v.prosperity.toFixed(0)} / 100`)} ${v.prosperity.toFixed(0)} / 100 · ${prosperityWord(v.prosperity)}</dd>
        <dt>Coin in the village</dt><dd>${fmtCoin(v.coin)} (${fmtCoin(v.coin / v.population)} per person)</dd>
        <dt>Wages</dt><dd>${pct(incomeMultiplier(v))} of normal (depends on how much coin is circulating)</dd>
        <dt>Leaves each month</dt><dd>${pct(v.outflowRate)} of the village's coin (tribute, debts, goods bought abroad)</dd>
        <dt>Main industries</dt><dd>${esc(mainIndustries(v).slice(0, 3).join(", "))}</dd>
        <dt>Fighters</dt><dd>${fighters(v)} (${pct(fighters(v) / v.population)} of the village)</dd>
        <dt>Features</dt><dd>${feats.length ? esc(feats.join(", ")) : "None"}</dd>
      </dl>
      <p class="fine">Later, how much of this you can read will depend on your Numeracy, Commerce and contacts. For now you see everything.</p>
    </section>`;

  const classes = `
    <section class="panel">
      <h2>People and their needs</h2>
      <table class="table">
        <thead><tr><th>Class</th><th>People</th><th>Overall</th>${NEED_IDS.map((n) => `<th>${esc(NEEDS[n].name)}</th>`).join("")}</tr></thead>
        <tbody>${CLASS_IDS.map((c) => `<tr>
          <td>${esc(CLASS_INFO[c].name)}</td><td>${Math.round(pops[c])}</td>
          <td>${bar(v.classSatisfaction[c])}</td>
          ${NEED_IDS.map((n) => `<td class="${satClass(v.needSatisfaction[n][c])}">${pct(v.needSatisfaction[n][c])}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
      <p class="fine">Percent of each need met yesterday. The wealthy outbid everyone; the poor feel shortages first.</p>
    </section>`;

  const services = `
    <section class="panel">
      <h2>Services</h2>
      <table class="table"><tbody>${SERVICE_IDS.map((sv) => {
        const x = v.serviceSatisfaction[sv] ?? 0;
        return `<tr><td>${esc(SERVICE_INFO[sv].name)}</td><td>${bar(x)}</td><td class="${satClass(x)}">${pct(x)}</td></tr>`;
      }).join("")}</tbody></table>
    </section>`;

  const rows = PROFESSION_IDS.filter((p) => (v.workers[p] ?? 0) > 0)
    .sort((a, b) => (v.workers[b] ?? 0) - (v.workers[a] ?? 0))
    .map((p) => {
      const def = PROFESSIONS[p] as ProfessionDef;
      const outs = Object.keys(def.outputs ?? {}).map((g) => GOODS[g as GoodId].name).join(", ");
      const ins = Object.keys(def.inputs ?? {}).map((g) => GOODS[g as GoodId].name).join(", ");
      const util = v.utilization[p];
      const what = outs ? `Makes ${outs}${ins ? ` from ${ins}` : ""}` : def.service ? `Provides ${SERVICE_INFO[def.service].name.toLowerCase()}` : "";
      return `<tr><td>${esc(def.name)}</td><td>${v.workers[p]}</td><td>${esc(CLASS_INFO[def.cls].name)}</td>
        <td class="fine">${esc(what)}</td><td>${util !== undefined && ins ? `${bar(util)}` : ""}</td></tr>`;
    }).join("");
  const work = `
    <section class="panel wide">
      <h2>Work</h2>
      <table class="table"><thead><tr><th>Profession</th><th>Workers</th><th>Class</th><th>What they do</th><th>Busy</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="fine">Workshops sit idle when inputs run out or the work isn't worth it. Each month, some people change trade toward goods that are scarce.</p>
    </section>`;
  return `<div class="ledger-grid">${overview}${services}${classes}${work}</div>`;
}

function prosperityWord(p: number): string {
  return p >= 75 ? "thriving" : p >= 60 ? "comfortable" : p >= 45 ? "getting by" : p >= 30 ? "struggling" : "desperate";
}

// ---------- Market ----------
const CATEGORY_ORDER: GoodCategory[] = ["Food", "Drink", "Fuel", "Raw", "Crafted", "Medicine", "Luxury"];

export function marketTab(s: GameState): string {
  const v = s.village;
  const t = s.world.trader;
  const day = toDate(s.time).dayIndex;
  const traderPanel = t
    ? `<section class="panel trader"><h2>Trader in port</h2>
        <p><b>${esc(t.ship)}</b>, ${esc(t.captain)}. Leaving in ${t.daysLeft} day${t.daysLeft === 1 ? "" : "s"}.</p>
        <p class="fine">So far bought ${fmtCoin(t.boughtValue)} of local goods and sold ${fmtCoin(t.soldValue)} of imports. Outside prices are shown while the ship is here.</p></section>`
    : `<section class="panel trader"><h2>No trader in port</h2>
        <p class="fine">The harbourmaster expects the next ship ${s.world.nextTraderDay <= day ? "any day now" : `in about ${s.world.nextTraderDay - day} day${s.world.nextTraderDay - day === 1 ? "" : "s"}`}. Storms delay ships.</p></section>`;
  const groups = CATEGORY_ORDER.map((cat) => {
    const goods = GOOD_IDS.filter((g) => GOODS[g].category === cat);
    if (goods.length === 0) return "";
    return `<tbody><tr class="group"><td colspan="8">${esc(cat)}</td></tr>${goods.map((g) => goodRow(s, g)).join("")}</tbody>`;
  }).join("");
  return `<div class="market">
    ${traderPanel}
    <section class="panel wide">
      <h2>Prices <span class="fine">(${esc(formatDate(s.time))}, market price in bronze)</span></h2>
      <table class="table market-table">
        <thead><tr><th>Good</th><th>Price</th><th>vs normal</th><th>Last 30 days</th><th>In stock</th><th>Made yesterday</th><th>Used yesterday</th><th>${t ? "Outside price" : ""}</th></tr></thead>
        ${groups}
      </table>
      <p class="fine">Prices rise when supply falls short of what people want, and fall in a glut. Fresh food spoils within days; salted and dried goods keep. ${v.shortages.length ? `<b>Short right now:</b> ${esc(v.shortages.map((g) => GOODS[g].name).join(", "))}.` : ""}</p>
    </section>
  </div>`;
}

function goodRow(s: GameState, g: GoodId): string {
  const st = s.village.goods[g];
  const def = GOODS[g];
  const ratio = st.price / def.base;
  const cls = ratio > 2 ? "bad" : ratio > 1.3 ? "warn" : ratio < 0.6 ? "cheap" : "";
  return `<tr>
    <td>${esc(def.name)} <span class="fine">/ ${esc(def.unit)}</span></td>
    <td class="num">${st.price < 10 ? st.price.toFixed(1) : Math.round(st.price)}</td>
    <td class="num ${cls}">${pct(ratio)}</td>
    <td>${sparkline(st.history, def.base)}</td>
    <td class="num">${Math.round(st.stock)}</td>
    <td class="num">${Math.round(st.produced)}</td>
    <td class="num">${Math.round(st.consumed)}</td>
    <td class="num">${s.world.trader && def.importable ? Math.round(outsidePrice(s, g)) : ""}</td>
  </tr>`;
}

// ---------- News ----------
export function newsTab(s: GameState): string {
  const entries = [...s.log].reverse();
  let html = "";
  let lastDay = -1;
  for (const e of entries) {
    const day = Math.floor(e.t / MINUTES_PER_DAY);
    if (day !== lastDay) {
      if (lastDay !== -1) html += "</ul>";
      html += `<h3 class="news-day">${esc(formatDate(e.t))}${day % DAYS_PER_SEASON === 0 ? " · new season" : ""}</h3><ul class="news">`;
      lastDay = day;
    }
    html += `<li class="news-${e.kind}">${esc(e.text)}</li>`;
  }
  if (lastDay !== -1) html += "</ul>";
  return `<section class="panel wide news-panel"><h2>News and gossip</h2>${html || "<p>Nothing yet.</p>"}</section>`;
}
