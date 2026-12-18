// Building panels (Milestone 7): your base on the island map, and village services (carting,
// hired carpenters, the dock permit). State in, HTML out, plus wiring.
import { FITTING_IDS, FITTINGS, type FittingId, STRUCTURES, type StructureId } from "../data/buildings";
import { GEAR, type GearDef } from "../data/gear";
import { GOODS, type GoodId } from "../data/goods";
import type { GameState } from "../core/state";
import {
  baseHere, baseName, buyLand, buyPermit, capacity, cartMaterials, cartQuote, fdef, helpPrice, hireHelp, landPrice, materialsText, permitPrice,
  slotsFree, startFitting, storeGear, storeGoods, stored, takeGear, takeGoods, takeNews,
} from "../systems/building/base";
import { app } from "./app";
import { esc, onClickAll } from "./dom";

/** Shown in the map sidebar when you stand at one of your places. */
export function basePanel(state: GameState): string {
  const p = state.player!;
  const b = baseHere(state);
  if (!b) return "";
  const news = takeNewsPreview(b);
  const goods = (Object.entries(b.goods) as [GoodId, number][]).filter(([, q]) => q > 0.01);
  const bag = (Object.entries(p.inventory) as [GoodId, number][]).filter(([, q]) => q > 0.01);
  const fitOptions = b.structure && !b.project && slotsFree(b) > 0 ? FITTING_IDS.filter((f) => !b.fittings.includes(f) && !(FITTINGS[f].ground && b.structure === "treehouse")) : [];
  const near = Math.hypot(b.x - state.island.vx, b.y - state.island.vy) <= 12;
  return `<section class="panel base-panel">
    <h2>Your ${esc(baseName(b))}${b.structure ? ` <span class="fine">condition ${Math.round(b.condition)}%</span>` : ""}</h2>
    ${news.length ? `<div class="msgs warn">${news.map((n) => `<p>${esc(n)}</p>`).join("")}<button id="base-news" class="mini">OK</button></div>` : ""}
    ${b.structure ? `<p class="fine">${esc(STRUCTURES[b.structure].description)} Storage ${Math.round(stored(b))} / ${capacity(b)} kg.${b.fittings.length ? ` Fittings: ${b.fittings.map((f) => esc(FITTINGS[f].name.toLowerCase())).join(", ")}.` : ""}${b.known ? " Villagers know it's here." : " Nobody knows it's here (yet)."}</p>` : ""}
    ${b.project ? `<p class="fine">Building: <b>${esc(b.project.kind === "structure" ? STRUCTURES[b.project.target as StructureId].name : FITTINGS[b.project.target as FittingId].name)}</b>, ${Math.floor((b.project.done / b.project.need) * 100)}% done.</p>` : ""}
    ${b.structure && b.structure !== "cache" && b.structure !== "leanTo" && !b.owned && near ? `<p class="fine">This is village land. <button id="base-land" class="mini" ${p.money < landPrice(state, b) ? "disabled" : ""}>Buy it (${landPrice(state, b)} b)</button></p>` : ""}
    ${b.owned ? `<p class="fine">The land is yours.</p>` : ""}
    <h3>Stored here</h3>
    ${goods.length || b.gear.length || b.secret.length ? `<div class="chips">${goods.map(([g, q]) => `<button class="mini" data-take="${g}">${esc(GOODS[g].name)} ×${Math.round(q * 10) / 10} ↑</button>`).join("")}${[...b.gear, ...b.secret].map((it) => `<button class="mini" data-takegear="${it.uid}">${esc(it.name ?? (GEAR[it.id] as GearDef).name)}${b.secret.includes(it) ? " (hidden)" : ""} ↑</button>`).join("")}</div>` : `<p class="fine">Nothing.</p>`}
    ${bag.length || p.combat.gear.length ? `<h3>Put away</h3><div class="chips">${bag.map(([g, q]) => `<button class="mini" data-store="${g}">${esc(GOODS[g].name)} ×${Math.round(q * 10) / 10} ↓</button>`).join("")}${p.combat.gear.filter((g) => g.uid !== p.combat.equipped.weapon && g.uid !== p.combat.equipped.armour).map((it) => `<button class="mini" data-storegear="${it.uid}">${esc(it.name ?? (GEAR[it.id] as GearDef).name)} ↓</button>${b.fittings.includes("hiddenCompartment") ? `<button class="mini" data-hidegear="${it.uid}">hide</button>` : ""}`).join("")}</div>` : ""}
    ${fitOptions.length ? `<h3>Add a fitting <span class="fine">(${slotsFree(b)} slot${slotsFree(b) > 1 ? "s" : ""} free)</span></h3><table class="table">${fitOptions.map((f) => `<tr><td><b>${esc(fdef(f).name)}</b><div class="fine">${esc(fdef(f).description)} ${esc(materialsText(fdef(f).materials))}, ${fdef(f).hours} h.</div></td><td class="btns"><button class="mini" data-fit="${f}">Plan it</button></td></tr>`).join("")}</table>` : ""}
  </section>`;
}

