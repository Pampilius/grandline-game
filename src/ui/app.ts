import { CREATURES } from "../data/creatures";
// App controller: owns the running game, the clock loop and screen switching.
import { createRng, type Rng } from "../core/rng";
import { clearBrowserSave, deserialize, loadFromBrowser, saveToBrowser, serialize } from "../core/save";
import type { GameState } from "../core/state";
import { dayIndexOf, toDate } from "../core/time";
import { advance } from "../systems/simulation";
import { perform, performRepeat, travel, type Action, type ActionOutcome } from "../systems/player/actions";
import type { LocationId } from "../data/locations";
import { advancePlayer } from "../systems/player/time";
import { islandTick } from "../systems/island/map";
import { converse, type ConverseOutcome, type TalkKind } from "../systems/people/conversation";
import type { GoodId } from "../data/goods";
import { showError, toast } from "./dom";

export type Speed = 0 | 1 | 2 | 3;
/** Game minutes per 100 ms tick at each speed. */
/** Game minutes per real tick (a tick is 100 ms): slow 5 min/s, normal 20 min/s, fast 100 min/s. */
const MINUTES_PER_TICK: Record<Speed, number> = { 0: 0, 1: 0.5, 2: 2, 3: 10 };
export const SPEED_LABELS: Record<Speed, string> = { 0: "Paused (Space)", 1: "Slow: 5 minutes a second (1)", 2: "Normal: 20 minutes a second (2)", 3: "Fast: 100 minutes a second (3)" };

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
    const p = this.state.player;
    let days: number;
    if (p && !p.dead && (p.fight || p.encounter || p.captive)) {
      // A fight, an encounter or captivity: the clock waits for you.
      this.setSpeed(0);
      return;
    }
    if (p && !p.dead && p.map) {
      const day0 = Math.floor(this.state.time / 1440);
      const walking = p.map.path.length > 0;
      const seenBefore = new Set(this.state.island.groups.filter((g) => g.seen).map((g) => g.id));
      const weatherBefore = this.state.weather.kind;
      const r = islandTick(this.state, this.rng, minutes);
      days = Math.floor(this.state.time / 1440) - day0;
      if (r.messages.length) this.mapMessages.push(...r.messages.filter(Boolean));
      // Out on the island the clock stops by itself when something worth a look happens (Milestone 9).
      if (!r.interrupt && this.speed !== 0 && p.map) {
        const why: string[] = [];
        const spotted = this.state.island.groups.filter((g) => g.seen && !seenBefore.has(g.id));
        if (spotted.length) why.push(`You spot something: ${spotted.map((g) => `${g.hp.length} ${g.hp.length > 1 ? CREATURES[g.creature].plural : CREATURES[g.creature].name.toLowerCase()}`).join(", ")}.`);
        if (walking && !p.map.path.length) why.push("You get there.");
        const hour = toDate(this.state.time).hour;
        if (beforeHour < 19 && hour >= 19) why.push("The light is going. It'll be dark within the hour.");
        if (this.state.weather.kind !== weatherBefore && (this.state.weather.kind === "Storm" || this.state.weather.kind === "Rain")) why.push(this.state.weather.kind === "Storm" ? "A storm is coming in." : "It starts to rain.");
        if (why.length) {
          this.mapMessages.push(...why);
          this.setSpeed(0);
          this.persist();
          this.screen?.render();
          return;
        }
      }
      if (this.mapMessages.length > 12) this.mapMessages.splice(0, this.mapMessages.length - 12);
      if (r.interrupt) {
        this.setSpeed(0);
        if (r.interrupt === "collapse" || r.interrupt === "dead") this.afterInterrupt(r.interrupt, r.messages[r.messages.length - 1] ?? null);
        this.persist();
        this.screen?.render();
        return;
      }
    } else if (p && !p.dead) {
      const r = advancePlayer(this.state, this.rng, minutes, { kind: "idle", effort: 0.8 });
      days = r.days;
      if (r.interrupted) this.afterInterrupt(r.interrupted, r.message);
    } else {
      days = advance(this.state, this.rng, minutes);
    }
    this.state.rngState = this.rng.getState();
    if (days > 0) this.persist();
    this.screen?.onTick?.(days, toDate(this.state.time).hour !== beforeHour);
  }

  /** Debug: skip time for the village only. Your character is frozen and doesn't age, eat or heal. */
  debugSkip(minutes: number): void {
    if (!this.state || !this.rng) return;
    const days = advance(this.state, this.rng, minutes);
    this.state.rngState = this.rng.getState();
    this.persist();
    this.screen?.onTick?.(days, true);
  }

  /** Do a player action (blocks the clock while it runs), then redraw everything. */
  doAction(action: Action): ActionOutcome | null {
    return this.run(() => perform(this.state!, this.rng!, action));
  }

  doRepeat(actionId: string, times: number): ActionOutcome | null {
    return this.run(() => performRepeat(this.state!, this.rng!, actionId, times));
  }

  talk(npcId: number, kind: TalkKind, arg?: number | GoodId | "coin"): ConverseOutcome | null {
    if (!this.state || !this.rng) return null;
    try {
      const out = converse(this.state, this.rng, npcId, kind, arg);
      this.state.rngState = this.rng.getState();
      if (out.advance?.interrupted) this.afterInterrupt(out.advance.interrupted, out.advance.message);
      this.persist();
      this.screen?.render();
      return out;
    } catch (e) {
      this.setSpeed(0);
      showError(e);
      return null;
    }
  }

  goTo(loc: LocationId): ActionOutcome | null {
    return this.run(() => travel(this.state!, this.rng!, loc));
  }

  /** Messages from time passing on the island (shown on the map). */
  mapMessages: string[] = [];

  /** Run a game change that may take time or start a fight; persist and redraw. */
  doIt(fn: () => string[] | void): string[] {
    if (!this.state || !this.rng) return [];
    try {
      const out = fn() ?? [];
      this.state.rngState = this.rng.getState();
      if (this.state.player?.dead) this.setSpeed(0);
      this.persist();
      this.screen?.render();
      return out;
    } catch (e) {
      this.setSpeed(0);
      showError(e);
      return [];
    }
  }

  /** Run a quick player change (buying, selling) and redraw. */
  change(fn: () => void): void {
    if (!this.state) return;
    try {
      fn();
      this.persist();
      this.screen?.render();
    } catch (e) {
      showError(e);
    }
  }

  private run(fn: () => ActionOutcome): ActionOutcome | null {
    if (!this.state || !this.rng) return null;
    try {
      const out = fn();
      this.state.rngState = this.rng.getState();
      if (out.advance.interrupted) this.afterInterrupt(out.advance.interrupted, out.advance.message);
      this.persist();
      this.screen?.render();
      return out;
    } catch (e) {
      this.setSpeed(0);
      showError(e);
      return null;
    }
  }

  private afterInterrupt(kind: "dead" | "collapse", message: string | null): void {
    this.setSpeed(0);
    if (kind === "collapse") toast(message ?? "You collapsed.");
    this.persist();
    this.screen?.render();
  }

  private carry = 0;

  private tick(): void {
    try {
      this.carry += MINUTES_PER_TICK[this.speed];
      if (this.carry < 1) return;
      const m = Math.floor(this.carry);
      this.carry -= m;
      this.advanceBy(m);
    } catch (e) {
      this.setSpeed(0);
      showError(e);
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  /** Save to the browser. Never saves a dead character, so "load last save" goes back to before the death. */
  persist(): void {
    if (this.state?.player?.dead) return;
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
