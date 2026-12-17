// The board's day: contracts, events, adventurers, bandits, fences, the market, rankings.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { DAYS_PER_SEASON } from "../../core/time";
import { checkReady, contractsDaily } from "./contracts";
import { banditsDaily, beastLootSpawn, ensureRival, fenceDaily, outingsDaily, rankingsMonthly } from "./deeds";
import { eventsDaily } from "./events";
import { marketDaily } from "./market";

export function boardDay(state: GameState, rng: Rng, dayIndex: number, quiet = false): void {
  if (!state.board || quiet) return;
  contractsDaily(state, rng);
  outingsDaily(state, rng);
  banditsDaily(state, rng);
  fenceDaily(state, rng);
  if (state.player?.map) beastLootSpawn(state, rng);
  marketDaily(state, rng, dayIndex);
  if (state.player && !state.player.dead) {
    eventsDaily(state, rng);
    checkReady(state);
    if ((dayIndex + 1) % DAYS_PER_SEASON === 0) {
      ensureRival(state);
      rankingsMonthly(state);
    }
  } else if ((dayIndex + 1) % DAYS_PER_SEASON === 0) rankingsMonthly(state);
}
