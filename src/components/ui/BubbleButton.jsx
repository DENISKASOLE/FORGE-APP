import { BRAND } from "../../theme/tokens.js";

// Denis, 2026-12-16: every Back / Exit / Close in the app gets a bubble
// (pill background) so it is readable over scrolling content and easy to
// find, same language as the logger Exit pill. One shared style so no
// screen drifts back to plain text: chip surface, hairline border,
// radius 999, teal text for Back/Exit, 44px tap target, light+dark
// through the theme tokens.
export const bubbleStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  minHeight: 44,
  padding: "0 16px",
  borderRadius: 999,
  background: "var(--chip)",
  border: "1px solid var(--line-strong)",
  boxShadow: "0 6px 18px -10px rgba(60,45,30,.35)",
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
