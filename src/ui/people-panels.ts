import type { TalkKind } from "../systems/people/conversation";
import { face } from "./portrait";
import { crewPanel } from "./sea-ui";
import { app } from "./app";
import { dismiss, MAX_FOLLOWERS, type Order, payWages, seaHint, setOrder } from "../systems/people/followers";
import { fighterOf } from "../systems/growth/mentors";
import { STYLES } from "../data/moves";
// People UI: who's here, the conversation panel, the People tab, reputation, event pop-ups.
// State in, HTML out; wiring is in main-screen.ts.
import { lessonBlocker, lessonFee, lessonName, lessonsFrom } from "../systems/growth/mentors";
import { GOODS, type GoodId } from "../data/goods";
import { LOCATIONS } from "../data/locations";
import { GOALS, REP_INFO, ROLES, type RoleId } from "../data/people";
import { PERSONALITIES } from "../data/personalities";
import { PROFESSIONS } from "../data/professions";
import type { GameState } from "../core/state";
import { formatDate, MINUTES_PER_DAY, toDate } from "../core/time";
import { talkOptions } from "../systems/people/conversation";
import { kinToPlayer, PLAYER_HOUSEHOLD } from "../systems/people/family";
import { ageOf, fullName } from "../systems/people/generate";
import { living, npcById, reputation } from "../systems/people/gossip";
import { doingText, peopleAt, routineText, whereIs } from "../systems/people/schedule";
import { acquaintancesOf, goodList, jobName, levelOf, npcTier, playerTier, questSummary } from "../systems/people/talk";
import { TIER_NAMES } from "../systems/people/tier";
import type { Npc, PendingEvent } from "../systems/people/types";
import { bar, esc, onClickAll } from "./dom";

export function knows(n: Npc): boolean {
  return n.player.met || n.household === PLAYER_HOUSEHOLD || n.role !== null;
}

/** Name if you know them, otherwise a description. */
export function displayName(state: GameState, n: Npc): string {
  const kin = kinToPlayer(state, n);
  if (kin) return `${n.first} (${kin})`;
  if (n.player.met) return fullName(n);
  if (n.role) return `${fullName(n)}, ${ROLES[n.role].name.toLowerCase()}`;
  const age = ageOf(n, toDate(state.time).dayIndex);
  const who = age < 18 ? (n.sex === "m" ? "boy" : "girl") : age >= 60 ? (n.sex === "m" ? "old man" : "old woman") : n.sex === "m" ? "man" : "woman";
  const a = /^[aeiou]/.test(who) ? "An" : "A";
  return n.profession ? `${a} ${who} (${jobName(n)})` : `${a} ${who}`;
}

function levelTag(n: Npc): string {
  const lvl = levelOf(n.player.closeness);
  const cls = n.player.closeness >= 25 ? "good" : n.player.closeness <= -10 ? "bad" : "";
  return `<span class="tag ${cls}">${esc(lvl)}</span>`;
}

// ---------- People here ----------
export function peopleHere(state: GameState): string {
  const p = state.player!;
  const here = peopleAt(state, p.location);
  if (!here.length) return `<section class="panel"><h2>People here</h2><p class="fine">Nobody around right now.</p></section>`;
  here.sort((a, b) => Number(knows(b.npc)) - Number(knows(a.npc)) || b.npc.player.closeness - a.npc.player.closeness);
  return `<section class="panel">
    <h2>People here <span class="fine">(${here.length})</span></h2>
    <div class="people-here">${here.map(({ npc, w }) => `
      <div class="person-wrap"><button class="person ${w.doing === "sleeping" ? "dim" : ""}" data-pmenu="${npc.id}">
        ${face({ seed: `npc:${npc.id}:${state.seed}`, sex: npc.sex, age: ageOf(npc, toDate(state.time).dayIndex), size: 44, ring: npc.player.closeness >= 55 ? "brass" : undefined })}
        <b>${esc(displayName(state, npc))}</b>
        <span class="fine">${esc(doingText(w))}${npc.player.quest?.status === "offered" ? " · <span class=\"warn-text\">wants a favour</span>" : ""}</span>
        ${knows(npc) && npc.player.met ? levelTag(npc) : ""}
      </button>${personMenu(state, npc)}</div>`).join("")}</div>
  </section>`;
}

