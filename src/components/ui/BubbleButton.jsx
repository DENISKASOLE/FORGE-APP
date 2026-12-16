import { BRAND } from "../../theme/tokens.js";

// Denis, 2026-12-16 (revised same day): Back is a liquid-glass pill
// with the word visible - "‹ Back" - on every screen that has it;
// chevron-only was not clear enough. 44px tall, aria-label Back. It
// goes to the previous screen (navHistory), never a fixed destination.
// Exit in the logger stays its own labelled pill; Close is X.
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

export function BackButton({ onClick, disabled = false, style = {}, label = "Back", ...rest }) {
  return (
    <button
      type="button"
      data-back-bubble="true"
      className="liquid-glass"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{
        ...bubbleStyle,
        height: 44,
        minHeight: 44,
        padding: "0 16px 0 10px",
        gap: 2,
        borderRadius: 999,
        color: "var(--ink)",
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        ...style,
      }}
      {...rest}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      {label}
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
