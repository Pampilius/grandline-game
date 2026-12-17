import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { validateState } from "../src/core/state";
import { LOCATIONS } from "../src/data/locations";
import { totalWorkers } from "../src/systems/economy";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";

describe("village generator", () => {
  it("is deterministic: same seed, same village", () => {
    expect(serialize(generateGame(defaultOptions(42)))).toBe(serialize(generateGame(defaultOptions(42))));
  });
  it("gives different villages for different seeds", () => {
    expect(generateGame(defaultOptions(1)).village.name + generateGame(defaultOptions(1)).village.population)
      .not.toBe(generateGame(defaultOptions(2)).village.name + generateGame(defaultOptions(2)).village.population);
  });
  it("produces a healthy starting state for many seeds", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = generateGame(defaultOptions(seed));
      expect(validateState(s), `seed ${seed}`).toEqual([]);
      expect(s.village.level).toBeGreaterThanOrEqual(1);
      expect(s.village.level).toBeLessThanOrEqual(3);
      expect(totalWorkers(s.village)).toBeLessThan(s.village.population);
      for (const core of ["square", "tavern", "harbour", "mayorsHall"] as const) expect(s.village.locations).toContain(core);
      // every location the village has is valid data
      for (const l of s.village.locations) expect(LOCATIONS[l]).toBeDefined();
    }
  });
  it("respects feature choices and raises the level for included features", () => {
    const s = generateGame({ ...defaultOptions(7), level: 1, features: { school: "include", marinePost: "exclude" } });
    expect(s.village.features.school).toBe(true);
    expect(s.village.features.marinePost).toBe(false);
    expect(s.village.level).toBeGreaterThanOrEqual(2);
    expect(s.village.locations).toContain("school");
    expect(s.village.locations).not.toContain("marinePost");
    expect(s.village.workers.teacher ?? 0).toBeGreaterThan(0);
  });
  it("builds all three area types", () => {
    for (const area of ["coastalForest", "mountainHighland", "desertSteppe"] as const) {
      const s = generateGame({ ...defaultOptions(1), area });
      expect(s.village.area).toBe(area);
      expect(validateState(s)).toEqual([]);
    }
  });
});

describe("save", () => {
  it("round-trips a village", () => {
    const s = generateGame(defaultOptions(5));
    expect(deserialize(serialize(s))).toEqual(s);
  });
  it("refuses v0.0.1 skeleton saves with a clear message", () => {
    expect(() => deserialize(JSON.stringify({ saveVersion: 1, day: 3 }))).toThrow(/v0.0.1/);
  });
  it("rejects garbage", () => {
    expect(() => deserialize("not json")).toThrow(/not valid JSON/);
    expect(() => deserialize("{}")).toThrow(/doesn't look like/);
  });
});

describe("simulation", () => {
  it("advancing time runs days and keeps the clock exact", () => {
    const s = generateGame(defaultOptions(3));
    const rng = createRng(s.rngState);
    const t0 = s.time;
    const days = advance(s, rng, 3 * 1440 + 30);
    expect(days).toBe(3);
    expect(s.time).toBe(t0 + 3 * 1440 + 30);
  });
  it("a trader ship arrives within the first 30 days", () => {
    const s = generateGame(defaultOptions(9));
    const rng = createRng(s.rngState);
    let arrived = false;
    for (let d = 0; d < 30 && !arrived; d++) {
      advance(s, rng, 1440);
      if (s.world.trader) arrived = true;
    }
    expect(arrived).toBe(true);
    expect(s.log.some((l) => l.kind === "trade")).toBe(true);
  });
});
