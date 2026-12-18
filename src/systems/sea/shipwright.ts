import { terrainAt } from "../island/generate";
// Building and saving ships (design 15 §2, §5): laying a keel at your dock and slipway, raising a
// derelict found after a storm (or the old hull hidden in a sea cave), and patching up your own boats.
// The ship's quality comes from the skill of whoever did the work. Hired shipwrights work fast, but talk.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { GOODS, type GoodId } from "../../data/goods";
import { SHIP_NAMES, VESSELS, type VesselKind } from "../../data/ships";
import { addDeed } from "../board/deeds";
import { pushStory } from "../board/events";
import { materialsText } from "../building/base";
import { injure } from "../player/health";
import { trainAttribute, trainSkill } from "../player/progress";
import { buyPrice } from "../player/shop";
import { shoalsOpen } from "../island/travel";
import { addVessel, ownDock, pitchPrice, type Vessel } from "./ships";

export interface Derelict {
  id: number;
  siteId: number;
  kind: VesselKind;
  /** How sound the old hull is underneath (becomes the ship's quality). */
  quality: number;
  /** How smashed up it is: 0–100. */
  damage: number;
  /** You've found it. */
  found: boolean;
  /** Others know about it (it can be claimed out from under you). */
  talkedOf: boolean;
  /** From a storm (on the wreck shoals) or the old hull in a sea cave. */
  old: boolean;
}

export interface Hull {
  kind: VesselKind;
  name: string;
  origin: "built" | "derelict";
  /** Where the work is: your dock (a base id) or a wreck site (a site id). */
  base: number | null;
  site: number | null;
  derelict: number | null;
  done: number;
  need: number;
  needs: Partial<Record<GoodId, number>>;
  have: Partial<Record<GoodId, number>>;
  pitchNeed: number;
  pitchHave: number;
  /** Quality of the work so far: sum of quality × hours, and the hours. */
  qSum: number;
  qHours: number;
  /** Starting quality (a derelict's old hull). */
  baseQuality: number;
}

export const WRIGHT_HOURS_A_DAY = 6;

// ---------- Laying a keel ----------
export function keelBlocker(state: GameState, kind: VesselKind): string | null {
  const p = state.player!;
  if (state.sea.hull) return "You're already working on a hull.";
  const dock = ownDock(state);
  if (dock === null) return "You need a dock and slipway (build one on the shore).";
  const b = p.building.bases.find((x) => x.id === dock)!;
  if (!p.map || p.map.x !== b.x || p.map.y !== b.y) return "Go to your dock.";
  for (const [sk, lvl] of Object.entries(VESSELS[kind].build.skills) as [keyof typeof p.skills, number][])
    if (p.skills[sk].level < lvl) return `Needs ${sk === "shipwright" ? "Shipwright" : "Carpentry"} ${lvl}.`;
  return null;
}

