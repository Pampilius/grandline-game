// Building (design 10): caches, a base that climbs the ladder (lean-to → treehouse → hut → cabin), a dock.
// Pick a tile, bring (or have carted) the materials, work the hours. Then fit it out, keep it
// standing, and keep thieves, animals and the mayor's men away from it. No DOM.
import { FITTINGS, type FittingDef, type FittingId, STRUCTURES, type StructureDef, type StructureId } from "../../data/buildings";
import { GOODS, type GoodId } from "../../data/goods";
import { SKILLS, type SkillId } from "../../data/skills";
import { bandOf, TERRAIN } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { terrainAt } from "../island/generate";
import { injure } from "../player/health";
import { trainAttribute, trainSkill } from "../player/progress";
import { buyPrice } from "../player/shop";
import type { Player } from "../player/types";
import type { GearItem } from "../combat/types";
import { addDeed } from "../board/deeds";
import { pushStory } from "../board/events";
import { living } from "../people/gossip";

export interface Project {
  kind: "structure" | "fitting";
  target: StructureId | FittingId;
  /** Hours of work done / needed. */
  done: number;
  need: number;
  /** Materials delivered so far. */
  have: Partial<Record<GoodId, number>>;
}

export interface Base {
  id: number;
  x: number;
  y: number;
  /** What stands there now (null = only a project so far). */
  structure: StructureId | null;
  project: Project | null;
  fittings: FittingId[];
  /** 0–100. */
  condition: number;
  goods: Partial<Record<GoodId, number>>;
  gear: GearItem[];
  /** In the hidden compartment. */
  secret: GearItem[];
  /** You bought the land. */
  owned: boolean;
  /** Villagers know where it is. */
  known: boolean;
  /** What happened while you were away. */
  news: string[];
  /** The mayor's men gave notice (tear-down day). */
  notice: number | null;
}

export interface BuildingState {
  bases: Base[];
  /** Structures you've finished at least once (the ladder needs experience). */
  built: StructureId[];
  /** Days of paid help left (a village carpenter works 6 h a day on your project). */
  helpDays: number;
  helpBase: number | null;
  nextId: number;
  /** The harbourmaster's permission to build a dock. */
  dockPermit?: boolean;
}

export function newBuilding(): BuildingState {
  return { bases: [], built: [], helpDays: 0, helpBase: null, nextId: 1 };
}

export const MAX_CACHES = 3;
export const MAX_BASES = 2;

const day = (s: GameState) => toDate(s.time).dayIndex;

export function sdef(id: StructureId): StructureDef {
  return STRUCTURES[id];
}
export function fdef(id: FittingId): FittingDef {
  return FITTINGS[id];
}

export function baseHere(state: GameState): Base | undefined {
  const p = state.player!;
  if (!p.map) return undefined;
  return p.building.bases.find((b) => b.x === p.map!.x && b.y === p.map!.y);
}

export function baseName(b: Base): string {
  const id = b.structure ?? (b.project?.kind === "structure" ? (b.project.target as StructureId) : "leanTo");
  return `${b.structure ? "" : "unfinished "}${sdef(id).name.toLowerCase()}`;
}

/** Storage room, kg. */
export function capacity(b: Base): number {
  return (b.structure ? sdef(b.structure).storage : 10) + (b.fittings.includes("chest") ? 100 : 0);
}

export function stored(b: Base): number {
  let kg = 0;
  for (const [g, q] of Object.entries(b.goods) as [GoodId, number][]) kg += GOODS[g].weight * q;
  return kg + b.gear.length * 1.5;
}

export function slotsFree(b: Base): number {
  return (b.structure ? sdef(b.structure).slots : 0) - b.fittings.length;
}

function hasSkills(p: Player, skills: Partial<Record<SkillId, number>>): string | null {
  for (const [sk, lvl] of Object.entries(skills) as [SkillId, number][]) if (p.skills[sk].level < lvl) return `Needs ${SKILLS[sk].name} ${lvl}.`;
  return null;
}

