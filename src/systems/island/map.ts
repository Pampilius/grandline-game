import { scout, scoutBlocker, stealBlocker, stealOdds, stealShip, targetsHere } from "../sea/heist";
import { atHull, claimBlocker, claimDerelict, deliverToHull, derelictAt, derelictLabel, examineDerelict, hullNeedsText, hullReady, hullWorkBlocker, keelBlocker, layKeel, selfRepair, selfRepairBlocker, workOnHull } from "../sea/shipwright";
import { VESSELS } from "../../data/ships";
import { boardBoat, boatsNearby, boatUnder, dockNear, fishFromBoat, launchFromHarbour, mooreAtDock, rowable, rowBlocker, rowIntoHarbour } from "../sea/rowing";
import { baseHere, baseName, buildOptions, deliver, fdef, materialsText, missing, repair, repairBlocker, sdef, sleepQuality, startStructure, work, workBlocker } from "../building/base";
import type { FittingId, StructureId } from "../../data/buildings";
import { newItem, addDeed } from "../board/deeds";
import { GEAR, type GearDef, type GearId } from "../../data/gear";
import { FAUNA } from "../../data/fauna";
import type { CreatureId } from "../../data/creatures";
import { type Workout, workout } from "../growth/training";
import { useBooster } from "../growth/boosters";
import { type BoosterDef, type BoosterId, BOOSTERS } from "../../data/boosters";
import { talent } from "../growth/talents";
// Time on the island (design 11): walking, groups moving, being spotted and spotting,
// encounters (fight / run / talk / pay / give up), and the things you can do out there.
import { type CreatureDef, CREATURES } from "../../data/creatures";
import { bandOf, SITES, TERRAIN, type TerrainId } from "../../data/terrain";
import type { GoodId } from "../../data/goods";
import { GOODS } from "../../data/goods";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { addLog } from "../simulation";
import { count, hasKit } from "../combat/gear";
import { startFight } from "../combat/fight";
import { injure, remember } from "../player/health";
import { trainAttribute, trainSkill } from "../player/progress";
import { advancePlayer } from "../player/time";
import { bandage, eatFromBag } from "../player/actions";
import { edibleInInventory } from "../player/needs";
import type { Activity } from "../player/types";
import { playerTier } from "../people/talk";
import { contractsAtTile } from "../board/contracts";
import { takeLoot } from "../board/deeds";
import { terrainAt } from "./generate";
import { cdef, direction, groupAt, groupName, hostile, makeGroup, moveGroups, spawnGroups } from "./groups";
import { atVillage, enterVillage, isNight, playerTile, shoalsOpen, siteAt, walk } from "./travel";
import type { Group } from "./types";

export type Interrupt = null | "alert" | "encounter" | "arrived" | "collapse" | "dead";

export interface TickResult {
  minutes: number;
  messages: string[];
  interrupt: Interrupt;
  /** Group that caused an alert. */
  alert: Group | null;
}

const CHUNK = 15;

/** Pass time out on the island: walk if you have a path, otherwise stay put doing `activity`. */
export function islandTick(state: GameState, rng: Rng, minutes: number, activity?: Activity, hiding = false): TickResult {
  const p = state.player!;
  const res: TickResult = { minutes: 0, messages: [], interrupt: null, alert: null };
  if (!p.map || p.fight || p.encounter || p.captive || p.dead) return res;
  let left = minutes;
  while (left > 0) {
    const chunk = Math.min(CHUNK, left);
    const moving = p.map.path.length > 0 && !activity;
    let walked = 0;
    if (moving) {
      const w = walk(state, rng, chunk);
      walked = w.walked;
      res.messages.push(...w.events);
      if (w.arrived && walked > 0) res.interrupt = "arrived";
    }
    const act: Activity = activity ?? (walked > 0 ? { kind: "travel", effort: terrainEffort(state) } : { kind: "idle", effort: 0.8 });
    const adv = advancePlayer(state, rng, chunk, act);
    left -= chunk;
    res.minutes += chunk;
    if (adv.interrupted) { res.interrupt = adv.interrupted; res.messages.push(adv.message ?? ""); break; }
    if (state.weather.kind === "Storm") state.island.lastStorm = toDate(state.time).dayIndex;
    spawnGroups(state, rng, chunk / 60);
    const ev = moveGroups(state, rng, chunk, moving && !hiding);
    for (const g of ev.spotted) {
      const def = cdef(g);
      if (hostile(g)) {
        res.messages.push(`You spot ${groupName(g)} to the ${direction(state, g)}. ${g.aware && g.state === "hunt" ? "They've seen you, and they're coming!" : "They haven't noticed you."}`);
        if (!res.alert) res.alert = g;
      } else res.messages.push(`You see ${groupName(g)} to the ${direction(state, g)}.`);
      void def;
    }
    if (ev.contact) {
      startEncounter(state, rng, ev.contact);
      res.interrupt = "encounter";
      res.messages.push(p.encounter!.text);
      break;
    }
    if (res.alert) { res.interrupt = "alert"; break; }
    if (res.interrupt === "arrived") break;
  }
  return res;
}

function terrainEffort(state: GameState): number {
  const { x, y } = playerTile(state);
  const t = terrainAt(state.island, x, y);
  const b = bandOf(t);
  return b === "road" || b === "village" || b === "farmland" ? 1.1 : b === "deep" || b === "cliffs" ? 1.6 : 1.3;
}

