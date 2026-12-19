// Private mode for the coach app. It only locks Denis's personal
// finances until he taps the "Clients" title 5 times quickly; clients of
// every type (in-person, Online, Self-guided) always show. It lives only
// in memory, so it's locked again whenever the app is closed or reloaded,
// after 10 minutes in the background, or with the lock button. No PIN -
// it keeps coworkers who pick up the phone from seeing personal money,
// not strong security.
import { useSyncExternalStore } from "react";

const BACKGROUND_LOCK_MS = 10 * 60 * 1000;
let unlocked = false;
let hiddenAt = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function setPrivateUnlocked(on) { unlocked = !!on; emit(); }
export function isPrivateUnlocked() { return unlocked; }

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hiddenAt = Date.now();
    else if (unlocked && hiddenAt && Date.now() - hiddenAt > BACKGROUND_LOCK_MS) setPrivateUnlocked(false);
  });
}

export function usePrivateUnlocked() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => unlocked, () => false);
}

// Five taps within 2.5 s toggles it.
export function makeSecretTap(onTrigger, needed = 5, windowMs = 2500) {
  let taps = [];
  return () => {
    const now = Date.now();
    taps = [...taps.filter((t) => now - t < windowMs), now];
    if (taps.length >= needed) { taps = []; onTrigger(); }
  };
}
