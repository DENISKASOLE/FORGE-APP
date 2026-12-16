import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { CalendarStrip, CalendarDayNumber, dotColor } from "./CalendarStrip.jsx";

const days = [
  { key: "2026-12-14", name: "Mon", num: 14, state: "missed" },
  { key: "2026-12-15", name: "Tue", num: 15, state: "started" },
  { key: "2026-12-16", name: "Wed", num: 16, state: "scheduled" },
  { key: "2026-12-17", name: "Thu", num: 17, state: "rest" },
  { key: "2026-12-18", name: "Fri", num: 18, state: "done" },
  { key: "2026-12-19", name: "Sat", num: 19, state: "scheduled" },
  { key: "2026-12-20", name: "Sun", num: 20, state: "rest" },
];

describe("CalendarStrip Home visual, fancy today pill, 4px dots (Denis final, 2026-12-16)", () => {
  it("weekday above number, today pale mint pill with thick teal bottom edge, tiny dots", () => {
    const html = renderToString(<CalendarStrip days={days} todayISO="2026-12-16" onSelect={() => {}} />);
    // Weekday labels all present, including today's Wed (no "Today" label).
    for (const n of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      expect(html).toContain(`>${n}<`);
    }
    expect(html).not.toContain(">Today<");
    // Today fancy pill: pale mint bg, teal bold weekday, ink
    // number, thick 4px teal bottom edge, radius 20.
    expect(html).toContain('data-today="true"');
    expect(html).toContain("background:var(--today-bg)");
    expect(html).toContain("border-bottom:4px solid var(--accent)");
    expect(html).toContain("border-radius:20px");
    expect(html).toContain("color:var(--accent)");
    expect(html).not.toContain("background:var(--btn-bg)");
    // Status only as 4px dots: red missed, amber started, teal
    // scheduled/done; today a 5px teal dot; rest has no dot.
    expect(dotColor("missed")).toBe("var(--red)");
    expect(dotColor("started")).toContain("var(--yellow)");
    expect(dotColor("scheduled")).toBe("var(--accent)");
    expect(dotColor("done")).toBe("var(--accent)");
    expect(dotColor("rest")).toBeNull();
    expect(dotColor("rest", true)).toBe("var(--accent)");
    expect(html).toContain("width:4px;height:4px");
    expect(html).toContain("width:5px;height:5px"); // today dot
    expect(html).toContain('data-dot="missed"');
    expect(html).toContain('data-dot="started"');
    expect(html).not.toContain('data-dot="rest"');
    expect(html).not.toContain("data-day-state");
    expect(html).not.toContain("aspect-ratio");
    expect(html).not.toContain("✓");
    // All days same ink, future not grey/faded; aria keeps state text.
    expect(html).not.toContain("opacity:0.4");
    expect(html).toContain("needs resume");
    expect(html).toContain(", today");
  });
  it("selected non-today day gets paler wash, no bottom edge; today keeps fancy pill", () => {
    const html = renderToString(<CalendarStrip days={days} value="2026-12-18" todayISO="2026-12-16" onSelect={() => {}} />);
    expect(html).toContain('data-selected="true"');
    expect(html).toContain("color-mix(in srgb, var(--accent) 8%, transparent)");
    expect(html).toContain('data-today="true"');
    expect(html).toContain("background:var(--today-bg)");
    // Only today carries the thick bottom edge.
    expect(html.match(/border-bottom:4px solid var\(--accent\)/g)).toHaveLength(1);
  });
  it("month number: today pale pill + smaller bottom edge, all days same ink", () => {
    const today = renderToString(<CalendarDayNumber num={16} today />);
    expect(today).toContain("background:var(--today-bg)");
    expect(today).toContain("border-bottom:3px solid var(--accent)");
    expect(today).toContain("color:var(--ink)");
    expect(today).toContain('data-today="true"');
    const past = renderToString(<CalendarDayNumber num={14} state="missed" />);
    expect(past).toContain('data-dot="missed"');
    expect(past).toContain("background:transparent");
    expect(past).toContain("color:var(--ink)");
    const future = renderToString(<CalendarDayNumber num={18} />);
    expect(future).toContain("color:var(--ink)");
    expect(today).toContain("width:5px;height:5px"); // 5px teal dot on today
    expect(today).toContain("background:var(--accent)");
    expect(future).not.toContain("data-dot="); // rest: no dot
  });
});
