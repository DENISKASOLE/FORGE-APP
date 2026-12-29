import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../features/coach/coachNav.js";

const css = readFileSync(new URL("./theme.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
const coachBlock = css.slice(css.indexOf("/* Coach black / white / little red"));

// Denis, 2026-12-29: black, white and a little red in the coach app
// first. Minimal premium, red only CTA/active/attention, no gradients
// or glow. Client app untouched until he approves coach side.
describe("coach black white little red (coach end only)", () => {
  it("data-coach is set only for a confirmed coach, never the client portal", () => {
    expect(app).toContain("isCoachConfirmed && !clientPortal");
    expect(app).toContain('document.documentElement.dataset.coach = "true"');
    expect(app).toContain("delete document.documentElement.dataset.coach");
  });
  it("light coach: off-white, white cards, black type, red CTA only", () => {
    expect(coachBlock).toContain("--shell:#F7F5F2");
    expect(coachBlock).toContain("--card:#FFFFFF");
    expect(coachBlock).toContain("--ink:#111111");
    expect(coachBlock).toContain("--accent:#111111");
    expect(coachBlock).toContain("--btn-bg:#C8102E");
    expect(coachBlock).toContain("--hero-teal:#FFFFFF");
    expect(coachBlock).toContain("--liquid-teal:#111111");
  });
  it("dark coach: black/charcoal, white type, same red CTA", () => {
    expect(coachBlock).toContain("--shell:#0A0A0A");
    expect(coachBlock).toContain("--card:#171717");
    expect(coachBlock).toContain("--accent:#FFFFFF");
    expect(coachBlock).toContain("--hero-teal:#171717");
  });
  it("no green/teal/gradient left in coach tokens", () => {
    for (const gone of ["#04332F", "#0B5E57", "#149A8C", "#43D9C3", "#24784C", "linear-gradient", "radial-gradient"]) {
      expect(coachBlock).not.toContain(gone);
    }
    expect(coachBlock).toContain("--green:#111111"); // success neutralised
    expect(coachBlock).toContain("--green:#FFFFFF");
  });
  it("client tokens are exactly as they were", () => {
    const client = css.slice(0, css.indexOf("/* Coach black / white / little red"));
    expect(client).toContain("--accent:#0E5E5A");
    expect(client).toContain("--accent:#1F756D");
    expect(client).toContain("--shell:#F5F2EC");
    expect(client).toContain("--green:#24784C");
    expect(client).toContain("--gold:#F6C76B");
  });
  it("coach tools read neutral tokens, WhatsApp token neutralised", () => {
    const byKey = Object.fromEntries(TOOLS.map((t) => [t.key, t.color]));
    expect(byKey.foods).toBe("var(--accent)");
    expect(byKey.whatsapp).toBe("var(--green)"); // --green is black/white in coach
  });
  it("menu collapse and desktop scope survive", () => {
    expect(css).toContain('[data-coach-menu="hidden"] main { max-width: none !important; }');
    expect(css).toContain("Desktop coach, black / white / little red");
    expect(css).toContain('html[data-coach="true"] .glass-pill-active { background: var(--btn-bg); }');
  });
});
