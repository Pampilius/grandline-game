// Crime, suspicion and jail (design 14 §2–3). Pickpocketing, stall theft, burglary, warehouse theft,
// grave robbing, mugging; fences at the black market. Witnesses spread what they saw; stolen things
// keep their owner's mark. The militia's suspicion is hidden: you see only the signs (watched,
// questioned, searched). Punishment depends on the crime and on who's in charge: a warning, a fine,
// the stocks, jail, labour, or the Marines. Jail: serve the time, bail, a bribe, or an escape.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { GEAR, type GearDef, type GearId } from "../../data/gear";
import type { GoodId } from "../../data/goods";
import type { LocationId } from "../../data/locations";
import type { PersonalityId } from "../../data/personalities";
import { deed, living, npcById } from "../people/gossip";
import { playerFamily } from "../people/family";
import { peopleAt } from "../people/schedule";
import { changeCloseness } from "../people/talk";
import type { Npc } from "../people/types";
import { ageOf, fullName } from "../people/generate";
import { injure, remember } from "../player/health";
import { trainSkill } from "../player/progress";
import { advancePlayer } from "../player/time";
import type { GearItem } from "../combat/types";
import { gearDef } from "../combat/gear";
import { pushStory } from "../board/events";
import { itemValue, newItem } from "../board/deeds";

export type CrimeKind = "pickpocket" | "stall" | "burglary" | "warehouse" | "grave" | "mugging" | "fencing" | "debt" | "escape" | "ship";

/** How serious each crime is (punishment scale). */
export const CRIME_WEIGHT: Record<CrimeKind, number> = { pickpocket: 1, stall: 1, fencing: 1, grave: 2, debt: 2, burglary: 3, warehouse: 3, mugging: 4, escape: 3, ship: 5 };
export const CRIME_NAME: Record<CrimeKind, string> = {
  pickpocket: "picking pockets", stall: "stealing from a stall", burglary: "burglary", warehouse: "breaking into the warehouses",
  grave: "grave robbing", mugging: "robbing someone with violence", fencing: "selling stolen goods", debt: "an unpaid debt", escape: "escaping from jail", ship: "trying to steal a ship",
};

export interface Jail {
  until: number;
  since: number;
  reason: string;
  bail: number;
  escapes: number;
  /** Labour: you work in the cells (no bail). */
  labour: boolean;
}

export interface CrimeState {
  /** Hidden 0–100. */
  suspicion: number;
  /** What the militia know you did. */
  record: { day: number; crime: CrimeKind; punished: string }[];
  /** They're coming for you (a warrant). */
  wanted: CrimeKind | null;
  jail: Jail | null;
  lastQuestioned: number;
  /** Crimes nobody saw (you still know). */
  unseen: number;
}

export function newCrime(): CrimeState {
  return { suspicion: 0, record: [], wanted: null, jail: null, lastQuestioned: -99, unseen: 0 };
}

const day = (s: GameState) => toDate(s.time).dayIndex;
const HARSH: PersonalityId[] = ["ruthless", "commanding", "traditional", "vengeful", "proud"];
const SOFT: PersonalityId[] = ["compassionate", "forgiving", "generous", "calm", "trusting"];

/** Who judges you: the militia captain, or the mayor. */
export function judge(state: GameState): Npc | undefined {
  const r = state.people.roles;
  const id = r.militiaCaptain ?? r.mayor;
  return id !== undefined ? npcById(state, id) : undefined;
}

/** What you can see of the suspicion (never the number). */
export function suspicionSigns(state: GameState): string[] {
  const c = state.crime;
  const out: string[] = [];
  if (c.wanted) out.push("Wanted");
  else if (c.suspicion >= 60) out.push("Under suspicion");
  else if (c.suspicion >= 30) out.push("Watched");
  return out;
}

function raise(state: GameState, n: number): void {
  state.crime.suspicion = Math.max(0, Math.min(100, state.crime.suspicion + n));
}

// ---------- Witnesses ----------
interface Seen { caught: boolean; witnesses: Npc[]; byVictim: boolean; guard: boolean }

