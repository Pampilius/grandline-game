import { app } from "./app";
import { byId, esc, root } from "./dom";
import { showCreation } from "./creation";
import { showMain } from "./main-screen";

declare const __GAME_VERSION__: string;

export function showTitle(loadError: string | null = null): void {
  const hasGame = app.state !== null;
  root().innerHTML = `
    <main class="title">
      <h1>Grand Line</h1>
      <p class="sub">A life at sea starts on a small island. v${esc(__GAME_VERSION__)}</p>
      ${hasGame ? `<button id="continue" class="primary">Continue: ${esc(app.state?.player ? `${app.state.player.name}, ` : "")}${esc(app.state?.village.name ?? "")}</button>` : ""}
      <button id="new" class="${hasGame ? "" : "primary"}">New village</button>
      <button id="import">Import save</button>
      ${loadError ? `<p class="notice">${esc(loadError)}</p>` : ""}
      <p class="fine">Milestone 2: live as a 14-year-old in your village. Work, eat, sleep, train, and try not to die.</p>
    </main>`;
  if (hasGame) byId("continue").onclick = () => showMain();
  byId("new").onclick = () => showCreation();
  byId("import").onclick = () => app.importSave(() => showMain());
}