export function layKeel(state: GameState, rng: Rng, kind: VesselKind, name?: string): string {
  const why = keelBlocker(state, kind);
  if (why) return why;
  const def = VESSELS[kind].build;
  const clean = (name ?? "").replace(/[<>"&]/g, "").trim().slice(0, 24) || rng.pick(SHIP_NAMES);
  state.sea.hull = {
    kind, name: clean, origin: "built", base: ownDock(state), site: null, derelict: null, done: 0, need: def.hours,
    needs: { ...def.materials }, have: {}, pitchNeed: def.pitch, pitchHave: 0, qSum: 0, qHours: 0, baseQuality: 0,
  };
  return `You lay the keel of a ${VESSELS[kind].name.toLowerCase()} on your slipway and call her the ${clean}. She needs ${materialsText(def.materials)}, ${def.pitch} barrels of pitch, and about ${def.hours} hours of work.`;
}

// ---------- Derelicts ----------
export function derelictAt(state: GameState, siteId: number): Derelict | undefined {
  return state.sea.derelicts.find((d) => d.siteId === siteId);
}

/** At world start (and on old saves): maybe an old hull hidden in a sea cave. */
export function seedOldHull(state: GameState, rng: Rng): void {
  const caves = state.island.sites.filter((s) => s.kind === "seaCave");
  if (!caves.length || !rng.chance(0.3)) return;
  const site = rng.pick(caves);
  state.sea.derelicts.push({ id: state.sea.nextDerelict++, siteId: site.id, kind: rng.chance(0.6) ? "sloop" : "ship", quality: rng.int(55, 80), damage: rng.int(70, 90), found: false, talkedOf: false, old: true });
}

/** After a storm, the wreck shoals may give up a hull worth saving (~1.5% per wreck per storm). */
function stormDerelicts(state: GameState, rng: Rng, out: string[]): void {
  if (state.weather.kind !== "Storm") return;
  for (const s of state.island.sites.filter((x) => x.kind === "wreck")) {
    if (derelictAt(state, s.id) || !rng.chance(0.015)) continue;
    state.sea.derelicts.push({ id: state.sea.nextDerelict++, siteId: s.id, kind: rng.chance(0.75) ? "sloop" : "ship", quality: rng.int(35, 70), damage: rng.int(45, 85), found: false, talkedOf: rng.chance(0.4), old: false });
    if (rng.chance(0.5)) out.push(`Fishermen say the storm threw something big up on the wreck shoals${s.known ? "" : " somewhere off the coast"}. A hull, maybe.`);
  }
}

export function repairNeeds(d: Derelict): { needs: Partial<Record<GoodId, number>>; pitch: number; hours: number } {
  const f = d.damage / 100;
  const k = d.kind === "ship" ? 1 : 0.35;
  const r = (lo: number, hi: number) => Math.round((lo + (hi - lo) * f) * k);
  return { needs: { timber: r(20, 60), rope: r(20, 50), cloth: r(10, 30), iron: r(10, 30), tools: Math.max(1, Math.round(3 * k)) }, pitch: r(5, 15), hours: Math.round((d.kind === "ship" ? 500 : 180) * (0.4 + f)) };
}

export function examineDerelict(state: GameState, siteId: number): string[] {
  const d = derelictAt(state, siteId);
  if (!d) return ["Nothing here but broken timbers."];
  d.found = true;
  const r = repairNeeds(d);
  return [
    `Half-buried in ${d.old ? "the cave's shingle" : "sand and weed"}: the hull of a ${VESSELS[d.kind].name.toLowerCase()}. ${d.quality >= 65 ? "Old oak, well fastened. Somebody built her properly." : "She was never a great ship, but the keel is sound."}`,
    `To float her again: ${materialsText(r.needs)}, ${r.pitch} barrels of pitch, and about ${r.hours} hours. Shipwright 25, or a hired shipwright (who will talk).`,
    d.talkedOf ? "There are fresh footprints around her. Others know she's here." : "Nobody else seems to know she's here.",
  ];
}

export function claimBlocker(state: GameState, siteId: number): string | null {
  const p = state.player!;
  const d = derelictAt(state, siteId);
  if (!d?.found) return "Look her over first.";
  if (state.sea.hull) return "You're already working on a hull.";
  if (p.skills.shipwright.level < 25 && (state.village.workers.boatwright ?? 0) < 1) return "You'd need Shipwright 25, or a shipwright to hire.";
  return null;
}

export function claimDerelict(state: GameState, rng: Rng, siteId: number, name?: string): string {
  const why = claimBlocker(state, siteId);
  if (why) return why;
  const d = derelictAt(state, siteId)!;
  const r = repairNeeds(d);
  const clean = (name ?? "").replace(/[<>"&]/g, "").trim().slice(0, 24) || rng.pick(SHIP_NAMES);
  state.sea.hull = {
    kind: d.kind, name: clean, origin: "derelict", base: null, site: siteId, derelict: d.id, done: 0, need: r.hours,
    needs: r.needs, have: {}, pitchNeed: r.pitch, pitchHave: 0, qSum: 0, qHours: 0, baseQuality: d.quality,
  };
  return `You mark her as yours and call her the ${clean}. Now the real work starts.${state.player!.skills.shipwright.level < 25 ? " You don't have the skill to do it yourself: hire a shipwright at the boat shed." : ""}`;
}

// ---------- Materials ----------
export function hullMissing(h: Hull): Partial<Record<GoodId, number>> {
  const out: Partial<Record<GoodId, number>> = {};
  for (const [g, q] of Object.entries(h.needs) as [GoodId, number][]) {
    const left = Math.max(0, q - (h.have[g] ?? 0));
    if (left > 0.001) out[g] = Math.round(left * 10) / 10;
  }
  return out;
}

export function hullReady(h: Hull): boolean {
  return !Object.keys(hullMissing(h)).length && h.pitchHave >= h.pitchNeed;
}

export function hullWhere(state: GameState, h: Hull): { x: number; y: number } | null {
  if (h.base !== null) { const b = state.player!.building.bases.find((x) => x.id === h.base); return b ? { x: b.x, y: b.y } : null; }
  const s = state.island.sites.find((x) => x.id === h.site);
  return s ? { x: s.x, y: s.y } : null;
}

export function atHull(state: GameState): boolean {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h || !p.map) return false;
  const w = hullWhere(state, h);
  return !!w && Math.hypot(w.x - p.map.x, w.y - p.map.y) <= 1.5;
}

/** Put what you carry into the hull. */
export function deliverToHull(state: GameState): string {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h || !atHull(state)) return "You're not at your hull.";
  const got: string[] = [];
  for (const [g, need] of Object.entries(hullMissing(h)) as [GoodId, number][]) {
    const n = Math.min(need, p.inventory[g] ?? 0);
    if (n <= 0) continue;
    p.inventory[g] = (p.inventory[g] ?? 0) - n;
    if ((p.inventory[g] ?? 0) <= 0.001) delete p.inventory[g];
    h.have[g] = (h.have[g] ?? 0) + n;
    got.push(`${Math.round(n * 10) / 10} ${GOODS[g].name.toLowerCase()}`);
  }
  return got.length ? `You add ${got.join(", ")}.` : `You carry nothing she needs. Still needed: ${hullNeedsText(h)}.`;
}

export function hullNeedsText(h: Hull): string {
  const m = materialsText(hullMissing(h));
  const pitch = Math.max(0, h.pitchNeed - h.pitchHave);
  return pitch > 0 ? `${m === "no materials" ? "" : `${m}, `}${pitch} barrels of pitch` : m;
}

/** Carting everything the hull still needs from the village (timber at shop prices, pitch from the boatwright). */
export function hullCartQuote(state: GameState): { cost: number; blocked: string | null } {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h) return { cost: 0, blocked: "You're not building anything." };
  if (!["carpenter", "woodcutters", "warehouses", "boatShed", "shipyard"].includes(p.location)) return { cost: 0, blocked: "Carting is arranged at the boat shed, the carpenter's, the woodcutters' or the warehouses." };
  const goods = hullMissing(h);
  const pitch = Math.max(0, h.pitchNeed - h.pitchHave);
  if (!Object.keys(goods).length && !pitch) return { cost: 0, blocked: "She has everything she needs." };
  let cost = 0, kg = 0;
  for (const [g, q] of Object.entries(goods) as [GoodId, number][]) {
    if ((state.village.goods[g].stock ?? 0) < q) return { cost: 0, blocked: `The village doesn't have ${q} ${GOODS[g].name.toLowerCase()} to sell. Wait for more, or for a trader.` };
    cost += buyPrice(state, p, g) * q;
    kg += GOODS[g].weight * q;
  }
  const pp = pitchPrice(state) * (state.village.locations.includes("boatShed") || state.village.locations.includes("shipyard") ? 1 : 1.5);
  cost += pitch * pp;
  kg += pitch * 40;
  const w = hullWhere(state, h);
  const dist = w ? Math.hypot(w.x - state.island.vx, w.y - state.island.vy) : 8;
  cost += 5 + kg * 0.04 * (1 + dist / 8);
  cost = Math.ceil(cost);
  return { cost, blocked: p.money < cost ? `That would cost ${cost} b.` : null };
}

export function cartToHull(state: GameState): string {
  const p = state.player!;
  const h = state.sea.hull;
  const q = hullCartQuote(state);
  if (!h || q.blocked) return q.blocked ?? "Nothing to cart.";
  p.money -= q.cost;
  state.village.coin += q.cost;
  for (const [g, n] of Object.entries(hullMissing(h)) as [GoodId, number][]) {
    state.village.goods[g].stock = Math.max(0, state.village.goods[g].stock - n);
    h.have[g] = (h.have[g] ?? 0) + n;
  }
  h.pitchHave = h.pitchNeed;
  if (h.derelict !== null) { const d = state.sea.derelicts.find((x) => x.id === h.derelict); if (d) d.talkedOf = true; }
  else { const b = p.building.bases.find((x) => x.id === h.base); if (b) b.known = true; }
  return `You pay ${q.cost} b. Carts and a barge take everything out to the ${h.name}. Half the village will know about her by tonight.`;
}

// ---------- The work ----------
function reqShipwright(h: Hull): number {
  return h.origin === "derelict" ? 25 : VESSELS[h.kind].build.skills.shipwright ?? 10;
}

export function hullWorkBlocker(state: GameState): string | null {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h) return "You're not building anything.";
  if (!atHull(state)) return "Go to her.";
  if (!hullReady(h)) return `Still needs ${hullNeedsText(h)}.`;
  if (p.skills.shipwright.level < reqShipwright(h) - 10) return `This is beyond you (Shipwright ${reqShipwright(h) - 10}+ just to help).`;
  if ((p.inventory.tools ?? 0) < 1) return "You need tools.";
  if (state.weather.kind === "Storm") return "Not in a storm.";
  if (h.site !== null && state.island.sites.find((s) => s.id === h.site)?.kind === "wreck" && !shoalsOpen(state)) return "The tide's in. She's under water until it falls.";
  if (p.needs.energy < 20) return "You're too tired.";
  return null;
}

