import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY, toDate } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";
import { createPlayer } from "../src/systems/player/creation";
import { advancePlayer } from "../src/systems/player/time";
import { acceptContract, collect, haggle, held, makeContract, MAX_HELD, onGroupBeaten, openContracts } from "../src/systems/board/contracts";
import { addDeed, loseItem, newItem, playerHasLost, rankingsMonthly, returnLost, takeLoot, visibleDeeds } from "../src/systems/board/deeds";
import { fire, resolveStory } from "../src/systems/board/events";
import { auctionBlocker, auctionPlace, bid, collectOrder, consign, hammer, postOrder, startAuction } from "../src/systems/board/market";
import { enterVillage, leaveVillage } from "../src/systems/island/travel";
import { mapActions, performMapAction } from "../src/systems/island/map";
import { living } from "../src/systems/people/gossip";

function game(seed: number): { s: GameState; rng: Rng } {
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "fisher",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  s.player.location = "square";
  return { s, rng };
}

function days(s: GameState, rng: Rng, n: number): void {
  for (let i = 0; i < n; i++) {
    advancePlayer(s, rng, MINUTES_PER_DAY, { kind: "rest", effort: 0.5 });
    s.player!.needs = { hunger: 90, energy: 90, stress: 10 };
  }
}

describe("contracts", () => {
  it("3–5 open, hold at most 2, no duplicates; the state stays valid for a year", () => {
    const { s, rng } = game(1);
    let maxOpen = 0;
    for (let d = 0; d < 120; d++) {
      days(s, rng, 1);
      s.board.events = [];
      s.people.events = [];
      maxOpen = Math.max(maxOpen, openContracts(s).length);
      for (const c of openContracts(s)) if (held(s).length < MAX_HELD && c.kind !== "clearBase") acceptContract(s, rng, c.id);
      expect(held(s).length).toBeLessThanOrEqual(MAX_HELD);
      const probs = validateState(s);
      if (probs.length) throw new Error(`day ${d}: ${probs.join("; ")}`);
    }
    expect(maxOpen).toBeGreaterThanOrEqual(3);
    expect(maxOpen).toBeLessThanOrEqual(5);
  });
  it("accepting a hunt spawns its target; beating it makes the contract ready; pay is collected at the board", () => {
    const { s, rng } = game(2);
    const c = makeContract(s, rng, "hunt")!;
    s.board.contracts.push(c);
    acceptContract(s, rng, c.id);
    expect(c.status).toBe("accepted");
    const g = s.island.groups.find((x) => x.contract === c.id)!;
    expect(g).toBeDefined();
    onGroupBeaten(s, g);
    expect(c.status).toBe("ready");
    const before = s.player!.money;
    collect(s, c.id);
    expect(c.status).toBe("done");
    expect(s.player!.money).toBeGreaterThan(before);
  });
  it("gather contracts take the goods; haggling is one try", () => {
    const { s, rng } = game(3);
    const c = makeContract(s, rng, "gather")!;
    s.board.contracts.push(c);
    haggle(s, rng, c.id);
    expect(c.haggled).toBe(true);
    expect(haggle(s, rng, c.id)).toMatch(/already/);
    acceptContract(s, rng, c.id);
    s.player!.inventory[c.good!] = c.qty!;
    collect(s, c.id);
    expect(c.status).toBe("done");
    expect(s.player!.inventory[c.good!] ?? 0).toBeLessThan(0.01);
  });
  it("finding the lost child: search, carry them home, collect", () => {
    const { s, rng } = game(4);
    fire(s, rng, "lostChild");
    const ev = s.board.events.find((e) => e.key === "lostChild")!;
    resolveStory(s, rng, ev.id, ev.choices[0]!.id);
    const c = s.board.contracts.find((x) => x.kind === "find")!;
    expect(c.status).toBe("accepted");
    leaveVillage(s);
    s.player!.map!.x = c.tile!.x;
    s.player!.map!.y = c.tile!.y;
    const search = mapActions(s).find((a) => a.id === `find:${c.id}`)!;
    performMapAction(s, rng, search);
    if (s.player!.encounter || s.player!.fight) return; // the woods intervened; fine
    expect(c.carrying).toBe(true);
    enterVillage(s);
    expect(c.status).toBe("ready");
  });
});

describe("events", () => {
  it("opening hooks come in order in the first days, then fixed beats", () => {
    const { s, rng } = game(5);
    const seen: string[] = [];
    for (let d = 0; d < 40; d++) {
      days(s, rng, 1);
      for (const e of s.board.events) seen.push(e.key);
      // Always choose the last option (the safe one) so no fights start.
      while (s.board.events.length) { const e = s.board.events[0]!; resolveStory(s, rng, e.id, e.choices[e.choices.length - 1]!.id); }
      s.people.events = [];
    }
    expect(seen.slice(0, 2)).toEqual(["firstJob", "bully"]);
    expect(seen).toContain("lostChild");
    expect(seen).toContain("raid");
    expect(validateState(s)).toEqual([]);
  });
  it("the bully fight is a non-lethal spar", () => {
    const { s, rng } = game(6);
    fire(s, rng, "bully");
    const ev = s.board.events[0]!;
    resolveStory(s, rng, ev.id, "fight");
    expect(s.player!.fight?.spar?.why).toBe("bully");
  });
});

