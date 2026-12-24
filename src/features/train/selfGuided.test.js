import { describe, it, expect } from "vitest";
import {
  normalizeAccess, canCreateWorkouts, canClientEditWorkout,
  SELF_GUIDED_TEMPLATES, recommendTemplate, whyTemplateFits,
  programFromSelfGuidedTemplate, blankSelfGuidedProgram, materializeWorkout,
  myWorkoutsOf, saveMyWorkoutTemplate, applySelfGuidedAnswers,
} from "./selfGuided.js";
import { EXERCISE_LIBRARY } from "./exerciseLibraryData.js";
import { ATHLETIC_CATALOGUE, PROGRESSION_WAVE } from "./forgeMethod.js";
import { isoDate, startOfWeek } from "../../lib/dateUtils.js";

// The 50 agreed new exercises (Forge_50_New_Exercises.md), being added
// to the library in parallel. Template names may come from this list.
const NEW_EXERCISES = [
  "Barbell Snatch", "Power Snatch", "Hang Power Snatch", "Overhead Squat",
  "Clean and Jerk", "Power Clean", "Hang Power Clean", "Clean Pull",
  "Push Jerk", "Split Jerk", "Depth Jump", "Continuous Hurdle Hops",
  "Single-Leg Box Jump", "Medicine Ball Chest Pass",
  "Medicine Ball Overhead Backward Throw",
  "Half-Kneeling Rotational Medicine Ball Throw", "Plyometric Push-Up",
  "Split Jump", "Tuck Jump", "10-Metre Acceleration Sprint",
  "Band-Resisted Sprint", "5-10-5 Shuttle Run", "Inchworm Walkout",
  "Front-to-Back Leg Swing", "Lateral Leg Swing", "Walking Knee Hug",
  "Walking Figure-Four", "A-Skip", "High Knees", "Butt Kicks", "Carioca",
  "Frog Stretch", "Adductor Rockback", "Bench Thoracic Extension",
  "Sleeper Stretch", "Wrist Mobility Drill", "Prone Scorpion",
  "Elephant Walk", "Barbell Floor Press", "Larsen Press",
  "Dumbbell Pullover", "Gorilla Row", "Suitcase Deadlift",
  "Jefferson Deadlift", "Anderson Pin Squat",
  "Front-Foot Elevated Split Squat", "Reverse Nordic Curl",
  "Band Psoas March", "Barbell Wrist Curl", "Neck Extension",
];
const VALID_NAMES = new Set([
  ...EXERCISE_LIBRARY,
  ...ATHLETIC_CATALOGUE.map((c) => c.name),
  ...NEW_EXERCISES,
]);

describe("access defaults and protection", () => {
  it("defaults to coach-led with no creation, coach sessions protected", () => {
    expect(normalizeAccess(null)).toEqual({
      mode: "coach-led",
      canCreateWorkouts: false,
      coachSessionsProtected: true,
      coachCanSeeAndEdit: true,
    });
    expect(normalizeAccess({})).toEqual(normalizeAccess(null));
    expect(canCreateWorkouts({})).toBe(false);
    expect(canCreateWorkouts({ profile: {} })).toBe(false);
  });
  it("coach-led can create only when explicitly allowed", () => {
    const allowed = { selfGuided: { canCreateWorkouts: true } };
    expect(normalizeAccess(allowed).mode).toBe("coach-led");
    expect(normalizeAccess(allowed).canCreateWorkouts).toBe(true);
    expect(canCreateWorkouts({ profile: allowed })).toBe(true);
  });
  it("self-guided always implies creation, stale false cannot block it", () => {
    expect(normalizeAccess({ selfGuided: { mode: "self-guided" } })).toEqual({
      mode: "self-guided",
      canCreateWorkouts: true,
      coachSessionsProtected: true,
      coachCanSeeAndEdit: true,
    });
    expect(canCreateWorkouts({ selfGuided: { mode: "self-guided", canCreateWorkouts: false } })).toBe(true);
    // The coach-facing profile.accessMode switch wins over onboarding state.
    expect(normalizeAccess({ accessMode: "self-guided", selfGuided: {} }).mode).toBe("self-guided");
    expect(canCreateWorkouts({ accessMode: "self-guided", selfGuided: {} })).toBe(true);
    expect(normalizeAccess({
      accessMode: "coach-led",
      selfGuided: { mode: "self-guided", canCreateWorkouts: false },
    }).mode).toBe("coach-led");
    expect(canCreateWorkouts({ accessMode: "self-guided", profile: { selfGuided: {} } })).toBe(true);
  });
  it("client edits only own or template-copy workouts, and only when allowed", () => {
    const selfGuided = { selfGuided: { mode: "self-guided" } };
    expect(canClientEditWorkout({ origin: "self" }, selfGuided)).toBe(true);
    expect(canClientEditWorkout({ origin: "template" }, selfGuided)).toBe(true);
    expect(canClientEditWorkout({ origin: "coach" }, selfGuided)).toBe(false);
    expect(canClientEditWorkout({}, selfGuided)).toBe(false);
    expect(canClientEditWorkout(null, selfGuided)).toBe(false);
    expect(canClientEditWorkout({ origin: "self" }, {})).toBe(false);
    expect(canClientEditWorkout(
      { origin: "self" },
      { selfGuided: { mode: "self-guided", canCreateWorkouts: false } },
    )).toBe(true);
  });
});

