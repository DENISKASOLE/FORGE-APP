// Denis, 2026-12-16: every Back / Exit / Close gets a bubble so it is
// readable and easy to find, same language as the logger Exit pill.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { BackButton, CloseButton } from "./BubbleButton.jsx";

describe("bubble back/close buttons", () => {
  it("Back is a liquid-glass teal pill bubble with a 44px tap target", () => {
    const html = renderToString(<BackButton onClick={() => {}} />);
    expect(html).toContain('data-back-bubble="true"');
    expect(html).toContain("‹ Back");
    expect(html).toContain("border-radius:999px");
    // Liquid glass material (theme.css), not a flat chip fill.
    expect(html).toContain('class="liquid-glass"');
    expect(html).not.toContain("background:var(--chip)");
    expect(html).toContain("color:var(--accent)");
    expect(html).toContain("min-height:44px");
  });

  it("custom labels and layout style pass through", () => {
    const html = renderToString(
      <BackButton onClick={() => {}} style={{ justifySelf: "start" }}>‹ Back to progress</BackButton>,
    );
    expect(html).toContain("‹ Back to progress");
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