/** Who saw you do it. The target notices on a failed check; others by chance. */
function witnesses(state: GameState, rng: Rng, loc: LocationId, victim: Npc | null, sneak: number, failed: boolean): Seen {
  const here = peopleAt(state, loc).map((x) => x.npc).filter((n) => n.id !== victim?.id && !n.gone);
  const h = toDate(state.time).hour;
  const dark = h >= 21 || h < 5 ? 0.5 : 1;
  const seen: Npc[] = [];
  for (const n of here) {
    const notice = Math.max(0.02, (0.22 + n.attributes.perception / 200 - sneak) * dark);
    if (rng.chance(notice)) {
      // People who like you may keep quiet.
      if (n.player.closeness >= 25 && rng.chance(0.5)) continue;
      seen.push(n);
    }
  }
  const guard = seen.some((n) => n.profession === "guard" || n.profession === "marine") || (seen.length > 0 && rng.chance(0.15 * state.people.policy.patrols));
  return { caught: failed || seen.length > 0, witnesses: seen, byVictim: failed && !!victim, guard };
}

/** Consequences of being seen. Returns lines. May arrest you on the spot. */
function exposed(state: GameState, rng: Rng, crime: CrimeKind, seen: Seen, victim: Npc | null): string[] {
  const p = state.player!;
  const out: string[] = [];
  const ids = seen.witnesses.map((n) => n.id);
  if (victim) ids.push(victim.id);
  deed(state, crime === "mugging" ? "violent" : "thief", 6 + CRIME_WEIGHT[crime] * 3, ids, victim ?? undefined);
  if (victim) { changeCloseness(victim, -35); victim.player.memories.push(`Caught you ${CRIME_NAME[crime]}`); }
  for (const w of seen.witnesses) changeCloseness(w, -8);
  raise(state, 15 + CRIME_WEIGHT[crime] * 8);
  if (seen.byVictim && victim) out.push(`${victim.first} grabs your wrist. "Thief!"`);
  else if (seen.witnesses.length) out.push(`${seen.witnesses.map((n) => n.first).slice(0, 3).join(", ")} saw you.`);
  if (seen.guard || (seen.byVictim && rng.chance(0.25 * state.people.policy.patrols))) {
    out.push("A militiaman pushes through the crowd.");
    out.push(...arrest(state, rng, crime, true));
    return out;
  }
  state.crime.wanted = state.crime.suspicion >= 70 || CRIME_WEIGHT[crime] >= 3 ? crime : state.crime.wanted;
  if (state.crime.wanted) out.push("Word will reach the militia.");
  void p;
  return out;
}

// ---------- The crimes ----------
export interface CrimeOption {
  id: CrimeKind;
  label: string;
  detail: string;
  minutes: number;
  blocked: string | null;
}

const BUSY: LocationId[] = ["market", "square", "tavern", "fishMarket", "harbour"];
const STALLS: LocationId[] = ["market", "bakery", "butcher", "fishMarket", "generalStore"];

export function crimeOptions(state: GameState): CrimeOption[] {
  const p = state.player!;
  const loc = p.location;
  const h = toDate(state.time).hour;
  const night = h >= 23 || h < 4;
  const crowd = peopleAt(state, loc).length;
  const out: CrimeOption[] = [];
  if (BUSY.includes(loc)) out.push({ id: "pickpocket", label: "Pick a pocket", detail: `Lift a purse in the crowd. Pickpocketing and Agility against their eyes. ${crowd >= 4 ? "Busy here: good cover." : ""}`, minutes: 10, blocked: crowd < 2 ? "Nobody to rob, and nobody to hide among." : null });
  if (STALLS.includes(loc)) out.push({ id: "stall", label: "Steal from the stall", detail: "Something small while the seller's back is turned.", minutes: 5, blocked: h < 7 || h >= 19 ? "The stall is shut." : null });
  if (loc === "lanes") out.push({ id: "burglary", label: "Break into a house", detail: "Somebody else's. Lockpicking and Stealth. Better pickings in the richer houses.", minutes: 60, blocked: night ? null : "Too many people about. Come back after 23:00." });
  if (loc === "warehouses") out.push({ id: "warehouse", label: "Break into the warehouse", detail: "Rope, cloth, iron: heavy, but worth it. There may be a watchman.", minutes: 60, blocked: night ? null : "Too many people about. Come back after 23:00." });
  if (loc === "graveyard") out.push({ id: "grave", label: "Dig up a grave", detail: "The dead don't need their rings. The living will be furious.", minutes: 120, blocked: night ? null : "Not in daylight." });
  if (loc === "backAlleys") out.push({ id: "mugging", label: "Rob someone", detail: "Corner someone alone and take their money. Intimidation and Strength. They'll know your face.", minutes: 15, blocked: crowd !== 1 ? (crowd === 0 ? "Nobody here." : "Too many people.") : h >= 7 && h < 19 ? "Not in broad daylight." : null });
  return out;
}

