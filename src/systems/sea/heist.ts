// Stealing a ship, taking one by force, and joining pirates (design 15 §2–§3, §5). Pirates sometimes
// drop anchor and lean on the village; a Marine patrol calls now and then; the trader's ship sits at
// the docks; the smugglers keep a sloop at their cove some nights. Scout first, then go at night with
// a crew and someone who can sail. A stolen ship means leaving at once. A ship taken from pirates is
// yours to keep.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import type { CreatureId } from "../../data/creatures";
import { SHIP_NAMES, VESSELS, type VesselKind } from "../../data/ships";
import { addDeed } from "../board/deeds";
import { startFightWith } from "../combat/fight";
import { arrest } from "../crime/crime";
import { canCome } from "../people/followers";
import { deed, hasRep, living, npcById } from "../people/gossip";
import type { Npc } from "../people/types";
import { injure } from "../player/health";
import { ageYears, trainSkill } from "../player/progress";
import { playerTier } from "../people/talk";
import { addVessel, crewNpcs, departNow } from "./ships";
import { advancePlayer } from "../player/time";

export interface Anchored {
  id: number;
  kind: "pirates" | "patrol";
  ship: string;
  vessel: VesselKind;
  captain: string;
  /** "the Red Gull Pirates" / "Marine patrol". */
  crewName: string;
  crew: number;
  /** How many keep watch aboard at night. */
  watch: number;
  /** The day they sail. */
  until: number;
  /** Pirates looking for cabin hands. */
  recruiting: boolean;
  quality: number;
}

export interface Scouted { watch: number; gap: number; day: number }

export interface Heist { target: string; mode: "steal" | "take" }

export type TargetKind = "trader" | "pirates" | "patrol" | "smugglers";

export interface Target {
  key: string;
  kind: TargetKind;
  name: string;
  vessel: VesselKind;
  watch: number;
  foe: CreatureId;
  anchored?: Anchored;
}

const day = (s: GameState) => toDate(s.time).dayIndex;
const isNight = (s: GameState) => { const h = toDate(s.time).hour; return h >= 22 || h < 4; };

const PIRATE_NAMES = ["Red Gull", "Black Tide", "Saltbone", "Iron Hook", "Gutter Rat", "Grinning Shark", "Rusty Anchor", "Sea Wolf"];
const CAPTAINS = ["Bloody Morgan", "\"Hook\" Darrow", "Mad Sella", "Grin Talbot", "One-Eye Brannock", "Kettle Jo", "Red Wenna", "Old Sawtooth"];

// ---------- Who's at anchor ----------
export function targetsHere(state: GameState): Target[] {
  const p = state.player!;
  const out: Target[] = [];
  if (p.location === "harbour" && !p.map) {
    const t = state.world.trader;
    if (t) out.push({ key: "trader", kind: "trader", name: t.ship, vessel: "ship", watch: 2, foe: "sailor" });
    for (const a of state.sea.anchored) out.push({ key: `a${a.id}`, kind: a.kind, name: a.ship, vessel: a.vessel, watch: a.watch, foe: a.kind === "pirates" ? "pirate" : "marine", anchored: a });
  }
  if (p.map && state.sea.smugglersNight === day(state) && isNight(state)) {
    const cove = state.island.sites.find((s) => s.kind === "smugglerCove" && s.known && Math.hypot(s.x - p.map!.x, s.y - p.map!.y) <= 1.5);
    if (cove) out.push({ key: "smugglers", kind: "smugglers", name: "the smugglers' sloop", vessel: "sloop", watch: 2, foe: "smuggler" });
  }
  return out;
}

function findTarget(state: GameState, key: string): Target | undefined {
  return targetsHere(state).find((t) => t.key === key);
}

/** Who'd come with you on a theft: crew who've promised to sail with you, and your followers. Not paid deckhands. */
export function theftCrew(state: GameState): Npc[] {
  const p = state.player!;
  const ids = new Set<number>([...crewNpcs(state).map((n) => n.id), ...p.followers.map((f) => f.npc)]);
  return [...ids].map((id) => npcById(state, id)).filter((n): n is Npc => !!n && n.alive && canCome(n));
}

function bestSailing(state: GameState, people: Npc[]): number {
  return Math.max(state.player!.skills.sailing.level, ...people.map((n) => n.skills.sailing ?? 0));
}