/** What you could start here: a new structure on this tile, or an upgrade of the base here. */
export function buildOptions(state: GameState): { target: StructureId; blocked: string | null }[] {
  const p = state.player!;
  if (!p.map) return [];
  const t = terrainAt(state.island, p.map.x, p.map.y);
  const here = baseHere(state);
  const b = bandOf(t);
  const out: { target: StructureId; blocked: string | null }[] = [];
  const bases = p.building.bases;
  for (const id of ["cache", "leanTo", "treehouse", "hut", "cabin", "dock"] as StructureId[]) {
    const d = sdef(id);
    if (id === "dock" && b !== "beach") continue;
    if (here) {
      if (here.project) continue;
      if (id === "cache" || id === "leanTo" || id === "dock") continue;
      if (!(here.structure === d.upgradeOf || (id === "hut" && here.structure === "treehouse"))) continue;
    } else if (id !== "cache" && id !== "leanTo" && id !== "dock") continue;
    let blocked: string | null = null;
    const trees = b === "edge" || b === "deep" || t === "oasis";
    if (!d.where.includes(b) && !(id === "treehouse" && trees)) blocked = `Not on ${TERRAIN[t].name.toLowerCase()}.`;
    else if (id === "treehouse" && !trees) blocked = "There are no big trees here.";
    else if (t === "village" || t === "road") blocked = "Not on the road or in the village.";
    else if (d.after && !p.building.built.includes(d.after)) blocked = `Build a ${sdef(d.after).name.toLowerCase()} somewhere first.`;
    else if (id === "cache" && bases.filter((x) => (x.structure ?? x.project?.target) === "cache").length >= MAX_CACHES) blocked = `You have ${MAX_CACHES} caches already.`;
    else if (id !== "cache" && !here && bases.filter((x) => (x.structure ?? x.project?.target) !== "cache").length >= MAX_BASES) blocked = `You can only look after ${MAX_BASES} places at once.`;
    else if (id === "dock" && !state.island.sites.some((s) => (s.kind === "smugglerCove" || s.kind === "seaCave") && Math.hypot(s.x - p.map!.x, s.y - p.map!.y) <= 3) && !p.building.dockPermit) blocked = "You need the harbourmaster's permission (or a hidden cove).";
    else blocked = hasSkills(p, d.skills);
    out.push({ target: id, blocked });
  }
  return out;
}

/** Start building here: marks out the site. Materials and work come next. */
export function startStructure(state: GameState, target: StructureId): string {
  const p = state.player!;
  const opt = buildOptions(state).find((o) => o.target === target);
  if (!opt) return "You can't build that here.";
  if (opt.blocked) return opt.blocked;
  const d = sdef(target);
  let b = baseHere(state);
  if (!b) {
    b = { id: p.building.nextId++, x: p.map!.x, y: p.map!.y, structure: null, project: null, fittings: [], condition: 100, goods: {}, gear: [], secret: [], owned: false, known: false, news: [], notice: null };
    p.building.bases.push(b);
  }
  b.project = { kind: "structure", target, done: 0, need: d.hours, have: {} };
  return `You mark out a ${d.name.toLowerCase()} here. Now: ${materialsText(d.materials)}${Object.keys(d.materials).length ? ", then" : ""} about ${d.hours} hours of work.`;
}

export function startFitting(state: GameState, b: Base, f: FittingId): string {
  const p = state.player!;
  const d = fdef(f);
  if (b.project) return "Finish what you're building first.";
  if (!b.structure || b.structure === "cache" || b.structure === "dock") return "Not here.";
  if (b.fittings.includes(f)) return "You already have one.";
  if (slotsFree(b) <= 0) return "No room for more (build bigger to get more slots).";
  if (d.ground && b.structure === "treehouse") return "Not up a tree.";
  const why = d.skills ? hasSkills(p, d.skills) : null;
  if (why) return why;
  b.project = { kind: "fitting", target: f, done: 0, need: d.hours, have: {} };
  return `You plan a ${d.name.toLowerCase()}: ${materialsText(d.materials)}, then ${d.hours} hours.`;
}

export function projectMaterials(pr: Project): Partial<Record<GoodId, number>> {
  return pr.kind === "structure" ? sdef(pr.target as StructureId).materials : fdef(pr.target as FittingId).materials;
}

/** What's still missing. */
export function missing(pr: Project): Partial<Record<GoodId, number>> {
  const out: Partial<Record<GoodId, number>> = {};
  for (const [g, q] of Object.entries(projectMaterials(pr)) as [GoodId, number][]) {
    const left = Math.max(0, q - (pr.have[g] ?? 0));
    if (left > 0.001) out[g] = Math.round(left * 10) / 10;
  }
  return out;
}