/** Quick things to say without opening the whole conversation. */
const QUICK: TalkKind[] = ["chat", "self", "rumours", "help", "spar", "accept", "complete", "decline", "follow", "hire", "dismiss", "sea", "crew", "crewHire", "crewLeave", "insult"];

function personMenu(state: GameState, n: Npc): string {
  const opts = talkOptions(state, n).filter((o) => QUICK.includes(o.kind));
  return `<div class="ctx-menu" data-menu="p${n.id}" hidden>
    <div class="ctx-head"><b>${esc(displayName(state, n))}</b></div>
    <button class="action" data-talk="${n.id}"><b><kbd>1</kbd> Talk properly…</b><span class="fine">Gifts, lessons, asking about others, everything.</span></button>
    ${opts.map((o, k) => `<button class="action" data-qtalk="${n.id}:${o.kind}" ${o.blocked ? "disabled" : ""} title="${esc(o.blocked ?? "")}"><b>${k < 8 ? `<kbd>${k + 2}</kbd> ` : ""}${esc(o.label)}</b>${o.blocked ? `<span class="fine">${esc(o.blocked)}</span>` : ""}</button>`).join("")}
  </div>`;
}

// ---------- Conversation ----------
export interface TalkView {
  npcId: number;
  transcript: { who: "them" | "you" | "note"; text: string }[];
  sub: null | "gift" | "other" | "lesson";
}

