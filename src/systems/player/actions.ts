import { commitCrime, crimeOptions } from "../crime/crime";
import { boostMult } from "../growth/boosters";
import { AMMO } from "../../data/gear";
import { type BoosterDef, type BoosterId, BOOSTERS } from "../../data/boosters";
import { useBooster } from "../growth/boosters";
import { ammoInHand, currentStyle, gainProf, gearDef, hasKit, profInHand, weaponOf } from "../combat/gear";
import { workout } from "../growth/training";
import { talent } from "../growth/talents";
import { count } from "../combat/gear";
// Everything the player can do, by location and time. Actions take realistic time:
// talking or buying takes minutes, a shift takes hours (design 11 §5).
import { GOODS, type GoodId } from "../../data/goods";
import { JOBS, type JobDef } from "../../data/jobs";
import { isOpen, LOCATIONS, type LocationDef, type LocationId } from "../../data/locations";
import type { AttributeId, SkillId } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { MINUTES_PER_DAY, toDate } from "../../core/time";
import { addLog, isMarketDay } from "../simulation";
import { guardContractHere, guardNightDone } from "../board/contracts";
import { talkToVisitor, visitorHere } from "../board/events";
import { startFightWith } from "../combat/fight";
import { GEAR, type GearDef } from "../../data/gear";
import { bookProgress, books, bookTeaches, readBlocker, readBook } from "../growth/books";
import { fullName } from "../people/generate";
import { hearRumour, living, pickRumour } from "../people/gossip";
import { curfewNow, isFestival } from "../people/leaders";
import { peopleAt, whereIs } from "../people/schedule";
import { changeCloseness, curfewCheck, gapFactor, jobName, noticed } from "../people/talk";
import { hasFamily } from "./creation";
import { PLAYER_HOUSEHOLD } from "../people/family";
import { injure, isBleeding, remember } from "./health";
import { eat, edibleInInventory, foodValue, PROTEIN_FOODS } from "./needs";
import { trainAttribute, trainSkill } from "./progress";
import { carryCapacity, carryWeight } from "./shop";
import { advancePlayer, type AdvanceResult } from "./time";
import type { Activity, Player } from "./types";
import { finishShift, hire, hireBlocker, jobRank, quit, rankName, shiftBlocker, villageJobs } from "./work";

export interface Action {
  id: string;
  label: string;
  detail: string;
  minutes: number;
  activity: Activity;
  /** Why it can't be done now (null = available). */
  blocked: string | null;
  run: (state: GameState, rng: Rng, p: Player) => string[];
}

export interface ActionOutcome {
  messages: string[];
  advance: AdvanceResult;
}

const IDLE: Activity = { kind: "idle", effort: 0.8 };
const REST: Activity = { kind: "rest", effort: 0.7 };
const TRAIN: Activity = { kind: "train", effort: 1.8 };

// ---------- Travel ----------
export function travelMinutes(p: Player, from: LocationId, to: LocationId): number {
  if (from === to) return 0;
  const a = LOCATIONS[from].district;
  const b = LOCATIONS[to].district;
  let m = a === b ? 8 : a === "Farmland" || b === "Farmland" || a === "Outskirts" || b === "Outskirts" ? 25 : 15;
  if (p.traits.includes("lightFooted")) m *= 0.85;
  const load = carryWeight(p) / carryCapacity(p);
  if (load > 1) m *= 1.5;
  if (p.health.injuries.some((i) => (i.part === "leftLeg" || i.part === "rightLeg") && i.severity >= 2)) m *= 1.5;
  return Math.round(m);
}

export function travel(state: GameState, rng: Rng, to: LocationId): ActionOutcome {
  const p = state.player!;
  const minutes = travelMinutes(p, p.location, to);
  const adv = advancePlayer(state, rng, minutes, { kind: "travel", effort: 1.1 });
  const messages: string[] = [];
  if (!adv.interrupted) {
    p.location = to;
    trainSkill(p, "athletics", minutes / 60, state.time, 5);
    messages.push(`You walk to the ${LOCATIONS[to].name.toLowerCase()} (${minutes} min).`);
    const caught = curfewCheck(state, rng);
    if (caught) { messages.push(caught); addLog(state, "you", caught); }
  }
  return { messages, advance: adv };
}

// ---------- Running an action ----------
export function perform(state: GameState, rng: Rng, action: Action): ActionOutcome {
  const p = state.player!;
  if (action.blocked) return { messages: [action.blocked], advance: { minutes: 0, interrupted: null, message: null, days: 0 } };
  const adv = advancePlayer(state, rng, action.minutes, action.activity);
  if (adv.interrupted) return { messages: [], advance: adv };
  const messages = action.run(state, rng, p);
  for (const m of messages) addLog(state, "you", m);
  return { messages, advance: adv };
}

/**
 * A routine (design 05 §6, quality of life): do the same thing several times in a row.
 * Stops on its own on injury, hunger, exhaustion, danger, a fight or an important event.
 */
