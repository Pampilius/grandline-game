import { FAUNA } from "../../data/fauna";
import { TERRAIN, type TerrainId } from "../../data/terrain";
// Deeds board, NPC adventurers, lost items and loot circulation, monthly rankings and your
// rival (design 12 §4–6). Valuables move around: lost by people, held by beasts and bandits,
// found by others, fenced, auctioned, returned.
import { type CreatureDef, type CreatureId, CREATURES } from "../../data/creatures";
import { GEAR, type GearDef, type GearId } from "../../data/gear";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { DAYS_PER_SEASON, toDate } from "../../core/time";
import { addLog } from "../simulation";
import { ageOf, fullName } from "../people/generate";
import { addGossip, deed, living, npcById } from "../people/gossip";
import { playerTier } from "../people/talk";
import { powerRating, tierOf } from "../people/tier";
import { makeGroup } from "../island/groups";
import type { Npc } from "../people/types";
import type { GearItem } from "../combat/types";
import type { Deed, LostItem } from "./types";

const DEED_DELAY = [1, 2];

export function addDeed(state: GameState, d: Omit<Deed, "id" | "day" | "shown">, delay = 1): void {
  const b = state.board;
  const day = toDate(state.time).dayIndex;
  b.deeds.push({ ...d, id: b.nextId++, day, shown: day + delay });
  if (b.deeds.length > 100) b.deeds.splice(0, b.deeds.length - 100);
}

export function visibleDeeds(state: GameState): Deed[] {
  const day = toDate(state.time).dayIndex;
  return state.board.deeds.filter((d) => d.shown <= day).slice().reverse();
}

export function addKill(state: GameState, who: number, n = 1): void {
  const k = String(who);
  state.board.kills[k] = (state.board.kills[k] ?? 0) + n;
}

// ---------- Lost items ----------
const VALUABLES: GearId[] = ["silverCompass", "signetRing", "brassSpyglass", "pearlLocket", "marineMedal", "huntersKnife", "fineCutlass", "carvedIdol"];

export function newItem(state: GameState, id: GearId, quality = 1, name?: string, owner?: number): GearItem {
  const p = state.player;
  // Items share the player's uid counter so they can move into your bag without clashes.
  const uid = p ? p.combat.nextGearId++ : 100000 + state.board.nextId++;
  return { uid, id, quality, edge: 90, ...(name ? { name } : {}), ...(owner !== undefined ? { owner } : {}) };
}

export function itemName(item: GearItem): string {
  return item.name ?? (GEAR[item.id] as GearDef).name;
}

export function itemValue(item: GearItem): number {
  return Math.round((GEAR[item.id] as GearDef).price * item.quality);
}

export function loseItem(state: GameState, rng: Rng, item: GearItem, owner: Npc | null, ownerName: string, holder: LostItem["holder"], hint: string, noticed = true): LostItem {
  const b = state.board;
  const lost: LostItem = {
    id: b.nextId++, item, ownerName, owner: owner?.id ?? null, reward: Math.round(itemValue(item) * (0.4 + rng.next() * 0.3)),
    holder, hint, posted: toDate(state.time).dayIndex, noticed,
  };
  b.lost.push(lost);
  if (b.lost.length > 30) b.lost.splice(0, b.lost.length - 30);
  if (holder.kind === "group") {
    const g = state.island.groups.find((x) => x.id === holder.id);
    if (g) (g.loot ??= []).push(lost.id);
  } else if (holder.kind === "site") {
    const s = state.island.sites.find((x) => x.id === holder.id);
    if (s) (s.loot ??= []).push(lost.id);
  }
  return lost;
}

/** You beat a group or searched a site: take what it carried. */
export function takeLoot(state: GameState, ids: number[] | undefined): string[] {
  const p = state.player;
  if (!p || !ids?.length) return [];
  const out: string[] = [];
  for (const id of ids) {
    const l = state.board.lost.find((x) => x.id === id);
    if (!l || l.holder.kind === "returned" || l.holder.kind === "player") continue;
    l.holder = { kind: "player" };
    p.combat.gear.push(l.item);
    out.push(`You found ${itemName(l.item)}${l.owner !== null ? ` (it belonged to ${l.ownerName})` : ""}.`);
  }
  return out;
}

// ---------- NPC adventurers ----------
const ADVENTURER_PROFS = ["hunter", "guard", "woodcutter", "sailor", "marine"];

function adventurers(state: GameState): Npc[] {
  const day = toDate(state.time).dayIndex;
  return living(state).filter((n) => {
    const age = ageOf(n, day);
    if (age < 15 || age > 60 || n.sick || n.injured || n.household === 0) return false;
    if (n.id === state.board.rival) return true;
    if (n.profession && ADVENTURER_PROFS.includes(n.profession)) return true;
    return ["brave", "reckless", "ambitious", "proud"].includes(n.personality) && age < 35;
  });
}