describe("recommendation routing", () => {
  it("home equipment wins over goal and days", () => {
    expect(recommendTemplate({ equipment: "home", goal: "athletic", days: 6 }).id).toBe("home-zero-equipment");
    expect(recommendTemplate({ equipment: "No equipment", days: 4 }).id).toBe("home-zero-equipment");
    expect(recommendTemplate({ equipment: "bodyweight" }).id).toBe("home-zero-equipment");
  });
  it("athletic goal wins over days at a gym", () => {
    expect(recommendTemplate({ equipment: "Full gym", goal: "Athletic performance", days: 3 }).id)
      .toBe("athletic-performance");
    expect(recommendTemplate({ goal: "sport performance", days: 6 }).id).toBe("athletic-performance");
  });
  it("days map to gym templates, defaulting to full body 3", () => {
    expect(recommendTemplate({ days: 3 }).id).toBe("full-body-3");
    expect(recommendTemplate({ days: 4 }).id).toBe("upper-lower-4");
    expect(recommendTemplate({ days: 5 }).id).toBe("ppl-upper-lower-5");
    expect(recommendTemplate({ days: 6 }).id).toBe("ppl-6");
    expect(recommendTemplate({}).id).toBe("full-body-3");
    expect(recommendTemplate().id).toBe("full-body-3");
    expect(recommendTemplate({ daysPerWeek: 4 }).id).toBe("upper-lower-4");
  });
  it("routes by gender, age, goal, days and equipment", () => {
    const F = (a) => recommendTemplate({ gender: "Female", equipment: "Full gym", goal: "Build muscle", ...a }).id;
    const M = (a) => recommendTemplate({ gender: "Male", equipment: "Full gym", goal: "Build muscle", ...a }).id;
    expect(F({ ageBand: "18–29", days: 3 })).toBe("female-glute-full-body-3");
    expect(F({ ageBand: "18–29", days: 4 })).toBe("female-glute-upper-4");
    expect(F({ ageBand: "30–39", days: 5 })).toBe("female-glute-5");
    expect(F({ ageBand: "30–39", days: 6 })).toBe("female-glute-6");
    expect(F({ ageBand: "40–49", days: 4 })).toBe("female-functional-strength");
    expect(F({ ageBand: "50+", days: 6, goal: "Get stronger" })).toBe("female-functional-strength");
    expect(F({ ageBand: "18–29", days: 4, equipment: "Home, no equipment" })).toBe("female-home-zero-equipment");
    expect(F({ ageBand: "40–49", days: 4, equipment: "Home, no equipment" })).toBe("female-home-zero-equipment");
    expect(F({ ageBand: "18–29", days: 4, goal: "Athletic" })).toBe("athletic-performance");
    expect(M({ ageBand: "18–29", days: 4 })).toBe("upper-lower-4");
    expect(M({ ageBand: "40–49", days: 4 })).toBe("upper-lower-4");
    expect(M({ ageBand: "30–39", days: 3, equipment: "Home, no equipment" })).toBe("home-zero-equipment");
  });
  it("male and female same days differ, female is glute-led", () => {
    const names = (id, a) => SELF_GUIDED_TEMPLATES.find((t) => t.id === id).build(a)
      .flatMap((w) => w.blocks.flatMap((b) => b.exercises.map((e) => e.name)));
    const female = names("female-glute-upper-4", { gender: "Female", ageBand: "18–29" });
    const male = names("upper-lower-4", { gender: "Male", ageBand: "18–29" });
    expect(female).not.toEqual(male);
    expect(female.filter((n) => /Hip Thrust|Kickback|Abduction|Frog Pump/.test(n)).length).toBeGreaterThan(4);
    expect(male).toContain("Back Squat");
  });
  it("40+ swaps jumping out and adds balance, fat loss adds engine", () => {
    const older = SELF_GUIDED_TEMPLATES.find((t) => t.id === "athletic-performance")
      .build({ gender: "Male", ageBand: "40–49", goal: "Athletic" });
    const olderNames = older.flatMap((w) => w.blocks.flatMap((b) => b.exercises.map((e) => e.name)));
    expect(olderNames.some((n) => /Jump|Bounds|Plyometric|Pogo/.test(n))).toBe(false);
    expect(olderNames).toContain("Single-Leg Balance Reach");
    const functional = SELF_GUIDED_TEMPLATES.find((t) => t.id === "female-functional-strength")
      .build({ gender: "Female", ageBand: "40–49" });
    const fNames = functional.flatMap((w) => w.blocks.flatMap((b) => b.exercises.map((e) => e.name)));
    expect(fNames.some((n) => /Jump|Burpee/.test(n))).toBe(false);
    expect(fNames).toContain("Suitcase Carry");
    const fatLoss = SELF_GUIDED_TEMPLATES.find((t) => t.id === "female-glute-upper-4")
      .build({ gender: "Female", ageBand: "18–29", goal: "Lose fat" });
    expect(fatLoss[0].blocks.at(-1).exercises.map((e) => e.name)).toContain("Assault Bike Intervals");
  });
  it("whyTemplateFits gives plain reasons with no ticks", () => {
    const home = recommendTemplate({ equipment: "home", days: 3 });
    const reasons = whyTemplateFits(home, { equipment: "home", days: 3 });
    expect(reasons.length).toBeGreaterThan(2);
    expect(reasons.join(" ")).toMatch(/No equipment/);
    expect(reasons.join(" ")).toMatch(/3 training days/);
    for (const r of reasons) expect(r).not.toMatch(/[✓✔☑]/);
    expect(whyTemplateFits("nope", {})).toEqual([]);
  });
});

