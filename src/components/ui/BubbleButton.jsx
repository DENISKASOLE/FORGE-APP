import { BRAND } from "../../theme/tokens.js";

// Denis, 2026-12-16: every Back / Exit / Close in the app gets a bubble
// so it is readable over scrolling content and easy to find. Same day,
// second pass: the bubble is iPhone liquid glass (.liquid-glass in
// theme.css - translucent, backdrop blur+saturate, bright top edge,
// soft shadow), teal text for Back/Exit, 44px tap target, light+dark
// through the theme tokens. Material lives in CSS so no screen drifts.
export const bubbleStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  minHeight: 44,
  padding: "0 16px",
  borderRadius: 999,
  color: "var(--accent)",
  fontFamily: BRAND.sans,
  fontSize: 15,
  fontWeight: 700,
  lineHeight: 1,
  cursor: "pointer",
  flexShrink: 0,
  whiteSpace: "nowrap",
};

export function BackButton({ children = "‹ Back", onClick, disabled = false, style = {}, ...rest }) {
  return (
    <button
      type="button"
      data-back-bubble="true"
      className="liquid-glass"
      onClick={onClick}
      disabled={disabled}
      style={{ ...bubbleStyle, opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer", ...style }}
      {...rest}
    >
      {children}
    </button>
  );
}

// Circular bubble for sheet/modal close X.
export function CloseButton({ onClick, disabled = false, style = {}, label = "Close", ...rest }) {
  return (
    <button
      type="button"
      data-close-bubble="true"
      className="liquid-glass"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{
        ...bubbleStyle,
        width: 44,
        height: 44,
        minHeight: 44,
        padding: 0,
        borderRadius: "50%",
        color: "var(--ink-2)",
        fontSize: 15,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        ...style,
      }}
      {...rest}
    >
      ✕
    </button>
  );
}
