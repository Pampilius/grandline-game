import { diffGains, gainsLine, snapshot } from "../systems/player/gains";
import { rememberGains } from "./gains-ui";
import { chartColour, chartSelectGroup, followYou, islandCanvasHtml, wireIslandCanvas } from "./island-canvas";
import { honestSaleRisk } from "../systems/crime/crime";
import { basePanel } from "./building-ui";
// Island, fight, encounter, captivity and fighting-gear UI (Milestone 4). State in, HTML out,
// plus wiring for the buttons. Game rules live in src/systems/island and src/systems/combat.
import { type CreatureDef, CREATURES } from "../data/creatures";
import { AMMO, type AmmoId, GEAR, type GearDef, type GearId, PROFICIENCIES, type Proficiency } from "../data/gear";
import { loadoutSlots, maxMoveTier, MOVE_IDS, MOVE_TIERS, type MoveDef, type MoveId, MOVES, RANGE_NAMES, RANGES, STYLES, type StyleId, STYLE_IDS, styleCost } from "../data/moves";
import { MAPS, type MapId, SITES, TERRAIN } from "../data/terrain";
import { APTITUDE_INFO } from "../data/skills";
import type { GameState } from "../core/state";
import { tideState, toDate } from "../core/time";
import { act, activeFoes, fightOptions, oddsEstimate } from "../systems/combat/fight";
import {
  ammoForSale, ammoPrice, armourOf, buyAmmo, buyGear, canRaiseStyle, currentStyle, defaultLoadout, discoveryProgress, equip, gearDef, gearForSale, gearPrice, knownMoves, mapsForSale,
  raiseStyle, sellGear, setLoadout, usable, weaponOf,
} from "../systems/combat/gear";
import { bookProgress, bookTeaches } from "../systems/growth/books";
import { captiveDay, type CaptiveChoice, deathHint, finishFight, type FightReport } from "../systems/combat/outcomes";
import { isKnown, terrainAt } from "../systems/island/generate";
import { cdef, direction, groupName, hostile } from "../systems/island/groups";
import { encounterOptions, mapActions, performMapAction, resolveEncounter, stalk } from "../systems/island/map";
import { buyMap, findPath, formatMinutes, leaveVillage, pathMinutes, playerTile, setDestination, shoalsOpen, siteAt } from "../systems/island/travel";
import { app } from "./app";
import { healthFraction } from "../systems/player/health";
import { bar, esc, maybeById, onClickAll } from "./dom";

let report: FightReport | null = null;
let target = 0;
let selectedGroup: number | null = null;

const CELL = 16;

