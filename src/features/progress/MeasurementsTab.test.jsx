import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { MeasurementsTab } from "./MeasurementsTab.jsx";

const base = { id: "c1", name: "DENIS", measurements: {}, progress: {} };

describe("MeasurementsTab", () => {
  it("empty state is clean with + Log", () => {
    const html = renderToString(<MeasurementsTab client={{ ...base, measurementsHistory: [] }} updateClient={() => {}} />);
    expect(html).toContain("No measurements yet");
    expect(html).toContain("+ Log");
    expect(html).not.toContain("Habits");
  });
  it("latest set, paired arms/thighs, deltas, history, custom field", () => {
    const client = { ...base, measurementsHistory: [
      { id: "a", date: "2026-11-16", chest: 101.5, waist: 86, stomach: 89.5, leftArm: 33.5, rightArm: 34, hip: 99, leftThigh: 59, rightThigh: 59 },
      { id: "b", date: "2026-12-16", chest: 102, waist: 84, stomach: 88, leftArm: 34, rightArm: 34.5, hip: 98, leftThigh: 58, rightThigh: 58, customLabels: { "custom-calf": "Calf" }, customValues: { "custom-calf": 38 } },
    ] };
    const html = renderToString(<MeasurementsTab client={client} updateClient={() => {}} />);
    expect(html).toContain("Latest · 16 Dec");
    for (const label of ["Chest", "Waist", "Stomach", "Arms", "Hips", "Thighs", "Calf"]) expect(html).toContain(label);
    expect(html).not.toContain("Neck");
    expect(html).toContain("102.0");
    expect(html).toContain("34.0 / 34.5");
    expect(html).toContain("58.0 / 58.0");
    expect(html).toContain("−2.0 ↓");
    expect(html).toContain("Change vs previous · 16 Nov");
    expect(html).toContain("16 Dec 2026");
    expect(html).toContain("16 Nov 2026");
    // Field order chest, waist, stomach, arms, hips, thighs.
    const order = ["Chest", "Waist", "Stomach", "Arms", "Hips", "Thighs"].map((l) => html.indexOf(`>${l}`));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
