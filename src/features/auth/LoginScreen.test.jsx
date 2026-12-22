import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToString } from "react-dom/server";

vi.mock("../../supabaseClient.js", () => ({ supabase: { auth: {}, functions: {} } }));

import { LoginScreen } from "./LoginScreen.jsx";

function renderAt(href) {
  globalThis.window = { location: { href, origin: "https://app.forgeperformance.online" }, innerWidth: 390, addEventListener: () => {}, removeEventListener: () => {} };
  return renderToString(<LoginScreen onReady={() => {}} />);
}

afterEach(() => { delete globalThis.window; });

describe("sign-in direct, invite password only (Denis, 2026-12-22)", () => {
  it("signed out lands on sign-in, no video welcome", () => {
    const html = renderAt("https://app.forgeperformance.online/");
    expect(html).toContain("Results that matter");
    expect(html).toContain("Continue");
    expect(html).not.toMatch(/Set your|Perfect your|See your|\.mp4/);
  });

  it("invite link: email pre-filled read-only, password to choose, code never shown", () => {
    const html = renderAt("https://app.forgeperformance.online/?invite=ABC123&email=sara%40example.com");
    expect(html).toContain("Create your account");
    expect(html).toContain("Email");
    expect(html).toContain("sara@example.com");
    expect(html).toMatch(/readOnly|readonly/i);
    expect(html).toContain("Password");
    expect(html).toContain("Create account");
    expect(html).not.toContain("Invite code");
    expect(html).not.toContain("ABC123");
    expect(html).not.toMatch(/filled|already in/i);
  });

  it("older invite link without email still opens password-only", () => {
    const html = renderAt("https://app.forgeperformance.online/?invite=ABC123");
    expect(html).toContain("Create your account");
    expect(html).toContain("Password");
    expect(html).not.toContain("Invite code");
    expect(html).not.toContain("ABC123");
  });

  it("manual invite entry without a link code still shows the code field", () => {
    // No invite in URL starts at login; the create-account path is the
    // manual route. A too-short link code also falls back to the field.
    const html = renderAt("https://app.forgeperformance.online/?invite=AB");
    expect(html).toContain("Invite code");
    expect(html).toContain("Password");
  });
});