export function materialsText(m: Partial<Record<GoodId, number>>): string {
  const parts = (Object.entries(m) as [GoodId, number][]).filter(([, q]) => q > 0).map(([g, q]) => `${q} ${GOODS[g].name.toLowerCase()}`);
  return parts.length ? parts.join(", ") : "no materials";
}

/** Put what you carry (or what's stored here) into the project. */
export function deliver(state: GameState, b: Base): string {
  const p = state.player!;
  const pr = b.project;
  if (!pr) return "Nothing is being built here.";
  const got: string[] = [];
  for (const [g, need] of Object.entries(missing(pr)) as [GoodId, number][]) {
    const fromStore = Math.min(need, b.goods[g] ?? 0);
    if (fromStore > 0) { b.goods[g] = (b.goods[g] ?? 0) - fromStore; if ((b.goods[g] ?? 0) <= 0.001) delete b.goods[g]; }
    const fromBag = Math.min(need - fromStore, p.inventory[g] ?? 0);
    if (fromBag > 0) { p.inventory[g] = (p.inventory[g] ?? 0) - fromBag; if ((p.inventory[g] ?? 0) <= 0.001) delete p.inventory[g]; }
    const n = fromStore + fromBag;
    if (n > 0) { pr.have[g] = (pr.have[g] ?? 0) + n; got.push(`${Math.round(n * 10) / 10} ${GOODS[g].name.toLowerCase()}`); }
  }
  return got.length ? `You add ${got.join(", ")}.${Object.keys(missing(pr)).length ? ` Still needed: ${materialsText(missing(pr))}.` : " You have everything you need."}` : `You have nothing it needs. Still needed: ${materialsText(missing(pr))}.`;
}

/** Cart materials from the village to a site (they buy at shop prices, plus the carting). */
export function cartQuote(state: GameState, b: Base): { cost: number; goods: Partial<Record<GoodId, number>>; blocked: string | null } {
  const p = state.player!;
  const pr = b.project;
  if (!pr) return { cost: 0, goods: {}, blocked: "Nothing is being built there." };
  const goods = missing(pr);
  let cost = 0;
  let kg = 0;
  for (const [g, q] of Object.entries(goods) as [GoodId, number][]) {
    if ((state.village.goods[g].stock ?? 0) < q) return { cost: 0, goods, blocked: `The village doesn't have ${q} ${GOODS[g].name.toLowerCase()} to sell.` };
    cost += buyPrice(state, p, g) * q;
    kg += GOODS[g].weight * q;
  }
  const dist = Math.hypot(b.x - state.island.vx, b.y - state.island.vy);
  cost += 5 + kg * 0.04 * (1 + dist / 8);
  cost = Math.ceil(cost);
  if (!Object.keys(goods).length) return { cost: 0, goods, blocked: "It has all its materials." };
  if (p.money < cost) return { cost, goods, blocked: `That would cost ${cost} b.` };
  return { cost, goods, blocked: null };
}

export function cartMaterials(state: GameState, baseId: number): string {
  const p = state.player!;
  const b = p.building.bases.find((x) => x.id === baseId);
  if (!b) return "No such site.";
  const q = cartQuote(state, b);
  if (q.blocked) return q.blocked;
  p.money -= q.cost;
  state.village.coin += q.cost;
  for (const [g, n] of Object.entries(q.goods) as [GoodId, number][]) {
    state.village.goods[g].stock = Math.max(0, state.village.goods[g].stock - n);
    b.project!.have[g] = (b.project!.have[g] ?? 0) + n;
  }
  b.known = true;
  return `You pay ${q.cost} b. A cart takes ${materialsText(q.goods)} out to your ${baseName(b)}. (The carters will talk about where it is.)`;
}

/** How fast your work goes: skills against what the job asks. */
function workRate(p: Player, pr: Project): number {
  const req = pr.kind === "structure" ? sdef(pr.target as StructureId).skills : fdef(pr.target as FittingId).skills ?? {};
  const want = Math.max(5, ((req.construction ?? 10) + (req.carpentry ?? 10)) / 2);
  const have = (p.skills.construction.level + p.skills.carpentry.level) / 2;
  return Math.max(0.4, Math.min(1.5, 0.5 + 0.5 * (have / want))) * (0.85 + p.attributes.strength.level / 200);
}

