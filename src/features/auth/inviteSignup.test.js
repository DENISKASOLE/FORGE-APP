import { describe, expect, it } from "vitest";
import { inviteCodeFromUrl, inviteEmailFromUrl, validateInviteSignup, isValidClientEmail, cleanClientEmail, inviteLink, inviteMessage, FORGE_EMAIL_INVITE_READY } from "./inviteSignup.js";

describe("invite signup", () => {
  it("prefills the invite code from the link Denis sends", () => {
    expect(inviteCodeFromUrl("https://app.forgeperformance.online/?invite=abc123")).toBe("ABC123");
    expect(inviteCodeFromUrl("https://app.forgeperformance.online/")).toBe("");
    expect(inviteCodeFromUrl("not a url")).toBe("");
  });

  it("signup validates code and password, never email", () => {
    expect(validateInviteSignup({ code: "", password: "secret1" }).error).toMatch(/invite code/);
    expect(validateInviteSignup({ code: "ABC123", password: "123" }).error).toMatch(/6 characters/);
    expect(validateInviteSignup({ code: " abc123 ", password: "secret1" }))
      .toEqual({ code: "ABC123", password: "secret1" });
  });

  it("coach-entered email is validated and normalized as the login", () => {
    expect(isValidClientEmail("")).toBe(false);
    expect(isValidClientEmail("a@b")).toBe(false);
    expect(isValidClientEmail(" Client@Example.com ")).toBe(true);
    expect(cleanClientEmail(" Client@Example.com ")).toBe("client@example.com");
  });

  it("invite link shows coach email pre-filled, WhatsApp is link + set password", () => {
    expect(inviteLink("https://app.forgeperformance.online", "abc123", " Sara@Example.com "))
      .toBe("https://app.forgeperformance.online/?invite=ABC123&email=sara%40example.com");
    expect(inviteLink("https://app.forgeperformance.online", "abc123"))
      .toBe("https://app.forgeperformance.online/?invite=ABC123");
    expect(inviteLink("https://app.forgeperformance.online", "abc123", "not-an-email"))
      .toBe("https://app.forgeperformance.online/?invite=ABC123");
    expect(inviteEmailFromUrl("https://app.forgeperformance.online/?invite=ABC123&email=Sara%40Example.com"))
      .toBe("sara@example.com");
    expect(inviteEmailFromUrl("https://app.forgeperformance.online/?invite=ABC123&email=nope")).toBe("");
    expect(inviteEmailFromUrl("not a url")).toBe("");
    const msg = inviteMessage({ name: "Sara Ali", origin: "https://app.forgeperformance.online", code: "ABC123", email: "sara@example.com" });
    expect(msg).toContain("Hi Sara!");
    expect(msg).toContain("?invite=ABC123&email=sara%40example.com");
    expect(msg).toContain("set your password");
    expect(msg).not.toMatch(/enter your email|filled|invitation code|type.*code/i);
  });

  it("email-from-Forge stays off until a provider is configured", () => {
    expect(FORGE_EMAIL_INVITE_READY).toBe(false);
  });
});
