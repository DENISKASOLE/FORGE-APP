// Shared calendar squares (Denis chose design 7, 2026-12-16):
// filled rounded squares like a heatmap, same strip everywhere a
// client calendar lives (Train week/month, Fuel Log, Fuel Plan).
//   missed    red fill, white number
//   started   amber fill, white number (needs resume/partly logged)
//   scheduled pale teal fill, dark teal number (coming up)
//   done      solid teal fill, white number
//   rest      pale sand fill, grey number (nothing scheduled)
// Today: dark teal square with a pale halo and a bold teal "Today"
// label under it instead of the weekday. A today that is missed,
// started or rest keeps its own fill so the state is not hidden;
// the halo and label still mark it as today. A selected non-today
// day (Fuel viewing another day) gets a neutral outline, distinct
// from today's halo. Colours read through theme tokens so the
// charcoal dark card works too.
import { BRAND } from "../../theme/tokens.js";

export const DAY_STATE_LABEL = {
  missed: "missed",
  started: "started, needs resume",
  scheduled: "scheduled",
  done: "done",
  rest: "rest day",
};

export function squareFill(state, { today = false } = {}) {
  if (today && (state === "scheduled" || state === "done")) {
    return { background: "var(--accent-deep)", color: "#FFFFFF" };
  }
  switch (state) {
    case "missed": return { background: "var(--red)", color: "#FFFFFF" };
    case "started": return { background: "color-mix(in srgb, var(--yellow) 92%, #B96A00)", color: "#FFFFFF" };
    case "done": return { background: "var(--accent)", color: "#FFFFFF" };
    case "scheduled": return {
      background: "color-mix(in srgb, var(--accent) 24%, var(--card))",
      color: "color-mix(in srgb, var(--accent) 72%, var(--ink))",
    };
    case "rest":
    default: return { background: "var(--chip)", color: "var(--ink-3)" };
  }
}

export function DaySquare({ num, state = "rest", size = null, today = false, selected = false }) {
  const fill = squareFill(state, { today });
  const shadow = today
    ? "0 0 0 3px color-mix(in srgb, var(--accent) 32%, transparent)"
    : selected
      ? "0 0 0 2px var(--card), 0 0 0 4px var(--ink-2)"
      : "none";
  return (
    <span data-day-state={state} data-today={today || undefined} data-selected={selected || undefined} aria-hidden="true"
      style={{ width: size ?? "100%", maxWidth: size ?? 46, aspectRatio: "1", height: size ?? undefined,
        borderRadius: size && size < 40 ? 11 : 14, boxSizing: "border-box", display: "grid", placeItems: "center",
        fontFamily: BRAND.display, fontSize: size && size < 40 ? 15 : 17, fontWeight: 800,
        fontVariantNumeric: "tabular-nums", boxShadow: shadow, ...fill }}>
      {num}
    </span>
  );
}

// days: [{ key, name, num, state, label, disabled }]
// value: key/iso of the selected day (Fuel); todayISO marks today.
export function CalendarStrip({ days, value = null, todayISO = null, onSelect = null }) {
  return (
    <div data-testid="calendar-strip" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
      {days.map((d) => {
        const isToday = todayISO && d.key === todayISO;
        const selected = value != null && d.key === value;
        const stateLabel = DAY_STATE_LABEL[d.state] || d.state;
        return (
          <button key={d.key} type="button" disabled={d.disabled}
            onClick={() => onSelect && onSelect(d)}
            aria-pressed={selected || undefined}
            aria-label={d.label || `${d.name} ${d.num}, ${stateLabel}${isToday ? ", today" : ""}`}
            style={{ minHeight: 64, minWidth: 0, padding: "4px 1px 2px", border: "none", borderRadius: 16,
              cursor: d.disabled ? "default" : "pointer", fontFamily: BRAND.sans, background: "transparent",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 5, boxSizing: "border-box" }}>
            <DaySquare num={d.num} state={d.state} today={!!isToday} selected={selected && !isToday} />
            <span style={{ fontSize: 11.5, fontWeight: isToday ? 800 : 600,
              color: isToday ? "var(--accent)" : "var(--ink-3)", whiteSpace: "nowrap" }}>
              {isToday ? "Today" : d.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
