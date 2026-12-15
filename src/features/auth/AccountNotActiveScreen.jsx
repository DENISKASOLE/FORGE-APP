import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";

export function AccountNotActiveScreen({ onBackToLogin }) {
  return (
    <div className="cinematic-bg" style={{ minHeight: "100dvh", color: BRAND.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 380, textAlign: "center" }}>
        <div style={{ fontFamily: BRAND.display, color: BRAND.text, fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em" }}>Forge</div>
        <Card style={{ marginTop: 26, padding: 26 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "color-mix(in srgb, var(--accent) 14%, transparent)", display: "grid", placeItems: "center", margin: "0 auto 18px" }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke={BRAND.dim} strokeWidth="2" /><path d="M4 21C4 16.5 7.5 14 12 14C16.5 14 20 16.5 20 21" stroke={BRAND.dim} strokeWidth="2" strokeLinecap="round" /><line x1="4" y1="4" x2="20" y2="20" stroke={BRAND.dim} strokeWidth="2" /></svg>
          </div>
          <div style={{ fontFamily: BRAND.display, fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text, marginBottom: 10 }}>This account is no longer active</div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, fontWeight: 400, lineHeight: 1.6, marginBottom: 20 }}>We couldn't find an active client profile for this login. If you think this is a mistake, reach out to your coach directly.</div>
          <div className="glass-soft" style={{ padding: 12, marginBottom: 22 }}>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11.5, fontWeight: 700 }}>Contact</div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontSize: 14, fontWeight: 500, marginTop: 4 }}>Denis &middot; +971 567 088 638</div>
          </div>
          <Button onClick={onBackToLogin} style={{ width: "100%" }}>Back to login</Button>
        </Card>
      </div>
    </div>
  );
}
