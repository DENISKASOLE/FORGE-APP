import { describe, it, expect } from "vitest";
import { prescriptionLine, blockSectionLabel, roadmapBlockInfo, mergeRoadmapSections, firstOpenStep, loggedLine, smallRowMeta, plateMath, platesForSide, previewTarget, targetLine, trackingFieldsFor, sessionSummary } from "./trainRoadmap.js";
import { groupSessionSteps, blockTitle } from "../../lib/trainingLogs.js";

describe("train roadmap helpers", () => {
  it("prescription line reads as one job", () => {
    const ex = { name: "Bench Press", loadType: "kg", rest: "90s", sets: [
      { targetReps: "12", targetLoad: "60" }, { targetReps: "10", targetLoad: "60" }, { targetReps: "12", targetLoad: "60" },
    ] };
    expect(prescriptionLine(ex)).toBe("3 sets · 60kg · 12, 10, 12 reps · rest 90s");
    const ramp = { name: "Bench Press", loadType: "kg", sets: [
      { targetReps: "8", targetLoad: "60" }, { targetReps: "6", targetLoad: "75" }, { targetReps: "6", targetLoad: "82.5" },
    ] };
    expect(prescriptionLine(ramp)).toContain("60kg, 75kg, 82.5kg");
    expect(prescriptionLine({ sets: [] })).toBe("");
  });
  it("block labels prefer coach names, derive otherwise", () => {
    expect(blockSectionLabel({ name: "Warm-up", type: "straight" })).toBe("Warm-up");
    expect(blockSectionLabel({ name: "Finisher", type: "circuit", rounds: 2 })).toBe("Finisher");
    expect(blockSectionLabel({ type: "straight" })).toBe("Main");
    // Supersets/circuits are groups inside Main, never a section.
    expect(blockSectionLabel({ type: "superset" })).toBe("Main");
    expect(blockSectionLabel({ type: "circuit", rounds: 3 })).toBe("Main");
    expect(roadmapBlockInfo({ type: "superset" })).toEqual({ section: "Main", group: "Superset" });
    expect(roadmapBlockInfo({ type: "circuit", rounds: 3 })).toEqual({ section: "Main", group: "Circuit x3" });
    // Forge Method sections read as themselves on the client side.
    expect(roadmapBlockInfo({ type: "straight", name: "Prepare" }).section).toBe("Prepare");
    expect(roadmapBlockInfo({ type: "straight", name: "Power" }).section).toBe("Power");
    expect(roadmapBlockInfo({ type: "circuit", name: "Athletic Circuit", rounds: 2 })).toEqual({ section: "Athletic Circuit", group: "Circuit x2" });
    expect(roadmapBlockInfo({ name: "Killer Superset", type: "superset" })).toEqual({ section: "Main", group: "Killer Superset" });
    expect(roadmapBlockInfo({ name: "Finisher", type: "circuit", rounds: 2 })).toEqual({ section: "Finisher", group: "Circuit x2" });
    const merged = mergeRoadmapSections([
      { section: "Warm-up" }, { section: "Main" }, { section: "Main" }, { section: "Main" }, { section: "Finisher" },
    ]);
    expect(merged.map((x) => x.label)).toEqual(["Warm-up", "Main", "Finisher"]);
    expect(merged[1].items).toHaveLength(3);
    expect(blockTitle({ name: "Core", type: "circuit", rounds: 2 }, 2)).toBe("Core");
  });
  it("legacy FUNCTIONAL shape: straight blocks named Main / Circuit x3 / Main read as one Main", () => {
    // Denis's live workout (PR #127): the circuit was named by hand,
    // never typed as a circuit, so it split Main in two.
    const blocks = [
      { id: "b1", type: "straight", name: "Main", exercises: [{ name: "SLED PUSH" }, { name: "SLED PULL" }, { name: "SKIERG" }] },
      { id: "b2", type: "straight", name: "Circuit x3", exercises: [{ name: "ABB CRUNCH" }, { name: "RUSSIAN TWIST" }, { name: "DECLINE SIT UPS" }] },
      { id: "b3", type: "straight", name: "Main", exercises: [{ name: "PLANK" }, { name: "INTERVAL INCLINE TREADMILL WALK" }] },
    ];
    expect(blocks.map(roadmapBlockInfo)).toEqual([
      { section: "Main", group: null },
      { section: "Main", group: "Circuit x3" },
      { section: "Main", group: null },
    ]);
    const merged = mergeRoadmapSections(blocks.map((b) => ({ block: b, ...roadmapBlockInfo(b) })));
    expect(merged.map((x) => x.label)).toEqual(["Main"]);
    expect(merged[0].items.map((x) => x.group)).toEqual([null, "Circuit x3", null]);
    // Even a pre-computed Main / Circuit x3 / Main sequence folds back.
    const folded = mergeRoadmapSections([{ section: "Main" }, { section: "Circuit x3" }, { section: "Main" }]);
    expect(folded.map((x) => x.label)).toEqual(["Main"]);
    expect(folded[0].items.map((x) => x.group)).toEqual([null, "Circuit x3", null]);
    // Type/name variants of the same real data.
    expect(roadmapBlockInfo({ type: "Circuit", name: "Circuit x3", rounds: 3 })).toEqual({ section: "Main", group: "Circuit x3" });
    expect(roadmapBlockInfo({ type: "circuit", name: "Main", rounds: 3 })).toEqual({ section: "Main", group: "Circuit x3" });
    expect(roadmapBlockInfo({ type: "straight", name: "main" })).toEqual({ section: "Main", group: null });
    expect(roadmapBlockInfo({ type: "straight", name: "Killer Superset" })).toEqual({ section: "Main", group: "Killer Superset" });
  });
  it("roadmap opens at first unfinished step", () => {
    const done = { type: "single", entry: { sets: [{ done: true }] } };
    const open = { type: "single", entry: { sets: [{ done: false }] } };
    expect(firstOpenStep([done, open, done])).toBe(1);
    expect(firstOpenStep([done, done])).toBe(1);
    expect(loggedLine({ name: "Bench Press", sets: [{ load: "60", reps: "8", done: true }, { load: "75", reps: "6", done: true }, { load: "", reps: "", done: false }] })).toBe("60kg x 8 · 75kg x 6");
  });
  it("small row meta: prescribed upcoming, actual done, both when partial", () => {
    const ex = { name: "Russian Twist", loadType: "kg", sets: [1,2,3].map(() => ({ targetReps: "12", targetLoad: "15" })) };
    const untouched = { name: "Russian Twist", sets: [1,2,3].map(() => ({ load: "", reps: "", done: false })) };
    expect(smallRowMeta(untouched, ex)).toBe("3 x 12 · 15kg");
    const done = { name: "Russian Twist", sets: [
      { load: "12", reps: "3", done: true }, { load: "12", reps: "4", done: true }, { load: "10", reps: "5", done: true },
    ] };
    expect(smallRowMeta(done, ex)).toBe("12kg x 3 · 12kg x 4 · 10kg x 5");
    const partial = { name: "Russian Twist", sets: [
      { load: "12", reps: "10", done: true }, { load: "", reps: "", done: false }, { load: "", reps: "", done: false },
    ] };
    expect(smallRowMeta(partial, ex)).toBe("12kg x 10 · +2 x 12");
    // Timed, distance and bodyweight formats.
    expect(smallRowMeta({ name: "Plank", sets: [{}, {}, {}] },
      { name: "Plank", sets: [1,2,3].map(() => ({ targetReps: "40" })) })).toBe("3 x 40s");
    expect(smallRowMeta({ name: "SkiErg", sets: [{}, {}, {}] },
      { name: "SkiErg", sets: [1,2,3].map(() => ({ targetReps: "250m" })) })).toBe("3 x 250m");
    expect(smallRowMeta({ name: "Pull-up", sets: [{}, {}, {}] },
      { name: "Pull-up", loadType: "BW", sets: [1,2,3].map(() => ({ targetReps: "12" })) })).toBe("3 x 12 · BW");
    expect(smallRowMeta({ name: "Pull-up", sets: [{ reps: "12", done: true }] },
      { name: "Pull-up", loadType: "BW", sets: [{ targetReps: "12" }] })).toBe("BW x 12");
    expect(smallRowMeta({ name: "Plank", sets: [{ duration: "45", done: true }, { duration: "40s", done: true }] },
      { name: "Plank", sets: [{ targetReps: "45s" }, { targetReps: "45s" }] })).toBe("45s · 40s");
    // Varying reps and ramp loads stay one small line.
    expect(smallRowMeta({ name: "Bench Press", sets: [{}, {}, {}] },
      { name: "Bench Press", sets: [{ targetReps: "12", targetLoad: "60" }, { targetReps: "10", targetLoad: "60" }, { targetReps: "12", targetLoad: "60" }] })).toBe("12/10/12 · 60kg");
    expect(smallRowMeta({ name: "Bench Press", sets: [{}, {}, {}] },
      { name: "Bench Press", sets: [{ targetReps: "8", targetLoad: "60" }, { targetReps: "8", targetLoad: "75" }, { targetReps: "8", targetLoad: "82.5" }] })).toBe("3 x 8 · 60/75/82.5kg");
  });
  it("plate math per side on a 20kg bar", () => {
    expect(plateMath(82.5)).toEqual([25, 5, 1.25]);
    expect(plateMath(60)).toEqual([20]);
    expect(plateMath(20)).toBeNull();
    expect(plateMath(61)).toBeNull();
  });
  it("tracking fields default and cap at four", () => {
    expect(trackingFieldsFor({ name: "Bench Press" })).toEqual(["weight", "reps", "rpe"]);
    expect(trackingFieldsFor({ name: "Plank" })).toEqual(["weight", "time", "rpe"]);
    expect(trackingFieldsFor({ name: "Row", trackingFields: ["distance", "time", "calories", "rpe", "reps", "bogus"] })).toEqual(["distance", "time", "calories", "rpe"]);
  });
  it("session-only superset pairing groups consecutive entries", () => {
    const session = { entries: [
      { id: "1", blockId: "b1", supersetGroupId: "g1", sets: [] },
      { id: "2", blockId: "b2", supersetGroupId: "g1", sets: [] },
      { id: "3", blockId: "b3", sets: [] },
    ] };
    const steps = groupSessionSteps(session, { blocks: [] });
    expect(steps.map((s) => s.type)).toEqual(["superset", "single"]);
  });
  it("finish summary totals and tables", () => {
    const session = { entries: [
      { id: "1", name: "Bench Press", sets: [
        { load: "65", reps: "12", done: true }, { load: "65", reps: "10", done: true }, { load: "", reps: "", done: false },
      ] },
      { id: "2", name: "Plank", sets: [{ duration: "45s", done: true }] },
    ] };
    const sum = sessionSummary(session);
    expect(sum.totalSets).toBe(3);
    expect(sum.totalVolume).toBe(65 * 12 + 65 * 10);
    expect(sum.totalReps).toBe(22);
    expect(sum.exercises[0].rows[0]).toMatchObject({ weight: "65 kg", reps: "12", vol: 780 });
    expect(sum.exercises[0].rows[0].oneRm).toBe("-"); // >10 reps, Epley capped
    expect(sum.exercises[1].rows[0].weight).toBe("45s");
  });
});

