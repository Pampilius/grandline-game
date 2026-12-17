import { app } from "./ui/app";
import { showError } from "./ui/dom";
import { showMain } from "./ui/main-screen";
import { showTitle } from "./ui/title";

// Any uncaught error shows an on-screen box the player can screenshot.
window.addEventListener("error", (e) => showError(e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => showError(e.reason));

try {
  const { ok, error } = app.loadSaved();
  if (ok) showMain();
  else showTitle(error);
} catch (e) {
  showError(e);
}
