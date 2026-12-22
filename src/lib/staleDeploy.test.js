import { describe, expect, it, vi } from "vitest";
import {
  claimStaleReload, isChunkLoadError, reloadForStaleDeploy, STALE_RELOAD_COOLDOWN_MS,
} from "./staleDeploy.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

describe("stale deploy recovery", () => {
  it("recognises the tablet chunk-load failures", () => {
    expect(isChunkLoadError(new Error(
      "Failed to fetch dynamically imported module: https://app.forgeperformance.online/assets/CoachDashboard-OLD.js",
    ))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error(
      "Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of \"text/html\".",
    ))).toBe(true);
  });

  it("does not treat ordinary render errors as stale deploys", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it("reloads once, then refuses inside the cooldown (no loop)", () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(reloadForStaleDeploy({ storage, reload, now: 1000 })).toBe(true);
    expect(reloadForStaleDeploy({ storage, reload, now: 2000 })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(claimStaleReload(storage, 1000 + STALE_RELOAD_COOLDOWN_MS + 1)).toBe(true);
  });
});
