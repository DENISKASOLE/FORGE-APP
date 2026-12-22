import { describe, expect, it } from "vitest";
import {
  applyClientType, badgeForType, initialPackage, normalizeClientType, validateClientSetup,
} from "./clientTypes.js";

describe("client types", () => {
  it("existing clients keep their type, unknown defaults in-person coach-led", () => {
    expect(normalizeClientType({ clientType: "1:1" })).toBe("1:1");
    expect(normalizeClientType({ clientType: "Online" })).toBe("Online");
    expect(normalizeClientType({})).toBe("1:1");
    expect(normalizeClientType({ clientType: "whatever" })).toBe("1:1");
  });

  it("legacy self-guided access reads as Self-guided type", () => {
    expect(normalizeClientType({ accessMode: "self-guided" })).toBe("Self-guided");
    expect(normalizeClientType({ clientType: "Self-guided" })).toBe("Self-guided");
  });

  it("type maps to access mode and badge", () => {
    expect(applyClientType({}, "1:1").accessMode).toBe("coach-led");
    expect(applyClientType({}, "Online").accessMode).toBe("coach-led");
    expect(applyClientType({}, "Self-guided").accessMode).toBe("self-guided");
    expect(badgeForType("1:1")).toBe("IN-PERSON");
    expect(badgeForType("Online")).toBe("ONLINE");
    expect(badgeForType("Self-guided")).toBe("SELF-GUIDED");
  });

  it("switching type preserves setup for the other types and history fields", () => {
    const p = applyClientType({ notes: "keep", clientSetup: { packageSessions: 12 } }, "Self-guided", { accessStart: "2026-12-22", accessWeeks: 8 });
    expect(p.notes).toBe("keep");
    expect(p.clientSetup.packageSessions).toBe(12);
    const back = applyClientType(p, "1:1");
    expect(back.clientSetup.accessStart).toBe("2026-12-22");
    expect(back.accessMode).toBe("coach-led");
  });

  it("validates each type's setup", () => {
    expect(validateClientSetup({ name: "" })).toMatch(/name/);
    expect(validateClientSetup({ name: "A", email: "nope" })).toMatch(/email/);
    expect(validateClientSetup({ name: "A" })).toMatch(/email/);
    expect(validateClientSetup({ name: "A", email: "" })).toMatch(/email/);
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "1:1", clientSetup: { packageSessions: "" } } })).toBe("");
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "1:1", clientSetup: { packageSessions: 0 } } })).toMatch(/sessions/);
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "1:1", clientSetup: { packageSessions: 12, packageExpiry: "2027-03-01" } } })).toBe("");
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "Online", clientSetup: { checkInDay: "Saturday", reviewRhythm: "Weekly" } } })).toBe("");
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "Online", clientSetup: { checkInDay: "Funday" } } })).toMatch(/check-in day/);
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "Self-guided", clientSetup: { accessStart: "", accessWeeks: 8 } } })).toMatch(/access starts/);
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "Self-guided", clientSetup: { accessStart: "2026-12-22", accessWeeks: 8 } } })).toBe("");
    expect(validateClientSetup({ name: "A", email: "a@example.com", profile: { clientType: "Self-guided", clientSetup: { accessStart: "2026-12-22", accessWeeks: 0 } } })).toMatch(/weeks/);
  });

  it("initial package only for one-on-one with sessions", () => {
    const form = { profile: { clientType: "1:1", price: 2500, clientSetup: { packageSessions: 12, packageExpiry: "2027-03-01" } } };
    expect(initialPackage(form, "p1")).toEqual({ id: "p1", name: "12 Session Pack", total: 12, used: 0, price: 2500, paid: false, expiry: "2027-03-01" });
    expect(initialPackage({ profile: { clientType: "1:1", clientSetup: { packageSessions: "" } } }, "p2")).toBeNull();
    expect(initialPackage({ profile: { clientType: "Self-guided", clientSetup: { packageSessions: 12 } } }, "p3")).toBeNull();
  });
});
