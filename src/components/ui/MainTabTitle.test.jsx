// Unified main-tab titles (Denis, 2026-12-16): Today / Train /
// Nutrition / Progress / Settings, one word, Sora, same size, left,
// sticky at the top while content scrolls under.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { MainTabTitle } from "./MainTabTitle.jsx";
import { MAIN_TAB_TITLE_HEIGHT, mainTabSubmenuTop } from "./mainTabTitle.js";

describe("main tab title", () => {
  it.each(["Today", "Train", "Nutrition", "Progress", "Settings"])("%s: same sticky Sora 33/800 title", (title) => {
    const html = renderToString(<MainTabTitle title={title} />);
    expect(html).toContain(`data-main-tab-title="${title}"`);
    expect(html).toContain(`>${title}</h1>`);
    expect(html).toContain("position:sticky");
    expect(html).toContain("top:env(safe-area-inset-top, 0px)");
    expect(html).toContain("font-size:33px");
    expect(html).toContain("font-weight:800");
    expect(html).toContain("font-family:var(--display)");
    expect(html).toContain(`height:${MAIN_TAB_TITLE_HEIGHT}px`);
    // Page-gradient backing, ink title, and NO mask/backdrop-filter
    // (Safari black-bar bug, live 2026-12-16).
    expect(html).toContain("linear-gradient(to bottom, var(--page) 86%, transparent)");
    expect(html).toContain("color:var(--ink)");
    expect(html).not.toContain("mask");
    expect(html).not.toContain("backdrop-filter");
  });
  it("submenu sticks below the title bar, safe-area aware", () => {
    expect(mainTabSubmenuTop).toBe(`calc(${MAIN_TAB_TITLE_HEIGHT}px + env(safe-area-inset-top, 0px))`);
  });
  it("centre and right slots render (Home brand + bell)", () => {
    const html = renderToString(<MainTabTitle title="Today" center={<div>Forge Performance</div>} right={<button aria-label="Notifications" />} />);
    expect(html).toContain("Forge Performance");
    expect(html).toContain('aria-label="Notifications"');
    expect(html.indexOf(">Today</h1>")).toBeLessThan(html.indexOf("Forge Performance"));
  });
});
