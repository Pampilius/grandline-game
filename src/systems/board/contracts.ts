import { FAUNA } from "../../data/fauna";
import { bandOf } from "../../data/terrain";
// Contracts on the notice board (design 12 §2, Battle Brothers-style): 3–5 open, you hold 2,
// targets spawn when you accept (within caps), you can haggle once, you collect pay at the board.
import { type CreatureDef, type CreatureId, CREATURES } from "../../data/creatures";
import { GEAR, type GearDef } from "../../data/gear";
import { GOODS, type GoodId } from "../../data/goods";
import { LOCATIONS, type LocationId } from "../../data/locations";
import type { RoleId } from "../../data/people";
import { SITES, type SiteKind, TERRAIN, type TerrainId } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { addLog } from "../simulation";
import { fullName } from "../people/generate";
import { deed as repDeed, hasRep, living, npcById } from "../people/gossip";
import { changeCloseness } from "../people/talk";
import { trainSkill } from "../player/progress";
import { terrainAt } from "../island/generate";
import { makeGroup } from "../island/groups";
import { playerTile } from "../island/travel";
import type { Group } from "../island/types";
import { addDeed } from "./deeds";
import type { Contract, ContractKind } from "./types";

export const TIER_PAY = [0, 15, 35, 75, 170, 450, 1200];
export const MAX_HELD = 2;
const MAX_OPEN = 5;

