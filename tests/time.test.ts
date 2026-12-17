import { describe, expect, it } from "vitest";
import { DAYS_PER_YEAR, MINUTES_PER_DAY, phaseOfHour, seasonOfDay, tideState, toDate, TIDE_PERIOD_MIN } from "../src/core/time";

describe("calendar", () => {
  it("has 4 seasons of 30 days", () => {
    expect(DAYS_PER_YEAR).toBe(120);
    expect(seasonOfDay(0)).toBe("Spring");
    expect(seasonOfDay(30)).toBe("Summer");
    expect(seasonOfDay(89)).toBe("Autumn");
    expect(seasonOfDay(119)).toBe("Winter");
    expect(seasonOfDay(120)).toBe("Spring");
  });
  it("wraps negative days (pre-history) correctly", () => {
    expect(seasonOfDay(-1)).toBe("Winter");
    expect(seasonOfDay(-30)).toBe("Winter");
    expect(seasonOfDay(-45)).toBe("Autumn");
  });
  it("converts minutes to dates", () => {
    const d = toDate(MINUTES_PER_DAY * 121 + 13 * 60 + 5);
    expect(d).toMatchObject({ year: 2, season: "Spring", dayOfSeason: 2, hour: 13, minute: 5, phase: "Afternoon" });
  });
  it("maps hours to day phases", () => {
    expect(phaseOfHour(5)).toBe("Dawn");
    expect(phaseOfHour(8)).toBe("Morning");
    expect(phaseOfHour(18)).toBe("Evening");
    expect(phaseOfHour(23)).toBe("Night");
    expect(phaseOfHour(0)).toBe("Night");
    expect(phaseOfHour(3)).toBe("Deep Night");
  });
});

describe("tides", () => {
  it("cycles through all four states each period", () => {
    const seen = new Set<string>();
    for (let m = 0; m < TIDE_PERIOD_MIN; m += 10) seen.add(tideState(m, 123));
    expect([...seen].sort()).toEqual(["Falling", "High", "Low", "Rising"]);
  });
});