// ---------- The map ----------
export function islandSvg(state: GameState): string {
  const is = state.island;
  const p = state.player!;
  const out: string[] = [];
  const W = is.w * CELL, H = is.h * CELL;
  out.push(`<svg id="island-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="island-svg">`);
  for (let y = 0; y < is.h; y++)
    for (let x = 0; x < is.w; x++) {
      const t = terrainAt(is, x, y);
      const known = isKnown(is, x, y);
      const colour = t === "sea" ? TERRAIN.sea.colour : known ? TERRAIN[t].colour : "#0d1a24";
      out.push(`<rect x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="${CELL}" fill="${colour}"${t === "shoals" && known && !shoalsOpen(state) ? ' opacity="0.55"' : ""}/>`);
    }
  // Village label.
  out.push(`<text x="${is.vx * CELL + CELL / 2}" y="${(is.vy + 1) * CELL + 12}" class="map-label">${esc(state.village.name)}</text>`);
  // Sites you know (and ones a map claims).
  for (const s of is.sites) {
    const def = SITES[s.kind];
    if (s.known) out.push(`<text x="${s.x * CELL + CELL / 2}" y="${s.y * CELL + CELL * 0.78}" class="map-site"><title>${esc(def.name)}</title>${def.icon}</text>`);
    else if (s.believedX !== undefined && s.believedY !== undefined) out.push(`<text x="${s.believedX * CELL + CELL / 2}" y="${s.believedY * CELL + CELL * 0.78}" class="map-site guess"><title>${esc(def.name)} (according to a map)</title>?</text>`);
  }
  // Contract marks: where a missing person might be.
  for (const c of state.board.contracts) {
    if (c.kind === "find" && c.status === "accepted" && !c.carrying && c.tile) {
      const ox = ((c.id * 7) % 3) - 1, oy = ((c.id * 11) % 3) - 1;
      out.push(`<text x="${(c.tile.x + ox) * CELL + CELL / 2}" y="${(c.tile.y + oy) * CELL + CELL * 0.8}" class="map-site contract-mark"><title>${esc(c.title)} (somewhere around here)</title>!</text>`);
    }
  }
  // Path.
  if (p.map?.path.length) {
    const pts = [`${(p.map.x + 0.5) * CELL},${(p.map.y + 0.5) * CELL}`, ...p.map.path.map((k) => `${((k % is.w) + 0.5) * CELL},${(Math.floor(k / is.w) + 0.5) * CELL}`)];
    out.push(`<polyline points="${pts.join(" ")}" class="map-path"/>`);
  }
  // Groups you can see.
  for (const g of is.groups) {
    if (!g.seen) continue;
    const cls = hostile(g) ? (g.aware && g.state === "hunt" ? "danger" : "hostile") : "calm";
    out.push(`<g class="map-group ${cls}${selectedGroup === g.id ? " sel" : ""}${g.contract !== undefined ? " contract" : ""}" data-group="${g.id}"><circle cx="${g.x * CELL}" cy="${g.y * CELL}" r="${CELL * 0.42}"/><text x="${g.x * CELL}" y="${g.y * CELL + 4}">${g.hp.length}</text><title>${esc(groupName(g))}</title></g>`);
  }
  // Camp and you.
  for (const v of state.sea?.vessels ?? []) if (v.where === "out" && v.out && v.id !== p.map?.afloat) out.push(`<text x="${v.out.x * CELL + CELL / 2}" y="${v.out.y * CELL + CELL * 0.8}" class="map-site boat"><title>Your ${esc(v.name)}</title>⛵</text>`);
  if (p.map?.afloat !== undefined) out.push(`<text x="${(p.map.x + 0.5) * CELL}" y="${p.map.y * CELL - 2}" class="map-site boat"><title>You're on the water</title>⛵</text>`);
  if (p.camp) out.push(`<text x="${p.camp.x * CELL + CELL / 2}" y="${p.camp.y * CELL - 2}" class="map-site">${p.camp.fire ? "🔥" : "⛺"}</text>`);
  const you = playerTile(state);
  out.push(`<circle cx="${(you.x + 0.5) * CELL}" cy="${(you.y + 0.5) * CELL}" r="${CELL * 0.38}" class="map-you"/>`);
  out.push("</svg>");
  return out.join("");
}

function legend(state: GameState): string {
  const present = new Set(state.island.tiles.split(""));
  const items = (Object.keys(TERRAIN) as (keyof typeof TERRAIN)[]).filter((t) => t !== "sea" && present.has(TERRAIN[t].code)).map((t) => `<span><i style="background:${chartColour(t)}"></i>${esc(TERRAIN[t].name)}</span>`);
  return `<div class="legend">${items.join("")}<span><i style="background:#e6d6b2"></i>Unexplored</span><span><i class="dot danger"></i>Danger</span><span><i class="dot calm"></i>Animals</span></div>`;
}

/** The Here tab while you're out on the island. */
export function islandView(state: GameState): string {
  const p = state.player!;
  const is = state.island;
  const { x, y } = p.map!;
  const t = terrainAt(is, x, y);
  const site = siteAt(state, x, y);
  const acts = mapActions(state);
  const seen = is.groups.filter((g) => g.seen);
  const tide = tideState(state.time, state.village.tideOffset);
  const walking = p.map!.path.length ? `<p>Walking: about <b>${esc(formatMinutes(pathMinutes(state, p.map!.path, p.map!)))}</b> to go. <button id="map-stop" class="mini">Stop</button></p>` : `<p class="fine">Click anywhere on the map to walk there. Time runs while you walk; it pauses by itself when something happens.</p>`;
  return `<div class="island">
    <section class="panel map-panel">
      ${islandCanvasHtml(560)}
      ${legend(state)}
    </section>
    <div class="stack map-side">
      <section class="panel">
        <h2>${esc(TERRAIN[t].name)}${site ? ` · ${esc(SITES[site.kind].name)}` : ""}</h2>
        <p class="fine">${site ? esc(SITES[site.kind].description) + " " : ""}Danger: ${esc(TERRAIN[t].danger || "—")}. Tide: ${esc(tide.toLowerCase())}${state.island.sites.some((s) => s.kind === "wreck") ? ` (shoals ${shoalsOpen(state) ? "walkable" : "flooded"})` : ""}.${p.map!.careful ? " Searching carefully." : ""}</p>
        ${walking}
      </section>
      ${app.mapMessages.length ? `<section class="panel"><h2>What happened <button id="map-clear" class="mini">Clear</button></h2><div class="msgs">${app.mapMessages.slice(-8).map((m) => `<p>${esc(m)}</p>`).join("")}</div></section>` : ""}
      ${basePanel(state)}
      ${seen.length ? `<section class="panel"><h2>You can see</h2>${seen.map((g) => groupCard(state, g.id)).join("")}</section>` : ""}
      <section class="panel"><h2>Do something here</h2><div class="actions">${acts.map((a, i) => `
        <button class="action" data-mapact="${i}" ${a.blocked ? "disabled" : ""} title="${esc(a.blocked ?? a.detail)}">
          <b>${esc(a.label)}</b><span class="fine">${esc(a.blocked ?? a.detail)}</span>${a.minutes ? `<span class="dur">${esc(formatMinutes(a.minutes))}</span>` : ""}
        </button>`).join("")}</div></section>
    </div>
  </div>`;
}

