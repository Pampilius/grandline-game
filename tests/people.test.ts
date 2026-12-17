import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY, toDate } from "../src/core/time";
import { ROLES, type RoleId } from "../src/data/people";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";
import { availableActions } from "../src/systems/player/actions";
import { createPlayer } from "../src/systems/player/creation";
import { shiftBlocker } from "../src/systems/player/work";
import { converse } from "../src/systems/people/conversation";
import { PLAYER_HOUSEHOLD, playerFamily } from "../src/systems/people/family";
import { ageOf, peopleCount, workplaceOf } from "../src/systems/people/generate";
import { deed, living, reputation } from "../src/systems/people/gossip";
import { leadersMonthly, payFactor } from "../src/systems/people/leaders";
import { whereIs, workHours } from "../src/systems/people/schedule";
import { closenessCap, completeQuest, questReady } from "../src/systems/people/talk";
import type { Npc } from "../src/systems/people/types";

function game(seed: number, background: "fisher" | "orphan" = "fisher"): { s: GameState; rng: Rng } {
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  s.player = createPlayer(s, {
    name: "Tester", background,
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {}, traits: ["hardy", "clumsy"],
  }, rng);
  return { s, rng };
}

/** Put the player next to someone, right now. */
function meetAt(s: GameState, n: Npc): void {
  const w = whereIs(s, n);
  s.player!.location = w!.at;
}

function awakeAdult(s: GameState, pred: (n: Npc) => boolean = () => true): Npc {
  const day = toDate(s.time).dayIndex;
  const n = living(s).find((x) => x.household !== PLAYER_HOUSEHOLD && ageOf(x, day) >= 18 && whereIs(s, x)?.doing !== "sleeping" && pred(x));
  if (!n) throw new Error("no awake adult");
  return n;
}

describe("people generation", () => {
  it("is deterministic and well formed", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const a = generateGame(defaultOptions(seed));
      const b = generateGame(defaultOptions(seed));
      expect(JSON.stringify(a.people)).toBe(JSON.stringify(b.people));
      expect(validateState(a)).toEqual([]);
      const n = a.people.npcs.length;
      expect(n).toBeGreaterThanOrEqual(peopleCount(a.village.population) - 3);
      expect(n).toBeLessThanOrEqual(peopleCount(a.village.population) + 3);
      for (const [r, id] of Object.entries(a.people.roles)) {
        const holder = a.people.npcs.find((x) => x.id === id)!;
        expect(holder.role).toBe(r);
        expect(a.village.locations).toContain(ROLES[r as RoleId].at);
      }
      expect(a.people.roles.mayor).toBeDefined();
    }
  });
  it("gives you a family you live with", () => {
    const { s } = game(7);
    const fam = playerFamily(s);
    expect(fam.length).toBeGreaterThan(0);
    expect(fam.every((n) => n.player.met && n.player.closeness > 15)).toBe(true);
    const orphan = game(7, "orphan");
    expect(playerFamily(orphan.s).length).toBe(0);
  });
});

describe("schedules", () => {
  it("people work at their workplace in work hours and sleep at night", () => {
    const { s } = game(8);
    let atWork = 0;
    let checked = 0;
    for (const n of living(s)) {
      const wh = workHours(n);
      const at = workplaceOf(n, s.village);
      if (!wh || !at || n.sick || n.injured) continue;
      const mid = Math.floor((wh[0] + wh[1]) / 2);
      // Find a work day (not their rest day) at that hour.
      for (let d = 0; d < 7; d++) {
        const t = (2 + d) * MINUTES_PER_DAY + mid * 60;
        if ((2 + d) % 7 === n.id % 7) continue;
        checked++;
        if (whereIs(s, n, t)?.at === at) atWork++;
        break;
      }
    }
    expect(atWork / checked).toBeGreaterThan(0.85);
    const night = living(s).filter((n) => whereIs(s, n, 2 * MINUTES_PER_DAY + 3 * 60)?.doing === "sleeping").length;
    expect(night / living(s).length).toBeGreaterThan(0.6);
  });
});

