import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { FuelMealLog } from "./FuelMealLog.jsx";

const item = { id: "i1", name: "Low-fat paneer", qty: 150, unit: "g", snapshot: { basisGrams: 100, kcal: 170, protein: 18, carbs: 4, fat: 9 } };
const meal = { key: "breakfast", name: "Breakfast", time: "07:30", items: [item] };

describe("Fuel meal options open sheets, never expand inline (Denis, 2026-12-17)", () => {
  it("Change amounts and Eating out are rows only; no inline textarea or steppers on the meal screen", () => {
    const html = renderToString(
      <FuelMealLog client={{ id: "c1" }} plan={null} meal={meal} dateISO="2026-12-17"
        entries={[]} dateMarks={{}} editable onWrite={() => {}} onBack={() => {}} />
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Change amounts");
    expect(html).toContain("Eating out");
    expect(html).toContain("Log something else");
    expect(html).toContain("Low-fat paneer");
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain('aria-label="Less"');
    expect(html).not.toContain("data-fuel-amounts-sheet");
  });
});
