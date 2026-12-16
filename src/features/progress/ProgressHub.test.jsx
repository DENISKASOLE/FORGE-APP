// Progress menu (Denis, 2026-12-16): the bottom dock replacing the
// main nav was annoying. Options are back at the top as a sticky
// glass segmented menu that never scrolls away; the main bottom bar
// stays persistent (ClientView no longer hides it on Progress).
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgressHub, ProgressMenu } from "./ProgressTab.jsx";
import { emptyTrainingLogs } from "../../lib/trainingLogs.js";

const client = {
  id: "c1", name: "DENIS", trainer_id: null, program: null,
  trainingLogs: emptyTrainingLogs(), checkIns: [], measurements: {},
  measurementsHistory: [], transformPhotos: [], habits: {},
};

describe("progress sticky menu", () => {
  it("menu is sticky glass segmented, four options, one sliding teal bubble", () => {
    const html = renderToString(<ProgressMenu sub="measurements" setSub={() => {}} />);
    expect(html).toContain('data-progress-menu="true"');
    expect(html).toContain('aria-label="Progress"');
    expect(html).toContain("position:sticky");
    expect(html).toContain("env(safe-area-inset-top, 0px)");
    expect(html).toContain('class="liquid-seg"');
    for (const label of ["Trends", "Photos", "Measurements", "Check-in"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect((html.match(/<button/g) || []).length).toBe(4);
    // Selected = ONE sliding liquid-teal bubble over the Measurements
    // segment. Segments are unequal (Measurements wider) so every
    // label is the same size - no tiny MEASUREMENTS (Denis's phone).
    expect(html).toContain('data-menu-bubble="true"');
    expect(html).toContain("liquid-seg-bubble liquid-teal");
    expect(html).toContain("left:calc(3px + (100% - 6px) * 0.394");
    expect(html).toContain("width:calc((100% - 6px) * 0.360");
    expect((html.match(/font-size:11px/g) || []).length).toBe(4);
    expect(html).not.toContain("font-size:9.5px");
    expect(html).toContain("flex:1.5");
    // Order: Trends, Photos, Measurements, Check-in last. No Habits.
    expect(html.indexOf(">Trends<")).toBeLessThan(html.indexOf(">Photos<"));
    expect(html.indexOf(">Photos<")).toBeLessThan(html.indexOf(">Measurements<"));
    expect(html.indexOf(">Measurements<")).toBeLessThan(html.indexOf(">Check-in<"));
    expect(html).not.toContain("Habits");
    expect(html).not.toContain("--seg-index");
    expect(html).toContain('aria-current="page"');
    // No bottom dock anymore.
    expect(html).not.toContain("position:fixed");
    expect(html).not.toContain("data-progress-dock");
  });
  it("client hub: no Back button, sticky menu under title, no dock", () => {
    const html = renderToString(<ProgressHub client={client} updateClient={() => {}} isCoach={false} />);
    expect(html).not.toContain("‹ Back");
    // Unified sticky title, one word, no small PROGRESS eyebrow.
    expect(html).toContain('data-main-tab-title="Progress"');
    expect(html).toContain(">Progress</h1>");
    expect(html).not.toContain(">PROGRESS<");
    expect(html).toContain('data-progress-menu="true"');
    expect(html).not.toContain("data-progress-dock");
    // Options appear once (in the sticky menu).
    expect((html.match(/>Trends<\/button>/g) || []).length).toBe(1);
    expect((html.match(/>Measurements<\/button>/g) || []).length).toBe(1);
    expect(html).not.toContain(">Habits<");
    expect((html.match(/>Progress<\/h1>/g) || []).length).toBe(1);
    // Menu sticks below the title bar.
    expect(html).toContain("top:calc(54px + env(safe-area-inset-top, 0px))");
    // Menu comes before the trends content.
    expect(html.indexOf("data-progress-menu")).toBeLessThan(html.indexOf("Body composition"));
  });
  it("coach keeps top pills, no sticky menu or Back", () => {
    const html = renderToString(<ProgressHub client={client} updateClient={() => {}} isCoach />);
    expect(html).not.toContain('data-progress-menu="true"');
    expect(html).not.toContain("‹ Back");
    expect(html).toContain(">Trends</button>");
  });
});
