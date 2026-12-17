// Gear, styles, moves and loadouts (design 05 §2–3, 09). No DOM.
import type { BackgroundId } from "../../data/backgrounds";
import { GEAR, type GearDef, type GearId } from "../../data/gear";
import { maxMoveTier, type MoveDef, type MoveId, MOVE_IDS, MOVES, START_MOVES, type StyleId, STYLE_IDS, styleCost } from "../../data/moves";
import { MAPS, type MapId } from "../../data/terrain";
import { APTITUDE_INFO, type Aptitude } from "../../data/skills";
import type { GameState } from "../../core/state";
import type { Player } from "../player/types";
import type { CombatPlayerState, GearItem } from "./types";

const START_GEAR: Partial<Record<BackgroundId, GearId[]>> = {
  fisher: ["knife"], farmer: ["club"], smith: ["hatchet"], orphan: ["knife"], hunter: ["knife", "snares"],
  marine: ["woodenSword"], drifter: ["belayingPin", "bedroll"],
};

export const LOADOUT_SIZE = 4;

export function newCombatState(bg: BackgroundId, apt: Partial<Record<StyleId, Aptitude>>): CombatPlayerState {
  const c: CombatPlayerState = {
    styles: { brawler: { level: 1, xp: 0, aptitude: apt.brawler ?? "fair" }, swordsman: { level: 1, xp: 0, aptitude: apt.swordsman ?? "fair" } },
    moves: {},
    loadout: ["jab", "haymaker", "lowKick", "clinch"],
    gear: [],
    nextGearId: 1,
    equipped: { weapon: null, armour: null },
    counters: {},
    maps: [],
    fought: [],
  };
  for (const m of START_MOVES) c.moves[m] = { mastery: 0, uses: 0 };
  for (const g of START_GEAR[bg] ?? []) addGear(c, g, 0.9);
  const weapon = c.gear.find((g) => (GEAR[g.id] as GearDef).slot === "weapon");
  if (weapon) {
    c.equipped.weapon = weapon.uid;
    if ((GEAR[weapon.id] as GearDef).style === "swordsman") c.loadout = ["quickCut", "thrust", "overheadCleave", "guardStance"];
  }
  return c;
}

export function addGear(c: CombatPlayerState, id: GearId, quality = 1): GearItem {
  const item: GearItem = { uid: c.nextGearId++, id, quality, edge: 100 };
  c.gear.push(item);
  return item;
}

export function gearDef(item: GearItem): GearDef {
  return GEAR[item.id] as GearDef;
}

export function weaponOf(p: Player): GearItem | null {
  const uid = p.combat.equipped.weapon;
  return uid === null ? null : p.combat.gear.find((g) => g.uid === uid) ?? null;
}

export function armourOf(p: Player): GearItem | null {
  const uid = p.combat.equipped.armour;
  return uid === null ? null : p.combat.gear.find((g) => g.uid === uid) ?? null;
}

export function hasKit(p: Player, id: GearId): boolean {
  return p.combat.gear.some((g) => g.id === id);
}

/** The style your hands are using now. */
export function currentStyle(p: Player): StyleId {
  const w = weaponOf(p);
  return w ? ((GEAR[w.id] as GearDef).style ?? "brawler") : "brawler";
}

export function gearWeight(p: Player): number {
  return p.combat.gear.reduce((s, g) => s + (GEAR[g.id] as GearDef).weight, 0);
}

export function equip(p: Player, uid: number | null, slot: "weapon" | "armour"): string {
  if (uid === null) {
    p.combat.equipped[slot] = null;
    return slot === "weapon" ? "You put your weapon away. Bare hands it is." : "You take off your armour.";
  }
  const item = p.combat.gear.find((g) => g.uid === uid);
  if (!item || gearDef(item).slot !== slot) return "You can't use that.";
  p.combat.equipped[slot] = uid;
  // Switch the loadout to fit the weapon's style.
  const style = slot === "weapon" ? (gearDef(item).style ?? "brawler") : currentStyle(p);
  if (slot === "weapon") p.combat.loadout = defaultLoadout(p, style);
  return `You ready your ${gearDef(item).name.toLowerCase()}.`;
}

export function defaultLoadout(p: Player, style: StyleId): MoveId[] {
  const known = knownMoves(p).filter((m) => (MOVES[m] as MoveDef).style === style && usable(p, m));
  const stances = known.filter((m) => (MOVES[m] as MoveDef).stance);
  const attacks = known.filter((m) => !(MOVES[m] as MoveDef).stance);
  return [...attacks.slice(0, LOADOUT_SIZE - (stances.length ? 1 : 0)), ...stances.slice(0, 1)].slice(0, LOADOUT_SIZE);
}

export function knownMoves(p: Player): MoveId[] {
  return MOVE_IDS.filter((m) => p.combat.moves[m]);
}