export function today(state: GameState): number {
  return toDate(state.time).dayIndex;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export function held(state: GameState): Contract[] {
  return state.board.contracts.filter((c) => c.status === "accepted" || c.status === "ready");
}

export function openContracts(state: GameState): Contract[] {
  return state.board.contracts.filter((c) => c.status === "open");
}

function posterFor(state: GameState, rng: Rng, roles: RoleId[], profs: string[]): { id: number | null; name: string } {
  for (const r of roles) {
    const id = state.people.roles[r];
    const n = id !== undefined ? npcById(state, id) : undefined;
    if (n && n.alive && !n.gone && rng.chance(0.6)) return { id: n.id, name: fullName(n) };
  }
  const pool = living(state).filter((n) => n.profession && profs.includes(n.profession) && n.household !== 0);
  if (pool.length) { const n = rng.pick(pool); return { id: n.id, name: fullName(n) }; }
  return { id: null, name: "The village council" };
}

function zoneWord(t: TerrainId): string {
  const words: Partial<Record<TerrainId, string>> = { farmland: "the fields", edge: "the forest edge", deep: "the Deepwood", beach: "the beaches", cliffs: "the cliffs", shoals: "the shoals", road: "the road", village: "the village", sea: "the sea" };
  return words[t] ?? `the ${TERRAIN[t].name.toLowerCase()}`;
}

function base(state: GameState, kind: ContractKind, title: string, text: string, poster: { id: number | null; name: string }, tier: number, pay: number, deadline: number | null, need = 1): Contract {
  return {
    id: state.board.nextId++, kind, title, text, poster: poster.id, posterName: poster.name, tier, pay: Math.round(pay), deadline, status: "open",
    haggled: false, posted: today(state), progress: 0, need,
  };
}

/** Make a contract of a random (or given) kind. */
export function makeContract(state: GameState, rng: Rng, kind?: ContractKind): Contract | null {
  const day = today(state);
  const is = state.island;
  const hasSite = (k: SiteKind) => is.sites.some((s) => s.kind === k);
  const season = toDate(state.time).season;
  const kinds: ContractKind[] = ["hunt", "hunt", "cull", "gather", "gather", "deliver", "guard"];
  if (hasSite("banditCamp")) kinds.push("clearBase");
  if (hasSite("smugglerCove")) kinds.push("investigate");
  const k = kind ?? rng.pick(kinds);
  const payMult = 0.85 + rng.next() * 0.4;
  switch (k) {
    case "hunt": {
      const fauna = FAUNA[state.village.area];
      const options: [CreatureId, string][] = [...fauna.nuisance];
      if (hasSite("bearCave")) options.push([fauna.big, "mauled a woodcutter's mule. It'll be a person next"]);
      const [cr, why] = rng.pick(options);
      const def = CREATURES[cr] as CreatureDef;
      const big = cr === fauna.big;
      const p = posterFor(state, rng, big ? ["headWoodcutter"] : [], big ? ["woodcutter", "hunter"] : ["farmer", "landowner", "gardener"]);
      const t = zoneOf(cr, big);
      const c = base(state, "hunt", `Hunt: a ${def.name.toLowerCase()}`, `A ${def.name.toLowerCase()} ${why}. It's somewhere in ${zoneWord(t)}. Kill it.`, p, def.tier, TIER_PAY[def.tier]! * payMult, day + 15);
      c.creature = cr;
      return c;
    }
    case "cull": {
      const packs = FAUNA[state.village.area].packs.filter((x) => { const h = (CREATURES[x] as CreatureDef).home; return !h || hasSite(h); });
      if (!packs.length) return null;
      const wolves = packs.length > 1 && (season === "Winter" || season === "Autumn" || rng.chance(0.4));
      const cr: CreatureId = wolves ? packs[0]! : packs[packs.length - 1]!;
      const def = CREATURES[cr] as CreatureDef;
      const p = posterFor(state, rng, ["militiaCaptain"], ["farmer", "landowner", "butcher"]);
      const tier = def.tier + 1;
      const c = base(state, "cull", `Cull: ${def.plural}`, `${cap(def.plural)} took ${rng.int(2, 5)} animals this month. Break up the pack. Tier ${tier}: they hunt together.`, p, tier, TIER_PAY[tier]! * payMult, day + 20);
      c.creature = cr;
      return c;
    }
    case "clearBase": {
      const p = posterFor(state, rng, ["militiaCaptain", "mayor"], ["guard", "official"]);
      const c = base(state, "clearBase", "Clear the bandit camp", "Bandits camp somewhere in the woods and rob anyone on the road. Break them: beat their crews.", p, 4, TIER_PAY[4]! * 2 * payMult, day + 40, 2);
      c.creature = FAUNA[state.village.area].bandits;
      c.site = is.sites.find((s) => s.kind === "banditCamp")!.id;
      return c;
    }
    case "investigate": {
      const p = posterFor(state, rng, ["harbourmaster", "militiaCaptain", "marineOfficer"], ["official", "guard"]);
      const c = base(state, "investigate", "Investigate: lights on the beach", "Someone lands boats at night somewhere on the coast. Find out where and who, and report back. Don't get seen.", p, 3, TIER_PAY[3]! * payMult, day + 25);
      c.site = is.sites.find((s) => s.kind === "smugglerCove")!.id;
      return c;
    }
    case "guard": {
      const locs = (["warehouses", "farms", "market", "mill"] as LocationId[]).filter((l) => state.village.locations.includes(l));
      if (!locs.length) return null;
      const loc = rng.pick(locs);
      const p = posterFor(state, rng, ["merchantsHead"], ["merchant", "miller", "landowner", "farmer"]);
      const nights = rng.int(2, 3);
      const c = base(state, "guard", `Guard the ${LOCATIONS[loc].name.toLowerCase()}`, `Things go missing at night from the ${LOCATIONS[loc].name.toLowerCase()}. Keep watch from 22:00 to dawn for ${nights} nights.`, p, 2, 14 * nights * payMult, day + 12, nights);
      c.location = loc;
      c.creature = "thief";
      return c;
    }
    case "gather": {
      const options: [GoodId, number, string[], string][] = [
        ["medicine", 3, ["doctor", "herbalist"], "for the sick"],
        ["hides", 4, ["tanner", "tailor"], "for the tannery"],
        ["meat", 8, ["innkeeper", "butcher"], "for the tavern's pot"],
        ["honey", 2, ["baker", "herbalist", "innkeeper"], "for cakes and salves"],
        ["fruit", 6, ["brewer", "baker"], "for preserves"],
      ];
      if (season === "Winter" || season === "Autumn") options.push(["firewood", 10, ["baker", "landowner", "clergy"], "before the cold gets worse"]);
      const [good, qty, profs, why] = rng.pick(options);
      const p = posterFor(state, rng, good === "medicine" ? ["doctor"] : [], profs);
      const value = Math.max(GOODS[good].base, state.village.goods[good].price) * qty;
      const c = base(state, "gather", `Wanted: ${qty} ${GOODS[good].name.toLowerCase()}`, `Bring ${qty} ${GOODS[good].unit}${qty > 1 ? "s" : ""} of ${GOODS[good].name.toLowerCase()} ${why}.`, p, 1, Math.max(8, value * 1.6 * payMult), day + rng.int(8, 18), qty);
      c.good = good;
      c.qty = qty;
      return c;
    }
    case "deliver": {
      const dests = is.sites.filter((s) => s.known && ["clearing", "hermitHut", "tidePools", "seaCave", "beeTrees"].includes(s.kind));
      if (!dests.length) return null;
      const s = rng.pick(dests);
      const t = terrainAt(is, s.x, s.y);
      const tier = t === "deep" || t === "cliffs" ? 2 : 1;
      const dist = Math.hypot(s.x - is.vx, s.y - is.vy);
      const p = posterFor(state, rng, [], ["merchant", "shopkeeper", "clergy", "doctor", "innkeeper", "fisher"]);
      const c = base(state, "deliver", `Deliver a parcel: ${SITES[s.kind].name.toLowerCase()}`, `Take a parcel to the ${SITES[s.kind].name.toLowerCase()} (${zoneWord(t)}, about ${Math.round(dist * 0.5)} km). Don't open it.`, p, tier, (8 + dist * 2.5) * tier * payMult, day + 6);
      c.site = s.id;
      return c;
    }
    case "retrieve": case "find":
      return null; // Created by events and lost items.
  }
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Once a day: expire old notices, fail missed deadlines, post new work. */
export function contractsDaily(state: GameState, rng: Rng): void {
  const b = state.board;
  const day = today(state);
  for (const c of b.contracts) {
    if (c.status === "open" && (day - c.posted > 14 || (c.deadline !== null && day > c.deadline - 2))) c.status = "expired";
    if ((c.status === "accepted" || c.status === "ready") && c.deadline !== null && day > c.deadline) failContract(state, c, "The deadline passed.");
    if (c.kind === "find" && c.status === "accepted" && !c.carrying && c.doom !== undefined && day > c.doom) {
      c.need = -1; // they didn't make it
    }
  }
  const open = openContracts(state).length;
  const want = state.player ? 3 + (rng.chance(0.4) ? 1 : 0) + (rng.chance(0.2) ? 1 : 0) : 0;
  if (open < Math.min(want, MAX_OPEN) || (open < MAX_OPEN && rng.chance(0.15))) {
    const c = makeContract(state, rng);
    if (c && !duplicate(state, c)) b.contracts.push(c);
  }
  // Keep history short.
  const finished = b.contracts.filter((c) => c.status === "done" || c.status === "failed" || c.status === "expired");
  if (finished.length > 25) {
    const drop = new Set(finished.slice(0, finished.length - 25).map((c) => c.id));
    b.contracts = b.contracts.filter((c) => !drop.has(c.id));
  }
}

/** Post a notice from a story event: the board holds at most MAX_OPEN, so the oldest notice comes down. */
export function postContract(state: GameState, c: Contract): void {
  state.board.contracts.push(c);
  const open = openContracts(state);
  for (const old of open.slice(0, Math.max(0, open.length - MAX_OPEN))) if (old !== c) old.status = "expired";
}

/** The same job isn't posted twice at once. */
export function duplicate(state: GameState, c: Contract): boolean {
  return state.board.contracts.some((x) => (x.status === "open" || x.status === "accepted" || x.status === "ready") && (x.title === c.title || (x.kind === c.kind && (c.kind === "clearBase" || c.kind === "investigate"))));
}

function failContract(state: GameState, c: Contract, why: string): void {
  c.status = "failed";
  removeContractGroups(state, c);
  const poster = c.poster !== null ? npcById(state, c.poster) : undefined;
  if (poster) changeCloseness(poster, -6);
  repDeed(state, "unreliable", 2, poster ? [poster.id] : [], poster);
  addLog(state, "you", `Contract failed: ${c.title}. ${why}`);
  state.people.events.push({ title: "Contract failed", text: `${c.title}: ${why} ${c.posterName} won't be pleased.`, t: state.time });
}

function removeContractGroups(state: GameState, c: Contract): void {
  if (!c.groups) return;
  for (const g of state.island.groups) if (g.contract === c.id) delete g.contract;
}

// ---------- Taking work ----------
export function atBoard(state: GameState): boolean {
  const p = state.player;
  return !!p && !p.map && p.location === "square";
}

export function acceptBlocker(state: GameState, c: Contract): string | null {
  if (!atBoard(state)) return "Take work at the notice board in the square.";
  if (c.status !== "open") return "It's not on offer any more.";
  if (held(state).length >= MAX_HELD) return `You can only hold ${MAX_HELD} contracts at once.`;
  return null;
}

export function acceptContract(state: GameState, rng: Rng, id: number): string {
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c) return "Gone.";
  const blocked = acceptBlocker(state, c);
  if (blocked) return blocked;
  c.status = "accepted";
  const is = state.island;
  const you = playerTile(state);
  // The target appears now, within the caps of the world.
  if ((c.kind === "hunt" || c.kind === "cull") && c.creature) {
    const fauna = FAUNA[state.village.area];
    const zone = zoneTerrains(state, c.creature, c.kind === "hunt" && c.creature === fauna.big);
    const g = spawnFor(state, rng, c, c.creature, you, zone);
    if (g) { if (c.kind === "hunt") g.hp = g.hp.slice(0, 1); c.groups = [g.id]; c.tile = { x: Math.floor(g.x), y: Math.floor(g.y) }; }
  }
  if (c.kind === "clearBase" && c.site !== undefined) {
    const camp = is.sites.find((s) => s.id === c.site)!;
    c.groups = [];
    for (let i = 0; i < 2; i++) {
      const g = makeGroup(state, rng, c.creature ?? FAUNA[state.village.area].bandits, you, { x: camp.x, y: camp.y, r: 3 });
      if (g) { g.contract = c.id; is.groups.push(g); c.groups.push(g.id); }
    }
    if (!camp.known) { camp.believedX = clamp(camp.x + rng.int(-2, 2), 0, is.w - 1); camp.believedY = clamp(camp.y + rng.int(-2, 2), 0, is.h - 1); }
  }
  if (c.kind === "investigate" && c.site !== undefined) {
    const cove = is.sites.find((s) => s.id === c.site)!;
    if (!cove.known) { cove.believedX = clamp(cove.x + rng.int(-3, 3), 0, is.w - 1); cove.believedY = clamp(cove.y + rng.int(-3, 3), 0, is.h - 1); }
  }
  addLog(state, "you", `You took a contract: ${c.title} (${c.pay} b).`);
  return `You take the notice down. ${c.posterName} will pay ${c.pay} b${c.deadline !== null ? ` if it's done within ${c.deadline - today(state)} days` : ""}.`;
}

/** Where a creature is usually found (for the notice text): its favourite terrain. */
function zoneOf(cr: CreatureId, big: boolean): TerrainId {
  const t = Object.entries((CREATURES[cr] as CreatureDef).terrain).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] as TerrainId | undefined;
  return t ?? (big ? "deep" : "farmland");
}