export function commitCrime(state: GameState, rng: Rng, kind: CrimeKind): string[] {
  const p = state.player!;
  const loc = p.location;
  const sneak = p.skills.stealth.level / 150 + p.attributes.agility.level / 400;
  const out: string[] = [];
  const here = peopleAt(state, loc).map((x) => x.npc).filter((n) => !n.gone && ageOf(n, day(state)) >= 10);
  if ((kind === "pickpocket" || kind === "mugging") && !here.length) return ["Nobody here worth robbing."];
  switch (kind) {
    case "pickpocket": {
      const victim = rng.pick(here);
      const chance = Math.min(0.9, 0.25 + p.skills.pickpocketing.level / 80 + p.attributes.agility.level / 150 + Math.min(0.15, here.length * 0.02) - victim.attributes.perception / 150);
      trainSkill(p, "pickpocketing", 1.5, state.time, 50);
      const ok = rng.chance(chance);
      const seen = witnesses(state, rng, loc, victim, sneak + (ok ? 0.05 : 0), !ok && rng.chance(0.6));
      if (ok) {
        const take = Math.min(Math.floor(victim.money), Math.max(1, Math.floor(victim.money * (0.05 + rng.next() * 0.12))));
        victim.money -= take;
        p.money += take;
        out.push(take > 0 ? `You lift ${victim.first}'s purse: ${take} b.` : `${victim.first}'s purse is empty.`);
        victim.player.memories.push("Lost a purse in a crowd");
      } else out.push(`Your fingers fumble at ${victim.first}'s belt.`);
      if (seen.caught) return [...out, ...exposed(state, rng, "pickpocket", seen, seen.byVictim ? victim : null)];
      if (ok) { state.crime.unseen++; raise(state, 2); }
      return out;
    }
    case "stall": {
      const goods: GoodId[] = loc === "bakery" ? ["bread"] : loc === "butcher" ? ["meat"] : loc === "fishMarket" ? ["fish"] : loc === "generalStore" ? ["rope", "bandages", "salt"] : ["vegetables", "fruit", "eggs"];
      const g = rng.pick(goods);
      const keeper = here.find((n) => n.profession === "shopkeeper" || n.profession === "baker" || n.profession === "butcher" || n.profession === "fisher" || n.profession === "merchant") ?? null;
      const chance = Math.min(0.9, 0.35 + p.skills.stealth.level / 100 + p.attributes.agility.level / 200);
      trainSkill(p, "stealth", 1, state.time, 40);
      const ok = rng.chance(chance);
      const seen = witnesses(state, rng, loc, keeper, sneak, !ok);
      if (ok) {
        const q = rng.int(1, 2);
        p.inventory[g] = (p.inventory[g] ?? 0) + q;
        state.village.goods[g].stock = Math.max(0, state.village.goods[g].stock - q);
        out.push(`You slip ${q} ${g} under your shirt.`);
      } else out.push("The seller turns round at the wrong moment.");
      if (seen.caught) return [...out, ...exposed(state, rng, "stall", seen, keeper)];
      if (ok) { state.crime.unseen++; raise(state, 1); }
      return out;
    }
    case "burglary": {
      const houses = living(state).filter((n) => n.household !== 0 && ageOf(n, day(state)) >= 18);
      const owner = rng.pick(houses);
      const rich = owner.cls === "wealthy" ? 3 : owner.cls === "middle" ? 2 : 1;
      const chance = Math.min(0.9, 0.2 + p.skills.lockpicking.level / 90 + p.skills.stealth.level / 150);
      trainSkill(p, "lockpicking", 2, state.time, 50);
      trainSkill(p, "stealth", 1, state.time, 50);
      if (!rng.chance(chance)) {
        if (rng.chance(0.35)) {
          out.push(`A dog barks inside ${owner.family}'s house. A light comes on.`);
          return [...out, ...exposed(state, rng, "burglary", { caught: true, witnesses: [], byVictim: true, guard: rng.chance(0.2) }, owner)];
        }
        return ["The lock won't give. You give up before anyone hears."];
      }
      const coins = Math.max(0, Math.floor(Math.min(owner.money * 0.3, 10 + rich * rng.int(5, 25))));
      owner.money -= coins;
      p.money += coins;
      out.push(`You get into the ${owner.family} house in the dark: ${coins} b from a jar.`);
      if (rng.chance(0.15 * rich)) {
        const id: GearId = rng.pick(rich >= 3 ? ["signetRing", "silverCompass", "pearlLocket"] : ["pearlLocket", "knife", "brassSpyglass"]);
        const it = newItem(state, id, 0.8 + rng.next() * 0.3, `the ${owner.family}s' ${(GEAR[id] as GearDef).name.toLowerCase()}`, owner.id);
        it.stolen = true;
        p.combat.gear.push(it);
        out.push(`And ${it.name}.`);
      }
      owner.player.memories.push("House was broken into");
      state.crime.unseen++;
      raise(state, 6);
      if (rng.chance(0.15)) { out.push(`On the way out, ${owner.first} ${owner.family} sees you in the doorway.`); return [...out, ...exposed(state, rng, "burglary", { caught: true, witnesses: [], byVictim: true, guard: false }, owner)]; }
      return out;
    }
    case "warehouse": {
      const chance = Math.min(0.85, 0.15 + p.skills.lockpicking.level / 100 + p.skills.stealth.level / 160);
      trainSkill(p, "lockpicking", 2, state.time, 50);
      if (!rng.chance(chance)) {
        if (rng.chance(0.4)) { out.push("A watchman's lantern swings round the corner."); return [...out, ...exposed(state, rng, "warehouse", { caught: true, witnesses: [], byVictim: false, guard: rng.chance(0.5) }, null)]; }
        return ["The bar on the door is too heavy. You leave it."];
      }
      const g: GoodId = rng.pick(["rope", "cloth", "iron", "salted_fish", "rum", "spices"]);
      const q = rng.int(1, 3);
      p.inventory[g] = (p.inventory[g] ?? 0) + q;
      state.village.goods[g].stock = Math.max(0, state.village.goods[g].stock - q);
      state.crime.unseen++;
      raise(state, 8);
      return [`You drag out ${q} ${g.replace("_", " ")}. Heavy. Hot.`];
    }
    case "grave": {
      trainSkill(p, "labouring", 2, state.time, 30);
      p.needs.stress = Math.min(100, p.needs.stress + 12);
      const ok = rng.chance(0.55);
      const seen = witnesses(state, rng, loc, null, sneak, false);
      if (ok) {
        const it = newItem(state, rng.pick(["signetRing", "pearlLocket", "marineMedal"] as GearId[]), 0.6 + rng.next() * 0.3);
        it.stolen = true;
        it.name = `a dead man's ${(GEAR[it.id] as GearDef).name.toLowerCase()}`;
        p.combat.gear.push(it);
        out.push(`Under the earth, cold fingers and ${it.name}.`);
      } else out.push("Nothing down there but bones.");
      remember(p, "Dug up a grave");
      if (seen.caught) return [...out, ...exposed(state, rng, "grave", seen, null)];
      state.crime.unseen++;
      raise(state, 4);
      return out;
    }
    case "mugging": {
      const victim = here[0]!;
      const force = p.skills.intimidation.level / 80 + p.attributes.strength.level / 60 + p.combat.styles.brawler.level / 60;
      const resist = victim.attributes.strength / 60 + (victim.profession === "guard" ? 0.5 : 0);
      trainSkill(p, "intimidation", 1.5, state.time, 50);
      if (rng.chance(Math.min(0.9, 0.3 + force - resist))) {
        const take = Math.max(0, Math.floor(victim.money * 0.5));
        victim.money -= take;
        p.money += take;
        out.push(`${victim.first} hands over ${take} b with shaking hands.`);
      } else {
        out.push(`${victim.first} fights back: ${injure(p, rng, "bruise")}. They run off shouting.`);
      }
      // They saw your face.
      return [...out, ...exposed(state, rng, "mugging", { caught: true, witnesses: [], byVictim: true, guard: rng.chance(0.1) }, victim)];
    }
    default:
      return [];
  }
}

