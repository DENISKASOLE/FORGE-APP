import { describe, it, expect, beforeEach } from "vitest";
import { THEME_IDS, getStoredTheme, resolveTheme } from "./theme.js";

const store = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
});

describe("premium themes", () => {
  it("offers five themes with Sandstone first/default", () => {
    expect(THEME_IDS).toEqual(["sandstone", "midnight", "porcelain", "forest", "ocean"]);
  });

  it("new users get Sandstone", () => {
    expect(getStoredTheme()).toBe("sandstone");
    expect(store.forge_theme).toBe("sandstone");
    expect(store.forge_theme_v).toBe("3");
  });

  it("legacy light migrates to Sandstone", () => {
    store.forge_theme = "light";
    store.forge_theme_v = "2";
    expect(getStoredTheme()).toBe("sandstone");
    expect(store.forge_theme).toBe("sandstone");
  });

  it("legacy dark migrates to Midnight", () => {
    store.forge_theme = "dark";
    store.forge_theme_v = "2";
    expect(getStoredTheme()).toBe("midnight");
    expect(store.forge_theme).toBe("midnight");
  });

  it("every valid theme id is preserved", () => {
    for (const id of THEME_IDS) {
      store.forge_theme = id;
      store.forge_theme_v = "3";
      expect(getStoredTheme()).toBe(id);
      expect(resolveTheme(id)).toBe(id);
    }
  });

  it("invalid stored values fall back to Sandstone", () => {
    store.forge_theme = "neon-purple";
    store.forge_theme_v = "3";
    expect(getStoredTheme()).toBe("sandstone");
    expect(resolveTheme(undefined)).toBe("sandstone");
    expect(resolveTheme(null)).toBe("sandstone");
    expect(resolveTheme("")).toBe("sandstone");
  });
});
