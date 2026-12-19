import { gainsCard, lastTime, latestGains } from "./gains-ui";
import type { Action } from "../systems/player/actions";
import { villageMap } from "./village-map";
import { face } from "./portrait";
import { sceneSvg } from "./scenes";
import { suspicionSigns } from "../systems/crime/crime";
import { activeBuffs } from "../systems/growth/boosters";
// Player-facing panels: the "You" sidebar, the Here tab (actions, shop, jobs), the Character
// tab and the death screen. State in, HTML out; wiring happens in main-screen.ts.
import { BACKGROUNDS, TRAITS, type TraitDef } from "../data/backgrounds";
import { GOODS, type GoodId } from "../data/goods";
import { JOBS } from "../data/jobs";
import { isOpen, LOCATIONS, type LocationDef } from "../data/locations";
import { PERSONALITIES } from "../data/personalities";
import { SHOPS, type ShopDef } from "../data/shops";
import { APTITUDE_INFO, ATTRIBUTE_IDS, ATTRIBUTES, SKILL_CATEGORIES, SKILL_IDS, SKILLS, skillRank } from "../data/skills";
import type { GameState } from "../core/state";
import { formatClock, formatDate, toDate } from "../core/time";
import { isMarketDay } from "../systems/simulation";
import { availableActions } from "../systems/player/actions";
import { healthFraction, injuryName, maxPartHp } from "../systems/player/health";
import { conditions } from "../systems/player/needs";
import { ageYears, attributeCap, xpToNext } from "../systems/player/progress";
import { buyPrice, carryCapacity, carryWeight, sellPrice, shopCash } from "../systems/player/shop";
import { BODY_PART_NAMES, BODY_PARTS, type Player } from "../systems/player/types";
import { jobRank, rankName } from "../systems/player/work";
import { bar, esc } from "./dom";
import { reputationHtml } from "./people-panels";
import { TERRAIN } from "../data/terrain";
import { terrainAt } from "../systems/island/generate";
import { deathHintHtml } from "./island-ui";

const money = (n: number) => `${Math.floor(n)} b`;

function locName(s: GameState, id: keyof typeof LOCATIONS): string {
  return id === "tavern" ? s.village.tavernName : LOCATIONS[id].name;
}

// ---------- Sidebar ----------
export function youSidebar(s: GameState): string {
  const p = s.player!;
  const conds = conditions(p);
  const hp = healthFraction(p, s.time);
  return `
    <aside class="you panel">
      <div class="captain">${face({ seed: `player:${p.name}:${s.seed}`, age: ageYears(p, s.time), ring: "brass", size: 64 })}
        <div><h2>${esc(p.name)}</h2><p class="fine" style="margin:0">${ageYears(p, s.time)} years old · ${esc(BACKGROUNDS[p.background].name)}</p></div></div>
      <dl class="facts tight">
        <dt>Money</dt><dd><b>${money(p.money)}</b>${s.money?.deposit >= 1 ? ` <span class="fine">+${Math.floor(s.money.deposit)} saved</span>` : ""}${s.money?.loans.length ? ` <span class="fine bad">owes ${Math.ceil(s.money.loans.reduce((a, l) => a + l.owed, 0))}</span>` : ""}</dd>
        <dt>Where</dt><dd>${p.map ? `Out on the island (${esc(TERRAIN[terrainAt(s.island, p.map.x, p.map.y)].name.toLowerCase())})` : esc(locName(s, p.location))}</dd>
        <dt>Health</dt><dd>${bar(hp, `${Math.round(hp * 100)}%`)}</dd>
        <dt>Blood</dt><dd>${bar(p.health.blood / 100, `${Math.round(p.health.blood)}`)}</dd>
        <dt>Hunger</dt><dd>${bar(p.needs.hunger / 100, `${Math.round(p.needs.hunger)} / 100 (100 = full)`)}</dd>
        <dt>Energy</dt><dd>${bar(p.needs.energy / 100, `${Math.round(p.needs.energy)} / 100`)}</dd>
        <dt>Stress</dt><dd>${bar(1 - p.needs.stress / 100, `${Math.round(p.needs.stress)} / 100 (lower is better)`)}</dd>
        <dt>Carrying</dt><dd>${carryWeight(p).toFixed(1)} / ${carryCapacity(p).toFixed(0)} kg</dd>
      </dl>
      <div class="conds">${conds.map((c) => `<span class="tag ${c.good ? "good" : "bad"}" title="XP ×${c.xp.toFixed(2)}, work ×${c.perf.toFixed(2)}">${esc(c.name)}</span>`).join("") || `<span class="fine">Nothing unusual.</span>`}${s.crime ? suspicionSigns(s).map((t) => `<span class="tag bad" title="The militia have their eye on you.">${esc(t)}</span>`).join("") : ""}${activeBuffs(p, s.time).map((b) => `<span class="tag good" title="${b.hoursLeft} h left">${esc(b.name)}</span>`).join("")}</div>
      ${p.health.injuries.length ? `<h3>Injuries</h3><ul class="plain">${p.health.injuries.map((i) => `<li class="${i.bleeding > 0 ? "bad-text" : ""}">${esc(injuryName(i))}${i.bleeding > 0 ? " · bleeding" : ""}${i.treated ? " · treated" : ""} <span class="fine">${i.daysLeft} d</span></li>`).join("")}</ul>` : ""}
      ${jobsSummary(s, p)}
    </aside>`;
}