/** How good your work is: Shipwright against what the ship asks, steadied by Carpentry. */
export function workQuality(state: GameState, h: Hull): number {
  const p = state.player!;
  const q = 45 + (p.skills.shipwright.level - reqShipwright(h)) * 1.6 + (p.skills.carpentry.level - 20) * 0.3 + p.attributes.intelligence.level * 0.2;
  return Math.max(5, Math.min(95, q));
}

function finishHull(state: GameState, rng: Rng): string {
  const p = state.player!;
  const h = state.sea.hull!;
  const work = h.qHours > 0 ? h.qSum / h.qHours : 60;
  const quality = Math.round(Math.max(5, Math.min(98, h.origin === "derelict" ? h.baseQuality * 0.6 + work * 0.4 : work)));
  let where: Vessel["where"] = "harbour";
  if (h.base !== null) where = h.base;
  else { const dock = ownDock(state); if (dock !== null) where = dock; }
  const v = addVessel(state, rng, h.kind, h.origin, h.origin === "derelict" ? 70 : 100, quality, h.name, where);
  if (h.derelict !== null) state.sea.derelicts = state.sea.derelicts.filter((d) => d.id !== h.derelict);
  state.sea.hull = null;
  state.sea.wrightDays = 0;
  addDeed(state, { who: p.name, whoId: -1, what: h.origin === "derelict" ? `raised a wrecked ${VESSELS[h.kind].name.toLowerCase()}` : `built a ${VESSELS[h.kind].name.toLowerCase()}`, tier: h.kind === "ship" ? 3 : h.kind === "sloop" ? 2 : 0, where: "the shore", kind: "explore" });
  const verdict = quality >= 75 ? "She's a fine ship." : quality >= 55 ? "She's sound." : quality >= 40 ? "She'll float. Probably." : "Every plank creaks. You'd be brave to take her past the reef.";
  return `The ${v.name} is finished${h.origin === "derelict" ? " and floating again" : ""}! ${verdict}${where === "harbour" ? " Some hired hands help you bring her round to the village docks." : typeof where === "number" ? " She's tied up at your dock." : ""}`;
}