// ---------- Fences ----------
export function stolenGear(state: GameState): GearItem[] {
  return state.player!.combat.gear.filter((g) => g.stolen);
}

export function fencePrice(item: GearItem, rng?: Rng): number {
  return Math.max(1, Math.round(itemValue(item) * (0.3 + (rng ? rng.next() * 0.3 : 0.15))));
}

export function fence(state: GameState, rng: Rng, uid: number): string {
  const p = state.player!;
  const it = p.combat.gear.find((g) => g.uid === uid);
  if (!it) return "You don't have it.";
  if (p.location !== "blackMarket") return "Only the fence buys things like that.";
  const price = fencePrice(it, rng);
  p.combat.gear = p.combat.gear.filter((g) => g !== it);
  p.money += price;
  raise(state, 2);
  return `The fence turns ${it.name ?? gearDef(it).name.toLowerCase()} over in the lamplight. "${price} b. Take it or leave it." You take it.`;
}

/** Selling a stolen thing in an honest shop: the owner's mark may be recognised. */
export function honestSaleRisk(state: GameState, rng: Rng, it: GearItem): string[] {
  if (!it.stolen) return [];
  if (!rng.chance(0.35)) return [];
  const owner = it.owner !== undefined ? npcById(state, it.owner) : undefined;
  return ["The shopkeeper looks at it twice. \"Where did you get this?\"", ...exposed(state, rng, "fencing", { caught: true, witnesses: [], byVictim: false, guard: rng.chance(0.4) }, owner ?? null)];
}