export function performRepeat(state: GameState, rng: Rng, actionId: string, times: number): ActionOutcome & { done: number; stopped: string | null } {
  const p = state.player!;
  const all: string[] = [];
  let last: ActionOutcome = { messages: [], advance: { minutes: 0, interrupted: null, message: null, days: 0 } };
  let done = 0;
  let stopped: string | null = null;
  for (let i = 0; i < times; i++) {
    const a = availableActions(state).find((x) => x.id === actionId);
    if (!a) { stopped = "You can't do that here any more."; break; }
    if (a.blocked) { stopped = a.blocked; break; }
    if (i > 0) {
      if (p.needs.hunger < 25) { stopped = "You stop: you're hungry."; break; }
      if (p.needs.energy < 20) { stopped = "You stop: you're exhausted."; break; }
    }
    const injuries = p.health.injuries.length;
    const events = state.people.events.length + state.board.events.length;
    last = perform(state, rng, a);
    done++;
    all.push(...last.messages);
    if (last.advance.interrupted || p.dead || p.fight || p.encounter) { stopped = last.advance.message ?? "Something interrupts you."; break; }
    if (p.health.injuries.length > injuries) { stopped = "You stop: you're hurt."; break; }
    if (state.people.events.length + state.board.events.length > events) { stopped = "You stop: something's happened."; break; }
  }
  // Keep it short: the last few lines plus the summary.
  const msgs = all.length > 6 ? [...all.slice(0, 2), "…", ...all.slice(-3)] : all;
  if (times > 1) msgs.unshift(`Done ${done} time${done === 1 ? "" : "s"}.${stopped && done < times ? ` ${stopped}` : ""}`);
  return { messages: msgs, advance: last.advance, done, stopped };
}

