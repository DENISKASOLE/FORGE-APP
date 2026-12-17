// Haptic feedback (Denis, 2026-12-17: the HubFit tap feel).
//
// Platform reality, honestly:
// - Android / Chrome: navigator.vibrate works, real patterns below.
// - iPhone Safari and installed PWA: navigator.vibrate does not exist.
//   iOS 17.4+ fires a system haptic when a native switch input
//   (<input type="checkbox" switch>) toggles, so we keep one hidden
//   switch and click its label on the user's tap. That is a side
//   effect, not an API: best-effort only, one light tick, no control
//   over strength or pattern, and Apple could remove it. Older iOS
//   gets nothing. It must never break or delay a tap, so every path
//   is wrapped and failures are silent.
//
// Call only from a user gesture (tap handler). Key moments only:
// tab change, set ticked, food logged, workout finished, segmented
// change, primary save. Not every button.

export const HAPTIC_PATTERNS = {
  tap: [8],
  tick: [14],
  success: [12, 45, 20],
  warning: [28, 55, 28],
};

// How many iOS switch ticks stand in for each pattern (strength is
// fixed by iOS, so success/warning just repeat the tick).
const IOS_TICKS = { tap: 1, tick: 1, success: 2, warning: 3 };

const SETTING_KEY = "forge-haptics";
let lastFiredAt = 0;
let switchLabel = null;

export function hapticsEnabled() {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(SETTING_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(SETTING_KEY, on ? "on" : "off");
    }
  } catch {
    // Private mode etc: setting just will not stick.
  }
}

function reducedMotion() {
  try {
    return typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function isIOS() {
  try {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    // iPadOS 13+ reports as MacIntel with touch points.
    return /iphone|ipad|ipod/i.test(ua)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

function iosSwitchTick() {
  const label = ensureSwitch();
  if (label) label.click();
}

function ensureSwitch() {
  try {
    if (switchLabel && switchLabel.isConnected) return switchLabel;
    if (typeof document === "undefined" || !document.body) return null;
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    // Rendered but invisible: display:none switches do not tick.
    label.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    switchLabel = label;
    return label;
  } catch {
    return null;
  }
}

// Test hook: forget the cached switch element.
export function _resetHapticsForTests() {
  switchLabel = null;
  lastFiredAt = 0;
}

export function haptic(kind = "tap") {
  try {
    if (!hapticsEnabled() || reducedMotion()) return false;
    const pattern = HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.tap;
    // Nested handlers (button inside a tappable row) must not double-fire.
    const now = Date.now();
    if (now - lastFiredAt < 40) return false;
    lastFiredAt = now;

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      return navigator.vibrate(pattern.length === 1 ? pattern[0] : pattern) !== false;
    }
    if (isIOS()) {
      const ticks = IOS_TICKS[kind] || 1;
      iosSwitchTick();
      for (let i = 1; i < ticks; i += 1) {
        setTimeout(iosSwitchTick, i * 90);
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
