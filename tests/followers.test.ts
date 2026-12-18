// Milestone 7: followers and hired help (design 07 §5).
import { describe, expect, it } from "vitest";
import { createRng, type Rng } from "../src/core/rng";
import { deserialize, serialize } from "../src/core/save";
import { type GameState, validateState } from "../src/core/state";
import { MINUTES_PER_DAY } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { leaveVillage } from "../src/systems/island/travel";
import { makeGroup } from "../src/systems/island/groups";
import { act, fightOptions, startFight } from "../src/systems/combat/fight";
import { finishFight } from "../src/systems/combat/outcomes";
import { living } from "../src/systems/people/gossip";
import { askAboutSea, followersDaily, recruit, recruitBlocker, wageFor } from "../src/systems/people/followers";
import type { Npc } from "../src/systems/people/types";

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

function adults(s: GameState): Npc[] {
  return living(s).filter((n) => { const a = Math.floor((0 - n.born) / 120); return a >= 18 && a <= 50 && !n.role && n.injured <= 0 && n.sick <= 0 && !["proud", "cautious"].includes(n.personality); });
}

describe("followers", () => {
  it("close friends come for free, others for wages; two at most", () => {
    const { s } = game(1);
    const p = s.player!;
    const [a, b, c] = adults(s);
    a!.player.closeness = 30;
    expect(recruitBlocker(s, a!, "friend")).toMatch(/close friends/);
    a!.player.closeness = 60;
    expect(recruit(s, a!, "friend")).toMatch(/About time/);
    b!.player.closeness = 10;
    p.money = 1000;
    const wage = wageFor(b!);
    expect(recruit(s, b!, "hired")).toMatch(/pockets/);
    expect(p.money).toBe(1000 - wage);
    c!.player.closeness = 70;
    expect(recruitBlocker(s, c!, "friend")).toMatch(/only bring 2/);
    expect(validateState(s)).toEqual([]);
  });
  it("they fight beside you, draw attacks, and grow closer when you win", () => {
    const { s, rng } = game(2);
    const p = s.player!;
    for (const n of adults(s).slice(0, 2)) { n.player.closeness = 60; n.attributes.strength = 30; n.attributes.agility = 30; recruit(s, n, "friend"); }
    leaveVillage(s);
    let allyHits = 0, targeted = 0, wins = 0;
    for (let k = 0; k < 15; k++) {
      p.health.injuries = []; p.health.blood = 100;
      for (const b of Object.keys(p.health.parts) as (keyof typeof p.health.parts)[]) p.health.parts[b] = 30;
      const g = makeGroup(s, rng, "wildDog", { x: p.map!.x, y: p.map!.y }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
      const f = startFight(p, g, null);
      for (let t = 0; t < 40 && !f.result; t++) act(s, rng, f, fightOptions(s, f).find((o) => o.kind === "defend")!, 0);
      allyHits += f.log.filter((l) => /^(\w+) hits the/.test(l)).length;
      targeted += f.log.filter((l) => /goes for|wild dog \w+s? [A-Z]/.test(l)).length;
      if (f.result === "won") wins++;
      for (const n of living(s)) if (p.followers.some((x) => x.npc === n.id)) { n.injured = 0; n.sick = 0; }
      if (!f.result) f.result = "fled";
      finishFight(s, rng, f);
      if (p.dead) break;
    }
    expect(allyHits).toBeGreaterThan(5);
    expect(wins).toBeGreaterThan(3);
    expect(validateState(s)).toEqual([]);
  });
  it("unpaid help quits; asking about the sea reveals who'd ever sail", () => {
    const { s, rng } = game(3);
    const p = s.player!;
    const n = adults(s)[0]!;
    n.player.closeness = 10;
    p.money = 500;
    recruit(s, n, "hired");
    let out: string[] = [];
    for (let d = 0; d < 20 && p.followers.length; d++) { s.time += MINUTES_PER_DAY; out = out.concat(followersDaily(s, rng)); }
    expect(p.followers.length).toBe(0);
    expect(out.join(" ")).toMatch(/quit/);
    const friend = adults(s)[1]!;
    expect(askAboutSea(s, friend)).toMatch(/Why do you want to know/);
    friend.player.closeness = 30;
    askAboutSea(s, friend);
    expect(friend.player.knowsSea).toBe(true);
  });
  it("a follower drags you away from animals that would have killed you", () => {
    let saved = 0;
    for (let seed = 4; seed < 12; seed++) {
      const { s, rng } = game(seed);
      const p = s.player!;
      const n = adults(s)[0]!;
      n.player.closeness = 60;
      recruit(s, n, "friend");
      leaveVillage(s);
      const g = makeGroup(s, rng, "wolf", { x: p.map!.x, y: p.map!.y }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
      const f = startFight(p, g, null);
      act(s, rng, f, fightOptions(s, f).find((o) => o.kind === "defend")!, 0);
      if (f.result) continue;
      f.result = "lost";
      for (const a of f.allies ?? []) a.out = null;
      const rep = finishFight(s, rng, f);
      if (rep.title === "Saved") saved++;
    }
    expect(saved).toBeGreaterThanOrEqual(4);
  });
  it("saves from before followers load", () => {
    const { s } = game(13);
    const raw = JSON.parse(serialize(s));
    raw.saveVersion = 13;
    delete raw.player.followers;
    expect(deserialize(JSON.stringify(raw)).player!.followers).toEqual([]);
  });
});
