import { describe, it, expect } from "vitest";
import { programPdfModel, buildProgramPDF } from "./programPdf.js";
import { METHOD_TEMPLATES, programFromMethodTemplate } from "../features/train/forgeMethod.js";

describe("program PDF model", () => {
  const program = programFromMethodTemplate(METHOD_TEMPLATES[0], "Brian Smith");
  const model = programPdfModel({ name: "Brian Smith" }, program);
  it("lists days, rest days, sections, prescriptions and cues", () => {
    expect(model.weeksCount).toBe(8);
    expect(model.trainingDays).toBe(3);
    const days = model.weeks[0].days;
    expect(days).toHaveLength(7);
    expect(days.filter((d) => d.rest)).toHaveLength(4);
    const mon = days[0];
    expect(mon.name).toBe("Upper Athletic");
    expect(mon.sections.map((s) => s.title)).toContain("Power");
    const bench = mon.sections.flatMap((s) => s.exercises).find((e) => e.name === "Barbell Bench Press");
    expect(bench.prescription).toContain("4 x 5");
    expect(bench.cue).toBeTruthy();
    expect(bench.videoUrl).toBe("");
    expect(model.progression).toHaveLength(8);
    expect(model.progression[3].label).toBe("Deload");
    expect(model.progression[7].label).toBe("Test");
  });
  it("builds a real PDF blob with no em dashes in model text", async () => {
    const blob = await buildProgramPDF({ name: "Brian Smith" }, program);
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(3000);
    expect(JSON.stringify(model)).not.toContain("—");
  });
});