// ---------- The list of actions here and now ----------
export function availableActions(state: GameState): Action[] {
  const p = state.player;
  if (!p || p.dead) return [];
  const d = toDate(state.time);
  const loc = p.location;
  const def = LOCATIONS[loc] as LocationDef;
  const open = isOpen(def, d.hour, isMarketDay(state));
  const acts: Action[] = [];
  const add = (a: Omit<Action, "blocked"> & { blocked?: string | null }) => acts.push({ ...a, blocked: a.blocked ?? null });
  const closed = open ? null : `The ${def.name.toLowerCase()} is closed right now.`;

  // Anywhere
  add({ id: "wait", label: "Wait an hour", detail: "Let time pass.", minutes: 60, activity: IDLE, run: (s, _r, pl) => {
    if (pl.hidden.personality === "diligent" || pl.hidden.personality === "ambitious") pl.needs.stress = Math.min(100, pl.needs.stress + 1);
    const h = toDate(s.time).hour;
    if (h >= 8 && h < 18 && pl.location !== "lanes") noticed(s, "lazy", 0.15);
    return [];
  } });
  const food = edibleInInventory(p);
  add({
    id: "eat", label: "Eat from your bag", detail: food.length ? `Eat until full (${food.map((g) => GOODS[g].name.toLowerCase()).join(", ")}).` : "You have no food.",
    minutes: 20, activity: REST, blocked: food.length ? (p.needs.hunger > 92 ? "You're not hungry." : null) : "You have nothing to eat.",
    run: (_s, _r, pl) => [eatFromBag(pl)],
  });
  if (isBleeding(p) || p.health.injuries.some((i) => !i.treated && i.kind !== "infection")) {
    add({
      id: "bandage", label: "Bandage your wounds", detail: "Uses bandages. First Aid makes it work better.",
      minutes: 15, activity: REST, blocked: (p.inventory.bandages ?? 0) >= 1 ? null : "You have no bandages.",
      run: (s, r, pl) => [bandage(s, r, pl)],
    });
  }
  if ((p.inventory.medicine ?? 0) >= 1 && p.health.injuries.some((i) => (i.kind === "infection" || i.kind === "venom") && !i.treated)) {
    add({ id: "medicine", label: "Take medicine", detail: "Fights infection.", minutes: 5, activity: REST, run: (_s, _r, pl) => {
      pl.inventory.medicine = (pl.inventory.medicine ?? 0) - 1;
      for (const i of pl.health.injuries) if (i.kind === "infection" || i.kind === "venom") i.treated = true;
      return ["You take the bitter medicine. It works against fever and venom alike."];
    } });
  }

  // Home (family) or sleeping rough
  const family = hasFamily(p);
  if (loc === "lanes" && family) {
    add({ id: "sleep-home", label: "Sleep at home", detail: "Sleep until 5:00 (at most 10 hours) in your own bed.", minutes: sleepMinutes(state), activity: { kind: "sleep", effort: 0, sleepQuality: 1 },
      blocked: p.needs.energy > 85 && d.hour >= 7 && d.hour < 20 ? "You're not tired enough to sleep." : null,
      run: () => ["You wake up rested."] });
    const window = d.hour >= 5 && d.hour < 9 ? "morning" : d.hour >= 17 && d.hour < 21 ? "evening" : null;
    const already = window && p.homeMeals.day === d.dayIndex && p.homeMeals[window];
    add({ id: "family-meal", label: "Eat with your family", detail: "Breakfast 5–9, supper 17–21. Free, but plain.", minutes: 30, activity: REST,
      blocked: !window ? "Meals at home are at breakfast (5–9) and supper (17–21)." : already ? "You've already eaten this meal." : null,
      run: (s, _r, pl) => {
        if (pl.homeMeals.day !== d.dayIndex) pl.homeMeals = { day: d.dayIndex, morning: false, evening: false };
        if (window) pl.homeMeals[window] = true;
        eat(pl, 0.5, s.village.goods.fish.stock > 0);
        pl.needs.stress = Math.max(0, pl.needs.stress - 3);
        return [window === "morning" ? "Porridge and yesterday's bread. It's enough." : "A simple supper with your family."];
      } });
    add({ id: "chores", label: "Do chores", detail: "Fetch, carry, scrub. Your family appreciates it.", minutes: 60, activity: { kind: "work", effort: 1.2 }, run: (s, _r, pl) => {
      trainAttribute(pl, "strength", 0.6, s.time, 12);
      trainAttribute(pl, "endurance", 0.6, s.time, 12);
      pl.needs.stress = Math.max(0, pl.needs.stress - 1);
      return ["Chores done."];
    } });
    add(trainingAction("pushups", "Push-ups and sit-ups", "Simple training at home.", 60, { strength: 1.2, endurance: 0.8 }, {}, 18, p));
    add({ id: "shadowbox", label: "Shadowboxing (1 h)", detail: "Punch the air in the yard. A little Brawler XP, until about level 8.", minutes: 60, activity: TRAIN,
      run: (s, r) => ["You fight an invisible opponent until your arms burn.", ...workout(s, r, { attrs: { agility: 0.6, endurance: 0.4 }, style: { style: "brawler", xp: 4, upTo: 8 }, ceiling: 15, hours: 1, strain: 0.6, risk: 0 })] });
  }
  if (!family || loc !== "lanes") {
    const roughSpots: LocationId[] = ["lanes", "backAlleys", "harbour", "square", "graveyard", "warehouses"];
    if (roughSpots.includes(loc)) {
      add({ id: "sleep-rough", label: "Sleep rough here", detail: "Cold, uncomfortable, and you might wake up lighter.", minutes: sleepMinutes(state),
        activity: { kind: "sleep", effort: 0, sleepQuality: 0.6 },
        blocked: p.needs.energy > 70 && d.hour >= 7 && d.hour < 20 ? "You're not tired enough to sleep." : null,
        run: (s, r, pl) => sleepRough(s, r, pl) });
    }
  }

  // Village square
  if (loc === "square" && isFestival(state) && d.hour >= 11 && d.hour < 22) {
    const done = p.recent.includes(`festival:${d.dayIndex}`);
    add({ id: "festival", label: "Join the festival", detail: "Music, dancing, free food. Everyone's here.", minutes: 120, activity: { kind: "social", effort: 0.8 },
      blocked: done ? "You've already had your fill of the festival today." : null, run: (s, r, pl) => {
        pl.recent.push(`festival:${d.dayIndex}`);
        if (pl.recent.length > 12) pl.recent.shift();
        eat(pl, 0.8, true);
        pl.needs.stress = Math.max(0, pl.needs.stress - 20);
        trainSkill(pl, "music", 1, s.time, 20);
        noticed(s, "sociable", 0.5);
        return ["Lanterns, drums, grilled fish on sticks. For a few hours nobody worries about anything.", ...mingle(s, r)];
      } });
  }
  if (loc === "square") {
    add({ id: "water", label: "Carry water for neighbours", detail: "Buckets from the well. A few coins and sore arms.", minutes: 60, activity: { kind: "work", effort: 1.4 }, run: (s, r, pl) => {
      trainAttribute(pl, "strength", 1, s.time, 18);
      trainAttribute(pl, "endurance", 0.8, s.time, 18);
      const coins = r.int(1, 4);
      pl.money += coins;
      noticed(s, "kind", 0.3);
      return [`You carried water all hour and earned ${coins} b.`];
    } });
    add(trainingAction("laps", "Run laps around the village", "Training for your legs and lungs.", 60, { endurance: 1, agility: 0.4 }, { athletics: 1.5 }, 22, p));
    add({ id: "watch", label: "Watch people", detail: "Sit by the well and notice things.", minutes: 60, activity: REST, run: (s, r, pl) => {
      trainAttribute(pl, "perception", 1, s.time, 20);
      pl.needs.stress = Math.max(0, pl.needs.stress - 2);
      return [rumour(s, r, pl.location)];
    } });
  }

  // Tavern
  if (loc === "tavern") {
    const curfewShut = curfewNow(state) ? "Curfew: the tavern is shut for the night." : null;
    const closedT = curfewShut ?? closed;
    const meal = mealPrice(state);
    add({ id: "meal", label: `Buy a hot meal (${meal} b)`, detail: "Stew and bread. Fills you up.", minutes: 30, activity: REST, blocked: closedT ?? (p.money < meal ? "You can't afford it." : null), run: (s, _r, pl) => {
      pl.money -= meal;
      s.village.coin += meal;
      eat(pl, 0.7, true);
      pl.needs.stress = Math.max(0, pl.needs.stress - 3);
      return ["A hot bowl of fish stew. You feel human again."];
    } });
    const ale = Math.max(2, Math.round(state.village.goods.ale.price * 1.3));
    add({ id: "drink", label: `Have a drink (${ale} b)`, detail: "Ale takes the edge off.", minutes: 30, activity: REST, blocked: closedT ?? (p.money < ale ? "You can't afford it." : null), run: (s, _r, pl) => {
      pl.money -= ale;
      s.village.coin += ale;
      pl.needs.stress = Math.max(0, pl.needs.stress - 10);
      noticed(s, "drinker", 0.6);
      return ["The ale is thin, but it helps."];
    } });
    add({ id: "gossip", label: "Listen to gossip", detail: "Sit in a corner and keep your ears open.", minutes: 60, activity: REST, blocked: closedT, run: (s, r, pl) => {
      trainAttribute(pl, "perception", 0.8, s.time, 25);
      trainSkill(pl, "persuasion", 0.5, s.time);
      return [rumour(s, r, "tavern"), rumour(s, r, "tavern")].filter((x, i, a) => a.indexOf(x) === i);
    } });
    add({ id: "socialize", label: "Talk with the regulars", detail: "Make yourself known.", minutes: 60, activity: { kind: "social", effort: 0.8 }, blocked: closedT, run: (s, r, pl) => {
      trainAttribute(pl, "charisma", 1, s.time, 25);
      trainSkill(pl, "persuasion", 1.2, s.time);
      const per = pl.hidden.personality;
      const relief = per === "gregarious" || per === "cheerful" ? 10 : per === "loner" || per === "timid" ? -4 : 4;
      pl.needs.stress = Math.max(0, Math.min(100, pl.needs.stress - relief));
      noticed(s, "sociable", 0.4);
      return ["You trade stories with the regulars until the hour's gone.", ...mingle(s, r)];
    } });
    const room = Math.max(8, Math.round(12 * (state.village.goods.bread.price / GOODS.bread.base) ** 0.5));
    add({ id: "room", label: `Rent a room for the night (${room} b)`, detail: "A real bed, and a lock on the door.", minutes: sleepMinutes(state),
      activity: { kind: "sleep", effort: 0, sleepQuality: 1 },
      blocked: p.money < room ? "You can't afford a room." : p.needs.energy > 85 && d.hour >= 7 && d.hour < 20 ? "You're not tired enough to sleep." : null,
      run: (s, _r, pl) => { pl.money -= room; s.village.coin += room; return ["You slept in a proper bed for once."]; } });
  }

  // Shrine
  if (loc === "shrine") {
    add({ id: "meditate", label: "Sit quietly in the shrine", detail: "Let your mind settle.", minutes: 60, activity: REST, blocked: closed, run: (s, _r, pl) => {
      const per = pl.hidden.personality;
      const bonus = per === "calm" || per === "traditional" || per === "idealist" ? 6 : per === "reckless" || per === "hotheaded" ? -4 : 0;
      pl.needs.stress = Math.max(0, pl.needs.stress - 15 - bonus);
      trainAttribute(pl, "perception", 0.3, s.time, 20);
      noticed(s, "pious", 0.4);
      return ["Incense, silence, the sea far below. You feel calmer."];
    } });
    add({ id: "read", label: "Read in the shrine library", detail: "Old books about the island and the sea. Needs Literacy 10.", minutes: 90, activity: { kind: "study", effort: 0.8 },
      blocked: closed ?? (p.skills.literacy.level < 10 ? "You can't read well enough yet (Literacy 10)." : null), run: (s, _r, pl) => {
        trainSkill(pl, "literacy", 1.2, s.time, 40);
        trainSkill(pl, "history", 1.5, s.time, 40);
        trainSkill(pl, "geography", 0.8, s.time, 40);
        noticed(s, "studious", 0.3);
        return ["You read about storms, shipwrecks and a pirate who once hid on this island."];
      } });
  }

  // Clinic
  if (loc === "clinic") {
    const cost = treatmentCost(state, p);
    add({ id: "treat", label: cost ? `Get treated (${cost} b)` : "Get treated", detail: "The doctor cleans, stitches and splints.", minutes: 60, activity: REST,
      blocked: closed ?? (cost === 0 ? "You don't need treatment." : p.money < cost ? "You can't afford the treatment." : null), run: (s, _r, pl) => {
        pl.money -= cost;
        s.village.coin += cost;
        for (const i of pl.health.injuries) { i.treated = true; i.bleeding = 0; i.daysLeft = Math.ceil(i.daysLeft * 0.6); }
        pl.health.blood = Math.min(100, pl.health.blood + 10);
        return ["The doctor patches you up. \"Try not to come back too soon.\""];
      } });
  }

  // School
  if (loc === "school") {
    const fee = state.people.policy.schoolFee;
    const lesson = d.hour >= 8 && d.hour < 11;
    for (const [subj, label] of [["literacy", "letters"], ["numeracy", "numbers"], ["commerce", "trade and money"], ["geography", "the world's seas"]] as [SkillId, string][]) {
      add({ id: `school-${subj}`, label: `Lesson: ${label} (${fee ? `${fee} b` : "free"})`, detail: "Lessons run 8:00–11:00. The best way to learn these.", minutes: 180, activity: { kind: "study", effort: 0.9 },
        blocked: closed ?? (!lesson ? "Lessons start between 8:00 and 11:00." : p.money < fee ? "You can't pay the fee." : null), run: (s, _r, pl) => {
          pl.money -= fee;
          s.village.coin += fee;
          trainSkill(pl, subj, 5 * boostMult(pl, s.time, "study"), s.time, 60);
          trainAttribute(pl, "intelligence", 0.8, s.time, 40);
          noticed(s, "studious", 0.5);
          const mates = classmates(s, _r);
          const per = pl.hidden.personality;
          if (per === "curious") pl.needs.stress = Math.max(0, pl.needs.stress - 4);
          if (per === "freespirit" || per === "lazy") pl.needs.stress = Math.min(100, pl.needs.stress + 3);
          return [`Three hours of ${label}. Your head is full.`, ...mates];
        } });
    }
  }

  // Dojo
  if (loc === "dojo") {
    const fee = 10;
    add({ id: "dojo-class", label: `Take a dojo class (${fee} b)`, detail: "Footwork, guards, falls. Hard, and the seniors don't go easy.", minutes: 120, activity: { kind: "train", effort: 1.8 },
      blocked: closed ?? (p.money < fee ? "You can't pay the fee." : null), run: (s, r, pl) => {
        pl.money -= fee;
        s.village.coin += fee;
        trainSkill(pl, "dodge", 3, s.time, 45);
        trainSkill(pl, "parry", 2, s.time, 45);
        trainAttribute(pl, "agility", 1.5, s.time, 45);
        trainAttribute(pl, "endurance", 1, s.time, 45);
        noticed(s, "tough", 0.4);
        const msgs = ["Two hours of drills. Everything aches."];
        if (r.chance(0.06)) msgs.push(`A senior student went too hard: ${injure(pl, r, "bruise")}.`);
        return msgs;
      } });
  }

  // Drills with a wooden sword, anywhere quiet.
  if ((loc === "lanes" || loc === "square" || loc === "militiaYard") && hasKit(p, "woodenSword")) {
    add({ id: "swordDrills", label: "Sword drills with the wooden sword (1 h)", detail: "Cuts, guards, footwork. A little Swordsman XP, until about level 10.", minutes: 60, activity: TRAIN,
      run: (s, r) => ["Cut, guard, step. Cut, guard, step. A thousand times.", ...workout(s, r, { attrs: { agility: 0.7, strength: 0.3 }, style: { style: "swordsman", xp: 4, upTo: 10 }, ceiling: 20, hours: 1, strain: 0.6, risk: 0 })] });
  }
  // The militia yard: a straw dummy, a striking post, bottles on a wall.
  if (loc === "militiaYard") {
    const style = currentStyle(p);
    add({ id: "dummy", label: "Hit the straw dummy (1 h)", detail: "Drills for whatever's in your hands. Teaches a little, until about level 12. Real blades go dull.", minutes: 60, activity: TRAIN,
      blocked: style === "sniper" ? "Not with a ranged weapon. Try target practice." : null,
      run: (s, r, pl) => {
        const w = weaponOf(pl);
        if (w && gearDef(w).style === "swordsman") w.edge = Math.max(0, w.edge - 1.5);
        return ["You beat the stuffing out of a straw man.", ...workout(s, r, { attrs: { agility: 0.6, strength: 0.4 }, style: { style, xp: 6, upTo: 12 }, ceiling: 25, hours: 1, strain: 0.8, risk: 0.01 })];
      } });
    add({ id: "post", label: "Strike the post (1 h)", detail: "Bare knuckles on a wrapped post. Brawler XP until level 15, and tougher hands. It hurts.", minutes: 60, activity: TRAIN,
      run: (s, r) => ["Thud. Thud. Thud. Your knuckles split, then harden.", ...workout(s, r, { attrs: { toughness: 1, strength: 0.4 }, style: { style: "brawler", xp: 7, upTo: 15 }, ceiling: 30, hours: 1, strain: 1, risk: 0.05, injury: "bruise" })] });
    const ammo = ammoInHand(p);
    add({ id: "targets", label: "Target practice (1 h)", detail: "Bottles on the wall. Sniper XP until level 15, and a sharper eye. Uses about 5 shots; you'll find most of them again.", minutes: 60, activity: { kind: "train", effort: 1.1 },
      blocked: !ammo ? "You need a ranged weapon in your hands." : (p.combat.ammo[ammo] ?? 0) < 5 ? "You need at least 5 shots." : null,
      run: (s, r, pl) => {
        const a = ammoInHand(pl)!;
        let lost = 0;
        for (let i = 0; i < 5; i++) if (r.chance(1 - Math.min(0.9, AMMO[a].recover + 0.35))) lost++;
        pl.combat.ammo[a] = Math.max(0, (pl.combat.ammo[a] ?? 0) - lost);
        const prof = profInHand(pl);
        if (prof) gainProf(pl, prof, 1);
        trainAttribute(pl, "perception", 0.8, s.time, 35);
        return [`Clink. Miss. Clink. You lose ${lost || "none"} of your ${AMMO[a].name.toLowerCase()}.`, ...workout(s, r, { attrs: { agility: 0.3 }, style: { style: "sniper", xp: 7, upTo: 15 }, ceiling: 30, hours: 1, strain: 0.3, risk: 0 })];
      } });
  }

  // Woodcutters: log training
  if (loc === "woodcutters") {
    add(trainingAction("log-small", "Carry a small log (10 kg)", "Up and down the path.", 60, { strength: 1.2, endurance: 1 }, { labouring: 0.5 }, 22, p));
    add({ ...trainingAction("log-medium", "Carry a medium log (25 kg)", "Needs Strength 15. Watch your back.", 60, { strength: 1.5, endurance: 1, toughness: 0.5 }, { labouring: 0.6 }, 32, p, 0.04),
      blocked: p.attributes.strength.level < 15 ? "Too heavy for you yet (Strength 15)." : null });
    add({ ...trainingAction("log-heavy", "Drag a heavy log (50 kg)", "Needs Strength 25. Real risk of hurting yourself.", 60, { strength: 1.8, toughness: 1, endurance: 1 }, { labouring: 0.8 }, 45, p, 0.08),
      blocked: p.attributes.strength.level < 25 ? "Too heavy for you yet (Strength 25)." : null });
  }

  // Harbour
  if (loc === "harbour") {
    add({ ...trainingAction("swim", "Swim in the harbour", "Laps between the boats.", 60, { endurance: 1 }, { swimming: 2 }, 25, p, 0.01),
      blocked: state.weather.kind === "Storm" ? "Not in a storm. You'd drown." : null });
  }

  // Crime (design 14 §3): there's always a way to get money faster.
  for (const c of crimeOptions(state)) {
    add({ id: `crime-${c.id}`, label: c.label, detail: `${c.detail} It's a crime.`, minutes: c.minutes, activity: { kind: "work", effort: 1 }, blocked: c.blocked, run: (s, r) => commitCrime(s, r, c.id) });
  }

  // Boosters you carry (design 09 §3).
  for (const id of Object.keys(p.boosters) as BoosterId[]) {
    if ((p.boosters[id] ?? 0) < 1) continue;
    add({ id: `boost-${id}`, label: `Use: ${(BOOSTERS[id] as BoosterDef).name} (${p.boosters[id]})`, detail: (BOOSTERS[id] as BoosterDef).description, minutes: 5, activity: REST, run: (s, _r, pl) => [useBooster(s, pl, id)] });
  }

  // Books you own (design 04 §5): an hour at a time.
  for (const b of books(p)) {
    const name = (GEAR[b.id] as GearDef).name;
    add({ id: `read-${b.uid}`, label: `Read: ${name} (1 h)`, detail: `${bookTeaches(b)}. ${bookProgress(b)}.`, minutes: 60, activity: { kind: "study", effort: 0.7 },
      blocked: readBlocker(p, b) ?? (d.hour >= 22 || d.hour < 5 ? "Too dark to read." : null), run: (s, r) => { noticed(s, "studious", 0.2); return readBook(s, r, b.uid, 1); } });
  }

  // Contract: keep watch at night.
  const guard = guardContractHere(state);
  if (guard) {
    const window = d.hour >= 21 || d.hour < 2;
    add({ id: "guard", label: `Keep watch (contract, night ${guard.progress + 1} of ${guard.need})`, detail: "From now until dawn. Thieves may come.", minutes: Math.max(60, ((d.hour >= 21 ? 29 : 5) - d.hour) * 60 - d.minute),
      activity: { kind: "work", effort: 0.9 }, blocked: window ? null : "The watch starts between 21:00 and 2:00.", run: (s, r, pl) => {
        if (r.chance(0.45)) {
          pl.fight = startFightWith(pl, "thief", r.int(1, 2), null, { village: "guard" });
          return ["In the darkest hour, shapes creep toward the doors. Thieves!"];
        }
        return ["A long, cold, quiet night.", ...guardNightDone(s, true)];
      } });
  }
  // Wandering visitors at the tavern.
  const visitor = visitorHere(state);
  if (visitor) add({ id: "visitor", label: visitor.label, detail: "A stranger in the village.", minutes: 10, activity: { kind: "social", effort: 0.6 }, run: (s) => { talkToVisitor(s); return []; } });

  // Jobs here
  for (const id of villageJobs(state)) {
    const j = JOBS[id] as JobDef;
    if (j.location !== loc) continue;
    if (!p.jobs[id]) {
      add({ id: `hire-${id}`, label: `Ask for work: ${j.name.toLowerCase()}`, detail: `${j.shiftHours}-hour shifts from ${j.shiftStart}:00. Pays about ${j.pay[0]} b a shift to start.`,
        minutes: 10, activity: IDLE, blocked: closed ?? hireBlocker(state, p, id), run: (_s, _r, pl) => [hire(state, pl, id)] });
    } else {
      const rank = jobRank(p, id);
      const now = d.hour * 60 + d.minute;
      add({ id: `work-${id}`, label: `Work a shift: ${j.name.toLowerCase()}`, detail: `${rankName(rank)}. ${j.shiftHours} hours, about ${j.pay[rank]} b.`,
        minutes: j.shiftHours * 60, activity: { kind: "work", effort: j.effort * (1 - talent(p, "tireless") * 0.1) }, blocked: shiftBlocker(state, p, id),
        run: (s, r, pl) => finishShift(s, r, pl, id, Math.max(0, now - j.shiftStart * 60)).messages });
      add({ id: `quit-${id}`, label: `Quit: ${j.name.toLowerCase()}`, detail: "Leave this job.", minutes: 5, activity: IDLE, run: (_s, _r, pl) => [quit(pl, id)] });
    }
  }
  return acts;
}

