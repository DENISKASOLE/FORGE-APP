import { describe, it, expect } from "vitest";
import { bubblePosFromX, indexFromPos, indexFromX } from "./dragBubble.js";

// 5-tab dock, 400px wide starting at x=10, 5px capsule padding:
// segment width = (400-10)/5 = 78, centres at 54, 132, 210, 288, 366.
describe("drag bubble position logic", () => {
  it("tab centres map to whole positions and their index", () => {
    for (const [x, i] of [[54, 0], [132, 1], [210, 2], [288, 3], [366, 4]]) {
      expect(bubblePosFromX(x, 10, 400, 5, 5)).toBeCloseTo(i);
      expect(indexFromX(x, 10, 400, 5, 5)).toBe(i);
    }
  });

  it("bubble follows the finger fractionally between tabs", () => {
    expect(bubblePosFromX(93, 10, 400, 5, 5)).toBeCloseTo(0.5);
    expect(indexFromX(93, 10, 400, 5, 5)).toBe(1); // past halfway highlights next
    expect(indexFromX(92, 10, 400, 5, 5)).toBe(0);
  });

  it("clamps at both ends, finger can slide past the bar", () => {
    expect(bubblePosFromX(-500, 10, 400, 5, 5)).toBe(0);
    expect(bubblePosFromX(5000, 10, 400, 5, 5)).toBe(4);
    expect(indexFromX(5000, 10, 400, 5, 5)).toBe(4);
  });

  it("segmented control geometry (2 options, 3px padding)", () => {
    // 200 wide at x=0, seg = 97, centres 51.5 and 148.5
    expect(indexFromX(51.5, 0, 200, 2, 3)).toBe(0);
    expect(indexFromX(148.5, 0, 200, 2, 3)).toBe(1);
    expect(bubblePosFromX(100, 0, 200, 2, 3)).toBeCloseTo(0.5, 1);
  });

  it("degenerate inputs never produce NaN or out-of-range", () => {
    expect(bubblePosFromX(50, 0, 0, 5, 5)).toBe(0);
    expect(bubblePosFromX(50, 0, 100, 0, 5)).toBe(0);
    expect(indexFromPos(NaN, 5)).toBe(0);
    expect(indexFromPos(-3, 5)).toBe(0);
    expect(indexFromPos(99, 5)).toBe(4);
    expect(indexFromPos(2, 0)).toBe(0);
  });
});
