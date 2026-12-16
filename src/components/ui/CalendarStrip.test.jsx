import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { CalendarStrip, squareFill } from "./CalendarStrip.jsx";

const days = [
  { key: "2026-12-14", name: "Mon", num: 14, state: "missed" },
  { key: "2026-12-15", name: "Tue", num: 15, state: "started" },
  { key: "2026-12-16", name: "Wed", num: 16, state: "scheduled" },
  { key: "2026-12-17", name: "Thu", num: 17, state: "rest" },
  { key: "2026-12-18", name: "Fri", num: 18, state: "done" },
  { key: "2026-12-19", name: "Sat", num: 19, state: "scheduled" },
  { key: "2026-12-20", name: "Sun", num: 20, state: "rest" },
];

describe("CalendarStrip squares heatmap (Denis design 7, 2026-12-16)", () => {
  it("fills: red missed, amber started, pale teal coming, solid teal done, sand rest", () => {
    expect(squareFill("missed")).toEqual({ background: "var(--red)", color: "#FFFFFF" });
    expect(squareFill("started").background).toContain("var(--yellow)");
    expect(squareFill("started").color).toBe("#FFFFFF");
    expect(squareFill("scheduled").background).toContain("24%");
    expect(squareFill("done")).toEqual({ background: "var(--accent)", color: "#FFFFFF" });
    expect(squareFill("scheduled").background).not.toBe(squareFill("done").background);
    expect(squareFill("rest")).toEqual({ background: "var(--chip)", color: "var(--ink-3)" });
  });
  it("today scheduled is dark teal; today missed keeps red so state is not hidden", () => {
    expect(squareFill("scheduled", { today: true }).background).toBe("var(--accent-deep)");
    expect(squareFill("missed", { today: true }).background).toBe("var(--red)");
    expect(squareFill("started", { today: true }).background).toContain("var(--yellow)");
  });
  it("renders squares, Today label instead of weekday, halo, aria states, no tick", () => {
    const html = renderToString(<CalendarStrip days={days} todayISO="2026-12-16" onSelect={() => {}} />);
    for (const st of ["missed", "started", "scheduled", "rest", "done"]) {
      expect(html).toContain(`data-day-state="${st}"`);
    }
    expect(html).toContain(">Today<");
    expect(html).not.toContain(">Wed<");
    expect(html).toContain(">Mon<");
    expect(html).toContain("needs resume");
    expect(html).toContain(", today");
    expect(html).toContain("aspect-ratio:1");
    expect(html).toContain("border-radius:14px");
    expect(html).not.toContain("✓");
    expect(html).not.toContain("dashed");
  });
  it("selected non-today day gets neutral outline, today keeps halo", () => {
    const html = renderToString(<CalendarStrip days={days} value="2026-12-18" todayISO="2026-12-16" onSelect={() => {}} />);
    expect(html).toContain('data-selected="true"');
    expect(html).toContain("0 0 0 4px var(--ink-2)");
    expect(html).toContain('data-today="true"');
  });
});
