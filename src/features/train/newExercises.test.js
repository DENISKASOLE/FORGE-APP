import { describe, it, expect } from "vitest";
import { EXERCISE_LIBRARY } from "./exerciseLibraryData.js";
import { EXERCISE_TAXONOMY, MUSCLE_GROUPS, MOVEMENT_PATTERNS } from "./exerciseTaxonomy.js";

// The 100 exercises added 2026-12-19 (Forge_100_New_Exercises.md), with
// verified YouTube demos (Forge_100_Exercise_Videos.md): no Shorts,
// nothing over 2:00. Exercises with no exact demo under 2:00 stay
// link-free and are listed in NO_VIDEO_YET rather than breaking the rule.
const NEW_EXERCISES = [
  "Barbell Snatch",
  "Power Snatch",
  "Hang Power Snatch",
  "Overhead Squat",
  "Clean and Jerk",
  "Power Clean",
  "Hang Power Clean",
  "Clean Pull",
  "Push Jerk",
  "Split Jerk",
  "Depth Jump",
  "Continuous Hurdle Hops",
  "Single-Leg Box Jump",
  "Medicine Ball Chest Pass",
  "Medicine Ball Overhead Backward Throw",
  "Half-Kneeling Rotational Medicine Ball Throw",
  "Plyometric Push-Up",
  "Split Jump",
  "Tuck Jump",
  "10-Metre Acceleration Sprint",
  "Band-Resisted Sprint",
  "5-10-5 Shuttle Run",
  "Inchworm Walkout",
  "Front-to-Back Leg Swing",
  "Lateral Leg Swing",
  "Walking Knee Hug",
  "Walking Figure-Four",
  "A-Skip",
  "High Knees",
  "Butt Kicks",
  "Carioca",
  "Frog Stretch",
  "Adductor Rockback",
  "Bench Thoracic Extension",
  "Sleeper Stretch",
  "Wrist Mobility Drill",
  "Prone Scorpion",
  "Elephant Walk",
  "Barbell Floor Press",
  "Larsen Press",
  "Dumbbell Pullover",
  "Gorilla Row",
  "Suitcase Deadlift",
  "Jefferson Deadlift",
  "Anderson Pin Squat",
  "Front-Foot Elevated Split Squat",
  "Reverse Nordic Curl",
  "Band Psoas March",
  "Barbell Wrist Curl",
  "Neck Extension",
  "Kettlebell Deadlift",
  "Kettlebell Windmill",
  "Kettlebell Halo",
  "Kettlebell Front Rack Carry",
  "Sandbag Shouldering",
  "Yoke Carry",
  "Log Press",
  "Cable Shrug",
  "Cable Step-Up",
  "Cable Romanian Deadlift",
  "Cable Hip Flexion",
  "Cable Wrist Extension",
  "Mag-Grip Lat Pulldown",
  "B-Stance Hip Thrust",
  "Kas Glute Bridge",
  "Sliding Leg Curl",
  "Stability Ball Leg Curl",
  "Curtsy Lunge",
  "Banded Hip Thrust",
  "45-Degree Glute-Biased Hip Extension",
  "Kroc Row",
  "Towel Pull-Up",
  "Chest-Supported Rear Delt Row",
  "Lu Raise",
  "Cuban Press",
  "Powell Raise",
  "Cross Cable Tricep Extension",
  "Hanging Windshield Wiper",
  "Lying Leg Raise",
  "Dumbbell Side Bend",
  "GHD Sit-Up",
  "Kettlebell Around the World",
  "Suitcase March",
  "Devil Press",
  "Dumbbell Thruster",
  "Man Maker",
  "BikeErg Intervals",
  "Neck Flexion",
  "Reverse Wrist Curl",
  "Band Finger Extension",
  "Peterson Step-Up",
  "Bent-Knee Calf Raise",
  "Single-Leg Balance Reach",
  "Pistol Squat",
  "Shrimp Squat",
  "Skater Squat",
  "Archer Push-Up",
  "Pseudo-Planche Push-Up",
  "L-Sit",
  "Muscle-Up",
];
const NO_VIDEO_YET = [];

describe("100 new exercises", () => {
  it("lists exactly 100 new names", () => {
    expect(NEW_EXERCISES).toHaveLength(100);
    expect(new Set(NEW_EXERCISES).size).toBe(100);
  });

  it("has each new exercise exactly once in the library, 496 total, no duplicates", () => {
    expect(EXERCISE_LIBRARY).toHaveLength(496);
    expect(new Set(EXERCISE_LIBRARY.map((n) => n.toLowerCase())).size).toBe(496);
    for (const name of NEW_EXERCISES) {
      expect(EXERCISE_LIBRARY.filter((n) => n === name)).toHaveLength(1);
    }
  });

  it("has taxonomy for each new exercise with valid group, pattern, cues, equipment and category", () => {
    for (const name of NEW_EXERCISES) {
      const meta = EXERCISE_TAXONOMY[name];
      expect(meta, name).toBeTruthy();
      expect(MUSCLE_GROUPS, name).toContain(meta.muscleGroup);
      expect(MOVEMENT_PATTERNS, name).toContain(meta.movementPattern);
      expect(meta.cues.length, name).toBeGreaterThanOrEqual(2);
      expect(meta.cues.length, name).toBeLessThanOrEqual(3);
      for (const cue of meta.cues) expect(cue.trim(), name).toBeTruthy();
      expect(meta.equipment, name).toBeTruthy();
      expect(meta.category, name).toBeTruthy();
    }
  });

  it("carries a verified non-Shorts YouTube watch link on every new exercise except flagged ones", () => {
    const linked = NEW_EXERCISES.filter((n) => !NO_VIDEO_YET.includes(n));
    expect(linked.length + NO_VIDEO_YET.length).toBe(100);
    const ids = new Set();
    for (const name of linked) {
      const url = EXERCISE_TAXONOMY[name]?.videoUrl || "";
      expect(url, name).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,}$/);
      expect(url, name).not.toMatch(/shorts/i);
      ids.add(url.split("v=")[1]);
    }
    expect(ids.size).toBe(linked.length);
    for (const name of NO_VIDEO_YET) {
      expect(EXERCISE_TAXONOMY[name], name).not.toHaveProperty("videoUrl");
    }
  });
});
