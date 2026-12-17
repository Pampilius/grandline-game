// Dev tool: npx tsx scripts/board-report.ts [seed] [days] — what the board does over time.
import { createRng } from "../src/core/rng";
import { validateState } from "../src/core/state";
import { toDate } from "../src/core/time";
import { defaultOptions, generateGame } from "../src/systems/generator";
import { createPlayer } from "../src/systems/player/creation";
import { advancePlayer } from "../src/systems/player/time";
import { visibleDeeds } from "../src/systems/board/deeds";

const seed = Number(process.argv[2] ?? 1);
const days = Number(process.argv[3] ?? 120);
const s = generateGame(defaultOptions(seed));
const rng = createRng(s.rngState);
s.player = createPlayer(s, { name: "Watcher", background: "fisher", attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 }, aptitudes: {}, traits: ["hardy", "clumsy"] }, rng);
const p = s.player;
const events: string[] = [];
const kinds: Record<string, number> = {};
const seenContracts = new Set<number>();
for (let d = 0; d < days; d++) {
  advancePlayer(s, rng, 1440, { kind: "rest", effort: 0.5 });
  p.needs = { hunger: 90, energy: 90, stress: 10 };
  p.health.injuries = [];
  for (const e of s.board.events) events.push(`d${toDate(s.time).dayIndex} ${e.title}`);
  s.board.events = [];
  s.people.events = [];
  for (const c of s.board.contracts) if (!seenContracts.has(c.id)) { seenContracts.add(c.id); kinds[c.kind] = (kinds[c.kind] ?? 0) + 1; }
  const probs = validateState(s);
  if (probs.length) { console.log("PROBLEM", d, probs); break; }
}
console.log("events:", events.join(" | "));
console.log("contracts posted by kind:", JSON.stringify(kinds), "open now:", s.board.contracts.filter((c) => c.status === "open").map((c) => `${c.title} (${c.pay} b, tier ${c.tier})`).join("; "));
console.log("deeds:", visibleDeeds(s).length, visibleDeeds(s).slice(0, 8).map((d) => `${d.who} ${d.what}`).join(" | "));
console.log("lost items:", s.board.lost.map((l) => `${l.item.name ?? l.item.id} → ${l.holder.kind}`).join(", "));
console.log("rankings:", JSON.stringify(s.board.rankings.at(-1)?.strongest.slice(0, 4)));
console.log("lots:", s.board.lots.length, "listings:", s.board.listings.map((l) => `${l.sellerName}: ${l.price}`).join(", "), "orders:", s.board.orders.map((o) => `${o.buyerName} wants ${o.qty} ${o.good} @${o.price}`).join(", "));
console.log("rival:", s.board.rival, "alive villagers:", s.people.npcs.filter((n) => n.alive && !n.gone).length);
