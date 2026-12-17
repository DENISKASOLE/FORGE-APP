import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { FuelSwap } from "./FuelSwap.jsx";

const meal = { key: "breakfast", name: "Breakfast", time: "07:30", items: [] };
function render(only) {
  return renderToString(
    <FuelSwap client={{ id: "c1" }} plan={null} meal={meal} todayISO="2026-12-17"
      entries={[]} todayMarks={{}} onWrite={() => {}} onClose={() => {}} only={only} />
  ).replace(/<!-- -->/g, "");
}

describe("Fuel Log something else sheet (Denis, 2026-12-17)", () => {
  it("compact one-screen sheet: auto height, no blank spacer, everything present", () => {
    const html = render("else");
    expect(html).toContain('data-fuel-swap-sheet="compact"');
    expect(html).toContain("top:auto");
    expect(html).toContain("max-height:calc(100dvh - 16px)");
    expect(html).not.toContain("top:64px");
    expect(html).not.toContain('<div style="flex:1"></div>'); // no spacer pushing Save to a blank bottom
    expect(html).toContain("Log something else");
    expect(html).toContain("What did you eat?");
    expect(html).toContain("Small");
    expect(html).toContain("Normal");
    expect(html).toContain("Large");
    expect(html).toContain("No counting. A photo and a word is enough. Coach Denis sees it.");
    expect(html).toContain("Save breakfast");
    // Compact control heights: whole form ~300px, fits 375x667 and keyboard.
    expect(html).toContain("height:48px");
    expect(html).toContain("height:40px");
    expect(html).toContain("height:50px");
  });
  it("Eating out is the same compact one-screen sheet as Log something else", () => {
    const html = render("out");
    expect(html).toContain('data-fuel-swap-sheet="compact"');
    expect(html).toContain("top:auto");
    expect(html).not.toContain('<div style="flex:1"></div>');
    expect(html).toContain("Eating out");
    expect(html).toContain("What did you eat at the restaurant?");
    expect(html).toContain("Small");
    expect(html).toContain("Normal");
    expect(html).toContain("Large");
    expect(html).toContain("Grilled protein first, one starch, skip fried food and sweet drinks. Coach Denis sees this.");
    expect(html).toContain("Save breakfast");
    expect(html).toContain("height:48px");
    expect(html).toContain("height:50px");
  });
  it("full Change this meal sheet keeps its tall scrollable layout", () => {
    const html = render(null);
    expect(html).toContain('data-fuel-swap-sheet="full"');
    expect(html).toContain("top:64px");
    expect(html).toContain("Change this meal");
  });
});
