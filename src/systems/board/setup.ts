// Creating the board for a new village (and for older saves).
import { createRng } from "../../core/rng";
import type { GameState } from "../../core/state";
import type { BoardState } from "./types";

/** Random events placed on days of the first year (design 12 §3). */
export const RANDOM_EVENTS = ["famousVisitor", "shipwreck", "fever", "strangeTrader", "wanderingSmith", "oldSailor"] as const;

export function emptyBoard(): BoardState {
  return {
    contracts: [], nextId: 1, lost: [], deeds: [], rankings: [], kills: {}, rival: null, events: [], done: [], schedule: {},
    visitors: [], lots: [], auction: null, listings: [], orders: [],
  };
}

export function initBoard(state: GameState, startDay = 0): BoardState {
  const b = emptyBoard();
  const rng = createRng((state.seed ^ 0xb0a2d) >>> 0);
  // Random scheduled events across the first year, at least a week apart.
  const used: number[] = [];
  for (const key of RANDOM_EVENTS) {
    for (let i = 0; i < 20; i++) {
      const day = startDay + rng.int(14, 110);
      if (used.every((d) => Math.abs(d - day) >= 7)) { used.push(day); b.schedule[String(day)] = key; break; }
    }
  }
  return b;
}
