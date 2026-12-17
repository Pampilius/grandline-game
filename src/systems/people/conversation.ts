// The conversation menu (design 07 §7): what you can say to someone right now, and doing it.
// Talking takes a minute or two of game time.
import type { GoodId } from "../../data/goods";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { advancePlayer, type AdvanceResult } from "../player/time";
import { npcById } from "./gossip";
import {
  acceptQuest, acquaintancesOf, askAboutOther, askAboutSelf, askForHelp, askRumours, availability, chat, completeQuest, declineQuest,
  giveGift, insult, questReady, questSummary, type TalkResult,
} from "./talk";
import type { Npc } from "./types";
import { fighterOf, lessonBlocker, lessonName, lessonsFrom, sparBlocker, startSpar, takeLesson } from "../growth/mentors";

export type TalkKind = "chat" | "self" | "other" | "rumours" | "gift" | "help" | "insult" | "accept" | "decline" | "complete" | "lesson" | "spar";

export interface TalkOption {
  kind: TalkKind;
  label: string;
  blocked: string | null;
}

export function talkOptions(state: GameState, n: Npc): TalkOption[] {
  const av = availability(state, n);
  const met = n.player.met;
  const c = n.player.closeness;
  const opts: TalkOption[] = [];
  const add = (kind: TalkKind, label: string, blocked: string | null = null) => opts.push({ kind, label, blocked: av.ok ? blocked : av.why });
  add("chat", met ? "Chat" : "Introduce yourself");
  if (met) {
    add("self", "Ask about them");
    add("rumours", "Any news?");
    if (acquaintancesOf(state, n).length) add("other", "Ask about someone they know…");
    add("gift", "Give a gift…");
    add("help", "Ask for help", c < 25 ? "Only friends will help you." : null);
    const lessons = lessonsFrom(state, n);
    if (lessons.length) add("lesson", `Ask for a lesson… (${lessons.map(lessonName).join(", ")})`, lessons.every((l) => lessonBlocker(state, n, l)) ? lessonBlocker(state, n, lessons[0]!) : null);
    if (fighterOf(n)) add("spar", "Ask to spar", sparBlocker(state, n));
    const q = n.player.quest;
    if (q?.status === "offered") {
      add("accept", `Accept their favour: ${questSummary(state, n)}`);
      add("decline", "Turn down their favour");
    }
    if (q?.status === "active") add("complete", `Do their favour: ${questSummary(state, n)}`, questReady(state, n) ? null : "You can't do it yet.");
    add("insult", "Be rude to them");
  }
  return opts;
}

export interface ConverseOutcome extends TalkResult {
  advance: AdvanceResult | null;
}

export function converse(state: GameState, rng: Rng, npcId: number, kind: TalkKind, arg?: number | GoodId | "coin"): ConverseOutcome {
  const n = npcById(state, npcId);
  if (!n || !state.player) return { lines: [], minutes: 0, advance: null };
  const opt = talkOptions(state, n).find((o) => o.kind === kind);
  if (!opt || opt.blocked) return { lines: [{ who: "note", text: opt?.blocked ?? "You can't do that now." }], minutes: 0, advance: null };
  let r: TalkResult;
  switch (kind) {
    case "chat": r = chat(state, rng, n); break;
    case "self": r = askAboutSelf(state, rng, n); break;
    case "other": r = askAboutOther(state, rng, n, Number(arg)); break;
    case "rumours": r = askRumours(state, rng, n); break;
    case "gift": r = giveGift(state, rng, n, (arg ?? "coin") as GoodId | "coin"); break;
    case "help": r = askForHelp(state, rng, n); break;
    case "insult": r = insult(state, rng, n); break;
    case "accept": r = acceptQuest(state, n); break;
    case "decline": r = declineQuest(state, n); break;
    case "complete": r = completeQuest(state, rng, n); break;
    case "lesson": {
      const l = lessonsFrom(state, n)[Number(arg ?? 0)];
      const why = l ? lessonBlocker(state, n, l) : "They can't teach you that.";
      if (!l || why) { r = { lines: [{ who: "note", text: why ?? "" }], minutes: 0 }; break; }
      const lines = takeLesson(state, rng, n, l);
      r = { lines: [{ who: "you", text: `Will you teach me ${lessonName(l).toLowerCase()}?` }, ...lines.map((text) => ({ who: "note" as const, text }))], minutes: 0 };
      const adv = advancePlayer(state, rng, 120, { kind: "train", effort: l.kind === "style" ? 1.6 : 0.9 });
      return { ...r, advance: adv };
    }
    case "spar":
      state.player.fight = startSpar(state, n);
      r = { lines: [{ who: "them", text: "Alright. Don't cry if I knock you down." }], minutes: 0 };
      break;
  }
  const adv = r.minutes > 0 ? advancePlayer(state, rng, r.minutes, { kind: "social", effort: 0.5 }) : null;
  return { ...r, advance: adv };
}
