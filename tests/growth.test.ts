// Milestone 6 — Growth: Sniper and proficiencies, loadouts, books, mentors, insight, talents,
// training and boosters, new area types.
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { act, fightOptions, startFight } from "../src/systems/combat/fight";
import { activeLoadout, addGear, equip, learnMove, raiseStyle, setLoadout } from "../src/systems/combat/gear";
import { finishFight } from "../src/systems/combat/outcomes";
import { makeGroup } from "../src/systems/island/groups";
import { createPlayer } from "../src/systems/player/creation";
import type { BackgroundId } from "../src/data/backgrounds";

export function game(seed: number, background: BackgroundId = "fisher"): { s: GameState; rng: Rng } {
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background,
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

describe("Sniper and proficiencies", () => {
  it("a hunter's kid starts with a bow and arrows; shooting uses ammo and starts from far away", () => {
    const { s, rng } = game(1, "hunter");
    const p = s.player!;
    expect(p.combat.ammo.arrows).toBe(12);
    const bow = p.combat.gear.find((g) => g.id === "shortBow")!;
    equip(p, bow.uid, "weapon");
    expect(activeLoadout(p)).toContain("aimedShot");
    const g = makeGroup(s, rng, "rabbit", { x: 0, y: 0 }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
    const f = startFight(p, g, "you", true);
    expect(f.range).toBe("far");
    const shot = fightOptions(s, f).find((o) => o.move === "aimedShot")!;
    expect(shot.blocked).toBeNull();
    act(s, rng, f, shot, 0);
    expect(p.combat.ammo.arrows).toBe(11);
    expect(p.combat.prof.bow).toBeGreaterThan(10);
  });
  it("no ammo, no shooting; arrows can be picked up after a win", () => {
    const { s, rng } = game(2);
    const p = s.player!;
    const bow = addGear(p.combat, "shortBow");
    equip(p, bow.uid, "weapon");
    p.combat.ammo = {};
    const g = makeGroup(s, rng, "crab", { x: 0, y: 0 }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
    const f = startFight(p, g, "you");
    expect(fightOptions(s, f).find((o) => o.move === "aimedShot")!.blocked).toMatch(/Out of arrows/);
    p.combat.ammo.arrows = 30;
    let guard = 0;
    while (!f.result && guard++ < 60) {
      const o = fightOptions(s, f).find((x) => !x.blocked && (x.move === "aimedShot" || x.move === "snapShot")) ?? fightOptions(s, f).find((x) => x.kind === "defend")!;
      act(s, rng, f, o, f.foes.findIndex((x) => !x.out));
    }
    const before = p.combat.ammo.arrows!;
    const used = f.ammoUsed?.arrows ?? 0;
    expect(used).toBeGreaterThan(0);
    const rep = finishFight(s, rng, f);
    if (f.result === "won" || f.result === "escaped") expect(p.combat.ammo.arrows!).toBeGreaterThanOrEqual(before);
    expect(rep.lines.length).toBeGreaterThan(0);
    expect(validateState(s)).toEqual([]);
  });
  it("loadout slots grow with style level; each style keeps its own set", () => {
    const { s } = game(3);
    const p = s.player!;
    p.combat.moves.bodyBlow = { mastery: 0, uses: 0 };
    setLoadout(p, "brawler", ["jab", "haymaker", "lowKick", "clinch", "bodyBlow"]);
    expect(p.combat.loadouts.brawler!.length).toBe(4);
    p.combat.styles.brawler.level = 9;
    p.combat.styles.brawler.xp = 1e6;
    raiseStyle(p, "brawler");
    setLoadout(p, "brawler", ["jab", "haymaker", "lowKick", "clinch", "bodyBlow"]);
    expect(p.combat.loadouts.brawler!.length).toBe(5);
    expect(p.combat.loadouts.swordsman).toContain("quickCut");
    expect(learnMove(p, "lowSweep")).toBe(true);
    expect(p.combat.loadouts.swordsman).toContain("lowSweep");
    expect(validateState(s)).toEqual([]);
  });
  it("migrates a Milestone 5 (v6) save", () => {
    const { s } = game(4);
    const v6 = JSON.parse(serialize(s));
    v6.saveVersion = 6;
    const c = v6.player.combat;
    c.loadout = ["quickCut", "thrust", "overheadCleave", "guardStance"];
    delete c.loadouts; delete c.prof; delete c.ammo; delete c.styles.sniper;
    const loaded = deserialize(JSON.stringify(v6));
    expect(loaded.player!.combat.styles.sniper.level).toBe(1);
    expect(loaded.player!.combat.loadouts.swordsman).toEqual(["quickCut", "thrust", "overheadCleave", "guardStance"]);
    expect(loaded.player!.combat.prof.knife).toBe(10);
    expect(validateState(loaded)).toEqual([]);
  });
});

import { addRetiredLegend } from "../src/systems/people/generate";
import { living } from "../src/systems/people/gossip";
import { readBlocker, readBook } from "../src/systems/growth/books";
import { fighterOf, insightChecks, lessonBlocker, lessonsFrom, startSpar, takeLesson } from "../src/systems/growth/mentors";
import { converse } from "../src/systems/people/conversation";
import { whereIs } from "../src/systems/people/schedule";

describe("books", () => {
  it("a primer teaches you to read; hard books wait until you can", () => {
    const { s, rng } = game(5);
    const p = s.player!;
    p.skills.literacy.level = 4;
    const primer = addGear(p.combat, "primer");
    const herbs = addGear(p.combat, "herbBook");
    expect(readBlocker(p, herbs)).toMatch(/Literacy 20/);
    const before = p.skills.literacy.level;
    for (let i = 0; i < 15; i++) readBook(s, rng, primer.uid);
    expect(p.skills.literacy.level).toBeGreaterThan(before + 3);
    expect(p.combat.counters.booksDone).toBe(1);
  });
  it("a move book teaches its move after enough hours, if your style is high enough", () => {
    const { s, rng } = game(6);
    const p = s.player!;
    p.skills.literacy.level = 40;
    p.attributes.intelligence.level = 40;
    const book = addGear(p.combat, "flurryBook");
    expect(readBlocker(p, book)).toMatch(/Too advanced/);
    p.combat.styles.swordsman.level = 20;
    const street = addGear(p.combat, "streetFighter");
    p.combat.styles.brawler.level = 10;
    for (let i = 0; i < 60 && !p.combat.moves.bodyBlow; i++) readBook(s, rng, street.uid);
    expect(p.combat.moves.bodyBlow).toBeDefined();
    expect(readBlocker(p, street)).toMatch(/already know/);
    expect(validateState(s)).toEqual([]);
  });
});

describe("mentors, spars and insight", () => {
  it("a guard teaches Swordsman to a friend, and moves after a few lessons", () => {
    const { s, rng } = game(7);
    const p = s.player!;
    const guard = living(s).find((n) => n.profession === "guard" && (fighterOf(n)?.level ?? 0) >= 6)!;
    expect(guard).toBeDefined();
    guard.player.met = true;
    guard.player.closeness = 30;
    const l = lessonsFrom(s, guard).find((x) => x.kind === "style")!;
    expect(l).toBeDefined();
    const xp0 = p.combat.styles.swordsman.xp;
    p.needs.energy = 90;
    expect(lessonBlocker(s, guard, l)).toBeNull();
    takeLesson(s, rng, guard, l);
    expect(p.combat.styles.swordsman.xp).toBeGreaterThan(xp0);
    expect(lessonBlocker(s, guard, l)).toMatch(/tomorrow/);
    guard.player.closeness = 2;
    guard.player.lastLessonDay = -1;
    expect(lessonBlocker(s, guard, l)).toMatch(/well enough/);
  });
  it("strangers won't teach; acquaintances want paying", () => {
    const { s } = game(8);
    const p = s.player!;
    const n = living(s).find((x) => lessonsFrom(s, x).length && !["proud", "traditional", "loner"].includes(x.personality) && Math.floor((0 - x.born) / 120) >= 20)!;
    const l = lessonsFrom(s, n)[0]!;
    expect(lessonBlocker(s, n, l)).toMatch(/well enough/);
    n.player.closeness = 10;
    p.money = 0;
    const why = lessonBlocker(s, n, l);
    expect(why === null || /want|seriously/.test(why)).toBe(true);
  });
  it("a friendly spar through conversation; watching moves can teach them", () => {
    const { s, rng } = game(9);
    const p = s.player!;
    const guard = living(s).find((n) => n.profession === "guard")!;
    guard.player.met = true;
    guard.player.closeness = 10;
    // Find them where they are, awake and not working.
    for (let h = 0; h < 48; h++) {
      const w = whereIs(s, guard);
      if (w && w.doing !== "sleeping" && w.doing !== "working" && w.doing !== "sick") { p.location = w.at; break; }
      s.time += 60;
    }
    p.needs.energy = 90;
    const out = converse(s, rng, guard.id, "spar");
    expect(out.lines.length).toBeGreaterThan(0);
    expect(p.fight?.spar?.why).toBe("friendly");
    p.fight = null;
    const f = startSpar(s, guard);
    f.seen = Array(8).fill("bodyBlow");
    p.attributes.perception.level = 30;
    insightChecks(p, f, rng);
    expect(p.combat.moves.bodyBlow).toBeUndefined(); // a Trained move: needs Brawler 10 first
    p.combat.styles.brawler.level = 10;
    let learned = false;
    for (let i = 0; i < 12 && !learned; i++) { insightChecks(p, f, rng); learned = !!p.combat.moves.bodyBlow; }
    expect(learned).toBe(true);
  });
  it("the retired legend is a master who can push you past your talent", () => {
    const { s, rng } = game(10);
    const p = s.player!;
    const legend = addRetiredLegend(s, s.people);
    expect(legend.legend).toBe(true);
    expect(fighterOf(legend)!.level).toBeGreaterThanOrEqual(40);
    legend.player.met = true;
    legend.player.closeness = 60;
    const l = lessonsFrom(s, legend).find((x) => x.kind === "style")!;
    for (let i = 0; i < 10; i++) { legend.player.lastLessonDay = -1; p.needs.energy = 90; takeLesson(s, rng, legend, l); }
    expect(p.combat.styles[l.kind === "style" ? l.style : "brawler"].bonusCap).toBe(10);
    expect(validateState(s)).toEqual([]);
  });
});

import { checkTalents, equipTalent, talent, talentSlots } from "../src/systems/growth/talents";
import { buyPrice, carryCapacity } from "../src/systems/player/shop";

describe("talents", () => {
  it("are earned by achievements, level up, and fill slots up to the limit", () => {
    const { s } = game(11);
    const p = s.player!;
    expect(checkTalents(s)).toEqual([]);
    p.combat.counters.punches = 300;
    expect(checkTalents(s)[0]).toMatch(/Iron Fists/);
    expect(talent(p, "ironFists")).toBe(1);
    p.combat.counters.punches = 1000;
    expect(checkTalents(s)[0]).toMatch(/level 2/);
    p.combat.counters.cuts = 150; p.combat.counters.rangedHits = 100; p.combat.counters.logHours = 40;
    checkTalents(s);
    expect(p.talents.equipped.length).toBe(talentSlots(s));
    expect(equipTalent(s, "logCarrier", true)).toMatch(/full/);
    equipTalent(s, "ironFists", false);
    const cap = carryCapacity(p);
    expect(equipTalent(s, "logCarrier", true)).toMatch(/in use/);
    expect(carryCapacity(p)).toBe(cap + 3);
    expect(validateState(s)).toEqual([]);
  });
  it("Second Wind works once a fight; Penny Pincher lowers prices", () => {
    const { s, rng } = game(12);
    const p = s.player!;
    p.combat.counters.hurtWins = 5;
    p.combat.counters.peakMoney = 300;
    const price = buyPrice(s, p, "bread");
    checkTalents(s);
    expect(buyPrice(s, p, "bread")).toBeLessThan(price);
    const g = makeGroup(s, rng, "wildDog", { x: 0, y: 0 }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
    const f = startFight(p, g, null);
    f.stamina = 5;
    const sw = fightOptions(s, f).find((o) => o.talent === "secondWind")!;
    expect(sw.blocked).toBeNull();
    act(s, rng, f, sw, 0);
    expect(f.stamina).toBeGreaterThan(20);
    expect(fightOptions(s, f).find((o) => o.talent === "secondWind")!.blocked).toMatch(/Used/);
  });
  it("migrates a v8 save (no talents)", () => {
    const { s } = game(13);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 8;
    delete raw.player.talents;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.player!.talents.equipped).toEqual([]);
    expect(validateState(loaded)).toEqual([]);
  });
});

import { activeBuffs, boostMult, buyBooster, useBooster } from "../src/systems/growth/boosters";
import { trainingMult, workout } from "../src/systems/growth/training";
import { availableActions, performRepeat } from "../src/systems/player/actions";
import { advancePlayer } from "../src/systems/player/time";
import { leaveVillage } from "../src/systems/island/travel";
import { mapActions } from "../src/systems/island/map";

describe("training and boosters", () => {
  it("boosters are bought, carried, used, and wear off (bitterroot leaves you sore)", () => {
    const { s, rng } = game(14);
    const p = s.player!;
    p.money = 100;
    expect(buyBooster(s, p, "bitterroot")).toMatch(/bought/);
    expect(p.boosters.bitterroot).toBe(1);
    useBooster(s, p, "bitterroot");
    expect(boostMult(p, s.time, "training")).toBeCloseTo(1.25);
    expect(activeBuffs(p, s.time).length).toBe(1);
    advancePlayer(s, rng, 7 * 60, { kind: "idle", effort: 0.8 });
    expect(boostMult(p, s.time, "training")).toBe(1);
    expect(p.body.sore).toBeGreaterThan(20);
    expect(validateState(s)).toEqual([]);
  });
  it("muscle needs protein; soreness makes training worse and riskier", () => {
    const { s, rng } = game(15);
    const p = s.player!;
    p.body.protein = 1;
    const fed = trainingMult(p, s.time, "strength");
    p.body.protein = 0;
    expect(trainingMult(p, s.time, "strength")).toBeLessThan(fed);
    expect(trainingMult(p, s.time, "perception")).toBe(1);
    p.body.sore = 0;
    for (let i = 0; i < 6; i++) workout(s, rng, { attrs: { strength: 1 }, ceiling: 40, hours: 1, strain: 1.6, risk: 0 });
    expect(p.body.sore).toBeGreaterThanOrEqual(60);
    let hurt = 0;
    for (let i = 0; i < 40; i++) { const n = p.health.injuries.length; workout(s, rng, { attrs: { strength: 1 }, ceiling: 40, hours: 1, strain: 1, risk: 0 }); if (p.health.injuries.length > n) hurt++; }
    expect(hurt).toBeGreaterThan(0);
  });
  it("drills teach a style only up to their ceiling", () => {
    const { s, rng } = game(16);
    const p = s.player!;
    const xp0 = p.combat.styles.brawler.xp;
    workout(s, rng, { style: { style: "brawler", xp: 4, upTo: 8 }, ceiling: 15, hours: 1, strain: 0, risk: 0 });
    const gain = p.combat.styles.brawler.xp - xp0;
    p.combat.styles.brawler.level = 9;
    const xp1 = p.combat.styles.brawler.xp;
    workout(s, rng, { style: { style: "brawler", xp: 4, upTo: 8 }, ceiling: 15, hours: 1, strain: 0, risk: 0 });
    expect(p.combat.styles.brawler.xp - xp1).toBeLessThan(gain * 0.1);
  });
  it("a routine repeats until you're hungry or tired, then stops by itself", () => {
    const { s, rng } = game(17, "fisher");
    const p = s.player!;
    p.location = "lanes";
    p.needs = { hunger: 40, energy: 95, stress: 10 };
    const out = performRepeat(s, rng, "pushups", 6);
    expect(out.done).toBeGreaterThanOrEqual(1);
    expect(out.done).toBeLessThan(6);
    expect(out.messages[0]).toMatch(/Done/);
  });
  it("the wilds have their own training: sand, cliffs, the sea", () => {
    const { s } = game(18);
    const p = s.player!;
    p.location = "harbour";
    leaveVillage(s);
    const is = s.island;
    let found = false;
    for (let y = 0; y < is.h && !found; y++) for (let x = 0; x < is.w && !found; x++) {
      if (is.tiles[y * is.w + x] !== "c") continue;
      p.map!.x = x; p.map!.y = y;
      const acts = mapActions(s);
      const climb = acts.find((a) => a.id === "cliffClimb");
      if (climb) { found = true; expect(climb.blocked).toMatch(/Climbing 15/); expect(acts.find((a) => a.id === "boulders")!.blocked).toMatch(/Strength 25/); }
    }
    expect(found).toBe(true);
    void availableActions;
  });
});

import { advance } from "../src/systems/simulation";
import { CREATURES, type CreatureDef } from "../src/data/creatures";
import { FAUNA } from "../src/data/fauna";
import { makeContract } from "../src/systems/board/contracts";
import { terrainAt } from "../src/systems/island/generate";
import { spawnGroups } from "../src/systems/island/groups";

describe("Mountain Highland and Desert Steppe", () => {
  it("each has its own island, sites, creatures and contracts", () => {
    for (const area of ["mountainHighland", "desertSteppe"] as const) {
      const s = generateGame({ ...defaultOptions(3), area });
      const rng = createRng(s.rngState);
      const tiles = new Set(s.island.tiles.split(""));
      if (area === "mountainHighland") { for (const c of ["t", "p", "k"]) expect(tiles.has(c)).toBe(true); expect(s.island.sites.some((x) => x.kind === "waterfall" || x.kind === "quarry")).toBe(true); }
      else { for (const c of ["o", "y", "u"]) expect(tiles.has(c)).toBe(true); expect(s.island.sites.some((x) => x.kind === "forgottenWell")).toBe(true); }
      expect(tiles.has("f")).toBe(false);
      s.player = createPlayer(s, { name: "T", background: "fisher", attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 }, aptitudes: {}, traits: ["hardy", "clumsy"] }, rng);
      for (let i = 0; i < 40; i++) spawnGroups(s, rng, 2);
      expect(s.island.groups.length).toBeGreaterThan(2);
      for (const g of s.island.groups) {
        const def = CREATURES[g.creature] as CreatureDef;
        expect(!def.areas || def.areas.includes(area), `${g.creature} on ${area}`).toBe(true);
      }
      for (let i = 0; i < 20; i++) {
        const c = makeContract(s, rng, "hunt");
        if (c?.creature) expect([...FAUNA[area].nuisance.map((x) => x[0]), FAUNA[area].big]).toContain(c.creature);
      }
      expect(validateState(s)).toEqual([]);
    }
  });
  it("the desert dries you out; water and waterskins save you", () => {
    const s = generateGame({ ...defaultOptions(4), area: "desertSteppe" });
    const rng = createRng(s.rngState);
    s.player = createPlayer(s, { name: "T", background: "fisher", attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 }, aptitudes: {}, traits: ["hardy", "clumsy"] }, rng);
    const p = s.player;
    addGear(p.combat, "waterskin");
    leaveVillage(s);
    expect(p.body.skin).toBe(2);
    const is = s.island;
    for (let k = 0; k < is.w * is.h; k++) if (is.tiles[k] === "u") { p.map!.x = k % is.w; p.map!.y = Math.floor(k / is.w); break; }
    expect(terrainAt(is, p.map!.x, p.map!.y)).toBe("dunes");
    s.time += 600 - (s.time % 1440) + 1440; // 10:00 the next day
    advancePlayer(s, rng, 6 * 60, { kind: "work", effort: 1 });
    expect(p.body.water).toBeLessThan(70);
    const drink = mapActions(s).find((a) => a.id === "skin")!;
    expect(drink.blocked).toBeNull();
  });
  it("their economies hold up for half a year", () => {
    for (const area of ["mountainHighland", "desertSteppe"] as const) {
      const s = generateGame({ ...defaultOptions(7), area });
      const rng = createRng(s.rngState);
      let food = 0;
      for (let d = 0; d < 180; d++) { advance(s, rng, 1440); food += s.village.needSatisfaction.food.poor; }
      expect(validateState(s)).toEqual([]);
      expect(food / 180, area).toBeGreaterThan(0.45);
      expect(s.village.prosperity).toBeGreaterThan(20);
    }
  }, 120_000);
});
