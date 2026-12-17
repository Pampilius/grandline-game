import { boostMult } from "../growth/boosters";
import { talent } from "../growth/talents";
// Talking to people (design 07 §4, §7): closeness with tier gaps, dialogue lines from pools,
// asking about people, rumours, gifts, help, personal quest hooks. No DOM.
import { ABOUT_OTHER, type Cond, LINES, type Topic } from "../../data/dialogue";
import { GOODS, type GoodId } from "../../data/goods";
import { JOBS, type JobId } from "../../data/jobs";
import { GOALS, ROLES, VOICE, WARMTH } from "../../data/people";
import { PERSONALITIES } from "../../data/personalities";
import { PROFESSIONS } from "../../data/professions";
import { ATTRIBUTES, SKILLS } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { addLog } from "../simulation";
import { isBleeding } from "../player/health";
import { trainAttribute, trainSkill } from "../player/progress";
import type { Player } from "../player/types";
import { PLAYER_HOUSEHOLD } from "./family";
import { ageOf, fullName } from "./generate";
import { deed, hasRep, hearRumour, npcById, pickRumour } from "./gossip";
import { curfewNow, isFestival } from "./leaders";
import { peopleAt, routineText, whereIs } from "./schedule";
import { powerRating, tierGapFactor, tierOf } from "./tier";
import type { Fact, Npc, QuestState, TieKind } from "./types";

/** Village Darling talent: people warm to you faster. */
function darling(p: Player): number {
  return [1, 1.15, 1.3, 1.5][talent(p, "villageDarling")]! * (p.buffs ? boostMult(p, 0, "social") : 1);
}

// ---------- Closeness levels ----------
export const LEVELS = [
  { name: "Hostile", min: -100 },
  { name: "Disliked", min: -40 },
  { name: "Stranger", min: -10 },
  { name: "Acquaintance", min: 5 },
  { name: "Friend", min: 25 },
  { name: "Close Friend", min: 55 },
  { name: "Sworn Companion", min: 85 },
] as const;
export type LevelName = (typeof LEVELS)[number]["name"];

export function levelOf(c: number): LevelName {
  let name: LevelName = "Hostile";
  for (const l of LEVELS) if (c >= l.min) name = l.name;
  return name;
}

/** Closeness can't pass Friend until you've done their personal quest; Sworn Companion needs deep quests (later). */
export function closenessCap(n: Npc): number {
  if (n.household === PLAYER_HOUSEHOLD) return 84;
  return n.player.quest?.status === "done" ? 84 : 54;
}

export function playerTier(p: Player): number {
  const attrs = Object.fromEntries(Object.entries(p.attributes).map(([k, v]) => [k, v.level])) as Record<keyof Player["attributes"], number>;
  const skills = Object.fromEntries(Object.entries(p.skills).map(([k, v]) => [k, v.level]));
  return tierOf(powerRating(attrs, skills));
}

export function npcTier(n: Npc): number {
  return tierOf(powerRating(n.attributes, n.skills));
}

/** How seriously they take you, from 0 to 1. Humble kids are accepted more easily (design 06). */
export function gapFactor(state: GameState, n: Npc): number {
  const p = state.player!;
  let yours = playerTier(p);
  if (p.hidden.personality === "humble") yours += 1;
  // Your own family always takes you seriously.
  if (n.household === PLAYER_HOUSEHOLD) return 1;
  return tierGapFactor(npcTier(n), yours);
}

/** Change closeness, respecting caps. Returns the actual change. */
export function changeCloseness(n: Npc, amount: number): number {
  const before = n.player.closeness;
  const cap = closenessCap(n);
  let after = before + amount;
  if (amount > 0) after = Math.min(Math.max(before, cap), after);
  n.player.closeness = Math.max(-100, Math.min(100, after));
  return n.player.closeness - before;
}

function remember(n: Npc, line: string): void {
  n.player.memories.push(line);
  if (n.player.memories.length > 8) n.player.memories.shift();
}

function know(n: Npc, f: Fact): boolean {
  if (n.player.known.includes(f)) return false;
  n.player.known.push(f);
  return true;
}