// ---------- Encounters ----------
export function startEncounter(state: GameState, rng: Rng, g: Group): void {
  const p = state.player!;
  const def = cdef(g);
  const ambush = !g.seen;
  let demand: number | null = null;
  let text: string;
  if (def.behaviour === "robber") {
    demand = Math.max(5, Math.floor(p.money * 0.6));
    text = `${cap(groupName(g))} step out ${ambush ? "of nowhere" : "in front of you"}. "Your coin, kid. All of it${p.money < 5 ? ", or whatever you've got" : ""}. Or we take it the hard way."`;
  } else if (def.behaviour === "killer") {
    text = `${cap(groupName(g))} ${ambush ? "come at you out of the dark" : "see you watching them"}. Knives come out. "You saw nothing? Too bad."`;
  } else if (def.behaviour === "territorial") {
    text = `${cap(groupName(g))} ${ambush ? "bursts out of the undergrowth" : "lowers its head"} and charges!`;
  } else {
    text = `${cap(groupName(g))} ${ambush ? "come at you before you see them" : "close in around you"}!`;
  }
  p.encounter = { groupId: g.id, how: ambush ? "ambush" : "met", demand, text };
  p.map!.path = [];
  remember(p, `${ambush ? "Ambushed" : "Attacked"} by ${groupName(g)} in the ${TERRAIN[terrainAt(state.island, p.map!.x, p.map!.y)].name.toLowerCase()}${isNight(state) ? " at night" : ""}`);
  void rng;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface EncounterOption {
  kind: "fight" | "run" | "talk" | "pay" | "surrender";
  label: string;
  detail: string;
}

export function encounterOptions(state: GameState): EncounterOption[] {
  const p = state.player!;
  const e = p.encounter!;
  const g = groupAt(state, e.groupId);
  if (!g) return [];
  const def = cdef(g);
  const opts: EncounterOption[] = [{ kind: "fight", label: "Fight", detail: e.how === "ambush" ? "They get the first blow." : "Stand your ground." }];
  opts.push({ kind: "run", label: "Run", detail: def.speed > 8 ? "They look faster than you." : "You might outrun them." });
  if (def.human) {
    if (e.demand !== null && p.money >= 1) opts.push({ kind: "pay", label: `Pay ${Math.min(e.demand, Math.floor(p.money))} b`, detail: "Hand over the coin. They'll probably leave you alone." });
    opts.push({ kind: "talk", label: def.behaviour === "killer" ? "Swear you saw nothing" : "Talk your way out", detail: "Persuasion, Deception, Charisma." });
    if (def.behaviour === "robber") opts.push({ kind: "surrender", label: "Give up", detail: "They take everything, maybe your weapon too." });
  }
  return opts;
}

export function resolveEncounter(state: GameState, rng: Rng, kind: EncounterOption["kind"]): string[] {
  const p = state.player!;
  const e = p.encounter;
  if (!e) return [];
  const g = groupAt(state, e.groupId);
  if (!g) { p.encounter = null; return ["They're gone."]; }
  const def = cdef(g);
  const leave = () => {
    g.state = "wander";
    g.aware = false;
    const home = state.island.sites.find((s) => s.id === g.home);
    if (home) { g.tx = home.x + 0.5; g.ty = home.y + 0.5; }
    p.encounter = null;
  };
  switch (kind) {
    case "fight":
      p.fight = startFight(p, g, e.how === "ambush" ? "them" : null);
      p.encounter = null;
      return [];
    case "run": {
      const mySpeed = 4 * (0.85 + p.skills.athletics.level / 250 + p.attributes.endurance.level / 250);
      const chance = Math.max(0.03, Math.min(0.92, 0.4 + (mySpeed - def.speed) / def.speed + p.skills.stealth.level / 300 + TERRAIN[terrainAt(state.island, p.map!.x, p.map!.y)].cover * 0.2 - (e.how === "ambush" ? 0.15 : 0)));
      trainSkill(p, "athletics", 1, state.time, 25);
      p.needs.energy = Math.max(1, p.needs.energy - 6);
      if (rng.chance(chance)) {
        // Run a couple of tiles away.
        const dx = p.map!.x + 0.5 - g.x, dy = p.map!.y + 0.5 - g.y;
        const d = Math.hypot(dx, dy) || 1;
        for (let k = 3; k >= 1; k--) {
          const nx = Math.round(p.map!.x + (dx / d) * k), ny = Math.round(p.map!.y + (dy / d) * k);
          if (terrainAt(state.island, nx, ny) !== "sea") { p.map!.x = nx; p.map!.y = ny; break; }
        }
        g.aware = false;
        g.state = "wander";
        p.encounter = null;
        return ["You run like you've never run before, crash through the brush, and lose them."];
      }
      p.fight = startFight(p, g, "them");
      p.encounter = null;
      return ["You run, but they run you down."];
    }
    case "pay": {
      const amt = Math.min(e.demand ?? 0, Math.floor(p.money));
      p.money -= amt;
      leave();
      remember(p, `Paid ${amt} b to bandits`);
      addLog(state, "you", `You paid ${amt} b to bandits to be left alone.`);
      return [`You hand over ${amt} b. They count it, laugh, and let you go.`];
    }
    case "surrender": {
      const took = Math.floor(p.money);
      p.money -= took;
      leave();
      remember(p, "Robbed by bandits");
      return [`You give up. They take ${took} b and shove you into the mud.`];
    }
    case "talk": {
      const skill = def.behaviour === "killer" ? p.skills.deception.level : p.skills.persuasion.level;
      const chance = Math.max(0.03, Math.min(0.7, 0.08 + skill / 120 + p.attributes.charisma.level / 200 + (playerTier(p) - def.tier) * 0.1));
      trainSkill(p, def.behaviour === "killer" ? "deception" : "persuasion", 1, state.time, 25);
      if (rng.chance(chance)) {
        leave();
        return [def.behaviour === "killer" ? "\"...Get out of here. If we see you again, you're fish food.\"" : "Somehow you talk fast enough. They lose interest and wave you off."];
      }
      p.fight = startFight(p, g, "them");
      p.encounter = null;
      return ["They're not buying it."];
    }
  }
}

// ---------- Things to do out there ----------
export interface MapAction {
  id: string;
  label: string;
  detail: string;
  minutes: number;
  blocked: string | null;
  activity: Activity;
  run: (state: GameState, rng: Rng) => string[];
}

const FORAGE: Partial<Record<TerrainId, [GoodId, number][]>> = {
  edge: [["fruit", 0.5], ["vegetables", 0.4], ["firewood", 1]],
  deep: [["fruit", 0.6], ["vegetables", 0.6], ["firewood", 1.2]],
  beach: [["fish", 0.6], ["firewood", 0.6], ["salt", 0.15]],
  cliffs: [["eggs", 0.3], ["fish", 0.3]],
  farmland: [["vegetables", 0.2]],
  terraces: [["vegetables", 0.25], ["eggs", 0.1]],
  pines: [["firewood", 1.4], ["fruit", 0.3], ["vegetables", 0.3]],
  foothills: [["firewood", 0.4], ["iron", 0.05]],
  gorge: [["fish", 0.7], ["firewood", 0.5], ["vegetables", 0.3]],
  peaks: [["eggs", 0.2]],
  oasis: [["fruit", 0.8], ["vegetables", 0.3]],
  steppe: [["vegetables", 0.3], ["firewood", 0.3]],
  badlands: [["firewood", 0.2]],
  dunes: [],
  saltflats: [["salt", 0.6]],
};

export function mapActions(state: GameState): MapAction[] {
  const p = state.player!;
  if (!p.map) return [];
  const { x, y } = p.map;
  const t = terrainAt(state.island, x, y);
  const site = siteAt(state, x, y);
  const d = toDate(state.time);
  const season = d.season;
  const acts: MapAction[] = [];
  const add = (a: Omit<MapAction, "blocked"> & { blocked?: string | null }) => acts.push({ ...a, blocked: a.blocked ?? null });
  // Out on the water in your own boat.
  const boat = boatUnder(state);
  if (boat) {
    if (Math.hypot(x - state.island.vx, y - state.island.vy) <= 4) add({ id: "rowHome", label: "Row into the village docks", detail: `Tie the ${boat.name} up at the docks and go ashore.`, minutes: 15, activity: { kind: "travel", effort: 1 }, run: (s) => rowIntoHarbour(s) });
    if (dockNear(state) !== null) add({ id: "rowDock", label: "Tie up at your dock", detail: "Free mooring, out of the harbourmaster's sight.", minutes: 10, activity: { kind: "travel", effort: 1 }, run: (s) => mooreAtDock(s) });
    add({ id: "boatFish", label: "Fish over the side (2 h)", detail: "Deeper water than the rocks: better catches.", minutes: 120, activity: { kind: "work", effort: 0.8 }, blocked: state.weather.kind === "Storm" ? "Not in a storm." : null, run: (s, r) => fishFromBoat(s, r) });
    const food0 = edibleInInventory(p);
    if (food0.length) add({ id: "eat", label: "Eat from your bag", detail: "Eat until full.", minutes: 20, activity: { kind: "rest", effort: 0.7 }, blocked: p.needs.hunger > 92 ? "You're not hungry." : null, run: () => [eatFromBag(p)] });
    add({ id: "wait", label: "Drift for an hour", detail: "Ship the oars and watch the shore.", minutes: 60, activity: { kind: "idle", effort: 0.6 }, run: () => [] });
    return acts;
  }
  // Ships: your slipway, a hull you're working on, wrecks worth saving, patching your boats.
  const dockHere = p.building.bases.find((b) => b.structure === "dock" && b.x === x && b.y === y);
  if (dockHere && !state.sea.hull) for (const k of ["rowboat", "sloop", "ship"] as const)
    add({ id: `keel-${k}`, label: `Lay the keel of a ${VESSELS[k].name.toLowerCase()}`, detail: `${materialsText(VESSELS[k].build.materials)}, ${VESSELS[k].build.pitch} barrels of pitch, ~${VESSELS[k].build.hours} hours of work. Shipwright ${VESSELS[k].build.skills.shipwright}.`, minutes: 0, activity: { kind: "work", effort: 1 }, blocked: keelBlocker(state, k), run: (s, r) => [layKeel(s, r, k)] });
  const hull = state.sea.hull;
  if (hull && atHull(state)) {
    add({ id: "hullDeliver", label: `Add materials to the ${hull.name}`, detail: `Still needs ${hullNeedsText(hull)}.`, minutes: 10, activity: { kind: "work", effort: 1 }, blocked: hullReady(hull) ? "She has everything." : null, run: (s) => [deliverToHull(s)] });
    add({ id: "hullWork", label: `Work on the ${hull.name} (2 h)`, detail: `${Math.floor((hull.done / hull.need) * 100)}% done. Shipwright and Carpentry; your skill sets her quality.`, minutes: 120, activity: { kind: "work", effort: 1.5 }, blocked: hullWorkBlocker(state), run: (s, r) => workOnHull(s, r) });
  }
  const wreck = site ? derelictAt(state, site.id) : undefined;
  if (site && wreck && !(hull?.derelict === wreck.id)) {
    if (!wreck.found) add({ id: "derelictLook", label: "Look over the old hull", detail: "There's a ship's hull here, under the weed and sand.", minutes: 30, activity: { kind: "work", effort: 1 }, run: (s) => examineDerelict(s, site.id) });
    else add({ id: "derelictClaim", label: `Claim the ${derelictLabel(wreck).toLowerCase()} and start repairs`, detail: "Materials, pitch, weeks of work. Shipwright 25, or hire one.", minutes: 0, activity: { kind: "work", effort: 1 }, blocked: claimBlocker(state, site.id), run: (s, r) => [claimDerelict(s, r, site.id)] });
  }
  for (const tg of targetsHere(state)) {
    add({ id: `scout-${tg.key}`, label: `Watch ${tg.name} (2 h)`, detail: "Count the watch, learn when it changes. If they see you...", minutes: 120, activity: { kind: "rest", effort: 0.6 }, blocked: scoutBlocker(state, tg.key), run: (s, r) => scout(s, r, tg.key) });
    add({ id: `steal-${tg.key}`, label: `Steal ${tg.name}`, detail: `You, your crew and followers, at night. About ${Math.round(stealOdds(state, tg.key) * 100)}% to slip away unseen. You'd leave the island for good.`, minutes: 0, activity: { kind: "work", effort: 1 }, blocked: stealBlocker(state, tg.key), run: (s, r) => stealShip(s, r, tg.key) });
  }
  const patchable = [...boatsNearby(state)];
  for (const v of patchable) add({ id: `patch-${v.id}`, label: `Patch up the ${v.name} (1 h)`, detail: `Condition ${Math.round(v.condition)}%. A log of timber and a coil of rope.`, minutes: 60, activity: { kind: "work", effort: 1.2 }, blocked: selfRepairBlocker(state, v), run: (s) => [selfRepair(s, v)] });
  for (const v of boatsNearby(state)) add({ id: `board-${v.id}`, label: `Push off in the ${v.name}`, detail: "Back onto the water. Click along the coast to row.", minutes: 10, activity: { kind: "travel", effort: 1 }, blocked: rowBlocker(state, v), run: (s) => boardBoat(s, v.id) });
  if (atVillage(state)) {
    for (const v of state.sea.vessels.filter((x) => x.where === "harbour" && rowable(x))) add({ id: `launch-${v.id}`, label: `Take the ${v.name} out`, detail: "Row along the coast instead of walking. Nothing on land can follow you onto the water.", minutes: 20, activity: { kind: "travel", effort: 1 }, blocked: rowBlocker(state, v), run: (s) => launchFromHarbour(s, v.id) });
    add({ id: "enter", label: "Go into the village", detail: "Back to the streets you know.", minutes: 5, activity: { kind: "travel", effort: 1 }, run: (s) => [enterVillage(s)] });
  }
  const food = edibleInInventory(p);
  if (food.length) add({ id: "eat", label: "Eat from your bag", detail: `Eat until full (${food.map((g) => GOODS[g].name.toLowerCase()).join(", ")}).`, minutes: 20, activity: { kind: "rest", effort: 0.7 }, blocked: p.needs.hunger > 92 ? "You're not hungry." : null, run: () => [eatFromBag(p)] });
  if (p.health.injuries.some((i) => i.bleeding > 0 || (!i.treated && i.kind !== "infection" && i.kind !== "venom"))) {
    add({ id: "bandage", label: "Bandage your wounds", detail: "Uses a bandage. First Aid makes it work better.", minutes: 15, activity: { kind: "rest", effort: 0.7 }, blocked: (p.inventory.bandages ?? 0) >= 1 ? null : "You have no bandages.", run: (s, r) => [bandage(s, r, p)] });
  }
  if ((p.inventory.medicine ?? 0) >= 1 && p.health.injuries.some((i) => (i.kind === "infection" || i.kind === "venom") && !i.treated)) {
    add({ id: "medicine", label: "Take medicine", detail: "Fights venom and fever.", minutes: 5, activity: { kind: "rest", effort: 0.6 }, run: () => {
      p.inventory.medicine = (p.inventory.medicine ?? 0) - 1;
      if ((p.inventory.medicine ?? 0) < 0.01) delete p.inventory.medicine;
      for (const i of p.health.injuries) if (i.kind === "infection" || i.kind === "venom") i.treated = true;
      return ["You take the medicine. The burning eases."];
    } });
  }
  add({ id: "wait", label: "Wait an hour", detail: "Stay where you are and watch.", minutes: 60, activity: { kind: "idle", effort: 0.8 }, run: () => [] });
  add({ id: "hide", label: "Hide and watch (1 h)", detail: "Keep low and quiet. Harder for anything to notice you.", minutes: 60, activity: { kind: "rest", effort: 0.6 }, run: (s) => { trainSkill(s.player!, "stealth", 0.8, s.time, 25); return ["You stay hidden for an hour."]; } });
  add({
    id: "careful", label: p.map.careful ? "Stop searching carefully" : "Search carefully as you walk", detail: "Slower, but you notice more and find hidden places.", minutes: 0, activity: { kind: "idle", effort: 0.8 },
    run: (s) => { s.player!.map!.careful = !s.player!.map!.careful; return [s.player!.map!.careful ? "You'll move slowly and search as you go." : "You'll move at your normal pace."]; },
  });
  const forage = FORAGE[t];
  if (forage) {
    add({
      id: "forage", label: t === "beach" ? "Comb the beach" : "Forage", detail: t === "beach" ? "Shellfish, driftwood, whatever the sea left." : "Berries, roots, mushrooms, dead wood.", minutes: 90,
      activity: { kind: "work", effort: 1.1 }, blocked: t === "beach" && site?.kind === "tidePools" && !shoalsOpen(state) ? "The tide's in; the pools are under water." : null,
      run: (s, r) => forageRun(s, r, forage, season, site?.kind === "herbGlade" || site?.kind === "tidePools"),
    });
  }
  if (["edge", "deep", "farmland"].includes(bandOf(t))) {
    add({ id: "hunt", label: "Look for game", detail: "Search for tracks. Snares help with small game.", minutes: 90, activity: { kind: "work", effort: 1.2 }, run: (s, r) => huntSearch(s, r) });
  }
  // Training out in the wilds (design 05 §6): sand, cliffs, trees, the sea.
  const train = (id: string, label: string, detail: string, minutes: number, w: Omit<Workout, "hours">, blocked: string | null = null, extra?: (s: GameState) => void) =>
    add({ id, label, detail: `${detail} Stops helping past about ${w.ceiling}.`, minutes, activity: { kind: "train", effort: 1.8 }, blocked,
      run: (s, r) => { extra?.(s); return [`${label}: done.`, ...workout(s, r, { ...w, hours: minutes / 60 })]; } });
  const storm = state.weather.kind === "Storm";
  if (t === "beach") {
    train("sprints", "Sand sprints (1 h)", "Running in soft sand. Legs and lungs.", 60, { attrs: { endurance: 1, agility: 0.6 }, skills: { athletics: 1.5 }, ceiling: 35, strain: 1, risk: 0.01 });
    train("shallows", "Swim in the shallows (1 h)", "Safe, and soon too easy.", 60, { attrs: { endurance: 0.6 }, skills: { swimming: 2 }, ceiling: 15, strain: 0.6, risk: 0 }, storm ? "Not in a storm." : null, (s) => count(s.player!, "seaHours"));
    train("offshore", "Swim out to the rocks (1 h)", "Out past the breakers and back. Needs Swimming 20.", 60, { attrs: { endurance: 1.2, strength: 0.4 }, skills: { swimming: 2.5 }, ceiling: 50, strain: 1.2, risk: 0.03, injury: "crush" },
      p.skills.swimming.level < 20 ? "You're not a strong enough swimmer yet (Swimming 20)." : storm ? "Not in a storm." : null, (s) => count(s.player!, "seaHours"));
    if (state.weather.kind === "Windy" || storm) {
      train("roughSea", "Swim in the rough sea (1 h)", "Waves like walls. Needs Swimming 40. People drown doing this.", 60, { attrs: { endurance: 1.5, strength: 0.8, toughness: 0.4 }, skills: { swimming: 3 }, ceiling: 65, strain: 1.5, risk: storm ? 0.2 : 0.08, injury: "crush", sevBias: 0.25 },
        p.skills.swimming.level < 40 ? "You'd drown (Swimming 40)." : null, (s) => count(s.player!, "seaHours"));
    }
  }
  if (t === "foothills" || t === "peaks") {
    train("mountainRun", "Run the mountain paths (1 h)", "Thin air, steep ground. The hardest running there is.", 60, { attrs: { endurance: 1.4, agility: 0.5, strength: 0.4 }, skills: { athletics: 1.8 }, ceiling: 55, strain: 1.4, risk: 0.03, injury: "sprain" },
      state.weather.kind === "Snow" || storm ? "Not in this weather." : null);
  }
  if (t === "foothills" || site?.kind === "quarry") {
    train("bouldersHills", "Lift boulders (1 h)", "Quarry stone from 60 to 120 kg. Needs Strength 25. Backs break this way.", 60, { attrs: { strength: 1.8, toughness: 1 }, skills: { labouring: 0.5 }, ceiling: 60, strain: 1.6, risk: 0.06, injury: "crush" },
      p.attributes.strength.level < 25 ? "You can't even shift them yet (Strength 25)." : null);
  }
  if (site?.kind === "waterfall") {
    train("waterfall", "Stand under the waterfall (1 h)", "Tons of icy water on your shoulders. Needs Toughness 20. People drown here.", 60, { attrs: { toughness: 1.6, strength: 1, endurance: 0.6 }, ceiling: 55, strain: 1.5, risk: 0.05, injury: "crush", sevBias: 0.15 },
      p.attributes.toughness.level < 20 ? "It would knock you flat (Toughness 20)." : state.weather.kind === "Snow" ? "The pool is half ice." : null);
  }
  if (TERRAIN[t].water || site?.kind === "forgottenWell") {
    add({ id: "drink", label: site?.kind === "forgottenWell" ? "Draw water from the well" : "Drink and fill up", detail: "Fresh water.", minutes: 15, activity: { kind: "rest", effort: 0.6 },
      run: (s) => { const pl = s.player!; pl.body.water = 100; if (hasKit(pl, "waterskin")) pl.body.skin = 2; return [`You drink until your belly sloshes${hasKit(pl, "waterskin") ? " and fill your waterskin" : ""}.`]; } });
  }
  if (state.village.area === "desertSteppe" && hasKit(p, "waterskin")) {
    add({ id: "skin", label: `Drink from your waterskin (${p.body.skin} left)`, detail: "Fill it at the oasis, a river or a well.", minutes: 5, activity: { kind: "rest", effort: 0.6 },
      blocked: p.body.skin <= 0 ? "It's empty." : p.body.water > 80 ? "You're not thirsty." : null, run: (s) => { const pl = s.player!; pl.body.skin--; pl.body.water = Math.min(100, pl.body.water + 50); return ["Warm, leathery water. Wonderful."]; } });
  }
  if (t === "gorge") {
    add({ id: "riverFish", label: "Fish the river", detail: "Trout in the pools below the falls.", minutes: 120, activity: { kind: "work", effort: 0.8 }, run: (s, r) => fishRun(s, r) });
  }
  if (site?.kind === "oldMine") {
    add({ id: "mineSearch", label: "Search the abandoned mine", detail: "Ore, tools, and the things miners left behind. Bad air. Rotten beams.", minutes: 90, activity: { kind: "work", effort: 1.4 }, run: (s, r) => mineRun(s, r) });
  }
  if (site?.kind === "ruins") {
    add({ id: "ruinsSearch", label: "Search the ruins", detail: "Old coins, carvings, maybe more. Some floors aren't floors.", minutes: 120, activity: { kind: "work", effort: 1.3 }, run: (s, r) => ruinsRun(s, r) });
  }
  if (site?.kind === "eagleNest") {
    add({ id: "nest", label: "Climb to the nest for eggs", detail: "Needs Climbing 20. The eagle will come back.", minutes: 60, activity: { kind: "work", effort: 1.5 },
      blocked: p.skills.climbing.level < 20 ? "Too high for you (Climbing 20)." : null, run: (s, r) => nestRun(s, r) });
  }
  if (t === "cliffs") {
    train("cliffRun", "Run the cliff paths (1 h)", "Up and down steep paths.", 60, { attrs: { endurance: 1.1, agility: 0.6, strength: 0.3 }, skills: { athletics: 1.6 }, ceiling: 40, strain: 1.1, risk: 0.02, injury: "sprain" });
    train("cliffClimb", "Climb the cliffs (1 h)", "Fingers in the cracks, the sea below. Needs Climbing 15. Falling can kill.", 60, { attrs: { agility: 1, strength: 0.8 }, skills: { climbing: 2.5 }, ceiling: 55, strain: 1.2, risk: 0.05, injury: "crush", sevBias: 0.2 },
      p.skills.climbing.level < 15 ? "Too dangerous for you yet (Climbing 15)." : state.weather.kind === "Rain" || storm ? "Not on wet rock." : null);
    train("boulders", "Lift boulders (1 h)", "Rocks from 60 to 120 kg. Needs Strength 25. Backs break this way.", 60, { attrs: { strength: 1.8, toughness: 1 }, skills: { labouring: 0.5 }, ceiling: 60, strain: 1.6, risk: 0.06, injury: "crush" },
      p.attributes.strength.level < 25 ? "You can't even shift them yet (Strength 25)." : null);
  }
  if (t === "edge" || t === "deep" || t === "pines" || t === "oasis") {
    train("treeClimb", "Climb trees (1 h)", "Branch to branch.", 60, { attrs: { agility: 0.9, strength: 0.6 }, skills: { climbing: 2 }, ceiling: 30, strain: 0.9, risk: 0.02, injury: "sprain" });
  }
  // Boosters you carry.
  for (const id of Object.keys(p.boosters) as BoosterId[]) {
    if ((p.boosters[id] ?? 0) < 1) continue;
    add({ id: `boost-${id}`, label: `Use: ${(BOOSTERS[id] as BoosterDef).name} (${p.boosters[id]})`, detail: (BOOSTERS[id] as BoosterDef).description, minutes: 5, activity: { kind: "rest", effort: 0.6 }, run: (s) => [useBooster(s, s.player!, id)] });
  }
  if (t === "beach") {
    add({ id: "stones", label: "Pick up sling stones", detail: `Smooth, round ones. You have ${p.combat.ammo.stones ?? 0}.`, minutes: 30, activity: { kind: "work", effort: 0.7 },
      blocked: (p.combat.ammo.stones ?? 0) >= 60 ? "Your pockets are full of stones." : null,
      run: (s, r) => { const n = r.int(8, 15); s.player!.combat.ammo.stones = (s.player!.combat.ammo.stones ?? 0) + n; return [`You pick out ${n} good stones.`]; } });
  }
  if (t === "beach" || t === "cliffs") {
    add({ id: "fish", label: "Fish from the rocks", detail: "A line and some patience.", minutes: 120, activity: { kind: "work", effort: 0.8 }, blocked: state.weather.kind === "Storm" ? "Not in a storm." : null, run: (s, r) => fishRun(s, r) });
  }
  // Contract work here.
  for (const c of contractsAtTile(state)) {
    if (c.kind === "deliver") add({ id: `deliver:${c.id}`, label: "Hand over the parcel", detail: c.title, minutes: 15, activity: { kind: "social", effort: 0.6 }, run: () => { c.status = "ready"; return ["Someone takes the parcel without a word and signs for it. Collect your pay at the notice board."]; } });
    if (c.kind === "investigate") {
      const night = isNight(state);
      add({ id: `watch:${c.id}`, label: "Watch the cove from cover", detail: night ? "Stay hidden. Stealth matters." : "Nothing happens here by day.", minutes: 120, activity: { kind: "rest", effort: 0.6 }, blocked: night ? null : "Come back at night.",
        run: (s, r) => watchCove(s, r, c.id) });
    }
    if (c.kind === "find") add({ id: `find:${c.id}`, label: "Search the area", detail: c.title, minutes: 30, activity: { kind: "work", effort: 1.1 }, run: (s) => findChild(s, c.id) });
  }
  if (site && (site.loot?.length ?? 0) > 0) {
    add({ id: "search", label: `Search the ${SITES[site.kind].name.toLowerCase()}`, detail: "Something was left here.", minutes: 45, activity: { kind: "work", effort: 1.2 }, run: (s, r) => searchSite(s, r, site.id) });
  }
  if (site?.kind === "wreck") {
    add({ id: "salvage", label: "Salvage the wreck", detail: "Best after a storm. Only at low tide.", minutes: 120, activity: { kind: "work", effort: 1.5 }, blocked: shoalsOpen(state) ? null : "The tide is in.", run: (s, r) => salvageRun(s, r) });
  }
  if (site?.kind === "beeTrees") {
    add({ id: "honey", label: "Take honey", detail: "You will get stung. Bears like honey too.", minutes: 45, activity: { kind: "work", effort: 1.3 }, run: (s, r) => honeyRun(s, r) });
  }
  if (site?.kind === "seaCave") {
    add({ id: "cave", label: "Search the sea cave", detail: "Things wash in. Get out before the tide comes back.", minutes: 60, activity: { kind: "work", effort: 1.2 }, blocked: shoalsOpen(state) ? null : "The cave is flooded.", run: (s, r) => caveRun(s, r) });
  }
  if (site?.kind === "hermitHut") {
    add({ id: "hermit", label: "Knock on the hermit's door", detail: "Someone lives out here alone.", minutes: 30, activity: { kind: "social", effort: 0.6 }, run: (s, r) => hermitRun(s, r) });
  }
  // Building (design 10): your caches and bases, and what you could build here.
  const base = baseHere(state);
  if (base) {
    const nm = baseName(base);
    if (base.project) {
      const pr = base.project;
      const what = pr.kind === "structure" ? sdef(pr.target as StructureId).name.toLowerCase() : fdef(pr.target as FittingId).name.toLowerCase();
      if (Object.keys(missing(pr)).length) add({ id: "deliver", label: `Add materials to the ${what}`, detail: `Still needed: ${materialsText(missing(pr))}. From your bag or what's stored here. (Heavy loads: have them carted from the village's carpenter.)`, minutes: 10, activity: { kind: "work", effort: 1 }, run: (s) => [deliver(s, base)] });
      add({ id: "build", label: `Work on the ${what} (2 h)`, detail: `${Math.floor((pr.done / pr.need) * 100)}% done (${Math.ceil(pr.need - pr.done)} hours left at your pace or more). Needs tools.`, minutes: 120, activity: { kind: "work", effort: 1.6 }, blocked: workBlocker(state, base), run: (s, r) => work(s, r, base) });
    }
    if (base.structure && sdef(base.structure).sleep > 0) {
      const wake = d.hour < 6 ? 6 * 60 - (d.hour * 60 + d.minute) : 24 * 60 - (d.hour * 60 + d.minute) + 6 * 60;
      const q = sleepQuality(state, base);
      add({ id: "sleepBase", label: `Sleep in your ${nm}`, detail: `Until 6:00. Sleep quality ${Math.round(q * 100)}%. Safer than a camp.`, minutes: Math.max(60, Math.min(600, wake)),
        activity: { kind: "sleep", effort: 0, sleepQuality: q }, blocked: p.needs.energy > 75 && d.hour >= 7 && d.hour < 20 ? "You're not tired enough." : null,
        run: (s) => { count(s.player!, "wildNights"); return [`You wake in your ${nm}.`]; } });
    }
    if (base.structure && base.condition < 95) add({ id: "repair", label: `Repair your ${nm} (1 h)`, detail: `Condition ${Math.round(base.condition)}%. Uses a log of timber.`, minutes: 60, activity: { kind: "work", effort: 1.4 }, blocked: repairBlocker(state, base), run: (s) => [repair(s, base)] });
    if (base.fittings.includes("waterBarrel")) add({ id: "barrel", label: "Drink from the water barrel", detail: "Fresh water.", minutes: 5, activity: { kind: "rest", effort: 0.6 }, run: (s) => { s.player!.body.water = 100; if (hasKit(s.player!, "waterskin")) s.player!.body.skin = 2; return ["Cool water from your own barrel."]; } });
    if (base.fittings.includes("workbench")) add({ id: "bench", label: "Work at your bench (2 h)", detail: "Practise carpentry.", minutes: 120, activity: { kind: "work", effort: 1.1 }, run: (s) => { trainSkill(s.player!, "carpentry", 4, s.time, 45); trainSkill(s.player!, "construction", 1, s.time, 35); return ["Joints, dovetails, a stool that doesn't wobble."]; } });
    if (base.fittings.includes("trainingYard")) {
      train("yardLogs", "Train in your yard: logs (1 h)", "Your own logs and posts.", 60, { attrs: { strength: 1.5, toughness: 0.8, endurance: 0.6 }, ceiling: 40, strain: 1.3, risk: 0.02 });
      train("yardPost", "Train in your yard: striking post (1 h)", "Brawler XP until level 15.", 60, { attrs: { toughness: 1 }, style: { style: "brawler", xp: 7, upTo: 15 }, ceiling: 30, strain: 1, risk: 0.04, injury: "bruise" });
    }
  }
  for (const o of buildOptions(state)) {
    const sd = sdef(o.target);
    add({ id: `site-${o.target}`, label: base ? `Upgrade to a ${sd.name.toLowerCase()}` : `Build a ${sd.name.toLowerCase()} here`, detail: `${sd.description} Needs ${materialsText(sd.materials)} and about ${sd.hours} hours of work.`, minutes: 15, activity: { kind: "work", effort: 0.8 }, blocked: o.blocked, run: (s) => [startStructure(s, o.target)] });
  }
  if (t !== "village" && t !== "shoals") {
    if (!p.camp) {
      add({ id: "camp", label: hasKit(p, "tinderbox") ? "Make camp (with a fire)" : "Make camp", detail: hasKit(p, "tinderbox") ? "A fire keeps animals away and you warm, but people can see it." : "No tinderbox: no fire.", minutes: 30, activity: { kind: "work", effort: 1 }, run: (s) => makeCamp(s, true) });
      if (hasKit(p, "tinderbox")) add({ id: "campDark", label: "Make a dark camp", detail: "No fire. Colder, but nobody sees you from afar.", minutes: 20, activity: { kind: "work", effort: 1 }, run: (s) => makeCamp(s, false) });
    } else {
      const wake = d.hour < 6 ? 6 * 60 - (d.hour * 60 + d.minute) : 24 * 60 - (d.hour * 60 + d.minute) + 6 * 60;
      const q = Math.min(0.95, 0.45 + p.skills.camping.level / 100 + (hasKit(p, "bedroll") ? 0.25 : 0) - (p.camp.fire ? 0 : 0.1) - (state.weather.kind === "Rain" || state.weather.kind === "Storm" ? 0.15 : 0));
      add({
        id: "sleep", label: "Sleep at camp", detail: `Until 6:00 (at most 10 hours). Sleep quality ${Math.round(q * 100)}%.`, minutes: Math.max(60, Math.min(600, wake)),
        activity: { kind: "sleep", effort: 0, sleepQuality: q }, blocked: p.needs.energy > 75 && d.hour >= 7 && d.hour < 20 ? "You're not tired enough." : null,
        run: (s) => { trainSkill(s.player!, "camping", 1.5, s.time, 30); count(s.player!, "wildNights"); return ["You wake at your camp."]; },
      });
      add({ id: "breakCamp", label: "Break camp", detail: "Pack up.", minutes: 10, activity: { kind: "work", effort: 1 }, run: (s) => { s.player!.camp = null; return ["You pack up your camp."]; } });
    }
  }
  void SITES;
  return acts;
}

export function performMapAction(state: GameState, rng: Rng, a: MapAction): TickResult & { lines: string[] } {
  const p = state.player!;
  if (a.blocked) return { minutes: 0, messages: [a.blocked], interrupt: null, alert: null, lines: [] };
  if (a.minutes === 0 || a.id === "enter") {
    const lines = a.run(state, rng);
    if (a.minutes) advancePlayer(state, rng, a.minutes, a.activity);
    return { minutes: a.minutes, messages: [], interrupt: null, alert: null, lines };
  }
  p.map!.path = [];
  const r = islandTick(state, rng, a.minutes, a.activity, a.id === "hide");
  if (r.interrupt === "encounter" || r.interrupt === "dead" || r.interrupt === "collapse") return { ...r, lines: [`(${a.label}: interrupted.)`] };
  // Spotting something doesn't stop most work; you finish and then decide.
  const lines = a.run(state, rng);
  for (const l of lines) addLog(state, "you", l);
  return { ...r, lines };
}

function forageRun(state: GameState, rng: Rng, table: [GoodId, number][], season: string, rich: boolean): string[] {
  const p = state.player!;
  const skill = p.skills.foraging.level + p.skills.herbalism.level * 0.5 + p.attributes.perception.level * 0.5;
  const seasonMult = season === "Winter" ? 0.3 : season === "Autumn" ? 1.4 : season === "Spring" ? 0.8 : 1.1;
  const got: string[] = [];
  const scav = [1, 1.15, 1.3, 1.5][talent(p, "scavenger")]!;
  for (const [good, base] of table) {
    let q = base * (0.4 + skill / 40) * seasonMult * (rich ? 1.8 : 1) * (0.5 + rng.next()) * scav;
    if (good === "firewood" || good === "salt") q = base * (0.6 + rng.next() * 0.6);
    q = Math.round(q * 10) / 10;
    if (q >= 0.1) {
      p.inventory[good] = Math.round(((p.inventory[good] ?? 0) + q) * 10) / 10;
      got.push(`${q} ${GOODS[good].name.toLowerCase()}`);
    }
  }
  if (rich && rng.chance(0.25 + p.skills.herbalism.level / 100)) {
    p.inventory.medicine = (p.inventory.medicine ?? 0) + 1;
    got.push("a handful of bitterroot (works like medicine)");
  }
  trainSkill(p, "foraging", 1.5, state.time, 30);
  trainSkill(p, "herbalism", 0.5, state.time, 25);
  if (got.length) count(p, "finds", got.length);
  return got.length ? [`You gathered ${got.join(", ")}.`] : ["You found nothing worth carrying."];
}

function huntSearch(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const { x, y } = p.map!;
  const t = terrainAt(state.island, x, y);
  const skill = p.skills.hunting.level + p.skills.tracking.level + p.attributes.perception.level * 0.5;
  trainSkill(p, "tracking", 1.2, state.time, 30);
  trainSkill(p, "hunting", 0.8, state.time, 30);
  const lines: string[] = [];
  if (hasKit(p, "snares") && rng.chance(0.25 + p.skills.trapping.level / 100)) {
    const q = Math.round((0.6 + rng.next() * 0.6) * 10) / 10;
    p.inventory.meat = Math.round(((p.inventory.meat ?? 0) + q) * 10) / 10;
    lines.push(`Your snares caught a rabbit: ${q} kg of meat.`);
    trainSkill(p, "trapping", 1.5, state.time, 30);
  }
  const dusk = toDate(state.time).hour < 9 || toDate(state.time).hour >= 17;
  const chance = Math.min(0.85, 0.2 + skill / 120 + (dusk ? 0.15 : 0) + talent(p, "patientHunter") * 0.05);
  if (!rng.chance(chance)) return [...lines, "You find old tracks, but nothing fresh."];
  const fauna = FAUNA[state.village.area];
  const b = bandOf(t);
  const prey: CreatureId = b === "farmland" ? fauna.small : b === "deep" ? rng.pick([...fauna.game, fauna.small]) : rng.pick([fauna.small, fauna.small, fauna.game[0]!]);
  const g = makeGroup(state, rng, prey, { x, y }, { x, y, r: 2.2 });
  if (!g) return [...lines, "You find fresh tracks, but lose them."];
  if (Math.hypot(g.x - (x + 0.5), g.y - (y + 0.5)) < 0.8) { g.x = x + 1.6; g.y = y + 0.5; }
  g.seen = true;
  state.island.groups.push(g);
  return [...lines, `Fresh tracks. You spot ${groupName(g)} to the ${direction(state, g)}. Stalk it from the map (click it).`];
}

/** Sneak up on a group you can see and strike first. Prey becomes a hunt. */
export function stalk(state: GameState, rng: Rng, groupId: number): string[] {
  const p = state.player!;
  const g = groupAt(state, groupId);
  if (!g || !p.map) return ["It's gone."];
  const def = cdef(g);
  const d = Math.hypot(g.x - (p.map.x + 0.5), g.y - (p.map.y + 0.5));
  if (d > 2.5) return ["It's too far. Get closer first."];
  const cover = TERRAIN[terrainAt(state.island, p.map.x, p.map.y)].cover;
  const chance = Math.max(0.05, Math.min(0.9, 0.35 + p.skills.stealth.level / 120 + p.skills.hunting.level / 150 + cover * 0.3 - def.sight / 12 - (g.aware ? 0.4 : 0)));
  advancePlayer(state, rng, Math.round(10 + d * 10), { kind: "travel", effort: 1.2 });
  trainSkill(p, "stealth", 1, state.time, 25);
  if (!rng.chance(chance)) {
    g.aware = true;
    if (def.behaviour === "flee") { g.state = "flee"; return [`The ${def.name.toLowerCase()} hears you and bolts.`]; }
    p.fight = startFight(p, g, null, def.behaviour === "defend");
    return [`The ${def.name.toLowerCase()} turns to face you.`];
  }
  p.fight = startFight(p, g, "you", def.behaviour === "flee" || def.behaviour === "defend");
  return [`You creep close without a sound, and strike.`];
}

function fishRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const q = Math.round(Math.max(0, (0.3 + p.skills.fishing.level / 30) * (0.4 + rng.next()) * state.village.resources.fish) * 10) / 10;
  trainSkill(p, "fishing", 1.5, state.time, 35);
  count(p, "seaHours", 2);
  if (q < 0.2) return ["Not a single bite."];
  p.inventory.fish = Math.round(((p.inventory.fish ?? 0) + q) * 10) / 10;
  return [`You caught ${q} kg of fish.`];
}

function salvageRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const fresh = toDate(state.time).dayIndex - state.island.lastStorm <= 3;
  const lines: string[] = [];
  const rolls = fresh ? 3 : 1;
  const table: [GoodId, number][] = [["rope", 1], ["timber", 1], ["iron", 0.5], ["cloth", 0.5], ["tools", 0.4], ["rum", 0.4]];
  for (let i = 0; i < rolls; i++) {
    if (!rng.chance(0.45 + p.attributes.perception.level / 200)) continue;
    const [good, q0] = rng.pick(table);
    const q = Math.round(q0 * [1, 1.15, 1.3, 1.5][talent(p, "scavenger")]! * 10) / 10;
    p.inventory[good] = Math.round(((p.inventory[good] ?? 0) + q) * 10) / 10;
    count(p, "finds");
    lines.push(`${q} ${GOODS[good].name.toLowerCase()}`);
  }
  if (fresh && rng.chance(0.1)) {
    p.combat.gear.push({ uid: p.combat.nextGearId++, id: "cutlass", quality: 0.7, edge: 30 });
    lines.push("a rusty cutlass");
  }
  if (rng.chance(fresh ? 0.25 : 0.1)) { const c = rng.int(5, 40); p.money += c; lines.push(`${c} b in old coins`); }
  if (rng.chance(0.08)) lines.push(`and a nasty cut: ${injure(p, rng, "cut")}`);
  trainAttribute(p, "strength", 0.6, state.time, 30);
  trainSkill(p, "swimming", 0.8, state.time, 30);
  return lines.length ? [`From the wreck you salvage: ${lines.join(", ")}.`] : [fresh ? "The storm stirred things up, but you find nothing useful." : "Picked clean. Maybe after the next storm."];
}

function honeyRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const q = Math.round((0.5 + rng.next() * 1.5) * 10) / 10;
  p.inventory.honey = Math.round(((p.inventory.honey ?? 0) + q) * 10) / 10;
  const lines = [`You get ${q} jars' worth of honey.`];
  if (rng.chance(0.6 - p.skills.foraging.level / 200)) lines.push(`You're stung all over: ${injure(p, rng, "bruise")}.`);
  if (rng.chance(0.15) && state.island.sites.some((s) => s.kind === "bearCave")) {
    const g = makeGroup(state, rng, FAUNA[state.village.area].big, { x: p.map!.x, y: p.map!.y }, { x: p.map!.x, y: p.map!.y, r: 4 });
    if (g) { state.island.groups.push(g); lines.push("Somewhere close, something big snorts."); }
  }
  return lines;
}

function caveRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const lines: string[] = [];
  if (rng.chance(0.3)) { const c = rng.int(2, 30); p.money += c; lines.push(`You find ${c} b in coins wedged between rocks.`); }
  if (rng.chance(0.3)) { p.inventory.rope = (p.inventory.rope ?? 0) + 1; lines.push("A coil of washed-up rope."); }
  if (rng.chance(0.2)) { p.inventory.fish = (p.inventory.fish ?? 0) + 1; lines.push("A fish trapped in a pool."); }
  if (rng.chance(0.15) && !shoalsOpen(state)) lines.push(`The water rises fast. You scramble out: ${injure(p, rng, "cut")}.`);
  trainSkill(p, "climbing", 1.2, state.time, 30);
  if (lines.length) count(p, "finds", lines.length);
  return lines.length ? lines : ["Wet rocks, crabs, nothing else."];
}

function mineRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const lines: string[] = [];
  const scav = [1, 1.15, 1.3, 1.5][talent(p, "scavenger")]!;
  if (rng.chance(0.5)) { const q = Math.round((0.3 + rng.next() * 0.6) * scav * 10) / 10; p.inventory.iron = Math.round(((p.inventory.iron ?? 0) + q) * 10) / 10; lines.push(`${q} iron from an old ore cart`); }
  if (rng.chance(0.25)) { p.inventory.tools = (p.inventory.tools ?? 0) + 1; lines.push("a rusty but usable pick"); }
  if (rng.chance(0.2)) { const c = rng.int(3, 35); p.money += c; lines.push(`${c} b in a dead miner's purse`); }
  trainSkill(p, "mining", 1.5, state.time, 30);
  if (lines.length) count(p, "finds", lines.length);
  const out = lines.length ? [`In the dark you find: ${lines.join(", ")}.`] : ["Dust, broken rails, nothing worth carrying."];
  if (rng.chance(0.1)) out.push(`A beam gives way: ${injure(p, rng, "crush", 0.1)}.`);
  if (rng.chance(0.06)) { p.needs.energy = Math.max(0, p.needs.energy - 30); out.push("The air goes bad. You stagger out dizzy and sick."); }
  return out;
}

function ruinsRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const lines: string[] = [];
  if (rng.chance(0.35)) { const c = rng.int(5, 50); p.money += c; lines.push(`${c} b in strange old coins`); }
  trainSkill(p, "history", 1.2, state.time, 40);
  trainAttribute(p, "perception", 0.5, state.time, 30);
  if (rng.chance(0.05)) {
    const item = newItem(state, rng.pick(["carvedIdol", "silverCompass", "talesBook"] as GearId[]), 0.8 + rng.next() * 0.3);
    p.combat.gear.push(item);
    lines.push(`${(GEAR[item.id] as GearDef).name.toLowerCase()}, buried under a fallen column`);
    addDeed(state, { who: p.name, whoId: -1, what: `found ${(GEAR[item.id] as GearDef).name.toLowerCase()} in the ancient ruins`, tier: 0, rarity: (GEAR[item.id] as GearDef).rarity ?? "Common", where: "the ruins", kind: "find" });
  }
  if (lines.length) count(p, "finds", lines.length);
  const out = lines.length ? [`Among the stones: ${lines.join(", ")}.`] : ["Carvings you can't read, and sand in everything."];
  if (rng.chance(0.08)) out.push(`The floor gives way under you: ${injure(p, rng, "crush", 0.15)}.`);
  return out;
}

function nestRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  trainSkill(p, "climbing", 2, state.time, 40);
  const out: string[] = [];
  if (rng.chance(0.6)) { p.inventory.eggs = (p.inventory.eggs ?? 0) + 1; out.push("You get a clutch of huge eggs into your shirt."); }
  else out.push("The nest is empty this time.");
  const g = makeGroup(state, rng, "eagle", { x: p.map!.x, y: p.map!.y }, { x: p.map!.x, y: p.map!.y, r: 2 });
  if (g && rng.chance(0.5)) { g.x = p.map!.x + 0.5; g.y = p.map!.y + 0.5; g.aware = true; g.state = "hunt"; state.island.groups.push(g); startEncounter(state, rng, g); out.push("A shriek above you: the eagle is back.", p.encounter!.text); }
  if (rng.chance(0.06)) out.push(`You slip on the way down: ${injure(p, rng, "crush", 0.2)}.`);
  return out;
}

function hermitRun(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const lines = [rng.pick([
    "An old man opens the door a crack. \"Go home, child. The woods eat children.\" He gives you a strip of dried meat anyway.",
    "The hermit studies you for a long time. \"Wolves come from the north at night. Remember that.\"",
    "A woman with burn scars lets you sit by her fire. She says she used to sail. She won't say with whom.",
  ])];
  p.inventory.meat = (p.inventory.meat ?? 0) + 0.3;
  p.needs.stress = Math.max(0, p.needs.stress - 5);
  return lines;
}

