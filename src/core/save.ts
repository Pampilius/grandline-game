import { createRng } from "./rng";
import { seedOldHull } from "../systems/sea/shipwright";
import { newSea } from "../systems/sea/ships";
import { newCrime } from "../systems/crime/crime";
import { newBuilding } from "../systems/building/base";
import { initMoney } from "../systems/money/bank";
import { newTalents } from "../systems/growth/talents";
import { GOODS } from "../data/goods";
import { type GameState, SAVE_VERSION, validateState } from "./state";
import { addRetiredLegend, generatePeople } from "../systems/people/generate";
import { addPlayerFamily } from "../systems/people/family";
import { generateIsland } from "../systems/island/generate";
import { newCombatState, START_LOADOUTS } from "../systems/combat/gear";
import { GEAR, type GearDef, PROFICIENCIES } from "../data/gear";
import { type MoveDef, type MoveId, MOVES, START_MOVES } from "../data/moves";
import type { CombatPlayerState } from "../systems/combat/types";
import { initBoard } from "../systems/board/setup";

const STORAGE_KEY = "grandline.save";

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

/** Parses a save string, migrating old versions forward. Throws a readable error on bad data. */
export function deserialize(text: string): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Save file is not valid JSON.");
  }
  if (typeof raw !== "object" || raw === null || !("saveVersion" in raw)) {
    throw new Error("This doesn't look like a Grand Line save.");
  }
  const state = migrate(raw as { saveVersion: number });
  const problems = validateState(state);
  if (problems.length > 0) throw new Error("Save is damaged: " + problems.join("; "));
  return state;
}