function groupCard(state: GameState, id: number): string {
  const g = state.island.groups.find((x) => x.id === id);
  if (!g) return "";
  const p = state.player!;
  const def = cdef(g);
  const d = Math.hypot(g.x - (p.map!.x + 0.5), g.y - (p.map!.y + 0.5));
  const status = g.aware ? (g.state === "hunt" ? "coming for you" : g.state === "flee" ? "running away" : "watching you") : "hasn't noticed you";
  return `<div class="group-card ${hostile(g) ? "hostile" : ""} ${selectedGroup === g.id ? "sel" : ""}">
    <b>${esc(groupName(g))}</b> <span class="fine">${esc(direction(state, g))} · ${esc(status)}</span>
    <div class="fine">${esc(def.description)} Odds: <b>${esc(oddsEstimate(state, g))}</b>.</div>
    <div class="row gap">
      <button class="mini" data-stalk="${g.id}" ${d > 2.5 ? "disabled title=\"Get within 2 tiles first\"" : ""}>${hostile(g) ? "Sneak up and attack" : "Stalk it"}</button>
      <button class="mini" data-approach="${g.id}">Go towards</button>
      <button class="mini" data-avoid="${g.id}">Walk away</button>
    </div>
  </div>`;
}

/** The Map tab: the island as far as you know it. */
export function mapTab(state: GameState): string {
  const p = state.player!;
  const known = state.island.known.split("").filter((c, i) => c === "1" && state.island.tiles[i] !== "~").length;
  const land = state.island.tiles.split("").filter((c) => c !== "~").length;
  return `<div class="island">
    <section class="panel map-panel">
      ${islandCanvasHtml(640)}
      ${legend(state)}
    </section>
    <div class="stack map-side">
      <section class="panel">
        <h2>The island <span class="fine">${state.island.w * 0.5} × ${state.island.h * 0.5} km</span></h2>
        <p class="fine">You know about ${Math.round((known / Math.max(1, land)) * 100)}% of the island. Explore, or buy maps (general store, woodcutters, harbour…). Some maps are wrong.</p>
        ${p.map ? "" : `<button id="leave-village" class="primary">Head out of the village</button>`}
      </section>
      <section class="panel"><h2>Places you know</h2><ul class="plain">${state.island.sites.filter((s) => s.known).map((s) => `<li>${SITES[s.kind].icon} ${esc(SITES[s.kind].name)}</li>`).join("") || "<li class=\"fine\">None yet.</li>"}</ul></section>
    </div>
  </div>`;
}

// ---------- Overlays: encounter, fight, report ----------
export function islandOverlay(state: GameState): string {
  const p = state.player!;
  if (report) return reportModal(report);
  if (p.fight) return fightModal(state);
  if (p.encounter) return encounterModal(state);
  return "";
}

function encounterModal(state: GameState): string {
  const p = state.player!;
  const e = p.encounter!;
  const g = state.island.groups.find((x) => x.id === e.groupId);
  const opts = encounterOptions(state);
  return `<div class="modal-back"><section class="panel event-pop encounter">
    <h2>${e.how === "ambush" ? "Ambush!" : "Trouble"}</h2>
    <p>${esc(e.text)}</p>
    ${g ? `<p class="fine">${esc(cdef(g).description)} Odds: <b>${esc(oddsEstimate(state, g))}</b>.</p>` : ""}
    <div class="talk-opts">${opts.map((o) => `<button data-enc="${o.kind}" title="${esc(o.detail)}">${esc(o.label)}<span class="fine"> · ${esc(o.detail)}</span></button>`).join("")}</div>
  </section></div>`;
}

