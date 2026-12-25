import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { DesktopClients, DesktopTopBar } from "./DesktopCoach.jsx";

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

  it("top bar has client search with Ctrl K and Add client", () => {
    const html = renderToString(
      <DesktopTopBar clients={clients} selectClient={() => {}} onAddClient={() => {}} syncStatus="online" />,
    );
    expect(html).toContain('data-desktop-topbar="true"');
    expect(html).toContain("Search clients");
    expect(html).toContain("Ctrl K");
    expect(html).toContain("Add client");
    expect(html).toContain("Synced");
  });

  it("desktop surfaces are gated to >=1180px, phone/tablet untouched", () => {
    const dashboard = readFileSync(new URL("./CoachDashboard.jsx", import.meta.url), "utf8");
    expect(dashboard).toContain('mainTab === "today" && isDesktopWeb');
    expect(dashboard).toContain('mainTab === "clients" && isDesktopWeb');
    expect(dashboard).toContain("<CoachHome");
    expect(dashboard).toContain("data-clients-list");
    const browser = readFileSync(new URL("../../lib/browser.js", import.meta.url), "utf8");
    expect(browser).toContain("COACH_DESKTOP_MIN_WIDTH = 1180");
    const theme = readFileSync(new URL("../../styles/theme.css", import.meta.url), "utf8");
    expect(theme).toContain('[data-coach-desktop="true"] main { max-width: none !important; }');
  });
});
