import "@fontsource-variable/sora";
import "@fontsource-variable/manrope";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles/global.css";
import App from "./App.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { startServiceWorkerUpdates } from "./lib/appUpdate.js";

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
startServiceWorkerUpdates();
