import { useLocation, useNavigate } from "react-router-dom";
import { BRAND } from "../../theme/tokens.js";
import { NavIcon } from "../../components/ui/NavIcon.jsx";
import { CoachIcon } from "../../components/ui/CoachIcon.jsx";
import { useCoachLayout } from "../../lib/browser.js";
import { COACH_NAV, TOOLS } from "./coachNav.js";

// Coach shell ladder (tablet phases 1-2, approved mockups):
// phone <=600: no side nav, CoachBottomNav exactly as before.
// 601-1023 (tablet portrait): 72px icon rail.
// >=1024 (tablet landscape / desktop): 208px labelled sidebar.
// Client app never renders this shell.
export const COACH_RAIL_WIDTH = 72;
export const COACH_SIDEBAR_WIDTH = 208;

function hrefFor(key) {
  if (key === "home") return "/coach";
  if (key === "clients") return "/coach/clients";
  return `/coach/${key}`;
}
function iconFor(item, size = 18) {
  return item.icon === "gear" || item.icon === "home"
    ? <NavIcon name={item.icon} size={size} color="currentColor" />
    : <CoachIcon name={item.icon} size={size} color="currentColor" />;
}

export function CoachSidebarShell({ children }) {
  const layout = useCoachLayout();
  const location = useLocation();
  const navigate = useNavigate();
  if (layout === "phone") return <>{children}</>;
  const rail = layout === "rail";
  const seg = location.pathname.replace(/^\/coach\/?/, "").split("/")[0];
  const activeKey = seg || "home";
  const items = [
    ...COACH_NAV.filter((item) => item.key !== "tools").map((item) => ({ ...item, name: item.label })),
    ...TOOLS,
  ];
  return (
    <div style={{ display: "flex", minHeight: "100dvh", width: "100%" }}>
      <nav aria-label="Coach" data-coach-shell={layout} style={{
        width: rail ? COACH_RAIL_WIDTH : COACH_SIDEBAR_WIDTH, flexShrink: 0, position: "sticky", top: 0, alignSelf: "flex-start", height: "100dvh",
        overflowY: "auto", overflowX: "hidden", background: BRAND.card, borderRight: `${BRAND.hairline} solid ${BRAND.line}`,
        padding: rail ? "16px 8px" : "18px 12px", display: "flex", flexDirection: "column", gap: 2, boxSizing: "border-box",
        scrollbarWidth: "none",
      }}>
        <div style={{ padding: rail ? "2px 0 14px" : "2px 10px 14px", textAlign: rail ? "center" : "left" }}>
          <div style={{ fontFamily: BRAND.display, fontSize: rail ? 20 : 19, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>{rail ? "F" : "Forge"}</div>
          {!rail && <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 2 }}>Coach</div>}
        </div>
        {items.map((item, i) => {
          const active = activeKey === item.key;
          const firstTool = i === COACH_NAV.length - 1;
          return (
            <div key={item.key} style={{ display: "contents" }}>
              {firstTool && (rail
                ? <div aria-hidden="true" style={{ borderTop: `${BRAND.hairline} solid ${BRAND.line}`, margin: "10px 6px" }} />
                : <div style={{ marginTop: 16, padding: "0 10px 6px", fontSize: 11.5, fontWeight: 700, color: BRAND.dim }}>Tools</div>)}
              <button
                onClick={() => navigate(hrefFor(item.key))}
                aria-label={item.name}
                aria-current={active ? "page" : undefined}
                title={rail ? item.name : undefined}
                className={active ? "liquid-teal" : undefined}
                style={{
                  display: "flex", alignItems: "center", justifyContent: rail ? "center" : "flex-start", gap: 10,
                  width: "100%", minHeight: 44, textAlign: "left",
                  padding: rail ? "10px 0" : "10px 12px", borderRadius: 999, cursor: "pointer",
                  background: "transparent", border: "1px solid transparent",
                  color: active ? "#fff" : BRAND.muted,
                  fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: active ? 700 : 600,
                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box",
                }}
              >
                <span style={{ display: "grid", placeItems: "center", width: 18, height: 18, flexShrink: 0, color: active ? "#fff" : BRAND.dim }}>{iconFor(item)}</span>
                {!rail && item.name}
              </button>
            </div>
          );
        })}
      </nav>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}
