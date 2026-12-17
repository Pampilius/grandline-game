// Character creation (design 03 §1): name, background, attribute points, aptitude points,
// one good and one bad birth trait. Personality and Conqueror's spark are rolled hidden.
import { BACKGROUND_IDS, BACKGROUNDS, type BackgroundDef, type BackgroundId, BAD_TRAITS, GOOD_TRAITS, TRAITS, type TraitDef, type TraitId } from "../data/backgrounds";
import { type Aptitude, APTITUDE_INFO, APTITUDES, ATTRIBUTE_IDS, ATTRIBUTES, type AttributeId, SKILL_CATEGORIES, SKILL_IDS, SKILLS, type SkillId } from "../data/skills";
import { createRng } from "../core/rng";
import { APTITUDE_POINTS, ATTRIBUTE_BASE, ATTRIBUTE_MAX_AT_CREATION, ATTRIBUTE_POINTS, type CreationChoices, createPlayer, pointsSpent, validateChoices } from "../systems/player/creation";
import { traitAttributeBonus } from "../systems/player/progress";
import { STYLE_IDS, STYLES, type StyleId } from "../data/moves";
import { app } from "./app";
import { byId, esc, onClickAll, root, showError } from "./dom";
import { showMain } from "./main-screen";
import { showTitle } from "./title";

const FIRST = ["Kai", "Rin", "Tomo", "Mira", "Jun", "Sora", "Ren", "Nami", "Taro", "Yuki", "Bo", "Lio", "Marco", "Ana", "Pell", "Odo", "Sabi", "Teo", "Iris", "Dax"];

const APT_SHORT: Record<Aptitude, string> = { poor: "P", fair: "F", good: "G", great: "G+", prodigy: "★" };

let c: CreationChoices = fresh();

function fresh(): CreationChoices {
  const r = createRng(Date.now() >>> 0);
  return {
    name: r.pick(FIRST),
    background: "fisher",
    attributes: { strength: 5, agility: 5, toughness: 5, endurance: 5, perception: 5, intelligence: 5, charisma: 5 },
    aptitudes: {},
    traits: [r.pick(GOOD_TRAITS), r.pick(BAD_TRAITS)],
  };
}

export function showPlayerCreation(): void {
  c = fresh();
  app.show({ render });
}

function render(): void {
  const s = app.state;
  if (!s) return showTitle();
  const spent = pointsSpent(c);
  const errors = validateChoices(c, s);
  const bonus = traitAttributeBonus(c.traits);
  const bg = BACKGROUNDS[c.background] as BackgroundDef;
  root().innerHTML = `
    <main class="creation">
      <header class="creation-head">
        <div><h1>Who are you?</h1><p class="fine">You're 14, born in ${esc(s.village.name)}. One life — but you can save and reload.</p></div>
        <div class="row gap">
          <button id="pc-back">Back</button>
          <button id="pc-random">Randomize</button>
          <button id="pc-begin" class="primary" ${errors.length ? "disabled" : ""}>Begin your life</button>
        </div>
      </header>
      ${errors.length ? `<p class="warn-text">${errors.map(esc).join(" ")}</p>` : ""}
      <div class="creation-grid">
        <div class="stack">
          <section class="panel">
            <h2>Name</h2>
            <input id="pc-name" value="${esc(c.name)}" maxlength="24">
          </section>
          <section class="panel">
            <h2>Background</h2>
            <div class="cards">${BACKGROUND_IDS.map((b) => backgroundCard(b, !!(BACKGROUNDS[b] as BackgroundDef).requires && !s.village.features[(BACKGROUNDS[b] as BackgroundDef).requires!])).join("")}</div>
          </section>
          <section class="panel">
            <h2>Attributes <span class="counter ${spent.attributes > ATTRIBUTE_POINTS ? "bad" : ""}">${ATTRIBUTE_POINTS - spent.attributes} points left</span></h2>
            <p class="fine">Everyone starts at ${ATTRIBUTE_BASE}. At 14 you can't go above ${ATTRIBUTE_MAX_AT_CREATION}. Attributes grow later by training, up to a limit that rises as you get older.</p>
            <table class="table attr-table">${ATTRIBUTE_IDS.map((a) => attrRow(a, bonus[a] + (bg.attributes?.[a] ?? 0))).join("")}</table>
          </section>
          <section class="panel">
            <h2>Aptitudes <span class="counter ${spent.aptitudes > APTITUDE_POINTS ? "bad" : ""}">${APTITUDE_POINTS - spent.aptitudes} points left</span></h2>
            <p class="fine">Aptitude is talent: how fast a skill grows and how high it can go. Everything starts Fair. Raising one costs points; setting one to Poor gives a point back.</p>
            ${aptitudeGrid()}
          </section>
        </div>
        <div class="stack sticky">
          <section class="panel">
            <h2>Birth traits</h2>
            <p class="fine">One good, one bad.</p>
            <label>Good trait<select id="pc-good">${GOOD_TRAITS.map((t) => traitOption(t, c.traits[0])).join("")}</select></label>
            <p class="fine">${esc((TRAITS[c.traits[0]] as TraitDef).description)}</p>
            <label>Bad trait<select id="pc-bad">${BAD_TRAITS.map((t) => traitOption(t, c.traits[1])).join("")}</select></label>
            <p class="fine">${esc((TRAITS[c.traits[1]] as TraitDef).description)}</p>
          </section>
          <section class="panel">
            <h2>${esc(bg.name)}</h2>
            <p>${esc(bg.description)}</p>
            <p class="fine">${esc(bg.hook)}</p>
            <dl class="facts">
              <dt>Starting money</dt><dd>${bg.money} b</dd>
              <dt>Home</dt><dd>${bg.family ? "Family home (bed and two meals a day)" : "None. You sleep where you can."}</dd>
              <dt>Skills</dt><dd>${Object.entries(bg.skills).map(([k, v]) => `${esc(SKILLS[k as SkillId].name)} ${v}`).join(", ")}</dd>
            </dl>
          </section>
          <section class="panel">
            <h2>Hidden</h2>
            <p class="fine">Your personality is decided by how you spend your points, and stays hidden. So does anything else fate gave you. You'll find out by living.</p>
          </section>
        </div>
      </div>
    </main>`;
  wire();
}

