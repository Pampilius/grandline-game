import { playerFamily } from "../people/family";
import { advancePlayer } from "../player/time";
// Bank and moneylender (design 08 §5). Deposits are safe from robbers and earn a little; loans need
// security (something pledged, or a friend who vouches), cost real interest, and late payment brings
// debt collectors, then the law. The bank's own cash is limited by the village's wealth.
// Small villages without a bank have a moneylender at the tavern: no deposits, worse terms, rougher collectors.
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { GEAR, type GearDef } from "../../data/gear";
import { living, npcById } from "../people/gossip";
import { changeCloseness } from "../people/talk";
import { ageYears } from "../player/progress";
import { whereIs } from "../people/schedule";
import type { Npc } from "../people/types";
import type { GearItem } from "../combat/types";
import { itemValue } from "../board/deeds";
import { pushStory } from "../board/events";
import { remember } from "../player/health";

export interface Loan {
  id: number;
  principal: number;
  /** What you owe now (principal plus interest so far). */
  owed: number;
  /** Weekly interest rate. */
  rate: number;
  taken: number;
  due: number;
  /** Items held by the lender until you pay. */
  collateral: GearItem[];
  guarantor: number | null;
  /** Days overdue when we last acted on it. */
  stage: 0 | 1 | 2 | 3;
}

export interface MoneyState {
  kind: "bank" | "lender";
  /** The lender's cash to lend (limited by the village's wealth). */
  cash: number;
  /** The moneylender (a villager), if there's no bank. */
  lender: number | null;
  deposit: number;
  loans: Loan[];
  nextLoanId: number;
  /** Your record: + for loans repaid on time, − for late and unpaid ones. */
  standing: number;
  /** Total interest your deposits earned. */
  earned: number;
  /** The lender has gone to the law (or sent the heavies) over an unpaid debt. */
  lawCase: boolean;
}

export const BANK_DEPOSIT_RATE = 0.004; // per week (small)
export const BANK_LOAN_RATE = 0.03; // per week
export const LENDER_LOAN_RATE = 0.08; // per week

function day(state: GameState): number {
  return toDate(state.time).dayIndex;
}

/** Set up the bank (or moneylender) for a village. */
export function initMoney(state: GameState): MoneyState {
  const hasBank = state.village.locations.includes("bank");
  let lender: number | null = null;
  if (!hasBank) {
    const rich = living(state).filter((n) => n.profession === "merchant" || n.profession === "landowner" || n.profession === "innkeeper").sort((a, b) => b.money - a.money);
    lender = rich.find((n) => n.personality === "greedy" || n.personality === "ruthless" || n.personality === "cunning")?.id ?? rich[0]?.id ?? null;
  }
  return {
    kind: hasBank ? "bank" : "lender",
    cash: Math.round(Math.max(150, state.village.coin * (hasBank ? 0.08 : 0.02)) + state.village.level * 80),
    lender, deposit: 0, loans: [], nextLoanId: 1, standing: 0, earned: 0, lawCase: false,
  };
}

export function lenderNpc(state: GameState): Npc | undefined {
  const m = state.money;
  return m.lender !== null ? npcById(state, m.lender) : undefined;
}

/** Where you deal with them, and whether they're open now. */
export function moneyBlocker(state: GameState): string | null {
  const p = state.player!;
  const m = state.money;
  const h = toDate(state.time).hour;
  if (m.kind === "bank") {
    if (p.location !== "bank") return "Go to the moneylender's office in the village centre.";
    if (h < 9 || h >= 16) return "The office is open 9:00–16:00.";
    return null;
  }
  const n = lenderNpc(state);
  if (!n || n.gone) return "There's nobody lending money in this village any more.";
  const w = whereIs(state, n);
  if (!w || w.at !== p.location || w.doing === "sleeping") return `${n.first} ${n.family} lends money. Find them (they're often at the tavern in the evening).`;
  return null;
}

