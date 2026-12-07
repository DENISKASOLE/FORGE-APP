import { describe, it, expect } from "vitest";
import { sideUnit, cleanReps } from "./unilateral.js";
describe("unilateral", () => {
  it("reads the unit from the prescription", () => {
    expect(sideUnit({ sets: [{ targetReps: "10/leg" }] })).toBe("leg");
    expect(sideUnit({ sets: [{ targetReps: "30s/side" }] })).toBe("side");
    expect(sideUnit({ sets: [{ targetReps: "12 each arm" }] })).toBe("arm");
  });
  it("falls back to the exercise name", () => {
    expect(sideUnit({ sets: [{ targetReps: "10" }] }, "DB Split Squat")).toBe("leg");
    expect(sideUnit(null, "Single Arm Row")).toBe("arm");
    expect(sideUnit(null, "Bench Press")).toBeNull();
  });
  it("strips the unit from reps", () => {
    expect(cleanReps("10/leg")).toBe("10");
    expect(cleanReps("30s / side")).toBe("30s");
    expect(cleanReps("12")).toBe("12");
  });
});