export function conversationPanel(state: GameState, view: TalkView): string {
  const n = npcById(state, view.npcId);
  if (!n) return "";
  const p = state.player!;
  const opts = talkOptions(state, n);
  const w = whereIs(state, n);
  const known = n.player.known;
  let sub = "";
  if (view.sub === "gift") {
    const goods = (Object.keys(p.inventory) as GoodId[]).filter((g) => (p.inventory[g] ?? 0) >= 1);
    sub = `<div class="sub"><span class="fine">Give one of:</span>
      ${goods.map((g) => `<button data-gift="${g}">${esc(GOODS[g].name)}${known.includes("likes") && n.likes.includes(g) ? " ♥" : ""}${known.includes("dislikes") && n.dislikes.includes(g) ? " ✗" : ""}</button>`).join("")}
      <button data-gift="coin" ${p.money < 10 ? "disabled" : ""}>10 b</button>
      ${goods.length ? "" : `<span class="fine">Your bag is empty. Buy something to give.</span>`}
      <button data-sub="">Cancel</button></div>`;
  } else if (view.sub === "lesson") {
    const ls = lessonsFrom(state, n);
    sub = `<div class="sub"><span class="fine">Two hours. Friends teach free; others want paying.${n.player.closeness < 25 ? "" : " They'll teach you for nothing."}</span>
      ${ls.map((l, i) => { const why = lessonBlocker(state, n, l); return `<button data-lesson="${i}" ${why ? "disabled" : ""} title="${esc(why ?? "")}">${esc(lessonName(l))} <span class="fine">(they're ${l.level}${n.player.closeness < 25 ? `, ${lessonFee(n, l)} b` : ""})${why ? ` · ${esc(why)}` : ""}</span></button>`; }).join("")}
      <button data-sub="">Cancel</button></div>`;
  } else if (view.sub === "other") {
    const others = acquaintancesOf(state, n);
    sub = `<div class="sub"><span class="fine">Ask about:</span>
      ${others.map((o) => `<button data-ask="${o.id}">${esc(displayName(state, o))}</button>`).join("")}
      <button data-sub="">Cancel</button></div>`;
  }
  const facts: string[] = [];
  if (known.includes("likes")) facts.push(`Likes: ${goodList(n.likes)}`);
  if (known.includes("dislikes")) facts.push(`Dislikes: ${goodList(n.dislikes)}`);
  if (known.includes("goal")) facts.push(`Dream: ${GOALS[n.goal].name.toLowerCase()}`);
  if (known.includes("personality")) facts.push(`${PERSONALITIES[n.personality].name}`);
  const gap = npcTier(n) - playerTier(p);
  return `<div class="modal-back"><section class="panel talk">
    <header class="talk-head">
      ${face({ seed: `npc:${n.id}:${state.seed}`, sex: n.sex, age: ageOf(n, toDate(state.time).dayIndex), size: 84, ring: n.player.closeness >= 55 ? "brass" : "ink" })}
      <div style="flex:1"><h2>${esc(displayName(state, n))}</h2>
        <p class="fine">${esc(jobName(n))} · ${ageOf(n, toDate(state.time).dayIndex)} years · ${esc(TIER_NAMES[npcTier(n)] ?? "")}${gap >= 1 ? ` <span class="warn-text">(${gap} tier${gap > 1 ? "s" : ""} above you)</span>` : ""} · ${w ? esc(doingText(w)) : ""}</p>
        ${n.player.met ? `<p>${levelTag(n)} ${bar((n.player.closeness + 100) / 200, `${n.player.closeness.toFixed(1)}`)} <span class="fine">${n.player.closeness.toFixed(1)}</span></p>` : ""}
        ${facts.length ? `<p class="fine">${esc(facts.join(" · "))}</p>` : ""}
      </div>
      <button id="talk-close">Leave</button>
    </header>
    <div class="transcript" id="transcript">${view.transcript.slice(-14).map((l) => `<p class="say-${l.who}">${l.who === "them" ? `<b>${esc(n.first)}:</b> ` : l.who === "you" ? "<b>You:</b> " : ""}${esc(l.text)}</p>`).join("") || `<p class="fine">${n.player.met ? "What do you want to say?" : "You haven't spoken before."}</p>`}</div>
    ${sub || `<div class="talk-opts">${opts.map((o) => `<button data-say="${o.kind}" ${o.blocked ? "disabled" : ""} title="${esc(o.blocked ?? "")}">${esc(o.label)}${o.blocked ? `<span class="fine"> · ${esc(o.blocked)}</span>` : ""}</button>`).join("")}</div>`}
  </section></div>`;
}

// ---------- People tab ----------
/** Who comes out with you (Milestone 7). */
function followersPanel(state: GameState): string {
  const p = state.player!;
  const d = toDate(state.time).dayIndex;
  const rows = p.followers.map((f) => {
    const n = npcById(state, f.npc);
    if (!n) return "";
    const ft = fighterOf(n);
    const status = n.injured > 0 ? `<span class="bad">hurt (${n.injured} days)</span>` : n.sick > 0 ? `<span class="bad">sick</span>` : "ready";
    const pay = f.kind === "hired" ? (d > f.paidUntil ? `<span class="bad">wages ${d - f.paidUntil} days late</span>` : `paid ${f.paidUntil - d + 1} more days`) : "a friend";
    return `<tr><td><b>${esc(fullName(n))}</b><div class="fine">${esc(ft ? `${STYLES[ft.style].name} ${ft.level}` : "no fighter")} · ${status}${seaHint(n) ? ` · ${esc(seaHint(n)!)}` : ""}</div></td>
      <td>${bar(f.morale / 100, `morale ${Math.round(f.morale)}`)}<div class="fine">${pay}</div></td>
      <td><select data-order="${n.id}">${(["fight", "guard", "back"] as const).map((o) => `<option value="${o}" ${f.order === o ? "selected" : ""}>${{ fight: "Attack", guard: "Guard me", back: "Stay back" }[o]}</option>`).join("")}</select></td>
      <td class="btns">${f.kind === "hired" ? `<button class="mini" data-pay="${n.id}" ${p.money < f.wage ? "disabled" : ""}>Pay a week (${f.wage} b)</button>` : ""}<button class="mini" data-dismiss="${n.id}">Send home</button></td></tr>`;
  }).join("");
  return `<section class="panel"><h2>With you <span class="fine">(${p.followers.length} of ${MAX_FOLLOWERS})</span></h2>
    ${rows ? `<table class="table">${rows}</table>` : ""}
    <p class="fine">Close friends will come out to the island with you for nothing; anyone else you can hire by the week (talk to them). They fight beside you, can get hurt or killed, and remember what you do. Orders: attack, guard you (enemies go for them more, you're harder to hit), or stay back (they don't fight).</p>
  </section>`;
}

export function peopleTab(state: GameState): string {
  const pp = state.people;
  const pol = pp.policy;
  const day = toDate(state.time).dayIndex;
  const roles = (Object.keys(pp.roles) as RoleId[]).map((r) => {
    const n = npcById(state, pp.roles[r]!);
    if (!n) return "";
    return `<tr><td>${esc(ROLES[r].name)}</td><td>${n.player.met ? esc(fullName(n)) : esc(fullName(n))}</td><td class="fine">${esc(ROLES[r].responsible)}</td><td>${n.player.met ? levelTag(n) : ""}</td></tr>`;
  }).join("");
  const rules: string[] = [];
  rules.push(`Tax on wages: <b>${Math.round(pol.tax * 100)}%</b>${pol.tax > 0.1 ? " (high)" : pol.tax < 0.07 ? " (low)" : ""}`);
  if (pol.curfewUntil > day) rules.push(`<b>Curfew</b> after 22:00 until ${esc(formatDate(pol.curfewUntil * MINUTES_PER_DAY))}. Patrols fine people out at night.`);
  if (pol.festivalDay >= day) rules.push(`<b>Festival</b> ${pol.festivalDay === day ? "today" : `on ${esc(formatDate(pol.festivalDay * MINUTES_PER_DAY))}`} in the square.`);
  if (pol.harbourFee !== 1) rules.push(`Harbour fees ${pol.harbourFee > 1 ? "high: traders come less often" : "low: traders come more often"}.`);
  if (state.village.features.clinic && pol.clinicPrice !== 1) rules.push(`Clinic prices ×${pol.clinicPrice}.`);
  if (state.village.features.school) rules.push(`School lessons: ${pol.schoolFee === 0 ? "free" : `${pol.schoolFee} b`}.`);
  const strikes = Object.entries(pol.strikes).filter(([, d]) => (d ?? -1) > day).map(([p]) => PROFESSIONS[p as keyof typeof PROFESSIONS].name.toLowerCase() + "s");
  if (strikes.length) rules.push(`<b>On strike:</b> ${esc(strikes.join(", "))}.`);
  const raised = Object.keys(pol.guildPay).map((p) => PROFESSIONS[p as keyof typeof PROFESSIONS].name.toLowerCase() + "s");
  if (raised.length) rules.push(`Better guild pay for ${esc(raised.join(", "))}.`);
  if (pol.patrols !== 1) rules.push(`Militia patrols: ${pol.patrols > 1 ? "more than usual" : "fewer than usual"}.`);

  const known = living(state).filter((n) => n.player.met || n.household === PLAYER_HOUSEHOLD);
  known.sort((a, b) => b.player.closeness - a.player.closeness);
  const rows = known.map((n) => {
    const w = whereIs(state, n);
    const where = n.player.known.includes("schedule") || n.household === PLAYER_HOUSEHOLD ? (w ? `${LOCATIONS[w.at].name} (${doingText(w)})` : "?") : "?";
    const facts: string[] = [];
    if (n.player.known.includes("likes")) facts.push(`♥ ${goodList(n.likes)}`);
    if (n.player.known.includes("dislikes")) facts.push(`✗ ${goodList(n.dislikes)}`);
    if (n.player.known.includes("goal")) facts.push(`dream: ${GOALS[n.goal].name.toLowerCase()}`);
    const q = n.player.quest;
    const quest = q ? (q.status === "offered" ? "asked you a favour" : q.status === "active" ? `you promised to ${questSummary(state, n)}` : q.status === "done" ? "favour done" : "promise broken") : "";
    const canGo = w && where !== "?" && w.at !== state.player?.location;
    return `<tr>
      <td><b>${esc(displayName(state, n))}</b><div class="fine">${esc(jobName(n))}</div></td>
      <td>${levelTag(n)}<div>${bar((n.player.closeness + 100) / 200, n.player.closeness.toFixed(1))}</div></td>
      <td class="fine" title="${where !== "?" ? esc(routineText(state, n)) : "Ask them about themselves to learn their routine."}">${esc(where)}${canGo ? ` <button class="mini" data-go="${w!.at}">Go</button>` : ""}</td>
      <td class="fine">${esc(facts.join(" · "))}</td>
      <td class="fine">${esc(quest)}</td>
    </tr>`;
  }).join("");
  const total = living(state).length;
  return `<div class="people-grid">
    ${crewPanel(state)}
    ${followersPanel(state)}
    <section class="panel">
      <h2>People you know <span class="fine">(${known.length} of ${total})</span></h2>
      <p class="fine">Talk to people where they are. Learn their routines by asking about them. Friends ask for personal favours; doing them is the only way to become close friends. People much stronger than you won't take you seriously.</p>
      <table class="table"><tr><th>Who</th><th>Closeness</th><th>Where now</th><th>What you know</th><th>Favour</th></tr>${rows || `<tr><td colspan="5" class="fine">You haven't met anyone yet. Go and say hello.</td></tr>`}</table>
    </section>
    <div class="stack">
      <section class="panel"><h2>People in charge</h2><table class="table">${roles}</table></section>
      <section class="panel"><h2>Village rules right now</h2><ul class="plain">${rules.map((r) => `<li>${r}</li>`).join("")}</ul></section>
      <section class="panel"><h2>Your reputation</h2>${reputationHtml(state)}</section>
    </div>
  </div>`;
}

export function reputationHtml(state: GameState): string {
  const rep = reputation(state).filter((r) => r.score >= 3);
  if (!rep.length) return `<p class="fine">Nobody really talks about you. Yet.</p>`;
  return `<ul class="plain">${rep.map((r) => {
    const info = REP_INFO[r.tag];
    const word = r.score >= 50 ? "Known everywhere as" : r.score >= 20 ? "Known as" : "Some say you're";
    return `<li><span class="${info.good ? "good-text" : "bad-text"}">${word} <b>${esc(info.name.toLowerCase())}</b></span> <span class="fine">(${Math.round(r.known * 100)}% of people have heard)</span></li>`;
  }).join("")}</ul>`;
}

// ---------- Pop-up events ----------
export function eventModal(e: PendingEvent, more: number): string {
  return `<div class="modal-back"><section class="panel event-pop">
    <h2>${esc(e.title)}</h2>
    <p class="fine">${esc(formatDate(e.t))}</p>
    <p>${esc(e.text)}</p>
    <div class="row gap"><button id="event-ok" class="primary">OK${more ? ` (${more} more)` : ""}</button>${more ? `<button id="event-all">Dismiss all</button>` : ""}</div>
  </section></div>`;
}

export function wireFollowers(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  root.querySelectorAll<HTMLSelectElement>("[data-order]").forEach((sel) => {
    sel.onchange = () => app.change(() => setOrder(s, Number(sel.dataset.order), sel.value as Order));
  });
  onClickAll(root, "[data-pay]", (el) => app.change(() => message([payWages(s, Number(el.dataset.pay))])));
  onClickAll(root, "[data-dismiss]", (el) => app.change(() => message([dismiss(s, Number(el.dataset.dismiss))])));
}