function npcTier(n: Npc): number {
  return tierOf(powerRating(n.attributes, n.skills));
}

/** Every few days some villagers go hunting or exploring on their own. Deeds, finds, losses. */
export function outingsDaily(state: GameState, rng: Rng): void {
  const pool = adventurers(state);
  const day = toDate(state.time).dayIndex;
  for (const n of pool) {
    if (!rng.chance(n.id === state.board.rival ? 0.12 : 0.04)) continue;
    const t = npcTier(n);
    const fauna = FAUNA[state.village.area];
    const prey: CreatureId[] = fauna.prey.filter((c) => (CREATURES[c] as CreatureDef).tier <= t + 1);
    const target: CreatureId = prey.length ? rng.pick(prey) : fauna.small;
    const def = CREATURES[target] as CreatureDef;
    const gap = t - def.tier;
    const win = gap >= 1 ? 0.85 : gap === 0 ? 0.6 : 0.3;
    if (rng.chance(win)) {
      addKill(state, n.id);
      if (def.tier >= 2) addDeed(state, { who: fullName(n), whoId: n.id, what: `killed ${def.group[1] > 1 && target !== "deer" ? `a pack of ${def.plural}` : `a ${def.name.toLowerCase()}`}`, tier: def.tier, where: `the ${TERRAIN[(Object.entries(def.terrain).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? "edge") as TerrainId].name.toLowerCase()}`, kind: "battle" }, rng.int(DEED_DELAY[0]!, DEED_DELAY[1]!));
      // A good outing makes them stronger.
      n.attributes.strength = Math.min(70, n.attributes.strength + (rng.chance(0.3) ? 1 : 0));
      n.skills.athletics = Math.min(80, (n.skills.athletics ?? 0) + 0.5);
      // Sometimes they find something worth money.
      if (rng.chance(0.06)) {
        const item = newItem(state, rng.pick(VALUABLES.slice(0, 5)), 0.8 + rng.next() * 0.3);
        addDeed(state, { who: fullName(n), whoId: n.id, what: `found ${itemName(item).toLowerCase()}`, tier: 0, rarity: (GEAR[item.id] as GearDef).rarity ?? "Common", where: rng.pick(["on the wreck", "in a sea cave", "in the woods"]), kind: "find" });
        // They sell it at the next auction.
        state.board.lots.push({ id: state.board.nextId++, item: { kind: "gear", item }, seller: n.id, sellerName: fullName(n), start: Math.round(itemValue(item) * 0.4), value: itemValue(item) });
      }
    } else if (rng.chance(gap < 0 ? 0.5 : 0.25)) {
      // Hurt, or worse. Their gear stays out there.
      if (gap < 0 && rng.chance(0.25) && ageOf(n, day) >= 18) {
        n.alive = false;
        n.gone = { day, why: `was killed by ${def.plural} while hunting` };
        if (n.role) { delete state.people.roles[n.role]; n.role = null; }
        addLog(state, "people", `${fullName(n)} went hunting and never came back. ${cap(def.plural)} got them.`);
        addDeed(state, { who: def.name, whoId: null, what: `killed the ${n.profession ?? "villager"} ${fullName(n)}`, tier: def.tier, where: "the woods", kind: "enemy" });
        const item = newItem(state, n.profession === "hunter" ? "huntersKnife" : rng.pick(["knife", "hatchet"] as GearId[]), 0.9, `${n.first}'s ${n.profession === "hunter" ? "hunting knife" : "blade"}`, n.household);
        const den = state.island.sites.find((s) => s.kind === (def.home ?? "wolfDen"));
        if (den) {
          const lost = loseItem(state, rng, item, null, `${n.first}'s family`, { kind: "site", id: den.id }, `Last seen with ${def.plural}${den.known ? ` near the ${def.home === "bearCave" ? "bear cave" : "wolf den"}` : " somewhere in the Deepwood"}.`);
          const fam = living(state).find((x) => x.household === n.household);
          if (fam) { lost.owner = fam.id; lost.ownerName = fullName(fam); }
        }
        for (const t2 of n.ties) { const o = npcById(state, t2.id); if (o) o.mood = Math.max(0, o.mood - 25); }
        if (n.player.met) state.people.events.push({ title: "Never came back", text: `${fullName(n)} went hunting ${def.plural} and never came back.`, t: state.time });
      } else {
        n.injured = rng.int(4, 15);
        addGossip(state, { about: n.id, text: `${fullName(n)} came back from the woods torn up. ${cap(def.plural)}.`, witnesses: [n.id], heat: 1 });
      }
    }
  }
}

