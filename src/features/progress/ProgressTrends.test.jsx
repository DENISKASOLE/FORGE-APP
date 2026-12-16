import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgressTab } from "./ProgressTab.jsx";
import { ConstellationChart } from "./ConstellationChart.jsx";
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
  it("grouped body card, metric pills, constellation, latest scan", () => {
    const html = renderToString(<ProgressTab client={client} updateClient={() => {}} isCoach={false} hideTitle />);
    expect(html).not.toContain("Body composition analytics");
    expect(html).toContain("Body composition");
    expect(html).toContain("Last scan");
    for (const pill of ["Weight", "Body fat", "Muscle"]) expect(html).toContain(`>${pill}</button>`);
    expect(html).toContain('aria-pressed="true"');
    // Constellation: dotted thread + halo final point, both charts.
    expect((html.match(/data-constellation="chart"/g) || []).length).toBe(2);
    expect(html).toContain('stroke-dasharray="0.1 7"');
    expect(html).toContain('opacity="0.18"');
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
  it("constellation honest empty and single point", () => {
    expect(renderToString(<ConstellationChart points={[]} ariaLabel="x" emptyText="No readings yet." />)).toContain("No readings yet.");
    const one = renderToString(<ConstellationChart points={[{ label: "19 Nov", value: 80.1, display: "19 Nov: 80.1kg" }]} ariaLabel="Weight" />);
    expect(one).toContain('data-constellation="chart"');
    expect(one).not.toContain("stroke-dasharray");
    expect(one).toContain("19 Nov: 80.1kg");
  });
});