// ---------- Arrest and punishment ----------
export function arrest(state: GameState, rng: Rng, crime: CrimeKind, redHanded: boolean, confessed = false): string[] {
  const p = state.player!;
  const c = state.crime;
  const j = judge(state);
  const priors = c.record.length;
  let sev = CRIME_WEIGHT[crime] + Math.min(3, priors) + (redHanded ? 1 : 0) - (confessed ? 1 : 0);
  if (j && HARSH.includes(j.personality)) sev += 1;
  if (j && SOFT.includes(j.personality)) sev -= 1;
  const out: string[] = [`You're taken to the militia yard${j ? ` and stood in front of ${fullName(j)}` : ""}.`];
  // Stolen things go back to their owners.
  const stolen = stolenGear(state);
  if (stolen.length) { p.combat.gear = p.combat.gear.filter((g) => !g.stolen); out.push("They take back what you stole."); }
  c.wanted = null;
  c.suspicion = Math.max(20, c.suspicion - 30);
  let punished: string;
  if (sev <= 1) {
    punished = "warning";
    out.push(`"First time. Last time. Get out of my sight."`);
  } else if (sev === 2) {
    const fine = 10 + CRIME_WEIGHT[crime] * 10;
    if (p.money >= fine) { p.money -= fine; state.village.coin += fine; punished = `fined ${fine} b`; out.push(`A fine: ${fine} b.`); }
    else { punished = "jail (couldn't pay the fine)"; out.push(`A fine of ${fine} b. You can't pay it.`); out.push(...jail(state, 3, `couldn't pay a fine for ${CRIME_NAME[crime]}`, fine)); }
  } else if (sev === 3) {
    punished = "the stocks";
    out.push("A day in the stocks in the square. People throw things. Everyone sees.");
    deed(state, crime === "mugging" ? "violent" : "thief", 15, living(state).filter(() => rng.chance(0.4)).map((n) => n.id));
    p.needs.stress = Math.min(100, p.needs.stress + 30);
    advancePlayer(state, rng, 12 * 60, { kind: "rest", effort: 0.8 });
  } else {
    const marines = sev >= 7 && state.village.locations.includes("marinePost");
    const days = marines ? 40 : Math.min(30, (sev - 3) * 5 + rng.int(0, 4));
    punished = marines ? "handed to the Marines" : sev >= 6 ? `${days} days' labour` : `${days} days in jail`;
    out.push(marines ? "\"This is above me.\" You're handed to the Marines." : `${days} days${sev >= 6 ? " of hard labour" : " in a cell"}.`);
    out.push(...jail(state, days, CRIME_NAME[crime], sev >= 6 || marines ? 0 : 15 + days * 4, sev >= 6 || marines));
  }
  c.record.push({ day: day(state), crime, punished });
  // Consequences beyond the sentence: jobs, family.
  if (sev >= 3) {
    if (Object.keys(p.jobs).length) { p.jobs = {}; out.push("You've lost your job."); }
    for (const n of playerFamily(state)) { changeCloseness(n, -6); n.mood = Math.max(0, n.mood - 15); }
  }
  remember(p, `Punished for ${CRIME_NAME[crime]}: ${punished}`);
  return out;
}

