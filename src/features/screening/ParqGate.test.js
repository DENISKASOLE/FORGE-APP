import { describe, it, expect } from "vitest";
import { parqGateDecision } from "./data.js";

describe("parqGateDecision", () => {
  it("signed clients enter straight away", () => {
    expect(parqGateDecision({ screening: { signed_at: "2026-08-29T10:00:00Z" }, fetchFailed: false })).toBe("open");
  });
  it("unsigned clients sign before entering", () => {
    expect(parqGateDecision({ screening: null, fetchFailed: false })).toBe("sign");
  });
  it("a failed check never locks a client out", () => {
    expect(parqGateDecision({ screening: null, fetchFailed: true })).toBe("open");
  });
});
