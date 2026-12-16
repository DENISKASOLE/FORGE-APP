import { describe, it, expect } from "vitest";
import { INJURY_AREAS, ALLERGY_ITEMS, injuriesSummary, allergiesSummary, emergencySummary, dobLabel } from "./profileFields.js";

describe("profileFields", () => {
  it("injury and allergy chip lists match Denis's list", () => {
    expect(INJURY_AREAS).toEqual(["Knee", "Shoulder", "Lower back", "Neck", "Hip", "Ankle"]);
    expect(ALLERGY_ITEMS).toEqual(["Peanuts", "Shellfish", "Dairy", "Eggs", "Gluten", "Soy", "Fish"]);
  });
  it("summaries join chips and free text, None only when said", () => {
    expect(injuriesSummary({ injuryAreas: ["Knee"], injuries: "Left knee pain deep squats" })).toBe("Knee · Left knee pain deep squats");
    expect(injuriesSummary({ injuriesNone: true })).toBe("None");
    expect(injuriesSummary({})).toBe("");
    expect(allergiesSummary({ allergyItems: ["Peanuts", "Dairy"] })).toBe("Peanuts · Dairy");
    expect(allergiesSummary({ allergiesNone: true })).toBe("None");
    expect(allergiesSummary({ allergies: "none" })).toBe("");
  });
  it("emergency contact and dob labels", () => {
    expect(emergencySummary({ emergencyContactName: "Sam", emergencyContactPhone: "+971 50 000 0000" })).toBe("Sam · +971 50 000 0000");
    expect(emergencySummary({})).toBe("");
    expect(dobLabel("1996-05-10", 30)).toBe("10 May 1996 · 30");
    expect(dobLabel("", null)).toBe("");
  });
});