function jobsSummary(s: GameState, p: Player): string {
  const ids = Object.keys(p.jobs) as (keyof typeof JOBS)[];
  if (!ids.length) return `<p class="fine">No job yet. Ask around: the harbour, farms, bakery, smithy...</p>`;
  const today = toDate(s.time).dayIndex;
  return `<h3>Work</h3><ul class="plain">${ids.map((id) => {
    const j = JOBS[id];
    const st = p.jobs[id]!;
    const done = st.lastShiftDay === today && st.shifts > 0;
    return `<li>${esc(j.name)} <span class="fine">${rankName(jobRank(p, id))} · ${j.shiftStart}:00 at ${esc(locName(s, j.location))}${done ? " · done today" : ""}</span></li>`;
  }).join("")}</ul>`;
}

// ---------- Here ----------
export function hereTab(s: GameState, lastMessages: string[], peopleHtml = "", repeat = 1, services: string[] = []): string {
  const p = s.player!;
  const def = LOCATIONS[p.location] as LocationDef;
  const hour = toDate(s.time).hour;
  const open = isOpen(def, hour, isMarketDay(s));
  const acts = availableActions(s);
  const shop = SHOPS[p.location];
  return `
    <div class="here">
      <section class="panel">
        ${sceneSvg(s, p.location)}
        <div class="place-head"><h2>${esc(locName(s, p.location))} <span class="tag ${open ? "good" : ""}">${open ? "Open" : "Closed"}</span></h2><span class="fine">${esc(def.district)}</span></div>
        <p class="fine">${esc(def.description)}</p>
        ${lastMessages.length ? `<div class="msgs">${lastMessages.map((m) => `<p>${esc(m)}</p>`).join("")}</div>` : ""}
        ${lastMessages.length ? gainsCard(latestGains()) : ""}
        ${verbBar(acts, repeat)}
      </section>
      <div class="here-row">${peopleHtml}${counters(s, [shop ? shopPanel(s, p, shop, open) : "", ...services])}</div>
      <section class="panel">
        <h2>The village <span class="fine">click a building to walk there; the gate at the top leads out to the island</span></h2>
        ${villageMap(s, { height: 470 })}
        <details class="fine"><summary>Places as a list</summary>${travelList(s)}</details>
      </section>
    </div>`;
}

// ---------- Counters: the shop, the bank, the boatwright... one at a time ----------
const counterPick = new Map<string, number>();
export function pickCounter(loc: string, i: number): void { counterPick.set(loc, i); }

function counters(s: GameState, panels: string[]): string {
  const list = panels.filter((h) => h.trim());
  if (!list.length) return "";
  const loc = s.player!.location;
  const sel = Math.min(counterPick.get(loc) ?? 0, list.length - 1);
  const label = (h: string, i: number) => (h.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? `Counter ${i + 1}`).replace(/<span[\s\S]*$/, "").replace(/<[^>]+>/g, "").trim().slice(0, 32);
  return `<div class="counters">
    ${list.length > 1 ? `<div class="counter-signs">${list.map((h, i) => `<button class="sign ${i === sel ? "active" : ""}" data-counter="${i}">${esc(label(h, i))}</button>`).join("")}</div>` : ""}
    ${list[sel]}
  </div>`;
}