/** Terrain a contract's target should appear on: the wilder ground for big beasts, its usual ground otherwise. */
function zoneTerrains(state: GameState, cr: CreatureId, big: boolean): TerrainId[] {
  const def = CREATURES[cr] as CreatureDef;
  const all = (Object.keys(def.terrain) as TerrainId[]).filter((t) => (def.terrain[t] ?? 0) > 0);
  if (big) { const wild = all.filter((t) => bandOf(t) === "deep"); if (wild.length) return wild; }
  void state;
  return all.length ? all : ["edge", "farmland"];
}

function spawnFor(state: GameState, rng: Rng, c: Contract, cr: CreatureId, you: { x: number; y: number }, zone: TerrainId[]): Group | null {
  const is = state.island;
  for (let i = 0; i < 12; i++) {
    const g = makeGroup(state, rng, cr, you);
    if (!g) return null;
    if (!zone.includes(terrainAt(is, Math.floor(g.x), Math.floor(g.y))) && i < 11) continue;
    g.contract = c.id;
    is.groups.push(g);
    return g;
  }
  return null;
}

export function haggle(state: GameState, rng: Rng, id: number): string {
  const p = state.player!;
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c || c.status !== "open") return "Nothing to haggle over.";
  if (c.haggled) return "You already tried. They won't budge again.";
  if (!atBoard(state)) return "Haggle at the notice board.";
  c.haggled = true;
  const poster = c.poster !== null ? npcById(state, c.poster) : undefined;
  let chance = 0.2 + p.skills.haggling.level / 150 + p.attributes.charisma.level / 200;
  if (hasRep(state, "reliable")) chance += 0.15;
  if (hasRep(state, "tough")) chance += 0.1;
  if (c.deadline !== null && c.deadline - today(state) < 5) chance += 0.15; // desperate
  if (poster) chance += poster.player.closeness / 200;
  trainSkill(p, "haggling", 1.5, state.time, 30);
  if (rng.chance(clamp(chance, 0.05, 0.85))) {
    const before = c.pay;
    c.pay = Math.round(c.pay * (1.1 + rng.next() * 0.2));
    return `You talk ${c.posterName} up from ${before} b to ${c.pay} b.`;
  }
  if (poster) changeCloseness(poster, -1);
  return `${c.posterName} won't move on the price. "Take it or leave it."`;
}