describe("templates", () => {
  it("has male, female, home, athletic and functional templates", () => {
    expect(SELF_GUIDED_TEMPLATES.map((t) => t.id)).toEqual([
      "full-body-3", "upper-lower-4", "ppl-upper-lower-5", "ppl-6",
      "home-zero-equipment", "athletic-performance",
      "female-glute-full-body-3", "female-glute-upper-4", "female-glute-5",
      "female-glute-6", "female-home-zero-equipment", "female-functional-strength",
    ]);
    expect(SELF_GUIDED_TEMPLATES.filter((t) => t.sex === "female")).toHaveLength(6);
    for (const t of SELF_GUIDED_TEMPLATES) {
      for (const field of ["name", "days", "level", "equipment", "duration", "goal", "description"]) {
        expect(t[field], `${t.id} ${field}`).toBeTruthy();
      }
      expect(["gym", "home", "athletic", "functional"]).toContain(t.category);
      expect(t.build({})).toHaveLength(t.days);
    }
    for (const t of SELF_GUIDED_TEMPLATES) {
      expect(`${t.name} ${t.description}`, `${t.id} visible wording`).not.toMatch(/\b(female|male|women|men)\b/i);
    }
    expect(SELF_GUIDED_TEMPLATES.find((t) => t.id === "home-zero-equipment").category).toBe("home");
    expect(SELF_GUIDED_TEMPLATES.find((t) => t.id === "athletic-performance").category).toBe("athletic");
  });
  it("builds real sessions with valid exercise names only", () => {
    for (const t of SELF_GUIDED_TEMPLATES) {
      const workouts = t.build({});
      const days = workouts.map((w) => w.dayOfWeek);
      expect(new Set(days).size).toBe(days.length);
      for (const w of workouts) {
        expect(w.origin).toBe("template");
        expect(w.sourceTemplateId).toBe(t.id);
        expect(w.dayOfWeek).toBeGreaterThanOrEqual(1);
        expect(w.dayOfWeek).toBeLessThanOrEqual(7);
        const blockNames = w.blocks.map((b) => b.name);
        if (t.category === "athletic") {
          expect(blockNames).toEqual(["Prepare", "Primer", "Power", "Strength", "Athletic Circuit", "Finisher"]);
        } else {
          expect(blockNames[0]).toBe("Warm-up");
          expect(blockNames).toContain("Main");
          expect(blockNames[blockNames.length - 1]).toBe("Finisher");
        }
        for (const b of w.blocks) {
          expect(b.exercises.length).toBeGreaterThan(0);
          for (const e of b.exercises) {
            expect(VALID_NAMES.has(e.name), `${t.id}: ${e.name}`).toBe(true);
            expect(e.sets.length).toBeGreaterThan(0);
            expect(e.sets[0].targetReps).toBeTruthy();
            expect(e.rest).toBeTruthy();
            expect(e.note).toBeTruthy();
          }
        }
      }
      // A superset block appears somewhere in every template that is
      // not section-based athletic work.
      if (t.category !== "athletic") {
        const types = workouts.flatMap((w) => w.blocks.map((b) => b.type));
        expect(types).toContain("superset");
      }
    }
  });
  it("home template is truly zero equipment", () => {
    const home = SELF_GUIDED_TEMPLATES.find((t) => t.id === "home-zero-equipment");
    for (const w of home.build({})) {
      for (const b of w.blocks) {
        for (const e of b.exercises) expect(e.loadType).toBe("BW");
      }
    }
  });
  it("athletic template covers Forge Method qualities", () => {
    const athletic = SELF_GUIDED_TEMPLATES.find((t) => t.id === "athletic-performance");
    const qualities = new Set(
      athletic.build({}).flatMap((w) => w.blocks.flatMap((b) => b.exercises.map((e) => e.quality))),
    );
    for (const q of ["Power", "Speed", "Strength", "Engine", "Rotation", "Resilience"]) {
      expect(qualities.has(q), q).toBe(true);
    }
  });
});

