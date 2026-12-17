// Gear, styles, moves and loadouts (design 05 §2–3, 09). No DOM.
import type { BackgroundId } from "../../data/backgrounds";
import { AMMO, type AmmoId, GEAR, type GearDef, type GearId, PROFICIENCIES, type Proficiency } from "../../data/gear";
import { loadoutSlots, maxMoveTier, type MoveDef, type MoveId, MOVE_IDS, MOVES, START_MOVES, type StyleId, STYLE_IDS, STYLES, styleCost } from "../../data/moves";
import { MAPS, type MapId } from "../../data/terrain";
import { APTITUDE_INFO, type Aptitude } from "../../data/skills";
import type { GameState } from "../../core/state";
import type { Player } from "../player/types";
import type { CombatPlayerState, GearItem } from "./types";

const START_GEAR: Partial<Record<BackgroundId, GearId[]>> = {
  fisher: ["knife"], farmer: ["club", "slingshot"], smith: ["hatchet"], orphan: ["knife", "slingshot"], hunter: ["knife", "snares", "shortBow"],
  marine: ["woodenSword"], drifter: ["belayingPin", "bedroll"],
};
const START_AMMO: Partial<Record<BackgroundId, Partial<Record<AmmoId, number>>>> = {
  farmer: { stones: 15 }, orphan: { stones: 15 }, hunter: { arrows: 12 },
};

export const START_LOADOUTS: Record<StyleId, MoveId[]> = {
  brawler: ["jab", "haymaker", "lowKick", "clinch"],
  swordsman: ["quickCut", "thrust", "overheadCleave", "guardStance"],
  sniper: ["aimedShot", "snapShot", "legShot", "steadyBreath"],
};