function fightModal(state: GameState): string {
  const p = state.player!;
  const f = p.fight!;
  const opts = fightOptions(state, f);
  const alive = activeFoes(f);
  if (!alive.includes(target)) target = alive[0] ?? 0;
  const w = weaponOf(p);
  const foes = f.foes.map((x, i) => {
    const def = CREATURES[x.creature] as CreatureDef;
    const status = x.out ? { dead: "dead", ko: "out cold", fled: "fled", surrendered: "gave up" }[x.out] : [x.down ? "down" : "", x.stagger ? "staggered" : "", x.bleed > 0.5 ? "bleeding" : "", x.slowed ? "slowed" : "", f.grappling === i ? "grappled" : ""].filter(Boolean).join(", ");
    return `<button class="foe ${x.out ? "out" : ""} ${i === target && !x.out ? "sel" : ""}" data-target="${i}" ${x.out ? "disabled" : ""}>
      <b>${esc(x.name)}</b>${x.weapon ? ` <span class="fine">(${esc((GEAR[x.weapon] as GearDef).name.toLowerCase())})</span>` : ""}
      ${bar(Math.max(0, x.hp) / x.maxHp, `${Math.max(0, Math.round(x.hp))} / ${x.maxHp}`)}
      <span class="fine">${esc(status || `tier ${def.tier}`)}</span></button>`;
  }).join("");
  const moves = opts.filter((o) => o.kind === "move");
  const other = opts.filter((o) => o.kind !== "move");
  return `<div class="modal-back"><section class="panel fight">
    <header class="talk-head"><div><h2>Fight: ${esc(f.foes.length > 1 ? `${f.foes.length} ${(CREATURES[f.foes[0]!.creature] as CreatureDef).plural}` : f.foes[0]!.name)}</h2>
      <p class="fine">Turn ${f.turn} · Range: <b>${esc(RANGE_NAMES[f.range])}</b> · ${esc(w ? gearDef(w).name : "Bare hands")}${w && gearDef(w).ammo ? ` (${p.combat.ammo[gearDef(w).ammo!] ?? 0} ${esc(AMMO[gearDef(w).ammo!].name.toLowerCase())})` : ""}${f.stance ? ` · ${esc((MOVES[f.stance] as MoveDef).name)}` : ""}${f.down ? " · <b>You're down</b>" : ""}</p></div></header>
    <div class="ranges">${RANGES.map((r) => `<span class="${r === f.range ? "on" : ""}">${esc(RANGE_NAMES[r])}</span>`).join("")}</div>
    <div class="foes">${foes}</div>
    ${f.allies?.length ? `<div class="allies fine">With you: ${f.allies.map((a) => `<span class="ally ${a.out ? "out" : ""}"><b>${esc(a.name)}</b> ${a.out ? esc(a.out === "down" ? "down" : a.out) : bar(Math.max(0, a.hp) / a.maxHp, `${Math.max(0, Math.round(a.hp))}`)}</span>`).join(" ")}</div>` : ""}
    <div class="you-fight">
      <span>Stamina ${bar(Math.max(0, f.stamina) / f.maxStamina, `${Math.round(f.stamina)} / ${f.maxStamina}`)}</span>
      <span>Momentum <b>${"●".repeat(f.momentum)}${"○".repeat(5 - f.momentum)}</b></span>
      <span>Blood ${bar(p.health.blood / 100, `${Math.round(p.health.blood)}`)}</span>
    </div>
    <div class="transcript fight-log" id="fight-log">${f.log.slice(-12).map((l) => `<p>${esc(l)}</p>`).join("")}</div>
    <div class="talk-opts">${moves.map((o) => optButton(o, opts.indexOf(o))).join("")}</div>
    <div class="talk-opts">${other.map((o) => optButton(o, opts.indexOf(o))).join("")}</div>
  </section></div>`;
}

function optButton(o: ReturnType<typeof fightOptions>[number], i: number): string {
  return `<button data-fight="${i}" ${o.blocked ? "disabled" : ""} title="${esc(o.blocked ?? o.detail)}" class="${o.kind === "move" ? "move" : ""}">${esc(o.label)}${o.blocked ? `<span class="fine"> · ${esc(o.blocked)}</span>` : ""}</button>`;
}