export function abandon(state: GameState, id: number): string {
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c || (c.status !== "accepted" && c.status !== "ready")) return "You don't hold that.";
  failContract(state, c, "You gave it up.");
  return "You give it up. People will remember.";
}

// ---------- Progress ----------
/** A group was wiped out or driven off in a fight you won. */
export function onGroupBeaten(state: GameState, g: Group): string[] {
  const out: string[] = [];
  const b = state.board;
  if (g.contract !== undefined) {
    const c = b.contracts.find((x) => x.id === g.contract);
    if (c && c.status === "accepted") {
      c.progress++;
      if (c.progress >= c.need) { c.status = "ready"; out.push(`Contract done: ${c.title}. Collect your pay at the notice board.`); }
      else out.push(`Contract progress: ${c.title} (${c.progress}/${c.need}).`);
    }
  }
  return out;
}

/** Check contracts that complete by having something (goods, an item). */
export function checkReady(state: GameState): void {
  const p = state.player;
  if (!p) return;
  for (const c of held(state)) {
    if (c.kind === "gather" && c.good) c.status = (p.inventory[c.good] ?? 0) >= (c.qty ?? 1) - 1e-9 ? "ready" : "accepted";
    if (c.kind === "retrieve" && c.lostId !== undefined) c.status = p.combat.gear.some((g) => b(state).lost.find((l) => l.id === c.lostId)?.item.uid === g.uid) ? "ready" : "accepted";
  }
}

