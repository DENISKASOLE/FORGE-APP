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
