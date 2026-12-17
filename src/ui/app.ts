// App controller: owns the running game, the clock loop and screen switching.
import { createRng, type Rng } from "../core/rng";
import { clearBrowserSave, deserialize, loadFromBrowser, saveToBrowser, serialize } from "../core/save";
import type { GameState } from "../core/state";
import { dayIndexOf, toDate } from "../core/time";
import { advance } from "../systems/simulation";
import { showError, toast } from "./dom";

export type Speed = 0 | 1 | 2 | 3;
/** Game minutes per 100 ms tick at each speed. */
const MINUTES_PER_TICK: Record<Speed, number> = { 0: 0, 1: 2, 2: 10, 3: 60 };
export const SPEED_LABELS: Record<Speed, string> = { 0: "Paused", 1: "Slow", 2: "Normal", 3: "Fast" };

export interface Screen {
  /** Full redraw. */
  render(): void;
  /** Called after time advances; `daysPassed` > 0 when a day boundary was crossed. */
  onTick?(daysPassed: number, hourChanged: boolean): void;
}

class App {
  state: GameState | null = null;
  rng: Rng | null = null;
  speed: Speed = 0;
  private timer: number | null = null;
  private screen: Screen | null = null;

  start(s: GameState): void {
    this.state = s;
    this.rng = createRng(s.rngState);
    this.speed = 0;
    this.persist();
  }

  show(screen: Screen): void {
    this.screen = screen;
    screen.render();
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    if (speed === 0) {
      this.stopTimer();
      this.persist();
    } else if (this.timer === null) {
      this.timer = window.setInterval(() => this.tick(), 100);
    }
  }

  /** Advance by a fixed number of minutes (buttons and debug), then redraw. */
  advanceBy(minutes: number): void {
    if (!this.state || !this.rng) return;
    const beforeHour = toDate(this.state.time).hour;
    const days = advance(this.state, this.rng, minutes);
    this.state.rngState = this.rng.getState();
    if (days > 0) this.persist();
    this.screen?.onTick?.(days, toDate(this.state.time).hour !== beforeHour);
  }

  private tick(): void {
    try {
      this.advanceBy(MINUTES_PER_TICK[this.speed]);
    } catch (e) {
      this.setSpeed(0);
      showError(e);
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  persist(): void {
    if (this.state && this.rng) {
      this.state.rngState = this.rng.getState();
      saveToBrowser(this.state);
    }
  }

  loadSaved(): { ok: boolean; error: string | null } {
    const { state, error } = loadFromBrowser();
    if (state) {
      this.start(state);
      return { ok: true, error: null };
    }
    return { ok: false, error };
  }

  quitToTitle(deleteSave: boolean): void {
    this.setSpeed(0);
    if (deleteSave) clearBrowserSave();
    this.state = null;
    this.rng = null;
  }

  exportSave(): void {
    if (!this.state) return;
    this.persist();
    const blob = new Blob([serialize(this.state)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const day = dayIndexOf(this.state.time) + 1;
    a.download = `grandline-${this.state.village.name}-day${day}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Save exported.");
  }

  importSave(onLoaded: () => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        this.start(deserialize(await file.text()));
        onLoaded();
      } catch (e) {
        showError(e);
      }
    };
    input.click();
  }
}

export const app = new App();
