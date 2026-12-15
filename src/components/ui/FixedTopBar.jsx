import { createPortal } from "react-dom";
import { useIsMobile } from "../../lib/browser.js";

// Header bar pinned to the top of the screen, the mirror of
// FixedActionBar: content scrolls underneath, Back/Exit never moves.
// Rendered through a portal to <body> because position:sticky inside
// the page cannot be trusted here - the training screens are CSS
// grids, so a sticky header is trapped in its own grid row (only as
// tall as the header itself) and scrolls straight off-screen, which
// is exactly what live verification caught on the workout preview.
// The bar is solid page colour (light and dark via --page) so rows
// disappear cleanly under it, and it pads for the safe area. Inner
// width/padding mirror the client shell's <main> (430px/10px on
// phones, 760px/16px above) so the header lines up with the cards.
// Callers add matching padding-top to their content so the first row
// starts below the bar instead of underneath it.
export function FixedTopBar({ children, zIndex = 90, label = undefined }) {
  const isMobile = useIsMobile(520);
  const bar = (
    <div
      data-fixed-top-bar="true"
      aria-label={label}
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        top: 0,
        zIndex,
        background: "var(--page)",
        borderBottom: "1px solid var(--line)",
        fontFamily: "var(--sans)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: isMobile ? 430 : 760,
          margin: "0 auto",
          boxSizing: "border-box",
          padding: isMobile
            ? "calc(4px + env(safe-area-inset-top, 0px)) 10px 10px"
            : "calc(6px + env(safe-area-inset-top, 0px)) 16px 10px",
        }}
      >
        {children}
      </div>
    </div>
  );
  // Server/test renders have no document; render inline there so the
  // header still exists in markup.
  if (typeof document === "undefined") return bar;
  return createPortal(bar, document.body);
}
