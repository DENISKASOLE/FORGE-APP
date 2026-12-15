import { T } from "../../theme/tokens.js";

export function Sheet({ title, onClose, children, maxWidth = 520 }) {
  return (
    <div
      onClick={onClose}
      className="fx-scrim"
      style={{
        position: "fixed", inset: 0, background: "var(--scrim)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", zIndex: 1000,
        display: "flex", alignItems: "flex-end", justifyContent: "center",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass fx-sheet"
        style={{
          width: "100%", maxWidth, maxHeight: "88dvh", overflow: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch",
          borderBottom: "none",
          borderRadius: "var(--radius-hero) var(--radius-hero) 0 0", padding: "10px 18px calc(24px + env(safe-area-inset-bottom))",
          // Overrides .glass's translucent fill. A sheet is a form, not a
          // floating card - the page showing through it was making every
          // label and placeholder compete with whatever was behind it.
          background: "var(--sheet)",
        }}
      >
        <div style={{ position: "sticky", top: -10, zIndex: 2, background: "var(--sheet)", padding: "10px 18px 0", margin: "-10px -18px 0" }}>
        <div style={{ width: 36, height: 4, borderRadius: 999, background: T.lineStrong, margin: "4px auto 14px" }} />
        {title && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ fontFamily: "var(--display)", fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--ink)" }}>{title}</div>
            <button type="button" onClick={onClose} aria-label="Close" style={{ background: T.card2, border: "none", borderRadius: "50%", width: 30, height: 30, color: T.muted, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: 0, display: "grid", placeItems: "center", flexShrink: 0 }}>X</button>
          </div>
        )}
        </div>
        {children}
      </div>
    </div>
  );
}