/** Can you use this move at your style level? */
export function usable(p: Player, m: MoveId): boolean {
  const def = MOVES[m] as MoveDef;
  return def.tier <= maxMoveTier(p.combat.styles[def.style].level);
}

export function setLoadout(p: Player, moves: MoveId[]): void {
  p.combat.loadout = moves.filter((m) => p.combat.moves[m]).slice(0, LOADOUT_SIZE);
}

// ---------- Style XP ----------
export function gainStyleXp(p: Player, style: StyleId, amount: number): number {
  const st = p.combat.styles[style];
  const gain = amount * APTITUDE_INFO[st.aptitude].growth * (p.traits.includes("quickLearner") ? 1.15 : 1);
  st.xp += gain;
  return gain;
}

export function canRaiseStyle(p: Player, style: StyleId): boolean {
  const st = p.combat.styles[style];
  return st.xp >= styleCost(st.level) && st.level < APTITUDE_INFO[st.aptitude].ceiling;
}

export function raiseStyle(p: Player, style: StyleId): string {
  const st = p.combat.styles[style];
  const cost = styleCost(st.level);
  if (st.xp < cost) return `You need ${cost} ${style} XP.`;
  if (st.level >= APTITUDE_INFO[st.aptitude].ceiling) return "You've reached the limit of your talent for this style.";
  st.xp -= cost;
  st.level++;
  return `${style === "brawler" ? "Brawler" : "Swordsman"} is now level ${st.level}.`;
}

// ---------- Self-discovery (design 05 §3.4) ----------
export function count(p: Player, counter: string, n = 1): void {
  p.combat.counters[counter] = (p.combat.counters[counter] ?? 0) + n;
}

/** Moves unlocked by practice milestones. Returns the names of new moves. */
export function checkDiscoveries(p: Player): string[] {
  const out: string[] = [];
  for (const m of MOVE_IDS) {
    const def = MOVES[m] as MoveDef;
    if (p.combat.moves[m] || !def.discover) continue;
    if ((p.combat.counters[def.discover.counter] ?? 0) >= def.discover.need) {
      p.combat.moves[m] = { mastery: 0, uses: 0 };
      out.push(def.name);
    }
  }
  return out;
}

export function discoveryProgress(p: Player, m: MoveId): string | null {
  const def = MOVES[m] as MoveDef;
  if (!def.discover) return null;
  return `${Math.min(def.discover.need, p.combat.counters[def.discover.counter] ?? 0)} / ${def.discover.need}`;
}

// ---------- Buying gear and maps ----------
export function gearForSale(state: GameState, loc: string): GearId[] {
  return (Object.keys(GEAR) as GearId[]).filter((g) => (GEAR[g] as GearDef).sold.includes(loc as never) && state.village.locations.includes(loc as never));
}

export function mapsForSale(loc: string): MapId[] {
  return (Object.keys(MAPS) as MapId[]).filter((m) => MAPS[m].sold.includes(loc as never));
}

export function gearPrice(state: GameState, id: GearId): number {
  // Iron and tools prices move gear prices a little.
  const toolFactor = state.village.goods.tools.price / 60;
  return Math.round((GEAR[id] as GearDef).price * (0.8 + 0.2 * toolFactor) * 1.1);
}

export function buyGear(state: GameState, p: Player, id: GearId): string {
  const price = gearPrice(state, id);
  if (p.money < price) return "You can't afford it.";
  if ((GEAR[id] as GearDef).slot === "kit" && hasKit(p, id)) return "You already have one.";
  p.money -= price;
  state.village.coin += price;
  const item = addGear(p.combat, id, 0.85 + (0.15 * ((p.combat.nextGearId * 37) % 10)) / 10);
  if ((GEAR[id] as GearDef).slot === "armour" && p.combat.equipped.armour === null) p.combat.equipped.armour = item.uid;
  return `You bought a ${(GEAR[id] as GearDef).name.toLowerCase()} for ${price} b.`;
}

export function sellGear(state: GameState, p: Player, uid: number): string {
  const item = p.combat.gear.find((g) => g.uid === uid);
  if (!item) return "You don't have that.";
  const price = Math.round(gearPrice(state, item.id) * 0.4 * item.quality);
  if (p.combat.equipped.weapon === uid) p.combat.equipped.weapon = null;
  if (p.combat.equipped.armour === uid) p.combat.equipped.armour = null;
  p.combat.gear = p.combat.gear.filter((g) => g.uid !== uid);
  p.money += price;
  state.village.coin = Math.max(0, state.village.coin - price);
  return `You sold your ${gearDef(item).name.toLowerCase()} for ${price} b.`;
}

export function styleIds(): StyleId[] {
  return STYLE_IDS;
}
