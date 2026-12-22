import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");

describe("coach monochrome (Denis: too much green)", () => {
  it("coach accent/buttons/hero go black-white-grey", () => {
    const coach = css.slice(css.indexOf('html[data-coach="true"]'));
    expect(coach).toContain("--accent: #152321");
    expect(coach).toContain("--btn-bg: #152321");
    expect(coach).toContain("--liquid-teal: rgba(21,35,33,.92)");
    expect(coach).toContain("--hero-ink: #152321");
    expect(coach).toContain("--btn-bg: #FFFFFF"); // dark coach
  });
  it("green kept only for done/success/today, client tokens untouched", () => {
    const coach = css.slice(css.indexOf('html[data-coach="true"]'));
    expect(coach).not.toContain("--green:");
    expect(coach).not.toContain("--today-bg:");
    expect(css).toContain("--accent:#0E5E5A"); // client light unchanged
    expect(css).toContain("--hero-teal: linear-gradient(150deg,#0E5E5A,#0A4744)");
  });
  it("data-coach only for confirmed coach, never client portal", () => {
    expect(app).toContain('if (isCoachConfirmed && !clientPortal) document.documentElement.dataset.coach = "true"');
    expect(app).toContain("delete document.documentElement.dataset.coach");
  });
});