function reportModal(r: FightReport): string {
  return `<div class="modal-back"><section class="panel event-pop">
    <h2>${esc(r.title)}</h2>
    ${r.lines.map((l) => `<p>${esc(l)}</p>`).join("")}
    <div class="row gap"><button id="report-ok" class="primary">OK</button></div>
  </section></div>`;
}

// ---------- Captivity ----------
export function captiveScreen(state: GameState, log: string[]): string {
  const p = state.player!;
  const c = p.captive!;
  const days = toDate(state.time).dayIndex - c.since;
  return `<main class="death captive">
    <h1>Captured</h1>
    <p class="cause">Tied to a post in the bandits' camp. Day ${days + 1}.</p>
    <p class="fine">Hunger ${Math.round(p.needs.hunger)} · Energy ${Math.round(p.needs.energy)} · Health ${Math.round(healthFraction(p, state.time) * 100)}% · Blood ${Math.round(p.health.blood)}. They want ${c.ransom} b for you.</p>
    ${log.length ? `<section class="panel"><div class="msgs">${log.slice(-6).map((l) => `<p>${esc(l)}</p>`).join("")}</div></section>` : ""}
    <div class="row gap center">
      <button data-captive="escape" class="primary">Try to escape</button>
      <button data-captive="work">Work for them</button>
      <button data-captive="wait">Wait for a ransom</button>
    </div>
    <p class="fine">Escaping depends on Lockpicking, Stealth and Agility, and gets easier once you know the camp. Failing hurts. Your family may pay if they can.</p>
  </main>`;
}

export function deathHintHtml(cause: string): string {
  const h = deathHint(cause);
  return h ? `<p class="hint">What you might have known: ${esc(h)}</p>` : "";
}

