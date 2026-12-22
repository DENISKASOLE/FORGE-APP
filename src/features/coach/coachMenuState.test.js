import { describe, it, expect } from "vitest";
import {
  collapseStep, defaultModeForOrientation, orientationForSize,
  parseCoachMenuPrefs, readCoachMenuPrefs, withMode, writeCoachMenuPrefs,
  COACH_MENU_STORAGE_KEY,
} from "./coachMenuState.js";

describe("coach menu collapse state (Denis 2026-12-22)", () => {
  it("defaults Full in landscape, Icons in portrait", () => {
    expect(defaultModeForOrientation("landscape")).toBe("full");
    expect(defaultModeForOrientation("portrait")).toBe("icons");
    expect(orientationForSize(1180, 820)).toBe("landscape");
    expect(orientationForSize(820, 1180)).toBe("portrait");
    expect(parseCoachMenuPrefs(null)).toEqual({
      landscape: { mode: "full", lastVisible: "full" },
      portrait: { mode: "icons", lastVisible: "icons" },
    });
  });

  it("remembers per orientation; hiding one keeps the other", () => {
    let prefs = parseCoachMenuPrefs(null);
    prefs = withMode(prefs, "landscape", "hidden");
    expect(prefs.landscape).toEqual({ mode: "hidden", lastVisible: "full" });
    expect(prefs.portrait).toEqual({ mode: "icons", lastVisible: "icons" });
    prefs = withMode(prefs, "portrait", "full");
    prefs = withMode(prefs, "portrait", "hidden");
    // Reveal restores the last visible state, not a forced one.
    expect(prefs.portrait.lastVisible).toBe("full");
    expect(prefs.landscape.mode).toBe("hidden");
  });

  it("round-trips through storage and survives junk", () => {
    const store = new Map();
    const storage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    };
    const prefs = withMode(parseCoachMenuPrefs(null), "landscape", "icons");
    writeCoachMenuPrefs(storage, prefs);
    expect(store.has(COACH_MENU_STORAGE_KEY)).toBe(true);
    expect(readCoachMenuPrefs(storage)).toEqual(prefs);
    expect(parseCoachMenuPrefs("{broken").landscape.mode).toBe("full");
    expect(parseCoachMenuPrefs('{"landscape":{"mode":"wide"}}').landscape.mode).toBe("full");
    expect(readCoachMenuPrefs(null).portrait.mode).toBe("icons");
  });

  it("swipe-left collapses one step Full -> Icons -> Hide", () => {
    expect(collapseStep("full")).toBe("icons");
    expect(collapseStep("icons")).toBe("hidden");
    expect(collapseStep("hidden")).toBe("hidden");
  });
});
