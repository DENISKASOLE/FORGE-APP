import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../features/coach/coachNav.js";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");

// Denis, 2026-12-22 night: experiment with blue in the coach end only,
// "this kind of blue, not too much blue, everywhere where was green
// we're going to put blue there. Only in the coach end, keep the
// client app the way it is, don't mess with it." Sampled from his
// screenshot: Allow gradient #0464D5 -> #4055E4, light blue #65ADFF.
// (The earlier monochrome coach theme, PR #188, was reverted the same
// evening - "black is bad" - this blue override replaces that idea.)
describe("coach blue experiment (coach end only)", () => {
  it("data-coach is set only for a confirmed coach, never the client portal", () => {
    expect(app).toContain("isCoachConfirmed && !clientPortal");
    expect(app).toContain('document.documentElement.dataset.coach = "true"');
    expect(app).toContain("delete document.documentElement.dataset.coach");
  });
  it("coach accent family is blue, primary buttons the Allow gradient", () => {
    expect(css).toContain('html[data-coach="true"]{');
    expect(css).toContain("--accent:#1459C8"); // light links/icons
    expect(css).toContain("--accent:#65ADFF"); // dark, Needs-approval blue
    expect(css).toContain("--btn-bg:linear-gradient(90deg,#0464D5,#4055E4)");
    expect(css).toContain("--hero-teal:linear-gradient(150deg,#0A56C4,#2E3FB8)");
    expect(css).toContain("--liquid-teal:rgba(10,92,214,.90)");
    expect(css).toContain("--liquid-pill:rgba(101,173,255,.30)"); // transparent blue glass
  });
  it("client tokens are exactly as they were", () => {
    expect(css).toContain("--accent:#0E5E5A"); // client light teal
    expect(css).toContain("--accent:#1F756D"); // client dark teal
    expect(css).toContain("--btn-bg:var(--accent)");
    expect(css).toContain("--hero-teal: linear-gradient(150deg,#0E5E5A,#0A4744)");
    expect(css).toContain("--liquid-teal:rgba(14,94,90,.90)");
    expect(css).toContain("--gold:#F6C76B");
  });
  it("semantic green is untouched (success, tick, paid)", () => {
    expect(css).toContain("--green:#24784C");
    expect(css).toContain("--green:#5FBB8A");
    const coachBlock = css.slice(css.indexOf('html[data-coach="true"]{'));
    expect(coachBlock).not.toContain("--green:");
  });
  it("green icon tiles went blue, WhatsApp stays green", () => {
    const byKey = Object.fromEntries(TOOLS.map((t) => [t.key, t.color]));
    expect(byKey.foods).toBe("var(--accent)");
    expect(byKey.finances).toBe("var(--accent)");
    expect(byKey.analytics).toBe("var(--accent)");
    expect(byKey.whatsapp).toBe("var(--green)");
  });
  it("menu collapse full-screen rule survives", () => {
    expect(css).toContain('[data-coach-menu="hidden"] main { max-width: none !important; }');
    expect(css).toContain(".coach-menu-handle");
  });
});