export function lenderName(state: GameState): string {
  const n = lenderNpc(state);
  return state.money.kind === "bank" ? "the moneylender's office" : n ? `${n.first} ${n.family}` : "the moneylender";
}

// ---------- Deposits ----------
export function deposit(state: GameState, amount: number): string {
  const p = state.player!;
  const m = state.money;
  if (m.kind !== "bank") return "The moneylender doesn't keep people's savings.";
  const why = moneyBlocker(state);
  if (why) return why;
  const a = Math.floor(Math.min(amount, p.money));
  if (a <= 0) return "You have nothing to put in.";
  p.money -= a;
  m.deposit += a;
  m.cash += a;
  return `You deposit ${a} b. Robbers can't take it from you now. (Savings: ${Math.floor(m.deposit)} b)`;
}

export function withdraw(state: GameState, amount: number): string {
  const p = state.player!;
  const m = state.money;
  const why = moneyBlocker(state);
  if (why) return why;
  const a = Math.floor(Math.min(amount, m.deposit, m.cash));
  if (a <= 0) return m.deposit > 0 ? "The office has no cash today. Come back another day." : "You have no savings here.";
  m.deposit -= a;
  m.cash -= a;
  p.money += a;
  return `You take out ${a} b. (Savings left: ${Math.floor(m.deposit)} b)`;
}

// ---------- Loans ----------
export interface LoanTerms {
  max: number;
  rate: number;
  days: number;
  /** Why you can't borrow, if you can't. */
  blocked: string | null;
}

/** People who might vouch for you: close friends with money of their own. */
export function guarantors(state: GameState): Npc[] {
  const d = day(state);
  return living(state).filter((n) => n.player.closeness >= 55 && n.money >= 40 && Math.floor((d - n.born) / 120) >= 18);
}

/** How much they'll lend you, with this security. */
export function loanTerms(state: GameState, security: { collateral: number[]; guarantor: number | null }): LoanTerms {
  const p = state.player!;
  const m = state.money;
  const bank = m.kind === "bank";
  const rate = (bank ? BANK_LOAN_RATE : LENDER_LOAN_RATE) * (m.standing < 0 ? 1.5 : m.standing >= 3 ? 0.8 : 1);
  const days = bank ? 28 : 14;
  if (m.loans.length >= 2) return { max: 0, rate, days, blocked: "Pay off what you owe first (two loans at most)." };
  if (m.standing <= -3) return { max: 0, rate, days, blocked: `${bank ? "The office" : "They"} won't lend to you again. Not after last time.` };
  const items = p.combat.gear.filter((g) => security.collateral.includes(g.uid));
  const pledged = items.reduce((s, g) => s + itemValue(g), 0) * (bank ? 0.5 : 0.6);
  const g = security.guarantor !== null ? npcById(state, security.guarantor) : undefined;
  const vouched = g && g.player.closeness >= 55 ? Math.min(g.money * 0.5, 50 + (g.player.closeness - 55) * 4) : 0;
  // On your own name: nothing until 16; then a little, more with a good record and a steady job.
  const age = ageYears(p, state.time);
  const own = age < 16 ? 0 : (Object.keys(p.jobs).length ? 30 : 10) + Math.max(0, m.standing) * 25 + (bank ? 0 : 20);
  const max = Math.floor(Math.min(m.cash * 0.6, pledged + vouched + own));
  if (max < 5) return { max: 0, rate, days, blocked: age < 16 && !items.length && !g ? `${bank ? "The clerk" : "The lender"} laughs. "A kid? Bring something to pledge, or someone who'll vouch for you."` : `${bank ? "The office" : "The lender"} won't lend that little on that security.` };
  return { max, rate, days, blocked: null };
}