function jail(state: GameState, days: number, reason: string, bail: number, labour = false): string[] {
  const p = state.player!;
  const d = day(state);
  state.crime.jail = { until: d + days, since: d, reason, bail, escapes: 0, labour };
  p.map = null;
  p.location = "militiaYard";
  p.camp = null;
  return [];
}

export type JailChoice = "serve" | "bail" | "friend" | "bribe" | "escape" | "talk";

export function jailOptions(state: GameState): { id: JailChoice; label: string; blocked: string | null }[] {
  const p = state.player!;
  const j = state.crime.jail!;
  const friends = living(state).filter((n) => n.player.closeness >= 55 && n.money >= j.bail);
  const guard = judge(state);
  return [
    { id: "serve", label: j.labour ? "Work a day in the quarry" : "Serve a day", blocked: null },
    { id: "bail", label: `Pay bail (${j.bail} b)`, blocked: j.labour || !j.bail ? "No bail for this." : p.money < j.bail ? "You can't afford it." : null },
    { id: "friend", label: "Ask a friend to pay your bail", blocked: j.labour || !j.bail ? "No bail for this." : friends.length ? null : "Nobody close enough to you has the money." },
    { id: "bribe", label: "Bribe the guard", blocked: p.money < 10 ? "You'd need money for that." : guard && !["greedy", "cunning", "lazy"].includes(guard.personality) && state.crime.record.length > 3 ? "They know you too well." : null },
    { id: "escape", label: "Try to escape", blocked: null },
    { id: "talk", label: "Talk to the other prisoners", blocked: null },
  ];
}

