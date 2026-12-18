// Bank / moneylender panel on the Here tab (Milestone 7). State in, HTML out, plus wiring.
import { GEAR, type GearDef } from "../data/gear";
import type { GameState } from "../core/state";
import { toDate } from "../core/time";
import { itemValue } from "../systems/board/deeds";
import { deposit, guarantors, lenderName, lenderNpc, loanTerms, moneyBlocker, repay, takeLoan, withdraw } from "../systems/money/bank";
import { app } from "./app";
import { esc, onClickAll } from "./dom";

/** Shown where you can deal with the bank or the moneylender. */
export function moneyPanel(state: GameState): string {
  const p = state.player!;
  const m = state.money;
  const here = m.kind === "bank" ? p.location === "bank" : (() => { const n = lenderNpc(state); return !!n && moneyBlocker(state) === null; })();
  if (!here && !m.loans.length) return "";
  if (!here) return "";
  const why = moneyBlocker(state);
  const d = toDate(state.time).dayIndex;
  const loans = m.loans.map((l) => `<tr><td><b>${l.owed.toFixed(0)} b</b> <span class="fine">(borrowed ${l.principal} b, ${Math.round(l.rate * 100)}% a week)</span>
      <div class="fine">${d > l.due ? `<span class="bad">${d - l.due} days overdue</span>` : `due in ${l.due - d} days`}${l.collateral.length ? ` · holding ${l.collateral.map((c) => esc((GEAR[c.id] as GearDef).name.toLowerCase())).join(", ")}` : ""}</div></td>
      <td class="btns"><button data-repay="${l.id}" ${why || p.money < 1 ? "disabled" : ""}>Pay ${Math.min(p.money, l.owed).toFixed(0)} b</button></td></tr>`).join("");
  const pledgeable = p.combat.gear.filter((g) => itemValue(g) >= 10);
  const gs = guarantors(state);
  const sel = selection;
  const terms = loanTerms(state, sel);
  const form = `<div class="loan-form">
      <p class="fine">To borrow you need security: something to pledge, or a close friend who'll vouch for you. ${m.kind === "bank" ? "The office charges 3% a week; 4 weeks to pay." : "The lender charges 8% a week; 2 weeks to pay. Late payers get visitors."}</p>
      ${pledgeable.length ? `<div class="fine">Pledge: ${pledgeable.map((g) => `<label class="chk"><input type="checkbox" data-pledge="${g.uid}" ${sel.collateral.includes(g.uid) ? "checked" : ""}> ${esc(g.name ?? (GEAR[g.id] as GearDef).name)} (~${Math.round(itemValue(g))} b)</label>`).join(" ")}</div>` : ""}
      ${gs.length ? `<div class="fine">Who vouches: <select id="loan-guarantor"><option value="">Nobody</option>${gs.map((n) => `<option value="${n.id}" ${sel.guarantor === n.id ? "selected" : ""}>${esc(`${n.first} ${n.family}`)}</option>`).join("")}</select></div>` : ""}
      ${terms.blocked ? `<p class="fine bad">${esc(terms.blocked)}</p>` : `<p>They'll lend you up to <b>${terms.max} b</b> at ${Math.round(terms.rate * 100)}% a week, for ${terms.days} days.</p>
        <input type="number" id="loan-amount" min="5" max="${terms.max}" value="${terms.max}"> <button id="loan-take" ${why ? "disabled" : ""}>Borrow</button>`}
    </div>`;
  return `<section class="panel"><h2>${m.kind === "bank" ? "Moneylender's office" : `Moneylender: ${esc(lenderName(state))}`}</h2>
    ${why ? `<p class="fine">${esc(why)}</p>` : ""}
    ${m.kind === "bank" ? `<p>Savings: <b>${Math.floor(m.deposit)} b</b> <span class="fine">(safe from robbers; a little interest${m.earned >= 1 ? `, ${Math.floor(m.earned)} b so far` : ""})</span></p>
      <p><input type="number" id="bank-amount" min="1" value="${Math.floor(p.money)}"> <button id="bank-in" ${why || p.money < 1 ? "disabled" : ""}>Deposit</button> <button id="bank-out" ${why || m.deposit < 1 ? "disabled" : ""}>Withdraw</button></p>` : `<p class="fine">No savings here: the lender only lends.</p>`}
    ${loans ? `<h3>What you owe</h3><table class="table">${loans}</table>` : ""}
    <h3>Borrow</h3>${form}
  </section>`;
}

/** What the loan form has selected (kept between renders). */
const selection: { collateral: number[]; guarantor: number | null } = { collateral: [], guarantor: null };

export function wireMoney(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  const amount = (id: string) => Number((root.querySelector(`#${id}`) as HTMLInputElement | null)?.value ?? 0);
  const b = (id: string, f: () => string) => { const el = root.querySelector(`#${id}`) as HTMLButtonElement | null; if (el) el.onclick = () => app.change(() => message([f()])); };
  b("bank-in", () => deposit(s, amount("bank-amount")));
  b("bank-out", () => withdraw(s, amount("bank-amount")));
  b("loan-take", () => { const r = takeLoan(s, amount("loan-amount"), selection); selection.collateral = []; selection.guarantor = null; return r; });
  onClickAll(root, "[data-repay]", (el) => app.change(() => message([repay(s, Number(el.dataset.repay), s.player!.money)])));
  root.querySelectorAll<HTMLInputElement>("[data-pledge]").forEach((cb) => {
    cb.onchange = () => app.change(() => {
      const uid = Number(cb.dataset.pledge);
      selection.collateral = cb.checked ? [...selection.collateral, uid] : selection.collateral.filter((x) => x !== uid);
    });
  });
  const g = root.querySelector("#loan-guarantor") as HTMLSelectElement | null;
  if (g) g.onchange = () => app.change(() => { selection.guarantor = g.value ? Number(g.value) : null; });
}