describe("talking", () => {
  it("introductions, closeness growth, and the cap before a favour", () => {
    const { s, rng } = game(9);
    const n = awakeAdult(s);
    meetAt(s, n);
    converse(s, rng, n.id, "chat");
    expect(n.player.met).toBe(true);
    // Chat daily for a long time: closeness rises but never past Friend without their favour.
    for (let d = 0; d < 120; d++) {
      const t = s.time;
      const w = whereIs(s, n);
      if (w && w.doing !== "sleeping") { s.player!.location = w.at; converse(s, rng, n.id, "chat"); }
      advance(s, rng, MINUTES_PER_DAY - (s.time - t));
      s.player!.needs = { hunger: 80, energy: 80, stress: 20 };
      n.player.quest = null;
    }
    expect(n.player.closeness).toBeLessThanOrEqual(closenessCap(n) + 1e-9);
    expect(closenessCap(n)).toBe(54);
  });
  it("strong people don't take a kid seriously", () => {
    const { s, rng } = game(10);
    const n = awakeAdult(s);
    n.attributes = { strength: 60, agility: 60, toughness: 60, endurance: 60, perception: 30, intelligence: 30, charisma: 30 };
    n.skills.parry = 60;
    meetAt(s, n);
    converse(s, rng, n.id, "chat");
    const before = n.player.closeness;
    const out = converse(s, rng, n.id, "chat");
    expect(n.player.closeness).toBe(before);
    expect(out.lines.some((l) => l.text.includes("seriously"))).toBe(true);
  });
  it("gifts they like beat gifts they don't", () => {
    const { s, rng } = game(11);
    const a = awakeAdult(s);
    const b = awakeAdult(s, (x) => x.id !== a.id && x.attributes.strength < 30);
    for (const [n, good] of [[a, a.likes[0]!], [b, b.dislikes[0]!]] as const) {
      meetAt(s, n);
      n.player.met = true;
      s.player!.inventory[good] = 1;
      const before = n.player.closeness;
      converse(s, rng, n.id, "gift", good);
      (n as Npc & { _delta?: number })._delta = n.player.closeness - before;
    }
    expect((a as Npc & { _delta: number })._delta).toBeGreaterThan(0);
    expect((b as Npc & { _delta: number })._delta).toBeLessThan(0);
    expect(a.player.known).toContain("likes");
  });
  it("friends ask a favour; doing it lifts the cap", () => {
    const { s, rng } = game(12);
    const n = awakeAdult(s, (x) => x.goal === "family" || x.goal === "quiet" || x.goal === "mastery");
    meetAt(s, n);
    n.player.met = true;
    n.player.closeness = 30;
    converse(s, rng, n.id, "chat");
    expect(n.player.quest?.status).toBe("offered");
    converse(s, rng, n.id, "accept");
    const h = n.player.quest!.hook;
    if (h.kind === "deliver") s.player!.inventory[h.good] = h.qty;
    expect(questReady(s, n)).toBe(true);
    completeQuest(s, rng, n);
    expect(n.player.quest!.status).toBe("done");
    expect(closenessCap(n)).toBe(84);
    expect(n.player.closeness).toBeGreaterThan(50);
  });
});

describe("gossip and reputation", () => {
  it("what you do spreads from witnesses", () => {
    const { s, rng } = game(13);
    const w = living(s).slice(0, 3).map((n) => n.id);
    deed(s, "kind", 20, w);
    const known0 = s.people.gossip.find((g) => g.about === -1 && g.tag === "kind")!.knownBy.length;
    for (let d = 0; d < 20; d++) advance(s, rng, MINUTES_PER_DAY);
    const g = s.people.gossip.find((x) => x.about === -1 && x.tag === "kind")!;
    expect(g.knownBy.length).toBeGreaterThan(known0 * 2);
    expect(reputation(s).find((r) => r.tag === "kind")!.score).toBeGreaterThan(3);
  });
});

describe("people in charge", () => {
  it("their decisions change taxes, strikes and curfews you can feel", () => {
    const { s, rng } = game(14);
    s.people.policy.tax = 0.17;
    expect(payFactor(s, "dockhand")).toBeLessThan(0.95);
    // A strike blocks your shift.
    s.player!.jobs.dockhand = { shifts: 0, hiredDay: 0, lastShiftDay: -1 };
    s.people.policy.strikes.dockhand = toDate(s.time).dayIndex + 3;
    expect(shiftBlocker(s, s.player!, "dockhand")).toMatch(/strike/);
    // Curfew closes the tavern at night.
    s.people.policy.curfewUntil = toDate(s.time).dayIndex + 5;
    advance(s, rng, (23 - toDate(s.time).hour) * 60);
    s.player!.location = "tavern";
    const drink = availableActions(s).find((a) => a.id === "drink");
    expect(drink?.blocked).toMatch(/[Cc]urfew/);
    // A month of decisions leaves a valid state.
    for (let i = 0; i < 6; i++) leadersMonthly(s, rng, toDate(s.time).dayIndex);
    expect(validateState(s)).toEqual([]);
  });
  it("empty roles are refilled when someone dies", () => {
    const { s, rng } = game(15);
    const mayor = s.people.npcs.find((n) => n.id === s.people.roles.mayor)!;
    mayor.alive = false;
    mayor.gone = { day: 0, why: "test" };
    mayor.role = null;
    delete s.people.roles.mayor;
    advance(s, rng, MINUTES_PER_DAY);
    expect(s.people.roles.mayor).toBeDefined();
    expect(s.people.roles.mayor).not.toBe(mayor.id);
    expect(validateState(s)).toEqual([]);
  });
});

describe("saves with people", () => {
  it("round-trip and migrate a Milestone 2 (v3) save", () => {
    const { s } = game(16);
    expect(deserialize(serialize(s))).toEqual(s);
    const v3 = JSON.parse(serialize(s));
    v3.saveVersion = 3;
    delete v3.people;
    const loaded = deserialize(JSON.stringify(v3));
    expect(loaded.people.npcs.length).toBeGreaterThan(30);
    expect(playerFamily(loaded).length).toBeGreaterThan(0);
    expect(validateState(loaded)).toEqual([]);
  });
});
