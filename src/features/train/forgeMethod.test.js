import { describe, it, expect } from "vitest";
import {
  ATHLETIC_CATALOGUE, METHOD_TEMPLATES, METHOD_SECTIONS,
  programFromMethodTemplate, blankMethodProgram, weekBalance,
  suggestionsFor, qualityOfExercise, catalogueByQuality,
} from "./forgeMethod.js";

describe("athletic catalogue", () => {
  it("has the must-have exercises, tagged, each with a verified demo video", () => {
    const names = ATHLETIC_CATALOGUE.map((c) => c.name);
    for (const n of ["Trap Bar Jump", "Box Jump", "Countermovement Jump", "Medicine Ball Rotational Throw",
      "Medicine Ball Slam", "Kettlebell Swing", "Reactive Drop-Catch Dumbbell Row", "Pogo Hops",
      "Lateral Bounds", "Single-Leg Hop and Stick", "Iso Trunk Rotation",
      "Cable Rotation with Adductor Squeeze", "Half-Kneeling Cable Chop", "Pallof Press",
      "Lateral Bear Crawl with Kettlebell Drag", "Iso Bench Press Hold", "Deficit Push-Up",
      "Deep Split Squat", "Slow Eccentric Romanian Deadlift", "Face Pull",
      "Half-Kneeling Lat Pulldown to Press", "Bottoms-Up Kettlebell Press", "Scapular Pull-Up",
      "Band Pull-Apart", "Trap Bar Deadlift", "Zercher Squat", "Single-Leg Romanian Deadlift",
      "Lateral Lunge", "Sled Push", "Sled Drag", "Farmer Carry", "Suitcase Carry",
      "Assault Bike Intervals", "Rower Intervals", "Battle Ropes"]) {
      expect(names).toContain(n);
    }
    for (const c of ATHLETIC_CATALOGUE) {
      expect(c.quality).toBeTruthy();
      expect(c.muscleGroup).toBeTruthy();
      expect(c.equipment).toBeTruthy();
      expect(c.level).toBeTruthy();
      expect(c.videoUrl).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,}$/);
    }
  });
});

describe("method templates", () => {
  it("generates an 8-week program in the existing model with method sections", () => {
    const t = METHOD_TEMPLATES.find((x) => x.id === "athletic-foundation");
    const p = programFromMethodTemplate(t, "Brian Smith");
    expect(p.version).toBe(2);
    expect(p.name).toBe("Brian's Program");
    expect(p.weeks).toHaveLength(8);
    expect(p.weeks[0].workouts).toHaveLength(3);
    expect(p.weeks[0].workouts.map((w) => w.dayOfWeek)).toEqual([1, 3, 5]);
    const sections = p.weeks[0].workouts[0].blocks.map((b) => b.name);
    expect(sections).toEqual(METHOD_SECTIONS);
    expect(p.weeks.map((w) => w.label)).toEqual(["Build", "Build", "Push", "Deload", "Build", "Push", "Peak", "Test"]);
    // deload halves sets
    const w1 = p.weeks[0].workouts[0].blocks[3].exercises[0].sets.length;
    const w4 = p.weeks[3].workouts[0].blocks[3].exercises[0].sets.length;
    expect(w4).toBeLessThan(w1);
    // ids unique across weeks
    const ids = p.weeks.flatMap((w) => w.workouts.map((wo) => wo.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("busy 40+ is 2 days, rehab is gentle, blank has empty method sections", () => {
    const busy = programFromMethodTemplate(METHOD_TEMPLATES.find((x) => x.id === "busy-athletic-40"), "Siva");
    expect(busy.weeks[0].workouts).toHaveLength(2);
    const rehab = programFromMethodTemplate(METHOD_TEMPLATES.find((x) => x.id === "rehab-track"), "Siva");
    const rehabNames = rehab.weeks[0].workouts.flatMap((w) => w.blocks.flatMap((b) => b.exercises.map((e) => e.name)));
    expect(rehabNames).not.toContain("Trap Bar Jump");
    const blank = blankMethodProgram("Siva");
    expect(blank.weeks).toHaveLength(8);
    expect(blank.weeks[0].workouts[0].blocks.map((b) => b.name)).toEqual(METHOD_SECTIONS);
  });
});

describe("quality suggestions and filtering", () => {
  it("filters by injury areas and equipment, excludes already-added", () => {
    const power = suggestionsFor("Power", {});
    expect(power.map((c) => c.name)).toContain("Trap Bar Jump");
    const kneeSafe = suggestionsFor("Power", { injuryAreas: ["knee"] });
    expect(kneeSafe.map((c) => c.name)).not.toContain("Trap Bar Jump");
    expect(kneeSafe.map((c) => c.name)).not.toContain("Box Jump");
    const home = suggestionsFor("Power", { equipment: ["Bodyweight"] });
    expect(home.every((c) => c.equipment === "Bodyweight")).toBe(true);
    const excluded = suggestionsFor("Power", { excludeNames: ["Trap Bar Jump"] });
    expect(excluded.map((c) => c.name)).not.toContain("Trap Bar Jump");
  });
  it("reads quality from catalogue and coach library names", () => {
    expect(qualityOfExercise("Trap Bar Jump")).toBe("Power");
    expect(qualityOfExercise("Barbell Bench Press")).toBe("Strength");
    expect(qualityOfExercise("Cable Rotation")).toBe("Rotation");
    expect(qualityOfExercise("Mystery Movement")).toBeNull();
    expect(catalogueByQuality("Engine").length).toBeGreaterThan(3);
  });
});

describe("week balance check", () => {
  it("warns on gaps, never blocks, quiet on empty week", () => {
    const t = METHOD_TEMPLATES.find((x) => x.id === "athletic-foundation");
    const p = programFromMethodTemplate(t, "Brian");
    const bal = weekBalance(p.weeks[0]);
    expect(bal.covered).toContain("Power");
    expect(bal.covered).toContain("Rotation");
    expect(bal.warnings).toEqual([]);
    const pushPull = { workouts: [{ blocks: [{ exercises: [{ name: "Barbell Bench Press" }, { name: "Chest-Supported Row" }] }] }] };
    const gaps = weekBalance(pushPull);
    expect(gaps.warnings).toContain("No power work this week");
    expect(gaps.warnings).toContain("No conditioning this week");
    expect(weekBalance({ workouts: [] }).warnings).toEqual([]);
  });
});
