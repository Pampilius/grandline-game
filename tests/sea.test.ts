// Milestone 8: vessels, crew, provisions, setting sail, and the other ways to sea (design 15).
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY, toDate } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import {
  addVessel, buyFromShed, buyProvisions, crewBlocker, crewCount, hireHand, provisionsNeeded, refreshShed, sailBlocker, sailChecks, seaDaily,
  setSail, signOn, signOnTrader, stowAway, traderOptions, orderShip, payBalance, buyOffer,
} from "../src/systems/sea/ships";
import { nearestWater } from "../src/systems/sea/rowing";
import { cartToHull, claimDerelict, debugDerelict, debugDock, hireWright, hullReady, hullWorkBlocker, keelBlocker, layKeel, resolveSalvagers, shipwrightDaily, workOnHull } from "../src/systems/sea/shipwright";
import { resolveStory } from "../src/systems/board/events";
import { debugPirates, heistDaily, joinPirates, scout, stealBlocker, stealShip, takeShip, targetsHere } from "../src/systems/sea/heist";
import { act, fightOptions } from "../src/systems/combat/fight";
import { finishFight } from "../src/systems/combat/outcomes";
import { findPath, leaveVillage, setDestination } from "../src/systems/island/travel";
import { islandTick, mapActions, performMapAction } from "../src/systems/island/map";
import { terrainAt } from "../src/systems/island/generate";
import { createTrader } from "../src/systems/traders";
import { living } from "../src/systems/people/gossip";
import { ageOf } from "../src/systems/people/generate";
import { converse, talkOptions } from "../src/systems/people/conversation";
import { advancePlayer } from "../src/systems/player/time";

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

