import { describe, it, expect } from "vitest";
import { AGREEMENT_SECTIONS, createAgreement, latestAgreement } from "./agreements.js";
import { spendSession, sessionsLeft } from "./sessionLedger.js";

const client = () => ({ id: "c", name: "Arun Kumar", phone: "050", email: "a@b.c", packages: [{ id: "p", total: 36, used: 15, price: 9000 }] });

describe("agreements", () => {
  it("keeps Denis approved sections and key clauses", () => {
    expect(AGREEMENT_SECTIONS).toHaveLength(14);
    const all = AGREEMENT_SECTIONS.map(([t, b]) => `${t} ${b}`).join(" ");
    expect(all).toContain("at least 10 hours before");
    expect(all).toContain("15 minutes late or more");
    expect(all).toContain("saved on the device and syncs later");
    expect(all).toContain("You can access them in the forge app.");
  });
  it("links active package without duplicating, stores both signatures", () => {
    const { client: next, agreement } = createAgreement(client(),
      { useActivePackage: true, price: 9000, place: "Home", startDate: "2027-01-02", expiryDate: "2027-04-02", paidNote: "1 Jan, transfer" },
      { coach: "data:image/png;base64,AAA", client: "data:image/png;base64,BBB" },
      new Date("2027-01-01T10:00:00Z"));
    expect(next.packages).toHaveLength(1);
    expect(agreement.packageId).toBe("p");
    expect(agreement.totalSessions).toBe(36);
    expect(agreement.coachSignature).toContain("AAA");
    expect(agreement.clientSignature).toContain("BBB");
    expect(latestAgreement(next).id).toBe(agreement.id);
  });
  it("creates a new package when not using the active one", () => {
    const { client: next, agreement } = createAgreement(client(),
      { useActivePackage: false, totalSessions: 12, price: 3000, place: "Gym" },
      { coach: "x", client: "y" });
    expect(next.packages).toHaveLength(2);
    expect(next.packages[0]).toMatchObject({ total: 12, used: 0, price: 3000 });
    expect(agreement.packageId).toBe(next.packages[0].id);
  });
});

describe("signed session spend", () => {
  it("stores signature, place, workout, session number and deducts once", () => {
    const sig = "data:image/png;base64,CCC";
    const first = spendSession(client(), { date: "2027-01-02", time: "9:00 PM", signature: sig, place: "Home gym", workout: "Lower strength", now: new Date("2027-01-02T21:00:00Z") });
    expect(sessionsLeft(first.client)).toBe(20);
    expect(first.event).toMatchObject({ signature_data_url: sig, place: "Home gym", workout: "Lower strength", sessionNumber: 16, packageId: "p" });
    expect(first.event.signed_at).toBeTruthy();
    const retry = spendSession(first.client, { date: "2027-01-02", time: "9:00 PM", signature: sig, place: "Home gym", workout: "Lower strength" });
    expect(retry.duplicate).toBe(true);
    expect(sessionsLeft(retry.client)).toBe(20);
    expect(retry.client.sessionLedger.events).toHaveLength(1);
  });
});
