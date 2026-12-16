import { createPortal } from "react-dom";

// Primary action bar pinned to the bottom of the screen, HubFit-style:
// content scrolls underneath, the button never moves. Rendered through
// a portal to <body> so no transformed/animated ancestor (screen
// entrances, glass cards) can become its containing block and drag it
// along with the scroll - position:sticky inside the page scroller
// did exactly that. Actions sit in a liquid-glass tray (Denis,
// 2026-12-16) so content melts under the blur; gradient scrim fades rows.
// pointer events pass through everywhere except the actions.
// `offset` lifts the bar above chrome that stays visible (client
// bottom nav). Callers add matching padding-bottom to their content
// so the last row can scroll clear of the bar.
export function FixedActionBar({ children, offset = "0px", maxWidth = 480, zIndex = 95, label = undefined }) {
  const bar = (
    <div
      data-fixed-action-bar="true"
      aria-label={label}
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: offset,
        zIndex,
        display: "flex",
        justifyContent: "center",
        padding: "20px 14px calc(12px + env(safe-area-inset-bottom, 0px))",
        background: "linear-gradient(to bottom, transparent, var(--page) 42%)",
        pointerEvents: "none",
      }}
    >
      <div
        data-action-tray="true"
        className="liquid-tray"
        style={{
          width: "100%",
          maxWidth,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          flexWrap: "wrap",
          pointerEvents: "auto",
          borderRadius: 32,
          padding: 6,
          boxSizing: "border-box",
        }}
      >
        {children}
      </div>
    </div>
  );
  // Server/test renders have no document; render inline there so the
  // action still exists in markup.
  if (typeof document === "undefined") return bar;
  return createPortal(bar, document.body);
}
