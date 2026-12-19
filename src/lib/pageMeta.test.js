import { describe, expect, it } from "vitest";
import { pageTitleFor } from "./pageMeta.js";
describe("pageTitleFor", () => {
  it("gives unique route titles", () => {
    expect(pageTitleFor("/")).toBe("Today · Forge");
    expect(pageTitleFor("/program")).toBe("Train · Forge");
    expect(pageTitleFor("/coach/finances")).toBe("Finances · Forge");
    expect(pageTitleFor("/coach/clients/abc/nutrition")).toBe("Nutrition · Forge");
    expect(pageTitleFor("/garbage")).toBe("Forge by Coach Denis");
  });
});