// ---------- Scouting ----------
export function scoutBlocker(state: GameState, key: string): string | null {
  if (!findTarget(state, key)) return "That ship isn't here.";
  if (!isNight(state)) return "Watch her at night (22:00–04:00), when it counts.";
  if (state.player!.needs.energy < 15) return "You're too tired.";
  return null;
}

export function scout(state: GameState, rng: Rng, key: string): string[] {
  const why = scoutBlocker(state, key);
  if (why) return [why];
  const p = state.player!;
  const t = findTarget(state, key)!;
  trainSkill(p, "stealth", 1.5, state.time, 40);
  if (!p.map) advancePlayer(state, rng, 120, { kind: "rest", effort: 0.6 });
  if (rng.chance(0.3 + p.attributes.perception.level / 150 + p.skills.stealth.level / 150)) {
    const gap = rng.pick([0, 1, 2, 3, 23]);
    state.sea.scouted[key] = { watch: t.watch, gap, day: day(state) };
    return [`You watch the ${t.name} from the dark for two hours. ${t.watch} on watch aboard; the watch changes around ${String(gap).padStart(2, "0")}:00, and for a while nobody's looking.`];
  }
  if (t.kind === "smugglers") {
    state.sea.heist = { target: key, mode: "steal" };
    p.fight = startFightWith(p, "smuggler", 2, "them", { village: "ship" });
    return ["A hand closes on your collar. \"Well, well. A little spy.\""];
  }
  if (t.kind === "pirates") return ["Someone aboard spots you and comes down the gangplank. He doesn't ask questions.", injure(p, rng, "bruise")];
  state.crime.suspicion = Math.min(100, state.crime.suspicion + (t.kind === "patrol" ? 15 : 10));
  return ["A lantern swings your way. \"Who's there?\" You slip off, but they'll remember a kid lurking by the ship."];
}

// ---------- Stealing ----------
export function stealBlocker(state: GameState, key: string): string | null {
  const t = findTarget(state, key);
  if (!t) return "That ship isn't here.";
  if (!isNight(state)) return "Only at night (22:00–04:00).";
  const people = theftCrew(state);
  const need = VESSELS[t.vessel].crew;
  if (people.length + 1 < need) return `You'd need ${need} people to sail her (you have ${people.length + 1}: crew who promised to sail with you and your followers).`;
  if (bestSailing(state, people) < VESSELS[t.vessel].sailing) return `Nobody with you can sail her (Sailing ${VESSELS[t.vessel].sailing}).`;
  return null;
}

export function stealOdds(state: GameState, key: string): number {
  const p = state.player!;
  const t = findTarget(state, key);
  if (!t) return 0;
  const sc = state.sea.scouted[key];
  const fresh = sc && day(state) - sc.day <= 7;
  const hour = toDate(state.time).hour;
  let sneak = (p.skills.stealth.level + p.attributes.agility.level) / 2 + (fresh ? 15 : 0) + (fresh && hour === sc!.gap ? 20 : 0) - t.watch * 6;
  if (t.kind === "patrol") sneak -= 30;
  return Math.max(0.03, Math.min(0.9, 0.2 + sneak / 100));
}

export function stealShip(state: GameState, rng: Rng, key: string): string[] {
  const why = stealBlocker(state, key);
  if (why) return [why];
  const p = state.player!;
  const t = findTarget(state, key)!;
  const people = theftCrew(state);
  trainSkill(p, "stealth", 3, state.time, 60);
  if (rng.chance(stealOdds(state, key))) return getAway(state, rng, t, people, ["You slip aboard in the dark. A knife through the anchor cable, a whisper of canvas, and the land falls away behind you."]);
  state.sea.heist = { target: key, mode: "steal" };
  p.fight = startFightWith(p, t.foe, Math.max(1, Math.min(5, t.watch)), null, { village: "ship" });
  return ["Halfway up the side, a shout: \"Boarders!\" The watch comes at you."];
}

