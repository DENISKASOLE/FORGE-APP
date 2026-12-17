import { isIOSHaptics } from "../../lib/haptics.js";

// iPhone haptic overlay (Denis, 2026-12-17). Since iOS 26.5 the
// native switch tick only plays when the user's real finger tap
// toggles the switch; scripted label.click() is silent. So on
// iPhone we lay a transparent <label> holding a switch input over
// the tap target: the finger lands on the label, Safari flips the
// switch and ticks, and we forward the click to the host button
// exactly once. Render inside a position:relative button.
//
// Requirements that make or break it:
// - Label rendered and covering the target (inset 0), NOT
//   display:none / visibility:hidden, opacity is fine.
// - Input rendered at 1x1, opacity 0, pointer-events none, so the
//   finger touches the label, not the switch (touching the switch
//   itself hijacks swipes to drag its thumb and breaks the glass
//   bubble drag).
// - switch attribute present in markup so WebKit renders a native
//   switch control.
// - Click handling: the label click is stopped so it cannot bubble
//   into the button, then host.click() runs the button handler
//   once. The switch's own activation click (target = input) is
//   swallowed, otherwise the handler would run twice.
// - Pointer events are untouched, so press-and-slide drag handlers
//   on ancestors still receive the gesture; their click-capture
//   suppression after a drag also swallows this label's click.
//
// Android/desktop render nothing: navigator.vibrate via haptic()
// covers Android, desktop stays silent.
export function HapticTap() {
  if (!isIOSHaptics()) return null;
  return (
    <label
      aria-hidden="true"
      data-haptic-tap="true"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          e.currentTarget.parentElement?.click();
        }
      }}
      style={{
        position: "absolute", inset: 0, zIndex: 2,
        margin: 0, padding: 0, cursor: "pointer",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <input
        type="checkbox"
        // React passes unknown boolean attributes through; WebKit
        // needs the switch attribute to render the native control.
        switch=""
        tabIndex={-1}
        aria-hidden="true"
        style={{
          position: "absolute", left: 0, top: 0,
          width: 1, height: 1, margin: 0, padding: 0,
          opacity: 0, pointerEvents: "none",
        }}
      />
    </label>
  );
}