// ---------- Dialogue lines ----------
function conds(state: GameState, n: Npc): Set<Cond> {
  const p = state.player!;
  const d = toDate(state.time);
  const c = new Set<Cond>();
  if (p.needs.hunger < 35) c.add("hungry");
  if (isBleeding(p)) c.add("bleeding");
  if (p.health.injuries.some((i) => i.severity >= 2)) c.add("injured");
  if (p.needs.energy < 30) c.add("tired");
  if (p.needs.stress > 65) c.add("stressed");
  if (p.money > 300) c.add("rich");
  if (p.money < 10) c.add("poor");
  const w = state.weather.kind;
  if (w === "Rain") c.add("rain");
  if (w === "Storm") c.add("storm");
  if (w === "Fog") c.add("fog");
  if (w === "Windy") c.add("windy");
  if (w === "Clear") c.add("clear");
  if (d.hour >= 5 && d.hour < 11) c.add("morning");
  if (d.hour >= 17 && d.hour < 22) c.add("evening");
  if (d.hour >= 22 || d.hour < 5) c.add("night");
  if (d.dayIndex % 7 === state.village.marketDay) c.add("market");
  if (state.world.trader) c.add("trader");
  if (isFestival(state) || (state.people.policy.festivalDay > d.dayIndex && state.people.policy.festivalDay - d.dayIndex < 12)) c.add("festival");
  if (state.people.policy.curfewUntil > d.dayIndex) c.add("curfew");
  if (state.people.policy.tax > 0.1) c.add("highTax");
  if (n.mood < 35) c.add("badMood");
  if (n.mood > 70) c.add("goodMood");
  const age = ageOf(n, d.dayIndex);
  if (age < 20) c.add("youth");
  if (age >= 60) c.add("elder");
  if (n.profession && (Object.keys(p.jobs) as JobId[]).some((j) => JOBS[j].profession === n.profession)) c.add("coworker");
  if (n.household === PLAYER_HOUSEHOLD) c.add("family");
  if (d.season === "Winter") c.add("winter");
  if (d.season === "Summer") c.add("summer");
  if (hasRep(state, "drinker")) c.add("drunkRep");
  if (hasRep(state, "hardWorking")) c.add("workRep");
  if (hasRep(state, "lazy")) c.add("lazyRep");
  if (hasRep(state, "kind")) c.add("kindRep");
  if (hasRep(state, "rude")) c.add("rudeRep");
  if (hasRep(state, "tough")) c.add("toughRep");
  if (hasRep(state, "unreliable")) c.add("unreliableRep");
  if (n.player.closeness >= 25) c.add("friendOrMore");
  if (n.player.closeness >= 55) c.add("closeOrMore");
  return c;
}

export function jobName(n: Npc): string {
  if (n.role) return ROLES[n.role].name.toLowerCase();
  if (n.profession) return PROFESSIONS[n.profession].name.toLowerCase();
  const age = Math.floor((n.born < 0 ? -n.born : 0) / 120);
  return age >= 58 ? "retired" : age < 15 ? "child" : "keeps house";
}

function fill(state: GameState, n: Npc, text: string, extra: Record<string, string> = {}): string {
  const p = state.player!;
  const d = toDate(state.time);
  const map: Record<string, string> = {
    player: p.name, name: n.first, village: state.village.name, tavern: state.village.tavernName, job: jobName(n),
    season: d.season.toLowerCase(), role: n.role ? ROLES[n.role].name.toLowerCase() : jobName(n), ...extra,
  };
  return text.replace(/\{(\w+)\}/g, (_, k: string) => map[k] ?? `{${k}}`);
}

