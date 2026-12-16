import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { FuelWeek } from "./FuelWeek.jsx";
import { newPlanMeal, newPlanVersion } from "./nutritionV2Model.js";

// Denis's Wednesday 16 Dec 2026: Mon 153g, Tue 159g, Wed breakfast 44g,
// Thu-Sun ahead. Approved mockup 2026-12-16.
function renderWeek() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 9, 15));
  const plan = { ...newPlanVersion({ version: 5, from: "2026-12-01", targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 } }), status: "published" };
  plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch"), newPlanMeal("snack"), newPlanMeal("dinner")];
  const entry = (meal, source, protein, kcal) => ({ meal, source, macros: { kcal, protein, carbs: 0, fat: 0 } });
  const logs = {
    "2026-12-14": [entry("breakfast", "confirm", 60, 600), entry("lunch", "confirm", 50, 500), entry("dinner", "confirm", 43, 400)],
    "2026-12-15": [entry("breakfast", "confirm", 60, 600), entry("lunch", "sub", 55, 550), entry("dinner", "confirm", 44, 410)],
    "2026-12-16": [entry("breakfast", "confirm", 44, 580)],
  };
  const client = { checkIns: [], measurementsHistory: [], program: null, trainingLogs: null };
  return renderToString(<FuelWeek client={client} plans={[plan]} logs={logs} marks={{}} notes={null} onBack={() => {}} />).replace(/<!-- -->/g, "");
}

afterEach(() => vi.useRealTimers());

describe("Fuel My week redesign (Denis approved mockup, 2026-12-16)", () => {
  it("circle chevron back, My week title at main-tab size, no Last 7 days eyebrow", () => {
    const html = renderWeek();
    expect(html).toContain('data-back-bubble="true"');
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain("font-size:33px");
    expect(html).toContain(">My week<");
    expect(html).not.toContain("Last 7 days");
    expect(html).not.toContain("Back to today");
  });

  it("thin teal on-plan ring over elapsed meals, streak beside it", () => {
    const html = renderWeek();
    expect(html).toContain('stroke="var(--accent)"');
    expect(html).toContain('stroke-width="7"');
    expect(html).toContain(">58%<"); // 7 of 12 elapsed meals Mon-Wed
    expect(html).toContain("7 of 12 meals");
    expect(html).toContain("ticked or swapped this week");
    expect(html).toContain("day streak");
  });

  it("Mon-Sun rows, today highlighted, future quiet with dashes not red zeros", () => {
    const html = renderWeek();
    for (const d of ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]) {
      expect(html).toContain(`data-week-day="${d}"`);
    }
    expect(html).toContain("Mon – Sun");
    expect(html).toContain(">Today<");
    expect(html).toContain("color-mix(in srgb, var(--accent) 10%, transparent)");
    expect(html).toContain(">153g<");
    expect(html).toContain(">159g<");
    expect(html).toContain(">44g<");
    expect(html).toContain(">—<");
    expect(html).not.toContain(">0g<");
    // Small meal squares, legend states distinct.
    expect(html).toContain("width:26px;height:26px;border-radius:9px");
    expect(html).toContain("As planned");
    expect(html).toContain("Swapped");
    expect(html).toContain("Off-plan");
    expect(html).toContain("Missed");
  });

  it("average tiles over logged days, bottom nav clearance", () => {
    const html = renderWeek();
    expect(html).toContain("Avg protein");
    expect(html).toContain(">119g"); // (153+159+44)/3 rounded
    expect(html).toContain("Avg calories");
    expect(html).toContain(">1,213"); // (1500+1560+580)/3 rounded
    expect(html).toContain("padding:2px 0 120px");
  });
});
