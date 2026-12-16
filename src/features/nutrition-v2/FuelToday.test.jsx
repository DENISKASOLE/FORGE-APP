import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { CalorieGauge, FuelToday } from "./FuelToday.jsx";
import { newPlanVersion } from "./nutritionV2Model.js";

const target = { kcal: 1785, protein: 155, carbs: 145, fat: 65 };
const now = { kcal: 580, protein: 44, carbs: 62, fat: 18 };

describe("Fuel numbers card, three thin rings (Denis final, 2026-12-16)", () => {
  it("compact card, outer teal protein ring, kcal left centre, one line per macro, no left word", () => {
    const html = renderToString(<CalorieGauge now={now} target={target} />);
    expect(html).toContain('data-fuel-numbers="true"');
    expect(html).toContain("border-radius:24px");
    expect(html).toContain("padding:16px");
    expect(html).toContain("gap:16px");
    expect(html).toContain('width="118"');
    expect(html).toContain('stroke-width="6"');
    // Outer protein ring Forge teal, carbs blue, fat brown token.
    expect(html).toContain('data-macro-ring="protein"');
    expect(html).toContain('stroke="var(--accent)"');
    expect(html).toContain('stroke="var(--blue)"');
    expect(html).toContain('stroke="var(--violet)"');
    // Centre countdown.
    expect(html).toContain(">1,205<");
    expect(html).toContain(">kcal left<");
    // Right lines: grams LEFT, no "left" word beside macros.
    expect(html).toContain("Protein");
    expect(html).toContain(">111g<");
    expect(html).toContain(">83g<");
    expect(html).toContain(">47g<");
    expect(html).not.toContain("111g</b> left");
    expect(html).toContain("580 eaten of 1,785");
    expect(html).toContain("white-space:nowrap");
    // Aria keeps the left meaning.
    expect(html).toContain('aria-label="Protein 111 grams left"');
    expect(html).toContain('aria-label="Fat 47 grams left"');
    // Old gauge gone.
    expect(html).not.toContain(">Eaten<");
    expect(html).not.toContain(">Goal<");
  });

  it("rings drain: full at nothing eaten, left/goal after logging", () => {
    const full = renderToString(<CalorieGauge now={{ kcal: 0, protein: 0, carbs: 0, fat: 0 }} target={target} />);
    expect(full.match(/data-left-pct="100"/g)).toHaveLength(3);
    const html = renderToString(<CalorieGauge now={now} target={target} />);
    expect(html).toContain('data-macro-ring="protein" data-left-pct="72"');
    expect(html).toContain('data-macro-ring="carbs" data-left-pct="57"');
    expect(html).toContain('data-macro-ring="fat" data-left-pct="72"');
  });

  it("over goal clamps to zero left and empty rings, existing semantics", () => {
    const html = renderToString(<CalorieGauge now={{ kcal: 2000, protein: 200, carbs: 200, fat: 100 }} target={target} />);
    expect(html).toContain(">0<");
    expect(html).toContain(">kcal left<");
    expect(html).toContain(">0g<");
    expect(html).not.toContain("data-macro-ring");
    expect(html).toContain("2,000 eaten of 1,785");
  });

  it("no goal shows eaten today, no crash", () => {
    const html = renderToString(<CalorieGauge now={now} target={{}} />);
    expect(html).toContain(">580<");
    expect(html).toContain(">kcal today<");
    expect(html).toContain("580 eaten");
    expect(html).not.toContain("eaten of");
  });
});

describe("Nutrition Plan compact own screen (Denis, 2026-12-16)", () => {
  afterEach(() => vi.useRealTimers());
  function render(view) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 10, 0));
    const plan = { ...newPlanVersion({ version: 5, from: "2026-12-13", targets: target }), status: "published", name: "Sudharsan weekly plan" };
    plan.meals[0].items = [{ name: "Eggs", qty: 2, unit: "piece", unitGrams: 50, snapshot: { basisGrams: 100, kcal: 580, protein: 44, carbs: 62, fat: 18 } }];
    return renderToString(<FuelToday client={{ name: "DENIS" }} plans={[plan]} logs={{}} marks={{}} notes={null} onWrite={() => {}} onOpenWeek={() => {}} initialView={view} />).replace(/<!-- -->/g, "");
  }
  it("Plan: back chevron, no Log/Plan/Progress, no green card, compact one-line pills, signed line, calendar", () => {
    const html = render("plan");
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain(">Nutrition<");
    expect(html).not.toContain("data-fuel-controls");
    expect(html).not.toContain(">Progress<");
    expect(html).not.toContain(">Log<");
    expect(html).not.toContain("Sudharsan weekly plan");
    expect(html).not.toContain("Your plan");
    expect(html).not.toContain("Plan v5");
    expect(html).toContain("Download plan (PDF)");
    expect(html).not.toContain("Download my plan");
    expect(html).toContain("Share grocery list");
    expect(html).toContain("flex-wrap:nowrap");
    expect(html).toContain("white-space:nowrap");
    expect(html).toContain("min-height:38px");
    expect(html).toContain("Signed by Coach Denis · Since Dec 13");
    expect(html).toContain("December 2026");
    expect(html).toContain("Breakfast");
  });
  it("Log unchanged: controls and Progress present, no back", () => {
    const html = render("log");
    expect(html).toContain("data-fuel-controls");
    expect(html).toContain(">Progress<");
    expect(html).toContain(">Log<");
    expect(html).toContain(">Plan<");
    expect(html).not.toContain('aria-label="Back"');
  });
});
