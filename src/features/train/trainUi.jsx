import { BRAND } from "../../theme/tokens.js";
import { TRAIN } from "./trainTheme.js";

// Train buttons (Denis, 2026-12-15): normal size, sized to their words,
// never full-width banners. Primary is bright teal with white text.
export function TrainPrimary({ children, onClick, disabled = false, style = {} }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: BRAND.sans,
        background: TRAIN.teal,
        color: "#FFFFFF",
        border: `1px solid ${TRAIN.teal}`,
        borderRadius: 999,
        padding: "11px 20px",
        minHeight: 44,
        fontWeight: 600,
        fontSize: 15,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        justifySelf: "start",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function TrainGhost({ children, onClick, disabled = false, style = {} }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        fontFamily: BRAND.sans,
        background: TRAIN.surface,
        color: TRAIN.ink,
        border: `1px solid ${TRAIN.lineStrong}`,
        borderRadius: 999,
        padding: "11px 18px",
        minHeight: 44,
        fontWeight: 600,
        fontSize: 15,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        justifySelf: "start",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// One number with a plain label under it, separated by a hairline -
// no card, no colour. Only ever fed real, computed values.
export function TrainStat({ value, label, light = false }) {
  return (
    <div style={{ padding: "14px 0", minWidth: 0, overflow: "hidden" }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", color: light ? "#FFFFFF" : TRAIN.ink, whiteSpace: "nowrap" }}>{value}</div>
      <div style={{ color: light ? "rgba(255,255,255,.82)" : TRAIN.muted, fontSize: 12.5, fontWeight: 500, marginTop: 2 }}>{label}</div>
    </div>
  );
}

// Minimal labelled input for Train screens (finish summary, coach note),
// so the white/black language holds in dark mode too. Same value/onChange
// contract as the shared Field component.
export function TrainField({ label, value, onChange, type = "text", textarea = false }) {
  const input = {
    width: "100%", minWidth: 0, boxSizing: "border-box",
    background: TRAIN.surface, border: `1px solid ${TRAIN.lineStrong}`,
    color: TRAIN.ink, borderRadius: 12, padding: "11px 12px",
    outline: "none", fontSize: 16, fontFamily: BRAND.sans,
  };
  return (
    <label style={{ display: "block" }}>
      <div style={{ fontFamily: BRAND.sans, fontSize: 12.5, color: TRAIN.muted, fontWeight: 600, marginBottom: 6 }}>{label}</div>
      {textarea
        ? <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ ...input, minHeight: 85, resize: "vertical" }} />
        : <input type={type} value={value || ""} onChange={(e) => onChange(e.target.value)} style={input} />}
    </label>
  );
}