export function line(state: GameState, rng: Rng, n: Npc, topic: Topic, extra: Record<string, string> = {}): string {
  const voice = VOICE[n.personality];
  const c = conds(state, n);
  const pool: number[] = [];
  const special: number[] = [];
  LINES.forEach((l, i) => {
    if (l.t !== topic) return;
    if (l.voice && !l.voice.includes(voice)) return;
    if (l.if && !l.if.every((x) => c.has(x))) return;
    if (topic === "self" && l.text.includes("{role}") && !n.role) return;
    if (topic === "self" && n.role && !l.text.includes("{role}")) return;
    (l.if?.length ? special : pool).push(i);
  });
  // Situational lines first (half the time), and avoid repeats.
  let options = special.length && rng.chance(0.6) ? special : [...pool, ...special];
  const fresh = options.filter((i) => !n.player.recentLines.includes(i));
  if (fresh.length) options = fresh;
  if (!options.length) return "...";
  const pick = options[Math.floor(rng.next() * options.length)]!;
  n.player.recentLines.push(pick);
  if (n.player.recentLines.length > 10) n.player.recentLines.shift();
  return fill(state, n, LINES[pick]!.text, extra);
}

// ---------- Conversation ----------
export interface TalkResult {
  lines: { who: "them" | "you" | "note"; text: string }[];
  minutes: number;
}

function say(r: TalkResult, who: "them" | "you" | "note", text: string): void {
  r.lines.push({ who, text });
}

function witnesses(state: GameState, n: Npc): number[] {
  const at = whereIs(state, n)?.at;
  return at ? peopleAt(state, at).map((x) => x.npc.id) : [n.id];
}

/** Why they won't talk properly right now (null = they will). */
export function availability(state: GameState, n: Npc): { ok: boolean; why: string | null; topic: Topic | null } {
  const w = whereIs(state, n);
  if (!w || w.at !== state.player?.location) return { ok: false, why: "They're not here.", topic: null };
  if (w.doing === "sleeping") return { ok: false, why: "They're asleep.", topic: null };
  if (w.doing === "sick") return { ok: true, why: null, topic: "sick" };
  return { ok: true, why: null, topic: null };
}

export function chat(state: GameState, rng: Rng, n: Npc): TalkResult {
  const p = state.player!;
  const r: TalkResult = { lines: [], minutes: 1 };
  const day = toDate(state.time).dayIndex;
  const w = whereIs(state, n);
  if (!n.player.met) {
    n.player.met = true;
    say(r, "them", line(state, rng, n, "intro"));
    changeCloseness(n, 3 * Math.max(0.3, gapFactor(state, n)));
    n.player.lastTalkDay = day;
    n.player.talksToday++;
    deed(state, "sociable", 0.4, witnesses(state, n));
    addLog(state, "you", `You met ${fullName(n)}, the ${jobName(n)}.`);
    return r;
  }
  if (n.player.closeness <= -10) {
    say(r, "them", line(state, rng, n, "cold"));
    return r;
  }
  const gap = gapFactor(state, n);
  if (gap === 0 && n.player.closeness < 5) {
    say(r, "them", line(state, rng, n, "dismiss"));
    say(r, "note", `${n.first} doesn't take a kid like you seriously. (They're much stronger than you. Get stronger, or help them in a way that matters.)`);
    return r;
  }
  if (w?.doing === "sick") say(r, "them", line(state, rng, n, "sick"));
  else if (w?.doing === "working" && rng.chance(0.5)) say(r, "them", line(state, rng, n, "busy"));
  else say(r, "them", line(state, rng, n, n.player.talksToday === 0 ? "greet" : "chat"));
  if (n.player.talksToday > 0 || rng.chance(0.5)) say(r, "them", line(state, rng, n, "chat"));
  // Closeness: talking is a small gain, less each time today.
  const diminish = [1, 0.5, 0.2][n.player.talksToday] ?? 0;
  const warmth = (WARMTH[n.personality] ?? 1) * (n.mood < 35 ? 0.6 : 1) * (w?.doing === "working" ? 0.6 : 1);
  const skill = 1 + p.attributes.charisma.level / 100 + p.skills.persuasion.level / 200;
  const mine = p.hidden.personality === "gregarious" ? 1.3 : p.hidden.personality === "loner" ? 0.8 : 1;
  const gain = 1.6 * diminish * warmth * skill * mine * gap * darling(p);
  const got = changeCloseness(n, gain);
  if (gain > 0 && got <= 0.01 && n.player.closeness >= closenessCap(n) - 0.01) {
    say(r, "note", `You and ${n.first} won't get any closer just by talking. ${n.player.quest ? "Their personal favour" : "Something real"} would change that.`);
  }
  n.player.talksToday++;
  n.player.lastTalkDay = day;
  trainSkill(p, "persuasion", 0.15, state.time, 10);
  trainAttribute(p, "charisma", 0.1, state.time, 15);
  if (p.hidden.personality === "gregarious" || p.hidden.personality === "cheerful") p.needs.stress = Math.max(0, p.needs.stress - 1);
  if (p.hidden.personality === "loner" || p.hidden.personality === "timid") p.needs.stress = Math.min(100, p.needs.stress + 0.5);
  // Friends may bring up their personal favour.
  maybeOfferQuest(state, rng, n, r);
  return r;
}

