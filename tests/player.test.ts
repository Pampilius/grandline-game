import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { toDate } from "../src/core/time";
import { ATTRIBUTE_IDS } from "../src/data/skills";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { availableActions, perform, travel } from "../src/systems/player/actions";
import { aptitudeCost, ATTRIBUTE_POINTS, choosePersonality, type CreationChoices, createPlayer, validateChoices } from "../src/systems/player/creation";
import { injure } from "../src/systems/player/health";
import { advancePlayer } from "../src/systems/player/time";
import { attributeCap, difficultyFactor, trainSkill } from "../src/systems/player/progress";
import { buy, buyPrice, sell } from "../src/systems/player/shop";

function choices(over: Partial<CreationChoices> = {}): CreationChoices {
  return {
    name: "Tester",
    background: "fisher",
    attributes: { strength: 6, agility: 5, toughness: 5, endurance: 6, perception: 5, intelligence: 4, charisma: 4 },
    aptitudes: { labouring: "good", fishing: "great" },
    traits: ["hardy", "clumsy"],
    ...over,
  };
}

function newGame(seed: number, over: Partial<CreationChoices> = {}): { s: GameState; rng: Rng } {
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, choices(over), rng);
  return { s, rng };
}

describe("character creation", () => {
  it("spends the point budget correctly", () => {
    const c = choices();
    expect(Object.values(c.attributes).reduce((a, b) => a + b, 0)).toBe(ATTRIBUTE_POINTS);
    expect(aptitudeCost("poor")).toBe(-1);
    expect(aptitudeCost("prodigy")).toBe(3);
    const s = generateGame(defaultOptions(1));
    expect(validateChoices(c, s)).toEqual([]);
    expect(validateChoices({ ...c, name: " " }, s).length).toBeGreaterThan(0);
    expect(validateChoices({ ...c, traits: ["hardy", "keenEyes"] }, s).length).toBeGreaterThan(0);
  });
  it("applies background, traits and hidden rolls", () => {
    const { s } = newGame(2);
    const p = s.player!;
    expect(p.skills.fishing.level).toBe(15);
    expect(p.skills.fishing.aptitude).toBe("great");
    expect(p.attributes.toughness.level).toBe(5 + 5 + 3); // base + points + Hardy
    expect(p.hidden.conquerorEvent).toBeGreaterThanOrEqual(0);
    expect(p.hidden.conquerorEvent).toBeLessThanOrEqual(4);
    expect(validateState(s)).toEqual([]);
  });
  it("personality follows the points you spend", () => {
    const rng = createRng(5);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 200; i++) {
      const p = choosePersonality(choices({ background: "merchant", attributes: { strength: 0, agility: 0, toughness: 0, endurance: 0, perception: 0, intelligence: 0, charisma: 15 }, aptitudes: { persuasion: "great", leadership: "great" } }), rng);
      counts[p] = (counts[p] ?? 0) + 1;
    }
    const social = (counts.commanding ?? 0) + (counts.gregarious ?? 0) + (counts.ambitious ?? 0);
    expect(social).toBeGreaterThan(150);
  });
});

describe("growth", () => {
  it("harder tasks teach more; easy ones almost nothing", () => {
    expect(difficultyFactor(40, 10)).toBe(2);
    expect(difficultyFactor(10, 50)).toBe(0.05);
  });
  it("a 14-year-old's attributes are capped", () => {
    const { s } = newGame(3);
    expect(attributeCap(s.player!, "strength", s.time)).toBe(35);
    expect(attributeCap(s.player!, "strength", s.time + 120 * 1440 * 2)).toBe(55);
  });
  it("skills grow with use and slow past the aptitude ceiling", () => {
    const { s } = newGame(4);
    const p = s.player!;
    for (let i = 0; i < 50; i++) trainSkill(p, "labouring", 3, s.time, 30);
    expect(p.skills.labouring.level).toBeGreaterThan(10);
    p.skills.cooking.level = 60; // fair aptitude ceiling
    const before = p.skills.cooking.xp;
    trainSkill(p, "cooking", 10, s.time, 80);
    expect(p.skills.cooking.xp - before).toBeLessThan(3);
  });
});

describe("shops", () => {
  it("buying costs more than selling earns (the spread)", () => {
    const { s } = newGame(5);
    const p = s.player!;
    p.money = 500;
    const unit = buyPrice(s, p, "bread");
    const r = buy(s, p, "market", "bread", 5);
    expect(r.ok).toBe(true);
    expect(p.inventory.bread).toBeGreaterThanOrEqual(5);
    const moneyAfterBuy = p.money;
    s.village.shopCash.generalStore = 10_000;
    const r2 = sell(s, p, "generalStore", "bread", 5);
    expect(r2.ok).toBe(true);
    expect(p.money - moneyAfterBuy).toBeLessThan(unit * 5);
  });
  it("shops can run out of cash", () => {
    const { s } = newGame(6);
    const p = s.player!;
    p.inventory.salt = 50;
    s.village.shopCash.generalStore = 5;
    expect(sell(s, p, "generalStore", "salt", 50).ok).toBe(false);
  });
});