/** Two hours on the hull. */
export function workOnHull(state: GameState, rng: Rng, hours = 2): string[] {
  const p = state.player!;
  const h = state.sea.hull!;
  const out: string[] = [];
  const want = reqShipwright(h);
  const rate = Math.max(0.3, Math.min(1.5, 0.5 + 0.5 * (p.skills.shipwright.level + p.skills.carpentry.level) / 2 / Math.max(10, want))) * (0.85 + p.attributes.strength.level / 200);
  const add = hours * rate;
  h.done = Math.min(h.need, h.done + add);
  h.qSum += workQuality(state, h) * add;
  h.qHours += add;
  trainSkill(p, "shipwright", 1.8 * hours, state.time, 70);
  trainSkill(p, "carpentry", 0.8 * hours, state.time, 60);
  trainAttribute(p, "strength", 0.3 * hours, state.time, 40);
  if (rng.chance(0.035 * hours / 2)) { p.inventory.tools = Math.max(0, (p.inventory.tools ?? 0) - 1); if ((p.inventory.tools ?? 0) <= 0) delete p.inventory.tools; out.push("A tool breaks."); }
  if (rng.chance(0.015 * hours / 2)) out.push(`A plank slips: ${injure(p, rng, rng.chance(0.5) ? "crush" : "cut")}.`);
  if (h.done >= h.need - 0.01) out.unshift(finishHull(state, rng));
  else out.unshift(`You work on the ${h.name} for ${hours} hours. (${Math.floor((h.done / h.need) * 100)}% done)`);
  return out;
}