export function askAboutSelf(state: GameState, rng: Rng, n: Npc): TalkResult {
  const r: TalkResult = { lines: [], minutes: 1 };
  if (!n.player.met) return chat(state, rng, n);
  say(r, "them", line(state, rng, n, "self"));
  const c = n.player.closeness;
  if (c >= 5 && know(n, "schedule")) say(r, "note", `You learn ${n.first}'s routine: ${routineText(state, n)}.`);
  if (c >= 25) {
    say(r, "them", rng.pick(GOALS[n.goal].says));
    if (know(n, "goal")) say(r, "note", `${n.first}'s dream: ${GOALS[n.goal].name.toLowerCase()}.`);
  }
  if (c >= 55 && know(n, "personality")) say(r, "note", `You've come to know ${n.first} well: ${PERSONALITIES[n.personality].name.toLowerCase()} (${PERSONALITIES[n.personality].short.toLowerCase()}).`);
  if (c < 5) say(r, "note", `${n.first} won't open up to someone they barely know.`);
  return r;
}

const KIN: Record<TieKind, string> = { parent: "child", child: "parent", spouse: "spouse", sibling: "sibling", friend: "friend", rival: "rival", sweetheart: "sweetheart" };

/** People this person could tell you about: family, friends and rivals. */
export function acquaintancesOf(state: GameState, n: Npc): Npc[] {
  return n.ties.map((t) => npcById(state, t.id)).filter((o): o is Npc => !!o && o.alive && !o.gone);
}

export function askAboutOther(state: GameState, rng: Rng, n: Npc, otherId: number): TalkResult {
  const r: TalkResult = { lines: [], minutes: 1 };
  const o = npcById(state, otherId);
  const t = n.ties.find((x) => x.id === otherId);
  if (!o) return r;
  let bucket: keyof typeof ABOUT_OTHER = "neutral";
  if (t) {
    if (t.kind === "parent" || t.kind === "child" || t.kind === "sibling" || t.kind === "spouse") bucket = "family";
    else if (t.kind === "sweetheart") bucket = "sweetheart";
    else if (t.kind === "rival") bucket = "rival";
    else if (t.score > 20) bucket = "friend";
    else if (t.score < -10) bucket = "dislike";
  }
  const kin = t ? (t.kind === "parent" ? (o.sex === "m" ? "son" : "daughter") : t.kind === "child" ? (o.sex === "m" ? "father" : "mother") : t.kind === "sibling" ? (o.sex === "m" ? "brother" : "sister") : t.kind === "spouse" ? (o.sex === "m" ? "husband" : "wife") : KIN[t.kind]) : "";
  say(r, "them", fill(state, n, rng.pick(ABOUT_OTHER[bucket]), { other: o.first, otherJob: jobName(o), kin }));
  // People close to someone know their tastes, and will tell an acquaintance.
  if (t && bucket !== "rival" && bucket !== "dislike" && n.player.closeness >= 5) {
    const unknown = (["likes", "dislikes", "goal"] as const).filter((f) => !o.player.known.includes(f));
    if (unknown.length) {
      const f = rng.pick(unknown);
      o.player.known.push(f);
      const what = f === "likes" ? `loves ${goodList(o.likes)}` : f === "dislikes" ? `can't stand ${goodList(o.dislikes)}` : `dreams of this: ${GOALS[o.goal].name.toLowerCase()}`;
      say(r, "them", `Between you and me, ${o.first} ${what}.`);
      say(r, "note", `You learned something about ${fullName(o)}.`);
    }
  } else if (t && bucket === "rival" && n.player.closeness >= 25 && !o.player.known.includes("dislikes")) {
    // Rivals know your weak spots best, and friends of yours will share them.
    o.player.known.push("dislikes");
    say(r, "them", `You want to know what gets under ${o.first}'s skin? ${goodList(o.dislikes)}. Can't stand it.`);
  } else if (n.player.closeness < 5) {
    say(r, "note", `${n.first} doesn't know you well enough to gossip.`);
  }
  return r;
}

