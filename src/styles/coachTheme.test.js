import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../features/coach/coachNav.js";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");

// Denis, 2027-01-01: black/white/red coach colours do not work.
// Restore previous colours matching current client app.
describe("coach colours match client (green/teal restored)", () => {
  it("data-coach is set only for a confirmed coach, never the client portal", () => {
    expect(app).toContain("isCoachConfirmed && !clientPortal");
    expect(app).toContain('document.documentElement.dataset.coach = "true"');
    expect(app).toContain("delete document.documentElement.dataset.coach");
  });
  it("no coach colour token overrides, client tokens apply to coach", () => {
    expect(css).not.toContain('html[data-coach="true"]{');
    expect(css).not.toContain("#C8102E");
    expect(css).toContain("--accent:#0E5E5A");
    expect(css).toContain("--accent:#1F756D");
    expect(css).toContain("--shell:#F5F2EC");
    expect(css).toContain("--green:#24784C");
    expect(css).toContain("--btn-bg:linear-gradient(90deg,#04332F,#0B5E57 45%,#149A8C 75%,#43D9C3)");
  });
  it("coach tools read client semantic tokens", () => {
    const byKey = Object.fromEntries(TOOLS.map((t) => [t.key, t.color]));
    expect(byKey.foods).toBe("var(--accent)");
    expect(byKey.whatsapp).toBe("var(--green)");
  });
  it("menu collapse, desktop gradient and pill gradient survive", () => {
    expect(css).toContain('[data-coach-menu="hidden"] main { max-width: none !important; }');
    expect(css).toContain("Desktop coach colours restored");
    expect(css).toContain("#43D9C3");
    expect(css).toContain('html[data-coach="true"] .glass-pill-active { background: var(--btn-bg); }');
  });
});
