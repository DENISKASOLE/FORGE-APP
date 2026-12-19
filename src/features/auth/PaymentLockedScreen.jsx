import { BRAND } from "../../theme/tokens.js";
import { Card } from "../../components/ui/Card.jsx";
import { openWhatsApp } from "../../lib/externalLinks.js";

// Overdue lockout. Payment is arranged directly with Coach Denis
// outside the app (Denis, 2026-12-20), so no checkout here: once paid,
// returns on the next refresh. Nothing auto-renews.
export function PaymentLockedScreen({ client, overdueDays }) {
  return (
    <div className="cinematic-bg" style={{ minHeight: "100dvh", color: BRAND.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 380, textAlign: "center" }}>
        <div style={{ fontFamily: BRAND.display, color: BRAND.text, fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em" }}>Forge</div>
        <Card style={{ marginTop: 26, padding: 26 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "color-mix(in srgb, var(--accent) 14%, transparent)", display: "grid", placeItems: "center", margin: "0 auto 18px" }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="9" rx="2" stroke={BRAND.dim} strokeWidth="2" /><path d="M8 11V7a4 4 0 018 0v4" stroke={BRAND.dim} strokeWidth="2" strokeLinecap="round" /></svg>
          </div>
          <div style={{ fontFamily: BRAND.display, fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text, marginBottom: 10 }}>Access paused</div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, fontWeight: 400, lineHeight: 1.6, marginBottom: 18 }}>
            Your payment is {overdueDays} days overdue, so your account has been paused.
            {client.price ? ` Payment due: $${client.price}. Coach Denis will arrange payment with you directly, then mark you paid and reopen your account.` : " Coach Denis will arrange payment with you directly, then mark you paid and reopen your account."}
          </div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, lineHeight: 1.6, marginBottom: 22 }}>
            Nothing is taken automatically and nothing auto-renews. Already paid? Message Coach Denis and he will sort it.
          </div>

          <button
            onClick={() => openWhatsApp("971567088638")}
            className="pressable"
            style={{ width: "100%", height: 50, background: BRAND.btnBg, border: "none", borderRadius: "var(--radius-control)", fontFamily: BRAND.sans, fontWeight: 700, fontSize: 15, color: BRAND.btnInk, cursor: "pointer" }}
          >
            Message Coach Denis
          </button>
        </Card>
      </div>
    </div>
  );
}