function getAway(state: GameState, rng: Rng, t: Target, people: Npc[], lines: string[]): string[] {
  const p = state.player!;
  const quality = t.anchored?.quality ?? (t.kind === "trader" ? rng.int(55, 80) : rng.int(45, 70));
  const v = addVessel(state, rng, t.vessel, "stolen", t.kind === "smugglers" ? 75 : 85, quality, t.name.replace(/^the /, "").replace(/smugglers' sloop/, rng.pick(SHIP_NAMES)));
  if (t.kind === "trader") lines.push(`By dawn, Captain ${state.world.trader!.captain} will be screaming on the docks. Every trader in the Blue will know your face.`);
  if (t.kind === "pirates") lines.push(`${t.anchored!.crewName} will never stop hunting you.`);
  if (t.kind === "patrol") lines.push("You stole a Marine ship. There will be a bounty on your head before the week is out.");
  if (t.kind === "smugglers") lines.push("The smugglers will want their sloop back. And you.");
  if (t.anchored) state.sea.anchored = state.sea.anchored.filter((a) => a !== t.anchored);
  if (t.kind === "trader") state.world.trader = null;
  departNow(state, "stolen", v, people, lines);
  trainSkill(p, "sailing", 4, state.time, 50);
  return lines;
}

// ---------- Taking a pirate ship by force ----------
export function takeBlocker(state: GameState, key: string): string | null {
  const t = findTarget(state, key);
  if (!t || t.kind !== "pirates") return "Only a pirate ship can be taken like that.";
  if (!isNight(state)) return "At night, while most of them are drinking ashore.";
  if (state.player!.needs.energy < 25) return "You're too tired to fight.";
  return null;
}

/** Will the militia come with you? Only if the pirates have been leaning on the village and they trust you. */
export function militiaHelp(state: GameState): boolean {
  const cap = state.people.roles.militiaCaptain !== undefined ? npcById(state, state.people.roles.militiaCaptain) : undefined;
  return !!cap && cap.alive && cap.player.closeness >= 25 && (hasRep(state, "tough") || cap.player.closeness >= 55);
}

export function takeShip(state: GameState, _rng: Rng, key: string): string[] {
  const why = takeBlocker(state, key);
  if (why) return [why];
  const p = state.player!;
  const t = findTarget(state, key)!;
  const help = militiaHelp(state);
  const n = Math.max(1, t.watch + 1 - (help ? 2 : 0));
  state.sea.heist = { target: key, mode: "take" };
  p.fight = startFightWith(p, "pirate", Math.min(6, n), null, { village: "ship" });
  return [help ? "The militia captain nods. You go up the side together, with half the militia behind you." : `You go up the side of the ${t.name}${theftCrew(state).length ? " with your friends" : " alone"}.`];
}

/** After a fight aboard (or at the cove). */
export function shipFightResult(state: GameState, rng: Rng, result: string | null): string[] {
  const p = state.player!;
  const h = state.sea.heist;
  state.sea.heist = null;
  if (!h || p.dead) return [];
  const t = findTarget(state, h.target) ?? (h.target === "smugglers" ? { key: "smugglers", kind: "smugglers" as const, name: "the smugglers' sloop", vessel: "sloop" as const, watch: 2, foe: "smuggler" as const } : undefined);
  if (!t) return [];
  const won = result === "won";
  if (h.mode === "take") {
    const a = t.anchored!;
    if (!won) {
      a.until = Math.min(a.until, day(state) + 1);
      return [`${a.crewName} weigh anchor the next morning, laughing about the kid who tried to take their ship.`];
    }
    const v = addVessel(state, rng, a.vessel, "taken", rng.int(40, 60), a.quality, a.ship);
    state.sea.anchored = state.sea.anchored.filter((x) => x !== a);
    addDeed(state, { who: p.name, whoId: -1, what: `took the ${a.ship} from ${a.crewName}`, tier: 5, where: "the harbour", kind: "battle" });
    deed(state, "tough", 20, living(state).slice(0, 12).map((n) => n.id));
    for (const n of living(state)) if (n.player.met) n.player.closeness = Math.min(100, n.player.closeness + 4);
    return [`The ${v.name} is yours. The rest of ${a.crewName} come back from the tavern to find their ship taken and the village waiting with pitchforks. They scatter into the night.`, "She's battered and has no crew. But she's yours."];
  }
  // A theft that turned into a fight.
  if (won) return getAway(state, rng, t, theftCrew(state), [`You put the last of the watch over the side and cut the cable. The ${t.name} is yours.`]);
  if (result === "fled") {
    if (t.kind === "trader" || t.kind === "patrol") { state.crime.wanted = "ship"; state.crime.suspicion = 100; }
    return ["You get away. Without the ship. And now they know someone tried."];
  }
  if (t.kind === "trader" || t.kind === "patrol") return arrest(state, rng, "ship", true);
  return [];
}

// ---------- Joining pirates ----------
export function joinBlocker(state: GameState, a: Anchored): string | null {
  const p = state.player!;
  if (a.kind !== "pirates" || !a.recruiting) return "They're not taking on hands.";
  if (p.location !== "harbour" && p.location !== "tavern") return "Find them at the docks or the tavern.";
  if (ageYears(p, state.time) < 14) return "Too young even for a cabin boy.";
  return null;
}

export function joinPirates(state: GameState, rng: Rng, id: number): string[] {
  const p = state.player!;
  const a = state.sea.anchored.find((x) => x.id === id);
  if (!a) return ["They've gone."];
  const why = joinBlocker(state, a);
  if (why) return [why];
  const chance = 0.25 + playerTier(p) * 0.12 + p.attributes.toughness.level / 200 + (hasRep(state, "tough") ? 0.15 : 0);
  if (!rng.chance(chance)) {
    return [`${a.captain} looks you up and down and laughs. "Come back when you've some meat on you." Somebody throws a mug at you on your way out.`];
  }
  const lines = [`${a.captain} grins with too many gold teeth. "Cabin hand. You'll scrub, you'll fetch, you'll bleed when we tell you." You sail with ${a.crewName} on the ${a.ship} the next morning, at the very bottom of the ladder.`];
  state.sea.anchored = state.sea.anchored.filter((x) => x !== a);
  departNow(state, "pirates", null, [], lines);
  return lines;
}

// ---------- Days passing ----------
export function heistDaily(state: GameState, rng: Rng): string[] {
  const s = state.sea;
  const out: string[] = [];
  if (s.departed) return out;
  const d = day(state);
  for (const a of [...s.anchored]) {
    if (d >= a.until) {
      s.anchored = s.anchored.filter((x) => x !== a);
      out.push(a.kind === "pirates" ? `${a.crewName} weigh anchor and sail off. The whole village breathes out.` : `The Marine patrol sails on.`);
    }
  }
  // Pirates drop anchor now and then and lean on the village.
  if (!s.anchored.some((a) => a.kind === "pirates") && d > 20 && rng.chance(0.012)) {
    const vessel: VesselKind = rng.chance(0.6) ? "ship" : "sloop";
    const name = rng.pick(PIRATE_NAMES);
    const a: Anchored = {
      id: s.nextAnchored++, kind: "pirates", ship: rng.pick(SHIP_NAMES), vessel, captain: rng.pick(CAPTAINS), crewName: `the ${name} Pirates`,
      crew: vessel === "ship" ? rng.int(10, 18) : rng.int(5, 8), watch: rng.int(2, 4), until: d + rng.int(3, 6), recruiting: rng.chance(0.6), quality: rng.int(40, 75),
    };
    s.anchored.push(a);
    const tribute = Math.floor(state.village.coin * 0.05);
    state.village.coin -= tribute;
    out.push(`A ship with a black flag drops anchor off the harbour: ${a.crewName}, under ${a.captain}. They come ashore to drink, and the mayor pays them ${tribute} b to keep it at drinking.${a.recruiting ? " They say they're looking for cabin hands." : ""}`);
  }
  // A Marine patrol calls, rarely.
  if (!s.anchored.some((a) => a.kind === "patrol") && (state.village.features.marinePost || state.village.level >= 3) && rng.chance(0.005)) {
    s.anchored.push({ id: s.nextAnchored++, kind: "patrol", ship: rng.pick(["Justice", "Vigilant", "Resolute", "Steadfast"]), vessel: "ship", captain: "Lieutenant " + rng.pick(["Garr", "Hollis", "Brenn", "Okafor"]), crewName: "the Marine patrol", crew: 20, watch: 4, until: d + rng.int(2, 4), recruiting: false, quality: rng.int(70, 90) });
    out.push("A Marine patrol ship ties up at the docks for a few days. The tavern goes quiet.");
  }
  // The smugglers' sloop is at their cove some nights.
  s.smugglersNight = state.island.sites.some((x) => x.kind === "smugglerCove") && rng.chance(0.3) ? d + 1 : -1;
  return out;
}

/** Debug: pirates at anchor, recruiting. */
export function debugPirates(state: GameState, rng: Rng): string {
  const d = day(state);
  state.sea.anchored = state.sea.anchored.filter((a) => a.kind !== "pirates");
  state.sea.anchored.push({ id: state.sea.nextAnchored++, kind: "pirates", ship: "Debug Shark", vessel: "sloop", captain: "Captain Debug", crewName: "the Debug Pirates", crew: 6, watch: 2, until: d + 5, recruiting: true, quality: 60 });
  void rng;
  return "Pirates at anchor off the docks for 5 days (a sloop, 2 on watch), recruiting.";
}
