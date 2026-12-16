import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProfileTab } from "./ProfileTab.jsx";
import { emptyProfile } from "../../lib/clientData.js";

const client = {
  id: "c1", name: "DENIS", phone: "+971 56 708 8638", weight: 76, color: "#0E5E5A",
  profile: {
    ...emptyProfile(),
    sex: "Male", heightCm: 180, birthday: "1996-05-10",
    goals: ["Muscle Gain", "General Fitness"], trainingExperience: "3+ years",
    injuriesNone: true, allergiesNone: true,
    emergencyContactName: "Sam", emergencyContactPhone: "+971 50 000 0000",
  },
  healthScreening: { signed_at: "2026-08-29T10:00:00Z", signed_name: "Denis", screening_version: "2026-08-27-parq-v1" },
};

describe("ProfileTab", () => {
  it("grouped Profile, Coaching, Contact, then PAR-Q below, no goal chips on top", () => {
    const html = renderToString(<ProfileTab client={client} updateClient={() => {}} isCoach={false} />);
    for (const label of ["Profile", "Name", "Sex", "Male", "Height", "180 cm", "Date of birth", "Coaching", "Goal", "Muscle Gain + General Fitness", "Training experience", "Injuries / limitations", "Food allergies", "Contact", "Phone", "Emergency contact", "Health screening", "PAR-Q", "Signed 29 Aug 2026", "SIGNED ✓", "View signed copy (PDF)"]) {
      expect(html).toContain(label);
    }
    // Coaching policies moved to Settings (Denis, 2026-12-16); PAR-Q stays.
    expect(html).not.toContain("Coaching policies");
    // No repetitive "Client profile" title inside the profile.
    expect(html).not.toContain("Client profile");
    // PAR-Q sits below the profile sections, never above them.
    expect(html.indexOf("Health screening")).toBeGreaterThan(html.indexOf("Emergency contact"));
    // The old long list is gone.
    for (const gone of ["What usually gets in the way", "How do you like to be motivated", "What are you working toward", "Weight (kg)"]) {
      expect(html).not.toContain(gone);
    }
  });
  it("coach sees the same fields plus coach-only block and PAR-Q status", () => {
    const html = renderToString(<ProfileTab client={{ ...client, healthScreening: null }} updateClient={() => {}} isCoach />);
    expect(html).toContain("Coach only");
    expect(html).toContain("Private coach notes");
    expect(html).toContain("PAR-Q");
  });
});