export function askRumours(state: GameState, rng: Rng, n: Npc): TalkResult {
  const r: TalkResult = { lines: [], minutes: 2 };
  const chatty = n.personality === "gregarious" || n.personality === "cunning" || n.personality === "cheerful";
  if (n.player.closeness < 5 && !chatty) {
    say(r, "them", line(state, rng, n, "noRumour"));
    say(r, "note", `${n.first} doesn't share gossip with strangers.`);
    return r;
  }
  const g = pickRumour(state, rng, [n]);
  if (!g) {
    say(r, "them", line(state, rng, n, "noRumour"));
    return r;
  }
  say(r, "them", hearRumour(state, g));
  return r;
}

export function goodList(gs: GoodId[]): string {
  return gs.map((g) => GOODS[g].name.toLowerCase()).join(" and ");
}

// ---------- Gifts ----------
export function giveGift(state: GameState, rng: Rng, n: Npc, good: GoodId | "coin"): TalkResult {
  const p = state.player!;
  const r: TalkResult = { lines: [], minutes: 2 };
  if (good === "coin") {
    if (p.money < 10) { say(r, "note", "You don't have 10 b to give."); return r; }
    p.money -= 10;
    n.money += 10;
  } else {
    const have = p.inventory[good] ?? 0;
    if (have < 1) { say(r, "note", "You don't have that."); return r; }
    p.inventory[good] = have - 1;
    if ((p.inventory[good] ?? 0) < 0.01) delete p.inventory[good];
  }
  const gap = Math.max(0.25, gapFactor(state, n));
  const generous = p.hidden.personality === "generous" ? 1.3 : 1;
  const repeat = n.player.giftsToday > 0 ? 0.3 : 1;
  n.player.giftsToday++;
  let change: number;
  if (good === "coin") {
    say(r, "them", line(state, rng, n, "giftMoney"));
    const greedy = n.personality === "greedy" ? 2 : 1;
    change = 2.5 * greedy * (n.cls === "poor" ? 1.5 : n.cls === "wealthy" ? 0.3 : 1);
  } else if (n.likes.includes(good)) {
    say(r, "them", line(state, rng, n, "giftLiked"));
    change = 7 * Math.min(2, 0.6 + GOODS[good].base / 25);
    if (know(n, "likes")) say(r, "note", `Now you know: ${n.first} loves ${goodList(n.likes)}.`);
  } else if (n.dislikes.includes(good)) {
    say(r, "them", line(state, rng, n, "giftDisliked"));
    change = -4;
    if (know(n, "dislikes")) say(r, "note", `Note to self: ${n.first} hates ${goodList(n.dislikes)}.`);
  } else {
    say(r, "them", line(state, rng, n, "giftOk"));
    change = 2.5 * Math.min(1.6, 0.5 + GOODS[good].base / 30);
  }
  if (change > 0) change *= gap * generous * repeat;
  changeCloseness(n, change > 0 ? change * darling(state.player!) : change);
  if (change > 0) {
    deed(state, "generous", 0.6, witnesses(state, n));
    remember(n, `gave me ${good === "coin" ? "some coin" : GOODS[good].name.toLowerCase()}`);
  }
  addLog(state, "you", `You gave ${n.first} ${good === "coin" ? "10 b" : `some ${GOODS[good].name.toLowerCase()}`}.`);
  return r;
}