export function workBlocker(state: GameState, b: Base): string | null {
  const p = state.player!;
  const pr = b.project;
  if (!pr) return "Nothing is being built here.";
  if (Object.keys(missing(pr)).length) return `Still needs ${materialsText(missing(pr))}.`;
  if ((p.inventory.tools ?? 0) < 1) return "You need tools (a saw, a hammer, a spade).";
  if (state.weather.kind === "Storm" || state.weather.kind === "Sandstorm") return "Not in this weather.";
  if (p.needs.energy < 20) return "You're too tired.";
  return null;
}

/** Two hours of work. */
export function work(state: GameState, rng: Rng, b: Base, hours = 2): string[] {
  const p = state.player!;
  const pr = b.project!;
  const out: string[] = [];
  const rate = workRate(p, pr);
  pr.done = Math.min(pr.need, pr.done + hours * rate);
  trainSkill(p, "construction", 1.6 * hours, state.time, 60);
  trainSkill(p, "carpentry", 1.2 * hours, state.time, 60);
  trainAttribute(p, "strength", 0.4 * hours, state.time, 40);
  const tree = pr.target === "treehouse" || b.structure === "treehouse";
  if (tree) trainSkill(p, "climbing", 0.8 * hours, state.time, 40);
  if (rng.chance(0.04 * hours / 2)) { p.inventory.tools = Math.max(0, (p.inventory.tools ?? 0) - 1); out.push("A tool breaks."); }
  if (rng.chance((tree ? 0.03 : 0.015) * hours / 2)) out.push(`${tree ? "You slip on a branch" : "The hammer finds your thumb"}: ${injure(p, rng, tree ? "crush" : "cut")}.`);
  if (pr.done >= pr.need - 0.01) out.unshift(finish(state, b));
  else out.unshift(`You work for ${hours} hours. (${Math.floor((pr.done / pr.need) * 100)}% done)`);
  return out;
}

function finish(state: GameState, b: Base): string {
  const p = state.player!;
  const pr = b.project!;
  b.project = null;
  if (pr.kind === "fitting") {
    b.fittings.push(pr.target as FittingId);
    return `The ${fdef(pr.target as FittingId).name.toLowerCase()} is finished.`;
  }
  const id = pr.target as StructureId;
  b.structure = id;
  b.condition = 100;
  if (!p.building.built.includes(id)) p.building.built.push(id);
  if (id !== "cache" && id !== "leanTo") {
    const t = terrainAt(state.island, b.x, b.y);
    addDeed(state, { who: p.name, whoId: -1, what: `built a ${sdef(id).name.toLowerCase()}`, tier: 0, where: `the ${TERRAIN[t].name.toLowerCase()}`, kind: "explore" });
    b.known = b.known || sdef(id).hidden < 0.5;
  }
  return `Your ${sdef(id).name.toLowerCase()} is finished!${sdef(id).slots ? ` It has room for ${sdef(id).slots} fitting${sdef(id).slots > 1 ? "s" : ""}.` : ""}`;
}

export function repairBlocker(state: GameState, b: Base): string | null {
  const p = state.player!;
  if (!b.structure || b.condition >= 95) return "It doesn't need repairs.";
  if ((p.inventory.timber ?? 0) + (b.goods.timber ?? 0) < 1 && b.structure !== "cache") return "You need a log of timber for repairs.";
  return null;
}

export function repair(state: GameState, b: Base): string {
  const p = state.player!;
  if (b.structure !== "cache") {
    if ((b.goods.timber ?? 0) >= 1) b.goods.timber = (b.goods.timber ?? 0) - 1; else p.inventory.timber = (p.inventory.timber ?? 0) - 1;
    if ((b.goods.timber ?? 1) <= 0.001) delete b.goods.timber;
    if ((p.inventory.timber ?? 1) <= 0.001) delete p.inventory.timber;
  }
  b.condition = Math.min(100, b.condition + (b.fittings.includes("workbench") ? 40 : 30));
  trainSkill(p, "construction", 2, state.time, 40);
  return `You patch it up. (Condition ${Math.round(b.condition)}%)`;
}