// ---------- helpers ----------
/** School: the other kids in the lesson (design 04 §5: classmates, friends and rivals). */
function classmates(state: GameState, rng: Rng): string[] {
  const day = toDate(state.time).dayIndex;
  const kids = living(state).filter((n) => { const a = Math.floor((day - n.born) / 120); return a >= 10 && a <= 17 && n.household !== PLAYER_HOUSEHOLD; });
  if (!kids.length) return [];
  const n = rng.pick(kids);
  const first = !n.player.met;
  n.player.met = true;
  changeCloseness(n, n.personality === "proud" || n.personality === "vengeful" ? -0.5 : 1.2);
  return [first ? `You sit next to ${n.first} ${n.family}. You've seen them around, but never really talked.` : `${n.first} ${n.personality === "proud" ? "shows off every answer" : "whispers jokes through the lesson"}.`];
}
function sleepMinutes(state: GameState): number {
  const d = toDate(state.time);
  const now = d.hour * 60 + d.minute;
  const wake = 5 * 60;
  const until = now < wake ? wake - now : MINUTES_PER_DAY - now + wake;
  return Math.max(60, Math.min(10 * 60, until));
}

function trainingAction(
  id: string, label: string, detail: string, minutes: number,
  attrs: Partial<Record<AttributeId, number>>, skills: Partial<Record<SkillId, number>>, ceiling: number, p: Player, risk = 0,
): Action {
  return {
    id, label, detail: `${detail} Stops helping past about ${ceiling}.`, minutes, activity: { kind: "train", effort: 1.8 }, blocked: null,
    run: (s, r, pl) => {
      const logs = id.startsWith("log-");
      if (logs) count(pl, "logHours", minutes / 60);
      if (id === "swim") count(pl, "seaHours", minutes / 60);
      const carrier = logs ? [1, 1, 1.15, 1.3][talent(pl, "logCarrier")]! : 1;
      const a2 = Object.fromEntries(Object.entries(attrs).map(([a, b]) => [a, a === "strength" ? b * carrier : b]));
      const per = pl.hidden.personality;
      if (per === "lazy") pl.needs.stress = Math.min(100, pl.needs.stress + 3);
      if (per === "ambitious" || per === "brave") pl.needs.stress = Math.max(0, pl.needs.stress - 2);
      if (id !== "pushups") noticed(s, "tough", 0.3);
      return [`${label}: done.`, ...workout(s, r, { attrs: a2, skills, ceiling, hours: minutes / 60, strain: 1, risk })];
    },
    ...(p ? {} : {}),
  };
}