// ---------- Asking for help ----------
export function askForHelp(state: GameState, rng: Rng, n: Npc): TalkResult {
  const p = state.player!;
  const r: TalkResult = { lines: [], minutes: 2 };
  const day = toDate(state.time).dayIndex;
  const last = n.player.memories.find((m) => m.startsWith("helped:"));
  const lastDay = last ? Number(last.split(":")[1]) : -99;
  if (n.player.closeness < 25) { say(r, "note", `You don't know ${n.first} well enough to ask for help.`); return r; }
  if (day - lastDay < 7) { say(r, "them", "Again? I helped you just the other day."); changeCloseness(n, -2); return r; }
  const kind = ["generous", "compassionate", "trusting", "cheerful", "humble"].includes(n.personality) ? 1.4 : ["greedy", "suspicious", "ruthless"].includes(n.personality) ? 0.5 : 1;
  const willing = (n.player.closeness / 60) * kind * (n.household === PLAYER_HOUSEHOLD ? 2 : 1);
  if (n.money < 15 || !rng.chance(Math.min(0.95, willing))) {
    say(r, "them", line(state, rng, n, "helpNo"));
    return r;
  }
  const amount = Math.round(Math.min(n.money * 0.2, 10 + n.player.closeness * 0.5));
  n.money -= amount;
  p.money += amount;
  if (p.needs.hunger < 60 && (whereIs(state, n)?.doing === "home" || whereIs(state, n)?.at === "tavern")) {
    p.needs.hunger = Math.min(100, p.needs.hunger + 35);
    say(r, "note", `${n.first} also sat you down and fed you.`);
  }
  say(r, "them", line(state, rng, n, "helpYes"));
  say(r, "note", `${n.first} gave you ${amount} b.`);
  changeCloseness(n, -1);
  n.player.memories = n.player.memories.filter((m) => !m.startsWith("helped:"));
  n.player.memories.push(`helped:${day}`);
  return r;
}

// ---------- Rudeness ----------
export function insult(state: GameState, rng: Rng, n: Npc): TalkResult {
  const p = state.player!;
  const r: TalkResult = { lines: [], minutes: 1 };
  say(r, "you", rng.pick(["Nobody asked you.", "You smell like old fish.", "Go away.", "Is that your face, or did something die on it?"]));
  const touchy = ["proud", "hotheaded", "vengeful"].includes(n.personality) ? 2 : ["forgiving", "calm", "humble"].includes(n.personality) ? 0.5 : 1;
  changeCloseness(n, -10 * touchy);
  say(r, "them", n.player.closeness < -30 ? "You'll regret that, you little brat." : "...Excuse me?");
  deed(state, "rude", 1.5, witnesses(state, n), n);
  if (p.hidden.personality === "hotheaded" || p.hidden.personality === "ruthless") p.needs.stress = Math.max(0, p.needs.stress - 4);
  else if (p.hidden.personality === "compassionate" || p.hidden.personality === "humble") p.needs.stress = Math.min(100, p.needs.stress + 4);
  remember(n, "insulted me");
  return r;
}

// ---------- Personal quests ----------
export function questText(state: GameState, n: Npc, q: QuestState, which: "ask" | "done"): string {
  const t = q.target !== null ? npcById(state, q.target) : undefined;
  const h = q.hook;
  const extra: Record<string, string> = { target: t ? fullName(t) : "someone" };
  if (h.kind === "deliver") { extra.good = GOODS[h.good].name.toLowerCase(); extra.qty = String(h.qty); }
  if (h.kind === "money") extra.amount = String(h.amount);
  if (h.kind === "skill") { extra.skill = SKILLS[h.skill].name; extra.level = String(h.level); }
  if (h.kind === "attribute") { extra.skill = ATTRIBUTES[h.attr].name; extra.level = String(h.level); }
  return fill(state, n, GOALS[n.goal].hook[which], extra);
}

function maybeOfferQuest(state: GameState, rng: Rng, n: Npc, r: TalkResult): void {
  if (n.player.quest || n.player.closeness < 25 || n.household === PLAYER_HOUSEHOLD) return;
  const hooks = GOALS[n.goal].hook.make(n.profession);
  const hook = rng.pick(hooks);
  let target: number | null = null;
  if (hook.kind === "learnFact") {
    const kind = hook.about === "rival" ? "rival" : "sweetheart";
    const t = n.ties.find((x) => x.kind === kind && npcById(state, x.id)?.alive && !npcById(state, x.id)?.gone);
    if (!t) return;
    target = t.id;
  }
  n.player.quest = { hook, target, status: "offered", since: toDate(state.time).dayIndex };
  say(r, "them", questText(state, n, n.player.quest, "ask"));
  say(r, "note", `${n.first} is asking you for a personal favour. Accept it from the conversation menu.`);
}

