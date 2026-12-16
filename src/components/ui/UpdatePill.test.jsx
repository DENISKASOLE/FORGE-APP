import { describe, it, expect, beforeEach } from "vitest";
import { renderToString } from "react-dom/server";
import { UpdatePill } from "./UpdatePill.jsx";
import { notifyUpdateReady, __resetUpdateState } from "../../lib/appUpdate.js";

beforeEach(() => __resetUpdateState());

describe("UpdatePill", () => {
  it("renders nothing until an update is ready", () => {
    expect(renderToString(<UpdatePill />)).toBe("");
  });

  it("shows the glass pill above the bottom nav with Refresh and dismiss", () => {
    notifyUpdateReady();
    const html = renderToString(<UpdatePill />);
    expect(html).toContain("Update ready");
    expect(html).toContain("Refresh");
    expect(html).toContain('aria-label="Dismiss update"');
    expect(html).toContain("liquid-glass-strong");
    expect(html).toContain("liquid-teal");
    // Above the 64px bottom nav + safe area, never covering it.
    expect(html).toContain("92px");
    expect(html).toContain("safe-area-inset-bottom");
  });
});