// ---------- Storage ----------
export function storeGoods(state: GameState, b: Base, g: GoodId, qty: number): string {
  const p = state.player!;
  const n = Math.min(qty, p.inventory[g] ?? 0, Math.max(0, (capacity(b) - stored(b)) / GOODS[g].weight));
  if (n <= 0.001) return stored(b) >= capacity(b) ? "It's full." : "You have none.";
  p.inventory[g] = (p.inventory[g] ?? 0) - n;
  if ((p.inventory[g] ?? 0) <= 0.001) delete p.inventory[g];
  b.goods[g] = Math.round(((b.goods[g] ?? 0) + n) * 10) / 10;
  return `You store ${Math.round(n * 10) / 10} ${GOODS[g].name.toLowerCase()}.`;
}

export function takeGoods(state: GameState, b: Base, g: GoodId): string {
  const p = state.player!;
  const n = b.goods[g] ?? 0;
  if (n <= 0) return "There's none here.";
  delete b.goods[g];
  p.inventory[g] = Math.round(((p.inventory[g] ?? 0) + n) * 10) / 10;
  return `You take ${n} ${GOODS[g].name.toLowerCase()}.`;
}

export function storeGear(state: GameState, b: Base, uid: number, secret: boolean): string {
  const p = state.player!;
  const item = p.combat.gear.find((x) => x.uid === uid);
  if (!item) return "You don't have that.";
  if (secret && !b.fittings.includes("hiddenCompartment")) return "There's no hidden compartment here.";
  if (!secret && stored(b) + 1.5 > capacity(b)) return "It's full.";
  if (secret && b.secret.length >= 6) return "The hidden compartment is full.";
  p.combat.gear = p.combat.gear.filter((x) => x !== item);
  if (p.combat.equipped.weapon === uid) p.combat.equipped.weapon = null;
  if (p.combat.equipped.armour === uid) p.combat.equipped.armour = null;
  (secret ? b.secret : b.gear).push(item);
  return `You put it ${secret ? "in the hidden compartment" : "away"}.`;
}

export function takeGear(state: GameState, b: Base, uid: number): string {
  const p = state.player!;
  const item = b.gear.find((x) => x.uid === uid) ?? b.secret.find((x) => x.uid === uid);
  if (!item) return "It isn't here.";
  b.gear = b.gear.filter((x) => x !== item);
  b.secret = b.secret.filter((x) => x !== item);
  p.combat.gear.push(item);
  return "You take it.";
}

// ---------- Living there ----------
export function sleepQuality(state: GameState, b: Base): number {
  if (!b.structure || !sdef(b.structure).sleep) return 0;
  let q = sdef(b.structure).sleep + (b.fittings.includes("bed") ? 0.1 : 0);
  if (b.condition < 40) q -= 0.15;
  const cold = state.weather.temperature === "Cold" || state.weather.kind === "Snow";
  if (cold && !b.fittings.includes("fireplace")) q -= 0.1;
  return Math.max(0.3, Math.min(1, q));
}

/** How hard it is for things to reach you there (for the island's groups). */
export function shelterAt(state: GameState): number {
  const b = baseHere(state);
  return b?.structure ? sdef(b.structure).shelter * (b.fittings.includes("palisade") ? 1.1 : 1) * (b.condition < 30 ? 0.6 : 1) : 0;
}

