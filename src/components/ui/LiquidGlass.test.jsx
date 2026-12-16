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
    expect(html).toContain("--seg-index:1");
    expect(html).toContain("--seg-count:2");
    expect(html).toContain('aria-selected="true"');
  });

  it("main bottom nav: glass dock, one bubble sliding to the active tab", () => {
    const html = renderToString(<ClientBottomNav tab="me_hub" setTab={() => {}} client={{ name: "DENIS" }} unread={0} />);
    expect(html).toContain('class="glass-dock"');
    expect(html).toContain('data-nav-bubble="true"');
    expect(html).toContain("liquid-dock-bubble");
    expect(html).toContain("--seg-index:4");
    expect(html).toContain("--seg-count:5");
    for (const label of ["Home", "Train", "Fuel", "Progress", "Me"]) expect(html).toContain(label);
  });

  it("fixed action bar actions sit in a glass tray", () => {
    const html = renderToString(<FixedActionBar label="Start"><button>Start workout</button></FixedActionBar>);
    expect(html).toContain('data-action-tray="true"');
    expect(html).toContain('class="liquid-tray"');
    expect(html).toContain("Start workout");
  });
});
