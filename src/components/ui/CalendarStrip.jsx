// Shared calendar rings (Denis, 2026-12-16): the Train week strip
// design kept, coloured rings added, same strip everywhere a client
// calendar lives (Train, Fuel Log, Fuel Plan). No words or legend
// under the days - the ring is the whole message, tapping the day
// shows the detail below.
//   missed    soft red ring
//   started   amber ring (started, needs resume / partly logged)
//   scheduled teal full ring, no tick (done keeps the same ring)
//   done      teal full ring, no tick
//   rest      grey DOTTED ring (nothing scheduled)
// Today is marked only by the selected capsule box; the ring inside
// still shows today's own state. Colours are soft, Fuel-style, and
// read through theme tokens so light and dark both work.
import { BRAND } from "../../theme/tokens.js";

export const RING_STATE_LABEL = {
  missed: "missed",
  started: "started, needs resume",
  scheduled: "scheduled",
  done: "done",
  rest: "rest day",
};

export function ringBorder(state) {
  switch (state) {
    case "missed": return "2px solid color-mix(in srgb, var(--red) 62%, transparent)";
    case "started": return "2px solid color-mix(in srgb, var(--yellow) 85%, transparent)";
    case "scheduled":
    case "done": return "2px solid var(--accent)";
    case "rest":
    default: return "2px dashed var(--ink-3)";
  }
}

export function DayRing({ num, state = "rest", size = 40 }) {
  return (
    <span data-ring-state={state} aria-hidden="true"
      style={{ width: size, height: size, borderRadius: "50%", border: ringBorder(state), boxSizing: "border-box", display: "grid", placeItems: "center", fontFamily: BRAND.display, fontSize: 16, fontWeight: 700, color: state === "rest" ? "var(--ink-3)" : "var(--ink)", fontVariantNumeric: "tabular-nums", background: "transparent" }}>
      {num}
    </span>
  );
}

// days: [{ key, name, num, state, label, disabled }]
// value: key/iso of the selected day (Fuel); todayISO marks today.
// The capsule wraps today, or the selected day when one is selected
// and it is not today (Fuel Log/Plan viewing another day).
export function CalendarStrip({ days, value = null, todayISO = null, onSelect = null }) {
  return (
    <div data-testid="calendar-strip" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 2 }}>
      {days.map((d) => {
        const isToday = todayISO && d.key === todayISO;
        const selected = value != null && d.key === value;
        const capsule = isToday || selected;
        const stateLabel = RING_STATE_LABEL[d.state] || d.state;
        return (
          <button key={d.key} type="button" disabled={d.disabled}
            onClick={() => onSelect && onSelect(d)}
            aria-pressed={selected || undefined}
            aria-label={d.label || `${d.name} ${d.num}, ${stateLabel}${isToday ? ", today" : ""}`}
            style={{ minHeight: 64, minWidth: 0, padding: "7px 1px 8px", border: "none", borderRadius: 16, cursor: d.disabled ? "default" : "pointer", fontFamily: BRAND.sans, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, boxSizing: "border-box",
              background: capsule ? "color-mix(in srgb, var(--accent) 9%, transparent)" : "transparent",
              boxShadow: capsule ? "inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent)" : "none" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: isToday ? "var(--accent)" : "var(--ink-3)" }}>{d.name}</span>
            <DayRing num={d.num} state={d.state} />
          </button>
        );
      })}
    </div>
  );
}
