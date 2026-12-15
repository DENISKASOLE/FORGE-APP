import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { CalendarStrip, ringBorder } from "./CalendarStrip.jsx";

const days = [
  { key: "2026-12-14", name: "Mon", num: 14, state: "missed" },
  { key: "2026-12-15", name: "Tue", num: 15, state: "started" },
  { key: "2026-12-16", name: "Wed", num: 16, state: "scheduled" },
  { key: "2026-12-17", name: "Thu", num: 17, state: "rest" },
  { key: "2026-12-18", name: "Fri", num: 18, state: "done" },
  { key: "2026-12-19", name: "Sat", num: 19, state: "rest" },
  { key: "2026-12-20", name: "Sun", num: 20, state: "rest" },
];

describe("CalendarStrip rings (Denis, 2026-12-16)", () => {
  it("ring colours: red missed, amber started, teal scheduled/done, grey dotted rest", () => {
    expect(ringBorder("missed")).toContain("var(--red)");
    expect(ringBorder("started")).toContain("var(--yellow)");
    expect(ringBorder("scheduled")).toContain("var(--accent)");
    expect(ringBorder("done")).toContain("var(--accent)");
    expect(ringBorder("rest")).toBe("2px dashed var(--ink-3)");
  });
  it("renders rings with state aria labels, today capsule, no words under days", () => {
    const html = renderToString(<CalendarStrip days={days} todayISO="2026-12-16" onSelect={() => {}} />);
    for (const st of ["missed", "started", "scheduled", "rest", "done"]) {
      expect(html).toContain(`data-ring-state="${st}"`);
    }
    expect(html).toContain("needs resume");
    expect(html).toContain(", today");
    expect(html).not.toContain("✓");
    expect(html).not.toContain(">Rest<");
    expect(html).not.toContain(">Missed<");
    expect(html).not.toContain(">Today<");
  });
});