export function takeLoan(state: GameState, amount: number, security: { collateral: number[]; guarantor: number | null }): string {
  const p = state.player!;
  const m = state.money;
  const why = moneyBlocker(state);
  if (why) return why;
  const t = loanTerms(state, security);
  if (t.blocked) return t.blocked;
  const a = Math.floor(Math.min(amount, t.max));
  if (a < 5) return `They'll lend you up to ${t.max} b.`;
  const g = security.guarantor !== null ? npcById(state, security.guarantor) : undefined;
  if (g && (g.personality === "greedy" || g.personality === "cautious") && g.player.closeness < 55) return `${g.first} won't put their name to it. "Money ruins friendships."`;
  const collateral = p.combat.gear.filter((x) => security.collateral.includes(x.uid));
  p.combat.gear = p.combat.gear.filter((x) => !security.collateral.includes(x.uid));
  for (const c of collateral) { if (p.combat.equipped.weapon === c.uid) p.combat.equipped.weapon = null; if (p.combat.equipped.armour === c.uid) p.combat.equipped.armour = null; }
  const d = day(state);
  m.loans.push({ id: m.nextLoanId++, principal: a, owed: a, rate: t.rate, taken: d, due: d + t.days, collateral, guarantor: g?.id ?? null, stage: 0 });
  m.cash -= a;
  p.money += a;
  if (g) remember(p, `${g.first} vouched for a loan of ${a} b`);
  return `You borrow ${a} b at ${Math.round(t.rate * 100)}% a week. Pay it back within ${t.days} days${collateral.length ? `; they keep ${collateral.map((c) => (GEAR[c.id] as GearDef).name.toLowerCase()).join(", ")} until then` : ""}${g ? `. ${g.first} vouched for you` : ""}.`;
}

export function repay(state: GameState, loanId: number, amount: number): string {
  const p = state.player!;
  const m = state.money;
  const why = moneyBlocker(state);
  if (why) return why;
  const l = m.loans.find((x) => x.id === loanId);
  if (!l) return "You don't owe that.";
  const a = Math.min(Math.floor(amount * 100) / 100, p.money, l.owed);
  if (a <= 0) return "You have no money to pay with.";
  p.money -= a;
  l.owed = Math.round((l.owed - a) * 100) / 100;
  m.cash += a;
  if (l.owed > 0.01) return `You pay ${a.toFixed(0)} b. You still owe ${l.owed.toFixed(0)} b.`;
  return settle(state, l, true);
}

function settle(state: GameState, l: Loan, paid: boolean): string {
  const p = state.player!;
  const m = state.money;
  m.loans = m.loans.filter((x) => x !== l);
  if (!paid) return "";
  const late = day(state) > l.due;
  m.standing += late ? 0 : 1;
  for (const c of l.collateral) p.combat.gear.push(c);
  const g = l.guarantor !== null ? npcById(state, l.guarantor) : undefined;
  if (g && !late) changeCloseness(g, 3);
  return `Paid off${late ? ", late" : ""}.${l.collateral.length ? " They hand back what you pledged." : ""}${!late ? " They'll remember you pay your debts." : ""}`;
}