describe("program from template", () => {
  it("builds 8 wave weeks from Monday, deload halved, fresh ids", () => {
    const answers = { days: 3, equipment: "Full gym", goal: "Muscle" };
    const p = programFromSelfGuidedTemplate("full-body-3", answers, "Brian Smith");
    expect(p.name).toBe("3-Day Full Body");
    expect(p.sourceTemplateId).toBe("full-body-3");
    expect(p.selfGuidedAnswers).toEqual(answers);
    expect(p.startDate).toBe(isoDate(startOfWeek(new Date())));
    expect(p.weeks).toHaveLength(8);
    expect(p.weeks.map((w) => w.label)).toEqual(PROGRESSION_WAVE.map((w) => w.label));
    for (const week of p.weeks) {
      expect(week.workouts).toHaveLength(3);
      for (const w of week.workouts) {
        expect(w.origin).toBe("template");
        expect(w.sourceTemplateId).toBe("full-body-3");
      }
    }
    const setCount = (week) => week.workouts[0].blocks
      .flatMap((b) => b.exercises).reduce((n, e) => n + e.sets.length, 0);
    expect(setCount(p.weeks[3])).toBeLessThan(setCount(p.weeks[0]));
    const firstExerciseSets = (week) => week.workouts[0].blocks[1].exercises[0].sets.length;
    expect(firstExerciseSets(p.weeks[0])).toBe(4);
    expect(firstExerciseSets(p.weeks[3])).toBe(2);
    const ids = p.weeks.flatMap((w) => w.workouts.map((wo) => wo.id));
    expect(new Set(ids).size).toBe(ids.length);
    const exerciseIds = p.weeks.flatMap((w) => w.workouts.flatMap((wo) => wo.blocks.flatMap((b) => b.exercises.map((e) => e.id))));
    expect(new Set(exerciseIds).size).toBe(exerciseIds.length);
  });
  it("accepts a template object and rejects unknown ids", () => {
    const t = SELF_GUIDED_TEMPLATES[1];
    expect(programFromSelfGuidedTemplate(t).name).toBe(t.name);
    expect(programFromSelfGuidedTemplate("nope")).toBeNull();
  });
  it("copy isolation: mutating a program never mutates a template rebuild", () => {
    const p = programFromSelfGuidedTemplate("upper-lower-4", {});
    p.weeks[0].workouts[0].name = "Mutated";
    p.weeks[0].workouts[0].blocks[1].exercises[0].name = "Mutated Exercise";
    p.weeks[0].workouts[0].blocks[1].exercises[0].sets.length = 0;
    const rebuilt = programFromSelfGuidedTemplate("upper-lower-4", {});
    expect(rebuilt.weeks[0].workouts[0].name).toBe("Upper A");
    expect(rebuilt.weeks[0].workouts[0].blocks[1].exercises[0].name).toBe("Barbell Bench Press");
    expect(rebuilt.weeks[0].workouts[0].blocks[1].exercises[0].sets).toHaveLength(4);
    // Weeks inside one program are isolated from each other too.
    expect(p.weeks[1].workouts[0].name).toBe("Upper A");
    const t = SELF_GUIDED_TEMPLATES.find((x) => x.id === "upper-lower-4");
    expect(t.build({})[0].blocks[1].exercises[0].name).toBe("Barbell Bench Press");
  });
  it("blank program is 8 empty wave weeks from Monday", () => {
    const p = blankSelfGuidedProgram("Brian Smith");
    expect(p.weeks).toHaveLength(8);
    expect(p.weeks.map((w) => w.label)).toEqual(PROGRESSION_WAVE.map((w) => w.label));
    expect(p.weeks.every((w) => w.workouts.length === 0)).toBe(true);
    expect(p.startDate).toBe(isoDate(startOfWeek(new Date())));
    expect(blankSelfGuidedProgram().name).toBeTruthy();
  });
});