function backgroundCard(b: BackgroundId, locked: boolean): string {
  const d = BACKGROUNDS[b] as BackgroundDef;
  return `<button class="card ${c.background === b ? "active" : ""}" data-bg="${b}" ${locked ? "disabled title=\"Needs a village with a Marine post\"" : ""}>
    <b>${esc(d.name)}</b><span class="fine">${esc(d.description)}</span>${locked ? `<span class="fine">Needs a Marine post</span>` : ""}</button>`;
}

function attrRow(a: AttributeId, extra: number): string {
  const n = c.attributes[a];
  const total = ATTRIBUTE_BASE + n + extra;
  return `<tr>
    <td><b>${esc(ATTRIBUTES[a].name)}</b><div class="fine">${esc(ATTRIBUTES[a].description)}</div></td>
    <td class="num"><button data-attr="${a}" data-d="-1" ${n <= 0 ? "disabled" : ""}>−</button></td>
    <td class="num big">${ATTRIBUTE_BASE + n}${extra ? `<span class="fine"> ${extra > 0 ? "+" : ""}${extra} = ${total}</span>` : ""}</td>
    <td><button data-attr="${a}" data-d="1" ${ATTRIBUTE_BASE + n >= ATTRIBUTE_MAX_AT_CREATION ? "disabled" : ""}>+</button></td>
  </tr>`;
}

function aptitudeGrid(): string {
  const bg = BACKGROUNDS[c.background] as BackgroundDef;
  const styles = `<div class="apt-cat"><h3>Fighting styles</h3>${STYLE_IDS.map((st) => {
    const apt: Aptitude = c.styleAptitudes?.[st] ?? "fair";
    return `<div class="apt-row"><span title="${esc(STYLES[st].description)}">${esc(STYLES[st].name)}</span>
      <div class="seg small">${APTITUDES.map((a) => `<button data-sapt="${st}" data-grade="${a}" class="${apt === a ? "active" : ""}" title="${esc(APTITUDE_INFO[a].name)}: ×${APTITUDE_INFO[a].growth} style XP, limit ${APTITUDE_INFO[a].ceiling}">${APT_SHORT[a]}</button>`).join("")}</div></div>`;
  }).join("")}</div>`;
  return styles + SKILL_CATEGORIES.map((cat) => {
    const ids = SKILL_IDS.filter((k) => SKILLS[k].category === cat);
    return `<div class="apt-cat"><h3>${esc(cat)}</h3>${ids.map((k) => {
      const apt: Aptitude = c.aptitudes[k] ?? "fair";
      const start = bg.skills[k];
      return `<div class="apt-row"><span title="${esc(SKILLS[k].description)}">${esc(SKILLS[k].name)}${start ? `<span class="fine"> ${start}</span>` : ""}</span>
        <div class="seg small">${APTITUDES.map((a) => `<button data-apt="${k}" data-grade="${a}" class="${apt === a ? "active" : ""}" title="${esc(APTITUDE_INFO[a].name)}: ×${APTITUDE_INFO[a].growth} growth, limit ${APTITUDE_INFO[a].ceiling}">${APT_SHORT[a]}</button>`).join("")}</div></div>`;
    }).join("")}</div>`;
  }).join("") + `<p class="fine">P = Poor, F = Fair, G = Good, G+ = Great, ★ = Prodigy (hover for details). Costs: Good 1, Great 2, Prodigy 3, Poor −1.</p>`;
}

