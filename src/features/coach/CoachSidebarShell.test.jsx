import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
describe("coach menu transparent glass (Denis 2026-12-22)", () => {
  it("selected bubble translucent, no opaque liquid-teal", () => {
    const src = readFileSync(new URL("./CoachSidebarShell.jsx", import.meta.url), "utf8");
    expect(src).not.toContain("liquid-teal");
    expect(src).toContain("color-mix(in srgb, var(--accent) 14%, transparent)");
    expect(src).toContain("backdropFilter");
  });
});

describe("coach menu collapse Full Icons Hide (Denis 2026-12-22)", () => {
  const src = readFileSync(new URL("./CoachSidebarShell.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../styles/theme.css", import.meta.url), "utf8");
  it("Hide is 0px, page full screen, content cap lifted", () => {
    expect(src).toContain("hidden: 0");
    expect(src).toContain('data-coach-menu={mode}');
    expect(css).toContain('[data-coach-menu="hidden"] main { max-width: none !important; }');
  });
  it("segmented Full Icons Hide plus chevron shortcuts", () => {
    expect(src).toContain('role="radiogroup"');
    expect(src).toContain('"Full"');
    expect(src).toContain('"Icons"');
    expect(src).toContain('"Hide"');
    expect(src).toContain("Collapse menu to icons");
    expect(src).toContain("Expand menu");
  });
  it("transparent glass reveal handle restores last visible state", () => {
    expect(src).toContain('aria-label="Show menu"');
    expect(src).toContain("setMode(lastVisible)");
    expect(src).toContain("color-mix(in srgb, var(--card) 55%, transparent)");
  });
  it("phone unchanged, no menu control", () => {
    expect(src).toContain('if (layout === "phone") return <>{children}</>;');
  });
});

describe("sidebar active follows current page (Denis 2026-12-26)", () => {
  const src = readFileSync(new URL("./CoachSidebarShell.jsx", import.meta.url), "utf8");
  const dashboard = readFileSync(new URL("./CoachDashboard.jsx", import.meta.url), "utf8");
  it("shown page wins over URL, URL is fallback", () => {
    expect(src).toContain("activeKey: activeKeyProp");
    expect(src).toContain('coachNavHome(activeKeyProp || seg || "today")');
    expect(src).toContain('aria-current={active ? "page" : undefined}');
  });
  it("dashboard passes its current tab/screen to the shell", () => {
    expect(dashboard).toContain("activeKey={screen ? coachNavHome(screen) : mainTab}");
  });
});