/** Hire one of the village's shipwrights (boatwrights) to work on her, 6 hours a day. They'll talk. */
export function wrightPrice(state: GameState): number {
  return Math.round(24 + state.village.goods.tools.price * 0.15);
}

export function hireWrightBlocker(state: GameState, days: number): string | null {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h) return "You're not building anything.";
  if (p.location !== "boatShed" && p.location !== "shipyard") return "Shipwrights are hired at the boat shed or the shipyard.";
  if ((state.village.workers.boatwright ?? 0) < 1) return "There's no shipwright in the village.";
  if (!hullReady(h)) return "Get the materials there first.";
  if (p.money < wrightPrice(state) * days) return `That's ${wrightPrice(state) * days} b.`;
  return null;
}

export function hireWright(state: GameState, days: number): string {
  const why = hireWrightBlocker(state, days);
  if (why) return why;
  const p = state.player!;
  const h = state.sea.hull!;
  const cost = wrightPrice(state) * days;
  p.money -= cost;
  state.village.coin += cost;
  state.sea.wrightDays += days;
  if (h.derelict !== null) { const d = state.sea.derelicts.find((x) => x.id === h.derelict); if (d) d.talkedOf = true; }
  return `You pay ${cost} b. A shipwright will work on the ${h.name} for ${days} days. (Shipwrights drink in the tavern, and shipwrights talk.)`;
}

// ---------- Patching up your own boat ----------
export function selfRepairBlocker(state: GameState, v: Vessel): string | null {
  const p = state.player!;
  if (v.condition >= 98) return "She doesn't need it.";
  if ((p.inventory.timber ?? 0) < 1 || (p.inventory.rope ?? 0) < 1) return "You need a log of timber and a coil of rope.";
  if ((p.inventory.tools ?? 0) < 1) return "You need tools.";
  if (p.skills.shipwright.level < 5) return "You don't know where to start (Shipwright 5).";
  return null;
}

export function selfRepair(state: GameState, v: Vessel): string {
  const p = state.player!;
  const why = selfRepairBlocker(state, v);
  if (why) return why;
  p.inventory.timber = (p.inventory.timber ?? 0) - 1;
  p.inventory.rope = (p.inventory.rope ?? 0) - 1;
  for (const g of ["timber", "rope"] as GoodId[]) if ((p.inventory[g] ?? 0) <= 0.001) delete p.inventory[g];
  const gain = (6 + p.skills.shipwright.level / 5) * (v.kind === "ship" ? 0.4 : v.kind === "sloop" ? 0.7 : 1.2);
  v.condition = Math.min(100, v.condition + gain);
  trainSkill(p, "shipwright", 2.5, state.time, 45);
  return `You patch the ${v.name}'s seams. (Condition ${Math.round(v.condition)}%)`;
}

// ---------- Days passing ----------
export function shipwrightDaily(state: GameState, rng: Rng): string[] {
  const s = state.sea;
  const out: string[] = [];
  if (s.departed) return out;
  stormDerelicts(state, rng, out);
  if (!s.hullRumour && hasOldHullRumour(state) && rng.chance(0.004)) {
    s.hullRumour = true;
    out.push("An old fisherman in the tavern swears there's a ship hidden in one of the sea caves under the cliffs. \"My grandfather saw her. Nobody believed him either.\"");
  }
  const h = s.hull;
  if (h && s.wrightDays > 0 && hullReady(h)) {
    s.wrightDays--;
    const add = WRIGHT_HOURS_A_DAY;
    h.done = Math.min(h.need, h.done + add);
    h.qSum += 65 * add;
    h.qHours += add;
    if (h.done >= h.need - 0.01) out.push(`The shipwright you hired has finished: ${finishHull(state, rng)}`);
  } else if (s.wrightDays > 0 && !h) s.wrightDays = 0;
  // Someone else wants the derelict you're working on.
  const cur = s.hull;
  if (cur?.derelict !== null && cur?.derelict !== undefined) {
    const d = s.derelicts.find((x) => x.id === cur.derelict);
    if (d?.talkedOf && rng.chance(0.03) && !state.board.events.some((e) => e.key === "salvagers")) {
      pushStory(state, "salvagers", "Salvagers", `When you get to the ${cur.name}, three rough men are already there with crowbars. "Finders keepers, kid. This hull's ours."`,
        [{ id: "pay", label: "Pay them to go away (120 b)" }, { id: "stand", label: "Stand your ground (Intimidation, Strength)" }, { id: "go", label: "Let them have her" }]);
    }
  }
  return out;
}

