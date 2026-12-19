import { describe, expect, it } from "vitest";
import { inviteCodeFromUrl, validateInviteSignup } from "./inviteSignup.js";

describe("invite signup", () => {
  it("prefills the invite code from the link Denis sends", () => {
    expect(inviteCodeFromUrl("https://app.forgeperformance.online/?invite=abc123")).toBe("ABC123");
    expect(inviteCodeFromUrl("https://app.forgeperformance.online/")).toBe("");
    expect(inviteCodeFromUrl("not a url")).toBe("");
  });

  it("requires email first, then code, then a real password", () => {
    expect(validateInviteSignup({ email: "", code: "ABC123", password: "secret1" }).error).toMatch(/email/);
    expect(validateInviteSignup({ email: "a@b", code: "ABC123", password: "secret1" }).error).toMatch(/email/);
    expect(validateInviteSignup({ email: "a@b.com", code: "", password: "secret1" }).error).toMatch(/invite code/);
    expect(validateInviteSignup({ email: "a@b.com", code: "ABC123", password: "123" }).error).toMatch(/6 characters/);
  });

  it("normalizes email and code for the claim", () => {
    expect(validateInviteSignup({ email: "  Client@Example.com ", code: " abc123 ", password: "secret1" }))
      .toEqual({ email: "client@example.com", code: "ABC123", password: "secret1" });
  });
});
