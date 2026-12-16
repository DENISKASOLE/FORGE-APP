import { BRAND } from "../../theme/tokens.js";

// Denis, 2026-12-16: Back is HubFit style - a circular liquid-glass
// button, chevron symbol only, no words ("Back to Home" is gone
// app-wide), 44px tap target, aria-label for screen readers. It goes
// to the previous screen (navHistory), never a fixed destination.
// Exit in the logger stays a labelled pill for safety; Close is X.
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
        width: 44,
        height: 44,
        minWidth: 44,
        padding: 0,
        borderRadius: "50%",
        color: "var(--ink)",
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        ...style,
      }}
      {...rest}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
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
