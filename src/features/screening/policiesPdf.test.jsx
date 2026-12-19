import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { SettingsProfileHeader } from "../../components/ui/SettingsList.jsx";
import { COACHING_POLICIES } from "./policies.js";
import { CoachingPoliciesSheet } from "./CoachingPolicies.jsx";
import { buildScreeningPdf } from "./pdf.js";
import { screeningPdfPlan, imageToRgba } from "./signatureExtract.js";

describe("Settings profile card", () => {
  it("shows first goal only with green Goal: label and ONLINE badge top-right", () => {
    const html = renderToString(
      <SettingsProfileHeader name="DENIS" goal="General Fitness" badge="ONLINE" avatar={<span>D</span>} onClick={() => {}} />
    );
    expect(html).toContain("Goal:");
    expect(html).toContain("General Fitness");
    expect(html).toContain("ONLINE");
    expect(html).not.toContain("Muscle Gain");
    expect(html).toContain("position:absolute");
  });
  it("IN-PERSON badge", () => {
    const html = renderToString(
      <SettingsProfileHeader name="DENIS" goal="Fat Loss" badge="IN-PERSON" avatar={<span>D</span>} onClick={() => {}} />
    );
    expect(html).toContain("IN-PERSON");
    expect(html).toContain("Fat Loss");
  });
});

describe("Coaching policies", () => {
  it("exact approved policies, no communication policy", () => {
    const text = COACHING_POLICIES.map((p) => `${p.title}. ${p.body}`).join("\n");
    expect(text).toBe([
      "Cancellation. 10 hours notice to reschedule. Less than 10 hours, session counts as used.",
      "Late arrival. Session ends at scheduled time. 15+ minutes late counts as missed.",
      "Package expiry. Sessions expire on package expiry date. Unused sessions do not roll over.",
      "Payments. Package paid before first session. No refunds on paid sessions, used or unused, except exceptional cases at Coach Denis's discretion.",
      "Pause. Medical pause with note, package frozen once per package.",
      "Health. Tell me about pain, injury, medication or health changes before training.",
      "Privacy. Photos and measurements stay private, never shared without permission.",
    ].join("\n"));
    expect(text.toLowerCase()).not.toContain("communication");
    const html = renderToString(<CoachingPoliciesSheet onClose={() => {}} />)
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/&#x27;/g, "'");
    expect(html).toContain("Coaching policies");
    for (const p of COACHING_POLICIES) {
      expect(html).toContain(`${p.title}. ${p.body}`);
    }
  });
});

describe("PAR-Q PDF", () => {
  it("builds a PDF and the builder draws black ticks, never [x] or green", async () => {
    const blob = await buildScreeningPdf({
      signedName: "Denis",
      signaturePngBytes: null,
      screeningVersion: "2026-08-27-parq-v1",
      signedAt: "2026-08-29T09:53:30Z",
      answers: { q1: "no", q2: "no", q3: "no", q4: "no", q5: "no", q6: "no", q7: "no" },
      needsClearance: false,
      consents: { accurate: true, dataConsent: true, noGuarantee: true, notMedicalAdvice: true },
    });
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(1000);
    const source = readFileSync(new URL("./pdf.js", import.meta.url), "utf8");
    expect(source).not.toContain("[x]");
    expect(source).toContain("drawTick");
    // No green/teal colour anywhere in the document builder. The lazy
    // pdf-lib rgb() helper names its channels red/green/blue, which is
    // the library colour shape, not a colour choice, so strip that line.
    const withoutRgbHelper = source.split("\n").filter((l) => !l.startsWith("const rgb =")).join("\n");
    expect(withoutRgbHelper.toLowerCase()).not.toMatch(/green|teal|0\.05, 0\.37|14, 94, 90/);
  });

  it("embeds the actual signature image above Signed by", async () => {
    // 1x1 transparent PNG standing in for the signature strokes.
    const png = Uint8Array.from(
      atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII="),
      (c) => c.charCodeAt(0),
    );
    const base = {
      signedName: "ken",
      screeningVersion: "2026-08-27-parq-v1",
      signedAt: "2026-08-29T09:53:30Z",
      answers: { q1: "no", q2: "no", q3: "no", q4: "no", q5: "no", q6: "no", q7: "no" },
      needsClearance: false,
      consents: { accurate: true, dataConsent: true, noGuarantee: true, notMedicalAdvice: true },
    };
    const withSig = new Uint8Array(await (await buildScreeningPdf({ ...base, signaturePngBytes: png })).arrayBuffer());
    const withoutSig = new Uint8Array(await (await buildScreeningPdf({ ...base, signaturePngBytes: null })).arrayBuffer());
    const text = new TextDecoder("latin1").decode(withSig);
    expect(text).toContain("/Subtype /Image");
    expect(withSig.length).toBeGreaterThan(withoutSig.length);
    // Signature drawn before the Signed by line in the builder.
    const source = readFileSync(new URL("./pdf.js", import.meta.url), "utf8");
    expect(source.indexOf("drawImage(sigImage")).toBeLessThan(source.indexOf("Signed by ${signedName"));
  });

  it("old records recover the signature or keep the stored signed PDF, never regenerate without it", () => {
    // New signing: signature on the record.
    expect(screeningPdfPlan({ signature_data_url: "data:image/png;base64,x", answers: {} })).toBe("regenerate");
    // Old ken-style record: answers + stored PDF, no signature field.
    expect(screeningPdfPlan({ pdf_path: "c/s/parq.pdf", answers: { q1: "no" } })).toBe("extract-or-stored");
    // Old record without answers: stored signed PDF as-is.
    expect(screeningPdfPlan({ pdf_path: "c/s/parq.pdf" })).toBe("stored");
    const section = readFileSync(new URL("./HealthScreeningSection.jsx", import.meta.url), "utf8");
    const opener = readFileSync(new URL("./openScreeningPdf.js", import.meta.url), "utf8");
    expect(section).toContain("openScreeningPdf");
    expect(opener).toContain("extractSignaturePngBytes");
    // Policies moved out of the profile Health screening section.
    expect(section).not.toContain("Coaching policies");
  });

  it("converts pdf.js signature pixels to RGBA", () => {
    expect(Array.from(imageToRgba({ width: 1, height: 1, kind: 2, data: new Uint8Array([10, 20, 30]) }))).toEqual([10, 20, 30, 255]);
    expect(Array.from(imageToRgba({ width: 2, height: 1, kind: 1, data: new Uint8Array([0b10000000]) }))).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
  });
});
