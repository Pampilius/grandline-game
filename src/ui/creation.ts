// Village creation screen (design 02 §6): seed, area type, size, sea, optional features, preview.
import { AREA_TYPE_IDS, AREA_TYPES, type AreaTypeDef, type AreaTypeId } from "../data/areaTypes";
import { FEATURE_IDS, FEATURES, type FeatureChoice, type FeatureDef } from "../data/features";
import { PROFESSIONS } from "../data/professions";
import { SEAS, type SeaName } from "../data/names";
import type { GameState } from "../core/state";
import { describeVillage, generateGame, mainIndustries, randomSeed, type VillageOptions } from "../systems/generator";
import { app } from "./app";
import { byId, esc, onClickAll, root, showError } from "./dom";
import { showPlayerCreation } from "./player-creation";
import { showTitle } from "./title";

const LEVEL_NAMES = ["", "Hamlet", "Village", "Town", "Port town", "City"];

let opts: VillageOptions = { seed: randomSeed(), area: "coastalForest", level: "random", sea: "random", features: {} };
let preview: GameState | null = null;

export function showCreation(): void {
  opts = { seed: randomSeed(), area: "coastalForest", level: "random", sea: "random", features: {} };
  render();
}

function render(): void {
  try {
    preview = generateGame(opts);
  } catch (e) {
    preview = null;
    showError(e);
  }
  root().innerHTML = `
    <main class="creation">
      <header class="creation-head">
        <h1>New village</h1>
        <div class="row gap">
          <button id="back">Back</button>
          <button id="begin" class="primary" ${preview ? "" : "disabled"}>Begin in this village</button>
        </div>
      </header>
      <div class="creation-grid">
        <section class="panel">
          <h2>World</h2>
          <label>Seed
            <span class="row gap"><input id="seed" type="number" value="${opts.seed}"><button id="reroll" title="Random seed">Random</button></span>
          </label>
          <label>Area type
            <select id="area">${AREA_TYPE_IDS.map((a) => {
              const def = AREA_TYPES[a] as AreaTypeDef;
              return `<option value="${a}" ${a === opts.area ? "selected" : ""} ${def.available ? "" : "disabled"}>${esc(def.name)}${def.available ? "" : " (Milestone 6)"}</option>`;
            }).join("")}</select>
          </label>
          <label>Size
            <select id="level">
              ${(["random", 1, 2, 3] as const).map((l) => `<option value="${l}" ${opts.level === l ? "selected" : ""}>${l === "random" ? "Random" : `${LEVEL_NAMES[l]} (level ${l})`}</option>`).join("")}
            </select>
          </label>
          <label>Sea
            <select id="sea">
              <option value="random">Random</option>
              ${SEAS.map((s) => `<option value="${s}" ${opts.sea === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </label>
          <h2 class="mt">Optional features</h2>
          <p class="fine">Random lets the seed decide. Including a feature can raise the village's size to its minimum level.</p>
          <div class="features">
            ${FEATURE_IDS.map((f) => {
              const def = FEATURES[f] as FeatureDef;
              const choice = opts.features[f] ?? "random";
              const on = preview?.village.features[f] ?? false;
              return `<div class="feature">
                <div class="feature-name">${esc(def.name)} ${on ? `<span class="tag good">in</span>` : `<span class="tag">out</span>`}
                  ${def.minLevel > 1 ? `<span class="fine">needs level ${def.minLevel}</span>` : ""}</div>
                <div class="seg">${(["random", "include", "exclude"] as FeatureChoice[]).map((c) =>
                  `<button data-feature="${f}" data-choice="${c}" class="${c === choice ? "active" : ""}">${c === "random" ? "Random" : c === "include" ? "Include" : "Exclude"}</button>`).join("")}</div>
                <div class="fine">${esc(def.description)}</div>
              </div>`;
            }).join("")}
          </div>
        </section>
        <section class="panel preview">${preview ? previewHtml(preview) : "<p>Can't generate this village.</p>"}</section>
      </div>
    </main>`;

  byId("back").onclick = () => showTitle();
  byId("begin").onclick = () => {
    if (!preview) return;
    app.start(preview);
    showPlayerCreation();
  };
  byId("reroll").onclick = () => { opts.seed = randomSeed(); render(); };
  byId<HTMLInputElement>("seed").onchange = (e) => {
    const n = Math.floor(Number((e.target as HTMLInputElement).value));
    if (Number.isFinite(n) && n >= 0) opts.seed = n;
    render();
  };
  byId<HTMLSelectElement>("area").onchange = (e) => { opts.area = (e.target as HTMLSelectElement).value as AreaTypeId; render(); };
  byId<HTMLSelectElement>("level").onchange = (e) => {
    const v = (e.target as HTMLSelectElement).value;
    opts.level = v === "random" ? "random" : (Number(v) as 1 | 2 | 3);
    render();
  };
  byId<HTMLSelectElement>("sea").onchange = (e) => {
    const v = (e.target as HTMLSelectElement).value;
    opts.sea = v === "random" ? "random" : (v as SeaName);
    render();
  };
  onClickAll(root(), "[data-feature]", (el) => {
    const f = el.dataset.feature as keyof typeof FEATURES;
    opts.features = { ...opts.features, [f]: el.dataset.choice as FeatureChoice };
    render();
  });
}

function capitalize(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function previewHtml(s: GameState): string {
  const v = s.village;
  const top = (Object.entries(v.workers) as [keyof typeof PROFESSIONS, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([p, n]) => `${n} ${esc(PROFESSIONS[p].name.toLowerCase())}${n === 1 ? "" : "s"}`)
    .join(", ");
  const feats = FEATURE_IDS.filter((f) => v.features[f]).map((f) => (FEATURES[f] as FeatureDef).name);
  return `
    <h2>Preview</h2>
    <h3 class="village-name">${esc(v.name)}</h3>
    <p class="fine">${esc(AREA_TYPES[v.area].name)} · ${esc(v.sea)} · ${esc(LEVEL_NAMES[v.level] ?? "")} (level ${v.level})</p>
    <p>${esc(capitalize(describeVillage(v)))}</p>
    <dl class="facts">
      <dt>Population</dt><dd>${v.population}</dd>
      <dt>Main industries</dt><dd>${esc(mainIndustries(v).slice(0, 3).join(", "))}</dd>
      <dt>Most common work</dt><dd>${top}</dd>
      <dt>Features</dt><dd>${feats.length ? esc(feats.join(", ")) : "None"}</dd>
      <dt>Tavern</dt><dd>${esc(v.tavernName)}</dd>
    </dl>
    <p class="fine">Same seed and options always give the same village. Share the seed to share the village.</p>`;
}