export function jailDay(state: GameState, rng: Rng, choice: JailChoice): string[] {
  const p = state.player!;
  const c = state.crime;
  const j = c.jail!;
  const out: string[] = [];
  const free = (why: string) => { c.jail = null; p.location = "militiaYard"; out.push(why); };
  switch (choice) {
    case "bail":
      p.money -= j.bail;
      state.village.coin += j.bail;
      free(`You pay ${j.bail} b. The door creaks open.`);
      return out;
    case "friend": {
      const n = rng.pick(living(state).filter((x) => x.player.closeness >= 55 && x.money >= j.bail));
      n.money -= j.bail;
      changeCloseness(n, -5);
      n.player.memories.push("Paid your bail");
      free(`${n.first} ${n.family} pays your bail. They don't say much on the walk home.`);
      return out;
    }
    case "bribe": {
      const g = judge(state);
      const greedy = g && ["greedy", "cunning", "lazy"].includes(g.personality);
      const offer = Math.min(p.money, Math.max(10, Math.round((j.until - day(state)) * 5)));
      if (rng.chance(greedy ? 0.75 : 0.3)) { p.money -= offer; free(`${offer} b changes hands. A key turns at midnight.`); return out; }
      p.money -= Math.min(p.money, 5);
      j.until += 3;
      out.push("The guard pockets a coin and reports you anyway. Three more days.");
      break;
    }
    case "escape": {
      const chance = 0.08 + p.skills.lockpicking.level / 120 + p.skills.stealth.level / 160 + p.attributes.agility.level / 200 - j.escapes * 0.03;
      trainSkill(p, "lockpicking", 1.5, state.time, 50);
      if (rng.chance(chance)) {
        c.jail = null;
        c.wanted = "escape";
        c.suspicion = 100;
        free("The bar was loose all along. You're over the wall and running. They'll be looking for you.");
        return out;
      }
      j.escapes++;
      j.until += 5;
      p.health.parts.chest -= 4;
      out.push("Caught at the wall. A beating, and five more days.");
      break;
    }
    case "talk": {
      const rogues = living(state).filter((n) => ["cunning", "reckless", "ruthless", "freespirit"].includes(n.personality) && ageOf(n, day(state)) >= 16);
      if (rogues.length) {
        const n = rng.pick(rogues);
        n.player.met = true;
        changeCloseness(n, 3);
        out.push(`${n.first} ${n.family} is in the next cell for a night. You talk till dawn. They know people.`);
      } else out.push("Nobody else in here but rats.");
      break;
    }
    default:
      out.push(j.labour ? "Breaking rocks from dawn to dusk." : rng.pick(["Stale bread, cold water, a long day.", "You count the bricks again.", "Someone sings in the next cell all night."]));
  }
  passDay(state, rng, j.labour);
  p.needs.hunger = Math.max(p.needs.hunger, 45);
  p.needs.stress = Math.min(100, p.needs.stress + 4);
  if (c.jail && day(state) >= c.jail.until) free("Your time is up. They let you out.");
  return out;
}

/** A day in the cells: work or sit, then a hard night's sleep. */
function passDay(state: GameState, rng: Rng, labour: boolean): void {
  const p = state.player!;
  const target = state.time + 24 * 60;
  for (let i = 0; i < 8 && state.time < target && !p.dead; i++) {
    const h = toDate(state.time).hour;
    const night = h >= 21 || h < 6;
    const left = target - state.time;
    if (night) advancePlayer(state, rng, Math.min(left, 9 * 60), { kind: "sleep", effort: 0, sleepQuality: 0.55 });
    else advancePlayer(state, rng, Math.min(left, 6 * 60), { kind: labour ? "work" : "rest", effort: labour ? 1.4 : 0.6 });
    p.needs.hunger = Math.max(p.needs.hunger, 40);
    p.needs.energy = Math.max(p.needs.energy, 15);
  }
}

