// Shared screen building blocks so Home, Train, Fuel and Progress look
// and feel the same: page header, pill switches, the Home-style day strip
// and the flat card. Colour rule (Denis, Dec 2026): the pale sand hero
// surface is the centre of hero cards; the theme accent stays restrained
// and green/blue appear only for active or positive states.
import { BRAND } from "../../theme/tokens.js";
import { screenLabel } from "./screenStyles.js";


export function PageHeader({ kicker, title, sub, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 10 }}>
      <div style={{ minWidth: 0 }}>
        {kicker && <div style={screenLabel}>{kicker}</div>}
        <div style={{ fontFamily: BRAND.display, fontSize: 34, fontWeight: 700, letterSpacing: "-0.04em", color: BRAND.text, margin: "6px 0 4px", lineHeight: 1.05 }}>{title}</div>
        {sub && <div style={{ fontSize: 14, color: BRAND.muted, lineHeight: 1.5 }}>{sub}</div>}
      </div>
      {right}
    </div>
  );
}

// Pill switches, same as Progress' Trends / Photos / Check-in row.
export function PillSwitch({ items, value, onChange, style, outlined = [] }) {
  return (
    <div style={{ display: "flex", gap: 6, overflowX: "auto", minWidth: 0, paddingBottom: 2, ...style }}>
      {items.map(([k, label, extra]) => {
        const on = k === value || outlined.includes(k);
        const solid = k === value;
        return (
          <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={on} ref={extra?.ref}
            style={{ flexShrink: 0, fontFamily: BRAND.sans, fontSize: 13, fontWeight: 600, letterSpacing: "-0.01em", whiteSpace: "nowrap", padding: "10px 16px", borderRadius: 999, cursor: "pointer",
              color: solid ? BRAND.btnInk : on ? BRAND.active : BRAND.muted, background: solid ? BRAND.btnBg : on ? BRAND.hero : BRAND.card2, border: `1px solid ${on && !solid ? BRAND.lineStrong : "transparent"}` }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

// Home-style day strip: Mon..Sun, the selected day in an ink box, an
// optional status dot under each day.
export function DayStrip({ days, value, onSelect, todayISO }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
      {days.map((d) => {
        const on = d.iso === value;
        const future = d.iso > todayISO;
        return (
          <button key={d.iso} type="button" onClick={() => onSelect && onSelect(d)} aria-pressed={on} aria-label={d.label || d.iso}
            style={{ padding: "8px 0 7px", borderRadius: 14, border: "none", cursor: onSelect ? "pointer" : "default", fontFamily: "inherit", background: on ? BRAND.btnBg : "transparent", color: on ? BRAND.btnInk : BRAND.muted, opacity: future && !on ? 0.5 : 1, fontSize: 12, fontWeight: 600 }}>
            {d.name}
            <div className="tnum" style={{ fontFamily: BRAND.display, fontSize: 16, fontWeight: 700, letterSpacing: "-0.03em", marginTop: 4, color: on ? BRAND.btnInk : BRAND.text }}>{d.num}</div>
            <div style={{ width: 6, height: 6, borderRadius: 9, margin: "5px auto 0", background: d.dot ? (on ? BRAND.btnInk : d.dot) : "transparent" }} />
          </button>
        );
      })}
    </div>
  );
}
