import { BRAND } from "../../theme/tokens.js";
import { MAIN_TAB_TITLE_HEIGHT } from "./mainTabTitle.js";

// Unified main-tab title (Denis, 2026-12-16): Today / Train /
// Nutrition / Progress / Settings all read the same way - one word,
// Sora, same size, left - and the title STAYS at the top while the
// screen scrolls under it. The backing is a page-colour gradient
// (glass blur behind it) so content melts under the title instead of
// colliding with it. Subtitles and submenus live OUTSIDE this bar:
// subtitles scroll away under it, submenus stick below it at
// MAIN_TAB_TITLE_HEIGHT (ProgressMenu, Fuel Log|Plan).
//
// Sticky only travels if the parent spans the full content height, so
// every main-tab root is a flex column, never a grid (a grid row traps
// the sticky element inside its own row).

export function MainTabTitle({ title, left, center, right }) {
  return (
    <div
      data-main-tab-title={title}
      style={{
        position: "sticky",
        top: "env(safe-area-inset-top, 0px)",
        zIndex: 70,
        height: MAIN_TAB_TITLE_HEIGHT,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 2px 10px",
        margin: "0 -2px",
        background: "linear-gradient(to bottom, var(--page) 86%, transparent)",
        backdropFilter: "blur(14px) saturate(1.4)",
        WebkitBackdropFilter: "blur(14px) saturate(1.4)",
        maskImage: "linear-gradient(to bottom, black 86%, transparent)",
        WebkitMaskImage: "linear-gradient(to bottom, black 86%, transparent)",
      }}
    >
      {left || null}
      <h1 style={{ margin: 0, fontFamily: BRAND.display, fontSize: 33, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.05, color: BRAND.text, whiteSpace: "nowrap" }}>
        {title}
      </h1>
      {center ? <div style={{ flex: 1, minWidth: 0 }}>{center}</div> : <div style={{ flex: 1 }} />}
      {right || null}
    </div>
  );
}