// ---------- Days passing: wear, help, threats, the law ----------
export function buildingDaily(state: GameState, rng: Rng): string[] {
  const p = state.player;
  if (!p) return [];
  const B = p.building;
  const out: string[] = [];
  const wet = state.weather.kind === "Rain" || state.weather.kind === "Storm" || state.weather.kind === "Snow";
  // A hired carpenter.
  if (B.helpDays > 0) {
    B.helpDays--;
    const b = B.bases.find((x) => x.id === B.helpBase);
    if (b?.project && !Object.keys(missing(b.project)).length) {
      b.project.done = Math.min(b.project.need, b.project.done + 6);
      if (b.project.done >= b.project.need - 0.01) out.push(`The carpenter you hired finished the work: ${finish(state, b)}`);
    }
  }
  for (const b of B.bases) {
    if (b.structure) b.condition = Math.max(0, b.condition - sdef(b.structure).wear * (wet ? 2 : 1) * (state.weather.kind === "Storm" ? 2 : 1));
    if (b.structure && b.condition <= 0 && b.structure !== "cache") {
      b.news.push(`Your ${sdef(b.structure).name.toLowerCase()} has fallen in. Half of what was inside is ruined.`);
      for (const g of Object.keys(b.goods) as GoodId[]) b.goods[g] = Math.floor((b.goods[g] ?? 0) / 2);
      b.structure = b.structure === "cabin" ? "hut" : b.structure === "hut" || b.structure === "treehouse" ? "leanTo" : null;
      b.fittings = b.fittings.slice(0, b.structure ? sdef(b.structure).slots : 0);
      b.condition = 30;
    }
    if (!b.structure) continue;
    // Spoiling food (a drying rack saves meat and fish).
    for (const g of Object.keys(b.goods) as GoodId[]) {
      const sp = GOODS[g].spoil;
      if (sp <= 0) continue;
      if (b.fittings.includes("dryingRack") && (g === "meat" || g === "fish")) continue;
      b.goods[g] = Math.round((b.goods[g] ?? 0) * (1 - sp) * 100) / 100;
      if ((b.goods[g] ?? 0) < 0.05) delete b.goods[g];
    }
    // Gardens and hives.
    if (toDate(state.time).dayIndex % 7 === 0) {
      if (b.fittings.includes("herbGarden")) { b.goods.vegetables = (b.goods.vegetables ?? 0) + 2; b.goods.medicine = (b.goods.medicine ?? 0) + (rng.chance(0.5) ? 1 : 0); }
      if (b.fittings.includes("beehives")) b.goods.honey = (b.goods.honey ?? 0) + 2;
    }
    threats(state, rng, b);
  }
  // The mayor's men: unowned houses near the village get noticed.
  const d = day(state);
  for (const b of B.bases) {
    if (b.owned || !b.structure || !["hut", "cabin"].includes(b.structure)) continue;
    const near = Math.hypot(b.x - state.island.vx, b.y - state.island.vy) <= 12;
    if (b.notice === null && near && (b.known || rng.chance(0.02)) && rng.chance(0.04)) {
      b.notice = d + 7;
      b.known = true;
      pushStory(state, `landNotice:${b.id}`, "The mayor's men", `An official finds you. "That ${sdef(b.structure).name.toLowerCase()} is on village land. Buy the land (${landPrice(state, b)} b), or it comes down in seven days."`, [{ id: "buy", label: `Buy the land (${landPrice(state, b)} b)` }, { id: "fine", label: "Pay a fine to be left alone (25 b)" }, { id: "ignore", label: "Ignore it" }]);
    }
    if (b.notice !== null && d >= b.notice) {
      b.notice = null;
      b.news.push(`The village tore down your ${sdef(b.structure).name.toLowerCase()} and took what was inside.`);
      b.structure = "leanTo";
      b.fittings = [];
      b.goods = {};
      b.gear = [];
      b.condition = 40;
    }
  }
  return out;
}

export function landPrice(state: GameState, b: Base): number {
  const dist = Math.hypot(b.x - state.island.vx, b.y - state.island.vy);
  return Math.round((120 + state.village.level * 60) * Math.max(0.4, 1.4 - dist / 14));
}

export function buyLand(state: GameState, b: Base): string {
  const p = state.player!;
  if (b.owned) return "It's already yours.";
  const price = landPrice(state, b);
  if (p.money < price) return `You need ${price} b.`;
  p.money -= price;
  state.village.coin += price;
  b.owned = true;
  b.notice = null;
  return `You pay ${price} b. The land is yours, on paper and all.`;
}

/** Resolve the mayor's men (story event). */
export function resolveLandNotice(state: GameState, baseId: number, choice: string): string[] {
  const p = state.player!;
  const b = p.building.bases.find((x) => x.id === baseId);
  if (!b) return [];
  if (choice === "buy") return [buyLand(state, b)];
  if (choice === "fine") {
    if (p.money < 25) return ["You can't pay. The notice stands."];
    p.money -= 25;
    state.village.coin += 25;
    b.notice = null;
    return ["You pay. \"For now,\" says the official."];
  }
  return ["You let the notice blow away in the wind."];
}

