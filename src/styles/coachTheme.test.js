import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../features/coach/coachNav.js";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
const coachBlock = css.slice(css.indexOf('html[data-coach="true"]{'));

// Denis, 2026-12-22 night: dark teal -> light teal in the coach app
// only. "Give me this in the coach app. Only in the coach app don't
// do it in the client app. Don't touch the client app." Replaces the
// blue coach experiment (PR #191); blue/violet/amber options were
// rejected ("they all don't make sense"). Pictures:
// forge-dark-light-teal - black layers in dark with the teal glow at
// the top only and small gradient buttons; white in light with a
// soft teal glow, gradient hero and buttons.
describe("coach dark teal to light teal (coach end only)", () => {
  it("data-coach is set only for a confirmed coach, never the client portal", () => {
    expect(app).toContain("isCoachConfirmed && !clientPortal");
    expect(app).toContain('document.documentElement.dataset.coach = "true"');
    expect(app).toContain("delete document.documentElement.dataset.coach");
  });
  it("small buttons and selected items are the dark-to-light teal gradient", () => {
    expect(css).toContain('html[data-coach="true"]{');
    expect(css).toContain(
      "--btn-bg:linear-gradient(90deg,#04332F,#0B5E57 45%,#149A8C 75%,#43D9C3)",
    );
    expect(css).toContain(
      "--hero-teal:linear-gradient(120deg,#04332F,#0B5E57 45%,#149A8C 75%,#43D9C3)",
    ); // light hero
    expect(css).toContain("rgba(67,217,195,.90)"); // liquid selected bubble
    expect(css).toContain('html[data-coach="true"] .glass-pill-active { background: var(--btn-bg); }');
    expect(css).toContain("--accent:#0B5E57"); // light links/icons
    expect(css).toContain("--accent:#43D9C3"); // dark links/icons, light teal
  });
  it("dark is black layers with the teal glow at the top only", () => {
    expect(coachBlock).toContain("--shell:#000000");
    expect(coachBlock).toContain("--card:#0D1110");
    expect(coachBlock).toContain("--hero-teal:linear-gradient(150deg,#0B100F,#050807)"); // black hero
    expect(coachBlock).toContain("rgba(20,154,140,.5)"); // top glow
    expect(coachBlock).toContain("linear-gradient(180deg,#04211E 0,#000000 52%)");
  });
  it("light is white with a soft teal glow at the top", () => {
    expect(coachBlock).toContain("--shell:#FFFFFF");
    expect(coachBlock).toContain("--card:#FFFFFF");
    expect(coachBlock).toContain("rgba(67,217,195,.34)");
    expect(coachBlock).toContain("linear-gradient(180deg,#EFFAF7 0,#FFFFFF 46%)");
    expect(css).toContain('html[data-coach="true"] .app-shell::before');
  });
  it("the blue experiment is gone from the coach end", () => {
    expect(coachBlock).not.toContain("#0464D5");
    expect(coachBlock).not.toContain("#4055E4");
    expect(coachBlock).not.toContain("#65ADFF");
    expect(coachBlock).not.toContain("#1459C8");
  });
  it("client tokens are exactly as they were", () => {
    expect(css).toContain("--accent:#0E5E5A"); // client light teal
    expect(css).toContain("--accent:#1F756D"); // client dark teal
    expect(css).toContain("--btn-bg:var(--accent)");
    expect(css).toContain("--hero-teal: linear-gradient(150deg,#0E5E5A,#0A4744)");
    expect(css).toContain("--liquid-teal:rgba(14,94,90,.90)");
    expect(css).toContain("--gold:#F6C76B");
    expect(css).toContain("--shell:#F5F2EC"); // client cream canvas
    expect(css).toContain("--shell:#0A0A0A"); // client dark canvas
  });
  it("semantic green is untouched (success, logger tick, paid)", () => {
    expect(css).toContain("--green:#24784C");
    expect(css).toContain("--green:#5FBB8A");
    expect(coachBlock).not.toContain("--green:");
  });
  it("accent icon tiles follow the coach accent, WhatsApp stays green", () => {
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
