import { alliesFor, alliesTurn, guardBonus, hitAlly, pickAllyTarget } from "../people/followers";
import { boostFlat } from "../growth/boosters";
// Turn-based combat v1 (design 05 §4): distance bands, stamina, momentum, moves, hit
// locations, damage into the real health system, morale, odds. Brawler and Swordsman.
import { type Attack, type CreatureDef, type CreatureId, CREATURES } from "../../data/creatures";
import { AMMO, GEAR, type GearDef, type GearId } from "../../data/gear";
import { type MoveDef, type MoveId, MOVES, type Range, RANGE_NAMES, RANGES, type StyleId } from "../../data/moves";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { checkCrisis, healthFraction, hit, poison } from "../player/health";
import { performanceMultiplier } from "../player/needs";
import { trainAttribute, trainSkill } from "../player/progress";
import { BODY_PARTS, type BodyPart, type Player } from "../player/types";
import { playerTier } from "../people/talk";
import { cdef } from "../island/groups";
import { activeLoadout, ammoInHand, ammoName, armourOf, count, currentStyle, gainProf, gearDef, profInHand, profLevel, styleName, usable, weaponOf } from "./gear";
import type { FightState, Foe } from "./types";
import { type TalentDef, type TalentId, TALENTS } from "../../data/talents";
import { talent } from "../growth/talents";
import { isNight } from "../island/travel";
import type { Group } from "../island/types";

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function maxFightStamina(p: Player): number {
  return Math.round(40 + p.attributes.endurance.level * 1.2 + p.skills.athletics.level * 0.4);
}

export function foeFromGroup(g: Group, i: number): Foe {
  const def = cdef(g);
  return {
    name: def.name, creature: g.creature, hp: g.hp[i] ?? def.hp, maxHp: def.hp, stamina: 50, momentum: 0, bleed: 0, stagger: 0,
    down: false, slowed: false, weapon: g.weapons[i] ?? null, out: null, choke: 0,
    ...(def.moves ? { moves: def.moves } : {}),
  };
}

/** A fight not on the island map: a spar, a bully, thieves in the night, a raid. */
export function startFightWith(p: Player, creature: CreatureId, n: number, opener: FightState["opener"], extra: Partial<FightState> = {}, custom?: Partial<Foe> & { name?: string }): FightState {
  const def = CREATURES[creature] as CreatureDef;
  const g: Group = { id: -1, creature, hp: Array.from({ length: n }, () => custom?.maxHp ?? def.hp), weapons: Array.from({ length: n }, (_, i) => (def.weapons ? def.weapons[i % def.weapons.length]! : null)), x: 0, y: 0, tx: 0, ty: 0, state: "hunt", home: null, seen: true, aware: true, born: 0 };
  const f = startFight(p, g, opener);
  f.groupId = null;
  if (custom) for (const foe of f.foes) Object.assign(foe, custom, { hp: custom.maxHp ?? foe.hp });
  Object.assign(f, extra);
  if (f.spar || f.village) f.range = "close";
  return f;
}

