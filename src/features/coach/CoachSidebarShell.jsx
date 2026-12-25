import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BRAND } from "../../theme/tokens.js";
import { NavIcon } from "../../components/ui/NavIcon.jsx";
import { CoachIcon } from "../../components/ui/CoachIcon.jsx";
import { useCoachLayout, useCoachDesktop } from "../../lib/browser.js";
import { COACH_NAV, COACH_SETTINGS_NAV, coachNavHome } from "./coachNav.js";
import {
  collapseStep, orientationForSize, readCoachMenuPrefs, withMode, writeCoachMenuPrefs,
} from "./coachMenuState.js";

// Coach shell (tablet, Denis 2026-12-22 menu collapse):
// phone <=600: no side nav, CoachBottomNav exactly as before.
// Above that the menu has three states, chosen by Denis and remembered
// per orientation: Full 208px labelled sidebar, Icons 72px rail, Hide
// 0px - the page goes full screen and reflows into the whole width,
// no rail space reserved. A transparent glass handle on the left edge
// brings the menu back. Client app never renders this shell.
export const COACH_RAIL_WIDTH = 72;
export const COACH_SIDEBAR_WIDTH = 208;
export const COACH_MENU_WIDTHS = { full: COACH_SIDEBAR_WIDTH, icons: COACH_RAIL_WIDTH, hidden: 0 };

function hrefFor(key) {
  if (key === "today") return "/coach";
  return `/coach/${key}`;
}
function iconFor(item, size = 18) {
  return item.icon === "gear" || item.icon === "home"
    ? <NavIcon name={item.icon} size={size} color="currentColor" />
    : <CoachIcon name={item.icon} size={size} color="currentColor" />;
}