// ---------- Character tab: fighting ----------
export function fightingSection(state: GameState): string {
  const p = state.player!;
  const c = p.combat;
  const styles = STYLE_IDS.map((s: StyleId) => {
    const st = c.styles[s];
    const cost = styleCost(st.level);
    return `<tr><td><b>${esc(STYLES[s].name)}</b><div class="fine">${esc(STYLES[s].description)}</div></td>
      <td class="num big">${st.level}</td>
      <td>${bar(Math.min(1, st.xp / cost), `${Math.floor(st.xp)} / ${cost} XP`)} <span class="fine">${esc(APTITUDE_INFO[st.aptitude].name)} talent · moves up to ${esc(MOVE_TIERS[maxMoveTier(st.level)] ?? "")}</span></td>
      <td><button class="mini" data-raise="${s}" ${canRaiseStyle(p, s) ? "" : "disabled"}>Raise</button></td></tr>`;
  }).join("");
  const known = knownMoves(p);
  const inHand = currentStyle(p);
  const moves = STYLE_IDS.map((sty: StyleId) => {
    const lo = c.loadouts[sty] ?? defaultLoadout(p, sty);
    const slots = loadoutSlots(c.styles[sty].level);
    const attacksIn = lo.filter((m) => !(MOVES[m] as MoveDef).stance).length;
    const stancesIn = lo.filter((m) => (MOVES[m] as MoveDef).stance).length;
    const rows = MOVE_IDS.filter((m) => (MOVES[m] as MoveDef).style === sty).map((m: MoveId) => {
      const def = MOVES[m] as MoveDef;
      const have = known.includes(m);
      const inLoadout = lo.includes(m);
      const full = def.stance ? stancesIn >= 1 : attacksIn >= slots;
      const rec = c.moves[m];
      const prog = discoveryProgress(p, m);
      return `<tr class="${have ? "" : "dim"}">
      <td>${have ? `<input type="checkbox" data-load="${m}" data-lstyle="${sty}" ${inLoadout ? "checked" : ""} ${!inLoadout && full ? "disabled" : ""}>` : ""}</td>
      <td><b>${esc(def.name)}</b> <span class="fine">${esc(MOVE_TIERS[def.tier] ?? "")}${def.stance ? " · stance" : ""}${def.profs ? ` · ${esc(def.profs.map((x) => PROFICIENCIES[x]?.name ?? x).join("/"))} only` : ""}</span><div class="fine">${esc(def.description)}</div></td>
      <td class="fine">${have ? (usable(p, m) ? `mastery ${Math.round(rec?.mastery ?? 0)}` : "style level too low") : esc(`${def.learn}${prog ? ` (${prog})` : ""}`)}</td></tr>`;
    }).join("");
    return `<h3>${esc(STYLES[sty].name)} moves <span class="fine">(${attacksIn}/${slots} moves + ${stancesIn}/1 stance${sty === inHand ? " · <b>in use now</b>" : ""})</span></h3><table class="table">${rows}</table>`;
  }).join("");
  const profs = (Object.keys(PROFICIENCIES) as Proficiency[]).filter((x) => (c.prof[x] ?? 0) >= 0.5).map((x) => `<li>${esc(PROFICIENCIES[x]!.name)} ${bar(Math.min(1, (c.prof[x] ?? 0) / 100), `${Math.floor(c.prof[x] ?? 0)}`)}</li>`).join("");
  const ammo = (Object.keys(AMMO) as AmmoId[]).filter((a) => (c.ammo[a] ?? 0) > 0).map((a) => `${c.ammo[a]} ${esc(AMMO[a].name.toLowerCase())}`).join(", ");
  const gear = c.gear.map((g) => {
    const def = gearDef(g);
    const on = c.equipped.weapon === g.uid || c.equipped.armour === g.uid;
    const btn = g.id === "bottledMap" ? `<button class="mini" data-openbottle>Open it</button>` : def.slot === "kit" || def.slot === "valuable" || def.slot === "book" ? "" : on ? `<button class="mini" data-unequip="${def.slot}">Put away</button>` : `<button class="mini" data-equip="${g.uid}">Use</button>`;
    return `<li><b>${esc(g.name ?? def.name)}</b>${def.rarity ? ` <span class="tag">${esc(def.rarity)}</span>` : ""}${on ? " <span class=\"tag good\">in use</span>" : ""} <span class="fine">${def.slot === "weapon" ? `${esc(STYLES[def.style ?? "brawler"].name)}${def.prof && PROFICIENCIES[def.prof] ? ` (${esc(PROFICIENCIES[def.prof]!.name.toLowerCase())})` : ""}${def.ammo ? `, fires ${esc(AMMO[def.ammo].name.toLowerCase())}` : ""}, damage ×${(def.damage ?? 1).toFixed(1)}${(def.str ?? 0) > p.attributes.strength.level ? `, needs STR ${def.str}` : ""}` : def.slot === "armour" ? `armour ${def.armour}` : def.slot === "valuable" ? `worth about ${def.price} b` : def.slot === "book" ? `book: ${esc(bookTeaches(g))}; needs Literacy ${def.book?.literacy ?? 0}; ${esc(bookProgress(g))} (read it from the Here tab)` : "kit"} · quality ${Math.round(g.quality * 100)}%${def.style === "swordsman" ? ` · edge ${Math.round(g.edge)}%` : ""}</span> ${btn}</li>`;
  }).join("");
  return `<section class="panel">
    <h2>Fighting</h2>
    <table class="table">${styles}</table>
    <p class="fine">Fights give style XP; spend it to raise a style. Higher levels unlock stronger moves. Some moves you work out yourself through practice.</p>
    <p class="fine">Tick the moves to bring into fights. Each style keeps its own set; more slots at style levels 10, 20 and 35. What's in your hands decides the style.</p>
    ${moves}
    <h3>Weapon skill</h3>
    ${profs ? `<ul class="plain">${profs}</ul>` : "<p class=\"fine\">You get better with each kind of blade or ranged weapon by using it.</p>"}
    <h3>Gear</h3>
    ${ammo ? `<p class="fine">Ammunition: ${ammo}.</p>` : ""}
    <ul class="plain">${gear || "<li class=\"fine\">Nothing but your fists.</li>"}</ul>
    ${p.combat.maps.length ? `<h3>Maps</h3><ul class="plain">${p.combat.maps.map((m: MapId) => `<li>${esc(MAPS[m].name)}</li>`).join("")}</ul>` : ""}
  </section>`;
}