function traitOption(t: TraitId, selected: TraitId): string {
  return `<option value="${t}" ${t === selected ? "selected" : ""}>${esc((TRAITS[t] as TraitDef).name)}</option>`;
}

function wire(): void {
  byId("pc-back").onclick = () => showTitle();
  byId("pc-random").onclick = () => { randomize(); render(); };
  byId<HTMLInputElement>("pc-name").onchange = (e) => { c.name = (e.target as HTMLInputElement).value.slice(0, 24); render(); };
  byId<HTMLSelectElement>("pc-good").onchange = (e) => { c.traits = [(e.target as HTMLSelectElement).value as TraitId, c.traits[1]]; render(); };
  byId<HTMLSelectElement>("pc-bad").onchange = (e) => { c.traits = [c.traits[0], (e.target as HTMLSelectElement).value as TraitId]; render(); };
  onClickAll(root(), "[data-bg]", (el) => { c.background = el.dataset.bg as BackgroundId; render(); });
  onClickAll(root(), "[data-attr]", (el) => {
    const a = el.dataset.attr as AttributeId;
    const d = Number(el.dataset.d);
    const spent = pointsSpent(c).attributes;
    if (d > 0 && spent >= ATTRIBUTE_POINTS) return;
    c.attributes[a] = Math.max(0, Math.min(ATTRIBUTE_MAX_AT_CREATION - ATTRIBUTE_BASE, c.attributes[a] + d));
    render();
  });
  onClickAll(root(), "[data-apt]", (el) => {
    const k = el.dataset.apt as SkillId;
    const g = el.dataset.grade as Aptitude;
    const next = { ...c.aptitudes };
    if (g === "fair") delete next[k];
    else next[k] = g;
    if (pointsSpent({ ...c, aptitudes: next }).aptitudes > APTITUDE_POINTS) return;
    c.aptitudes = next;
    render();
  });
  onClickAll(root(), "[data-sapt]", (el) => {
    const st = el.dataset.sapt as StyleId;
    const g = el.dataset.grade as Aptitude;
    const next = { ...(c.styleAptitudes ?? {}) };
    if (g === "fair") delete next[st];
    else next[st] = g;
    const trial = { ...c, styleAptitudes: next };
    if (pointsSpent(trial).aptitudes > APTITUDE_POINTS) return;
    c.styleAptitudes = next;
    render();
  });
  byId("pc-begin").onclick = () => {
    const s = app.state;
    if (!s || !app.rng) return;
    try {
      s.player = createPlayer(s, c, app.rng);
      s.rngState = app.rng.getState();
      app.persist();
      showMain();
    } catch (e) {
      showError(e);
    }
  };
}

function randomize(): void {
  const r = createRng((Date.now() ^ 0x9e3779b9) >>> 0);
  const s = app.state!;
  const bgs = BACKGROUND_IDS.filter((b) => {
    const req = (BACKGROUNDS[b] as BackgroundDef).requires;
    return !req || s.village.features[req];
  });
  c = fresh();
  c.name = r.pick(FIRST);
  c.background = r.pick(bgs);
  for (const a of ATTRIBUTE_IDS) c.attributes[a] = 0;
  for (let i = 0; i < ATTRIBUTE_POINTS; i++) {
    const a = r.pick(ATTRIBUTE_IDS.filter((x) => c.attributes[x] + ATTRIBUTE_BASE < ATTRIBUTE_MAX_AT_CREATION));
    c.attributes[a]++;
  }
  let left = APTITUDE_POINTS;
  while (left > 0) {
    const k = r.pick(SKILL_IDS);
    const cur = c.aptitudes[k] ?? "fair";
    const idx = APTITUDES.indexOf(cur);
    if (idx >= 4) continue;
    c.aptitudes[k] = APTITUDES[idx + 1]!;
    left--;
  }
  c.traits = [r.pick(GOOD_TRAITS), r.pick(BAD_TRAITS)];
}
