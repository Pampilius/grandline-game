import { type GameState, SAVE_VERSION, validateState } from "./state";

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