function b(state: GameState) {
  return state.board;
}

export function collectBlocker(state: GameState, c: Contract): string | null {
  if (c.status !== "ready") return "It's not done yet.";
  if (!atBoard(state)) return "Collect your pay at the notice board in the square.";
  return null;
}

export function collect(state: GameState, id: number): string {
  const p = state.player!;
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c) return "Gone.";
  checkReady(state);
  const blocked = collectBlocker(state, c);
  if (blocked) return blocked;
  if (c.kind === "gather" && c.good && c.qty) {
    p.inventory[c.good] = (p.inventory[c.good] ?? 0) - c.qty;
    if ((p.inventory[c.good] ?? 0) < 0.01) delete p.inventory[c.good];
  }
  if (c.kind === "retrieve" && c.lostId !== undefined) {
    const lost = state.board.lost.find((l) => l.id === c.lostId);
    if (lost) {
      p.combat.gear = p.combat.gear.filter((g) => g.uid !== lost.item.uid);
      if (p.combat.equipped.weapon === lost.item.uid) p.combat.equipped.weapon = null;
      lost.holder = { kind: "returned" };
    }
  }
  const poster = c.poster !== null ? npcById(state, c.poster) : undefined;
  let pay = c.pay;
  if (poster && poster.alive && !poster.gone && poster.money >= pay) poster.money -= pay;
  else { pay = Math.min(pay, Math.max(0, Math.floor(state.village.coin))); state.village.coin -= pay; }
  p.money += pay;
  c.status = "done";
  if (poster) changeCloseness(poster, 4 + c.tier * 2);
  repDeed(state, "reliable", 1 + c.tier, poster ? [poster.id] : []);
  if (c.kind === "hunt" || c.kind === "cull" || c.kind === "clearBase" || c.kind === "guard") repDeed(state, "tough", c.tier, poster ? [poster.id] : []);
  if (c.kind === "find" || c.kind === "gather" || c.kind === "retrieve") repDeed(state, "kind", 2, poster ? [poster.id] : []);
  if (c.tier >= 2) addDeed(state, { who: p.name, whoId: -1, what: `completed the contract "${c.title}"`, tier: c.tier, where: "", kind: "contract" });
  addLog(state, "you", `You were paid ${pay} b for "${c.title}".`);
  return `${c.posterName} pays you ${pay} b.${pay < c.pay ? " (All they could find.)" : ""}`;
}