/** Interest, reminders, collectors and the law. Once a day. */
export function moneyDaily(state: GameState, rng: Rng): string[] {
  const m = state.money;
  const p = state.player;
  if (!p) return [];
  const out: string[] = [];
  const d = day(state);
  // Savings earn a little; the office earns on its loans to the village.
  if (m.kind === "bank" && m.deposit > 0) {
    const i = (m.deposit * BANK_DEPOSIT_RATE) / 7;
    m.deposit += i;
    m.earned += i;
  }
  // The bank's cash drifts toward what the village can support.
  const target = Math.max(150, state.village.coin * (m.kind === "bank" ? 0.08 : 0.02)) + state.village.level * 80 + m.deposit;
  m.cash += (target - m.cash) * 0.01;
  for (const l of [...m.loans]) {
    l.owed = Math.round((l.owed + (l.owed * l.rate) / 7) * 100) / 100;
    const late = d - l.due;
    if (late === -3) out.push(`Reminder: your loan of ${l.principal} b (now ${l.owed.toFixed(0)} b) is due in 3 days.`);
    if (late >= 1 && l.stage < 1) {
      l.stage = 1;
      l.owed = Math.round(l.owed * 1.05 * 100) / 100;
      m.standing -= 1;
      out.push(`Your loan is overdue. A 5% late fee is added (you owe ${l.owed.toFixed(0)} b).`);
    }
    if (late >= 7 && l.stage < 2) {
      l.stage = 2;
      // Collateral is sold; a guarantor is asked to pay.
      if (l.collateral.length) {
        const v = l.collateral.reduce((s, g) => s + itemValue(g), 0) * 0.6;
        l.owed = Math.max(0, Math.round((l.owed - v) * 100) / 100);
        out.push(`${lenderName(state)} sells what you pledged (${l.collateral.map((c) => (GEAR[c.id] as GearDef).name.toLowerCase()).join(", ")}).`);
        l.collateral = [];
      }
      const g = l.guarantor !== null ? npcById(state, l.guarantor) : undefined;
      if (g && l.owed > 0) {
        const pay = Math.min(g.money * 0.8, l.owed);
        g.money -= pay;
        l.owed = Math.round((l.owed - pay) * 100) / 100;
        changeCloseness(g, -30);
        g.player.memories.push("Had to pay your debt");
        out.push(`${g.first} had to pay ${pay.toFixed(0)} b of your debt. They won't forget it.`);
      }
      if (l.owed <= 0.01) { m.cash += l.principal; settle(state, l, false); m.standing -= 1; out.push("The debt is cleared, but your name is mud with the lender."); continue; }
      out.push("They're sending people to collect.");
    }
    if (late >= 7 && l.owed > 0 && rng.chance(0.35) && !p.map && !state.board.events.some((e) => e.key === "collectors" || e.key === "bondage")) {
      if (l.stage >= 3 && m.kind === "lender") pushStory(state, "bondage", "Debt bondage", `${lenderName(state)}'s men take you by the arms. "You'll work it off. Three days on the docks, the lender keeps your pay. Or we visit your family."`, [{ id: "work", label: "Work it off (3 days)" }, { id: "refuse", label: "Refuse" }]);
      else collectorsCome(state, l);
    }
    if (late >= 21 && l.stage < 3) {
      l.stage = 3;
      m.standing -= 2;
      m.lawCase = true;
      out.push(m.kind === "bank" ? "The office has gone to the law about your debt. The militia will be looking for you." : "The lender has stopped asking nicely. You'll work it off, or else.");
    }
  }
  return out;
}

function collectorsCome(state: GameState, l: Loan): void {
  const bank = state.money.kind === "bank";
  pushStory(state, "collectors", bank ? "The debt collectors" : "The lender's men",
    `Two ${bank ? "men in clean coats" : "big men with scarred knuckles"} block your way. "You owe ${l.owed.toFixed(0)} b to ${lenderName(state)}. ${bank ? "Today would be good." : "Today."}"`,
    [{ id: "pay", label: "Pay what you can" }, { id: "time", label: "Ask for more time (Persuasion)" }, { id: "fight", label: "Fight them" }, { id: "run", label: "Run (Athletics)" }]);
}