/** Bandits rob people on the road now and then; the loot goes to their camp (design 12 §4). */
export function banditsDaily(state: GameState, rng: Rng): void {
  const camp = state.island.sites.find((s) => s.kind === "banditCamp");
  if (!camp || !rng.chance(state.village.features.banditStronghold ? 0.025 : 0.012)) return;
  const victims = living(state).filter((n) => (n.cls === "middle" || n.cls === "wealthy") && n.household !== 0);
  if (!victims.length) return;
  const v = rng.pick(victims);
  const item = newItem(state, rng.pick(["silverCompass", "signetRing", "pearlLocket", "brassSpyglass"] as GearId[]), 0.9 + rng.next() * 0.2, undefined, v.id);
  item.name = `${v.first}'s ${(GEAR[item.id] as GearDef).name.toLowerCase()}`;
  // It's at the camp, or carried by a crew out on the island.
  const bandits = FAUNA[state.village.area].bandits;
  const who = (CREATURES[bandits] as CreatureDef).plural;
  const crew = state.island.groups.find((g) => g.creature === bandits);
  const holder: LostItem["holder"] = crew && rng.chance(0.5) ? { kind: "group", id: crew.id, creature: bandits } : { kind: "site", id: camp.id };
  const lost = loseItem(state, rng, item, v, fullName(v), holder, holder.kind === "group" ? `Taken by ${who} on the road. They may still have it.` : `Taken by ${who}${camp.known ? " to their camp" : ", probably to their camp out in the wilds"}.`);
  v.money = Math.max(0, v.money * 0.6);
  addLog(state, "people", `Bandits robbed ${fullName(v)} on the road.`);
  addDeed(state, { who: "Forest bandits", whoId: null, what: `robbed ${fullName(v)} of ${itemName(item).replace(`${v.first}'s `, "a ")}`, tier: 3, where: "the road", kind: "enemy" });
  void lost;
}

/** Unclaimed loot gets fenced after a while and turns up at the auction. */
export function fenceDaily(state: GameState, rng: Rng): void {
  const day = toDate(state.time).dayIndex;
  for (const l of state.board.lost) {
    if ((l.holder.kind === "site" || l.holder.kind === "group") && day - l.posted > 30 && rng.chance(0.05)) {
      const h = l.holder;
      if (h.kind === "site") { const s = state.island.sites.find((x) => x.id === h.id); if (s) s.loot = (s.loot ?? []).filter((x) => x !== l.id); }
      else { const g = state.island.groups.find((x) => x.id === h.id); if (g) g.loot = (g.loot ?? []).filter((x) => x !== l.id); }
      l.holder = { kind: "fence" };
      state.board.lots.push({ id: state.board.nextId++, item: { kind: "gear", item: l.item }, seller: null, sellerName: "A fence (no questions asked)", start: Math.round(itemValue(l.item) * 0.3), value: itemValue(l.item) });
    }
  }
  if (state.board.lots.length > 25) state.board.lots.splice(0, state.board.lots.length - 25);
}

// ---------- Rankings and rival ----------
export function rankingsMonthly(state: GameState): void {
  const b = state.board;
  const day = toDate(state.time).dayIndex;
  const month = Math.floor(day / DAYS_PER_SEASON);
  const deedScore = (id: number) => b.deeds.filter((d) => d.whoId === id && day - d.day < 120 && d.kind !== "enemy").reduce((s, d) => s + Math.max(1, d.tier), 0);
  const entries: { name: string; id: number | null; score: number }[] = living(state).filter((n) => ageOf(n, day) >= 14).map((n) => ({
    name: fullName(n), id: n.id, score: Math.round(powerRating(n.attributes, n.skills) + deedScore(n.id) * 5),
  }));
  const p = state.player;
  if (p && !p.dead) {
    const attrs = Object.fromEntries(Object.entries(p.attributes).map(([k, v]) => [k, v.level])) as Record<keyof typeof p.attributes, number>;
    const skills = Object.fromEntries(Object.entries(p.skills).map(([k, v]) => [k, v.level]));
    entries.push({ name: p.name, id: -1, score: Math.round(powerRating(attrs, skills) + deedScore(-1) * 5) });
  }
  entries.sort((a, c) => c.score - a.score);
  const hunters = Object.entries(b.kills).map(([k, v]) => {
    const id = Number(k);
    const n = id >= 0 ? npcById(state, id) : undefined;
    return { name: id === -1 ? p?.name ?? "You" : n ? fullName(n) : "someone", id, kills: v };
  }).sort((a, c) => c.kills - a.kills).slice(0, 5);
  const finds = b.deeds.filter((d) => d.kind === "find" && day - d.day <= DAYS_PER_SEASON).map((d) => `${d.who} ${d.what}`).slice(-5);
  b.rankings.push({ month, strongest: entries.slice(0, 6), hunters, finds });
  if (b.rankings.length > 6) b.rankings.shift();
  b.kills = {};
  // You, compared with your rival.
  if (p && b.rival !== null) {
    const ri = entries.findIndex((e) => e.id === b.rival);
    const yi = entries.findIndex((e) => e.id === -1);
    const rival = npcById(state, b.rival);
    if (rival && ri >= 0 && yi >= 0 && yi < ri) {
      state.board.events.push({
        id: b.nextId++, key: "rivalChallenge", npc: rival.id, t: state.time,
        title: "Your rival",
        text: `The new rankings put you above ${rival.first}. ${rival.first} is waiting in the square: "A spar. Now. In front of everyone."`,
        choices: [{ id: "spar", label: "Spar with them", detail: "A fair fight to the first knockdown. Nobody dies." }, { id: "decline", label: "Walk away", detail: "They'll call you a coward." }],
      });
    }
  }
  addLog(state, "village", "New rankings are up on the notice board.");
}

/** Pick a rival close to your age and strength (or keep the one from the bully event). */
export function ensureRival(state: GameState): Npc | null {
  const b = state.board;
  if (b.rival !== null) { const r = npcById(state, b.rival); if (r && r.alive && !r.gone) return r; }
  const day = toDate(state.time).dayIndex;
  const p = state.player;
  if (!p) return null;
  const pool = living(state).filter((n) => n.household !== 0 && ageOf(n, day) >= 13 && ageOf(n, day) <= 18);
  pool.sort((a, c) => score(c) - score(a));
  const r = pool[0] ?? null;
  b.rival = r?.id ?? null;
  return r;
  function score(n: Npc): number {
    const pushy = ["proud", "ambitious", "hotheaded", "ruthless"].includes(n.personality) ? 30 : 0;
    return pushy + powerRating(n.attributes, n.skills) - Math.abs(npcTier(n) - playerTier(p!)) * 10;
  }
}

export function beastLootSpawn(state: GameState, rng: Rng): void {
  // Groups carrying loot that wandered off are re-created near their home so it stays findable.
  for (const l of state.board.lost) {
    if (l.holder.kind !== "group") continue;
    const h = l.holder;
    if (state.island.groups.some((g) => g.id === h.id)) continue;
    const g = makeGroup(state, rng, h.creature, { x: state.island.vx, y: state.island.vy });
    if (g) { g.loot = [l.id]; state.island.groups.push(g); l.holder = { kind: "group", id: g.id, creature: h.creature }; }
  }
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Give a lost item back to its owner for the reward (design 12 §4). */
export function returnLost(state: GameState, lostId: number): string {
  const p = state.player!;
  const l = state.board.lost.find((x) => x.id === lostId);
  if (!l) return "Gone.";
  const item = p.combat.gear.find((g) => g.uid === l.item.uid);
  if (!item) return "You don't have it.";
  if (p.map || p.location !== "square") return "Return it at the notice board in the square.";
  // A retrieve contract pays through the board instead.
  const c = state.board.contracts.find((x) => x.lostId === lostId && (x.status === "accepted" || x.status === "ready"));
  if (c) return "This is for a contract: collect it from your contracts.";
  p.combat.gear = p.combat.gear.filter((g) => g.uid !== item.uid);
  if (p.combat.equipped.weapon === item.uid) p.combat.equipped.weapon = null;
  l.holder = { kind: "returned" };
  const owner = l.owner !== null ? npcById(state, l.owner) : undefined;
  let reward = l.reward;
  if (owner && owner.alive && !owner.gone) {
    reward = Math.min(reward, Math.max(5, Math.floor(owner.money)));
    owner.money = Math.max(0, owner.money - reward);
    owner.player.closeness = Math.min(owner.player.quest?.status === "done" ? 84 : 54, owner.player.closeness + 15);
    owner.player.met = true;
    owner.player.memories.push("brought back what I lost");
  }
  p.money += reward;
  deed(state, "kind", 3, owner ? [owner.id, ...owner.ties.map((t) => t.id).slice(0, 4)] : [], owner);
  deed(state, "reliable", 1, owner ? [owner.id] : []);
  addDeed(state, { who: p.name, whoId: -1, what: `returned ${itemName(l.item)} to ${l.ownerName}`, tier: 0, rarity: (GEAR[l.item.id] as GearDef).rarity ?? "Common", where: "", kind: "find" });
  addLog(state, "you", `You returned ${itemName(l.item)} to ${l.ownerName} for ${reward} b.`);
  return `${l.ownerName} can hardly believe it. They press ${reward} b on you.`;
}

export function playerHasLost(state: GameState, lostId: number): boolean {
  const l = state.board.lost.find((x) => x.id === lostId);
  return !!l && !!state.player?.combat.gear.some((g) => g.uid === l.item.uid);
}
