// Milestone 7: building (design 10).
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY } from "../src/core/time";
import { bandOf } from "../src/data/terrain";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { leaveVillage, enterVillage } from "../src/systems/island/travel";
import { terrainAt } from "../src/systems/island/generate";
import { mapActions } from "../src/systems/island/map";
import {
  baseHere, buildingDaily, buildOptions, cartMaterials, cartQuote, deliver, hireHelp, repair, shelterAt, startFitting, startStructure,
  storeGear, storeGoods, work, workBlocker,
} from "../src/systems/building/base";
import { addGear } from "../src/systems/combat/gear";
import { resolveStory } from "../src/systems/board/events";

function game(seed: number): { s: GameState; rng: Rng } {
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "fisher",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

/** Stand on a tile of a band (woods by default), not too far from the village. */
function goTo(s: GameState, band: string, minDist = 3, maxDist = 30): void {
  if (!s.player!.map) leaveVillage(s);
  const is = s.island;
  for (let k = 0; k < is.w * is.h; k++) {
    const x = k % is.w, y = Math.floor(k / is.w);
    const d = Math.hypot(x - is.vx, y - is.vy);
    if (bandOf(terrainAt(is, x, y)) === band && d >= minDist && d <= maxDist && !s.player!.building.bases.some((b) => b.x === x && b.y === y)) { s.player!.map!.x = x; s.player!.map!.y = y; return; }
  }
  throw new Error(`no ${band} tile`);
}

function finishWork(s: GameState, rng: Rng): void {
  const b = baseHere(s)!;
  let n = 0;
  while (b.project && n++ < 400) {
    s.player!.needs = { hunger: 90, energy: 90, stress: 10 };
    s.player!.inventory.tools = 5;
    const why = workBlocker(s, b);
    if (why) throw new Error(why);
    work(s, rng, b);
  }
}

function leanTo(s: GameState, rng: Rng): void {
  startStructure(s, "leanTo");
  baseHere(s)!.project!.have = { firewood: 3, hides: 2, rope: 1 };
  finishWork(s, rng);
}

function skilled(s: GameState): void {
  const p = s.player!;
  for (const k of ["construction", "carpentry", "climbing", "camping", "stealth", "trapping", "farming"] as const) p.skills[k].level = 55;
  p.inventory.tools = 5;
}

describe("building", () => {
  it("a cache: dig it, hide things in it", () => {
    const { s, rng } = game(1);
    goTo(s, "edge");
    expect(buildOptions(s).find((o) => o.target === "cache")!.blocked).toBeNull();
    startStructure(s, "cache");
    s.player!.inventory.tools = 1;
    finishWork(s, rng);
    const b = baseHere(s)!;
    expect(b.structure).toBe("cache");
    const knife = s.player!.combat.gear[0]!;
    expect(storeGear(s, b, knife.uid, false)).toMatch(/away/);
    expect(validateState(s)).toEqual([]);
  });
  it("the ladder: lean-to, then a treehouse in place (it needs the skills and the trees)", () => {
    const { s, rng } = game(2);
    const p = s.player!;
    goTo(s, "edge");
    expect(buildOptions(s).find((o) => o.target === "leanTo")!.blocked).toMatch(/Camping 10/);
    skilled(s);
    startStructure(s, "leanTo");
    p.inventory.firewood = 3; p.inventory.hides = 2; p.inventory.rope = 1;
    expect(deliver(s, baseHere(s)!)).toMatch(/everything/);
    finishWork(s, rng);
    expect(baseHere(s)!.structure).toBe("leanTo");
    expect(mapActions(s).some((a) => a.id === "sleepBase")).toBe(true);
    const up = buildOptions(s).find((o) => o.target === "treehouse")!;
    expect(up.blocked).toBeNull();
    startStructure(s, "treehouse");
    expect(workBlocker(s, baseHere(s)!)).toMatch(/needs/);
    p.inventory.timber = 8; p.inventory.rope = 4; p.inventory.iron = 1;
    deliver(s, baseHere(s)!);
    finishWork(s, rng);
    const b = baseHere(s)!;
    expect(b.structure).toBe("treehouse");
    expect(p.building.built).toContain("treehouse");
    expect(startFitting(s, b, "palisade")).toMatch(/up a tree/);
    expect(startFitting(s, b, "bed")).toMatch(/plan/);
    expect(shelterAt(s)).toBeGreaterThan(0.5);
    expect(s.board.deeds.some((d) => d.what.includes("treehouse"))).toBe(true);
    expect(validateState(s)).toEqual([]);
  });
  it("materials can be carted out from the village, and a carpenter hired", () => {
    const { s, rng } = game(3);
    const p = s.player!;
    skilled(s);
    p.building.built.push("leanTo", "treehouse");
    goTo(s, "farmland", 4);
    leanTo(s, rng);
    expect(startStructure(s, "hut")).toMatch(/mark out/);
    const b = baseHere(s)!;
    enterVillage(s);
    p.location = "carpenter";
    p.money = 5000;
    for (const g of ["timber", "rope", "iron", "hemp"] as const) s.village.goods[g].stock = 200;
    const q = cartQuote(s, b);
    expect(q.blocked).toBeNull();
    expect(cartMaterials(s, b.id)).toMatch(/cart/);
    expect(p.money).toBe(5000 - q.cost);
    expect(b.project!.have.timber).toBe(25);
    expect(hireHelp(s, b.id, 5)).toMatch(/A carpenter will/);
    const before = b.project!.done;
    for (let i = 0; i < 5; i++) buildingDaily(s, rng);
    expect(b.project!.done).toBeGreaterThan(before + 20);
  });
  it("wear, repairs, thieves and hungry animals", () => {
    const { s, rng } = game(4);
    const p = s.player!;
    skilled(s);
    goTo(s, "edge");
    startStructure(s, "leanTo");
    p.inventory.firewood = 3; p.inventory.hides = 2; p.inventory.rope = 1;
    deliver(s, baseHere(s)!);
    finishWork(s, rng);
    const b = baseHere(s)!;
    for (let i = 0; i < 30; i++) buildingDaily(s, rng);
    expect(b.condition).toBeLessThan(95);
    p.inventory.timber = 2;
    repair(s, b);
    expect(b.condition).toBeGreaterThan(70);
    // Lots of valuables, everyone knows: something will go missing.
    b.known = true;
    p.inventory.meat = 10;
    storeGoods(s, b, "meat", 10);
    for (let i = 0; i < 5; i++) { const it = addGear(p.combat, "signetRing"); storeGear(s, b, it.uid, false); }
    for (let i = 0; i < 300 && !b.news.length; i++) { b.condition = 90; buildingDaily(s, rng); }
    expect(b.news.length).toBeGreaterThan(0);
    expect(validateState(s)).toEqual([]);
  });
  it("a house on village land gets a notice; ignore it and it comes down", () => {
    const { s, rng } = game(5);
    const p = s.player!;
    skilled(s);
    p.building.built.push("leanTo", "treehouse");
    goTo(s, "farmland", 3, 8);
    leanTo(s, rng);
    startStructure(s, "hut");
    const b = baseHere(s)!;
    b.project!.have = { timber: 25, rope: 6, iron: 4, hemp: 6 };
    finishWork(s, rng);
    expect(b.structure).toBe("hut");
    b.known = true;
    for (let i = 0; i < 400 && b.notice === null; i++) buildingDaily(s, rng);
    expect(b.notice).not.toBeNull();
    const ev = s.board.events.find((e) => e.key.startsWith("landNotice:"))!;
    resolveStory(s, rng, ev.id, "ignore");
    for (let i = 0; i < 8; i++) { s.time += MINUTES_PER_DAY; buildingDaily(s, rng); }
    expect(b.structure).toBe("leanTo");
    expect(b.news.join(" ")).toMatch(/tore down/);
  });
  it("saves from before building load", () => {
    const { s } = game(6);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 12;
    delete raw.player.building;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.player!.building.bases).toEqual([]);
    expect(validateState(loaded)).toEqual([]);
  });
});
