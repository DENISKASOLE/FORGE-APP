import { describe, it, expect } from "vitest";
import {
  mergeExerciseLibrary, searchExerciseRows, catalogueVideoFor,
  applyDeadVideoOverride, CATALOGUE_COUNT,
} from "./exerciseCatalogue.js";
import { getExerciseMeta } from "./exerciseMeta.js";
import { libraryVideoFor, resolveExerciseThumb } from "./exerciseVideos.js";
import { swapOptions } from "./substitutes.js";
import { ATHLETIC_CATALOGUE } from "../features/train/forgeMethod.js";

describe("merged exercise library", () => {
  it("shows the whole catalogue with a video on every row", () => {
    const rows = mergeExerciseLibrary([]);
    expect(rows).toHaveLength(513);
    expect(CATALOGUE_COUNT).toBe(513);
    expect(new Set(rows.map((r) => r.name.toLowerCase())).size).toBe(513);
    for (const r of rows) {
      expect(r.videoUrl, r.name).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,}$/);
      expect(r.muscleGroup, r.name).toBeTruthy();
      expect(r.movementPattern, r.name).toBeTruthy();
      expect(r.coachingCues.length, r.name).toBeGreaterThanOrEqual(2);
      expect(r.isCustom).toBe(false);
    }
  });

  it("includes all 35 Forge Method exercises with videos, no Add video needed", () => {
    const rows = mergeExerciseLibrary([]);
    for (const c of ATHLETIC_CATALOGUE) {
      const row = rows.find((r) => r.name === c.name);
      expect(row, c.name).toBeTruthy();
      expect(row.isForgeMethod, c.name).toBe(true);
      expect(row.videoUrl, c.name).toBeTruthy();
      expect(c.videoUrl, c.name).toBe(row.videoUrl);
    }
  });

  it("coach entry wins, catalogue fills blanks, no duplicates", () => {
    const rows = mergeExerciseLibrary([
      { id: "1", name: "SLED PULL", videoUrl: "https://www.youtube.com/watch?v=deaddead123" },
      { id: "2", name: "Air Bike", muscleGroup: "Full body", movementPattern: "Rotation/Anti-rotation", needsReview: true },
      { id: "3", name: "My Special Move", videoUrl: "https://www.youtube.com/watch?v=abcdefghijk" },
      { id: "4", name: "Barbell Bench Press", videoUrl: "https://www.youtube.com/watch?v=denisown1234", muscleGroup: "Chest", substitutes: ["Dumbbell Bench Press"] },
    ]);
    expect(rows).toHaveLength(514);
    const sled = rows.find((r) => r.name === "Sled Pull");
    expect(sled.isCustom).toBe(true);
    expect(sled.videoUrl).toBe(catalogueVideoFor("Sled Pull"));
    expect(sled.videoUrl).not.toContain("deaddead123");
    const bike = rows.find((r) => r.name === "Air Bike");
    expect(bike.movementPattern).toBe("Conditioning");
    expect(bike.videoUrl).toBeTruthy();
    expect(bike.coachingCues.length).toBeGreaterThanOrEqual(2);
    const bench = rows.find((r) => r.name === "Barbell Bench Press");
    expect(bench.videoUrl).toContain("denisown1234");
    expect(bench.substitutes).toEqual(["Dumbbell Bench Press"]);
    expect(rows.find((r) => r.name === "My Special Move").isCatalogue).toBe(false);
  });

  it("search finds catalogue exercises by normalized query and filters", () => {
    const rows = mergeExerciseLibrary([]);
    expect(searchExerciseRows(rows, { query: "snatch" }).map((r) => r.name)).toContain("Barbell Snatch");
    expect(searchExerciseRows(rows, { query: "SLED PULLS" }).map((r) => r.name)).toEqual(["Sled Pull"]);
    expect(searchExerciseRows(rows, { query: "trap bar jump" }).map((r) => r.name)).toEqual(["Trap Bar Jump"]);
    const conditioning = searchExerciseRows(rows, { movementPattern: "Conditioning" });
    expect(conditioning.map((r) => r.name)).toContain("Air Bike");
    expect(conditioning.every((r) => r.movementPattern === "Conditioning")).toBe(true);
    const mobility = searchExerciseRows(rows, { movementPattern: "Mobility" });
    expect(mobility.map((r) => r.name)).toContain("Couch Stretch");
  });

  it("dead override only touches known-dead names", () => {
    expect(applyDeadVideoOverride("Sled Pull", "https://www.youtube.com/watch?v=deaddead123"))
      .toBe(catalogueVideoFor("sled pull"));
    expect(applyDeadVideoOverride("Sled Push", "https://www.youtube.com/watch?v=denisown1234"))
      .toBe("https://www.youtube.com/watch?v=denisown1234");
    expect(libraryVideoFor("SLED PULL", [{ name: "Sled Pull", videoUrl: "https://www.youtube.com/watch?v=deaddead123" }]))
      .toBe(catalogueVideoFor("Sled Pull"));
    expect(libraryVideoFor("Barbell Snatch", [])).toBe(catalogueVideoFor("Barbell Snatch"));
    const thumb = resolveExerciseThumb({ name: "SLED PULL", exercise: { name: "SLED PULL", videoUrl: "https://www.youtube.com/watch?v=deaddead123" }, library: [] });
    expect(thumb.watchUrl).toBe(catalogueVideoFor("Sled Pull"));
  });

  it("meta resolves normalized names and fills video/cues from catalogue", () => {
    const meta = getExerciseMeta("AIR BIKE", {
      customItems: [{ name: "Air Bike", muscleGroup: "Full body", movementPattern: "Rotation/Anti-rotation", needsReview: true }],
    });
    expect(meta.movementPattern).toBe("Conditioning");
    expect(meta.videoUrl).toBe(catalogueVideoFor("Air Bike"));
    expect(meta.cues.length).toBeGreaterThanOrEqual(2);
    expect(getExerciseMeta("Barbell Snatch").videoUrl).toBeTruthy();
  });

  it("coach swap search covers the catalogue, client swaps stay approved-only", () => {
    const coach = swapOptions({ originalName: "Deadlift", library: [], isCoach: true, query: "snatch" });
    expect(coach.options).toContain("Barbell Snatch");
    const client = swapOptions({ originalName: "Deadlift", library: [], isCoach: false, query: "snatch" });
    expect(client.options).toEqual([]);
  });
});