export function resolveSalvagers(state: GameState, rng: Rng, choice: string): string[] {
  const p = state.player!;
  const h = state.sea.hull;
  if (!h) return ["The hull is gone already."];
  const lose = (): string[] => {
    if (h.derelict !== null) state.sea.derelicts = state.sea.derelicts.filter((d) => d.id !== h.derelict);
    state.sea.hull = null;
    state.sea.wrightDays = 0;
    return [`They take the ${h.name}, and everything you put into her.`];
  };
  if (choice === "pay") {
    if (p.money < 120) return ["You don't have it. They laugh.", ...lose()];
    p.money -= 120;
    return ["They count the coins, spit, and leave. They'll tell their friends you pay."];
  }
  if (choice === "stand") {
    const odds = 0.15 + p.skills.intimidation.level / 120 + p.attributes.strength.level / 150 + p.followers.length * 0.15;
    trainSkill(p, "intimidation", 2, state.time, 50);
    if (rng.chance(odds)) {
      const d = state.sea.derelicts.find((x) => x.id === h.derelict);
      if (d) d.talkedOf = rng.chance(0.5);
      return ["You don't move. Neither do they, for a long moment. Then they go."];
    }
    return [`They knock you into the shallows: ${injure(p, rng, "bruise", 0.2)}.`, ...lose()];
  }
  return lose();
}

// ---------- Debug ----------
/** A finished dock on the beach nearest the village. */
export function debugDock(state: GameState): string {
  const p = state.player!;
  const is = state.island;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (let y = 0; y < is.h; y++) for (let x = 0; x < is.w; x++) {
    if (terrainAt(is, x, y) !== "beach") continue;
    const d = Math.hypot(x - is.vx, y - is.vy);
    if (d >= 2 && d < bd && !p.building.bases.some((b) => b.x === x && b.y === y)) { bd = d; best = { x, y }; }
  }
  if (!best) return "No beach for a dock.";
  p.building.bases.push({ id: p.building.nextId++, x: best.x, y: best.y, structure: "dock", project: null, fittings: [], condition: 100, goods: {}, gear: [], secret: [], owned: true, known: false, news: [], notice: null });
  if (!p.building.built.includes("dock")) p.building.built.push("dock");
  for (const k of ["shipwright", "carpentry"] as const) p.skills[k].level = Math.max(p.skills[k].level, 45);
  p.inventory.tools = Math.max(p.inventory.tools ?? 0, 3);
  return "A dock on the nearest beach, Shipwright and Carpentry 45, and tools.";
}

/** A found wreck on the shoals, worth saving. */
export function debugDerelict(state: GameState): string {
  const s = state.island.sites.find((x) => x.kind === "wreck" && !derelictAt(state, x.id));
  if (!s) return "No free wreck site.";
  s.known = true;
  state.sea.derelicts.push({ id: state.sea.nextDerelict++, siteId: s.id, kind: "sloop", quality: 60, damage: 50, found: false, talkedOf: false, old: false });
  return "A sloop's hull lies on the wreck shoals (marked on your map).";
}

/** Site label for the map: a derelict you've found. */
export function derelictLabel(d: Derelict): string {
  return `${d.old ? "An old hull" : "A wrecked hull"} (${VESSELS[d.kind].name.toLowerCase()})`;
}

export function hasOldHullRumour(state: GameState): boolean {
  return state.sea.derelicts.some((d) => d.old && !d.found);
}