export function acceptQuest(state: GameState, n: Npc): TalkResult {
  const r: TalkResult = { lines: [], minutes: 1 };
  const q = n.player.quest;
  if (!q || q.status !== "offered") return r;
  q.status = "active";
  q.since = toDate(state.time).dayIndex;
  say(r, "you", "I'll do it.");
  say(r, "them", n.personality === "suspicious" ? "We'll see." : "You mean it? Thank you.");
  addLog(state, "you", `You promised ${fullName(n)} a favour: ${questSummary(state, n)}`);
  return r;
}

export function declineQuest(_state: GameState, n: Npc): TalkResult {
  const r: TalkResult = { lines: [], minutes: 1 };
  if (!n.player.quest) return r;
  n.player.quest = null;
  changeCloseness(n, -2);
  say(r, "you", "Sorry, I can't.");
  say(r, "them", "...Right. Forget I asked.");
  return r;
}

export function questSummary(state: GameState, n: Npc): string {
  const q = n.player.quest;
  if (!q) return "";
  const h = q.hook;
  const t = q.target !== null ? npcById(state, q.target) : undefined;
  switch (h.kind) {
    case "deliver": return `bring ${h.qty} ${GOODS[h.good].name.toLowerCase()}`;
    case "money": return `${h.repay ? "lend" : "give"} ${h.amount} b`;
    case "skill": return `reach ${SKILLS[h.skill].name} ${h.level}`;
    case "attribute": return `reach ${ATTRIBUTES[h.attr].name} ${h.level}`;
    case "learnFact": return `find out what ${t ? fullName(t) : "they"} ${h.fact === "likes" ? "likes" : "hates"}`;
  }
}

/** Can you finish their favour right now? */
export function questReady(state: GameState, n: Npc): boolean {
  const p = state.player!;
  const q = n.player.quest;
  if (!q || q.status !== "active") return false;
  const h = q.hook;
  switch (h.kind) {
    case "deliver": return (p.inventory[h.good] ?? 0) >= h.qty;
    case "money": return p.money >= h.amount;
    case "skill": return p.skills[h.skill].level >= h.level;
    case "attribute": return p.attributes[h.attr].level >= h.level;
    case "learnFact": {
      const t = q.target !== null ? npcById(state, q.target) : undefined;
      return !!t && t.player.known.includes(h.fact);
    }
  }
}

export function completeQuest(state: GameState, rng: Rng, n: Npc): TalkResult {
  const p = state.player!;
  const r: TalkResult = { lines: [], minutes: 5 };
  const q = n.player.quest;
  if (!q || !questReady(state, n)) return r;
  const h = q.hook;
  const day = toDate(state.time).dayIndex;
  if (h.kind === "deliver") {
    p.inventory[h.good] = (p.inventory[h.good] ?? 0) - h.qty;
    if ((p.inventory[h.good] ?? 0) < 0.01) delete p.inventory[h.good];
  }
  if (h.kind === "money") {
    p.money -= h.amount;
    n.money += h.amount;
    if (h.repay) q.repayDay = day + 14;
  }
  if (h.kind === "learnFact") {
    const t = q.target !== null ? npcById(state, q.target) : undefined;
    if (t) say(r, "you", `${t.first} ${h.fact === "likes" ? "loves" : "hates"} ${goodList(h.fact === "likes" ? t.likes : t.dislikes)}.`);
  }
  q.status = "done";
  say(r, "them", questText(state, n, q, "done"));
  changeCloseness(n, 22);
  remember(n, "kept a promise to me");
  deed(state, "reliable", 3, witnesses(state, n), n);
  if (h.kind === "deliver" || h.kind === "money") deed(state, "kind", 2, witnesses(state, n), n);
  // A small thank-you for goods.
  if (h.kind === "deliver" && n.money > 30) {
    const tip = Math.round(Math.min(n.money * 0.1, GOODS[h.good].base * h.qty * 0.5));
    if (tip > 0) { n.money -= tip; p.money += tip; say(r, "note", `${n.first} pressed ${tip} b into your hand.`); }
  }
  say(r, "note", `${n.first} trusts you now. You can become close friends.`);
  addLog(state, "you", `You kept your promise to ${fullName(n)}.`);
  void rng;
  return r;
}

