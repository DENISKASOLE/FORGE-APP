export function modalBackdrop() {
  return { animation: "fx-scrim .2s ease both", position: "fixed", inset: 0, background: "var(--scrim)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 };
}
// Coach tablet phases 3-6: coach forms become a right-side panel on
// tablet/desktop (rail/sidebar), centred modal on phone exactly as before.
// Client app never calls these.
export function coachModalBackdrop(layout) {
  if (!layout || layout === "phone") return modalBackdrop();
  return { ...modalBackdrop(), alignItems: "stretch", justifyContent: "flex-end", padding: 0 };
}
export function coachPanelCard(layout, maxWidth = 560) {
  if (!layout || layout === "phone") return { width: "100%", maxWidth, maxHeight: "92dvh", overflow: "auto", boxSizing: "border-box" };
  return { width: `min(${maxWidth}px, 100vw)`, maxWidth, height: "100dvh", maxHeight: "100dvh", overflow: "auto", boxSizing: "border-box", borderRadius: "24px 0 0 24px" };
}