// ---------- The verb bar: actions grouped, each group opens a menu ----------
export type Verb = "work" | "train" | "rest" | "people" | "shady";
export const VERBS: { id: Verb; label: string; key: string; icon: string; hint: string }[] = [
  { id: "work", label: "Work", key: "w", icon: "⚒", hint: "Jobs, shifts, odd jobs" },
  { id: "train", label: "Train", key: "t", icon: "⚔", hint: "Exercise, drills, lessons, reading" },
  { id: "rest", label: "Rest", key: "r", icon: "☕", hint: "Wait, eat, drink, sleep, get treated" },
  { id: "people", label: "Mingle", key: "s", icon: "☺", hint: "Talk with the regulars, listen to gossip" },
  { id: "shady", label: "Shady", key: "x", icon: "☠", hint: "Crimes. Somebody may be watching." },
];

export function verbOf(a: Action): Verb {
  const id = a.id;
  if (id.startsWith("crime-")) return "shady";
  if (id.startsWith("work-") || id.startsWith("hire-") || id.startsWith("quit-") || ["water", "chores", "guard", "visitor"].includes(id)) return "work";
  if (a.activity.kind === "train" || a.activity.kind === "study" || id.startsWith("school-") || id.startsWith("read") || id === "meditate" || id === "dojo-class") return "train";
  if (a.activity.kind === "social" || ["gossip", "festival", "socialize", "watch"].includes(id)) return "people";
  if (a.activity.kind === "work") return "work";
  return "rest";
}

function verbBar(acts: Action[], repeat: number): string {
  const groups = VERBS.map((v) => ({ v, items: acts.map((a, i) => ({ a, i })).filter(({ a }) => verbOf(a) === v.id) })).filter((g) => g.items.length);
  return `<div class="verbs">${groups.map(({ v, items }) => {
    const ok = items.filter(({ a }) => !a.blocked).length;
    return `<div class="verb-wrap"><button class="verb" data-verb="${v.id}" title="${esc(v.hint)} (${v.key.toUpperCase()})"><span class="vi">${v.icon}</span> ${esc(v.label)} <span class="vc">${ok}/${items.length}</span> <kbd>${v.key.toUpperCase()}</kbd></button>
      <div class="ctx-menu" data-menu="${v.id}" hidden>
        <div class="ctx-head"><b>${esc(v.label)}</b><span class="fine">Do it: ${[1, 3, 6].map((n) => `<button class="mini ${repeat === n ? "primary" : ""}" data-repeat="${n}">${n === 1 ? "once" : `${n}×`}</button>`).join(" ")}</span></div>
        ${items.map(({ a, i }, k) => `<button class="action" data-act="${i}" ${a.blocked ? "disabled" : ""} title="${esc(a.blocked ?? a.detail)}">
          <b>${k < 9 ? `<kbd>${k + 1}</kbd> ` : ""}${esc(a.label)}</b><span class="fine">${esc(a.blocked ?? a.detail)}</span>${lastTime(a.id) ? `<span class="last-time">Last time: ${esc(lastTime(a.id)!)}</span>` : ""}<span class="dur">${duration(a.minutes)}</span></button>`).join("")}
      </div></div>`;
  }).join("")}</div>
  <p class="fine">Repeated actions stop by themselves if you get hurt, hungry, exhausted, or something happens.</p>`;
}

function duration(m: number): string {
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;
}

function travelList(s: GameState): string {
  const p = s.player!;
  const hour = toDate(s.time).hour;
  const market = isMarketDay(s);
  const byDistrict = new Map<string, string[]>();
  for (const l of s.village.locations) {
    if (l === p.location) continue;
    const def = LOCATIONS[l] as LocationDef;
    const open = isOpen(def, hour, market);
    const list = byDistrict.get(def.district) ?? [];
    list.push(`<button class="go ${open ? "" : "dim"}" data-go="${l}" title="${esc(def.description)}">${esc(locName(s, l))}</button>`);
    byDistrict.set(def.district, list);
  }
  return [...byDistrict.entries()].map(([d, btns]) => `<div class="go-row"><span class="fine">${esc(d)}</span>${btns.join("")}</div>`).join("")
    + `<div class="go-row"><span class="fine">Outside</span><button class="go" data-leave title="Walk out of the village onto the island">Out to the island</button></div>`;
}

