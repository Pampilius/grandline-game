// Milestone 7: the bank and the moneylender.
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY, toDate } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { addGear } from "../src/systems/combat/gear";
import { advance } from "../src/systems/simulation";
import { resolveStory } from "../src/systems/board/events";
import { deposit, guarantors, lenderNpc, loanTerms, moneyBlocker, moneyDaily, repay, takeLoan, withdraw } from "../src/systems/money/bank";
import { living } from "../src/systems/people/gossip";
import { whereIs } from "../src/systems/people/schedule";

function game(seed: number, bank: boolean): { s: GameState; rng: Rng } {
  const s = generateGame({ ...defaultOptions(seed), level: bank ? 3 : 1, features: { bank: bank ? "include" : "exclude" } });
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background: "fisher",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

/** Put the clock at 10:00 on the current day and you at the bank. */
function atBank(s: GameState): void {
  const d = toDate(s.time);
  s.time += (10 - d.hour) * 60 - d.minute + (d.hour >= 10 ? MINUTES_PER_DAY : 0);
  s.player!.location = "bank";
}

describe("the bank", () => {
  it("keeps your savings, pays a little interest, and gives them back", () => {
    const { s, rng } = game(1, true);
    expect(s.money.kind).toBe("bank");
    const p = s.player!;
    p.money = 200;
    expect(moneyBlocker(s)).toMatch(/Go to/);
    atBank(s);
    expect(deposit(s, 150)).toMatch(/deposit 150/);
    expect(p.money).toBe(50);
    for (let i = 0; i < 28; i++) moneyDaily(s, rng);
    expect(s.money.deposit).toBeGreaterThan(150);
    withdraw(s, 1000);
    expect(p.money).toBeGreaterThan(200);
    expect(validateState(s)).toEqual([]);
  });
  it("won't lend to a kid without security; lends against a pledge and gives it back when paid", () => {
    const { s, rng } = game(2, true);
    const p = s.player!;
    atBank(s);
    expect(loanTerms(s, { collateral: [], guarantor: null }).blocked).toMatch(/kid/);
    const ring = addGear(p.combat, "signetRing");
    const t = loanTerms(s, { collateral: [ring.uid], guarantor: null });
    expect(t.blocked).toBeNull();
    expect(t.max).toBeGreaterThan(50);
    const before = p.money;
    expect(takeLoan(s, 80, { collateral: [ring.uid], guarantor: null })).toMatch(/borrow 80/);
    expect(p.money).toBe(before + 80);
    expect(p.combat.gear.some((g) => g.uid === ring.uid)).toBe(false);
    for (let i = 0; i < 7; i++) moneyDaily(s, rng);
    const owed = s.money.loans[0]!.owed;
    expect(owed).toBeGreaterThan(82);
    p.money = 500;
    expect(repay(s, s.money.loans[0]!.id, 500)).toMatch(/Paid off/);
    expect(p.combat.gear.some((g) => g.uid === ring.uid)).toBe(true);
    expect(s.money.standing).toBe(1);
    expect(validateState(s)).toEqual([]);
  });
  it("late loans: a fee, the pledge sold, the guarantor pays, then the collectors and the law", () => {
    const { s, rng } = game(3, true);
    const p = s.player!;
    atBank(s);
    const friend = living(s).find((n) => Math.floor((0 - n.born) / 120) >= 25 && n.money >= 60 && !["greedy", "cautious"].includes(n.personality))!;
    friend.player.closeness = 70;
    friend.money = 400;
    expect(guarantors(s).map((n) => n.id)).toContain(friend.id);
    expect(takeLoan(s, 60, { collateral: [], guarantor: friend.id })).toMatch(/vouched/);
    p.money = 0;
    const lines: string[] = [];
    for (let i = 0; i < 40; i++) { s.time += MINUTES_PER_DAY; lines.push(...moneyDaily(s, rng)); }
    expect(lines.join(" ")).toMatch(/overdue/);
    expect(lines.join(" ")).toMatch(/had to pay/);
    expect(friend.player.closeness).toBeLessThan(45);
    expect(validateState(s)).toEqual([]);
  });
  it("debt collectors can be paid, talked round, fought or run from", () => {
    const { s, rng } = game(4, false);
    const p = s.player!;
    expect(s.money.kind).toBe("lender");
    expect(lenderNpc(s)).toBeDefined();
    s.money.loans.push({ id: 9, principal: 40, owed: 50, rate: 0.08, taken: 0, due: -10, collateral: [], guarantor: null, stage: 2 });
    for (const choice of ["pay", "time", "fight", "run"]) {
      s.board.events = [];
      s.money.loans = [{ id: 9, principal: 40, owed: 50, rate: 0.08, taken: 0, due: -10, collateral: [], guarantor: null, stage: 2 }];
      p.money = 20;
      for (let i = 0; i < 30 && !s.board.events.length; i++) moneyDaily(s, rng);
      const ev = s.board.events.find((e) => e.key === "collectors")!;
      expect(ev).toBeDefined();
      const out = resolveStory(s, rng, ev.id, choice);
      expect(out.length).toBeGreaterThan(0);
    }
    expect(validateState(s)).toEqual([]);
  });
  it("the moneylender is a villager you have to find", () => {
    const { s } = game(5, false);
    const n = lenderNpc(s)!;
    let found = false;
    for (let h = 0; h < 48 && !found; h++) {
      const w = whereIs(s, n);
      if (w && w.doing !== "sleeping") { s.player!.location = w.at; found = moneyBlocker(s) === null; }
      s.time += 60;
    }
    expect(found).toBe(true);
  });
  it("saves from before the bank load, and a year with the bank stays valid", () => {
    const { s, rng } = game(6, true);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 11;
    delete raw.money;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.money.kind).toBe("bank");
    advance(s, rng, 200 * MINUTES_PER_DAY);
    expect(validateState(s)).toEqual([]);
  });
});
