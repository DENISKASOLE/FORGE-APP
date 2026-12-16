import { describe, it, expect } from "vitest";
import { MEASUREMENT_ROWS, measurementSets, latestMeasurementRows, upsertMeasurementEntry, customMeasurementFields, customKeyFromLabel, fmtDelta } from "./measurements.js";

const history = [
  { id: "w1", date: "2026-12-01", weight: 76 },
  { id: "a", date: "2026-11-16", chest: 101.5, waist: 86, stomach: 89.5, leftArm: 33.5, rightArm: 34, hip: 99, leftThigh: 59, rightThigh: 59 },
  { id: "b", date: "2026-12-16", chest: 102, waist: 84, stomach: 88, leftArm: 34, rightArm: 34.5, hip: 98, leftThigh: 58, rightThigh: 58, customLabels: { "custom-calf": "Calf" }, customValues: { "custom-calf": 38 } },
];

describe("measurements", () => {
  it("rows are Denis's list in order, arms/thighs paired, no neck", () => {
    expect(MEASUREMENT_ROWS.map((r) => r.label)).toEqual(["Chest", "Waist", "Stomach", "Arms", "Hips", "Thighs"]);
    expect(MEASUREMENT_ROWS[3].fields).toEqual(["leftArm", "rightArm"]);
    expect(MEASUREMENT_ROWS[5].fields).toEqual(["leftThigh", "rightThigh"]);
  });
  it("weight-only entries are not measurement sets", () => {
    expect(measurementSets(history).map((e) => e.id)).toEqual(["b", "a"]);
  });
  it("latest values with delta vs previous set", () => {
    const { latest, previous, rows } = latestMeasurementRows(history);
    expect(latest.date).toBe("2026-12-16");
    expect(previous.date).toBe("2026-11-16");
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel.Waist.values).toEqual([84]);
    expect(byLabel.Waist.delta).toBe(-2);
    expect(byLabel.Arms.values).toEqual([34, 34.5]);
    expect(byLabel.Arms.delta).toBe(0.5);
    expect(byLabel.Hips.delta).toBe(-1);
    expect(byLabel.Calf.custom).toBe(true);
    expect(byLabel.Calf.delta).toBeNull();
    expect(fmtDelta(-2)).toBe("−2.0 ↓");
    expect(fmtDelta(0.5)).toBe("+0.5 ↑");
  });
  it("custom fields persist definition with values", () => {
    expect(customMeasurementFields(history)).toEqual([{ key: "custom-calf", label: "Calf" }]);
    expect(customKeyFromLabel("Upper leg!", [])).toBe("custom-upper-leg");
    expect(customKeyFromLabel("Calf", ["custom-calf"])).toBe("custom-calf-2");
  });
  it("upsert adds, replaces same date, edits by id, keeps weight entries", () => {
    const added = upsertMeasurementEntry(history, { date: "2027-01-16", values: { waist: "82.5" }, customLabels: { "custom-calf": "Calf" }, customValues: { "custom-calf": "37.5" } });
    expect(measurementSets(added)[0].waist).toBe(82.5);
    expect(added.find((e) => e.id === "w1").weight).toBe(76);
    const replaced = upsertMeasurementEntry(added, { date: "2027-01-16", values: { waist: 82 } });
    expect(measurementSets(replaced).filter((e) => e.date === "2027-01-16")).toHaveLength(1);
    const edited = upsertMeasurementEntry(history, { id: "a", date: "2026-11-15", values: { waist: 85 } });
    expect(edited.find((e) => e.id === "a")).toMatchObject({ date: "2026-11-15", waist: 85 });
    expect(edited.find((e) => e.id === "a").chest).toBeUndefined();
    expect(upsertMeasurementEntry(history, { date: "2027-01-16", values: {} })).toBeNull();
  });
});
