import { describe, it, expect } from "vitest";
import { clampPct, chartPoints, pointsToPath } from "./designMath.js";

describe("clampPct", () => {
  it("clamps to 0-100", () => {
    expect(clampPct(50, 100)).toBe(50);
    expect(clampPct(150, 100)).toBe(100);
    expect(clampPct(-5, 100)).toBe(0);
  });
  it("is safe on bad input", () => {
    expect(clampPct(10, 0)).toBe(0);
    expect(clampPct(NaN, 100)).toBe(0);
    expect(clampPct(10, undefined)).toBe(0);
  });
});

describe("chartPoints", () => {
  it("returns empty for no data", () => {
    expect(chartPoints([])).toEqual([]);
    expect(chartPoints(null)).toEqual([]);
    expect(chartPoints([NaN, undefined])).toEqual([]);
  });
  it("centres a single point", () => {
    expect(chartPoints([5], 320, 110)).toEqual([{ x: 160, y: 55 }]);
  });
  it("maps min to bottom and max to top within padding", () => {
    const pts = chartPoints([0, 10], 320, 110, 12);
    expect(pts[0]).toEqual({ x: 12, y: 98 });
    expect(pts[1]).toEqual({ x: 308, y: 12 });
  });
  it("handles a flat series without dividing by zero", () => {
    const pts = chartPoints([7, 7, 7]);
    expect(pts).toHaveLength(3);
    pts.forEach((p) => expect(Number.isFinite(p.y)).toBe(true));
  });
});

describe("pointsToPath", () => {
  it("builds an SVG path", () => {
    expect(pointsToPath([{ x: 12, y: 98 }, { x: 308, y: 12 }])).toBe("M12.0 98.0 L308.0 12.0");
    expect(pointsToPath([])).toBe("");
  });
});