export function eatFromBag(p: Player): string {
  const eaten: string[] = [];
  for (const g of edibleInInventory(p)) {
    while ((p.inventory[g] ?? 0) > 0.001 && p.needs.hunger < 95) {
      const q = Math.min(1, p.inventory[g] ?? 0);
      eat(p, foodValue(g) * q, PROTEIN_FOODS.includes(g));
      const left = (p.inventory[g] ?? 0) - q;
      if (left < 0.01) delete p.inventory[g];
      else p.inventory[g] = left;
      if (!eaten.includes(GOODS[g].name.toLowerCase())) eaten.push(GOODS[g].name.toLowerCase());
    }
    if (p.needs.hunger >= 95) break;
  }
  return eaten.length ? `You eat: ${eaten.join(", ")}.` : "You eat what you have.";
}

export function bandage(state: GameState, rng: Rng, p: Player): string {
  p.inventory.bandages = (p.inventory.bandages ?? 0) - 1;
  if ((p.inventory.bandages ?? 0) < 0.01) delete p.inventory.bandages;
  const steady = talent(p, "steadyHands");
  const chance = 0.55 + p.skills.firstAid.level / 100 + steady * 0.1;
  trainSkill(p, "firstAid", steady >= 3 ? 3 : 2, state.time, 20);
  if (rng.chance(chance)) {
    count(p, "bandages");
    for (const i of p.health.injuries) if (i.kind !== "infection") { i.bleeding = 0; i.treated = true; }
    return "You clean and bandage your wounds. Neatly, too.";
  }
  for (const i of p.health.injuries) i.bleeding = i.bleeding * 0.4;
  return "Your bandaging is clumsy. The bleeding slows, but it's not right.";
}

