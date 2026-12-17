// Dev tool: npx tsx scripts/fight-report.ts — win rates of a fresh kid and a trained teen vs each creature.
import { createRng } from "../src/core/rng";
import { CREATURE_IDS, type CreatureId } from "../src/data/creatures";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { act, fightOptions, startFight } from "../src/systems/combat/fight";
import { addGear, equip } from "../src/systems/combat/gear";
import { makeGroup } from "../src/systems/island/groups";
import { BODY_PARTS } from "../src/systems/player/types";
import { maxPartHp } from "../src/systems/player/health";

type Kind = "kid" | "teen" | "kidSling" | "kidBow" | "teenBow";
function run(kind: Kind, creature: CreatureId, n: number, hunt: boolean, single: boolean) {
  const res = { won: 0, lost: 0, fled: 0, escaped: 0, dead: 0, turns: 0 };
  for (let i = 0; i < n; i++) {
    const s = generateGame(defaultOptions(1));
    const rng = createRng(1000 + i);
    s.player = createPlayer(s, { name: "T", background: "fisher", attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 }, aptitudes: {}, traits: ["hardy", "clumsy"] }, rng);
    const p = s.player;
    if (kind === "kidSling" || kind === "kidBow") {
      const w = addGear(p.combat, kind === "kidSling" ? "slingshot" : "shortBow", 1);
      equip(p, w.uid, "weapon");
      p.combat.ammo = { stones: 40, arrows: 40 };
    }
    if (kind === "teenBow") {
      for (const a of Object.values(p.attributes)) a.level = 25;
      p.skills.dodge.level = 25; p.skills.athletics.level = 20;
      p.combat.styles.sniper.level = 10;
      p.combat.prof.bow = 30;
      const w = addGear(p.combat, "huntingBow", 1);
      equip(p, w.uid, "weapon");
      const a = addGear(p.combat, "leatherJerkin", 1);
      equip(p, a.uid, "armour");
      p.combat.ammo = { arrows: 40 };
      for (const b of BODY_PARTS) p.health.parts[b] = maxPartHp(p, b, s.time);
    }
    if (kind === "teen") {
      for (const a of Object.values(p.attributes)) a.level = 25;
      p.skills.dodge.level = 25; p.skills.parry.level = 25; p.skills.athletics.level = 20;
      p.combat.styles.swordsman.level = 10; p.combat.styles.brawler.level = 10;
      const c = addGear(p.combat, "cutlass", 1);
      equip(p, c.uid, "weapon");
      const a = addGear(p.combat, "leatherJerkin", 1);
      equip(p, a.uid, "armour");
      for (const b of BODY_PARTS) p.health.parts[b] = maxPartHp(p, b, s.time);
    }
    const g = makeGroup(s, rng, creature, { x: 0, y: 0 }, { x: s.island.vx, y: s.island.vy, r: 40 })!;
    if (single) { g.hp = g.hp.slice(0, 1); g.weapons = g.weapons.slice(0, 1); }
    const f = startFight(p, g, hunt ? "you" : null, hunt);
    while (!f.result) {
      const opts = fightOptions(s, f).filter((o) => !o.blocked);
      const moves = opts.filter((o) => o.kind === "move" && !o.label.includes("Stance"));
      const ranged = kind.endsWith("Sling") || kind.endsWith("Bow");
      let pick = ranged
        ? moves.find((o) => o.label === (f.range === "far" ? "Aimed Shot" : "Snap Shot")) ?? moves.find((o) => o.label !== "Steady Breath")
        : moves.sort((a, b) => b.label.length - a.label.length)[0];
      if (ranged && f.range === "close" && f.turn % 3 === 0) pick = opts.find((o) => o.kind === "back") ?? pick;
      if (f.stamina < 12 || !pick) pick = opts.find((o) => o.kind === (!ranged && (f.range === "mid" || f.range === "far") ? "closer" : "defend"))!;
      act(s, rng, f, pick, f.foes.findIndex((x) => !x.out));
    }
    res.turns += f.turn;
    if (f.result === "won") res.won++; else if (f.result === "lost") { res.lost++; if (p.health.blood <= 0 || p.health.parts.chest < -maxPartHp(p, "chest", s.time)) res.dead++; } else if (f.result === "escaped") res.escaped++; else res.fled++;
  }
  return `${kind} vs ${single ? "1 " : ""}${creature}${hunt ? " (hunt)" : ""}: won ${res.won}/${n} lost ${res.lost} (dead ${res.dead}) they escaped ${res.escaped} fled ${res.fled} avg turns ${(res.turns / n).toFixed(1)}`;
}
const only = process.argv[2];
for (const kind of ["kid", "teen", "kidSling", "kidBow", "teenBow"] as const) {
  if (only && kind !== only) continue;
  for (const c of CREATURE_IDS) console.log(run(kind, c, 60, ["rabbit", "deer"].includes(c), c === "bandit" && kind.startsWith("kid")));
}
if (!only) console.log(run("kid", "bandit", 60, false, false));
