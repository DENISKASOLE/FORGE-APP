// Denis, 2026-12-16: Progress > Habits loggers opened with a huge
// blank dark area and the numbers far down the page. Root cause: the
// sheet rendered inside the shell's entrance-animated tab wrapper, so
// its fixed scrim anchored to the tall page, not the viewport. The
// sheet now portals to <body> and client sheets sit above the dock.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { Sheet, SHEET_ABOVE_DOCK } from "./Sheet.jsx";
import { coachModalBackdrop, coachPanelCard } from "./modal.js";

describe("bottom sheet", () => {
  it("hugs content: no fixed height, capped at the space available", () => {
    const html = renderToString(
      <Sheet title="Steps today" onClose={() => {}} bottomOffset={SHEET_ABOVE_DOCK}>
        <button>Save steps</button>
      </Sheet>,
    );
    expect(html).toContain("Steps today");
    expect(html).toContain("Save steps");
    expect(html).toContain("max-height:100%");
    expect(html).not.toContain("88dvh");
    expect(html).toContain("align-items:flex-end");
  });

  it("sits above the client dock with safe-area when asked", () => {
    const html = renderToString(
      <Sheet title="Water today" onClose={() => {}} bottomOffset={SHEET_ABOVE_DOCK}>
        <div>1 L</div>
      </Sheet>,
    );
    expect(SHEET_ABOVE_DOCK).toContain("92px");
    expect(SHEET_ABOVE_DOCK).toContain("safe-area-inset-bottom");
    expect(html).toContain("92px");
  });

  it("defaults to the viewport bottom edge with safe-area padding", () => {
    const html = renderToString(
      <Sheet title="Log payment" onClose={() => {}}>
        <div>Amount</div>
      </Sheet>,
    );
    expect(html).toContain("safe-area-inset-bottom");
    expect(html).not.toContain("92px");
  });

  it("coach sidePanel becomes a right panel on tablet width, default stays bottom", () => {
    globalThis.window = { innerWidth: 1180, addEventListener() {}, removeEventListener() {} };
    const panel = renderToString(<Sheet title="Log payment" onClose={() => {}} sidePanel maxWidth={560}><div>Amount</div></Sheet>);
    // test viewport is tablet/desktop width, so the opt-in panel applies
    expect(panel).toContain('data-sheet-panel="side"');
    expect(panel).toContain("justify-content:flex-end");
    const plain = renderToString(<Sheet title="Log food" onClose={() => {}}><div>Food</div></Sheet>);
    expect(plain).toContain('data-sheet-panel="bottom"');
    delete globalThis.window;
  });

  it("coach modal helpers: phone centred, tablet right panel", () => {
    expect(coachModalBackdrop("phone").justifyContent).toBe("center");
    expect(coachModalBackdrop("rail").justifyContent).toBe("flex-end");
    expect(coachPanelCard("phone", 560).maxWidth).toBe(560);
    expect(coachPanelCard("sidebar", 560).height).toBe("100dvh");
  });
});
