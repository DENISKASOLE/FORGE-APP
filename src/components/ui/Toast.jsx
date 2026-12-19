import { useEffect, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { humanError } from "../../lib/humanError.js";

// Minimal event-bus toast system: call showToast() from anywhere (no hooks,
// no context/provider wiring through the tree) and mount <ToastHost /> once
// near the app root to render whatever's currently showing.
let listeners = [];
export function showToast(message, type = "info") {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const clean = type === "error" ? humanError(message, "Something went wrong. Check your connection and try again.") : message;
  listeners.forEach((fn) => fn({ id, message: clean, type }));
  return id;
}

const TYPE_COLOR = { success: BRAND.green, error: BRAND.red, warn: BRAND.yellow, info: BRAND.gold };
const TYPE_ICON = { success: "✓", error: "✕", warn: "!", info: "ℹ" };

export function ToastHost() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    function onToast(t) {
      setToasts((prev) => [...prev, t]);
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== t.id)), t.type === "error" ? 7000 : 4200);
    }
    listeners.push(onToast);
    return () => { listeners = listeners.filter((f) => f !== onToast); };
  }, []);
  function dismiss(id) { setToasts((prev) => prev.filter((t) => t.id !== id)); }
  if (toasts.length === 0) return null;
  return (
    <div aria-live="polite" aria-atomic="false" style={{ position: "fixed", top: "max(14px, env(safe-area-inset-top))", left: 0, right: 0, zIndex: 2000, display: "grid", justifyItems: "center", gap: 8, padding: "0 14px", pointerEvents: "none" }}>
      {toasts.map((t) => {
        const color = TYPE_COLOR[t.type] || TYPE_COLOR.info;
        return (
          <button type="button" aria-label={`Dismiss: ${t.message}`} key={t.id} onClick={() => dismiss(t.id)} className="liquid-glass-strong" style={{ pointerEvents: "auto", cursor: "pointer", width: "100%", maxWidth: 420, borderLeft: `2px solid ${color}`, borderRadius: 999, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, animation: "forge-toast-in .18s ease-out" }}>
            <div style={{ width: 20, height: 20, borderRadius: "50%", background: `color-mix(in srgb, ${color} 22%, transparent)`, color, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{TYPE_ICON[t.type] || TYPE_ICON.info}</div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontSize: 13, fontWeight: 600, lineHeight: 1.35, minWidth: 0, textAlign: "left" }}>{t.message}</div>
          </button>
        );
      })}
    </div>
  );
}
