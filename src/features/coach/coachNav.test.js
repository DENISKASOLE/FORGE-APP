import { describe, it, expect } from "vitest";
import { COACH_NAV, RESOURCE_ITEMS, BUSINESS_ITEMS, coachNavHome } from "./coachNav.js";
import { clientAttention, sortClientsNeedsFirst } from "./CoachDashboard.jsx";

describe("coach redesign phase 1 nav", () => {
  it("main nav is Today Clients Review Calendar Business Resources", () => {
    expect(COACH_NAV.map((i) => i.label)).toEqual(["Today", "Clients", "Review", "Calendar", "Business", "Resources"]);
  });
  it("resources holds programs and nutrition, business holds money", () => {
    expect(RESOURCE_ITEMS.map((i) => i.key)).toContain("templates");
    expect(RESOURCE_ITEMS.map((i) => i.key)).toContain("nutrition_dashboard");
    expect(BUSINESS_ITEMS.map((i) => i.key)).toContain("finances");
  });
  it("legacy keys map to new homes", () => {
    expect(coachNavHome("home")).toBe("today");
    expect(coachNavHome("tools")).toBe("resources");
    expect(coachNavHome("alerts")).toBe("review");
    expect(coachNavHome("templates")).toBe("resources");
    expect(coachNavHome("finances")).toBe("business");
  });
});

describe("clients needs-you sort", () => {
  const mk = (id, name, extra = {}) => ({ id, name, packages: [], schedule: [], ...extra });
  it("payment/renewal clients come before quiet clients, one reason each", () => {
    const quiet = mk("q", "Aaron");
    const low = mk("l", "Zoe", { packages: [{ id: "p", total: 12, used: 10 }] });
    const sorted = sortClientsNeedsFirst([quiet, low], [], new Date("2026-12-22T09:00:00"));
    expect(sorted[0].name).toBe("Zoe");
    expect(clientAttention(low, []).reason).toBe("Renew soon");
    expect(clientAttention(quiet, [])).toBeNull();
  });
});