describe("materializeWorkout", () => {
  const myWorkout = () => ({
    id: "mine-1", name: "My Session", note: "", dayOfWeek: 2,
    blocks: [{ id: "b1", type: "straight", name: "Main", rounds: 1, exercises: [] }],
  });
  it("creates an 8-week program when there is none", () => {
    const { program, error } = materializeWorkout(null, myWorkout());
    expect(error).toBeNull();
    expect(program.weeks).toHaveLength(8);
    const placed = program.weeks[0].workouts[0];
    expect(placed.name).toBe("My Session");
    expect(placed.dayOfWeek).toBe(2);
    expect(placed.origin).toBe("self");
    expect(placed.sourceWorkoutId).toBe("mine-1");
    expect(placed.id).not.toBe("mine-1");
    expect(program.weeks[1].workouts).toHaveLength(0);
  });
  it("repeat fills the chosen week onward with fresh ids, same source", () => {
    const { program, error } = materializeWorkout(null, myWorkout(), { weekNum: 3, repeat: true });
    expect(error).toBeNull();
    expect(program.weeks[0].workouts).toHaveLength(0);
    expect(program.weeks[1].workouts).toHaveLength(0);
    const placed = program.weeks.slice(2).map((w) => w.workouts[0]);
    expect(placed).toHaveLength(6);
    expect(new Set(placed.map((w) => w.id)).size).toBe(6);
    expect(new Set(placed.map((w) => w.sourceWorkoutId))).toEqual(new Set(["mine-1"]));
    expect(placed.every((w) => w.dayOfWeek === 2)).toBe(true);
  });
  it("replaces its own previous copy on that day, other days untouched", () => {
    const first = materializeWorkout(null, myWorkout(), { repeat: true }).program;
    const otherDay = { ...myWorkout(), id: "other-1", name: "Other Day", dayOfWeek: 4 };
    const withOther = materializeWorkout(first, otherDay, { repeat: true }).program;
    const edited = { ...myWorkout(), name: "My Session Edited" };
    const { program, error } = materializeWorkout(withOther, edited, { weekNum: 2, repeat: true });
    expect(error).toBeNull();
    expect(program.weeks[0].workouts.find((w) => w.dayOfWeek === 2).name).toBe("My Session");
    for (const week of program.weeks.slice(1)) {
      expect(week.workouts).toHaveLength(2);
      expect(week.workouts.find((w) => w.dayOfWeek === 2).name).toBe("My Session Edited");
      expect(week.workouts.find((w) => w.dayOfWeek === 4).name).toBe("Other Day");
    }
    // Original program was not mutated.
    expect(withOther.weeks[1].workouts.find((w) => w.dayOfWeek === 2).name).toBe("My Session");
  });
  it("preserves template origin when editing a template copy", () => {
    const copy = { ...myWorkout(), origin: "template", sourceTemplateId: "full-body-3" };
    const { program } = materializeWorkout(null, copy);
    expect(program.weeks[0].workouts[0].origin).toBe("template");
    expect(program.weeks[0].workouts[0].sourceTemplateId).toBe("full-body-3");
  });
  it("refuses to overwrite a coach or legacy workout, atomically", () => {
    const coachProgram = programFromSelfGuidedTemplate("full-body-3", {});
    // Turn week 5 Monday into a coach session, as if the coach wrote it.
    coachProgram.weeks[4].workouts[0] = { ...coachProgram.weeks[4].workouts[0], origin: "coach", name: "Coach Session" };
    const snapshot = JSON.stringify(coachProgram);
    const attempt = { ...myWorkout(), dayOfWeek: 1 };
    const refused = materializeWorkout(coachProgram, attempt, { weekNum: 3, repeat: true });
    expect(refused.error).toBe("coach-protected");
    expect(refused.program).toBe(coachProgram);
    expect(JSON.stringify(coachProgram)).toBe(snapshot);

    const legacy = blankSelfGuidedProgram("");
    legacy.weeks[0].workouts = [{ id: "legacy-1", name: "Legacy", note: "", dayOfWeek: 2, blocks: [] }];
    const refusedLegacy = materializeWorkout(legacy, myWorkout());
    expect(refusedLegacy.error).toBe("coach-protected");
    expect(refusedLegacy.program).toBe(legacy);
  });
});

