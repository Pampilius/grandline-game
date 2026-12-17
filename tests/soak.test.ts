import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/rng";
import { validateState } from "../src/core/state";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";

// The economy must stay sane for 3 in-game years (360 days) across many villages.
describe("economy soak test", () => {
  it("stays healthy for 3 years across 16 seeds", () => {
    for (let seed = 100; seed < 116; seed++) {
      const s = generateGame(defaultOptions(seed));
      const rng = createRng(s.rngState);
      let foodSum = 0;
      let foodMin = 1;
      for (let d = 0; d < 360; d++) {
        advance(s, rng, 1440);
        const problems = validateState(s);
        if (problems.length) throw new Error(`seed ${seed}, day ${d}: ${problems.join("; ")}`);
        foodSum += s.village.needSatisfaction.food.poor;
        foodMin = Math.min(foodMin, s.village.needSatisfaction.food.poor);
      }
      // Hard, but not a famine simulator: the poor eat most of what they need on average,
      // and never drop to nothing.
      expect(foodSum / 360, `seed ${seed} avg poor food`).toBeGreaterThan(0.6);
      expect(foodMin, `seed ${seed} min poor food`).toBeGreaterThan(0.2);
      expect(s.village.prosperity, `seed ${seed} prosperity`).toBeGreaterThan(20);
      expect(s.village.coin, `seed ${seed} coin`).toBeGreaterThan(0);
    }
  }, 120_000);
});
