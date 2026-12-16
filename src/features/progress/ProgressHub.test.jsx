// Progress dock (Denis, 2026-12-15): the four Progress options move
// from top pills to a bottom dock replacing the main bottom nav.
// "No home icon, just the four options" - exit is a small Back by
// the Progress title returning Home.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgressHub, ProgressDock } from "./ProgressTab.jsx";
import { emptyTrainingLogs } from "../../lib/trainingLogs.js";

const client = {
  id: "c1", name: "DENIS", trainer_id: null, program: null,
  trainingLogs: emptyTrainingLogs(), checkIns: [], measurements: {},
  measurementsHistory: [], transformPhotos: [], habits: {},
};

describe("progress dock", () => {
  it("dock has exactly the four options, no home icon, selected teal pill", () => {
    const html = renderToString(<ProgressDock sub="trends" setSub={() => {}} />);
    expect(html).toContain('data-progress-dock="true"');
    expect(html).toContain('aria-label="Progress"');
    expect(html).toContain("position:fixed");
    for (const label of ["Trends", "Photos", "Check-in", "Habits"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(html).not.toContain("Home");
    expect((html.match(/<button/g) || []).length).toBe(4);
    // Selected = ONE sliding liquid-teal bubble + aria-current;
    // buttons themselves stay transparent so the bubble travels.
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-dock-bubble="true"');
    expect(html).toContain("liquid-dock-bubble liquid-teal");
    expect(html).toContain("--seg-index:0");
    expect(html).toContain("--seg-count:4");
    expect((html.match(/background:transparent/g) || []).length).toBe(4);
    // Safe-area aware, same footprint as the main bottom nav.
    expect(html).toContain("env(safe-area-inset-bottom)");
    expect(html).toContain("height:64px");
  });
  it("client hub: Back by Progress title, dock present, no top pills", () => {
    const html = renderToString(<ProgressHub client={client} updateClient={() => {}} isCoach={false} onBack={() => {}} />);
    expect(html).toContain("‹ Back");
    expect(html).toContain(">Progress</div>");
    expect(html).toContain('data-progress-dock="true"');
    // Options appear once (in the dock), not again as top pills.
    expect((html.match(/>Trends<\/button>/g) || []).length).toBe(1);
    expect((html.match(/>Habits<\/button>/g) || []).length).toBe(1);
    // Trends sub-view renders under the hub header without a second
    // Progress title.
    expect((html.match(/>Progress<\/div>/g) || []).length).toBe(1);
  });
  it("coach keeps top pills and gets no dock or Back", () => {
    const html = renderToString(<ProgressHub client={client} updateClient={() => {}} isCoach />);
    expect(html).not.toContain('data-progress-dock="true"');
    expect(html).not.toContain("‹ Back");
    expect(html).toContain(">Trends</button>");
  });
});
