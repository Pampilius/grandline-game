// Character tab: talents (Milestone 6). State in, HTML out, plus wiring.
import { type TalentDef, type TalentId, TALENT_IDS, TALENTS } from "../data/talents";
import type { GameState } from "../core/state";
import { equipTalent, talentProgress, talentSlots, unlockText } from "../systems/growth/talents";
import { app } from "./app";
import { bar, esc, onClickAll } from "./dom";

export function talentsSection(state: GameState): string {
  const p = state.player!;
  const slots = talentSlots(state);
  const used = p.talents.equipped.length;
  const rows = TALENT_IDS.map((id: TalentId) => {
    const def = TALENTS[id] as TalentDef;
    const lvl = p.talents.levels[id] ?? 0;
    const on = p.talents.equipped.includes(id);
    const have = talentProgress(state, id);
    const next = lvl < 3 ? def.need[lvl]! : 0;
    const btn = lvl ? (on ? `<button class="mini" data-talent-off="${id}">Set aside</button>` : `<button class="mini" data-talent-on="${id}" ${used >= slots ? "disabled title=\"All slots are full\"" : ""}>Use</button>`) : "";
    return `<tr class="${lvl ? "" : "dim"}">
      <td><b>${esc(def.name)}</b> <span class="fine">${def.kind === "active" ? "active, once a fight" : "passive"}${lvl ? ` · level ${lvl}` : ""}</span>${on ? ` <span class="tag good">in use</span>` : ""}
        <div class="fine">${esc(lvl ? def.effect[lvl - 1]! : def.effect[0])}</div></td>
      <td class="fine">${lvl < 3 ? `${esc(unlockText(id, lvl))} ${bar(Math.min(1, have / next), `${Math.floor(have)} / ${next}`)}` : "Mastered"}</td>
      <td>${btn}</td></tr>`;
  }).join("");
  return `<section class="panel">
    <h2>Talents <span class="fine">(${used} of ${slots} slots in use)</span></h2>
    <p class="fine">Earned by doing hard things, not by waiting. Each has three levels. Only talents in your slots work. More slots at 16, at Power tier 3, and once you've earned six talent levels.</p>
    <table class="table">${rows}</table>
  </section>`;
}

export function wireTalents(root: ParentNode, message: (lines: string[]) => void): void {
  const s = app.state;
  if (!s?.player) return;
  onClickAll(root, "[data-talent-on]", (el) => app.change(() => message([equipTalent(s, el.dataset.talentOn as TalentId, true)])));
  onClickAll(root, "[data-talent-off]", (el) => app.change(() => message([equipTalent(s, el.dataset.talentOff as TalentId, false)])));
}
