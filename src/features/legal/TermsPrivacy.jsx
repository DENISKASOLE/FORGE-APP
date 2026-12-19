import { BRAND } from "../../theme/tokens.js";
import { Card } from "../../components/ui/Card.jsx";
import { Sheet, SHEET_ABOVE_DOCK } from "../../components/ui/Sheet.jsx";
import { TERMS_SECTIONS, TERMS_UPDATED } from "./termsPrivacy.js";

// Terms & Privacy (Denis, 2026-12-20). One content source, two shells:
// a full page from Settings (labelled Back comes from the client shell)
// and a sheet from invite sign up and Payments. Minimal Forge design:
// cream canvas, white grouped card, hairlines, small grey labels.
export function TermsPrivacyContent() {
  return (
    <div>
      <div style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, lineHeight: 1.6, marginBottom: 14 }}>
        Last updated {TERMS_UPDATED}. Plain language, no small print tricks. Questions, message Coach Denis.
      </div>
      <Card style={{ padding: "4px 16px" }}>
        {TERMS_SECTIONS.map((section, i) => {
          const showGroup = i === 0 || TERMS_SECTIONS[i - 1].group !== section.group;
          return (
            <div key={section.title} style={{ padding: "14px 0", borderBottom: i < TERMS_SECTIONS.length - 1 ? `${BRAND.hairline} solid ${BRAND.lineSoft}` : "none" }}>
              {showGroup && (
                <div style={{ fontFamily: BRAND.sans, fontSize: 10.5, fontWeight: 800, letterSpacing: "0.13em", textTransform: "uppercase", color: BRAND.dim, marginBottom: 6 }}>
                  {section.group}
                </div>
              )}
              <h2 style={{ fontFamily: BRAND.display, fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em", color: BRAND.text, margin: "0 0 6px" }}>{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} style={{ fontFamily: BRAND.sans, fontSize: 13.5, lineHeight: 1.6, color: BRAND.muted, margin: "0 0 8px" }}>{paragraph}</p>
              ))}
            </div>
          );
        })}
      </Card>
      <div style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, textAlign: "center", marginTop: 16 }}>
        Signed, Coach Denis
      </div>
    </div>
  );
}

export function TermsPrivacyPage() {
  return (
    <div>
      <h1 style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text, margin: "2px 0 14px" }}>
        Terms &amp; Privacy
      </h1>
      <TermsPrivacyContent />
    </div>
  );
}

export function TermsPrivacySheet({ onClose, aboveDock = false }) {
  return (
    <Sheet title="Terms & Privacy" onClose={onClose} bottomOffset={aboveDock ? SHEET_ABOVE_DOCK : "0px"}>
      <TermsPrivacyContent />
    </Sheet>
  );
}