function migrate(raw: { saveVersion: number }): GameState {
  if (raw.saveVersion > SAVE_VERSION) {
    throw new Error(`Save is from a newer version (v${raw.saveVersion}) of the game.`);
  }
  if (raw.saveVersion < 2) {
    // v1 saves came from the v0.0.1 skeleton (a placeholder day counter, no village).
    // There is nothing to carry over, so they are refused with a clear message.
    throw new Error("This save is from the v0.0.1 test skeleton and can't be loaded. Please start a new village.");
  }
  if (raw.saveVersion === 2) {
    // v0.1.0 (Milestone 1): no player yet, no per-shop cash, no bandages.
    const s = raw as unknown as GameState;
    s.player = null;
    s.village.shopCash = {};
    s.village.today = null;
    if (!s.village.goods.bandages) {
      s.village.goods.bandages = { stock: 20, price: GOODS.bandages.base, demand: 1, produced: 0, consumed: 0, history: [] };
      s.world.outside.bandages = 1;
    }
    raw.saveVersion = 3;
  }
  if (raw.saveVersion === 3) {
    // v0.2.0 (Milestone 2): no interactable people yet. Generate them from the seed.
    const s = raw as unknown as GameState;
    s.people = generatePeople(s);
    if (s.player && !s.player.dead) addPlayerFamily(s, s.player);
    raw.saveVersion = 4;
  }
  if (raw.saveVersion === 4) {
    // v0.3.0 (Milestone 3): no island map, no fighting styles or gear yet.
    const s = raw as unknown as GameState;
    s.island = generateIsland(s);
    const p = s.player;
    if (p) {
      p.combat = newCombatState(p.background, {});
      p.map = null;
      p.fight = null;
      p.encounter = null;
      p.captive = null;
      p.camp = null;
    }
    raw.saveVersion = 5;
  }
  if (raw.saveVersion === 5) {
    // v0.4.0 (Milestone 4): no notice board, deeds or auction yet.
    const s = raw as unknown as GameState;
    s.board = initBoard(s, Math.floor(s.time / 1440));
    // Opening hooks are for new lives only.
    if (s.player) s.board.done.push("opening");
    raw.saveVersion = 6;
  }
  if (raw.saveVersion === 6) {
    // v0.5.0 (Milestone 5): no Sniper, per-style loadouts, weapon proficiency or ammo yet.
    const s = raw as unknown as GameState;
    const p = s.player;
    if (p) {
      const c = p.combat as CombatPlayerState;
      const old = (c as unknown as { loadout?: MoveId[] }).loadout ?? [];
      delete (c as unknown as { loadout?: MoveId[] }).loadout;
      c.styles.sniper = { level: 1, xp: 0, aptitude: "fair" };
      c.loadouts = { ...START_LOADOUTS };
      const style = old[0] ? (MOVES[old[0]] as MoveDef).style : "brawler";
      if (old.length) c.loadouts[style] = old;
      c.prof = {};
      c.ammo = {};
      for (const m of START_MOVES) c.moves[m] ??= { mastery: 0, uses: 0 };
      // Weapons you already carry: a little familiarity.
      for (const g of c.gear) { const prof = (GEAR[g.id] as GearDef).prof; if (prof && PROFICIENCIES[prof]) c.prof[prof] = Math.max(c.prof[prof] ?? 0, 10); }
    }
    raw.saveVersion = 7;
  }
  if (raw.saveVersion === 7) {
    // v0.5.1: the retired legend joins villages that have the feature.
    const s = raw as unknown as GameState;
    if (s.village.features.retiredLegend && !s.people.npcs.some((n) => n.legend)) addRetiredLegend(s, s.people);
    raw.saveVersion = 8;
  }
  if (raw.saveVersion === 8) {
    // v0.5.2: talents.
    const s = raw as unknown as GameState;
    if (s.player) s.player.talents = newTalents();
    raw.saveVersion = 9;
  }
  if (raw.saveVersion === 9) {
    // v0.5.3: boosters, soreness, protein.
    const s = raw as unknown as GameState;
    if (s.player) { s.player.boosters = {}; s.player.buffs = []; s.player.body.protein = 0.6; s.player.body.sore = 0; }
    raw.saveVersion = 10;
  }
  if (raw.saveVersion === 10) {
    // v0.5.4: ore deposits (mountain islands), water in the desert.
    const s = raw as unknown as GameState;
    if (s.village.resources.ore === undefined) s.village.resources.ore = 0;
    if (s.player) { s.player.body.water = 100; s.player.body.skin = 0; }
    raw.saveVersion = 11;
  }
  if (raw.saveVersion === 11) {
    // v0.6.0: the bank or moneylender.
    const s = raw as unknown as GameState;
    s.money = initMoney(s);
    raw.saveVersion = 12;
  }
  if (raw.saveVersion === 12) {
    // v0.6.1: building.
    const s = raw as unknown as GameState;
    if (s.player) s.player.building = newBuilding();
    raw.saveVersion = 13;
  }
  if (raw.saveVersion === 13) {
    // v0.6.2: followers.
    const s = raw as unknown as GameState;
    if (s.player) s.player.followers = [];
    raw.saveVersion = 14;
  }
  if (raw.saveVersion === 14) {
    // v0.6.3: crime and suspicion.
    const s = raw as unknown as GameState;
    s.crime = newCrime();
    raw.saveVersion = 15;
  }
  if (raw.saveVersion === 15) {
    // v0.7.0: boats, ships, crew and leaving.
    const s = raw as unknown as GameState;
    s.sea = newSea();
    raw.saveVersion = 16;
  }
  if (raw.saveVersion === 16) {
    // v0.7.1: commissions and used-ship offers.
    const s = raw as unknown as GameState;
    s.sea.commission = null;
    s.sea.offer = null;
    s.sea.traderHere = false;
    raw.saveVersion = 17;
  }
  if (raw.saveVersion === 17) {
    // v0.7.2: building ships, derelicts.
    const s = raw as unknown as GameState;
    Object.assign(s.sea, { hull: null, derelicts: [], nextDerelict: 1, wrightDays: 0, hullRumour: false });
    seedOldHull(s, createRng(s.seed + 7717));
    raw.saveVersion = 18;
  }
  if (raw.saveVersion === 18) {
    // v0.7.3: ships at anchor, scouting, heists.
    const s = raw as unknown as GameState;
    Object.assign(s.sea, { anchored: [], nextAnchored: 1, scouted: {}, heist: null, smugglersNight: -1 });
    raw.saveVersion = 19;
  }
  return raw as GameState;
}

// Browser storage can be missing or blocked — never crash on it.
export function saveToBrowser(state: GameState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadFromBrowser(): { state: GameState | null; error: string | null } {
  try {
    const text = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem("grandline.save.v1");
    if (!text) return { state: null, error: null };
    return { state: deserialize(text), error: null };
  } catch (e) {
    return { state: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export function clearBrowserSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("grandline.save.v1");
  } catch {
    /* storage unavailable */
  }
}