export function newCombatState(bg: BackgroundId, apt: Partial<Record<StyleId, Aptitude>>): CombatPlayerState {
  const c: CombatPlayerState = {
    styles: {
      brawler: { level: 1, xp: 0, aptitude: apt.brawler ?? "fair" },
      swordsman: { level: 1, xp: 0, aptitude: apt.swordsman ?? "fair" },
      sniper: { level: 1, xp: 0, aptitude: apt.sniper ?? "fair" },
    },
    moves: {},
    loadouts: { ...START_LOADOUTS },
    prof: {},
    ammo: { ...(START_AMMO[bg] ?? {}) },
    gear: [],
    nextGearId: 1,
    equipped: { weapon: null, armour: null },
    counters: {},
    maps: [],
    fought: [],
  };
  for (const m of START_MOVES) c.moves[m] = { mastery: 0, uses: 0 };
  for (const g of START_GEAR[bg] ?? []) {
    addGear(c, g, 0.9);
    const prof = (GEAR[g] as GearDef).prof;
    if (prof && PROFICIENCIES[prof]) c.prof[prof] = 10;
  }
  // Your background's main weapon is in hand (the first one listed).
  const weapon = c.gear.find((g) => (GEAR[g.id] as GearDef).slot === "weapon");
  if (weapon) c.equipped.weapon = weapon.uid;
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

export function styleName(s: StyleId): string {
  return STYLES[s].name;
}

/** The weapon type in your hand (for proficiency), if it has one. */
export function profInHand(p: Player): Proficiency | null {
  const w = weaponOf(p);
  const prof = w ? gearDef(w).prof : undefined;
  return prof && PROFICIENCIES[prof] ? prof : null;
}

export function profLevel(p: Player, prof: Proficiency | null): number {
  return prof ? p.combat.prof[prof] ?? 0 : 0;
}

/** Proficiency grows by use, slower as it climbs; aptitude for the style matters (design 05 §1). */
export function gainProf(p: Player, prof: Proficiency, amount: number): void {
  const style = PROFICIENCIES[prof]?.style;
  if (!style) return;
  const cur = p.combat.prof[prof] ?? 0;
  const apt = APTITUDE_INFO[p.combat.styles[style].aptitude];
  const cap = Math.min(100, apt.ceiling + 5);
  if (cur >= cap) return;
  p.combat.prof[prof] = Math.min(cap, cur + amount * apt.growth * (1 - cur / 110));
}

/** Ammo for the ranged weapon in hand (null if it doesn't use any). */
export function ammoInHand(p: Player): AmmoId | null {
  const w = weaponOf(p);
  return w ? gearDef(w).ammo ?? null : null;
}

export function ammoName(a: AmmoId): string {
  return AMMO[a].name.toLowerCase();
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
  // Each style keeps its own loadout.
  const style = slot === "weapon" ? (gearDef(item).style ?? "brawler") : currentStyle(p);
  if (!p.combat.loadouts[style]) p.combat.loadouts[style] = defaultLoadout(p, style);
  return `You ready your ${gearDef(item).name.toLowerCase()}.`;
}

export function defaultLoadout(p: Player, style: StyleId): MoveId[] {
  const known = knownMoves(p).filter((m) => (MOVES[m] as MoveDef).style === style && usable(p, m));
  const stances = known.filter((m) => (MOVES[m] as MoveDef).stance);
  const attacks = known.filter((m) => !(MOVES[m] as MoveDef).stance);
  return [...attacks.slice(0, loadoutSlots(p.combat.styles[style].level)), ...stances.slice(0, 1)];
}

/** The moves you bring into a fight with what's in your hands now. */
export function activeLoadout(p: Player): MoveId[] {
  const style = currentStyle(p);
  return p.combat.loadouts[style] ?? defaultLoadout(p, style);
}

/** How many attack moves and stances a style's loadout can hold. */
export function loadoutRoom(p: Player, style: StyleId): { attacks: number; stances: number } {
  return { attacks: loadoutSlots(p.combat.styles[style].level), stances: 1 };
}

export function knownMoves(p: Player): MoveId[] {
  return MOVE_IDS.filter((m) => p.combat.moves[m]);
}

/** Can you use this move at your style level? */
export function usable(p: Player, m: MoveId): boolean {
  const def = MOVES[m] as MoveDef;
  return def.tier <= maxMoveTier(p.combat.styles[def.style].level);
}

/** Set a style's loadout, keeping within its slots (extra moves are dropped). */
export function setLoadout(p: Player, style: StyleId, moves: MoveId[]): void {
  const room = loadoutRoom(p, style);
  const ok = moves.filter((m, i) => p.combat.moves[m] && (MOVES[m] as MoveDef).style === style && moves.indexOf(m) === i);
  const attacks = ok.filter((m) => !(MOVES[m] as MoveDef).stance).slice(0, room.attacks);
  const stances = ok.filter((m) => (MOVES[m] as MoveDef).stance).slice(0, room.stances);
  p.combat.loadouts[style] = [...attacks, ...stances];
}

/** A newly learned move goes into its style's loadout if there's room. */
export function learnMove(p: Player, m: MoveId): boolean {
  if (p.combat.moves[m]) return false;
  p.combat.moves[m] = { mastery: 0, uses: 0 };
  const style = (MOVES[m] as MoveDef).style;
  const cur = p.combat.loadouts[style] ?? defaultLoadout(p, style);
  setLoadout(p, style, [...cur, m]);
  return true;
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
  return st.xp >= styleCost(st.level) && st.level < styleCeiling(p, style);
}

/** Highest style level your talent allows (a master's teaching can push it further). */
export function styleCeiling(p: Player, style: StyleId): number {
  const st = p.combat.styles[style];
  return Math.min(100, APTITUDE_INFO[st.aptitude].ceiling + (st.bonusCap ?? 0));
}

export function raiseStyle(p: Player, style: StyleId): string {
  const st = p.combat.styles[style];
  const cost = styleCost(st.level);
  if (st.xp < cost) return `You need ${cost} ${style} XP.`;
  if (st.level >= styleCeiling(p, style)) return "You've reached the limit of your talent for this style. Only a true master could take you further.";
  st.xp -= cost;
  st.level++;
  return `${styleName(style)} is now level ${st.level}.${loadoutSlots(st.level) > loadoutSlots(st.level - 1) ? " You can bring one more move into fights." : ""}`;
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
      learnMove(p, m);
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

export function ammoForSale(state: GameState, loc: string): AmmoId[] {
  return (Object.keys(AMMO) as AmmoId[]).filter((a) => AMMO[a].sold.includes(loc as never) && state.village.locations.includes(loc as never));
}

export function ammoPrice(state: GameState, a: AmmoId): number {
  return Math.max(1, Math.round(AMMO[a].price * (0.8 + 0.2 * (state.village.goods.tools.price / 60))));
}

export function buyAmmo(state: GameState, p: Player, a: AmmoId): string {
  const price = ammoPrice(state, a);
  if (p.money < price) return "You can't afford it.";
  p.money -= price;
  state.village.coin += price;
  p.combat.ammo[a] = (p.combat.ammo[a] ?? 0) + AMMO[a].bundle;
  return `You bought ${AMMO[a].bundle} ${ammoName(a)} for ${price} b.`;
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
  if (id === "throwingKnives") p.combat.ammo.knives = (p.combat.ammo.knives ?? 0) + 4;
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
