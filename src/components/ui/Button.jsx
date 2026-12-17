import { BRAND } from "../../theme/tokens.js";
import { haptic } from "../../lib/haptics.js";
import { HapticTap } from "./HapticTap.jsx";

export function Button({ children, onClick, variant = "gold", type = "button", disabled = false, style = {} }) {
  const bg = variant === "ghost" ? "transparent" : variant === "red" ? BRAND.redBg : variant === "dark" ? BRAND.card2 : BRAND.btnBg;
  const color = variant === "ghost" ? BRAND.text : variant === "red" ? BRAND.red : variant === "dark" ? BRAND.text : BRAND.btnInk;
  const bordered = variant === "ghost" || variant === "dark" || variant === "red";
  return (
    <button type={type} disabled={disabled} onClick={(e) => { if (variant === "gold") haptic("tap"); onClick?.(e); }} style={{ fontFamily: BRAND.sans, background: bg, color, border: bordered ? `${BRAND.hairline} solid ${BRAND.line}` : "none", borderRadius: BRAND.radiusControl, padding: "14px 18px", fontWeight: 700, fontSize: 14, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, minWidth: 0, maxWidth: "100%", flexShrink: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", boxShadow: variant === "gold" ? "inset 0 1px 0 rgba(255,255,255,.5), 0 6px 20px color-mix(in srgb, var(--accent) 24%, transparent)" : "inset 0 1px 0 var(--glass-hi)", position: "relative", ...style }}>
      {children}
      {variant === "gold" && !disabled && <HapticTap />}
    </button>
  );
}