/** Thieves, hungry animals and raiders come for what you keep. */
function threats(state: GameState, rng: Rng, b: Base): void {
  const def = sdef(b.structure!);
  const valuable = b.gear.length * 25 + (Object.entries(b.goods) as [GoodId, number][]).reduce((s, [g, q]) => s + state.village.goods[g].price * q, 0);
  if (valuable < 5) return;
  const hidden = def.hidden + (b.known ? -0.4 : 0) + state.player!.skills.stealth.level / 400;
  const guard = (b.fittings.includes("lookout") ? 0.25 : 0) + (b.fittings.includes("palisade") ? 0.35 : 0) + (b.fittings.includes("chest") ? 0.15 : 0);
  // Thieves: more likely the more it's worth and the better known it is.
  const thief = 0.012 * Math.min(4, 1 + valuable / 200) * Math.max(0.1, 1 - hidden) * (1 - guard) * (living(state).length / 60);
  if (rng.chance(thief)) {
    const took: string[] = [];
    if (b.gear.length && rng.chance(0.6)) { const g = b.gear.splice(rng.int(0, b.gear.length - 1), 1)[0]!; took.push(g.name ?? g.id); }
    for (const g of Object.keys(b.goods) as GoodId[]) if (rng.chance(0.5)) { const q = Math.ceil((b.goods[g] ?? 0) * 0.5); b.goods[g] = (b.goods[g] ?? 0) - q; if ((b.goods[g] ?? 0) <= 0.01) delete b.goods[g]; took.push(`${q} ${GOODS[g].name.toLowerCase()}`); }
    if (took.length) b.news.push(`Someone has been here. Missing: ${took.join(", ")}.`);
  }
  // Food draws animals (bears love honey); trees and walls keep most of them out.
  const food = (b.goods.meat ?? 0) + (b.goods.fish ?? 0) + (b.goods.honey ?? 0) * 3 + (b.fittings.includes("beehives") ? 6 : 0);
  if (food > 2 && rng.chance(0.02 * Math.min(3, food / 5) * (1 - def.shelter) * (b.fittings.includes("palisade") ? 0.3 : 1))) {
    for (const g of ["meat", "fish", "honey"] as GoodId[]) delete b.goods[g];
    b.condition = Math.max(0, b.condition - 15);
    b.news.push("Something big came for the food. Claw marks on everything, and the food is gone.");
  }
  // A big, known house in the wilds draws bandits.
  if (b.known && (b.structure === "hut" || b.structure === "cabin") && state.island.sites.some((s) => s.kind === "banditCamp") && rng.chance(0.004 * (1 - guard))) {
    b.goods = {};
    b.gear = b.gear.slice(0, Math.floor(b.gear.length / 3));
    b.condition = Math.max(0, b.condition - 25);
    b.news.push("Bandits raided your place. They took almost everything they could carry.");
  }
}

/** Read and clear what happened while you were away. */
export function takeNews(b: Base): string[] {
  const n = b.news;
  b.news = [];
  return n;
}

/** Hire a village carpenter to work on a site for some days (6 hours a day). */
export function helpPrice(state: GameState): number {
  return Math.round(14 + state.village.goods.tools.price * 0.1);
}

export function hireHelp(state: GameState, baseId: number, days: number): string {
  const p = state.player!;
  const b = p.building.bases.find((x) => x.id === baseId);
  if (!b?.project) return "Nothing to work on there.";
  if ((state.village.workers.carpenter ?? 0) < 1) return "There's no carpenter in the village to hire.";
  if (Object.keys(missing(b.project)).length) return "Get the materials there first.";
  const cost = helpPrice(state) * days;
  if (p.money < cost) return `That's ${cost} b.`;
  p.money -= cost;
  state.village.coin += cost;
  p.building.helpDays = days;
  p.building.helpBase = b.id;
  b.known = true;
  return `You pay ${cost} b. A carpenter will work on your ${baseName(b)} for ${days} days.`;
}

export function permitPrice(state: GameState): number {
  return 120 + state.village.level * 40;
}

export function buyPermit(state: GameState): string {
  const p = state.player!;
  if (p.building.dockPermit) return "You already have it.";
  const price = permitPrice(state);
  if (p.money < price) return `The harbourmaster wants ${price} b.`;
  p.money -= price;
  state.village.coin += price;
  p.building.dockPermit = true;
  return `You pay ${price} b. The harbourmaster stamps a paper: you may build a dock on the island's shore.`;
}
