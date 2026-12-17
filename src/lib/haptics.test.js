import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { haptic, isIOSHaptics, HAPTIC_PATTERNS, _resetHapticsForTests } from "./haptics.js";

beforeEach(() => {
  _resetHapticsForTests();
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("haptic patterns (Android / Chrome vibrate)", () => {
  it("fires the right pattern per kind, synchronously", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    expect(haptic("tap")).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.tap[0]);
    _resetHapticsForTests();
    haptic("success");
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.success);
    _resetHapticsForTests();
    haptic("warning");
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.warning);
  });

  it("unknown kind falls back to tap, rapid double-fire is throttled", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    haptic("nonsense");
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.tap[0]);
    expect(haptic("tick")).toBe(false); // nested handler, same tap
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("always on: a stored off setting from the old toggle is ignored", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    vi.stubGlobal("localStorage", { getItem: () => "off", setItem: vi.fn() });
    expect(haptic("tap")).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe("iPhone path", () => {
  it("haptic() never script-clicks anything on iOS, overlay does the tick", () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)",
      platform: "iPhone", maxTouchPoints: 5,
    });
    expect(isIOSHaptics()).toBe(true);
    expect(haptic("tap")).toBe(false);
    expect(haptic("success")).toBe(false);
  });

  it("isIOSHaptics is false on Android and desktop", () => {
    vi.stubGlobal("navigator", { vibrate: vi.fn(), userAgent: "Android Chrome", platform: "Linux", maxTouchPoints: 5 });
    expect(isIOSHaptics()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Macintosh Safari", platform: "MacIntel", maxTouchPoints: 0 });
    expect(isIOSHaptics()).toBe(false);
    expect(haptic("tap")).toBe(false);
  });

  it("iPadOS reporting as MacIntel with touch counts as iOS", () => {
    vi.stubGlobal("navigator", { userAgent: "Macintosh Safari", platform: "MacIntel", maxTouchPoints: 5 });
    expect(isIOSHaptics()).toBe(true);
  });
});

describe("guards", () => {
  it("prefers-reduced-motion silences it", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    expect(haptic("success")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("a throwing vibrate never breaks the tap", () => {
    vi.stubGlobal("navigator", { vibrate: () => { throw new Error("nope"); }, userAgent: "Android" });
    expect(() => haptic("tap")).not.toThrow();
    expect(haptic("tap")).toBe(false);
  });
});
