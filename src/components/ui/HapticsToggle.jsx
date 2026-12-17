import { useState } from "react";
import { haptic, hapticsEnabled, setHapticsEnabled } from "../../lib/haptics.js";

// Settings toggle for tap vibration (Denis, 2026-12-17). Stored on
// this phone only, default on. Turning it on fires one tick so the
// client feels what they just enabled.
export function HapticsToggle() {
  const [on, setOn] = useState(() => hapticsEnabled());
  function toggle() {
    const next = !on;
    setOn(next);
    setHapticsEnabled(next);
    if (next) haptic("tick");
  }
  return (
    <button
      onClick={toggle}
      role="switch"
      aria-checked={on}
      aria-label="Haptics"
      style={{
        width: 52, height: 32, borderRadius: 999, border: "none", padding: 3,
        background: on ? "var(--accent)" : "var(--chip)",
        cursor: "pointer", flexShrink: 0, display: "flex",
        justifyContent: on ? "flex-end" : "flex-start",
        transition: "background .2s ease",
      }}
    >
      <span style={{ width: 26, height: 26, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,.25)" }} />
    </button>
  );
}