/** Once a day: loans come due, forgotten promises turn sour. */
export function questsDaily(state: GameState, rng: Rng, day: number): void {
  const p = state.player;
  if (!p || p.dead) return;
  for (const n of state.people.npcs) {
    const q = n.player.quest;
    if (!q) continue;
    if (!n.alive || n.gone) { if (q.status === "active" || q.status === "offered") q.status = "failed"; continue; }
    if (q.target !== null && (q.status === "active" || q.status === "offered")) {
      const t = npcById(state, q.target);
      if (!t || !t.alive || t.gone) { n.player.quest = null; continue; }
    }
    if (q.status === "offered" && day - q.since > 10) n.player.quest = null;
    if (q.status === "active" && day - q.since > 40) {
      q.status = "failed";
      changeCloseness(n, -10);
      deed(state, "unreliable", 3, [n.id, ...n.ties.map((t) => t.id).slice(0, 3)], n);
      addLog(state, "you", `${fullName(n)} has given up on the favour you promised.`);
      state.people.events.push({ title: "A broken promise", text: `${fullName(n)} waited for you to ${questSummary(state, n)}. They've stopped waiting.`, t: state.time });
    }
    // Loans: honest people pay back; some don't.
    if (q.status === "done" && q.hook.kind === "money" && q.hook.repay && q.repayDay !== undefined && !q.repaid && day >= q.repayDay) {
      q.repaid = true;
      const shifty = ["cunning", "greedy", "reckless", "lazy"].includes(n.personality) ? 0.35 : 0.05;
      if (rng.chance(shifty) || n.money < q.hook.amount) {
        addLog(state, "you", `${fullName(n)} hasn't paid back the ${q.hook.amount} b you lent. They avoid your eye.`);
        state.people.events.push({ title: "Unpaid", text: `${fullName(n)} was supposed to pay you back ${q.hook.amount} b today. They haven't, and they're avoiding you.`, t: state.time });
        n.player.memories.push("owes me money");
      } else {
        const back = Math.round(q.hook.amount * 1.15);
        n.money -= back;
        p.money += back;
        addLog(state, "you", `${fullName(n)} paid back your loan with interest: ${back} b.`);
      }
    }
  }
}

// ---------- Working alongside people ----------
/** After a shift: the people who worked next to you get to know you. */
export function coworkersBond(state: GameState, rng: Rng, loc: string): string[] {
  const msgs: string[] = [];
  const here = peopleAt(state, loc as never).filter((x) => x.w.doing === "working");
  for (const { npc } of here) {
    if (!npc.player.met) {
      npc.player.met = true;
      msgs.push(`You worked alongside ${fullName(npc)} today.`);
    }
    changeCloseness(npc, 0.8 * (WARMTH[npc.personality] ?? 1) * Math.max(0.25, gapFactor(state, npc)));
  }
  deed(state, "hardWorking", 0.5, here.map((x) => x.npc.id));
  void rng;
  return msgs;
}

/** Where you are, people notice what you do. */
export function noticed(state: GameState, tag: Parameters<typeof deed>[1], weight: number): void {
  const p = state.player;
  if (!p) return;
  const ids = peopleAt(state, p.location).map((x) => x.npc.id);
  if (ids.length) deed(state, tag, weight, ids);
}

export function curfewCheck(state: GameState, rng: Rng): string | null {
  const p = state.player;
  if (!p || !curfewNow(state)) return null;
  const chance = 0.3 * state.people.policy.patrols;
  if (!rng.chance(chance)) return null;
  const fine = Math.min(5, Math.floor(p.money));
  p.money -= fine;
  p.needs.stress = Math.min(100, p.needs.stress + 5);
  return `A militia patrol caught you out after curfew${fine > 0 ? ` and fined you ${fine} b` : " and gave you a hard telling-off"}.`;
}