describe("health", () => {
  it("bleeding out kills, and the death is recorded with a recap", () => {
    const { s, rng } = newGame(7);
    const p = s.player!;
    p.health.injuries.push({ id: 99, kind: "cut", part: "leftArm", severity: 3, daysLeft: 10, bleeding: 40, treated: false });
    const wait = availableActions(s).find((a) => a.id === "wait")!;
    for (let i = 0; i < 5 && !p.dead; i++) perform(s, rng, wait);
    expect(p.dead).not.toBeNull();
    expect(p.dead!.cause).toMatch(/bled/);
  });
  it("injuries heal over days", () => {
    const { s, rng } = newGame(8);
    const p = s.player!;
    injure(p, rng, "bruise");
    for (let h = 0; h < 8 * 24; h++) {
      advancePlayer(s, rng, 60, { kind: "rest", effort: 0.5 });
      p.needs.hunger = 80;
      p.needs.energy = 80;
    }
    expect(p.health.injuries.filter((i) => i.kind === "bruise").length).toBe(0);
  });
});

/** A simple scripted kid: eats with family, works the docks, sleeps. Checks the game is survivable. */
function botDay(s: GameState, rng: Rng): void {
  const p = s.player!;
  for (let step = 0; step < 40 && !p.dead; step++) {
    const d = toDate(s.time);
    const acts = availableActions(s);
    const get = (id: string) => acts.find((a) => a.id === id && !a.blocked);
    const workedToday = p.jobs.dockhand?.lastShiftDay === d.dayIndex && (p.jobs.dockhand?.shifts ?? 0) > 0;
    if (get("bandage") && p.health.injuries.some((i) => i.bleeding > 0)) { perform(s, rng, get("bandage")!); continue; }
    if (p.health.injuries.some((i) => i.severity >= 2 && !i.treated) && s.village.locations.includes("clinic") && p.money > 60 && d.hour >= 8 && d.hour < 18) {
      if (p.location !== "clinic") { travel(s, rng, "clinic"); continue; }
      const t = get("treat");
      if (t) { perform(s, rng, t); continue; }
    }
    const meal = get("family-meal");
    if (meal && p.needs.hunger < 85) { perform(s, rng, meal); continue; }
    if (p.needs.hunger < 40) {
      if (get("eat")) { perform(s, rng, get("eat")!); continue; }
      if (p.money >= 10) {
        if (p.location !== "market") { travel(s, rng, "market"); continue; }
        if (buy(s, p, "market", "bread", 2).ok) continue;
      }
    }
    if (d.hour >= 21 || d.hour < 4 || p.needs.energy < 25) {
      if (p.location !== "lanes") { travel(s, rng, "lanes"); continue; }
      const sl = get("sleep-home") ?? get("sleep-rough");
      if (sl) { perform(s, rng, sl); return; }
    }
    if (!p.jobs.dockhand) {
      if (p.location !== "harbour") { travel(s, rng, "harbour"); continue; }
      const h = get("hire-dockhand");
      if (h) { perform(s, rng, h); continue; }
    }
    if (!workedToday && d.hour >= 5 && d.hour < 7) {
      if (p.location !== "harbour") { travel(s, rng, "harbour"); continue; }
      const w = get("work-dockhand");
      if (w) { perform(s, rng, w); continue; }
    }
    if (workedToday && p.location !== "lanes") { travel(s, rng, "lanes"); continue; }
    perform(s, rng, acts.find((a) => a.id === "wait")!);
  }
}

describe("player soak", () => {
  it("a careful working kid survives 120 days, earns money and grows", () => {
    for (const seed of [11, 12, 13, 14]) {
      const { s, rng } = newGame(seed);
      const p = s.player!;
      const startMoney = p.money;
      const startStr = p.attributes.strength.level;
      for (let guard = 0; toDate(s.time).dayIndex < 120 && !p.dead && guard < 400; guard++) {
        botDay(s, rng);
        const day = toDate(s.time).dayIndex;
        const probs = validateState(s);
        if (probs.length) throw new Error(`seed ${seed} day ${day}: ${probs.join("; ")}`);
      }
      expect(p.dead, `seed ${seed}: ${p.dead?.cause} ${p.dead?.chain.join(" > ")}`).toBeNull();
      expect(p.stats.shiftsWorked, `seed ${seed} shifts`).toBeGreaterThan(90);
      expect(p.money, `seed ${seed} money`).toBeGreaterThan(startMoney + 300);
      expect(p.skills.labouring.level, `seed ${seed} labouring`).toBeGreaterThan(10);
      expect(p.attributes.strength.level, `seed ${seed} strength`).toBeGreaterThan(startStr);
      for (const a of ATTRIBUTE_IDS) expect(p.attributes[a].level).toBeLessThanOrEqual(36);
    }
  }, 120_000);
});

describe("saves with a player", () => {
  it("round-trips", () => {
    const { s } = newGame(15);
    expect(deserialize(serialize(s))).toEqual(s);
  });
  it("migrates a Milestone 1 (v2) save: no player yet", () => {
    const { s } = newGame(16);
    const v2 = JSON.parse(serialize(s));
    v2.saveVersion = 2;
    delete v2.player;
    delete v2.village.shopCash;
    delete v2.village.goods.bandages;
    const loaded = deserialize(JSON.stringify(v2));
    expect(loaded.player).toBeNull();
    expect(loaded.village.goods.bandages).toBeDefined();
  });
});