function sleepRough(state: GameState, rng: Rng, p: Player): string[] {
  const msgs = ["You wake up stiff and cold."];
  const per = p.hidden.personality;
  p.needs.stress = Math.min(100, p.needs.stress + (per === "proud" || per === "traditional" ? 8 : per === "freespirit" ? 0 : 4));
  const theft = (p.background === "orphan" ? 0.05 : 0.12) * (1.5 - 0.5 * state.people.policy.patrols);
  if (p.money > 5 && rng.chance(theft)) {
    const lost = Math.ceil(p.money * (0.2 + rng.next() * 0.3));
    p.money -= lost;
    msgs.push(`Someone went through your pockets while you slept. ${lost} b gone.`);
    remember(p, `Robbed while sleeping rough (${lost} b)`);
  }
  return msgs;
}

function mealPrice(state: GameState): number {
  const g = state.village.goods;
  const perValue = 0.5 * (g.bread.price / 0.45) + 0.5 * (g.fish.price / 0.9);
  return Math.max(4, Math.round(perValue * 0.7 * 1.3));
}

function treatmentCost(state: GameState, p: Player): number {
  let c = 0;
  for (const i of p.health.injuries) {
    if (i.treated && i.kind !== "infection") continue;
    c += i.kind === "infection" || i.kind === "venom" ? 120 : i.severity === 1 ? 15 : i.severity === 2 ? 45 : 250;
  }
  return Math.round(c * state.people.policy.clinicPrice);
}

