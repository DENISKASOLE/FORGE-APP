import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";
import { T } from "../../theme/tokens.js";
import { CloseButton } from "./BubbleButton.jsx";
import { useCoachLayout } from "../../lib/browser.js";

// Client bottom nav / Progress dock footprint: sheets opened from the
// client app sit above it instead of sliding under it.
export const SHEET_ABOVE_DOCK = "calc(92px + env(safe-area-inset-bottom, 0px))";

// Bottom sheet. Portal to <body>: the client shell wraps every tab in
// an entrance animation (fx-fade/fx-push), and a transformed ancestor
// becomes the containing block for position:fixed - the scrim then
// spans the whole tall page instead of the viewport, so the sheet
// anchored to the bottom of the page content and Denis had to scroll
// down through a blank dark screen to reach the Habits loggers
// (2026-12-16). Same fix as FixedActionBar.
// `bottomOffset` lifts the sheet above chrome that stays visible
// (client dock); the sheet hugs its content and caps at the space
// left above that chrome, title/numbers/Save visible on open.
export function Sheet({ title, onClose, children, maxWidth = 520, bottomOffset = "0px", sidePanel = false }) {
  // Coach opt-in only: tablet/desktop forms slide in as a right panel.
  // Default (every client sheet) is the bottom sheet, unchanged.
  const coachLayout = useCoachLayout();
  const panel = sidePanel && coachLayout !== "phone";
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector("button, input, select, textarea, [tabindex]")?.focus?.();
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [onClose]);
  const sheet = (
    <div
      onClick={onClose}
      className="fx-scrim"
      data-sheet-scrim="true"
      style={{
        position: "fixed", inset: 0, background: "var(--scrim)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", zIndex: 1000,
        display: "flex", alignItems: panel ? "stretch" : "flex-end", justifyContent: panel ? "flex-end" : "center",
        boxSizing: "border-box",
        padding: panel ? 0 : `calc(12px + env(safe-area-inset-top, 0px)) 0 ${bottomOffset}`,
      }}
    >
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title || "Sheet"}
        onClick={(e) => e.stopPropagation()}
        className="glass fx-sheet liquid-sheet-edge"
        data-sheet="true"
        data-sheet-panel={panel ? "side" : "bottom"}
        style={{
          width: panel ? `min(${maxWidth}px, 100vw)` : "100%", maxWidth, height: panel ? "100%" : undefined, maxHeight: "100%", overflow: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch",
          borderBottom: "none",
          borderRadius: panel ? "var(--radius-hero) 0 0 var(--radius-hero)" : "var(--radius-hero) var(--radius-hero) 0 0",
          padding: panel ? "10px 18px calc(18px + env(safe-area-inset-bottom, 0px))" : bottomOffset === "0px" ? "10px 18px calc(18px + env(safe-area-inset-bottom, 0px))" : "10px 18px 18px",
          // Overrides .glass's translucent fill. A sheet is a form, not a
          // floating card - the page showing through it was making every
          // label and placeholder compete with whatever was behind it.
          background: "var(--sheet)",
        }}
      >
        <div style={{ position: "sticky", top: -10, zIndex: 2, background: "var(--sheet)", padding: "10px 18px 0", margin: "-10px -18px 0" }}>
        {!panel && <div style={{ width: 36, height: 4, borderRadius: 999, background: T.lineStrong, margin: "4px auto 14px" }} />}
        {title && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h2 style={{ fontFamily: "var(--display)", fontSize: 19, margin: 0, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--ink)" }}>{title}</h2>
            <CloseButton onClick={onClose} />
          </div>
        )}
        </div>
        {children}
      </div>
    </div>
  );
  // Server/test renders have no document; render inline there so the
  // sheet still exists in markup.
  if (typeof document === "undefined") return sheet;
  return createPortal(sheet, document.body);
}