describe("my workouts and onboarding answers", () => {
  it("upserts my workouts by id without mutating the profile", () => {
    const profile = { name: "Brian", selfGuided: { mode: "self-guided" } };
    const w1 = { id: "w1", name: "Mine", dayOfWeek: 1, blocks: [] };
    const p1 = saveMyWorkoutTemplate(profile, w1);
    expect(p1).not.toBe(profile);
    expect(myWorkoutsOf(p1)).toHaveLength(1);
    expect(myWorkoutsOf(p1)[0].origin).toBe("self");
    expect(myWorkoutsOf(profile)).toHaveLength(0);

    const p2 = saveMyWorkoutTemplate(p1, { id: "w2", name: "Second", dayOfWeek: 3, blocks: [] });
    expect(myWorkoutsOf(p2).map((w) => w.id)).toEqual(["w1", "w2"]);
    const p3 = saveMyWorkoutTemplate(p2, { id: "w1", name: "Mine Edited", dayOfWeek: 2, blocks: [] });
    expect(myWorkoutsOf(p3)).toHaveLength(2);
    expect(myWorkoutsOf(p3)[0].name).toBe("Mine Edited");
    expect(myWorkoutsOf(p2)[0].name).toBe("Mine");
    expect(p3.name).toBe("Brian");
    expect(p3.selfGuided.mode).toBe("self-guided");

    const p4 = saveMyWorkoutTemplate(p3, { name: "No Id Yet", dayOfWeek: 5, blocks: [] });
    expect(myWorkoutsOf(p4)).toHaveLength(3);
    expect(myWorkoutsOf(p4)[2].id).toBeTruthy();
  });
  it("applySelfGuidedAnswers stores answers and onboardedAt on a new profile", () => {
    const profile = { name: "Brian" };
    const answers = { days: 4, equipment: "Full gym", goal: "Muscle" };
    const next = applySelfGuidedAnswers(profile, answers);
    expect(next).not.toBe(profile);
    expect(profile.selfGuided).toBeUndefined();
    expect(next.selfGuided.answers).toEqual(answers);
    expect(next.selfGuided.onboardedAt).toBeTruthy();
    expect(next.accessMode).toBe("self-guided");
    expect(normalizeAccess(next).mode).toBe("self-guided");
    expect(canCreateWorkouts(next)).toBe(true);
    answers.days = 6;
    expect(next.selfGuided.answers.days).toBe(4);
  });
});