function useCoachMenu() {
  const [orientation, setOrientation] = useState(() => (typeof window !== "undefined"
    ? orientationForSize(window.innerWidth, window.innerHeight) : "landscape"));
  const [prefs, setPrefs] = useState(() => readCoachMenuPrefs(
    typeof window !== "undefined" ? window.localStorage : null));
  useEffect(() => {
    const onResize = () => setOrientation(orientationForSize(window.innerWidth, window.innerHeight));
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);
  const setMode = useCallback((mode) => {
    setPrefs((prev) => {
      const next = withMode(prev, orientation, mode);
      writeCoachMenuPrefs(window.localStorage, next);
      return next;
    });
  }, [orientation]);
  const entry = prefs[orientation];
  return { orientation, mode: entry.mode, lastVisible: entry.lastVisible, setMode };
}

export function CoachSidebarShell({ children, clientsCount, reviewCount, coachName = "Denis", activeKey: activeKeyProp }) {
  const layout = useCoachLayout();
  const desktopWeb = useCoachDesktop();
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, lastVisible, setMode } = useCoachMenu();
  const touchRef = useRef(null);

  // Swipe in from the extreme left edge reveals the menu. Narrow strip
  // only, so content scrollers and browser back are not hijacked.
  useEffect(() => {
    if (mode !== "hidden" || layout === "phone") return undefined;
    let start = null;
    const onStart = (e) => {
      const t = e.touches?.[0];
      start = t && t.clientX <= 16 ? { x: t.clientX, y: t.clientY } : null;
    };
    const onEnd = (e) => {
      const t = e.changedTouches?.[0];
      if (start && t && t.clientX - start.x > 56 && Math.abs(t.clientY - start.y) < 48) {
        setMode(lastVisible);
      }
      start = null;
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
    };
  }, [mode, layout, lastVisible, setMode]);

  if (layout === "phone") return <>{children}</>;
  const rail = mode === "icons";
  const hidden = mode === "hidden";
  const seg = location.pathname.replace(/^\/coach\/?/, "").split("/")[0];
  // The page being shown wins over the URL: dashboard tab/screen can be
  // internal state, and the menu must light the current page (Clients
  // showed Today active, Denis 2026-12-26). URL is the fallback.
  const activeKey = coachNavHome(activeKeyProp || seg || "today");
  const orderedNav = desktopWeb
    ? ["today", "clients", "calendar", "review", "business", "resources"].map((k) => COACH_NAV.find((i) => i.key === k)).filter(Boolean)
    : COACH_NAV;
  const items = [...orderedNav, COACH_SETTINGS_NAV].map((item) => ({ ...item, name: item.label }));

  // Swipe left on the menu collapses one step: Full -> Icons -> Hide.
  const menuTouch = {
    onTouchStart: (e) => {
      const t = e.touches?.[0];
      touchRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (e) => {
      const t = e.changedTouches?.[0];
      const start = touchRef.current;
      touchRef.current = null;
      if (start && t && start.x - t.clientX > 56 && Math.abs(t.clientY - start.y) < 48) {
        setMode(collapseStep(mode));
      }
    },
  };

  const chevronBtn = {
    width: 36, height: 36, borderRadius: 999, display: "grid", placeItems: "center",
    border: `${BRAND.hairline} solid ${BRAND.line}`, background: "transparent",
    color: BRAND.muted, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 13,
    fontWeight: 700, lineHeight: 1, flexShrink: 0,
  };

  return (
    <div data-coach-menu={mode} style={{ display: "flex", minHeight: "100dvh", width: "100%" }}>
      <nav aria-label="Coach" aria-hidden={hidden || undefined} data-coach-shell-desktop={desktopWeb && !rail && !hidden ? "true" : undefined} data-coach-shell={mode} data-coach-layout={layout} {...menuTouch} style={{
        width: COACH_MENU_WIDTHS[mode], flexShrink: 0, position: "sticky", top: 0, alignSelf: "flex-start", height: "100dvh",
        overflowY: "auto", overflowX: "hidden", background: "color-mix(in srgb, var(--card) 55%, transparent)", backdropFilter: "blur(18px) saturate(1.5)", WebkitBackdropFilter: "blur(18px) saturate(1.5)",
        borderRight: hidden ? "none" : `${BRAND.hairline} solid ${BRAND.line}`,
        padding: hidden ? 0 : rail ? "16px 8px" : "18px 12px", display: "flex", flexDirection: "column", gap: 2, boxSizing: "border-box",
        scrollbarWidth: "none", visibility: hidden ? "hidden" : "visible",
        transition: hidden
          ? "width .24s cubic-bezier(.32,.72,0,1), padding .24s cubic-bezier(.32,.72,0,1), visibility 0s linear .24s"
          : "width .24s cubic-bezier(.32,.72,0,1), padding .24s cubic-bezier(.32,.72,0,1)",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: rail ? "center" : "space-between", gap: 8, padding: rail ? "2px 0 14px" : "2px 10px 14px" }}>
          <div style={{ textAlign: rail ? "center" : "left" }}>
            <div style={{ fontFamily: BRAND.display, fontSize: rail ? 20 : 22, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>{rail ? "F" : <>Forge <span style={{ fontSize: 9, letterSpacing: "0.14em", background: BRAND.card2, color: BRAND.muted, borderRadius: 6, padding: "3px 6px", verticalAlign: "middle" }}>COACH</span></>}</div>
            {!rail && !desktopWeb && <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 2 }}>Coach</div>}
          </div>
          {!rail && (
            <button type="button" aria-label="Collapse menu to icons" title="Icons" tabIndex={hidden ? -1 : undefined}
              onClick={() => setMode("icons")} style={chevronBtn}>‹‹</button>
          )}
        </div>
        {desktopWeb && !rail && (
          <button type="button" aria-label="Search clients" data-desktop-menu-search="true"
            onClick={() => document.querySelector("[data-desktop-search]")?.focus()}
            style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 40, margin: "2px 0 12px", padding: "0 12px", borderRadius: 12, border: `${BRAND.hairline} solid ${BRAND.line}`, background: "transparent", color: BRAND.dim, fontFamily: BRAND.sans, fontSize: 13, cursor: "pointer", boxSizing: "border-box" }}>
            <span aria-hidden="true">⌕</span><span style={{ flex: 1, textAlign: "left" }}>Search</span>
            <kbd style={{ fontFamily: BRAND.sans, fontSize: 10.5, fontWeight: 700, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 6, padding: "2px 6px" }}>⌘K</kbd>
          </button>
        )}
        {rail && (
          <button type="button" aria-label="Expand menu" title="Full menu" tabIndex={hidden ? -1 : undefined}
            onClick={() => setMode("full")} style={{ ...chevronBtn, alignSelf: "center", marginBottom: 8 }}>››</button>
        )}
        {items.map((item, i) => {
          const active = activeKey === item.key;
          const firstTool = i === COACH_NAV.length; // Settings below the line
          return (
            <div key={item.key} style={{ display: "contents" }}>
              {firstTool && (rail
                ? <div aria-hidden="true" style={{ borderTop: `${BRAND.hairline} solid ${BRAND.line}`, margin: "10px 6px" }} />
                : <div aria-hidden="true" style={{ borderTop: `${BRAND.hairline} solid ${BRAND.line}`, margin: "10px 10px" }} />)}
              <button
                onClick={() => navigate(hrefFor(item.key))}
                aria-label={item.name}
                aria-current={active ? "page" : undefined}
                title={rail ? item.name : undefined}
                tabIndex={hidden ? -1 : undefined}
                data-coach-nav-active={active ? "glass" : undefined}
                style={{
                  display: "flex", alignItems: "center", justifyContent: rail ? "center" : "flex-start", gap: 10,
                  width: "100%", minHeight: 44, textAlign: "left",
                  padding: rail ? "10px 0" : "10px 12px", borderRadius: 999, cursor: "pointer",
                  // Denis 2026-12-22: selected menu bubble is transparent
                  // glass, content/icons visible through it, never an
                  // opaque bubble covering the menu.
                  background: active ? "color-mix(in srgb, var(--accent) 14%, transparent)" : "transparent",
                  backdropFilter: active ? "blur(12px) saturate(1.5)" : undefined,
                  WebkitBackdropFilter: active ? "blur(12px) saturate(1.5)" : undefined,
                  border: `1px solid ${active ? "color-mix(in srgb, var(--accent) 45%, transparent)" : "transparent"}`,
                  color: active ? BRAND.text : BRAND.muted,
                  fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: active ? 700 : 600,
                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box",
                }}
              >
                <span style={{ display: "grid", placeItems: "center", width: 18, height: 18, flexShrink: 0, color: active ? "var(--accent)" : BRAND.dim }}>{iconFor(item)}</span>
                {!rail && <span style={{ flex: 1 }}>{item.name}</span>}
                {!rail && desktopWeb && item.key === "clients" && clientsCount != null && <span style={{ fontSize: 11, fontWeight: 700, background: "color-mix(in srgb, var(--accent) 16%, transparent)", borderRadius: 999, padding: "2px 8px" }}>{clientsCount}</span>}
                {!rail && desktopWeb && item.key === "review" && reviewCount > 0 && <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: "#2563EB" }} /><span style={{ fontSize: 11, fontWeight: 700, background: "color-mix(in srgb, var(--accent) 16%, transparent)", borderRadius: 999, padding: "2px 8px" }}>{reviewCount}</span></span>}
              </button>
            </div>
          );
        })}
        {desktopWeb && !rail && (
          <div data-desktop-menu-extra="true" style={{ marginTop: 18, display: "grid", gap: 2 }}>
            <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", padding: "0 12px 6px" }}>Your programs</div>
            {[["Strength", "templates"], ["Hybrid", "templates"], ["Small Group", "buddypairs"]].map(([name, key]) => (
              <button key={name} type="button" onClick={() => navigate(`/coach/${key}`)}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 40, padding: "8px 12px", borderRadius: 999, border: "none", background: "transparent", color: BRAND.muted, fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 600, cursor: "pointer", textAlign: "left", boxSizing: "border-box" }}>
                <span aria-hidden="true" style={{ color: BRAND.dim }}>◇</span>{name}
              </button>
            ))}
            <div style={{ margin: "14px 2px 4px", padding: 14, borderRadius: 16, border: `${BRAND.hairline} solid ${BRAND.line}` }}>
              <div style={{ fontFamily: BRAND.display, fontSize: 14, fontWeight: 700, color: BRAND.text }}>Weekly template</div>
              <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 3 }}>Plan next week in bulk</div>
              <button type="button" onClick={() => navigate("/coach/templates")}
                style={{ background: "none", border: "none", padding: 0, marginTop: 10, color: BRAND.accent, fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                Open template →
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 10px 2px" }}>
              <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: "50%", background: BRAND.card2, color: BRAND.muted, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 800 }}>{coachName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: BRAND.text }}>{coachName}</span>
                <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5 }}>Head Coach</span>
              </span>
              <span aria-hidden="true" style={{ color: BRAND.dim }}>···</span>
            </div>
          </div>
        )}
        <div style={{ marginTop: "auto", paddingTop: 14 }}>
          {rail ? (
            <button type="button" aria-label="Hide menu, full screen" title="Hide menu" tabIndex={hidden ? -1 : undefined}
              onClick={() => setMode("hidden")}
              style={{
                width: "100%", minHeight: 44, borderRadius: 999, cursor: "pointer",
                border: `${BRAND.hairline} solid ${BRAND.line}`, background: "transparent",
                color: BRAND.muted, fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1,
              }}>
              <span aria-hidden="true" style={{ fontSize: 13, lineHeight: 1 }}>‹</span>
              Hide
            </button>
          ) : (
            <div role="radiogroup" aria-label="Menu size" style={{
              display: "flex", gap: 2, padding: 2, borderRadius: 999,
              border: `${BRAND.hairline} solid ${BRAND.line}`,
              background: "color-mix(in srgb, var(--card) 55%, transparent)",
            }}>
              {[["full", "Full"], ["icons", "Icons"], ["hidden", "Hide"]].map(([value, label]) => {
                const selected = mode === value;
                return (
                  <button key={value} type="button" role="radio" aria-checked={selected}
                    aria-label={value === "hidden" ? "Hide menu, full screen" : `${label} menu`}
                    tabIndex={hidden ? -1 : undefined}
                    onClick={() => setMode(value)}
                    style={{
                      flex: 1, minHeight: 36, borderRadius: 999, border: "none", cursor: "pointer",
                      background: selected ? "var(--btn-bg)" : "transparent",
                      color: selected ? "var(--btn-ink)" : BRAND.muted,
                      fontFamily: BRAND.sans, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap",
                    }}>
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>
      <div style={{ flex: 1, minWidth: 0, width: "100%" }}>{children}</div>
      {hidden && (
        <button type="button" aria-label="Show menu" title="Show menu" className="coach-menu-handle"
          onClick={() => setMode(lastVisible)}
          style={{
            position: "fixed", left: 0, top: "50%", transform: "translateY(-50%)", zIndex: 90,
            width: 48, height: 144, padding: 0, border: "none", background: "transparent",
            cursor: "pointer", display: "flex", alignItems: "center",
          }}>
          <span aria-hidden="true" style={{
            width: 30, height: 132, borderRadius: "0 16px 16px 0",
            background: "color-mix(in srgb, var(--card) 55%, transparent)",
            backdropFilter: "blur(18px) saturate(1.5)", WebkitBackdropFilter: "blur(18px) saturate(1.5)",
            border: `${BRAND.hairline} solid ${BRAND.line}`, borderLeft: "none",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8,
            color: BRAND.text, fontFamily: BRAND.sans,
          }}>
            <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1 }}>›</span>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[0, 1, 2].map((d) => (
                <span key={d} style={{ width: 4, height: 4, borderRadius: 999, background: BRAND.dim }} />
              ))}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
