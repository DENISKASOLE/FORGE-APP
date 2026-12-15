// Smoke renders for the Train redesign (Dec 2026, minimal white/black
// direction approved 2026-12-15): client home, coach
// week, logger and finish summary must all render from real program data.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgramWeekView, ProgramTab, WorkoutSession, DayDetail, TrainHeroCard } from "./TrainScreens.jsx";
import { SetLogRows } from "./SetLogRows.jsx";
import { ExerciseVisual } from "./ExerciseVisual.jsx";
import { newProgram, newWorkout, newBlock, newExercise, buildProgramDays, normalizeProgramDays, programTiming, programNameForClient } from "../../lib/programModel.js";
import { startSession, emptyTrainingLogs } from "../../lib/trainingLogs.js";
import { isoDate, startOfWeek, addDays } from "../../lib/dateUtils.js";

function sampleProgram({ name = "Strength Block", startOffsetDays = 0 } = {}) {
  const p = newProgram(name, "Build muscle", 4);
  p.startDate = isoDate(addDays(startOfWeek(new Date()), startOffsetDays));
  const todayDow = ((new Date().getDay() + 6) % 7) + 1;
  const wo = newWorkout("Upper Body Strength");
  wo.dayOfWeek = todayDow;
  wo.note = "Warm up with band pull-aparts.";
  const b = newBlock("straight");
  const ex = newExercise("Barbell Bench Press");
  ex.rest = "90s"; ex.tempo = "3010"; ex.note = "Pause on the chest.";
  ex.sets = ex.sets.map((s) => ({ ...s, targetReps: "8", targetLoad: "60", targetRpe: "8" }));
  const ex2 = newExercise("Chest-Supported Row");
  ex2.sets = ex2.sets.map((s) => ({ ...s, targetReps: "10", targetLoad: "40" }));
  b.exercises = [ex, ex2];
  const warm = newBlock("straight"); warm.name = "Warm-up";
  const bike = newExercise("Bike"); bike.sets = [{ ...bike.sets[0], targetReps: "3 min" }];
  warm.exercises = [bike];
  const sup = newBlock("superset");
  const curl = newExercise("Incline Bicep Curl");
  curl.sets = curl.sets.map((x) => ({ ...x, targetReps: "12", targetLoad: "14" }));
  const press = newExercise("Incline Dumbbell Press");
  press.sets = press.sets.map((x) => ({ ...x, targetReps: "12", targetLoad: "30" }));
  sup.exercises = [press, curl];
  const fin = newBlock("circuit"); fin.name = "Finisher"; fin.rounds = 2;
  const plank = newExercise("Plank"); plank.sets = plank.sets.map((x) => ({ ...x, targetReps: "45s" }));
  fin.exercises = [plank];
  wo.blocks = [warm, b, sup, fin];
  const wo2 = newWorkout("Legs");
  wo2.dayOfWeek = todayDow === 7 ? 1 : todayDow + 1;
  wo2.blocks = [b];
  p.weeks[0].workouts = [wo, wo2];
  p.weeks[0].focus = "Build"; p.weeks[0].targetRpe = "8";
  return normalizeProgramDays(p);
}