function shopPanel(s: GameState, p: Player, shop: ShopDef, open: boolean): string {
  if (!open) return `<section class="panel"><h2>${esc(shop.name)}</h2><p class="fine">Closed. Come back during opening hours.</p></section>`;
  const sells = shop.sells;
  const owned = (Object.keys(p.inventory) as GoodId[]).filter((g) => (p.inventory[g] ?? 0) >= 0.01);
  const cash = shopCash(s, p.location);
  const buyRows = sells.map((g) => {
    const price = buyPrice(s, p, g);
    const stock = Math.floor(s.village.goods[g].stock);
    return `<tr><td>${esc(GOODS[g].name)} <span class="fine">/ ${esc(GOODS[g].unit)}</span></td><td class="num">${price.toFixed(1)} b</td><td class="num fine">${stock}</td>
      <td class="btns"><button data-buy="${g}" data-q="1" ${stock < 1 || p.money < price ? "disabled" : ""}>Buy 1</button><button data-buy="${g}" data-q="5" ${stock < 5 || p.money < price * 5 ? "disabled" : ""}>5</button></td></tr>`;
  }).join("");
  const sellRows = owned.map((g) => {
    const price = sellPrice(s, p, g, shop);
    const have = p.inventory[g] ?? 0;
    return `<tr><td>${esc(GOODS[g].name)}</td><td class="num">${price > 0 ? price.toFixed(1) + " b" : "—"}</td><td class="num fine">${have.toFixed(have < 10 ? 1 : 0)}</td>
      <td class="btns"><button data-sell="${g}" data-q="1" ${price <= 0 || have < 1 ? "disabled" : ""}>Sell 1</button><button data-sell="${g}" data-q="all" ${price <= 0 || have < 0.1 ? "disabled" : ""}>All</button></td></tr>`;
  }).join("");
  return `<section class="panel">
    <h2>${esc(shop.name)}</h2>
    <p class="fine">You buy above market price and sell below it. Haggling and Charisma narrow the gap. The shop has ${money(cash)} to buy from you.</p>
    <div class="two-col">
      <table class="table"><tr><th>Buy</th><th class="num">Price</th><th class="num">Stock</th><th></th></tr>${buyRows || `<tr><td colspan="4" class="fine">Nothing for sale.</td></tr>`}</table>
      <table class="table"><tr><th>Sell</th><th class="num">They pay</th><th class="num">You have</th><th></th></tr>${sellRows || `<tr><td colspan="4" class="fine">You have nothing to sell.</td></tr>`}</table>
    </div>
  </section>`;
}