export function startFight(p: Player, g: Group, opener: FightState["opener"], hunt = false): FightState {
  const foes = g.hp.map((_, i) => foeFromGroup(g, i));
  const max = maxFightStamina(p);
  // A ranged weapon in hand: if you saw them first, you start shooting from far away.
  const ranged = currentStyle(p) === "sniper";
  const range: Range = opener === "them" ? "close" : ranged && (opener === "you" || hunt) ? "far" : hunt ? "close" : ranged ? "far" : "mid";
  const f: FightState = {
    groupId: g.id, foes, range, turn: 0,
    stamina: Math.min(max, Math.round(max * (0.45 + p.needs.energy / 180)) + boostFlat(p, 0, "stamina")), maxStamina: max, momentum: 0, stance: null,
    defending: false, defended: false, grappling: null, down: false, staggered: false, opener, log: [], xp: {}, result: null, hunt,
  };
  f.log.push(opener === "them" ? `${cap(groupLabel(f))} attack before you're ready!` : opener === "you" ? `You catch ${groupLabel(f)} by surprise.` : `You face ${groupLabel(f)}.`);
  if (!p.combat.fought.includes(g.creature)) p.combat.fought.push(g.creature);
  return f;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function groupLabel(f: FightState): string {
  const n = f.foes.length;
  const def = CREATURES[f.foes[0]!.creature] as CreatureDef;
  return n === 1 ? `the ${def.name.toLowerCase()}` : `${n} ${def.plural}`;
}

export function activeFoes(f: FightState): number[] {
  return f.foes.map((x, i) => (x.out ? -1 : i)).filter((i) => i >= 0);
}

// ---------- Your options ----------
export interface FightOption {
  kind: "move" | "closer" | "back" | "defend" | "bandage" | "talk" | "flee" | "surrender" | "talent";
  move?: MoveId;
  talent?: TalentId;
  label: string;
  detail: string;
  blocked: string | null;
}

export function fightOptions(state: GameState, f: FightState): FightOption[] {
  const p = state.player!;
  const opts: FightOption[] = [];
  const style = currentStyle(p);
  const w = weaponOf(p);
  const ammo = ammoInHand(p);
  for (const m of activeLoadout(p)) {
    const def = MOVES[m] as MoveDef;
    let blocked: string | null = null;
    const need = def.ammo ?? 1;
    if (!usable(p, m)) blocked = `Needs ${styleName(def.style)} level ${[0, 1, 10, 20, 35, 50, 70, 90][def.tier]}.`;
    else if (def.style !== style) blocked = def.style === "swordsman" ? "Needs a blade in hand." : def.style === "sniper" ? "Needs a ranged weapon in hand." : "Put your weapon away for this.";
    else if (def.weapon === "unarmed" && w && gearDef(w).style !== "brawler") blocked = "Your hands aren't free.";
    else if (def.profs && !def.profs.includes(profInHand(p) ?? "fists")) blocked = `Only with a ${def.profs.join(" or ")}.`;
    else if (def.weapon === "ranged" && !def.stance && ammo && (p.combat.ammo[ammo] ?? 0) < need) blocked = `Out of ${ammoName(ammo)}.`;
    else if (!def.ranges.includes(f.range)) blocked = `Only from ${def.ranges.map((r) => RANGE_NAMES[r].toLowerCase()).join(" or ")} range.`;
    else if (def.effects?.choke && f.grappling === null) blocked = "You have to be grappling.";
    else if (def.effects?.counter && !f.defended) blocked = "Only right after you dodge or parry.";
    else if (def.momentum < 0 && f.momentum < -def.momentum) blocked = `Needs ${-def.momentum} momentum.`;
    else if (f.stamina < def.stamina) blocked = "Not enough stamina.";
    else if (def.stance && f.stance === m) blocked = "Already in this stance.";
    else if (f.down) blocked = "You're on the ground. Get up first (Defend).";
    opts.push({ kind: "move", move: m, label: def.name, detail: `${def.description} ${def.stamina} stamina.`, blocked });
  }
  for (const t of ["secondWind", "fearless"] as TalentId[]) {
    const lvl = talent(p, t);
    if (!lvl) continue;
    const def = TALENTS[t] as TalentDef;
    opts.push({ kind: "talent", talent: t, label: `${def.name} (talent)`, detail: def.effect[lvl - 1]!, blocked: f.usedTalents?.includes(t) ? "Used this fight." : null });
  }
  const ri = RANGES.indexOf(f.range);
  opts.push({ kind: "closer", label: "Close in", detail: "Move one range band closer.", blocked: ri === 0 ? "You're as close as it gets." : f.down ? "You're on the ground." : null });
  opts.push({ kind: "back", label: "Back off", detail: "Move one range band away.", blocked: ri === RANGES.length - 1 ? "You're already far." : f.grappling !== null ? "Break the grapple first (Defend)." : null });
  opts.push({ kind: "defend", label: f.down ? "Get up" : "Defend", detail: f.down ? "Get back on your feet." : "Guard and catch your breath (+stamina, harder to hit).", blocked: null });
  opts.push({ kind: "bandage", label: "Bandage a wound", detail: "Stop some bleeding. Uses a bandage.", blocked: (p.inventory.bandages ?? 0) < 1 ? "No bandages." : !p.health.injuries.some((i) => i.bleeding > 0) ? "You're not bleeding." : null });
  const human = (CREATURES[f.foes[0]!.creature] as CreatureDef).human;
  if (human) opts.push({ kind: "talk", label: "Talk them down", detail: "Persuade or intimidate them into backing off.", blocked: null });
  opts.push({ kind: "flee", label: "Run", detail: "Try to get away. Harder if they're faster.", blocked: f.grappling !== null ? "You're tangled up." : null });
  if (human) opts.push({ kind: "surrender", label: "Give up", detail: "Hand over your money. They might let you go.", blocked: null });
  return opts;
}

/** Odds before a fight (design 05 §4): depends on Perception, tier gap and experience. */
export function oddsEstimate(state: GameState, g: Group): string {
  const p = state.player!;
  const def = cdef(g);
  const mine = playerTier(p);
  const theirs = def.tier + (g.hp.length >= 3 ? 1 : g.hp.length === 2 ? 0.5 : 0);
  const knows = p.combat.fought.includes(g.creature);
  const sharp = p.attributes.perception.level + (knows ? 25 : 0);
  if (sharp < 12 && Math.abs(theirs - mine) < 2) return "You can't tell";
  const gap = theirs - mine;
  return gap <= -1.5 ? "Looks easy" : gap <= 0 ? "Even" : gap <= 1 ? "Risky" : "You'd lose";
}

// ---------- Resolving your turn ----------
export function act(state: GameState, rng: Rng, f: FightState, choice: FightOption, target = 0): void {
  const p = state.player!;
  if (f.result) return;
  // Your followers join real fights out on the island (not spars).
  if (f.turn === 0 && !f.allies && !f.spar) f.allies = alliesFor(state);
  f.turn++;
  // Ambushed: they strike before you can act.
  if (f.turn === 1 && f.opener === "them") {
    for (const i of activeFoes(f)) foeTurn(state, rng, f, i);
    endOfTurn(state, f);
    if (f.result) return;
  }
  f.defending = false;
  const wasDefended = f.defended;
  f.defended = false;
  const tIdx = f.foes[target] && !f.foes[target]!.out ? target : activeFoes(f)[0] ?? 0;
  const foe = f.foes[tIdx]!;
  switch (choice.kind) {
    case "move": useMove(state, rng, f, choice.move!, tIdx, wasDefended); break;
    case "closer": f.range = RANGES[Math.max(0, RANGES.indexOf(f.range) - 1)]!; f.stamina -= 3; f.log.push(`You close in. (${RANGE_NAMES[f.range]} range)`); break;
    case "back": f.range = RANGES[Math.min(RANGES.length - 1, RANGES.indexOf(f.range) + 1)]!; f.stamina -= 3; count(p, "backoffs"); f.log.push(`You back off. (${RANGE_NAMES[f.range]} range)`); break;
    case "defend":
      if (f.down) { f.down = false; f.log.push("You scramble back to your feet."); }
      else {
        f.defending = true;
        if (f.grappling !== null) { f.grappling = null; f.range = "close"; f.log.push("You let go and step back."); }
        else f.log.push("You raise your guard and catch your breath.");
        f.stamina = Math.min(f.maxStamina, f.stamina + 10);
      }
      break;
    case "bandage": {
      p.inventory.bandages = (p.inventory.bandages ?? 0) - 1;
      if ((p.inventory.bandages ?? 0) < 0.01) delete p.inventory.bandages;
      const worst = [...p.health.injuries].sort((a, b) => b.bleeding - a.bleeding)[0];
      if (worst && rng.chance(0.4 + p.skills.firstAid.level / 100 + talent(p, "steadyHands") * 0.1)) { worst.bleeding = 0; worst.treated = true; count(p, "bandages"); f.log.push("You tie off the worst wound."); }
      else f.log.push("You fumble with the bandage. It barely helps.");
      break;
    }
    case "talk": talk(state, rng, f); break;
    case "talent": useTalent(state, f, choice.talent!); break;
    case "flee": flee(state, rng, f); break;
    case "surrender":
      f.result = "surrendered";
      f.log.push("You put your hands up.");
      return;
  }
  if (f.result) return;
  if (f.allies?.length) alliesTurn(f, rng);
  // Enemies' turns (caught by surprise, they lose the first one).
  if (!(f.turn === 1 && f.opener === "you")) for (const i of activeFoes(f)) foeTurn(state, rng, f, i);
  endOfTurn(state, f);
  void foe;
}

function weaponDamage(p: Player, dmg: "blunt" | "cut"): { mult: number; acc: number; style: StyleId; cutting: boolean; str: number } {
  const w = weaponOf(p);
  if (!w) return { mult: 1, acc: 0, style: "brawler", cutting: false, str: 0 };
  const def = gearDef(w);
  const edge = def.style === "swordsman" ? 0.6 + 0.4 * (w.edge / 100) : 1;
  return { mult: (def.damage ?? 1) * w.quality * edge, acc: def.acc ?? 0, style: def.style ?? "brawler", cutting: dmg === "cut" && w.id !== "woodenSword" && def.style !== "brawler", str: def.str ?? 0 };
}

function partFor(rng: Rng): { part: "head" | "body" | "limb"; mult: number } {
  const r = rng.next();
  if (r < 0.15) return { part: "head", mult: 1.5 };
  if (r < 0.7) return { part: "body", mult: 1 };
  return { part: "limb", mult: 0.6 };
}

function useMove(state: GameState, rng: Rng, f: FightState, m: MoveId, ti: number, wasDefended: boolean): void {
  const p = state.player!;
  const def = MOVES[m] as MoveDef;
  const foe = f.foes[ti]!;
  const fdef = CREATURES[foe.creature] as CreatureDef;
  const st = p.combat.styles[def.style];
  const rec = (p.combat.moves[m] ??= { mastery: 0, uses: 0 });
  f.stamina -= def.stamina;
  rec.uses++;
  rec.mastery = Math.min(100, rec.mastery + 2 / (1 + rec.mastery / 25));
  if (def.stance) {
    f.stance = m;
    f.log.push(`You shift into ${def.name}.`);
    return;
  }
  if (def.momentum < 0) f.momentum += def.momentum;
  const w = weaponDamage(p, def.dmg);
  const ranged = def.weapon === "ranged";
  const prof = profInHand(p);
  const pl = profLevel(p, prof);
  // Ammunition: every shot uses some (design 05: Sniper).
  const ammo = ranged ? ammoInHand(p) : null;
  if (ammo) {
    const n = def.ammo ?? 1;
    p.combat.ammo[ammo] = Math.max(0, (p.combat.ammo[ammo] ?? 0) - n);
    f.ammoUsed = { ...(f.ammoUsed ?? {}), [ammo]: (f.ammoUsed?.[ammo] ?? 0) + n };
  }
  const strShort = w.str > p.attributes.strength.level ? (w.str - p.attributes.strength.level) * 2 : 0;
  const aim = ranged ? p.attributes.perception.level * 0.5 + p.attributes.agility.level * 0.25 : p.attributes.agility.level * 0.5 + p.attributes.perception.level * 0.2;
  let att = 20 + st.level * 1.5 + aim + def.acc + w.acc + f.momentum * 3 + rec.mastery * 0.1 + pl * 0.15 - strShort;
  if (def.effects?.firstTurn && f.turn === 1) att += def.effects.firstTurn;
  if (def.effects?.counter && wasDefended) att += 15;
  const stance = f.stance ? (MOVES[f.stance] as MoveDef) : null;
  if (stance?.effects?.accuracy) att += stance.effects.accuracy;
  // Talents.
  if (f.fearless) att += f.fearless.bonus;
  att += boostFlat(p, state.time, "luck") - boostFlat(p, state.time, "courage") * 5;
  if (ranged) att += talent(p, "deadEye") * 5;
  if (f.hunt && f.turn === 1) att += [0, 15, 25, 35][talent(p, "patientHunter")]!;
  if (p.map && isNight(state)) att += [0, 0, 5, 10][talent(p, "nightOwl")]!;
  // Bows and slings are clumsy up close; at far range everything is harder to hit.
  if (ranged && (f.range === "close" || f.range === "grapple") && m !== "pointBlank" && m !== "snapShot" && m !== "retreatingShot") att -= 15;
  if (ranged && f.range === "far" && m !== "aimedShot") att -= 5;
  if (f.stamina <= 0) att -= 15;
  att *= performanceMultiplier(p);
  let dfn = (foe.def ?? fdef.def) + (foe.down ? -20 : 0) + (foe.stagger > 0 ? -10 : 0);
  if (f.grappling === ti) dfn -= 10;
  const chance = clamp(0.55 + (att - dfn) / 100, 0.05, 0.95);
  const targets = def.effects?.hitsAll ? activeFoes(f).filter((i) => f.range === "close" || f.range === "mid" || i === ti) : [ti];
  if (def.effects?.toRange) f.range = def.effects.toRange;
  let any = false;
  const swings = def.effects?.hits ?? 1;
  for (const i of targets) for (let k = 0; k < swings; k++) {
    const t = f.foes[i]!;
    if (t.out) continue;
    if (!rng.chance(chance)) { f.log.push(`Your ${def.name.toLowerCase()} misses ${i === ti ? "" : "one of them"}`.trim() + "."); continue; }
    any = true;
    const loc = partFor(rng);
    const strF = ranged
      ? (prof === "firearms" ? 0.8 + p.attributes.perception.level / 100 : 0.5 + (p.attributes.strength.level + p.attributes.perception.level) / 90)
      : def.dmg === "blunt" || !w.cutting ? 0.55 + p.attributes.strength.level / 40 : 0.4 + (p.attributes.strength.level + p.attributes.agility.level) / 80;
    const spent = def.momentum < 0 ? -def.momentum : 0;
    let dmg = def.power * w.mult * strF * (1 + spent * 0.25) * (1 + rec.mastery / 200) * (1 + pl / 200) * (0.8 + rng.next() * 0.4) * loc.mult;
    if (def.style === "brawler" && def.dmg === "blunt") dmg *= 1 + talent(p, "ironFists") * 0.1;
    const crit = rng.chance(0.07 + (ranged && loc.part === "head" ? 0.05 + (talent(p, "deadEye") >= 3 ? 0.05 : 0) : 0));
    if (crit) dmg *= 1.6;
    dmg = Math.max(0.5, dmg - fdef.armour * (def.dmg === "cut" && w.cutting ? 0.7 : 1));
    t.hp -= dmg;
    const bits: string[] = [`${dmg.toFixed(0)} damage`];
    if (w.cutting && def.dmg === "cut") {
      const keen = talent(p, "keenEdge");
      t.bleed += ((def.effects?.bleed ?? 0) + dmg * 0.06) * (1 + keen * 0.25);
      if (w.style === "swordsman") {
        count(p, "cuts");
        const wi = weaponOf(p);
        if (wi) wi.edge = Math.max(0, wi.edge - 0.4 * [1, 0.7, 0.5, 0.3][keen]!);
      }
    } else if (!ranged) count(p, f.grappling !== null ? "grappleHits" : "punches");
    if (ranged) {
      count(p, "rangedHits");
      if (ammo === "stones") count(p, "stoneHits");
      if (ammo === "arrows") count(p, "arrowHits");
    }
    if (loc.part === "head" && rng.chance(0.35)) { t.stagger = Math.max(t.stagger, 1); bits.push("staggered"); }
    if (def.effects?.stagger && rng.chance(def.effects.stagger)) { t.stagger = Math.max(t.stagger, 1); if (!bits.includes("staggered")) bits.push("staggered"); }
    if (def.effects?.knockdown && rng.chance(def.effects.knockdown * (fdef.tier >= 4 ? 0.3 : 1))) { t.down = true; bits.push("knocked down"); }
    if (def.effects?.slow) { t.slowed = true; }
    if (def.effects?.disarm && t.weapon && rng.chance(def.effects.disarm)) { bits.push(`disarmed (${(GEAR[t.weapon] as GearDef).name.toLowerCase()} falls)`); t.weapon = null; }
    if (def.effects?.grab) { f.grappling = i; count(p, "grabs"); bits.push("you have hold of them"); }
    if (def.effects?.choke) { t.choke++; bits.push(t.choke >= 3 ? "they go limp" : "the choke tightens"); if (t.choke >= 3) t.out = "ko"; }
    if (def.momentum > 0) f.momentum = Math.min(5, f.momentum + def.momentum);
    if (m === "headbutt") p.health.parts.head -= 1;
    f.log.push(`${crit ? "A perfect " : "Your "}${def.name.toLowerCase()} ${ranged ? "hits" : "lands on"} ${i === ti ? "the" : "another"} ${t.name.toLowerCase()}'s ${loc.part}: ${bits.join(", ")}.`);
    if (t.hp <= 0 && !t.out) t.out = fdef.human && rng.chance(0.6) ? "ko" : "dead";
    if (t.out) f.log.push(`The ${t.name.toLowerCase()} ${t.out === "dead" ? (fdef.human ? "falls and doesn't get up" : "is dead") : "is out cold"}.`);
  }
  if (prof) gainProf(p, prof, any ? 0.5 * Math.max(1, fdef.tier) : 0.2);
  if (def.effects?.backOff && f.grappling === null) {
    f.range = RANGES[Math.min(RANGES.length - 1, RANGES.indexOf(f.range) + 1)]!;
    count(p, "backoffs");
    f.log.push(`You step back as you shoot. (${RANGE_NAMES[f.range]} range)`);
  }
  if (ammo && (p.combat.ammo[ammo] ?? 0) <= 0) f.log.push(`That was your last of the ${ammoName(ammo)}.`);
  if (f.turn === 1 && any) count(p, "firstStrikes");
  // Every attack teaches the style a little; landing hits teaches more.
  const xp = (any ? 2 : 1) * Math.max(1, fdef.tier) ** 1.3;
  f.xp[def.style] = (f.xp[def.style] ?? 0) + xp;
  trainAttribute(p, ranged ? "perception" : def.dmg === "cut" ? "agility" : "strength", 0.3, state.time, fdef.tier * 12);
}

/** After a fight: pick up the arrows and knives you can find (design 05: Sniper). */
export function recoverAmmo(p: Player, f: FightState, rng: Rng): string | null {
  if (!f.ammoUsed || f.result === "fled" || f.result === "lost" || f.result === "surrendered") return null;
  const got: string[] = [];
  for (const [a, n] of Object.entries(f.ammoUsed) as [keyof typeof AMMO, number][]) {
    let back = 0;
    for (let i = 0; i < n; i++) if (rng.chance(AMMO[a].recover)) back++;
    if (back) { p.combat.ammo[a] = (p.combat.ammo[a] ?? 0) + back; got.push(`${back} ${ammoName(a)}`); }
  }
  return got.length ? `You gather up ${got.join(" and ")}.` : null;
}

function useTalent(state: GameState, f: FightState, t: TalentId): void {
  const p = state.player!;
  const lvl = talent(p, t);
  if (!lvl || f.usedTalents?.includes(t)) return;
  (f.usedTalents ??= []).push(t);
  if (t === "secondWind") {
    f.stamina = Math.min(f.maxStamina, f.stamina + [0, 25, 40, 50][lvl]!);
    f.momentum = Math.min(5, f.momentum + [0, 0, 1, 2][lvl]!);
    if (lvl >= 3) { const worst = [...p.health.injuries].sort((a, b) => b.bleeding - a.bleeding)[0]; if (worst) worst.bleeding = 0; }
    f.log.push("You find a second wind. Your breath comes back, and your legs with it.");
  } else if (t === "fearless") {
    f.fearless = { turns: [0, 3, 4, 5][lvl]!, bonus: [0, 10, 15, 20][lvl]! };
    f.log.push("Something in you goes still and cold. You're not afraid of them.");
  }
}

function foeAttack(def: CreatureDef, foe: Foe, range: Range, rng: Rng): Attack | null {
  const options = def.attacks.filter((a) => (a.range ? a.range === range : range === "close" || range === "grapple"));
  if (!options.length) return null;
  const a = rng.pick(options);
  if (def.human && foe.weapon) {
    const w = GEAR[foe.weapon] as GearDef;
    const edged = w.style === "swordsman";
    return { name: `${edged ? "slashes" : "swings"} with a ${w.name.toLowerCase()}`, power: a.power * (w.damage ?? 1), acc: a.acc + (w.acc ?? 0), dmg: edged ? "cut" : "blunt", bleed: edged ? 1 : 0, ...(a.knockdown ? { knockdown: a.knockdown } : {}) };
  }
  if (foe.power !== undefined) return { name: rng.pick(["punches", "swings at you", "kicks"]), power: foe.power, acc: 0, dmg: "blunt" };
  if (def.human && !foe.weapon) return { name: "punches", power: 3.5, acc: 0, dmg: "blunt" };
  return a;
}

function foeTurn(state: GameState, rng: Rng, f: FightState, i: number): void {
  const p = state.player!;
  const foe = f.foes[i]!;
  const def = CREATURES[foe.creature] as CreatureDef;
  if (foe.out) return;
  if (foe.down) { foe.down = false; f.log.push(`The ${foe.name.toLowerCase()} gets back up.`); return; }
  if (foe.stagger > 0) { foe.stagger--; f.log.push(`The ${foe.name.toLowerCase()} is still reeling.`); return; }
  // Morale: most things flee or give up when badly hurt (design 05 §4.6). Prey runs.
  const hurt = foe.hp / foe.maxHp;
  if (!def.fearless && !f.spar) {
    const allyDown = f.foes.some((x) => x.out === "dead" || x.out === "ko");
    if (f.hunt || def.behaviour === "flee") {
      if (!foe.slowed && rng.chance(f.hunt ? 0.45 : 0.6)) { foe.out = "fled"; f.log.push(`The ${foe.name.toLowerCase()} bolts and gets away.`); return; }
    } else if ((def.tier + (f.foes.length >= 3 ? 1 : 0) <= playerTier(p) + 1 || hurt < 0.15) && (hurt < (def.human ? 0.4 : 0.3) || (allyDown && hurt < 0.6 && rng.chance(0.3)))) {
      if (rng.chance(def.human ? 0.55 : 0.45)) {
        foe.out = def.human && rng.chance(0.4) ? "surrendered" : foe.slowed ? "surrendered" : "fled";
        f.log.push(foe.out === "fled" ? `The ${foe.name.toLowerCase()} turns and runs.` : `The ${foe.name.toLowerCase()} gives up.`);
        return;
      }
    }
  }
  if (f.grappling === i) {
    // Trying to break free.
    if (rng.chance(0.35 + def.str * 0.1 - p.attributes.strength.level / 100)) { f.grappling = null; f.range = "close"; f.log.push(`The ${foe.name.toLowerCase()} breaks free.`); return; }
  }
  let atk = foeAttack(def, foe, f.range, rng);
  if (!atk) {
    // Close the distance (a leg wound slows them down).
    if (foe.slowed && rng.chance(0.5)) { f.log.push(`The ${foe.name.toLowerCase()} limps toward you.`); return; }
    f.range = RANGES[Math.max(1, RANGES.indexOf(f.range) - 1)]!;
    f.log.push(`The ${foe.name.toLowerCase()} closes in. (${RANGE_NAMES[f.range]} range)`);
    return;
  }
  if (f.range === "mid" && atk.range === "mid") f.range = "close";
  // People fight with real moves you can learn by watching (insight).
  if (foe.moves?.length && def.human && rng.chance(0.35)) {
    const usableMoves = foe.moves.filter((m) => (MOVES[m] as MoveDef).ranges.includes(f.range) && !(MOVES[m] as MoveDef).stance);
    if (usableMoves.length) {
      const mv = rng.pick(usableMoves);
      const md = MOVES[mv] as MoveDef;
      atk = { ...atk, name: `uses ${md.name}`, power: atk.power * 1.15, ...(md.effects?.knockdown ? { knockdown: md.effects.knockdown * 0.6 } : {}) };
      (f.seen ??= []).push(mv);
    }
  }
  // They may go for one of your people instead.
  const ally = f.allies?.length ? pickAllyTarget(f, rng) : null;
  if (ally) { hitAlly(f, ally, foe.name, atk.name, atk.power * (def.human ? 1.05 : def.str) * 2, (foe.att ?? def.att) + atk.acc, rng); return; }
  const w = weaponOf(p);
  const wdef = w ? gearDef(w) : null;
  const stance = f.stance ? (MOVES[f.stance] as MoveDef) : null;
  let dfn = 15 + p.skills.dodge.level * 0.5 + p.attributes.agility.level * 0.4 + (stance?.effects?.defence ?? 0);
  const parry = wdef && wdef.style !== "sniper" ? (wdef.parry ?? 0) + p.skills.parry.level * 0.4 + p.combat.styles[wdef.style ?? "brawler"].level + profLevel(p, profInHand(p)) * 0.1 : 0;
  dfn = Math.max(dfn, 15 + parry + p.attributes.agility.level * 0.3 + (stance?.effects?.defence ?? 0));
  const arm = armourOf(p);
  if (arm) dfn -= (gearDef(arm).agiPenalty ?? 0) * 2;
  if (f.defending) dfn += 15;
  dfn += guardBonus(f);
  if (f.fearless) dfn += f.fearless.bonus;
  if (p.map && isNight(state)) dfn += [0, 0, 5, 10][talent(p, "nightOwl")]!;
  if (f.down) dfn -= 15;
  // Outnumbered: you can't watch everyone at once.
  dfn -= Math.max(0, activeFoes(f).length - 1) * 5;
  if (f.stamina <= 0) dfn -= 10;
  dfn *= performanceMultiplier(p);
  const chance = clamp(0.5 + ((foe.att ?? def.att) + atk.acc - dfn) / 100, 0.05, 0.95);
  if (!rng.chance(chance)) {
    f.defended = true;
    const parried = parry > 0 && parry >= p.skills.dodge.level * 0.5;
    f.log.push(`The ${foe.name.toLowerCase()} ${atk.name.replace(/^(\w+)s\b/, "$1s")} but you ${parried ? "parry" : "dodge"}.`);
    count(p, "dodges");
    if (parried && wdef?.style === "swordsman") count(p, "bladeDefends");
    trainSkill(p, parried ? "parry" : "dodge", 0.6, state.time, def.tier * 12);
    return;
  }
  const strMult = def.human ? 0.55 + 20 / 40 : def.str;
  let dmg = atk.power * strMult * (0.8 + rng.next() * 0.4);
  if (arm) dmg -= gearDef(arm).armour ?? 0;
  if (stance?.effects?.blockBlunt && atk.dmg === "blunt") dmg *= 1 - stance.effects.blockBlunt;
  dmg = Math.max(0.5, dmg);
  const part = pickPart(rng);
  const what = hit(p, part, dmg, atk.dmg, atk.bleed ?? 0);
  if (atk.dmg === "blunt") count(p, "bluntTaken");
  const bits: string[] = [what];
  if (atk.knockdown && rng.chance(atk.knockdown * (f.defending ? 0.5 : 1))) { f.down = true; f.grappling = null; bits.push("you go down"); }
  if (atk.venom && rng.chance(atk.venom)) { poison(p, def.tier >= 3 ? 3 : 1, `a ${def.name.toLowerCase()}`); bits.push("venom burns in the wound"); }
  f.log.push(`The ${foe.name.toLowerCase()} ${atk.name}: ${bits.join(", ")}.`);
  trainAttribute(p, "toughness", 0.25, state.time, def.tier * 12);
}

function pickPart(rng: Rng): BodyPart {
  const w: Record<BodyPart, number> = { head: 0.12, chest: 0.26, stomach: 0.18, leftArm: 0.11, rightArm: 0.11, leftLeg: 0.11, rightLeg: 0.11 };
  let r = rng.next();
  for (const b of BODY_PARTS) { r -= w[b]; if (r <= 0) return b; }
  return "chest";
}

function talk(state: GameState, rng: Rng, f: FightState): void {
  const p = state.player!;
  const def = CREATURES[f.foes[0]!.creature] as CreatureDef;
  const hurt = f.foes.reduce((s, x) => s + (x.out ? 1 : 0), 0) / f.foes.length;
  const tierGap = playerTier(p) - def.tier;
  const chance = clamp(0.05 + p.skills.intimidation.level / 150 + p.skills.persuasion.level / 200 + p.attributes.charisma.level / 200 + hurt * 0.5 + tierGap * 0.15, 0.02, 0.8);
  trainSkill(p, "intimidation", 0.5, state.time, 20);
  if (rng.chance(chance)) {
    for (const x of f.foes) if (!x.out) x.out = "fled";
    f.log.push(def.behaviour === "killer" ? "\"Fine. You never saw us.\" They back away into the dark." : "\"Not worth it.\" They spit and leave.");
    f.result = "won";
  } else f.log.push(rng.pick(["They laugh at you.", "\"Nice try, kid.\"", "Nobody's listening."]));
}

function flee(state: GameState, rng: Rng, f: FightState): void {
  const p = state.player!;
  const def = CREATURES[f.foes[0]!.creature] as CreatureDef;
  const mySpeed = 4 * (0.85 + p.skills.athletics.level / 250 + p.attributes.endurance.level / 250) * (p.health.injuries.some((i) => (i.part === "leftLeg" || i.part === "rightLeg") && i.severity >= 2) ? 0.6 : 1);
  const theirs = Math.max(...activeFoes(f).map((i) => (f.foes[i]!.slowed ? def.speed * 0.4 : def.speed)), 0.1);
  const rangeBonus = f.range === "far" ? 0.3 : f.range === "mid" ? 0.12 : 0;
  const chance = clamp(0.35 + (mySpeed - theirs) / theirs + rangeBonus + p.skills.stealth.level / 300 - (f.down ? 0.3 : 0), 0.03, 0.95);
  f.stamina -= 8;
  trainSkill(p, "athletics", 0.6, state.time, 20);
  if (rng.chance(chance)) {
    f.result = "fled";
    f.log.push("You run for it, and you get away.");
  } else {
    f.log.push("You try to run, but they're faster.");
  }
}

function endOfTurn(state: GameState, f: FightState): void {
  const p = state.player!;
  for (const x of f.foes) {
    if (x.out || x.bleed <= 0) continue;
    x.hp -= x.bleed * 0.6;
    x.bleed *= 0.85;
    if (x.hp <= 0) { x.out = "dead"; f.log.push(`The ${x.name.toLowerCase()} collapses from blood loss.`); }
  }
  // Your stamina recovers a little each turn; bleeding drains your blood.
  f.stamina = Math.min(f.maxStamina, Math.max(0, f.stamina) + 2);
  const tough = talent(p, "hardToKill");
  for (const i of p.health.injuries) if (i.bleeding > 0) p.health.blood = Math.max(0, p.health.blood - i.bleeding * 0.02 * [1, 1, 0.85, 0.7][tough]!);
  if (f.fearless && --f.fearless.turns <= 0) { delete f.fearless; f.log.push("The fire goes out of you. You're just yourself again."); }
  if (f.spar) {
    for (const x of f.foes) if (!x.out && x.hp < x.maxHp * 0.35) { x.out = "surrendered"; f.log.push(`The ${x.name.toLowerCase()} stumbles back and raises a hand: they yield.`); }
    if (healthFraction(p, state.time) < 0.6 && !f.result && activeFoes(f).length) { f.result = "lost"; f.log.push("You can't keep going. You yield."); return; }
  }
  if (activeFoes(f).length === 0 && !f.result) {
    const beaten = f.foes.some((x) => x.out === "dead" || x.out === "ko" || x.out === "surrendered");
    f.result = beaten ? "won" : "escaped";
    f.log.push(beaten ? "It's over. You won." : f.hunt ? "It got away." : "They're gone.");
    return;
  }
  const crisis = checkCrisis(p, state.time);
  if (crisis) {
    f.result = "lost";
    f.log.push(crisis.kind === "dead" ? crisis.cause : "Everything goes black.");
  } else if (healthFraction(p, state.time) < [0.35, 0.3, 0.25, 0.2][tough]! - boostFlat(p, state.time, "courage") * 0.05) {
    f.result = "lost";
    f.log.push("The pain is too much. Your legs give out and everything goes black.");
  }
  if (f.turn > 60 && !f.result) {
    f.result = "fled";
    f.log.push("Exhausted, both sides break apart.");
  }
}

export function creatureName(id: CreatureId): string {
  return (CREATURES[id] as CreatureDef).name;
}

export function isGearId(x: string): x is GearId {
  return x in GEAR;
}
