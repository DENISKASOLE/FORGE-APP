import { BRAND } from "../../theme/tokens.js";
import { NavIcon } from "./NavIcon.jsx";
import { CoachIcon } from "./CoachIcon.jsx";

// Shared grouped-list pattern for coach Settings and client Me, so both
// screens read the same way: profile header, labelled groups of rows
// (icon, title, subtitle, value/chevron), separated log out.

export function SettingsTitle({ children }) {
  return (
    <div style={{ fontFamily: BRAND.display, fontSize: 27, fontWeight: 600, letterSpacing: "-0.02em", color: BRAND.text }}>
      {children}
    </div>
  );
}

// Client card variant (Denis, 2026-12-16): `goal` shows one goal only,
// green bold "Goal:" then the goal in grey; `badge` (ONLINE /
// IN-PERSON) sits small-caps green in the top-right corner.
export function SettingsProfileHeader({ avatar, name, lines = [], goal, badge, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        fontFamily: BRAND.sans, textAlign: "left", cursor: onClick ? "pointer" : "default",
        background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`,
        borderRadius: 20, padding: 15, display: "flex", alignItems: "center", gap: 13, width: "100%",
        position: "relative",
      }}
    >
      {badge && (
        <span style={{ position: "absolute", top: 13, right: 15, color: BRAND.green, fontSize: 11, fontWeight: 800, letterSpacing: "0.08em" }}>{badge}</span>
      )}
      {avatar}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: 16, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingRight: badge ? 76 : 0 }}>{name}</span>
        {goal && (
          <span style={{ display: "block", fontSize: 12, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <span style={{ color: BRAND.green, fontWeight: 800 }}>Goal:</span>{" "}
            <span style={{ color: BRAND.muted, fontWeight: 500 }}>{goal}</span>
          </span>
        )}
        {lines.filter(Boolean).map((line) => (
          <span key={line} style={{ display: "block", color: BRAND.muted, fontSize: 12, fontWeight: 500, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{line}</span>
        ))}
      </span>
      {onClick && <span style={{ color: BRAND.dim, fontSize: 20, lineHeight: 1, flexShrink: 0, marginTop: badge ? 22 : 0 }}>›</span>}
    </button>
  );
}

export function SettingsGroup({ label, children }) {
  return (
    <div>
      {label && (
        <div style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: BRAND.dim, margin: "4px 4px 7px" }}>
          {label}
        </div>
      )}
      <div style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 18, overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

// icon: NavIcon name; coachIcon: CoachIcon name. right: custom node
// (e.g. ThemeToggle). chevron defaults on when the row is tappable.
export function SettingsRow({ icon, coachIcon, color = BRAND.gold, title, sub, value, right, onClick, last = false, danger = false }) {
  const tappable = Boolean(onClick);
  return (
    <div
      onClick={onClick}
      role={tappable ? "button" : undefined}
      style={{
        display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
        borderBottom: last ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
        cursor: tappable ? "pointer" : "default",
      }}
    >
      {(icon || coachIcon) && (
        <span style={{
          width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: "grid", placeItems: "center",
          background: `color-mix(in srgb, ${color} 16%, transparent)`,
        }}>
          {coachIcon
            ? <CoachIcon name={coachIcon} size={18} color={color} />
            : <NavIcon name={icon} size={18} color={color} />}
        </span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontFamily: BRAND.sans, fontSize: 14, fontWeight: 600, color: danger ? BRAND.red : BRAND.text }}>{title}</span>
        {sub && <span style={{ display: "block", fontFamily: BRAND.sans, fontSize: 11.5, fontWeight: 500, color: BRAND.muted, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</span>}
      </span>
      {value != null && (
        <span style={{ fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 600, color: BRAND.muted, flexShrink: 0 }}>{value}</span>
      )}
      {right}
      {tappable && !right && <span style={{ color: BRAND.dim, fontSize: 17, lineHeight: 1, flexShrink: 0 }}>›</span>}
    </div>
  );
}

export function SettingsLogout({ onClick, busy = false }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      style={{
        width: "100%", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`,
        borderRadius: 16, padding: 14, color: BRAND.red, fontFamily: BRAND.sans,
        fontWeight: 700, fontSize: 14, cursor: busy ? "not-allowed" : "pointer",
      }}
    >
      {busy ? "Logging out..." : "Log out"}
    </button>
  );
}