function watchCove(state: GameState, rng: Rng, id: number): string[] {
  const p = state.player!;
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c) return [];
  const chance = 0.35 + p.skills.stealth.level / 100 + p.attributes.perception.level / 200;
  trainSkill(p, "stealth", 1.5, state.time, 35);
  const cove = state.island.sites.find((s) => s.id === c.site);
  if (rng.chance(Math.min(0.85, chance))) {
    c.status = "ready";
    if (cove && !cove.known) cove.known = true;
    return ["Around midnight a longboat slides in without lights. Crates of rum and powder, and a face you recognise from the village. You've seen enough. Report back at the notice board."];
  }
  const g = makeGroup(state, rng, "smuggler", { x: p.map!.x, y: p.map!.y }, { x: p.map!.x, y: p.map!.y, r: 2 });
  if (g) { g.x = p.map!.x + 0.5; g.y = p.map!.y + 0.5; g.aware = true; g.state = "hunt"; state.island.groups.push(g); startEncounter(state, rng, g); return [p.encounter!.text]; }
  return ["A twig snaps under your foot. The lights on the water go out. They know someone's watching."];
}

function findChild(state: GameState, id: number): string[] {
  const c = state.board.contracts.find((x) => x.id === id);
  if (!c) return [];
  const day = toDate(state.time).dayIndex;
  if (c.doom !== undefined && day > c.doom) {
    c.status = "failed";
    remember(state.player!, `Found the lost child too late`);
    state.people.events.push({ title: "Too late", text: `You find ${c.title.replace("Find ", "")} under a fallen tree. Too late. You carry them home anyway.`, t: state.time });
    return ["You were too late."];
  }
  c.carrying = true;
  return [`You find ${c.title.replace("Find little ", "")} curled up in a hollow, cold and scared but alive. They hold your hand all the way. Bring them back to the village.`];
}

function searchSite(state: GameState, rng: Rng, siteId: number): string[] {
  const p = state.player!;
  const site = state.island.sites.find((s) => s.id === siteId);
  if (!site) return [];
  const fauna = FAUNA[state.village.area];
  const resident: CreatureId | null = site.kind === "wolfDen" ? "wolf" : site.kind === "bearCave" ? fauna.big : site.kind === "banditCamp" ? fauna.bandits : site.kind === "hyenaDen" ? "hyena" : null;
  if (resident && rng.chance(0.5)) {
    const g = makeGroup(state, rng, resident, { x: p.map!.x, y: p.map!.y }, { x: site.x, y: site.y, r: 2 });
    if (g) { g.x = p.map!.x + 0.5; g.y = p.map!.y + 0.5; g.aware = true; g.state = "hunt"; state.island.groups.push(g); startEncounter(state, rng, g); return ["You're not alone.", p.encounter!.text]; }
  }
  const got = takeLoot(state, site.loot);
  site.loot = [];
  return got.length ? got : ["Whatever was here is gone."];
}

function makeCamp(state: GameState, fire: boolean): string[] {
  const p = state.player!;
  const lit = fire && hasKit(p, "tinderbox");
  p.camp = { x: p.map!.x, y: p.map!.y, fire: lit };
  trainSkill(p, "camping", 1, state.time, 25);
  return [lit ? "You build a small shelter and get a fire going." : "You make a cold camp in the shadows."];
}

export function creatureDef(id: keyof typeof CREATURES): CreatureDef {
  return CREATURES[id] as CreatureDef;
}
