// Liquid glass system (Denis, 2026-12-16): floating bubbles only,
// one sliding indicator per segmented control / dock.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { SegmentedControl } from "./DesignSystem.jsx";
import { FixedActionBar } from "./FixedActionBar.jsx";
import { ClientBottomNav } from "../../features/client-shell/ClientShellUI.jsx";

describe("liquid glass", () => {
  it("segmented control: glass track, one sliding teal bubble at the active index", () => {
    const html = renderToString(
      <SegmentedControl options={[{ key: "week", label: "Week" }, { key: "month", label: "Month" }]} value="month" onChange={() => {}} />,
    );
    expect(html).toContain('class="liquid-seg"');
    expect(html).toContain('data-seg-bubble="true"');
    expect(html).toContain("liquid-seg-bubble liquid-teal");
    // Inline transform: a --seg-index custom property does not
    // transition, the bubble would teleport (Denis's phone).
    expect(html).toContain("transform:translateX(100%)");
    expect(html).toContain("--seg-count:2");
    expect(html).not.toContain("--seg-index");
    expect(html).toContain('aria-selected="true"');
  });

  it("main bottom nav: glass dock, one bubble sliding to the active tab", () => {
    const html = renderToString(<ClientBottomNav tab="me_hub" setTab={() => {}} client={{ name: "DENIS" }} unread={0} />);
    expect(html).toContain('class="glass-dock"');
    expect(html).toContain('data-nav-bubble="true"');
    expect(html).toContain("liquid-dock-bubble");
    expect(html).toContain("transform:translateX(400%)");
    expect(html).toContain("--seg-count:5");
    expect(html).not.toContain("--seg-index");
    for (const label of ["Home", "Train", "Fuel", "Progress", "Me"]) expect(html).toContain(label);
  });

  it("main bottom nav stays mounted when hidden (training), slides away", () => {
    const html = renderToString(<ClientBottomNav tab="program" setTab={() => {}} client={{ name: "DENIS" }} unread={0} hidden />);
    expect(html).toContain('data-nav-hidden="true"');
    expect(html).toContain("transform:translateY(160%)");
    expect(html).toContain('data-nav-bubble="true"');
    expect(html).toContain("transform:translateX(100%)");
  });

  it("fixed action bar actions sit in a glass tray", () => {
    const html = renderToString(<FixedActionBar label="Start"><button>Start workout</button></FixedActionBar>);
    expect(html).toContain('data-action-tray="true"');
    expect(html).toContain('class="liquid-tray"');
    expect(html).toContain("Start workout");
  });
});