// ---------- Contract work done at places ----------
/** A night on guard is over. */
export function guardNightDone(state: GameState, held_: boolean): string[] {
  const c = guardContractHere(state) ?? held(state).find((x) => x.kind === "guard" && x.status === "accepted");
  if (!c) return [];
  if (!held_) return ["The thieves got away with something. That night doesn't count."];
  c.progress++;
  if (c.progress >= c.need) { c.status = "ready"; return [`That's the last night. Collect your pay for "${c.title}" at the notice board.`]; }
  return [`Night ${c.progress} of ${c.need} done.`];
}

/** Village actions for contracts (guarding). Run by player/actions.ts. */
export function guardContractHere(state: GameState): ReturnType<typeof held>[number] | undefined {
  const p = state.player;
  if (!p || p.map) return undefined;
  return held(state).find((c) => c.kind === "guard" && c.status === "accepted" && c.location === p.location);
}

/** Island actions for contracts at your tile. */
export function contractsAtTile(state: GameState): Contract[] {
  const p = state.player;
  if (!p?.map) return [];
  const { x, y } = p.map;
  return held(state).filter((c) => {
    if (c.status !== "accepted") return false;
    if (c.kind === "deliver" || c.kind === "investigate") {
      const s = state.island.sites.find((z) => z.id === c.site);
      return !!s && Math.hypot(s.x - x, s.y - y) < 1.5;
    }
    if (c.kind === "find" && c.tile && !c.carrying) return Math.hypot(c.tile.x - x, c.tile.y - y) < 1.5;
    return false;
  });
}

export function siteName(state: GameState, id: number | undefined): string {
  const s = state.island.sites.find((z) => z.id === id);
  return s ? SITES[s.kind].name : "somewhere";
}

export function terrainName(state: GameState, x: number, y: number): string {
  return TERRAIN[terrainAt(state.island, x, y)].name.toLowerCase();
}

export function gearName(id: keyof typeof GEAR): string {
  return (GEAR[id] as GearDef).name;
}