describe("train redesign smoke", () => {
  it("renders client Train home with the session name as the start link", () => {
    const program = sampleProgram();
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode onStartDay={() => {}} />);
    expect(html).toContain("Upper Body Strength");
    expect(html).toContain("6 exercises");
    expect(html).toContain("Week 1 of 4");
    expect(html).toContain('aria-label="Start Upper Body Strength workout"');
    // Denis 2026-12-15: no Start button, no stats card, no hero chips/note.
    expect(html).not.toContain("Start workout");
    expect(html).not.toContain("Sessions this week");
    expect(html).not.toContain("Exercises planned");
    expect(html).not.toContain("Rest days");
    expect(html).not.toContain("Warm up with band pull-aparts.");
    expect(html).toContain("Today&#x27;s exercises");
    expect(html).toContain("Your program");
    expect(html).toContain("Next");
    expect(html).toContain("Barbell Bench Press");
    expect(html).toContain("border-radius:26px");
  });
  it("hero card is one tappable button with no thumbnail; tapping calls the start handler", () => {
    let taps = 0;
    const el = TrainHeroCard({
      title: "FUNCTIONAL", pillLabel: "Next", exerciseCount: 8, weekNum: 17, totalWeeks: 21,
      onTap: () => { taps += 1; }, ariaLabel: "Start FUNCTIONAL workout",
    });
    expect(el.type).toBe("button");
    expect(el.props["aria-label"]).toBe("Start FUNCTIONAL workout");
    // No image / visual anywhere in the hero tree.
    const types = [];
    const walk = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (node.type) types.push(node.type);
      walk(node.props?.children);
    };
    walk(el);
    expect(types).not.toContain("img");
    const html = renderToString(el);
    expect(html).toContain("FUNCTIONAL");
    expect(html).toContain("8 exercises");
    expect(html).toContain("Week 17 of 21");
    expect(html).toContain("›");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Start workout");
    el.props.onClick();
    expect(taps).toBe(1);
  });
  it("renders an ended program as a catch-up final week, not a dead week", () => {
    const program = sampleProgram({ name: "UDIT's Program", startOffsetDays: -35 });
    const finalWorkout = newWorkout("Push Strength");
    finalWorkout.dayOfWeek = 1;
    finalWorkout.blocks = program.weeks[0].workouts[0].blocks;
    program.weeks[3].workouts = [finalWorkout];
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={4} setWeekNum={() => {}} onOpen={() => {}} clientMode onStartDay={() => {}} />);
    expect(programTiming(program).phase).toBe("ended");
    expect(html).toContain("Program complete");
    // Hero is the unfinished session's name, tappable to catch up.
    expect(html).toContain("Push Strength");
    expect(html).toContain('aria-label="Catch up Push Strength workout"');
    expect(html).not.toContain("Finish your final week");
    expect(html).not.toContain("Catch up final workout");
    expect(html).not.toContain("Sessions in final week");
    expect(html).not.toContain("Exercises planned");
    expect(html).not.toContain("Rest days");
    expect(html).toContain("Final week");
    expect(html).toContain("Catch up");
    expect(html).toContain("Final week exercises");
    expect(html).not.toContain("Earlier this week");
  });
  it("renders an upcoming program with a preview card", () => {
    const program = sampleProgram({ startOffsetDays: 7 });
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode onStartDay={() => {}} />);
    expect(programTiming(program).phase).toBe("upcoming");
    expect(html).toContain("Upper Body Strength");
    expect(html).toContain('aria-label="Preview Upper Body Strength workout"');
    expect(html).toContain("Starts");
    expect(html).not.toContain("Preview first workout");
    expect(html).not.toContain("Sessions in week 1");
    expect(html).not.toContain("Exercises planned");
    expect(html).not.toContain("Rest days");
  });
  it("rewrites another client's possessive program name but keeps custom names", () => {
    expect(programNameForClient("UDIT's Program", "DENIS")).toBe("DENIS's Program");
    expect(programNameForClient("DENIS's Program", "DENIS")).toBe("DENIS's Program");
    expect(programNameForClient("ENHANCE Strength Block", "DENIS")).toBe("ENHANCE Strength Block");
    const program = sampleProgram({ name: "UDIT's Program" });
    const client = { id: "c1", name: "DENIS", goal: "Build muscle", program, trainingLogs: emptyTrainingLogs(), trainer_id: null };
    const html = renderToString(<ProgramTab client={client} updateClient={() => {}} isCoach={false} />);
    expect(html).toContain("DENIS&#x27;s Program");
    expect(html).not.toContain("UDIT");
  });
  it("renders coach week view", () => {
    const program = sampleProgram();
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} />);
    expect(html).toContain("This week");
  });
  it("renders ProgramTab client + coach", () => {
    const program = sampleProgram();
    const client = { id: "c1", name: "DENIS", goal: "Build muscle", program, trainingLogs: emptyTrainingLogs(), trainer_id: null };
    expect(renderToString(<ProgramTab client={client} updateClient={() => {}} isCoach={false} />)).toContain("Train");
    expect(renderToString(<ProgramTab client={client} updateClient={() => {}} isCoach />)).toContain("Edit Program");
  });
  it("renders logger and finish summary", () => {
    const program = sampleProgram();
    const week = program.weeks[0];
    const workout = week.workouts[0];
    const session = startSession(program, week, workout);
    session.entries[0].sets[0] = { ...session.entries[0].sets[0], duration: "3 min", done: true };
    session.entries[1].sets[0] = { ...session.entries[1].sets[0], load: "60", reps: "8", rpe: "8", done: true };
    const client = { id: "c1", name: "DENIS", trainer_id: null };
    const html = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={session} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect(html).toContain("Barbell Bench Press");
    expect(html).toContain("Warm-up");
    expect(html).toContain("Main");
    expect(html).toContain("Incline Dumbbell Press + Incline Bicep Curl");
    expect(html).toContain("Finisher");
    expect(html).toContain("3 sets");
    expect(html).toContain("60kg");
    expect(html).toContain("8, 8, 8 reps");
    expect(html).toContain("Next");
    expect(html).toContain("Technique cues");
    expect(html).toContain("next: set 2");
    expect(html).toContain("Coach:");
    expect(html).toContain("Pause on the chest.");
    expect(html).toContain("+ Add set");
    expect(html).toContain("History");
    const done = { ...session, status: "completed", completedAt: new Date(Date.now() + 3600e3).toISOString(), startedAt: new Date().toISOString() };
    const fin = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={done} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect(fin).toContain("Total sets");
    expect(fin).toContain("Total volume");
    expect(fin).toContain("Total reps");
    expect(fin).toContain("How did it feel?");
    expect(fin).toContain("Save and send to coach");
    expect(fin).toContain("Share");
  });
  it("shows Best but no Last chip; last session stays as grey placeholders", () => {
    const entry = { id: "e1", name: "Shoulder Press Machine", sets: [1, 2, 3].map(() => ({ load: "", reps: "", duration: "", rpe: "", done: false })) };
    const lastSets = [
      { load: "45", reps: "8", done: true },
      { load: "50", reps: "10", done: true },
      { load: "45", reps: "6", done: true },
    ];
    const best = { set: { load: "50", reps: "10" }, date: "2026-11-11" };
    const html = renderToString(<SetLogRows entry={entry} timed={false} lastSets={lastSets} best={best} prog={null} rpePickerFor={null} setRpePickerFor={() => {}} patchSet={() => {}} addSet={() => {}} toggleDone={() => {}} onHistory={() => {}} />);
    expect(html).toContain("Best");
    expect(html).toContain("50kg x 10 reps");
    expect(html).not.toContain("Last");
    expect(html).not.toContain("45kg x 8 reps");
    // Grey prefill placeholders still carry last session's numbers.
    expect(html).toContain('placeholder="45"');
    expect(html).toContain('placeholder="8"');
    expect(html).toContain("History");
  });
  it("video thumbnails carry the red YouTube play badge; illustrations do not", () => {
    const thumb = { videoId: "abc", thumb: "https://img.youtube.com/vi/abc/mqdefault.jpg", thumbs: ["https://img.youtube.com/vi/abc/mqdefault.jpg"] };
    const withVideo = renderToString(<ExerciseVisual name="Russian Twist" thumb={thumb} size={80} />);
    expect(withVideo).toContain('data-testid="yt-play-badge"');
    expect(withVideo).toContain("background:#FF0000");
    // Very small on a standard 80px card (Denis: "make it very small").
    expect(withVideo).toContain("width:16px;height:11px");
    expect(withVideo).toContain('fill="#FFFFFF"');
    const noVideo = renderToString(<ExerciseVisual name="Plank" size={80} />);
    expect(noVideo).not.toContain("yt-play-badge");
  });
  it("renders day detail", () => {
    const program = sampleProgram();
    const days = buildProgramDays(program, emptyTrainingLogs());
    const today = days.find((d) => !d.isRest && d.weekNum === 1);
    const html = renderToString(<DayDetail day={today} onBack={() => {}} onStart={() => {}} canStart />);
    expect(html).toContain("Start workout");
    expect(html).toContain("Coach:");
  });
});
