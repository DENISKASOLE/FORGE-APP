import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgressTab } from "./ProgressTab.jsx";
import { TrendChart } from "./TrendChart.jsx";
import { emptyTrainingLogs } from "../../lib/trainingLogs.js";

const session = (date, load) => ({
  status: "completed", date,
  entries: [{ name: "MACHINE PEC FLY", substitutedName: "", sets: [{ load, reps: 15, done: true }] }],
});
const client = {
  id: "c1", name: "DENIS", program: null,
  trainingLogs: { ...emptyTrainingLogs(), sessions: [session("2026-12-01", 50), session("2026-12-08", 59)] },
  checkIns: [], measurementsHistory: [], transformPhotos: [], habits: {},
  measurements: { chest: 105, leftArm: 40, rightArm: 40 },
  bodyComposition: [
    { id: "s2", date: "2026-11-19", weight: 80.1, bodyFat: 21, leanMass: 63.2 },
    { id: "s1", date: "2026-10-19", weight: 82, bodyFat: 22.8, leanMass: 63 },
  ],
};

describe("Progress Trends redesign", () => {
  it("grouped body card, metric pills, smooth trend chart, latest scan", () => {
    const html = renderToString(<ProgressTab client={client} updateClient={() => {}} isCoach={false} hideTitle />);
    expect(html).not.toContain("Body composition analytics");
    expect(html).toContain("Body composition");
    expect(html).toContain("Last scan");
    for (const pill of ["Weight", "Body fat", "Muscle"]) expect(html).toContain(`>${pill}</button>`);
    expect(html).toContain('aria-pressed="true"');
    // Clean smooth line + gradient area, both charts. No dotted thread.
    expect((html.match(/data-trend-chart="chart"/g) || []).length).toBe(2);
    expect((html.match(/data-trend-area="true"/g) || []).length).toBe(2);
    expect(html).toContain("linearGradient");
    expect(html).not.toContain("stroke-dasharray");
    expect(html).not.toContain("constellation");
    // Weight chart teal.
    expect(html).toContain("color:var(--accent)");
    expect(html).toContain("Latest scan");
    expect(html).toContain("All scans (2)");
    expect(html).toContain("80.1 kg");
  });
  it("PR rows keep tiny green up-new, measurements show cm, volume total real", () => {
    const html = renderToString(<ProgressTab client={client} updateClient={() => {}} isCoach={false} hideTitle />);
    expect(html).toContain("Personal records");
    expect(html).toContain("MACHINE PEC FLY");
    expect(html).toContain("↑ new");
    expect(html).toContain("105");
    expect(html).toContain("cm");
    expect(html).toContain("Weekly volume");
    expect(html).toContain("This week");
    expect(html).toContain("Week 4:");
  });
  it("coach Progress has no AI summary or AI training insight cards", () => {
    const html = renderToString(<ProgressTab client={client} updateClient={() => {}} isCoach hideTitle />);
    expect(html).not.toContain("AI Client Summary");
    expect(html).not.toContain("AI Training Insight");
    expect(html).not.toContain("Get Insight");
  });
  it("trend chart honest empty, single point, metric colours", () => {
    expect(renderToString(<TrendChart points={[]} ariaLabel="x" emptyText="No readings yet." />)).toContain("No readings yet.");
    const one = renderToString(<TrendChart points={[{ label: "19 Nov", value: 80.1, display: "19 Nov: 80.1kg" }]} ariaLabel="Weight" />);
    expect(one).toContain('data-trend-chart="chart"');
    expect(one).not.toContain("data-trend-line");
    expect(one).toContain("19 Nov: 80.1kg");
    // Per-metric colours: body fat amber, muscle green, full strength.
    const pts = [{ label: "a", value: 22 }, { label: "b", value: 21 }];
    expect(renderToString(<TrendChart points={pts} color="#E08A00" ariaLabel="Body fat" />)).toContain("color:#E08A00");
    expect(renderToString(<TrendChart points={pts} color="var(--green)" ariaLabel="Muscle" />)).toContain("color:var(--green)");
  });
});
