import { describe, it, expect } from "vitest";
import { keyboardOpenFromViewport, coachLayoutForWidth, isCoachDesktopWidth } from "./browser.js";

describe("keyboardOpenFromViewport (nav must never ride above keyboard)", () => {
  it("detects iOS keyboard shrinking the visual viewport", () => {
    expect(keyboardOpenFromViewport(844, 844)).toBe(false);
    expect(keyboardOpenFromViewport(844, 500)).toBe(true);
    expect(keyboardOpenFromViewport(844, 800)).toBe(false); // browser chrome wobble
    expect(keyboardOpenFromViewport(0, 0)).toBe(false);
    expect(keyboardOpenFromViewport(undefined, undefined)).toBe(false);
  });
});

describe("coachLayoutForWidth (tablet shell ladder)", () => {
  it("phone unchanged, portrait rail, landscape sidebar", () => {
    expect(coachLayoutForWidth(390)).toBe("phone");
    expect(coachLayoutForWidth(600)).toBe("phone");
    expect(coachLayoutForWidth(820)).toBe("rail");
    expect(coachLayoutForWidth(1023)).toBe("rail");
    expect(coachLayoutForWidth(1180)).toBe("sidebar");
    expect(coachLayoutForWidth(1440)).toBe("sidebar");
  });
});

describe("isCoachDesktopWidth (dedicated desktop coach web)", () => {
  it("desktop layout starts at 1180, tablet below stays tablet", () => {
    expect(isCoachDesktopWidth(390)).toBe(false);
    expect(isCoachDesktopWidth(820)).toBe(false);
    expect(isCoachDesktopWidth(1179)).toBe(false);
    expect(isCoachDesktopWidth(1180)).toBe(true);
    expect(isCoachDesktopWidth(1440)).toBe(true);
    expect(isCoachDesktopWidth(0)).toBe(false);
  });
});
