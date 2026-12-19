import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { TermsPrivacyPage } from "./TermsPrivacy.jsx";
import { TERMS_SECTIONS } from "./termsPrivacy.js";
import { PaymentsTab } from "../payments/PaymentsTab.jsx";
import { PaymentLockedScreen } from "../auth/PaymentLockedScreen.jsx";

describe("Terms & Privacy", () => {
  it("covers the gaps: 18+, PAR-Q, payment arranged directly, no auto-renew, data, processors, deletion, copyright", () => {
    const text = TERMS_SECTIONS.flatMap((s) => [s.title, ...s.body]).join(" ");
    for (const phrase of [
      "18 or older", "PAR-Q", "not medical advice", "arranged directly with Coach Denis", "auto-renews",
      "10 hours", "15 or more minutes late", "do not roll over", "no refunds",
      "signature", "never shared", "Supabase", "Vercel", "YouTube",
      "no session replay", "delete your account", "copyright", "United Arab Emirates",
    ]) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toContain("—");
    expect(text.toLowerCase()).not.toMatch(/cash|bank|card/);
    expect(text.toLowerCase()).not.toContain("paypal");
  });

  it("renders the page with a heading and signed Coach Denis", () => {
    const html = renderToString(<TermsPrivacyPage />);
    expect(html).toContain("Terms &amp; Privacy");
    expect(html).toContain("Signed, Coach Denis");
  });
});

describe("payment due, no method named, no checkout", () => {
  const client = {
    id: "c1", name: "Sara", price: 250, paymentPaid: false,
    paymentDueDate: "2027-01-10", profile: { packageName: "Online coaching" },
  };

  it("client Payments shows payment due and a terms link, no method, no checkout", () => {
    const html = renderToString(
      <PaymentsTab client={client} updateClient={() => {}} isCoach={false} onOpenTerms={() => {}} />,
    );
    expect(html).toContain("Payment due:");
    expect(html).toContain("arrange payment with you directly");
    expect(html).toContain("nothing auto-renews");
    expect(html.toLowerCase()).not.toMatch(/cash|bank|card/);
    expect(html).toContain("Terms, privacy and coaching policies");
    expect(html.toLowerCase()).not.toContain("paypal");
  });

  it("overdue lock screen points to Coach Denis, no checkout", () => {
    const html = renderToString(<PaymentLockedScreen client={client} overdueDays={9} />);
    expect(html).toContain("Access paused");
    expect(html).toContain("Payment due:");
    expect(html.toLowerCase()).not.toMatch(/cash|bank|card/);
    expect(html).toContain("Message Coach Denis");
    expect(html.toLowerCase()).not.toContain("paypal");
  });
});
