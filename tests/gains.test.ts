// What an action did (Zohaib, 2026-12-19): snapshots and their differences.
import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/rng";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { availableActions, perform } from "../src/systems/player/actions";
import { diffGains, gainsLine, snapshot } from "../src/systems/player/gains";

function game(seed: number) {
  const s = generateGame({ ...defaultOptions(seed), level: 3, features: {} });
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "orphan",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

describe("what an action did", () => {
  it("nothing done, nothing reported", () => {
    const { s } = game(1);
    expect(diffGains(s, snapshot(s))).toEqual([]);
    expect(gainsLine([])).toBe("");
  });
  it("training shows the skills and attributes it raised, with progress to the next level", () => {
    const { s, rng } = game(2);
    const p = s.player!;
    p.needs.energy = 100; p.needs.hunger = 100;
    let found = false;
    for (const loc of s.village.locations) {
      p.location = loc;
      const a = availableActions(s).find((x) => x.activity.kind === "train" && !x.blocked);
      if (!a) continue;
      const before = snapshot(s);
      perform(s, rng, a);
      const g = diffGains(s, before);
      const growth = g.filter((x) => x.kind === "skill" || x.kind === "attr");
      expect(growth.length, `${a.id} reported no growth: ${gainsLine(g)}`).toBeGreaterThan(0);
      for (const x of growth) {
        expect(x.delta).toBeGreaterThan(0);
        expect(x.progress).toBeGreaterThanOrEqual(0);
        expect(x.progress).toBeLessThan(1);
        expect(x.towards).toMatch(/level/);
      }
      expect(g.some((x) => x.label === "Energy" && x.delta < 0)).toBe(true);
      expect(gainsLine(g)).toMatch(/\+0\.\d\d/);
      found = true;
      break;
    }
    expect(found).toBe(true);
  });
  it("a shift shows the pay and the shift worked", () => {
    const { s, rng } = game(3);
    const p = s.player!;
    for (let h = 0; h < 48; h++) {
      for (const loc of s.village.locations) {
        p.location = loc;
        const hire = availableActions(s).find((x) => x.id.startsWith("hire-") && !x.blocked);
        if (hire && !Object.keys(p.jobs).length) perform(s, rng, hire);
        const work = availableActions(s).find((x) => x.id.startsWith("work-") && !x.blocked);
        if (work) {
          p.needs.energy = 100; p.needs.hunger = 100;
          const before = snapshot(s);
          perform(s, rng, work);
          const g = diffGains(s, before);
          expect(g.some((x) => x.kind === "money" && x.delta > 0)).toBe(true);
          expect(g.some((x) => x.kind === "job" && x.amount === "+1 shift")).toBe(true);
          return;
        }
      }
      s.time += 60;
    }
    throw new Error("never found a shift to work");
  });
});