// ---------- Village: gear and maps for sale ----------
export function gearShopPanel(state: GameState): string {
  const p = state.player!;
  const gear = gearForSale(state, p.location);
  const ammo = ammoForSale(state, p.location);
  const maps = mapsForSale(p.location).filter((m) => !p.combat.maps.includes(m));
  if (!gear.length && !maps.length && !ammo.length) return "";
  return `<section class="panel"><h2>Gear and maps</h2>
    <table class="table">${gear.map((g: GearId) => {
      const def = GEAR[g] as GearDef;
      const price = gearPrice(state, g);
      return `<tr><td><b>${esc(def.name)}</b><div class="fine">${esc(def.description)}</div></td><td class="num">${price} b</td><td class="btns"><button data-buygear="${g}" ${p.money < price ? "disabled" : ""}>Buy</button></td></tr>`;
    }).join("")}${ammo.map((a: AmmoId) => {
      const price = ammoPrice(state, a);
      return `<tr><td><b>${esc(AMMO[a].name)} ×${AMMO[a].bundle}</b><div class="fine">${esc(AMMO[a].description)} You have ${p.combat.ammo[a] ?? 0}.</div></td><td class="num">${price} b</td><td class="btns"><button data-buyammo="${a}" ${p.money < price ? "disabled" : ""}>Buy</button></td></tr>`;
    }).join("")}${maps.map((m) => `<tr><td><b>${esc(MAPS[m].name)}</b><div class="fine">${esc(MAPS[m].description)}</div></td><td class="num">${MAPS[m].price} b</td><td class="btns"><button data-buymap="${m}" ${p.money < MAPS[m].price ? "disabled" : ""}>Buy</button></td></tr>`).join("")}</table>
    ${p.combat.gear.length ? `<p class="fine">Sell gear: ${p.combat.gear.map((g) => `<button class="mini" data-sellgear="${g.uid}">${esc(gearDef(g).name)}</button>`).join(" ")}</p>` : ""}
  </section>`;
}

// ---------- Wiring ----------
export interface IslandHooks {
  render: () => void;
  message: (lines: string[]) => void;
}

export function wireIsland(root: HTMLElement, hooks: IslandHooks): void {
  const s = app.state;
  if (!s?.player) return;
  const p = s.player;
  if (root.querySelector("#island-canvas")) {
    followYou(s);
    chartSelectGroup(selectedGroup);
    wireIslandCanvas(s, {
      group: (id) => { selectedGroup = id; hooks.render(); },
      tile: (x, y) => {
        if (!p.map) return;
        const msg = setDestination(s, x, y);
        app.mapMessages.push(msg);
        if (p.map.path.length && app.speed === 0) app.setSpeed(2);
        hooks.render();
      },
    });
  }
  const stop = root.querySelector<HTMLElement>("#map-stop");
  if (stop) stop.onclick = () => { if (p.map) p.map.path = []; app.setSpeed(0); hooks.render(); };
  const clear = root.querySelector<HTMLElement>("#map-clear");
  if (clear) clear.onclick = () => { app.mapMessages = []; hooks.render(); };
  const leave = root.querySelector<HTMLElement>("#leave-village");
  const goOut = () => { const out = app.doIt(() => [leaveVillage(s)]); app.mapMessages = []; hooks.message(out); };
  if (leave) leave.onclick = goOut;
  onClickAll(root, "[data-leave]", goOut);
  onClickAll(root, "[data-mapact]", (el) => {
    const a = mapActions(s)[Number(el.dataset.mapact)];
    if (!a) return;
    app.setSpeed(0);
    const before = snapshot(s);
    app.doIt(() => {
      const r = performMapAction(s, app.rng!, a);
      app.mapMessages.push(...r.messages.filter(Boolean), ...r.lines);
      if (s.player && !s.player.dead) {
        const g = diffGains(s, before);
        rememberGains(a.id, g);
        if (g.length) app.mapMessages.push(`→ ${gainsLine(g)}`);
      }
    });
  });
  onClickAll(root, "[data-stalk]", (el) => { app.setSpeed(0); app.doIt(() => { app.mapMessages.push(...stalk(s, app.rng!, Number(el.dataset.stalk))); }); });
  onClickAll(root, "[data-approach]", (el) => {
    const g = s.island.groups.find((x) => x.id === Number(el.dataset.approach));
    if (g && p.map) { app.mapMessages.push(setDestination(s, Math.floor(g.x), Math.floor(g.y))); if (app.speed === 0) app.setSpeed(1); hooks.render(); }
  });
  onClickAll(root, "[data-avoid]", (el) => {
    const g = s.island.groups.find((x) => x.id === Number(el.dataset.avoid));
    if (!g || !p.map) return;
    const dx = p.map.x + 0.5 - g.x, dy = p.map.y + 0.5 - g.y;
    const d = Math.hypot(dx, dy) || 1;
    for (let k = 6; k >= 2; k--) {
      const tx = Math.round(p.map.x + (dx / d) * k), ty = Math.round(p.map.y + (dy / d) * k);
      if (findPath(s, p.map, { x: tx, y: ty })) { app.mapMessages.push(setDestination(s, tx, ty)); break; }
    }
    if (app.speed === 0) app.setSpeed(2);
    hooks.render();
  });
  // Character tab: fighting.
  onClickAll(root, "[data-raise]", (el) => app.change(() => { hooks.message([raiseStyle(p, el.dataset.raise as StyleId)]); }));
  onClickAll(root, "[data-equip]", (el) => app.change(() => {
    const uid = Number(el.dataset.equip);
    const item = p.combat.gear.find((g) => g.uid === uid);
    if (item) hooks.message([equip(p, uid, gearDef(item).slot === "armour" ? "armour" : "weapon")]);
  }));
  onClickAll(root, "[data-unequip]", (el) => app.change(() => { hooks.message([equip(p, null, el.dataset.unequip as "weapon" | "armour")]); }));
  root.querySelectorAll<HTMLInputElement>("[data-load]").forEach((cb) => {
    cb.onchange = () => app.change(() => {
      const m = cb.dataset.load as MoveId;
      const sty = cb.dataset.lstyle as StyleId;
      const cur = p.combat.loadouts[sty] ?? defaultLoadout(p, sty);
      const next = cb.checked ? [...cur, m] : cur.filter((x) => x !== m);
      setLoadout(p, sty, next);
    });
  });
  // Shops.
  onClickAll(root, "[data-buygear]", (el) => app.change(() => { hooks.message([buyGear(s, p, el.dataset.buygear as GearId)]); }));
  onClickAll(root, "[data-buyammo]", (el) => app.change(() => { hooks.message([buyAmmo(s, p, el.dataset.buyammo as AmmoId)]); }));
  onClickAll(root, "[data-sellgear]", (el) => app.change(() => {
    const it = p.combat.gear.find((g) => g.uid === Number(el.dataset.sellgear));
    const risk = it ? honestSaleRisk(s, app.rng!, it) : [];
    hooks.message(risk.length ? risk : [sellGear(s, p, Number(el.dataset.sellgear))]);
  }));
  onClickAll(root, "[data-buymap]", (el) => app.change(() => { hooks.message([buyMap(s, app.rng!, el.dataset.buymap as MapId)]); }));
}

