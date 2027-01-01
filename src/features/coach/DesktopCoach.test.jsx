import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { DesktopClients, DesktopTopBar, DesktopReview, DesktopBusiness, DesktopResources, DesktopToday } from "./DesktopCoach.jsx";

const clients = [
  {
    id: "a", name: "Arun", color: "#0f766e", clientType: "1:1", goal: "Fat loss",
    phone: "971500000001", packages: [{ id: "p1", total: 12, used: 9 }],
    schedule: [], paymentDueDate: null, paymentPaid: false,
    trainingLogs: { sessions: [{ status: "completed", date: "2026-12-24" }] },
    program: { goal: "Fat loss" }, coachNotes: [{ id: "n1", text: "Knee fine today." }],
  },
  {
    id: "u", name: "Umma", color: "#7c3aed", clientType: "Self-guided", goal: "Strength",
    packages: [], schedule: [], paymentDueDate: null, paymentPaid: false,
    trainingLogs: { sessions: [] },
  },
];
const attentionFor = (c) => (c.id === "a" ? { rank: 2, reason: "Renew soon", detail: "3 sessions left" } : null);

describe("desktop coach web layout (Denis, 2026-12-25)", () => {
  it("clients render as a dense table with a detail pane", () => {
    const html = renderToString(
      <DesktopClients clients={clients} notifications={[]} attentionFor={attentionFor}
        selectClient={() => {}} onAddClient={() => {}} />,
    );
    expect(html).toContain('data-desktop-clients="true"');
    expect(html).toContain("<table");
    expect(html).toContain("Sessions left");
    expect(html).toContain("Last workout");
    expect(html).toContain("Next session");
    expect(html).toContain("Arun");
    expect(html).toContain("3 / 12");
    expect(html).toContain("Renew soon");
    expect(html).toContain("Open client");
    expect(html).toContain("Knee fine today.");
    expect(html).toContain("Self-guided");
  });

  it("top bar has client search, Quick add centre and avatar", () => {
    const html = renderToString(
      <DesktopTopBar clients={clients} selectClient={() => {}} onAddClient={() => {}} syncStatus="online" />,
    );
    expect(html).toContain('data-desktop-topbar="true"');
    expect(html).toContain("Search clients");
    expect(html).toContain("Ctrl K");
    expect(html).toContain("Quick add");
    expect(html).toContain("desktop-quick-add");
    expect(html).toContain('aria-label="Messages"');
    expect(html).toContain('aria-label="Notifications"');
    expect(html).toContain("Synced");
  });

  it("today has greeting, KPI cards, To do and timeline from real model data", () => {
    const html = renderToString(
      <DesktopToday user={{ id: "coach" }} trainerName="Denis" clients={clients}
        notifications={[{ id: "n1", type: "payment", severity: 0, client: clients[0], text: "Payment overdue" }]}
        attentionFor={attentionFor} onTile={() => {}} onOpenClients={() => {}}
        selectClient={() => {}} updateClient={() => {}} />,
    );
    expect(html).toContain("Denis");
    expect(html).toContain('data-desktop-kpis="true"');
    for (const label of ["Sessions today", "Active clients", "Payments due", "Renew soon", "To do", "Today"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("AED");
    expect(html).toContain("Renew");
  });

  it("restored teal shell and full menu are desktop-scoped in source", () => {
    const theme = readFileSync(new URL("../../styles/theme.css", import.meta.url), "utf8");
    expect(theme).toContain("Desktop coach colours restored");
    expect(theme).not.toContain("#C8102E");
    expect(theme).toContain("#43D9C3");
    expect(theme).toContain("nav[data-coach-shell-desktop=");
    const shell = readFileSync(new URL("./CoachSidebarShell.jsx", import.meta.url), "utf8");
    for (const label of ["Your programs", "Strength", "Hybrid", "Small Group", "Weekly template", "Head Coach"]) {
      expect(shell).toContain(label);
    }
    expect(shell).toContain("useCoachDesktop");
  });

  it("desktop surfaces are gated to >=1180px, phone/tablet untouched", () => {
    const dashboard = readFileSync(new URL("./CoachDashboard.jsx", import.meta.url), "utf8");
    expect(dashboard).toContain('mainTab === "today" && isDesktopWeb');
    expect(dashboard).toContain('mainTab === "clients" && isDesktopWeb');
    expect(dashboard).toContain('mainTab === "review" && isDesktopWeb');
    expect(dashboard).toContain('mainTab === "business" && isDesktopWeb');
    expect(dashboard).toContain('mainTab === "resources" && isDesktopWeb');
    expect(dashboard).toContain("<NotificationsTab");
    expect(dashboard).toContain("<CoachBusinessTab");
    expect(dashboard).toContain("<CoachResourcesTab");
    const calendar = readFileSync(new URL("./Calendar.jsx", import.meta.url), "utf8");
    expect(calendar).toContain("useCoachDesktop");
    expect(calendar).toContain('data-desktop-calendar="true"');
    const builder = readFileSync(new URL("../train/TrainScreens.jsx", import.meta.url), "utf8");
    expect(builder).toContain("useCoachDesktop");
    expect(builder).toContain('data-builder-days="true"');
    expect(builder).toContain('data-builder-library="true"');
    expect(dashboard).toContain("<CoachHome");
    expect(dashboard).toContain("data-clients-list");
    const browser = readFileSync(new URL("../../lib/browser.js", import.meta.url), "utf8");
    expect(browser).toContain("COACH_DESKTOP_MIN_WIDTH = 1180");
    const theme = readFileSync(new URL("../../styles/theme.css", import.meta.url), "utf8");
    expect(theme).toContain('[data-coach-desktop="true"] main { max-width: none !important; }');
  });

  it("avatars use client colours, date on teal gradient (Denis 2027-01-01)", () => {
    const src = readFileSync(new URL("./DesktopCoach.jsx", import.meta.url), "utf8");
    const avatars = src.match(/<ClientAvatar [^>]*\/>/g) || [];
    expect(avatars.length).toBeGreaterThan(0);
    for (const a of avatars) expect(a).not.toContain("mono");
    const top = renderToString(
      <DesktopTopBar clients={clients} selectClient={() => {}} onAddClient={() => {}} syncStatus="online" />,
    );
    expect(top).toContain('data-desktop-date="true"');
    expect(top).toContain("color:var(--ink-2)");
    const clientsHtml = renderToString(
      <DesktopClients clients={clients} notifications={[]} attentionFor={attentionFor}
        selectClient={() => {}} onAddClient={() => {}} />,
    );
    expect(clientsHtml).not.toContain('data-avatar-mono="true"');
    expect(clientsHtml).toContain("#0f766e");
  });

  it("review queue, business table and resources grid render", () => {
    const notifications = [
      { id: "n1", type: "payment", severity: 0, client: clients[0], text: "Arun payment overdue" },
      { id: "n2", type: "exercise", severity: 4, client: clients[1], text: "Umma has not logged" },
    ];
    const review = renderToString(
      <DesktopReview notifications={notifications} selectClient={() => {}} onOpen={() => {}} />,
    );
    expect(review).toContain('data-desktop-review="true"');
    expect(review).toContain("Mark handled");
    expect(review).toContain("By type");
    expect(review).toContain("WhatsApp");
    const business = renderToString(
      <DesktopBusiness clients={clients} notifications={notifications} attentionFor={attentionFor}
        selectClient={() => {}} onOpen={() => {}} />,
    );
    expect(business).toContain('data-desktop-business="true"');
    expect(business).toContain("Renewals and due");
    expect(business).toContain("Finances");
    expect(business).toContain("Arun");
    const resources = renderToString(<DesktopResources onOpen={() => {}} templatesCount={3} />);
    expect(resources).toContain('data-desktop-resources="true"');
    expect(resources).toContain("Programs");
    expect(resources).toContain("3 program templates saved");
  });
});
