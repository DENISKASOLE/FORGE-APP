import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { haptic, hapticsEnabled, setHapticsEnabled, HAPTIC_PATTERNS, _resetHapticsForTests } from "./haptics.js";

function stubStorage(initial = {}) {
  const store = { ...initial };
  vi.stubGlobal("localStorage", {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  });
  return store;
}

beforeEach(() => {
  _resetHapticsForTests();
  stubStorage();
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("haptic patterns (Android / Chrome vibrate)", () => {
  it("fires the right pattern per kind", () => {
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

  it("unknown kind falls back to tap, and rapid double-fire is throttled", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    haptic("nonsense");
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.tap[0]);
    expect(haptic("tick")).toBe(false); // within 40ms of the last one
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe("iOS switch fallback", () => {
  function stubIOS() {
    const clicks = [];
    const label = {
      isConnected: true,
      style: {},
      setAttribute: vi.fn(),
      appendChild: vi.fn(),
      click: () => clicks.push(Date.now()),
    };
    const input = { setAttribute: vi.fn() };
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 });
    vi.stubGlobal("document", {
      body: { appendChild: vi.fn() },
      createElement: (tag) => (tag === "label" ? label : input),
    });
    return { clicks, label, input };
  }

  it("creates a hidden switch input and clicks its label once for a tap", () => {
    const { clicks, input } = stubIOS();
    expect(haptic("tap")).toBe(true);
    expect(input.type).toBe("checkbox");
    expect(input.setAttribute).toHaveBeenCalledWith("switch", "");
    expect(clicks).toHaveLength(1);
  });

  it("success repeats the tick, warning three times", () => {
    vi.useFakeTimers();
    const { clicks } = stubIOS();
    haptic("success");
    vi.advanceTimersByTime(200);
    expect(clicks).toHaveLength(2);
    _resetHapticsForTests();
    haptic("warning");
    vi.advanceTimersByTime(300);
    expect(clicks).toHaveLength(5);
  });
});

describe("guards", () => {
  it("setting off means no vibration, and the setting persists", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    expect(hapticsEnabled()).toBe(true); // default on
    setHapticsEnabled(false);
    expect(hapticsEnabled()).toBe(false);
    expect(haptic("tap")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    setHapticsEnabled(true);
    expect(hapticsEnabled()).toBe(true);
  });

  it("prefers-reduced-motion silences it", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate, userAgent: "Android Chrome" });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    expect(haptic("success")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("desktop with no vibrate and no iOS does nothing, never throws", () => {
    vi.stubGlobal("navigator", { userAgent: "Macintosh Safari", platform: "MacIntel", maxTouchPoints: 0 });
    expect(haptic("tap")).toBe(false);
  });

  it("a throwing vibrate or storage never breaks the tap", () => {
    vi.stubGlobal("navigator", { vibrate: () => { throw new Error("nope"); }, userAgent: "Android" });
    expect(() => haptic("tap")).not.toThrow();
    expect(haptic("tick")).toBe(false);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(hapticsEnabled()).toBe(true);
    expect(() => setHapticsEnabled(false)).not.toThrow();
  });
});
