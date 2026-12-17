import { describe, it, expect } from "vitest";
import { keyboardOpenFromViewport } from "./browser.js";

describe("keyboardOpenFromViewport (nav must never ride above keyboard)", () => {
  it("detects iOS keyboard shrinking the visual viewport", () => {
    expect(keyboardOpenFromViewport(844, 844)).toBe(false);
    expect(keyboardOpenFromViewport(844, 500)).toBe(true);
    expect(keyboardOpenFromViewport(844, 800)).toBe(false); // browser chrome wobble
    expect(keyboardOpenFromViewport(0, 0)).toBe(false);
    expect(keyboardOpenFromViewport(undefined, undefined)).toBe(false);
  });
});