/** Gossip from the people around you; if they have nothing, market talk. */
function rumour(state: GameState, rng: Rng, loc: LocationId): string {
  const here = peopleAt(state, loc).map((x) => x.npc);
  const g = pickRumour(state, rng, here.length ? here : living(state).filter((n) => n.haunts.includes(loc)));
  if (g) return `You overhear: "${hearRumour(state, g)}"`;
  const goods = Object.keys(state.village.goods) as GoodId[];
  const gd = rng.pick(goods);
  const ratio = state.village.goods[gd].price / GOODS[gd].base;
  const truthful = rng.chance(0.75);
  const sayExpensive = truthful ? ratio > 1.15 : ratio <= 1.15;
  const name = GOODS[gd].name.toLowerCase();
  if (state.world.trader && rng.chance(0.3)) return `People are saying the trader's captain drives a hard bargain.`;
  return sayExpensive ? `You hear someone grumble that ${name} costs a fortune these days.` : `Someone mentions that ${name} is cheap right now.`;
}

/** Spending time with a crowd: you get to know one new face and warm up to a few others. */
function mingle(state: GameState, rng: Rng): string[] {
  const p = state.player!;
  const here = peopleAt(state, p.location).map((x) => x.npc).filter((n) => whereIs(state, n)?.doing !== "sleeping");
  if (!here.length) return [];
  const msgs: string[] = [];
  const strangers = here.filter((n) => !n.player.met);
  if (strangers.length) {
    const n = rng.pick(strangers);
    n.player.met = true;
    changeCloseness(n, 2 * Math.max(0.3, gapFactor(state, n)));
    msgs.push(`You got talking with ${fullName(n)}, the ${jobName(n)}, who seems ${n.mood > 60 ? "friendly enough" : "a bit tired of everything"}.`);
  }
  for (const n of here.filter((x) => x.player.met).slice(0, 3)) changeCloseness(n, 0.6 * gapFactor(state, n));
  return msgs;
}
