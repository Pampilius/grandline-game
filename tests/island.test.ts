import type { AreaTypeId } from "../src/data/areaTypes";
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { toDate } from "../src/core/time";
import { MOVES, type MoveDef } from "../src/data/moves";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { act, fightOptions, startFight } from "../src/systems/combat/fight";
import { activeLoadout, addGear, checkDiscoveries, count, equip, raiseStyle } from "../src/systems/combat/gear";
import { captiveDay, finishFight } from "../src/systems/combat/outcomes";
import { isKnown, terrainAt } from "../src/systems/island/generate";
import { makeGroup } from "../src/systems/island/groups";
import { islandTick, mapActions, performMapAction, resolveEncounter } from "../src/systems/island/map";
import { buyMap, enterVillage, findPath, leaveVillage, setDestination } from "../src/systems/island/travel";
import { createPlayer } from "../src/systems/player/creation";
import { healthFraction, maxPartHp } from "../src/systems/player/health";
import { BODY_PARTS } from "../src/systems/player/types";

function game(seed: number, area: AreaTypeId = "coastalForest"): { s: GameState; rng: Rng } {
  const s = generateGame({ ...defaultOptions(seed), area });
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "fisher",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

describe("island generation", () => {
  it("is deterministic, has a village on land, sites on the right terrain, and a known start", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const a = generateGame(defaultOptions(seed));
      const b = generateGame(defaultOptions(seed));
      expect(a.island).toEqual(b.island);
      const is = a.island;
      expect(terrainAt(is, is.vx, is.vy)).toBe("village");
      expect(isKnown(is, is.vx, is.vy)).toBe(true);
      expect(is.sites.some((s) => s.kind === "banditCamp")).toBe(true);
      for (const s of is.sites) expect(["sea"]).not.toContain(terrainAt(is, s.x, s.y));
      const land = is.tiles.split("").filter((c) => c !== "~").length;
      expect(land).toBeGreaterThan(300);
      expect(validateState(a)).toEqual([]);
    }
  });
  it("paths avoid the sea and walking takes time", () => {
    const { s, rng } = game(2);
    leaveVillage(s);
    const target = s.island.sites.find((x) => x.kind === "banditCamp")!;
    const path = findPath(s, s.player!.map!, target)!;
    expect(path.length).toBeGreaterThan(5);
    for (const k of path) expect(terrainAt(s.island, k % s.island.w, Math.floor(k / s.island.w))).not.toBe("sea");
    setDestination(s, target.x, target.y);
    const t0 = s.time;
    const r = islandTick(s, rng, 60);
    expect(s.time - t0).toBeGreaterThan(0);
    expect(r.minutes).toBeGreaterThan(0);
  });
  it("maps reveal the island", () => {
    const { s, rng } = game(3);
    s.player!.money = 500;
    const before = s.island.known.split("").filter((c) => c === "1").length;
    buyMap(s, rng, "woodsMap");
    const after = s.island.known.split("").filter((c) => c === "1").length;
    expect(after).toBeGreaterThan(before + 20);
  });
});

