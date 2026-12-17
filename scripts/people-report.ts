// Dev tool: npx tsx scripts/people-report.ts [seeds] [days]
import { createRng } from "../src/core/rng";
import { validateState } from "../src/core/state";
import { toDate } from "../src/core/time";
import { PERSONALITIES } from "../src/data/personalities";
import { GOALS, ROLES, type RoleId } from "../src/data/people";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { advance } from "../src/systems/simulation";
import { ageOf, fullName } from "../src/systems/people/generate";
import { living } from "../src/systems/people/gossip";
import { tierOf, powerRating, TIER_NAMES } from "../src/systems/people/tier";
import { whereIs } from "../src/systems/people/schedule";

const seeds = Number(process.argv[2] ?? 3);
const days = Number(process.argv[3] ?? 360);
for (let seed = 1; seed <= seeds; seed++) {
  const t0 = Date.now();
  const s = generateGame(defaultOptions(seed));
  const rng = createRng(s.rngState);
  const pp = s.people;
  const tiers: Record<string, number> = {};
  for (const n of pp.npcs) { const t = TIER_NAMES[tierOf(powerRating(n.attributes, n.skills))]!; tiers[t] = (tiers[t] ?? 0) + 1; }
  console.log(`seed ${seed} ${s.village.name} pop ${s.village.population}: ${pp.npcs.length} people, roles ${Object.keys(pp.roles).length}, tiers ${JSON.stringify(tiers)}`);
  if (seed === 1) {
    for (const n of pp.npcs.slice(0, 12)) {
      const w = whereIs(s, n, s.time + 6 * 60);
      console.log(`  ${fullName(n)} ${ageOf(n, 0)} ${n.profession ?? "-"} ${n.role ? ROLES[n.role as RoleId].name : ""} ${PERSONALITIES[n.personality].name} goal:${GOALS[n.goal].name} ${n.willingness} likes ${n.likes} dislikes ${n.dislikes} ties ${n.ties.map((t) => t.kind).join(",")} @noon ${w?.at}/${w?.doing}`);
    }
  }
  const logBefore = s.log.length;
  for (let d = 0; d < days; d++) {
    advance(s, rng, 1440);
    const probs = validateState(s);
    if (probs.length) { console.log("  PROBLEM day", d, probs.slice(0, 5)); break; }
  }
  const peopleLog = s.log.filter((l) => l.kind === "people");
  console.log(`  after ${days} days: living ${living(s).length}, gossip ${pp.gossip.length}, policy ${JSON.stringify(pp.policy)}, events ${pp.events.length}, ${Date.now() - t0} ms, log +${s.log.length - logBefore}`);
  for (const l of peopleLog.slice(-12)) console.log(`   · ${toDate(l.t).dayIndex}: ${l.text}`);
}
