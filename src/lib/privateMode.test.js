import { it, expect, vi } from "vitest";
import { makeSecretTap, setPrivateUnlocked, isPrivateUnlocked } from "./privateMode.js";
it("5 quick taps toggle, slow taps don't", () => {
  vi.useFakeTimers();
  const fn = vi.fn(); const tap = makeSecretTap(fn);
  for (let i = 0; i < 4; i++) tap();
  expect(fn).not.toHaveBeenCalled();
  tap(); expect(fn).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 5; i++) { tap(); vi.advanceTimersByTime(1000); }
  expect(fn).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
  setPrivateUnlocked(true); expect(isPrivateUnlocked()).toBe(true); setPrivateUnlocked(false);
});