export function wireIslandOverlay(o: HTMLElement, hooks: IslandHooks): void {
  const s = app.state;
  if (!s?.player) return;
  const p = s.player;
  onClickAll(o, "[data-enc]", (el) => {
    app.doIt(() => { app.mapMessages.push(...resolveEncounter(s, app.rng!, el.dataset.enc as "fight")); });
  });
  onClickAll(o, "[data-target]", (el) => { target = Number(el.dataset.target); hooks.render(); });
  onClickAll(o, "[data-fight]", (el) => {
    const f = p.fight;
    if (!f) return;
    const opt = fightOptions(s, f)[Number(el.dataset.fight)];
    if (!opt || opt.blocked) return;
    app.doIt(() => {
      act(s, app.rng!, f, opt, target);
      if (f.result) {
        report = finishFight(s, app.rng!, f);
        report.lines.unshift(...f.log.slice(-3));
        app.mapMessages.push(`${report.title}.`);
      }
    });
    const log = maybeById("fight-log");
    if (log) log.scrollTop = log.scrollHeight;
  });
  const ok = o.querySelector<HTMLElement>("#report-ok");
  if (ok) ok.onclick = () => { report = null; hooks.render(); };
  onClickAll(o, "[data-captive]", () => undefined);
}

export function wireCaptive(root: HTMLElement, log: string[], rerender: () => void): void {
  const s = app.state;
  if (!s?.player) return;
  onClickAll(root, "[data-captive]", (el) => {
    app.doIt(() => { log.push(...captiveDay(s, app.rng!, el.dataset.captive as CaptiveChoice)); });
    rerender();
  });
}

export function hasIslandOverlay(state: GameState): boolean {
  const p = state.player;
  return !!p && (!!report || !!p.fight || !!p.encounter);
}

export function armourName(state: GameState): string {
  const a = armourOf(state.player!);
  return a ? gearDef(a).name : "none";
}
