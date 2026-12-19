import { describe, expect, it } from "vitest";
import { humanError } from "./humanError.js";
describe("humanError", () => {
  it("humanizes auth and database errors", () => {
    expect(humanError({ message: "Invalid login credentials" })).toMatch(/not right/);
    expect(humanError({ message: 'duplicate key value violates unique constraint "x"' })).toMatch(/already exists/);
    expect(humanError({ message: "PGRST202 schema cache" }, "Could not save.")).toBe("Could not save.");
    expect(humanError(null, "Could not save.")).toBe("Could not save.");
  });
});