describe("fights", () => {
  function fightTo(s: GameState, rng: Rng, id: "rabbit" | "wolf" | "bandit", single = false, opener: "you" | null = null) {
    leaveVillage(s);
    const g = makeGroup(s, rng, id, { x: 0, y: 0 }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
    if (single) { g.hp = g.hp.slice(0, 1); g.weapons = g.weapons.slice(0, 1); }
    s.island.groups.push(g);
    const f = startFight(s.player!, g, opener, id === "rabbit");
    s.player!.fight = f;
    while (!f.result) {
      const opts = fightOptions(s, f).filter((o) => !o.blocked);
      const pick = opts.find((o) => o.kind === "move" && !(MOVES[o.move!] as MoveDef).stance) ?? opts.find((o) => o.kind === (f.range === "close" ? "defend" : "closer"))!;
      act(s, rng, f, pick, f.foes.findIndex((x) => !x.out));
    }
    return { f, report: finishFight(s, rng, f) };
  }
  it("a kid beats a crab or rabbit sometimes, and almost never a wolf pack", () => {
    let wolfWins = 0, rabbitWins = 0;
    for (let i = 0; i < 20; i++) {
      const a = game(10 + i);
      if (fightTo(a.s, createRng(i), "wolf").f.result === "won") wolfWins++;
      const b = game(10 + i);
      if (fightTo(b.s, createRng(100 + i), "rabbit", false, "you").f.result === "won") rabbitWins++;
    }
    expect(wolfWins).toBeLessThanOrEqual(2);
    expect(rabbitWins).toBeGreaterThan(5);
  });
  it("winning gives style XP and loot; the state stays valid", () => {
    const { s } = game(5);
    const { f, report } = fightTo(s, createRng(7), "rabbit", false, "you");
    expect(s.player!.fight).toBeNull();
    if (f.result === "won") expect(report.lines.join(" ")).toMatch(/XP|meat/);
    expect(validateState(s)).toEqual([]);
  });
  it("losing to animals ends in rescue or death; losing to bandits in robbery or capture", () => {
    const outcomes = new Set<string>();
    for (let i = 0; i < 25; i++) {
      const a = game(40 + i);
      const r = fightTo(a.s, createRng(i), "wolf");
      if (r.f.result === "lost") outcomes.add(a.s.player!.dead ? "dead" : "saved");
      const b = game(80 + i);
      b.s.player!.money = 50;
      const r2 = fightTo(b.s, createRng(200 + i), "bandit");
      if (r2.f.result === "lost" && !b.s.player!.dead) {
        outcomes.add(b.s.player!.captive ? "captured" : "robbed");
        expect(b.s.player!.money).toBeLessThan(50);
      }
    }
    expect(outcomes.has("dead")).toBe(true);
    expect(outcomes.has("robbed") || outcomes.has("captured")).toBe(true);
  });
  it("captives can escape, work, or be ransomed", () => {
    const { s, rng } = game(6);
    leaveVillage(s);
    s.player!.captive = { by: "bandit", siteId: null, since: toDate(s.time).dayIndex, ransom: 10, escapes: 0, worked: 0 };
    for (let d = 0; d < 20 && s.player!.captive && !s.player!.dead; d++) captiveDay(s, rng, d % 2 ? "work" : "wait");
    expect(s.player!.captive === null || s.player!.dead !== null).toBe(true);
    expect(validateState(s)).toEqual([]);
  });
  it("styles level up with XP and practice unlocks moves", () => {
    const { s } = game(7);
    const p = s.player!;
    p.combat.styles.brawler.xp = 1000;
    expect(raiseStyle(p, "brawler")).toMatch(/level 2/);
    count(p, "grabs", 30);
    expect(checkDiscoveries(p)).toContain("Hip Throw");
    const c = addGear(p.combat, "cutlass");
    equip(p, c.uid, "weapon");
    expect(activeLoadout(p)).toContain("quickCut");
  });
});

function explore(seeds: number[], area: AreaTypeId, days: number): void {
    for (const seed of seeds) {
      const { s, rng } = game(seed, area);
      const p = s.player!;
      p.inventory.bandages = 5;
      leaveVillage(s);
      let deaths = 0;
      const causes: Record<string, number> = {};
      const patchUp = () => {
        // This test is about robustness, not survival: the bot gets patched up (as if by the clinic).
        p.health.injuries = [];
        p.health.blood = 100;
        for (const b of BODY_PARTS) p.health.parts[b] = maxPartHp(p, b, s.time);
      };
      for (let step = 0; step < 20000 && toDate(s.time).dayIndex < days; step++) {
        if (p.dead) { deaths++; causes[p.dead.cause.slice(0, 40)] = (causes[p.dead.cause.slice(0, 40)] ?? 0) + 1; p.dead = null; p.fight = null; p.encounter = null; p.captive = null; patchUp(); continue; }
        if (healthFraction(p, s.time) < 0.6 || p.health.blood < 60) patchUp();
        if (p.captive) { captiveDay(s, rng, step % 3 === 0 ? "escape" : "work"); continue; }
        if (p.encounter) { resolveEncounter(s, rng, rng.pick(["fight", "run", "pay", "talk"] as const)); continue; }
        if (p.fight) {
          const opts = fightOptions(s, p.fight).filter((o) => !o.blocked);
          act(s, rng, p.fight, rng.pick(opts), 0);
          if (p.fight.result) finishFight(s, rng, p.fight);
          continue;
        }
        if (!p.map) { leaveVillage(s); continue; }
        // Eat and sleep when needed; otherwise wander or do something.
        if (p.needs.hunger < 40 || p.body.water < 25) { p.inventory.bread = (p.inventory.bread ?? 0) + 2; enterVillage(s); p.needs.hunger = 90; p.body.water = 100; continue; }
        const acts = mapActions(s).filter((a) => !a.blocked);
        if (p.needs.energy < 25) {
          const camp = acts.find((a) => a.id === "camp" || a.id === "campDark");
          const sleep = acts.find((a) => a.id === "sleep");
          if (sleep) { performMapAction(s, rng, sleep); continue; }
          if (camp) { performMapAction(s, rng, camp); continue; }
        }
        if (!p.map.path.length && rng.chance(0.6)) {
          setDestination(s, rng.int(0, s.island.w - 1), rng.int(0, s.island.h - 1));
        } else if (!p.map.path.length) {
          const a = rng.pick(acts.filter((x) => x.id !== "enter"));
          if (a) performMapAction(s, rng, a);
        }
        islandTick(s, rng, 60);
        const probs = validateState(s);
        if (probs.length) throw new Error(`seed ${seed} step ${step}: ${probs.join("; ")}`);
      }
      console.log(`explorer ${area} ${seed}: day ${toDate(s.time).dayIndex}, deaths ${deaths}, fights ${p.combat.counters.wins ?? 0} wins, known tiles`, JSON.stringify(causes), s.island.known.split("").filter((c) => c === "1").length);
      expect(toDate(s.time).dayIndex).toBeGreaterThanOrEqual(days);
      expect(validateState(s)).toEqual([]);
      const known = s.island.known.split("").filter((c) => c === "1").length;
      expect(known).toBeGreaterThan(120);
      expect(() => deserialize(serialize(s))).not.toThrow();
    }
}

describe("explorer soak", () => {
  it("a kid roaming the island for 60 days never breaks the game", () => explore([21, 22, 23], "coastalForest", 60), 180_000);
  it("the mountain and the desert too", () => { explore([31, 32], "mountainHighland", 40); explore([41, 42], "desertSteppe", 40); }, 240_000);
});

describe("saves", () => {
  it("migrate a Milestone 3 (v4) save: island and fighting styles are added", () => {
    const { s } = game(9);
    const v4 = JSON.parse(serialize(s));
    v4.saveVersion = 4;
    delete v4.island;
    delete v4.player.combat;
    delete v4.player.map;
    delete v4.player.fight;
    delete v4.player.encounter;
    delete v4.player.captive;
    delete v4.player.camp;
    const loaded = deserialize(JSON.stringify(v4));
    expect(loaded.island.tiles.length).toBe(loaded.island.w * loaded.island.h);
    expect(loaded.player!.combat.styles.brawler.level).toBe(1);
    expect(validateState(loaded)).toEqual([]);
  });
});

describe("island sizes (Milestone 9)", () => {
  it("islands come small, medium and large; bigger ones hold more to find", () => {
    const sizes = new Map<string, number[]>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = generateGame({ ...defaultOptions(seed), level: (1 + (seed % 3)) as 1 | 2 | 3 });
      const k = `${s.island.w}x${s.island.h}`;
      sizes.set(k, [...(sizes.get(k) ?? []), s.island.sites.length]);
      expect(s.island.w).toBeGreaterThanOrEqual(52);
      const land = s.island.tiles.split("").filter((c) => c !== "~").length;
      expect(land).toBeGreaterThan(s.island.w * s.island.h * 0.25);
    }
    expect(sizes.size).toBe(3);
    const avg = (k: string) => { const a = sizes.get(k)!; return a.reduce((x, y) => x + y, 0) / a.length; };
    expect(avg("80x56")).toBeGreaterThan(avg("52x36"));
  });
});
