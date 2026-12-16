// Denis, 2026-12-16 revised: Back is a liquid-glass pill with the
// word "Back" visible. Close stays a circular X.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { BackButton, CloseButton } from "./BubbleButton.jsx";

describe("bubble back/close buttons", () => {
  it("Back is a 44px liquid-glass pill with chevron and visible word", () => {
    const html = renderToString(<BackButton onClick={() => {}} />);
    expect(html).toContain('data-back-bubble="true"');
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain("<svg");
    expect(html).not.toContain("Back to");
    expect(html).toContain(">Back</button>");
    expect(html).not.toContain("width:44px");
    expect(html).toContain("height:44px");
    expect(html).toContain("border-radius:999px");
    // Liquid glass material (theme.css), not a flat chip fill.
    expect(html).toContain('class="liquid-glass"');
    expect(html).not.toContain("background:var(--chip)");
    expect(html).toContain("min-height:44px");
  });

  it("layout style passes through, word still visible", () => {
    const html = renderToString(
      <BackButton onClick={() => {}} style={{ justifySelf: "start" }} />,
    );
    expect(html).toContain(">Back</button>");
    expect(html).toContain("justify-self:start");
  });

  it("Close is a circular 44px bubble with an accessible label", () => {
    const html = renderToString(<CloseButton onClick={() => {}} />);
    expect(html).toContain('data-close-bubble="true"');
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain("width:44px");
    expect(html).toContain("height:44px");
    expect(html).toContain("border-radius:50%");
    expect(html).toContain('class="liquid-glass"');
  });
});
