// Denis, 2026-12-16: main tabs (Home/Train/Fuel/Progress/Me) have the
// bottom bar, so no Back button on them. Me showed "‹ Back to Home";
// sub-screens opened from Me still go back to Me.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ClientView } from "./ClientView.jsx";
import { MemoryRouter } from "react-router-dom";

// Signed PAR-Q on file, so the signup gate lets him straight in.
const client = { name: "DENIS", goals: ["General Fitness"], clientType: "In-person", messages: [], healthScreening: { signed_at: "2026-08-29T10:00:00Z" } };

describe("client main tabs have no Back button", () => {
  it("Me tab shows no Back to Home, bottom bar present", () => {
    const html = renderToString(
      <ClientView client={client} updateClient={() => {}} back={() => {}} refresh={() => {}} isCoach={false} tab="me_hub" setTab={() => {}} />,
    );
    expect(html).not.toContain("Back to Home");
    expect(html).not.toContain("data-back-bubble");
    // Title reads Settings (unified sticky main-tab title); the
    // bottom bar still says Me.
    expect(html).toContain('data-main-tab-title="Settings"');
    expect(html).toContain(">Settings</h1>");
    expect(html).toContain(">Me<");
    expect(html).toContain("Your coaching");
    // Notifications lives in Me under Your coaching (Denis, 2026-12-16).
    expect(html).toContain(">Notifications<");
    expect(html).toContain("Check-ins, sessions, payments");
    // Denis, 2026-12-16: one Account group (Payments, Appearance,
    // Privacy & security), no separate App group. Privacy row
    // subtitle is exactly "Password & security". Log out last,
    // About Forge lives inside Privacy & security.
    expect(html).toContain(">Appearance<");
    expect(html).not.toContain(">Theme<");
    expect(html).toContain(">Account<");
    expect(html).not.toContain(">App<");
    expect(html).toContain(">Privacy &amp; security<");
    expect(html).toContain(">Password &amp; security<");
    expect(html).not.toContain("Password, About Forge, delete account");
    expect(html).not.toContain("About Forge");
    expect(html.indexOf(">Payments<")).toBeLessThan(html.indexOf(">Appearance<"));
    expect(html.indexOf(">Appearance<")).toBeLessThan(html.indexOf(">Privacy &amp; security<"));
    expect(html.indexOf(">Privacy &amp; security<")).toBeLessThan(html.indexOf(">Log out<"));
    // Coaching policies live in Settings (Denis, 2026-12-16), own
    // group above Log out, which stays last.
    expect(html).toContain(">Coaching policies<");
    expect(html).toContain("Cancellation, expiry, payments, pauses");
    expect(html.indexOf(">Coaching policies<")).toBeLessThan(html.indexOf(">Log out<"));
  });

  it("Payments due date is human, never ISO", () => {
    const html = renderToString(
      <ClientView client={{ ...client, paymentDueDate: "2027-12-25", paymentPaid: false }} updateClient={() => {}} back={() => {}} refresh={() => {}} isCoach={false} tab="me_hub" setTab={() => {}} />,
    );
    expect(html).toContain("Due 25 Dec 2027");
    expect(html).not.toContain("2027-12-25");
  });

  it("sub-screen shows labelled Back pill (previous screen, fallback Me)", () => {
    const html = renderToString(
      <ClientView client={client} updateClient={() => {}} back={() => {}} refresh={() => {}} isCoach={false} tab="payments" setTab={() => {}} />,
    );
    expect(html).toContain("data-back-bubble");
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain(">Back</button>");
    expect(html).not.toContain("Back to");
  });
});

describe("coach client five sections (phase 2)", () => {
  it("lands Overview with Train Fuel Progress Notes, legacy sub-screens inside", () => {
    const html = renderToString(
      <MemoryRouter><ClientView client={client} updateClient={() => {}} back={() => {}} refresh={() => {}} isCoach tab="overview" setTab={() => {}} /></MemoryRouter>,
    );
    for (const label of ["Overview", "Train", "Fuel", "Progress", "Notes"]) expect(html).toContain(`>${label}</button>`);
    expect(html).toContain('data-coach-overview="true"');
    expect(html).toContain("This week");
    expect(html).toContain("Delete client");
    expect(html).toContain('data-coach-subtabs="overview"');
  });
});
