// Haptic feedback (Denis, 2026-12-17: the HubFit tap feel).
// Automatic, always on, no Settings toggle (Denis, same evening:
// phone test felt nothing and he wants no button for it).
//
// Platform reality, honestly:
// - Android / Chrome: navigator.vibrate works, real patterns below,
//   fired synchronously inside the tap handler.
// - iPhone Safari and installed PWA: navigator.vibrate does not
//   exist. iOS 17.4+ plays a system tick when a native switch
//   (<input type="checkbox" switch>) toggles, BUT since iOS 26.5
//   WebKit only plays it when the user's own finger tap toggles the
//   switch. A scripted label.click() is untrusted and now silent,
//   which is exactly why Denis felt nothing: the first build clicked
//   a hidden label from JavaScript. The working technique is a
//   transparent switch label laid over the tap target itself
//   (components/ui/HapticTap.jsx), so the real tap lands on the
//   label, flips the switch and ticks, then forwards to the button.
//   One fixed-strength tick per tap, no patterns, and Apple could
//   still remove it. Older iOS (<17.4) gets nothing.
// - Dragging across tabs cannot tick per tab on iPhone (no new real
//   tap per tab); Android still ticks per tab crossed. The press
//   itself ticks once on iPhone because the finger lands on a label.
//
// haptic() below is therefore the Android path only; on iPhone it
// returns false and the overlay does the work. Never throws, never
// delays a tap. prefers-reduced-motion is respected (standard
// accessibility signal; Denis asked for automatic, not forced).

export const HAPTIC_PATTERNS = {
  tap: [8],
  tick: [14],
  success: [12, 45, 20],
  warning: [28, 55, 28],
};

let lastFiredAt = 0;

function reducedMotion() {
  try {
    return typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// True where the switch-overlay technique is the only haptic path:
// iPhone/iPad Safari or PWA (no navigator.vibrate). HapticTap uses
// this to decide whether to render its transparent label at all, so
// Android/desktop DOM stays clean.
export function isIOSHaptics() {
  try {
    if (typeof navigator === "undefined") return false;
    if (typeof navigator.vibrate === "function") return false;
    const ua = navigator.userAgent || "";
    // iPadOS 13+ reports as MacIntel with touch points.
    return /iphone|ipad|ipod/i.test(ua)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

// Test hook: forget the anti-spam timestamp.
export function _resetHapticsForTests() {
  lastFiredAt = 0;
}

export function haptic(kind = "tap") {
  try {
    if (reducedMotion()) return false;
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
      // iPhone: tick comes from the HapticTap overlay under the
      // finger, never from script. Nothing to do here.
      return false;
    }
    const pattern = HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.tap;
    // Synchronous anti-spam only: nested handlers (button inside a
    // tappable row) must not double-fire. The first tick of a tap
    // always fires immediately, inside the gesture.
    const now = Date.now();
    if (now - lastFiredAt < 30) return false;
    lastFiredAt = now;
    return navigator.vibrate(pattern.length === 1 ? pattern[0] : pattern) !== false;
  } catch {
    return false;
  }
}
