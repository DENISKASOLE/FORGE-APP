import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { SettingsProfileHeader } from "../../components/ui/SettingsList.jsx";
import { COACHING_POLICIES } from "./policies.js";
import { CoachingPoliciesSheet } from "./CoachingPolicies.jsx";
import { buildScreeningPdf } from "./pdf.js";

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
    // No green/teal colour anywhere in the document builder.
    expect(source.toLowerCase()).not.toMatch(/green|teal|0\.05, 0\.37|14, 94, 90/);
  });
});