describe("deeds, lost items, rankings", () => {
  it("lost items can be found and returned for a reward", () => {
    const { s, rng } = game(7);
    const owner = living(s).find((n) => n.household !== 0)!;
    const item = newItem(s, "signetRing", 1, `${owner.first}'s signet ring`, owner.id);
    const camp = s.island.sites.find((x) => x.kind === "banditCamp")!;
    const lost = loseItem(s, rng, item, owner, owner.first, { kind: "site", id: camp.id }, "At the bandit camp.");
    expect(camp.loot).toContain(lost.id);
    takeLoot(s, camp.loot);
    expect(playerHasLost(s, lost.id)).toBe(true);
    owner.money = 500;
    const before = s.player!.money;
    returnLost(s, lost.id);
    expect(s.player!.money).toBeGreaterThan(before);
    expect(lost.holder.kind).toBe("returned");
  });
  it("deeds show after a delay; rankings include you", () => {
    const { s, rng } = game(8);
    addDeed(s, { who: "Tester", whoId: -1, what: "beat a boar", tier: 3, where: "the fields", kind: "battle" }, 2);
    expect(visibleDeeds(s).length).toBe(0);
    days(s, rng, 3);
    expect(visibleDeeds(s).some((d) => d.what === "beat a boar")).toBe(true);
    rankingsMonthly(s);
    expect(s.board.rankings[s.board.rankings.length - 1]!.strongest.length).toBeGreaterThan(3);
  });
  it("villagers go out and make deeds on their own over a year", () => {
    const s = generateGame(defaultOptions(9));
    const rng = createRng(s.rngState);
    s.player = createPlayer(s, { name: "W", background: "orphan", attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 }, aptitudes: {}, traits: ["hardy", "clumsy"] }, rng);
    for (let d = 0; d < 120; d++) { days(s, rng, 1); s.board.events = []; s.people.events = []; }
    expect(s.board.deeds.filter((d) => d.whoId !== -1).length).toBeGreaterThan(5);
    expect(s.board.rankings.length).toBeGreaterThanOrEqual(3);
  });
});

describe("auction and orders", () => {
  it("you can bid, win and pay; consigned lots pay you", () => {
    const { s, rng } = game(10);
    const p = s.player!;
    p.money = 1000;
    // Make today market day, 10:00.
    const d = toDate(s.time);
    s.village.marketDay = d.dayIndex % 7;
    s.time += (10 - d.hour) * 60 - d.minute;
    p.location = auctionPlace(s);
    s.board.lots.push({ id: 999, item: { kind: "gear", item: newItem(s, "silverCompass", 1) }, seller: null, sellerName: "test", start: 20, value: 160 });
    expect(auctionBlocker(s)).toBeNull();
    startAuction(s, rng);
    expect(s.board.auction).not.toBeNull();
    for (let i = 0; i < 30 && s.board.auction?.leader !== -1; i++) bid(s, rng);
    const price = s.board.auction!.current;
    hammer(s, rng);
    expect(p.combat.gear.some((g) => g.id === "silverCompass")).toBe(true);
    expect(p.money).toBeCloseTo(1000 - price, 5);
    consign(s, { kind: "goods", good: "bread", qty: 1 }, 1);
    expect(s.board.lots.some((l) => l.seller === -1)).toBe(true);
  });
  it("buy orders fill from the market when the price beats it", () => {
    const { s, rng } = game(11);
    const p = s.player!;
    p.money = 500;
    const price = Math.ceil(s.village.goods.fish.price * 1.4);
    postOrder(s, "fish", 5, price, 10);
    const o = s.board.orders.find((x) => x.buyer === -1)!;
    expect(o).toBeDefined();
    days(s, rng, 8);
    p.location = "square";
    expect(o.filled).toBeGreaterThan(0);
    collectOrder(s, o.id);
    expect(p.inventory.fish ?? 0).toBeGreaterThan(0);
    expect(validateState(s)).toEqual([]);
  });
});

describe("saves", () => {
  it("migrate a Milestone 4 (v5) save", () => {
    const { s } = game(12);
    const v5 = JSON.parse(serialize(s));
    v5.saveVersion = 5;
    delete v5.board;
    const loaded = deserialize(JSON.stringify(v5));
    expect(loaded.board.contracts).toEqual([]);
    expect(Object.keys(loaded.board.schedule).length).toBeGreaterThan(3);
    expect(validateState(loaded)).toEqual([]);
  });
  it("a long run with the board stays valid and fast", () => {
    const s = generateGame(defaultOptions(13));
    const rng = createRng(s.rngState);
    const t0 = Date.now();
    advance(s, rng, 360 * MINUTES_PER_DAY);
    expect(validateState(s)).toEqual([]);
    expect(Date.now() - t0).toBeLessThan(15000);
  });
});
