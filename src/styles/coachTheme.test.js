import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../features/coach/coachNav.js";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");

// Denis, 2026-12-22 evening: the less-green monochrome coach theme
// (PR #188) is reverted - "black is bad, bring back the colours we
// had". Coach and client share the same teal/gold token palette again.
// Phase 1/2 structure, menu collapse, transparent selected bubble and
// the logger small tick are separate changes and stay.
describe("coach colours back (monochrome reverted)", () => {
  it("no data-coach monochrome override anywhere", () => {
    expect(css).not.toContain('html[data-coach="true"]');
    expect(css).not.toContain("--btn-bg: #152321");
    expect(app).not.toContain("dataset.coach");
  });
  it("previous coach colours are the shared tokens again", () => {
    expect(css).toContain("--accent:#0E5E5A"); // light teal
    expect(css).toContain("--accent:#1F756D"); // dark teal
    expect(css).toContain("--btn-bg:var(--accent)");
    expect(css).toContain("--hero-teal: linear-gradient(150deg,#0E5E5A,#0A4744)");
    expect(css).toContain("--liquid-teal:rgba(14,94,90,.90)");
    expect(css).toContain("--gold:#F6C76B");
  });
  it("Resources/Business/Review tiles are coloured again, none grey", () => {
    for (const t of TOOLS) expect(t.color).not.toBe("var(--ink-2)");
    const byKey = Object.fromEntries(TOOLS.map((t) => [t.key, t.color]));
    expect(byKey.templates).toBe("var(--blue)");
    expect(byKey.nutrition_dashboard).toBe("var(--orange)");
    expect(byKey.foods).toBe("var(--green)");
    expect(byKey.finances).toBe("var(--green)");
    expect(byKey.whatsapp).toBe("var(--green)");
  });
  it("menu collapse full-screen rule survives the revert", () => {
    expect(css).toContain('[data-coach-menu="hidden"] main { max-width: none !important; }');
    expect(css).toContain(".coach-menu-handle");
  });
});
