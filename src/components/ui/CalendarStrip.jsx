// Shared calendar, Home tab visual (Denis final, 2026-12-16):
// no card, no rings/squares. Weekday label above the number, all
// days same ink colour/weight (future days not grey). Today gets
// fancy in Denis's manner: a pale mint tall pill (dark: deep
// teal-grey), teal bold weekday, ink number, 5px teal dot, and a
// thick 4px teal bottom edge following the radius. Only other
// status mark: a very small 4px dot under the number: missed red,
// started amber, scheduled/done teal, rest no dot. A selected
// non-today day (Fuel viewing another day) gets a paler wash with
// no bottom edge, distinct from today. Same strip on Train week,
// Fuel Log and Fuel Plan; month grid uses CalendarDayNumber.
import { BRAND } from "../../theme/tokens.js";

export const DAY_STATE_LABEL = {
  missed: "missed",
  started: "started, needs resume",
  scheduled: "scheduled",
  done: "done",
  rest: "rest day",
};

export function dotColor(state, today = false) {
  if (today) return "var(--accent)";
  switch (state) {
    case "missed": return "var(--red)";
    case "started": return "color-mix(in srgb, var(--yellow) 92%, #B96A00)";
    case "scheduled":
    case "done": return "var(--accent)";
    default: return null; // rest: no dot
  }
}

function DayDot({ state, today = false }) {
  const c = dotColor(state, today);
  const size = today ? 5 : 4;
  return (
    <span aria-hidden="true" data-dot={c ? state : undefined}
      style={{ width: size, height: size, borderRadius: "50%", marginTop: today ? 6 : 4,
        background: c || "transparent", display: "block" }} />
  );
}

// Plain month-grid number: today the same pale pill + teal bottom
// edge, smaller; every current-month day same ink, 4px status dot
// under. Other-month fading is the caller's opacity.
export function CalendarDayNumber({ num, state = "rest", today = false }) {
  return (
    <span data-today={today || undefined} aria-hidden="true"
      style={{ minWidth: 38, boxSizing: "border-box", padding: "6px 0 7px", borderRadius: 14,
        display: "flex", flexDirection: "column", alignItems: "center", fontFamily: BRAND.sans,
        fontSize: 16, fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1.15,
        background: today ? "var(--today-bg)" : "transparent",
        borderBottom: today ? "3px solid var(--accent)" : "3px solid transparent",
        color: BRAND.text }}>
      {num}
      <DayDot state={state} today={today} />
    </span>
  );
}

// days: [{ key, name, num, state, label, disabled }]
// value: key/iso of the selected day (Fuel); todayISO marks today.
export function CalendarStrip({ days, value = null, todayISO = null, onSelect = null }) {
  return (
    <div data-testid="calendar-strip" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
      {days.map((d) => {
        const isToday = !!todayISO && d.key === todayISO;
        const selected = value != null && d.key === value;
        const stateLabel = DAY_STATE_LABEL[d.state] || d.state;
        const background = isToday
          ? "var(--today-bg)"
          : selected
            ? "color-mix(in srgb, var(--accent) 8%, transparent)"
            : "transparent";
        return (
          <button key={d.key} type="button" disabled={d.disabled}
            onClick={() => onSelect && onSelect(d)}
            aria-pressed={selected || undefined}
            aria-label={d.label || `${d.name} ${d.num}, ${stateLabel}${isToday ? ", today" : ""}`}
            data-today={isToday || undefined} data-selected={selected && !isToday ? true : undefined}
            style={{ padding: "10px 0 12px", minHeight: 56, minWidth: 0, borderRadius: 20, border: "none",
              borderBottom: isToday ? "4px solid var(--accent)" : "4px solid transparent",
              cursor: d.disabled ? "default" : "pointer", fontFamily: BRAND.sans, background,
              color: isToday ? "var(--accent)" : BRAND.muted,
              fontSize: 13, fontWeight: isToday ? 800 : 600, boxSizing: "border-box",
              display: "flex", flexDirection: "column", alignItems: "center" }}>
            {d.name}
            <div style={{ fontSize: isToday ? 20 : 19, fontWeight: 800, marginTop: 4, fontVariantNumeric: "tabular-nums",
              color: BRAND.text }}>
              {d.num}
            </div>
            <DayDot state={d.state} today={isToday} />
          </button>
        );
      })}
    </div>
  );
}
