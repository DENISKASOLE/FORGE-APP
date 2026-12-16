import { useEffect, useState } from "react";
import { subscribeUpdateReady, isUpdatePending } from "../../lib/appUpdate.js";

// "Update ready · Refresh" liquid-glass pill (Denis, 2026-12-16).
// A new version never reloads the app from under someone mid-workout
// or mid-log; this pill floats above the bottom nav and lets them
// refresh when they choose. The small x dismisses it until the next
// update check (a few minutes) or the next session.
//
// Placement: bottom nav is 64px + safe-area padding, so the pill
// sits at 92px + safe-area. When a fixed action tray is on screen
// (Start / Finish / Save), the pill lifts above that tray instead
// of covering it - in the logger the nav is hidden and Finish owns
// the bottom, so the pill stacks on top of the tray.
const NAV_CLEARANCE = "calc(92px + env(safe-area-inset-bottom, 0px))";

function actionTrayClearance() {
  if (typeof document === "undefined") return null;
  const bars = document.querySelectorAll("[data-fixed-action-bar]");
  let top = null;
  bars.forEach((bar) => {
    const rect = bar.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > window.innerHeight - 4) {
      top = top === null ? rect.top : Math.min(top, rect.top);
    }
  });
  if (top === null) return null;
  return `${Math.max(0, window.innerHeight - top + 8)}px`;
}

export function UpdatePill({ onRefresh } = {}) {
  const [ready, setReady] = useState(() => isUpdatePending());
  const [dismissed, setDismissed] = useState(false);
  const [bottom, setBottom] = useState(NAV_CLEARANCE);

  useEffect(() => subscribeUpdateReady(() => {
    setReady(true);
    setDismissed(false);
  }), []);

  useEffect(() => {
    if (!ready || dismissed) return undefined;
    const measure = () => setBottom(actionTrayClearance() || NAV_CLEARANCE);
    measure();
    const observer = typeof MutationObserver !== "undefined"
      ? new MutationObserver(measure)
      : null;
    observer?.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ready, dismissed]);

  if (!ready || dismissed) return null;

  const refresh = onRefresh || (() => window.location.reload());
  return (
    <div
      data-update-pill="true"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom,
        zIndex: 1400,
        display: "flex",
        justifyContent: "center",
        padding: "0 14px",
        pointerEvents: "none",
      }}
    >
      <div
        role="status"
        aria-live="polite"
        className="fx-pop liquid-glass-strong"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "5px 5px 5px 14px",
          borderRadius: 999,
          color: "var(--ink)",
          fontFamily: "var(--sans)",
          fontSize: 13,
          fontWeight: 700,
          whiteSpace: "nowrap",
          pointerEvents: "auto",
        }}
      >
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent)", flexShrink: 0, marginRight: 4 }} />
        Update ready
        <button
          type="button"
          onClick={refresh}
          className="liquid-teal"
          style={{
            border: "none",
            borderRadius: 999,
            padding: "7px 14px",
            marginLeft: 6,
            fontFamily: "var(--sans)",
            fontSize: 13,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          Refresh
        </button>
        <button
          type="button"
          aria-label="Dismiss update"
          onClick={() => setDismissed(true)}
          style={{
            border: "none",
            background: "transparent",
            color: "var(--ink-2)",
            width: 30,
            height: 30,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            fontSize: 14,
            lineHeight: 1,
            cursor: "pointer",
            padding: 0,
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
            <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </svg>
        </button>
      </div>
    </div>
  );
}