// ---------- Character ----------
export function characterTab(s: GameState): string {
  const p = s.player!;
  const per = p.hidden.revealed ? PERSONALITIES[p.hidden.personality] : null;
  const attrs = ATTRIBUTE_IDS.map((a) => {
    const st = p.attributes[a];
    return `<tr><td>${esc(ATTRIBUTES[a].name)}</td><td class="num big">${st.level}</td><td>${bar(st.xp / xpToNext(st.level), `${st.xp.toFixed(1)} / ${xpToNext(st.level).toFixed(1)} XP`)}</td><td class="num fine">limit ${attributeCap(p, a, s.time)}</td></tr>`;
  }).join("");
  const skills = SKILL_CATEGORIES.map((cat) => {
    const rows = SKILL_IDS.filter((k) => SKILLS[k].category === cat).map((k) => {
      const st = p.skills[k];
      const apt = APTITUDE_INFO[st.aptitude];
      const dim = st.level === 0 && st.xp < 0.01 ? "dim" : "";
      return `<tr class="${dim}"><td title="${esc(SKILLS[k].description)}">${esc(SKILLS[k].name)}</td><td class="num">${st.level}</td><td class="fine">${esc(skillRank(st.level))}</td>
        <td>${bar(st.xp / xpToNext(st.level), `${st.xp.toFixed(1)} / ${xpToNext(st.level).toFixed(1)} XP`)}</td><td class="fine apt-${st.aptitude}">${esc(apt.name)}</td></tr>`;
    }).join("");
    return `<tr class="group"><td colspan="5">${esc(cat)}</td></tr>${rows}`;
  }).join("");
  const parts = BODY_PARTS.map((b) => {
    const max = maxPartHp(p, b, s.time);
    const hp = p.health.parts[b];
    return `<tr><td>${esc(BODY_PART_NAMES[b])}</td><td>${bar(Math.max(0, hp) / max, `${hp.toFixed(0)} / ${max.toFixed(0)}`)}</td><td class="num fine">${hp.toFixed(0)} / ${max.toFixed(0)}</td></tr>`;
  }).join("");
  const inv = (Object.keys(p.inventory) as GoodId[]).filter((g) => (p.inventory[g] ?? 0) >= 0.01);
  return `
    <div class="char-grid">
      <section class="panel">
        <h2>Attributes</h2>
        <table class="table">${attrs}</table>
        <p class="fine">Attributes grow by hard use. Easy work stops teaching you anything. Limits rise each year until you're grown.</p>
        <h2 class="mt">Body</h2>
        <dl class="facts">
          <dt>Height</dt><dd>${p.body.stature.toFixed(0)} cm</dd>
          <dt>Weight</dt><dd>${p.body.weight.toFixed(0)} kg</dd>
          <dt>Nutrition</dt><dd>${bar(p.body.nutrition, `${Math.round(p.body.nutrition * 100)}%`)} <span class="fine">how well you've eaten lately</span></dd>
        </dl>
        <table class="table">${parts}</table>
        <h2 class="mt">Traits</h2>
        <ul class="plain">${p.traits.map((t) => `<li><b>${esc((TRAITS[t] as TraitDef).name)}</b> <span class="fine">${esc((TRAITS[t] as TraitDef).description)}</span></li>`).join("")}</ul>
        <h2 class="mt">Bag</h2>
        ${inv.length ? `<ul class="plain">${inv.map((g) => `<li>${esc(GOODS[g].name)}: ${(p.inventory[g] ?? 0).toFixed(1)} ${esc(GOODS[g].unit)} <span class="fine">${(GOODS[g].weight * (p.inventory[g] ?? 0)).toFixed(1)} kg</span></li>`).join("")}</ul>` : `<p class="fine">Empty.</p>`}
        <h2 class="mt">Personality</h2>
        ${per ? `<p><b>${esc(per.name)}</b>: ${esc(per.short)}</p><p class="fine">${esc(per.bonus)}. Stress from: ${esc(per.stressFrom)}.</p>
          <p class="fine">Conqueror's spark: ${p.hidden.conquerorSpark ? "<b>YES</b>" : "no"}. Unlock event: ${esc(per.conquerorEvents[p.hidden.conquerorEvent] ?? "")}</p>`
          : `<p class="fine">Hidden. You'll learn who you are by what stresses and calms you.</p>`}
        <h2 class="mt">Reputation</h2>
        ${reputationHtml(s)}
        <h2 class="mt">Life so far</h2>
        <p class="fine">${p.stats.daysAlive} days · ${p.stats.shiftsWorked} shifts worked · ${money(p.stats.moneyEarned)} earned</p>
      </section>
      <section class="panel">
        <h2>Skills</h2>
        <table class="table skills">${skills}</table>
      </section>
    </div>`;
}

// ---------- Death ----------
export function deathScreen(s: GameState): string {
  const p = s.player!;
  const d = p.dead!;
  return `
    <main class="death">
      <h1>${esc(p.name)} is dead</h1>
      <p class="cause">${esc(d.cause)}</p>
      <p class="fine">${esc(formatDate(d.t))}, ${esc(formatClock(d.t))}. Age ${ageYears(p, d.t)}. ${p.stats.daysAlive} days lived, ${p.stats.shiftsWorked} shifts worked.</p>
      <section class="panel">
        <h2>What led here</h2>
        <ol class="chain">${d.chain.map((c) => `<li>${esc(c)}</li>`).join("")}<li><b>${esc(d.cause)}</b></li></ol>
        ${deathHintHtml(d.cause)}
      </section>
      <div class="row gap center">
        <button id="death-load" class="primary">Load your last save</button>
        <button id="death-new">New life in ${esc(s.village.name)}</button>
        <button id="death-title">Title screen</button>
      </div>
      <p class="fine">The game saves at the start of each day and when you pause. Export saves often if you want checkpoints.</p>
    </main>`;
}