function takeNewsPreview(b: { news: string[] }): string[] {
  return b.news.slice(-4);
}

/** Village side: carting materials and hiring a carpenter (at the carpenter's or woodcutters'), the dock permit (at the docks). */
export function buildingServicesPanel(state: GameState): string {
  const p = state.player!;
  const loc = p.location;
  const parts: string[] = [];
  const projects = p.building.bases.filter((b) => b.project);
  if ((loc === "carpenter" || loc === "woodcutters" || loc === "warehouses") && projects.length) {
    parts.push(`<p class="fine">Timber is heavy (30 kg a log). The carters will take what your site still needs, at shop prices plus the carting.</p><table class="table">${projects.map((b) => {
      const q = cartQuote(state, b);
      const pr = b.project!;
      const what = pr.kind === "structure" ? STRUCTURES[pr.target as StructureId].name : FITTINGS[pr.target as FittingId].name;
      const hp = helpPrice(state);
      return `<tr><td><b>${esc(what)}</b><div class="fine">${Math.floor((pr.done / pr.need) * 100)}% done${Object.keys(q.goods).length ? ` · still needs ${esc(materialsText(q.goods))}` : " · has its materials"}</div></td>
        <td class="btns">${Object.keys(q.goods).length ? `<button data-cart="${b.id}" ${q.blocked ? `disabled title="${esc(q.blocked)}"` : ""}>Cart it (${q.cost || "?"} b)</button>` : ""}
        ${loc === "carpenter" && !Object.keys(q.goods).length ? `<button data-help="${b.id}" ${p.money < hp * 5 ? "disabled" : ""}>Hire a carpenter, 5 days (${hp * 5} b)</button>` : ""}</td></tr>`;
    }).join("")}</table>${p.building.helpDays > 0 ? `<p class="fine">A carpenter is working for you: ${p.building.helpDays} more days.</p>` : ""}`);
  }
  if (loc === "harbour" && p.building.built.includes("hut") && !p.building.dockPermit) {
    parts.push(`<p>The harbourmaster can give you permission to build a dock on the island's shore. <button id="dock-permit" ${p.money < permitPrice(state) ? "disabled" : ""}>Pay ${permitPrice(state)} b</button></p>`);
  }
  return parts.length ? `<section class="panel"><h2>Building</h2>${parts.join("")}</section>` : "";
}

export function wireBuilding(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  const b = s.player.map ? baseHere(s) : undefined;
  const say = (f: () => string) => app.change(() => message([f()]));
  if (b) {
    onClickAll(root, "[data-take]", (el) => say(() => takeGoods(s, b, el.dataset.take as GoodId)));
    onClickAll(root, "[data-store]", (el) => say(() => storeGoods(s, b, el.dataset.store as GoodId, s.player!.inventory[el.dataset.store as GoodId] ?? 0)));
    onClickAll(root, "[data-storegear]", (el) => say(() => storeGear(s, b, Number(el.dataset.storegear), false)));
    onClickAll(root, "[data-hidegear]", (el) => say(() => storeGear(s, b, Number(el.dataset.hidegear), true)));
    onClickAll(root, "[data-takegear]", (el) => say(() => takeGear(s, b, Number(el.dataset.takegear))));
    onClickAll(root, "[data-fit]", (el) => say(() => startFitting(s, b, el.dataset.fit as FittingId)));
    const land = root.querySelector("#base-land") as HTMLButtonElement | null;
    if (land) land.onclick = () => say(() => buyLand(s, b));
    const news = root.querySelector("#base-news") as HTMLButtonElement | null;
    if (news) news.onclick = () => app.change(() => { takeNews(b); });
  }
  onClickAll(root, "[data-cart]", (el) => say(() => cartMaterials(s, Number(el.dataset.cart))));
  onClickAll(root, "[data-help]", (el) => say(() => hireHelp(s, Number(el.dataset.help), 5)));
  const permit = root.querySelector("#dock-permit") as HTMLButtonElement | null;
  if (permit) permit.onclick = () => say(() => buyPermit(s));
}
