// Shared calendar, Home tab visual (Denis final, 2026-12-16):
// no card, no rings/squares. Weekday label above the number.
// Denis, 2026-12-21: non-selected days a little darker/bolder so
// they read clearly, past days still strongest, future a step
// lighter, today/selected unchanged. Today gets
// fancy in Denis's manner: a pale mint tall pill (dark: deep
// teal-grey), teal bold weekday, ink number, 5px teal dot, and a
// thick 4px teal bottom edge following the radius. Status mark
// under the number (Denis, 2026-12-21): very very small green
// tick done, very small red X missed, small teal dot scheduled,
// amber dot started, rest nothing. A selected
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
  switch (state) {
    case "started": return "color-mix(in srgb, var(--yellow) 92%, #B96A00)";
    case "scheduled": return "var(--accent)";
    default: return today && state !== "done" && state !== "missed" ? "var(--accent)" : null;
  }
}

// Tiny status mark under the date, fixed 10px slot so rows never
// jump: 9px green tick done, 8px red X missed, 4px dot scheduled
// (teal) / started (amber), rest empty. Never a big icon.
export function CalendarDayMark({ state = "rest", today = false, onDark = false }) {
  const slot = { height: 10, marginTop: 3, display: "flex", alignItems: "center", justifyContent: "center" };
  if (state === "done") return (
    <span aria-hidden="true" data-mark="done" style={slot}>
      <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
        <path d="M1.5 5.5 4 8 8.5 2" stroke={onDark ? "var(--btn-ink)" : "var(--green)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
  if (state === "missed") return (
    <span aria-hidden="true" data-mark="missed" style={slot}>
      <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
        <path d="M2 2 8 8M8 2 2 8" stroke={onDark ? "#FFB4A8" : "var(--red)"} strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
  const c = dotColor(state, today);
  return (
    <span aria-hidden="true" data-mark={c ? (state === "rest" ? "scheduled" : state) : undefined} style={slot}>
      {c && <span style={{ width: 4, height: 4, borderRadius: "50%", background: c, display: "block" }} />}
    </span>
  );
}

// Plain month-grid number: today the same pale pill + teal bottom
// edge, smaller; every current-month day same ink, tiny status mark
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
      <CalendarDayMark state={state} today={today} />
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
        const past = !!todayISO && d.key < todayISO;
        const future = !!todayISO && d.key > todayISO;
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
              color: isToday ? "var(--accent)" : past || selected ? "color-mix(in srgb, var(--ink) 78%, transparent)" : "color-mix(in srgb, var(--ink) 62%, transparent)",
              fontSize: 13, fontWeight: isToday ? 800 : past || selected ? 700 : 650, boxSizing: "border-box",
              display: "flex", flexDirection: "column", alignItems: "center" }}>
            {d.name}
            <div style={{ fontSize: isToday ? 20 : 19, fontWeight: future && !selected ? 750 : 800, marginTop: 4, fontVariantNumeric: "tabular-nums",
              color: future && !selected ? "color-mix(in srgb, var(--ink) 72%, transparent)" : BRAND.text }}>
              {d.num}
            </div>
            <CalendarDayMark state={d.state} today={isToday} />
          </button>
        );
      })}
    </div>
  );
}