/** Resolve the collectors' visit (called from the story-event system). */
export function resolveCollectors(state: GameState, rng: Rng, choice: string): string[] {
  const p = state.player!;
  const m = state.money;
  const l = [...m.loans].sort((a, b) => a.due - b.due)[0];
  if (!l) return ["They check a list, mutter, and leave. Someone's paperwork is wrong."];
  const bank = m.kind === "bank";
  if (choice === "pay") {
    const a = Math.min(p.money, l.owed);
    p.money -= a;
    l.owed = Math.round((l.owed - a) * 100) / 100;
    m.cash += a;
    if (l.owed <= 0.01) return [`You pay all ${a.toFixed(0)} b.`, settle(state, l, true)];
    return [`You hand over ${a.toFixed(0)} b. "${l.owed.toFixed(0)} b to go. We'll be back."`];
  }
  if (choice === "time") {
    const chance = 0.25 + p.skills.persuasion.level / 120 + p.attributes.charisma.level / 200 - (l.stage >= 3 ? 0.2 : 0);
    if (rng.chance(chance)) { l.due = day(state) + 7; l.stage = 1; l.owed = Math.round(l.owed * 1.03 * 100) / 100; return ["They look at each other. \"A week. Plus three percent. Don't make us come back.\""]; }
    return ["\"Everyone says that.\"", ...beaten(state, rng, bank)];
  }
  if (choice === "run") {
    if (rng.chance(0.3 + p.skills.athletics.level / 100 + p.attributes.agility.level / 150)) { p.needs.energy = Math.max(0, p.needs.energy - 15); return ["You duck between the stalls and lose them. They know where you live, though."]; }
    return ["They catch you by the collar.", ...beaten(state, rng, bank)];
  }
  // Fight: a beating if you lose; if you win, they'll be back with friends and the lender is angrier.
  const odds = 0.15 + (p.combat.styles.brawler.level + p.combat.styles.swordsman.level) / 120 + p.attributes.strength.level / 150;
  if (rng.chance(odds)) { m.standing -= 1; return ["You put one on the ground and the other backs off. They'll be back, and the lender won't forget this."]; }
  return ["Two grown men against one kid.", ...beaten(state, rng, bank)];
}

function beaten(state: GameState, rng: Rng, bank: boolean): string[] {
  const p = state.player!;
  const take = Math.floor(p.money);
  const l = [...state.money.loans].sort((a, b) => a.due - b.due)[0];
  if (l && take > 0) { l.owed = Math.max(0, Math.round((l.owed - take) * 100) / 100); state.money.cash += take; p.money -= take; }
  p.health.parts.chest -= bank ? 3 : 6;
  p.health.parts.head -= bank ? 1 : 3;
  p.needs.stress = Math.min(100, p.needs.stress + 15);
  remember(p, "Beaten by debt collectors");
  return [`They ${bank ? "shove you around" : "beat you"} and empty your pockets${take ? ` (${take} b toward the debt)` : ""}.${rng.chance(0.5) ? " People watched." : ""}`];
}

/** Debt bondage (design 14 §2): forced work on their terms, or threats to your family. */
export function resolveBondage(state: GameState, rng: Rng, choice: string): string[] {
  const p = state.player!;
  const m = state.money;
  const l = [...m.loans].sort((a, b) => a.due - b.due)[0];
  if (!l) return ["They let you go. The debt is gone."];
  if (choice === "work") {
    const wage = 3 * 14;
    l.owed = Math.max(0, Math.round((l.owed - wage) * 100) / 100);
    m.cash += wage;
    advancePlayer(state, rng, 3 * 24 * 60, { kind: "work", effort: 1.6 });
    p.needs.hunger = Math.max(p.needs.hunger, 40);
    if (l.owed <= 0.01) { settle(state, l, false); m.lawCase = false; return ["Three days hauling crates for nothing. The debt is finally clear."]; }
    l.due = day(state) + 7;
    return [`Three days hauling crates for nothing. You still owe ${l.owed.toFixed(0)} b.`];
  }
  for (const n of playerFamily(state)) { n.mood = Math.max(0, n.mood - 25); changeCloseness(n, -8); }
  p.needs.stress = Math.min(100, p.needs.stress + 25);
  remember(p, "The lender's men threatened your family");
  return ["That night, someone breaks your family's window. A message."];
}

/** Debug: send the collectors now. */
export function debugCollectors(state: GameState): string[] {
  const l = state.money.loans[0];
  if (!l) return ["No loan."];
  collectorsCome(state, l);
  return ["Debug: the collectors are coming."];
}

export function totalOwed(state: GameState): number {
  return state.money.loans.reduce((s, l) => s + l.owed, 0);
}