describe("the sea", () => {
  it("the boat shed sells boats; mooring fees pile up and the harbourmaster holds her", () => {
    const { s, rng } = game(1);
    const p = s.player!;
    refreshShed(s, rng);
    expect(s.sea.shed.some((o) => o.kind === "rowboat" && !o.used)).toBe(true);
    const i = s.sea.shed.findIndex((o) => o.kind === "rowboat");
    p.location = "boatShed";
    expect(buyFromShed(s, rng, i, "Wren")).toMatch(/can't afford|Go to/);
    p.money = 5000;
    expect(buyFromShed(s, rng, i, "Wren")).toMatch(/Wren/);
    const v = s.sea.vessels[0]!;
    expect(v.where).toBe("harbour");
    expect(sailBlocker(s, v)).toMatch(/rowboat/i);
    for (let d = 0; d < 25; d++) { s.time += MINUTES_PER_DAY; seaDaily(s, rng); }
    expect(v.owed).toBeGreaterThan(0);
    expect(v.impounded).toBe(true);
    expect(validateState(s)).toEqual([]);
  });
  it("friends sign on only if they'd go to sea; hired hands want a ship and pay up front", () => {
    const { s } = game(2);
    const ppl = living(s).filter((n) => !n.role && !n.gone);
    const eager = ppl.find((n) => n.willingness === "eager")!;
    const never = ppl.find((n) => n.willingness === "never" || n.willingness === "unwilling")!;
    eager.player.closeness = 60; never.player.closeness = 80;
    eager.player.met = true; never.player.met = true;
    if (eager.personality === "cautious") eager.player.closeness = 75;
    expect(crewBlocker(s, never, "friend")).toMatch(/never/i);
    expect(crewBlocker(s, eager, "friend")).toBeNull();
    expect(signOn(s, eager, "friend")).toMatch(/"/);
    expect(crewCount(s)).toBe(2);
    const d = toDate(s.time).dayIndex;
    const other = ppl.find((n) => n !== eager && n.willingness !== "never" && n.willingness !== "unwilling" && ageOf(n, d) >= 18 && ageOf(n, d) <= 50)!;
    other.player.closeness = 10;
    expect(crewBlocker(s, other, "hired")).toMatch(/ship/);
    // Through conversation, too.
    expect(talkOptions(s, other).some((o) => o.kind === "crewHire")).toBe(false);
  });
  it("setting sail needs a crew, provisions, Sailing and weather; leaving ends Phase 1", () => {
    const { s, rng } = game(3);
    const p = s.player!;
    p.location = "harbour";
    p.money = 20000;
    const v = addVessel(s, rng, "sloop", "bought", 100, 80, "Kestrel");
    expect(sailChecks(s, v).find((c) => /Crew/.test(c.label))!.ok).toBe(false);
    s.sea.provisions = 0;
    s.village.workers.sailor = Math.max(4, s.village.workers.sailor ?? 0);
    expect(hireHand(s)).toMatch(/deckhand/);
    expect(crewCount(s)).toBe(2);
    expect(sailBlocker(s, v)).toMatch(/provisions/i);
    expect(buyProvisions(s, provisionsNeeded(s, "sloop"))).toMatch(/aboard/);
    s.weather.kind = "Clear";
    p.skills.sailing.level = 18;
    expect(sailBlocker(s, v)).toBeNull();
    const lines = setSail(s, rng, v.id);
    expect(s.sea.departed).not.toBeNull();
    expect(s.sea.departed!.vessel!.name).toBe("Kestrel");
    expect(lines.join(" ")).toMatch(/Kestrel/);
    expect(validateState(s)).toEqual([]);
    const loaded = deserialize(serialize(s));
    expect(loaded.sea.departed!.how).toBe("sailed");
  });
  it("a badly built ship can founder", () => {
    let sank = 0, left = 0;
    for (let seed = 10; seed < 40; seed++) {
      const { s, rng } = game(seed);
      const p = s.player!;
      p.location = "harbour";
      const v = addVessel(s, rng, "sloop", "built", 70, 5, "Leaky");
      s.sea.hands = 1; s.sea.handsPaidUntil = 99; s.sea.provisions = 50; s.weather.kind = "Clear";
      p.skills.sailing.level = 15;
      setSail(s, rng, v.id);
      if (s.sea.departed) left++; else sank++;
      expect(validateState(s)).toEqual([]);
    }
    expect(sank).toBeGreaterThan(5);
    expect(left).toBeGreaterThan(0);
  });
  it("the trader: signing on and stowing away", () => {
    let sailor = 0, stow = 0, back = 0;
    for (let seed = 50; seed < 80; seed++) {
      const { s, rng } = game(seed);
      const p = s.player!;
      s.world.trader = createTrader(s, rng);
      p.location = "harbour";
      at(s, 14);
      if (seed % 2) {
        p.skills.sailing.level = 40;
        p.startAge = 16;
        if (traderOptions(s).find((o) => o.id === "signOn")!.blocked) continue;
        signOnTrader(s, rng);
        if (s.sea.departed?.how === "sailor") sailor++;
      } else {
        expect(traderOptions(s).find((o) => o.id === "stowAway")!.blocked).toMatch(/dark/);
        at(s, 23);
        stowAway(s, rng);
        if (s.sea.departed?.how === "stowaway") stow++; else back++;
      }
      expect(validateState(s)).toEqual([]);
    }
    expect(sailor).toBeGreaterThan(0);
    expect(stow).toBeGreaterThan(0);
    expect(back).toBeGreaterThan(0);
  });
  it("boats and a crew over 120 days: storms, mooring, wages; the game holds together", () => {
    for (const seed of [90, 91, 92]) {
      const { s, rng } = game(seed, { boatShed: "include" });
      const p = s.player!;
      p.money = 3000;
      addVessel(s, rng, "rowboat", "bought", 100, 70);
      addVessel(s, rng, "sloop", "used", 50, 50);
      for (const n of living(s).filter((x) => !x.role && (x.willingness === "eager" || x.willingness === "open")).slice(0, 3)) { n.player.closeness = 75; signOn(s, n, "friend"); }
      p.location = "harbour";
      s.village.workers.sailor = Math.max(4, s.village.workers.sailor ?? 0);
      hireHand(s);
      for (let d = 0; d < 120 && !p.dead; d++) {
        p.needs.hunger = 80; p.needs.energy = 80; p.needs.stress = 10;
        advancePlayer(s, rng, 1440, { kind: "rest", effort: 0.3 });
        s.people.events = [];
        s.board.events = [];
        const probs = validateState(s);
        if (probs.length) throw new Error(`seed ${seed} day ${d}: ${probs.join("; ")}`);
      }
      expect(s.sea.hands).toBe(0); // nobody paid them
    }
  }, 120_000);
  it("crew through conversation, and saves from before the sea load", () => {
    const { s, rng } = game(4);
    const d0 = toDate(s.time).dayIndex;
    const n = living(s).find((x) => !x.role && (x.willingness === "eager" || x.willingness === "open") && x.personality !== "cautious" && ageOf(x, d0) >= 16 && ageOf(x, d0) <= 50)!;
    n.player.met = true; n.player.closeness = 60;
    const opt = talkOptions(s, n).find((o) => o.kind === "crew");
    expect(opt).toBeDefined();
    const out = converse(s, rng, n.id, "crew");
    if (!opt!.blocked && !out.lines.some((l) => l.who === "note")) expect(s.sea.crew.length).toBe(1);
    else expect(signOn(s, n, "friend")).toMatch(/"/);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 15;
    delete raw.sea;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.sea.vessels).toEqual([]);
    expect(validateState(loaded)).toEqual([]);
  });
});

describe("buying ships and rowing", () => {
  it("the shipyard sells small ships; orders through a trader arrive, or don't", () => {
    const { s, rng } = game(20, { shipyard: "include" });
    const p = s.player!;
    refreshShed(s, rng);
    const i = s.sea.shed.findIndex((o) => o.kind === "ship" && !o.used);
    expect(i).toBeGreaterThanOrEqual(0);
    p.location = "boatShed";
    p.money = 100000;
    expect(buyFromShed(s, rng, i)).toMatch(/shipyard/);
    p.location = "shipyard";
    expect(buyFromShed(s, rng, i, "Albatross")).toMatch(/Albatross/);
    let honest = 0, crooked = 0;
    for (let seed = 100; seed < 140; seed++) {
      const g = game(seed);
      const q = g.s.player!;
      q.location = "harbour";
      q.money = 20000;
      g.s.world.trader = createTrader(g.s, g.rng);
      expect(orderShip(g.s, g.rng, "ship")).toMatch(/Captain/);
      const owed = g.s.sea.commission!.price - g.s.sea.commission!.paid;
      for (let d = 0; d < 200 && g.s.sea.commission && g.s.sea.commission.waitingUntil === null; d++) {
        g.s.world.trader = d % 12 < 3 ? (g.s.world.trader ?? createTrader(g.s, g.rng)) : null;
        g.s.time += MINUTES_PER_DAY;
        seaDaily(g.s, g.rng);
      }
      if (g.s.sea.commission?.waitingUntil !== null && g.s.sea.commission) {
        q.money = owed + 10;
        expect(payBalance(g.s, g.rng)).toMatch(/yours/);
        honest++;
        expect(g.s.sea.vessels[0]!.origin).toBe("commissioned");
      } else crooked++;
      expect(validateState(g.s)).toEqual([]);
    }
    expect(honest).toBeGreaterThan(20);
    expect(crooked).toBeGreaterThan(0);
  });
  it("used ships come up for sale at the docks", () => {
    const { s, rng } = game(21);
    const p = s.player!;
    for (let d = 0; d < 400 && !s.sea.offer; d++) { s.time += MINUTES_PER_DAY; seaDaily(s, rng); }
    expect(s.sea.offer).not.toBeNull();
    p.location = "harbour";
    p.money = 40000;
    expect(buyOffer(s, rng, "Old Faithful")).toMatch(/Old Faithful/);
    expect(s.sea.vessels[0]!.condition).toBeLessThan(60);
    expect(sailBlocker(s, s.sea.vessels[0]!)).toBeTruthy();
  });
  it("row out from the village, land on a beach, come back to the boat, row home", () => {
    for (const seed of [30, 31, 32, 33]) {
      const { s, rng } = game(seed);
      const p = s.player!;
      const v = addVessel(s, rng, "rowboat", "bought", 100, 70, "Wren");
      s.weather.kind = "Clear";
      leaveVillage(s);
      const launch = mapActions(s).find((a) => a.id === `launch-${v.id}`)!;
      expect(launch.blocked).toBeNull();
      performMapAction(s, rng, launch);
      expect(p.map!.afloat).toBe(v.id);
      // Find a beach a good way along the coast, reachable by water.
      const is = s.island;
      let target: { x: number; y: number } | null = null;
      for (let y = 0; y < is.h && !target; y++) for (let x = 0; x < is.w && !target; x++) {
        if (terrainAt(is, x, y) !== "beach" || Math.hypot(x - is.vx, y - is.vy) < 8) continue;
        if (findPath(s, p.map!, { x, y })) target = { x, y };
      }
      expect(target, `seed ${seed}: no beach reachable by water`).not.toBeNull();
      expect(setDestination(s, target!.x, target!.y)).toMatch(/away/);
      for (let i = 0; i < 300 && p.map!.path.length && !p.dead; i++) { p.needs.hunger = 80; p.needs.energy = 80; islandTick(s, rng, 30); p.fight = null; p.encounter = null; }
      expect(p.map!.afloat).toBeUndefined();
      expect(v.where).toBe("out");
      const board = mapActions(s).find((a) => a.id === `board-${v.id}`)!;
      expect(board).toBeDefined();
      s.island.groups = []; p.fight = null; p.encounter = null;
      performMapAction(s, rng, board);
      expect(p.map!.afloat).toBe(v.id);
      const w = nearestWater(s, is.vx, is.vy)!;
      setDestination(s, w.x, w.y);
      for (let i = 0; i < 300 && p.map!.path.length && !p.dead; i++) { p.needs.hunger = 80; p.needs.energy = 80; islandTick(s, rng, 30); p.fight = null; p.encounter = null; }
      const home = mapActions(s).find((a) => a.id === "rowHome")!;
      expect(home).toBeDefined();
      performMapAction(s, rng, home);
      expect(p.map).toBeNull();
      expect(v.where).toBe("harbour");
      expect(validateState(s)).toEqual([]);
    }
  });
  it("saves from before orders and offers load", () => {
    const { s } = game(22);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 16;
    delete raw.sea.commission; delete raw.sea.offer; delete raw.sea.traderHere;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.sea.commission).toBeNull();
    expect(validateState(loaded)).toEqual([]);
  });
});

describe("building and saving ships", () => {
  function atDock(s: GameState): void {
    const p = s.player!;
    debugDock(s);
    const b = p.building.bases.find((x) => x.structure === "dock")!;
    leaveVillage(s);
    p.map!.x = b.x; p.map!.y = b.y;
  }
  it("lay a keel, cart the materials, work, and launch a rowboat whose quality follows your skill", () => {
    const quality: number[] = [];
    for (const skill of [12, 45]) {
      const { s, rng } = game(40);
      const p = s.player!;
      atDock(s);
      p.skills.shipwright.level = skill;
      p.skills.carpentry.level = 30;
      expect(keelBlocker(s, "ship")).toBe(skill >= 40 ? "Needs Carpentry 40." : "Needs Shipwright 40.");
      expect(layKeel(s, rng, "rowboat", "Pip")).toMatch(/Pip/);
      expect(hullWorkBlocker(s)).toMatch(/Still needs/);
      // Cart from the carpenter's.
      const keep = { ...p.map! };
      p.location = "carpenter";
      p.money = 5000;
      for (const g of ["timber", "rope", "iron"] as const) s.village.goods[g].stock = Math.max(s.village.goods[g].stock, 50);
      expect(cartToHull(s)).toMatch(/Carts/);
      expect(hullReady(s.sea.hull!)).toBe(true);
      p.map = keep;
      s.weather.kind = "Clear";
      for (let i = 0; i < 200 && s.sea.hull; i++) {
        p.needs.energy = 90;
        p.inventory.tools = 3;
        expect(hullWorkBlocker(s)).toBeNull();
        workOnHull(s, rng);
      }
      expect(s.sea.hull).toBeNull();
      const v = s.sea.vessels.find((x) => x.name === "Pip")!;
      expect(v.origin).toBe("built");
      expect(typeof v.where).toBe("number");
      quality.push(v.quality);
      expect(validateState(s)).toEqual([]);
    }
    expect(quality[1]!).toBeGreaterThan(quality[0]! + 20);
  });
  it("a derelict on the shoals: find her, claim her, hire a shipwright, raise her", () => {
    const { s, rng } = game(41);
    const p = s.player!;
    expect(debugDerelict(s)).toMatch(/hull/);
    const d = s.sea.derelicts.find((x) => !x.old)!;
    const site = s.island.sites.find((x) => x.id === d.siteId)!;
    leaveVillage(s);
    p.map!.x = site.x; p.map!.y = site.y;
    const look = mapActions(s).find((a) => a.id === "derelictLook")!;
    expect(look).toBeDefined();
    look.run(s, rng);
    expect(d.found).toBe(true);
    s.village.workers.boatwright = Math.max(1, s.village.workers.boatwright ?? 0);
    expect(claimDerelict(s, rng, site.id, "Lazarus")).toMatch(/Lazarus/);
    p.location = "boatShed";
    p.money = 20000;
    for (const g of ["timber", "rope", "iron", "cloth", "tools"] as const) s.village.goods[g].stock = Math.max(s.village.goods[g].stock, 100);
    expect(cartToHull(s)).toMatch(/Carts/);
    expect(d.talkedOf).toBe(true);
    expect(hireWright(s, 20)).toMatch(/shipwright/);
    for (let day = 0; day < 120 && s.sea.hull; day++) {
      if (s.sea.wrightDays === 0) hireWright(s, 20);
      s.time += MINUTES_PER_DAY;
      shipwrightDaily(s, rng);
      const ev = s.board.events.find((e) => e.key === "salvagers");
      if (ev) { p.money += 200; resolveStory(s, rng, ev.id, "pay"); }
    }
    expect(s.sea.hull).toBeNull();
    const v = s.sea.vessels.find((x) => x.name === "Lazarus")!;
    expect(v.origin).toBe("derelict");
    expect(s.sea.derelicts.some((x) => x.id === d.id)).toBe(false);
    expect(validateState(s)).toEqual([]);
  });
  it("salvagers can take a hull out from under you", () => {
    const { s, rng } = game(42);
    debugDerelict(s);
    const d = s.sea.derelicts.find((x) => !x.old)!;
    d.found = true; d.talkedOf = true;
    s.player!.skills.shipwright.level = 30;
    claimDerelict(s, rng, d.siteId);
    expect(resolveSalvagers(s, rng, "go").join(" ")).toMatch(/take/);
    expect(s.sea.hull).toBeNull();
    expect(s.sea.derelicts.length).toBe(s.sea.derelicts.filter((x) => x.old).length);
    expect(validateState(s)).toEqual([]);
  });
  it("storms throw up derelicts now and then; old saves load with the old hull", () => {
    let found = 0;
    for (let seed = 200; seed < 220; seed++) {
      const { s, rng } = game(seed);
      s.weather.kind = "Storm";
      for (let d = 0; d < 60; d++) shipwrightDaily(s, rng);
      found += s.sea.derelicts.filter((x) => !x.old).length;
    }
    expect(found).toBeGreaterThan(0);
    const { s } = game(43);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 17;
    for (const k of ["hull", "derelicts", "nextDerelict", "wrightDays", "hullRumour"]) delete raw.sea[k];
    const loaded = deserialize(JSON.stringify(raw));
    expect(Array.isArray(loaded.sea.derelicts)).toBe(true);
    expect(validateState(loaded)).toEqual([]);
  });
});

describe("stealing, taking and joining", () => {
  function fightOut(s: GameState, rng: Rng, win: boolean): string[] {
    const p = s.player!;
    const f = p.fight!;
    if (win) for (const x of f.foes) { x.hp = 0; x.out = "ko"; }
    for (let t = 0; t < 80 && !f.result; t++) {
      const opts = fightOptions(s, f).filter((o) => !o.blocked);
      act(s, rng, f, (win ? opts.find((o) => o.kind === "move") : opts.find((o) => o.kind === "defend")) ?? opts[0]!, 0);
      if (!win) for (const x of p.health.injuries) void x;
    }
    return finishFight(s, rng, f).lines;
  }
  function crewOf(s: GameState, n: number): void {
    const d = toDate(s.time).dayIndex;
    for (const x of living(s).filter((y) => !y.role && (y.willingness === "eager" || y.willingness === "open") && y.personality !== "cautious" && ageOf(y, d) >= 16 && ageOf(y, d) <= 50).slice(0, n)) {
      x.player.closeness = 75; x.injured = 0; x.sick = 0;
      signOn(s, x, "friend");
    }
  }
  it("scouting and stealing the trader's ship at night: you leave on a stolen ship", () => {
    let stolen = 0, fought = 0;
    for (let seed = 300; seed < 330; seed++) {
      const { s, rng } = game(seed);
      const p = s.player!;
      s.world.trader = createTrader(s, rng);
      p.location = "harbour";
      at(s, 14);
      expect(stealBlocker(s, "trader")).toMatch(/night/);
      at(s, 23);
      expect(stealBlocker(s, "trader")).toMatch(/people/);
      crewOf(s, 4);
      p.skills.sailing.level = 30; p.skills.stealth.level = 40; p.attributes.agility.level = 30;
      at(s, 22);
      scout(s, rng, "trader");
      p.fight = null; s.sea.heist = null;
      at(s, 23);
      if (stealBlocker(s, "trader")) continue;
      const lines = stealShip(s, rng, "trader");
      if (s.sea.departed) { stolen++; expect(s.sea.departed.how).toBe("stolen"); expect(lines.join(" ")).toMatch(/Captain/); }
      else if (p.fight) { fought++; fightOut(s, rng, true); const dep = s.sea as { departed: { how: string } | null }; expect(dep.departed?.how).toBe("stolen"); }
      expect(validateState(s)).toEqual([]);
    }
    expect(stolen).toBeGreaterThan(3);
    expect(fought).toBeGreaterThan(0);
  });
  it("a failed theft from the trader ends in a fight, and losing it ends at the militia yard", () => {
    const { s, rng } = game(331);
    const p = s.player!;
    s.world.trader = createTrader(s, rng);
    p.location = "harbour";
    crewOf(s, 4);
    p.skills.sailing.level = 30; p.skills.stealth.level = 0; p.attributes.agility.level = 3;
    at(s, 23);
    let tries = 0;
    while (!p.fight && !s.sea.departed && tries++ < 20) stealShip(s, rng, "trader");
    if (p.fight) {
      for (const x of p.fight.foes) { x.att = 200; x.hp = 9999; x.maxHp = 9999; }
      const lines = fightOut(s, rng, false);
      if (!p.dead) expect(lines.join(" ") + JSON.stringify(s.crime.jail)).toMatch(/militia yard|until/);
    }
    expect(validateState(s)).toEqual([]);
  });
  it("pirates drop anchor, extort the village, recruit; you can join them or take their ship", () => {
    const { s, rng } = game(332);
    const p = s.player!;
    const coin = s.village.coin;
    for (let d = 0; d < 400 && !s.sea.anchored.some((a) => a.kind === "pirates"); d++) { s.time += MINUTES_PER_DAY; heistDaily(s, rng); }
    expect(s.sea.anchored.some((a) => a.kind === "pirates")).toBe(true);
    expect(s.village.coin).toBeLessThan(coin + 1);
    // Take her by force.
    debugPirates(s, rng);
    const a = s.sea.anchored.find((x) => x.crewName === "the Debug Pirates")!;
    p.location = "harbour";
    at(s, 23);
    p.needs.energy = 90;
    expect(takeShip(s, rng, `a${a.id}`)[0]).toMatch(/side/);
    expect(p.fight?.village).toBe("ship");
    const lines = fightOut(s, rng, true);
    expect(lines.join(" ")).toMatch(/yours/);
    const v = s.sea.vessels.find((x) => x.origin === "taken")!;
    expect(v.name).toBe("Debug Shark");
    expect(s.sea.departed).toBeNull();
    expect(validateState(s)).toEqual([]);
    // Joining a crew ends Phase 1.
    let joined = 0;
    for (let seed = 340; seed < 370; seed++) {
      const g = game(seed);
      debugPirates(g.s, g.rng);
      g.s.player!.location = "tavern";
      g.s.player!.attributes.toughness.level = 30;
      joinPirates(g.s, g.rng, g.s.sea.anchored[0]!.id);
      if (g.s.sea.departed?.how === "pirates") joined++;
    }
    expect(joined).toBeGreaterThan(3);
  });
  it("the smugglers' sloop at their cove; saves from before heists load", () => {
    const { s } = game(333);
    const p = s.player!;
    const cove = s.island.sites.find((x) => x.kind === "smugglerCove");
    if (cove) {
      cove.known = true;
      leaveVillage(s);
      p.map!.x = cove.x; p.map!.y = cove.y;
      at(s, 23);
      s.sea.smugglersNight = toDate(s.time).dayIndex;
      expect(targetsHere(s).some((t) => t.kind === "smugglers")).toBe(true);
      expect(mapActions(s).some((m) => m.id === "steal-smugglers")).toBe(true);
    }
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 18;
    for (const k of ["anchored", "nextAnchored", "scouted", "heist", "smugglersNight"]) delete raw.sea[k];
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.sea.anchored).toEqual([]);
    expect(validateState(loaded)).toEqual([]);
  });
});