// ---------- Days passing: suspicion, questions, searches, warrants ----------
export function crimeDaily(state: GameState, rng: Rng): void {
  const p = state.player;
  if (!p) return;
  const c = state.crime;
  if (c.jail) return;
  c.suspicion = Math.max(0, c.suspicion - (state.people.deeds.hardWorking ?? 0) / 40 - 1);
  // A debt that went to the law.
  if (state.money?.lawCase && !c.wanted && state.money.kind === "bank") { c.wanted = "debt"; c.suspicion = Math.max(c.suspicion, 60); }
  if (p.map) return;
  const d = day(state);
  if (c.wanted && rng.chance(0.5 * state.people.policy.patrols)) {
    pushStory(state, "militia:arrest", "The militia", `Two militiamen stop you in the street. "You're wanted for ${CRIME_NAME[c.wanted]}. Come with us."`,
      [{ id: "quiet", label: "Go quietly" }, { id: "talk", label: "Talk your way out (Deception)" }, { id: "run", label: "Run (Athletics)" }]);
    return;
  }
  if (c.suspicion >= 70 && d - c.lastQuestioned > 3 && rng.chance(0.4)) {
    c.lastQuestioned = d;
    pushStory(state, "militia:search", "Searched", "A militiaman stops you. \"Turn out your pockets. Bag too.\"", [{ id: "ok", label: "Let them search" }, { id: "run", label: "Run (Athletics)" }]);
    return;
  }
  if (c.suspicion >= 45 && d - c.lastQuestioned > 5 && rng.chance(0.3)) {
    c.lastQuestioned = d;
    pushStory(state, "militia:question", "Questions", "A militiaman falls into step beside you. \"Things have been going missing. Know anything about that?\"",
      [{ id: "lie", label: "Lie (Deception)" }, { id: "truth", label: "Tell the truth" }, { id: "silent", label: "Say nothing" }]);
  }
}

/** The militia's story events. */
export function resolveMilitia(state: GameState, rng: Rng, key: string, choice: string): string[] {
  const p = state.player!;
  const c = state.crime;
  if (key === "militia:arrest") {
    const crime = c.wanted ?? "pickpocket";
    if (choice === "talk" && rng.chance(0.1 + p.skills.deception.level / 120 + p.attributes.charisma.level / 250)) { c.suspicion = Math.max(0, c.suspicion - 10); return ["\"Wrong kid, eh? Off you go, then.\" They'll be back."]; }
    if (choice === "run" && rng.chance(0.25 + p.skills.athletics.level / 120 + p.attributes.agility.level / 200)) { c.suspicion = 100; return ["You duck under an arm and run. They don't catch you. Today."]; }
    if (choice === "run") return ["They're faster.", ...arrest(state, rng, crime, false)];
    return arrest(state, rng, crime, false, choice === "quiet");
  }
  if (key === "militia:search") {
    const hot = stolenGear(state);
    if (choice === "run") {
      if (rng.chance(0.3 + p.skills.athletics.level / 120)) { c.suspicion = Math.min(100, c.suspicion + 15); c.wanted = c.wanted ?? "pickpocket"; return ["You bolt. Running only makes it look worse."]; }
      return ["They catch you.", ...(hot.length ? arrest(state, rng, "burglary", true) : ["They find nothing, but they'll remember you ran."])];
    }
    if (hot.length) return [`They find ${hot[0]!.name ?? gearDef(hot[0]!).name.toLowerCase()}.`, ...arrest(state, rng, "burglary", true)];
    c.suspicion = Math.max(0, c.suspicion - 20);
    return ["They find nothing. \"Fine. Go on.\""];
  }
  // Questioning.
  if (choice === "lie") {
    trainSkill(p, "deception", 1.5, state.time, 50);
    if (rng.chance(0.25 + p.skills.deception.level / 90 + p.attributes.charisma.level / 200)) { c.suspicion = Math.max(0, c.suspicion - 15); return ["You look him in the eye and lie. He believes you."]; }
    c.suspicion = Math.min(100, c.suspicion + 10);
    return ["He doesn't believe a word."];
  }
  if (choice === "truth") {
    const last = c.unseen > 0 ? "burglary" : "pickpocket";
    c.unseen = 0;
    return ["You tell him.", ...arrest(state, rng, last, false, true)];
  }
  c.suspicion = Math.min(100, c.suspicion + 4);
  return ["You shrug. He writes something down."];
}

/** Debug: three days in the cells for burglary, with bail. */
export function debugJail(state: GameState): string[] {
  state.crime.record.push({ day: toDate(state.time).dayIndex, crime: "burglary", punished: "3 days" });
  return jail(state, 3, "burglary", 30);
}

export function inJail(state: GameState): boolean {
  return !!state.crime?.jail;
}

export type { GearDef };
