// Your boat on the island map (design 15 §1: a rowboat goes "around the island only"). Launch from
// the village docks or your own dock, row along the coast and over the shoals at any tide, pull up on
// a beach and walk inland, come back to her later. Land animals can't follow you onto the water.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { VESSELS } from "../../data/ships";
import { terrainAt } from "../island/generate";
import { coastalWater, enterVillage } from "../island/travel";
import { trainSkill } from "../player/progress";
import type { Vessel } from "./ships";

/** Boats small enough to take round the island: rowboats and sloops. */
export function rowable(v: Vessel): boolean {
  return v.kind === "rowboat" || v.kind === "sloop";
}

export function rowBlocker(state: GameState, v: Vessel): string | null {
  const p = state.player!;
  if (v.impounded) return "The harbourmaster is holding her.";
  if (v.condition < 25) return "She'd sink. Repair her first.";
  if (v.kind === "sloop" && p.skills.sailing.level < 10) return "You'd need Sailing 10 to handle a sloop alone.";
  if (state.weather.kind === "Storm" && v.kind === "rowboat") return "Not in a rowboat, not in this storm.";
  return null;
}

export function boatUnder(state: GameState): Vessel | undefined {
  const id = state.player?.map?.afloat;
  return id === undefined ? undefined : state.sea.vessels.find((v) => v.id === id);
}

/** The nearest water a boat can use, from a land tile (for launching from the village). */
export function nearestWater(state: GameState, x: number, y: number, r = 4): { x: number; y: number } | null {
  const is = state.island;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= is.w || ny >= is.h || !coastalWater(is, nx, ny)) continue;
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = { x: nx, y: ny }; }
    }
  return best;
}

/** Take a boat out from the village docks (you're on the map at the village). */
export function launchFromHarbour(state: GameState, id: number): string[] {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id && x.where === "harbour");
  if (!v || !p.map) return ["She's not at the docks."];
  const why = rowBlocker(state, v);
  if (why) return [why];
  const w = nearestWater(state, state.island.vx, state.island.vy);
  if (!w) return ["There's no water you can reach from here."];
  return pushOff(state, v, w.x, w.y, `You cast off from the village docks in the ${v.name}.`);
}

/** Push off in a boat pulled up nearby (on a beach, or at your dock). */
export function boardBoat(state: GameState, id: number): string[] {
  const p = state.player!;
  const v = state.sea.vessels.find((x) => x.id === id);
  if (!v || !p.map) return ["No boat here."];
  const why = rowBlocker(state, v);
  if (why) return [why];
  let at = v.out;
  if (typeof v.where === "number") {
    const b = p.building.bases.find((x) => x.id === v.where);
    at = b ? nearestWater(state, b.x, b.y, 2) ?? undefined : undefined;
  }
  if (!at) return ["You can't get her into the water from here."];
  return pushOff(state, v, at.x, at.y, `You push the ${v.name} off and climb in.`);
}

function pushOff(state: GameState, v: Vessel, x: number, y: number, text: string): string[] {
  const p = state.player!;
  p.map!.x = x;
  p.map!.y = y;
  p.map!.path = [];
  p.map!.progress = 0;
  p.map!.afloat = v.id;
  p.camp = null;
  v.where = "out";
  v.out = { x, y };
  return [text, v.kind === "rowboat" ? "Click along the coast to row there. Click a beach to land." : "Click along the coast to sail there. Click a beach to land."];
}

/** Beached boats within reach of where you stand. */
export function boatsNearby(state: GameState): Vessel[] {
  const p = state.player!;
  if (!p.map || p.map.afloat !== undefined) return [];
  const out = state.sea.vessels.filter((v) => v.where === "out" && v.out && Math.hypot(v.out.x - p.map!.x, v.out.y - p.map!.y) <= 1.5);
  for (const v of state.sea.vessels) {
    if (typeof v.where !== "number") continue;
    const b = p.building.bases.find((x) => x.id === v.where);
    if (b && b.x === p.map.x && b.y === p.map.y) out.push(v);
  }
  return out;
}

/** Row into the village docks: the boat is moored and you're back in the village. */
export function rowIntoHarbour(state: GameState): string[] {
  const p = state.player!;
  const v = boatUnder(state);
  if (!v || !p.map) return ["You're not on the water."];
  if (Math.hypot(p.map.x - state.island.vx, p.map.y - state.island.vy) > 4) return ["The village is too far."];
  v.where = "harbour";
  delete v.out;
  v.since = Math.floor(state.time / 1440);
  delete p.map.afloat;
  const t = enterVillage(state);
  p.location = "harbour";
  return [`You tie the ${v.name} up at the village docks.`, t];
}

/** Moor at your own dock (if you've built one near here). */
export function dockNear(state: GameState): number | null {
  const p = state.player!;
  if (!p.map) return null;
  const b = p.building.bases.find((x) => x.structure === "dock" && Math.hypot(x.x - p.map!.x, x.y - p.map!.y) <= 2.5);
  return b?.id ?? null;
}

export function mooreAtDock(state: GameState): string[] {
  const p = state.player!;
  const v = boatUnder(state);
  const id = dockNear(state);
  if (!v || !p.map || id === null) return ["No dock here."];
  const b = p.building.bases.find((x) => x.id === id)!;
  v.where = id;
  delete v.out;
  delete p.map.afloat;
  p.map.x = b.x;
  p.map.y = b.y;
  p.map.path = [];
  return [`You tie the ${v.name} up at your dock.`];
}

/** Fishing from the boat: deeper water, better catches. */
export function fishFromBoat(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const q = Math.round(Math.max(0, (0.6 + p.skills.fishing.level / 20) * (0.5 + rng.next()) * state.village.resources.fish) * 10) / 10;
  trainSkill(p, "fishing", 1.8, state.time, 45);
  trainSkill(p, "sailing", 0.6, state.time, 25);
  if (q < 0.2) return ["Not a single bite."];
  p.inventory.fish = Math.round(((p.inventory.fish ?? 0) + q) * 10) / 10;
  return [`You caught ${q} kg of fish over the side.`];
}

export function onWater(state: GameState): boolean {
  const p = state.player;
  return !!p?.map && p.map.afloat !== undefined && terrainAt(state.island, p.map.x, p.map.y) !== "beach";
}

export function vesselName(v: Vessel): string {
  return `${v.name} (${VESSELS[v.kind].name.toLowerCase()})`;
}