describe("preview target + logger target line (Denis, 2026-12-16)", () => {
  it("preview target from program sets/reps", () => {
    expect(previewTarget({ sets: [{ targetReps: "12" }, { targetReps: "12" }, { targetReps: "12" }] })).toBe("3 × 12, 12, 12");
    expect(previewTarget({ sets: [{}, {}, {}] })).toBe("3 sets");
    expect(previewTarget({ name: "Plank", sets: [{ targetReps: "45s" }] })).toBe("1 × 45s");
    expect(previewTarget({ sets: [] })).toBe("");
  });
  it("logger target line", () => {
    expect(targetLine({ name: "Calf Raise", sets: [{ targetReps: "12" }, { targetReps: "12" }, { targetReps: "12" }] })).toBe("Target 3 sets x 12, 12, 12 reps");
    expect(targetLine({ name: "Deadbug", sets: [{}, {}, {}] })).toBe("Target 3 sets");
    expect(targetLine({}, 3)).toBe("Target 3 sets");
  });
  it("plates for an entered one-side barbell value", () => {
    expect(platesForSide("20")).toEqual([20]);
    expect(platesForSide("31.25")).toEqual([25, 5, 1.25]);
    expect(platesForSide("")).toBeNull();
  });
  it("finish summary volume and weight use real totals", () => {
    const session = { entries: [
      { id: "1", name: "DB Press", sets: [{ load: "20", reps: "10", done: true }] },
      { id: "2", name: "Barbell Squat", barKg: 15, sets: [{ load: "20", reps: "5", done: true }] },
    ] };
    const sum = sessionSummary(session);
    expect(sum.totalVolume).toBe(40 * 10 + 55 * 5);
    expect(sum.exercises[0].rows[0].weight).toBe("40 kg");
    expect(sum.exercises[1].rows[0].weight).toBe("55 kg");
  });
});
