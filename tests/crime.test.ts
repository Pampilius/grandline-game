// Milestone 7: crime, suspicion and jail (design 14).
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY, toDate } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { arrest, commitCrime, crimeDaily, crimeOptions, fence, jailDay, judge, stolenGear, suspicionSigns } from "../src/systems/crime/crime";
import { newItem } from "../src/systems/board/deeds";
import { resolveStory } from "../src/systems/board/events";
import { availableActions, perform } from "../src/systems/player/actions";
import { peopleAt } from "../src/systems/people/schedule";

function game(seed: number, feats: Record<string, "include" | "exclude"> = {}): { s: GameState; rng: Rng } {
  const s = generateGame({ ...defaultOptions(seed), level: 3, features: feats });
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "orphan",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

function at(s: GameState, hour: number): void {
  const d = toDate(s.time);
  s.time += ((hour - d.hour + 24) % 24) * 60 - d.minute;
}

function busy(s: GameState): void {
  for (let i = 0; i < 48; i++) {
    for (const loc of ["market", "square", "fishMarket", "tavern", "harbour"] as const) {
      if (peopleAt(s, loc).length >= 3) { s.player!.location = loc; return; }
    }
    s.time += 60;
  }
  throw new Error("nowhere busy");
}

describe("crime", () => {
  it("pickpocketing pays, and getting caught costs you", () => {
    const { s, rng } = game(1);
    const p = s.player!;
    busy(s);
    expect(crimeOptions(s).find((c) => c.id === "pickpocket")!.blocked).toBeNull();
    let gained = 0, caught = 0;
    for (let i = 0; i < 40 && !s.crime.jail; i++) {
      const before = p.money;
      const lines = commitCrime(s, rng, "pickpocket");
      gained += Math.max(0, p.money - before);
      if (lines.some((l) => /Thief|saw you/.test(l))) caught++;
    }
    expect(gained).toBeGreaterThan(0);
    expect(caught).toBeGreaterThan(0);
    expect(s.people.deeds.thief ?? 0).toBeGreaterThan(0);
    expect(s.crime.suspicion).toBeGreaterThan(10);
    expect(validateState(s)).toEqual([]);
  });
  it("burglary only at night; stolen things carry their owner's mark; the fence buys them", () => {
    const { s, rng } = game(2, { blackMarket: "include" });
    const p = s.player!;
    p.location = "lanes";
    at(s, 14);
    expect(crimeOptions(s).find((c) => c.id === "burglary")!.blocked).toMatch(/23:00/);
    at(s, 1);
    expect(crimeOptions(s).find((c) => c.id === "burglary")!.blocked).toBeNull();
    p.skills.lockpicking.level = 60; p.skills.stealth.level = 60;
    for (let i = 0; i < 30 && !stolenGear(s).length && !s.crime.jail; i++) commitCrime(s, rng, "burglary");
    const hot = stolenGear(s);
    if (hot.length) {
      p.location = "blackMarket";
      const before = p.money;
      expect(fence(s, rng, hot[0]!.uid)).toMatch(/fence/);
      expect(p.money).toBeGreaterThan(before);
    }
    expect(validateState(s)).toEqual([]);
  });
  it("arrests: punishment fits the crime and the judge; jail can be served, bailed or escaped", () => {
    const { s, rng } = game(3);
    const p = s.player!;
    const j = judge(s)!;
    expect(j).toBeDefined();
    j.personality = "compassionate";
    arrest(s, rng, "pickpocket", false, true);
    expect(s.crime.jail).toBeNull();
    j.personality = "ruthless";
    s.crime.record = [{ day: 0, crime: "burglary", punished: "x" }, { day: 0, crime: "burglary", punished: "x" }];
    arrest(s, rng, "burglary", true);
    expect(s.crime.jail).not.toBeNull();
    expect(p.location).toBe("militiaYard");
    // Serve it out.
    let n = 0;
    while (s.crime.jail && n++ < 60) jailDay(s, rng, "serve");
    expect(s.crime.jail).toBeNull();
    // Bail.
    s.crime.record = [];
    j.personality = "calm";
    arrest(s, rng, "mugging", false);
    if (s.crime.jail && s.crime.jail.bail) {
      p.money = 1000;
      jailDay(s, rng, "bail");
      expect(s.crime.jail).toBeNull();
    }
    // Escape makes you wanted.
    arrest(s, rng, "burglary", true);
    p.skills.lockpicking.level = 90; p.skills.stealth.level = 90;
    for (let i = 0; i < 30 && s.crime.jail; i++) jailDay(s, rng, "escape");
    expect(s.crime.wanted === "escape" || s.crime.jail === null).toBe(true);
    expect(validateState(s)).toEqual([]);
  });
  it("suspicion shows as signs; the militia question, search and arrest", () => {
    const { s, rng } = game(4);
    const p = s.player!;
    s.crime.suspicion = 50;
    expect(suspicionSigns(s)).toContain("Watched");
    for (let i = 0; i < 40 && !s.board.events.some((e) => e.key === "militia:question"); i++) { s.time += MINUTES_PER_DAY; crimeDaily(s, rng); s.crime.suspicion = 50; }
    const q = s.board.events.find((e) => e.key === "militia:question")!;
    expect(q).toBeDefined();
    resolveStory(s, rng, q.id, "lie");
    // A search with something stolen on you: arrest.
    s.board.events = [];
    s.crime.suspicion = 90;
    const it = newItem(s, "signetRing", 1, "someone's ring", 0);
    it.stolen = true;
    p.combat.gear.push(it);
    for (let i = 0; i < 40 && !s.board.events.some((e) => e.key === "militia:search"); i++) { s.time += MINUTES_PER_DAY; crimeDaily(s, rng); s.crime.suspicion = 90; s.crime.wanted = null; }
    const sr = s.board.events.find((e) => e.key === "militia:search")!;
    const out = resolveStory(s, rng, sr.id, "ok");
    expect(out.join(" ")).toMatch(/militia yard/);
    expect(stolenGear(s).length).toBe(0);
  });
  it("crime actions show up in the village, and an unpaid bank debt makes you wanted", () => {
    const { s, rng } = game(5, { bank: "include" });
    const p = s.player!;
    busy(s);
    const a = availableActions(s).find((x) => x.id === "crime-pickpocket")!;
    expect(a).toBeDefined();
    perform(s, rng, a);
    s.money.lawCase = true;
    crimeDaily(s, rng);
    expect(s.crime.wanted).toBe("debt");
    void p;
  });
  it("a thieving kid for 60 days: the game holds together", () => {
    for (const seed of [7, 8]) {
      const { s, rng } = game(seed, { blackMarket: "include" });
      const p = s.player!;
      let crimes = 0, jailed = 0;
      for (let step = 0; step < 3000 && toDate(s.time).dayIndex < 60; step++) {
        if (p.dead) break;
        if (s.crime.jail) { jailed++; jailDay(s, rng, rng.pick(["serve", "serve", "escape", "talk"] as const)); continue; }
        while (s.board.events.length) { const e = s.board.events[0]!; resolveStory(s, rng, e.id, e.choices[rng.int(0, e.choices.length - 1)]!.id); }
        s.people.events = [];
        p.needs.hunger = Math.max(p.needs.hunger, 60);
        if (p.needs.energy < 25) { perform(s, rng, availableActions(s).find((a) => a.id === "sleep" || a.id.startsWith("sleep")) ?? availableActions(s)[0]!); continue; }
        const acts = availableActions(s).filter((a) => !a.blocked);
        const crime = acts.filter((a) => a.id.startsWith("crime-"));
        if (crime.length && rng.chance(0.5)) { perform(s, rng, rng.pick(crime)); crimes++; }
        else {
          const go = (["market", "square", "lanes", "warehouses", "graveyard", "backAlleys", "blackMarket", "tavern"] as const).filter((l) => s.village.locations.includes(l));
          p.location = rng.pick(go);
          perform(s, rng, acts.find((a) => a.id === "wait") ?? acts[0]!);
        }
        const probs = validateState(s);
        if (probs.length) throw new Error(`seed ${seed} step ${step}: ${probs.join("; ")}`);
      }
      expect(crimes).toBeGreaterThan(5);
      expect(s.crime.record.length + jailed).toBeGreaterThan(0);
    }
  }, 120_000);
  it("saves from before crime load", () => {
    const { s } = game(6);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 14;
    delete raw.crime;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.crime.suspicion).toBe(0);
    expect(validateState(loaded)).toEqual([]);
  });
});
