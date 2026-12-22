import "@fontsource-variable/sora";
import "@fontsource-variable/manrope";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles/global.css";
import App from "./App.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { startServiceWorkerUpdates } from "./lib/appUpdate.js";
import { reloadForStaleDeploy } from "./lib/staleDeploy.js";
import { installGlobalHaptics } from "./lib/hapticsGlobal.js";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);

// Check for a new deploy every few minutes while open and on
// foreground return. Never auto-reload mid-workout/mid-log: a
// waiting update shows the "Update ready" pill instead (see
// lib/appUpdate.js + components/ui/UpdatePill.jsx).
// Stale deploy (tablet, 2026-12-22): an old page lazy-loading a chunk
// hash that a new deploy replaced fails with vite:preloadError. Reload
// once to pick up the new index/chunks instead of crashing to the
// ErrorBoundary; the cooldown guard prevents any reload loop.
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  reloadForStaleDeploy();
});
window.addEventListener("error", (e) => console.error("Forge window error:", e.message));
window.addEventListener("unhandledrejection", (e) => console.error("Forge unhandled rejection:", e.reason?.message || e.reason));
startServiceWorkerUpdates();

// Haptic tick on every tap, everywhere (Denis, 2026-12-17).
// iPhone: switch-label overlays injected as screens render.
// Android: delegated vibrate. Desktop: nothing installed.
installGlobalHaptics();
