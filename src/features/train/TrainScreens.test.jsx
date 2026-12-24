// Smoke renders for the Train redesign (Dec 2026, minimal white/black
// direction approved 2026-12-15): client home, coach
// week, logger and finish summary must all render from real program data.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { ProgramBuilder, ProgramWeekView, ProgramMonthView, ProgramTab, WorkoutSession, DayDetail, TrainDayRow, ExercisePreviewSheet, trainRingState } from "./TrainScreens.jsx";
import { SetLogRows } from "./SetLogRows.jsx";
import { rpePickerDismissedBy } from "./trainRoadmap.js";
import { readFileSync } from "node:fs";
import { isTrainImmersive } from "./trainRoadmap.js";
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


function manualDay({ offset, name, state, exercises = 6, session = null, weekNum = 1 }) {
  const date = addDays(new Date(), offset);
  const wo = newWorkout(name);
  const b = newBlock("straight");
  b.exercises = Array.from({ length: exercises }, (_, i) => newExercise(`Exercise ${i + 1}`));
  wo.blocks = [b];
  return {
    key: `${name}-${offset}`, weekNum, dow: ((date.getDay() + 6) % 7) + 1,
    date, dateISO: isoDate(date), isRest: false, workout: wo, state, session,
  };
}
function doneSession(doneCount, total) {
  return { status: "in_progress", entries: Array.from({ length: total }, (_, i) => ({ name: `Exercise ${i + 1}`, sets: [{ done: i < doneCount }] })) };
}

describe("train redesign smoke", () => {
  it("renders client Train home as grouped day rows, no hero or exercise breakdown", () => {
    const program = sampleProgram();
    const days = [
      manualDay({ offset: -8, name: "PUSH STRENGTH", state: "in_progress", exercises: 9, session: doneSession(3, 9) }),
      manualDay({ offset: -7, name: "FUNCTIONAL", state: "missed", exercises: 8 }),
      manualDay({ offset: -6, name: "PULL STRENGTH", state: "completed", exercises: 7, session: { status: "completed", entries: [] } }),
      manualDay({ offset: 0, name: "FUNCTIONAL", state: "today", exercises: 8 }),
      manualDay({ offset: 1, name: "PULL STRENGTH", state: "scheduled", exercises: 7 }),
      manualDay({ offset: 3, name: "LOWER STRENGTH", state: "scheduled", exercises: 6 }),
    ];
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    // Section order: Today, Coming up, Resume, Missed, Done.
    const order = ["Today", "Coming up", "Resume", "Missed", "Done"].map((t) => html.indexOf(`>${t}<`));
    expect(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1]))).toBe(true);
    expect(html).toContain('data-status="next"');
    expect(html).toContain("NEXT ›");
    expect(html).toContain("8 exercises");
    expect(html).toContain('data-status="soon"');
    expect(html).toContain('data-status="resume"');
    expect(html).toContain("3 of 9 exercises done");
    expect(html).toContain('data-status="missed"');
    // Missed pill: strong red fill, white text, not soft pink.
    expect(html).toContain("background:color-mix(in srgb, var(--red) 85%, black)");
    expect(html).not.toContain("background:var(--red-bg)");
    expect(html).toContain('data-status="done"');
    expect(html).toContain("✓ Done");
    // Denis: no week text on the today row, no hero, no exercises here.
    expect(html).not.toContain("Week 17 of 21");
    expect(html).not.toContain("of 4");
    expect(html).not.toContain("Start workout");
    expect(html).not.toContain("Today&#x27;s exercises");
    expect(html).not.toContain("Barbell Bench Press");
    expect(html).not.toContain("Sessions this week");
    expect(html).not.toContain("Your program");
    expect(html).toContain('data-testid="calendar-strip"');
    expect(html).toContain('data-today="true"');
    expect(html).not.toContain("data-day-state=");
  });
  it("scopes Resume/Missed/Done to the viewed week only, no carry-over", () => {
    const program = sampleProgram();
    const days = [
      manualDay({ offset: -30, name: "OLD RESUME", state: "in_progress", exercises: 6, session: doneSession(1, 6), weekNum: 0 }),
      manualDay({ offset: -29, name: "OLD MISSED", state: "missed", exercises: 6, weekNum: 0 }),
      manualDay({ offset: -28, name: "OLD DONE", state: "completed", exercises: 6, session: { status: "completed", entries: [] }, weekNum: 0 }),
      manualDay({ offset: -2, name: "WEEK RESUME", state: "in_progress", exercises: 6, session: doneSession(2, 6) }),
      manualDay({ offset: -1, name: "WEEK MISSED", state: "missed", exercises: 6 }),
      manualDay({ offset: 0, name: "FUNCTIONAL", state: "today", exercises: 8 }),
    ];
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    expect(html).toContain(">WEEK RESUME<");
    expect(html).toContain(">WEEK MISSED<");
    expect(html).not.toContain(">OLD RESUME<");
    expect(html).not.toContain(">OLD MISSED<");
    expect(html).not.toContain(">OLD DONE<");
    expect((html.match(/data-status="resume"/g) || []).length).toBe(1);
  });
  it("keeps Denis's section order and shows Friday Coming up when today is done", () => {
    // Denis, 2026-12-16: TODAY top, then COMING UP, then RESUME below
    // Coming up, then MISSED all the way down. Screenshot case: Wed
    // Pull done in Today, Mon/Tue Resume, Fri session must still show
    // in Coming up instead of vanishing.
    const program = sampleProgram();
    const days = [
      manualDay({ offset: -3, name: "MISSED SESSION", state: "missed", exercises: 6 }),
      manualDay({ offset: -2, name: "PUSH STRENGTH", state: "in_progress", exercises: 9, session: doneSession(0, 9) }),
      manualDay({ offset: -1, name: "FUNCTIONAL", state: "in_progress", exercises: 8, session: doneSession(5, 8) }),
      manualDay({ offset: 0, name: "PULL STRENGTH", state: "completed", exercises: 7, session: { status: "completed", entries: [] } }),
      // Live DENIS data: Friday already marked completed in the data.
      manualDay({ offset: 2, name: "LOWER STRENGTH", state: "completed", exercises: 7, session: { status: "completed", entries: [] } }),
    ];
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    const order = ["Today", "Coming up", "Resume", "Missed"].map((t) => html.indexOf(`>${t}<`));
    expect(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1]))).toBe(true);
    // Today done stays in Today; Friday is in Coming up, above Resume.
    expect(html.indexOf(">PULL STRENGTH<")).toBeGreaterThan(order[0]);
    expect(html.indexOf(">PULL STRENGTH<")).toBeLessThan(order[1]);
    expect(html.indexOf(">LOWER STRENGTH<")).toBeGreaterThan(order[1]);
    expect(html.indexOf(">LOWER STRENGTH<")).toBeLessThan(order[2]);
    expect(html).toContain('data-status="soon"');
    // Every designed session appears exactly once as a row.
    for (const name of ["MISSED SESSION", "PUSH STRENGTH", "FUNCTIONAL", "PULL STRENGTH", "LOWER STRENGTH"]) {
      expect(html.split(`>${name}<`).length - 1).toBe(1);
    }
  });
  it("future session marked completed is Coming up, never Done", () => {
    // Denis, 2026-12-16: Fri 18 LOWER sat in Done. A future session
    // cannot be done; the completed flag is stale (sessions match by
    // week/workout id, no date check, so a shifted program date or
    // reused template ids carry an old completion forward).
    const program = sampleProgram();
    const days = [
      manualDay({ offset: -1, name: "PAST DONE", state: "completed", exercises: 6, session: { status: "completed", entries: [] } }),
      manualDay({ offset: 0, name: "PULL STRENGTH", state: "completed", exercises: 7, session: { status: "completed", entries: [] } }),
      manualDay({ offset: 2, name: "LOWER STRENGTH", state: "completed", exercises: 7, session: { status: "completed", entries: [] } }),
      manualDay({ offset: 3, name: "EARLY START", state: "in_progress", exercises: 6, session: doneSession(1, 6) }),
    ];
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    // Friday in Coming up with Coming up pill, above Resume and Done.
    expect(html.split(">LOWER STRENGTH<").length - 1).toBe(1);
    expect(html.indexOf(">LOWER STRENGTH<")).toBeGreaterThan(html.indexOf(">Coming up<"));
    expect(html.indexOf(">LOWER STRENGTH<")).toBeLessThan(html.indexOf(">Resume<"));
    expect(html).toContain('data-status="soon"');
    // Genuinely started early is Resume; past completed stays Done,
    // today completed stays in Today.
    expect(html.indexOf(">EARLY START<")).toBeGreaterThan(html.indexOf(">Resume<"));
    expect(html.indexOf(">EARLY START<")).toBeLessThan(html.indexOf(">Done<"));
    expect(html.indexOf(">PAST DONE<")).toBeGreaterThan(html.indexOf(">Done<"));
    expect(html.indexOf(">PULL STRENGTH<")).toBeLessThan(html.indexOf(">Coming up<"));
    // Calendar label for Friday must not claim done.
    expect(html).not.toMatch(/LOWER STRENGTH, done/);
  });
  it("day row is one tappable button; tapping opens the day", () => {
    const day = manualDay({ offset: 0, name: "FUNCTIONAL", state: "today", exercises: 8 });
    let opened = null;
    const el = TrainDayRow({ day, status: "next", today: true, onTap: (d) => { opened = d; } });
    expect(el.type).toBe("button");
    const html = renderToString(el);
    expect(html).toContain("FUNCTIONAL");
    expect(html).toContain("8 exercises");
    expect(html).not.toContain("Week");
    expect(html).not.toContain("<img");
    el.props.onClick();
    expect(opened).toBe(day);
  });
  it("renders an ended program as a catch-up final week, not a dead week", () => {
    const program = sampleProgram({ name: "UDIT's Program", startOffsetDays: -35 });
    const finalWorkout = newWorkout("Push Strength");
    finalWorkout.dayOfWeek = 1;
    finalWorkout.blocks = program.weeks[0].workouts[0].blocks;
    program.weeks[3].workouts = [finalWorkout];
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={4} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    expect(programTiming(program).phase).toBe("ended");
    expect(html).toContain("Program complete");
    // Final-week unfinished day is a Missed catch-up row, no hero.
    expect(html).toContain("Push Strength");
    expect(html).toContain('data-status="missed"');
    expect(html).toContain(">Missed<");
    expect(html).not.toContain("Finish your final week");
    expect(html).not.toContain("Catch up final workout");
    expect(html).not.toContain("Sessions in final week");
    expect(html).not.toContain("Final week exercises");
    expect(html).not.toContain("Earlier this week");
  });
  it("renders an upcoming program with a preview card", () => {
    const program = sampleProgram({ startOffsetDays: 7 });
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramWeekView program={program} days={days} weekNum={1} setWeekNum={() => {}} onOpen={() => {}} clientMode />);
    expect(programTiming(program).phase).toBe("upcoming");
    expect(html).toContain("Upper Body Strength");
    expect(html).toContain("Coming up");
    expect(html).toContain('data-status="soon"');
    expect(html).toContain("Starts");
    expect(html).not.toContain("Preview first workout");
    expect(html).not.toContain("Sessions in week 1");
    expect(html).not.toContain("Start workout");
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
    session.startedAt = new Date(Date.now() - 754 * 1000).toISOString();
    session.entries[0].sets[0] = { ...session.entries[0].sets[0], duration: "3 min", done: true };
    session.entries[1].sets[0] = { ...session.entries[1].sets[0], load: "60", reps: "8", rpe: "8", done: true };
    const client = { id: "c1", name: "DENIS", trainer_id: null };
    const html = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={session} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect(html).toContain("Barbell Bench Press");
    expect(html).toContain("Warm-up");
    expect(html).toContain("Main");
    // Non-open superset = two small A/B rows, each its own tick.
    expect(html).toContain("Incline Dumbbell Press");
    expect(html).not.toContain("A · Incline");
    expect(html).toContain("Incline Bicep Curl");
    expect(html).not.toContain("B · Incline");
    expect(html).not.toContain("Incline Dumbbell Press + Incline Bicep Curl");
    // Roadmap: Main labelled once, Superset group inside it, thread.
    expect((html.match(/>Main</g) || []).length).toBe(1);
    expect(html).toContain(">Superset<");
    expect(html).toContain(">Circuit x2<");
    expect(html).toContain('data-roadmap-thread="true"');
    // Small logger rows: name + small meta line (Denis 2026-12-16):
    // done Bike shows actual, upcoming superset A/B + Plank show
    // prescribed. Preview rows stay name-only (asserted below).
    expect(html).toContain('data-small-row-meta="true"');
    expect(html).toContain("3 min");
    expect(html).toContain("3 x 12 · 30kg");
    expect(html).toContain("3 x 12 · 14kg");
    expect(html).toContain("3 x 45s");
    // Small rows: 56px/36px, no play badge, one tick right.
    expect(html).toContain('data-small-exercise-row="true"');
    expect(html).toContain("min-height:56px");
    expect(html).toContain("width:36px;height:36px");
    // Play badge only on the open exercise big thumbnail (catalogue demo),
    // never on the small rows.
    expect(html.match(/yt-play-badge/g)).toHaveLength(1);
    expect(html).toContain("Finisher");
    expect(html).toContain(">Target</span>");
    expect(html).toContain("3 sets x 8, 8, 8 reps");
    expect(html).toContain('data-muscle-target-row="true"');
    expect(html).toContain("60kg");
    expect(html).toContain("Next");
    expect(html).toContain("Technique cues");
    expect(html).toContain("›");
    // No chevron collapse/expand in the logger (Denis 2026-12-17):
    // small rows just open on tap, the open exercise has no ⌄.
    expect(html).not.toContain('data-expand-chevron="true"');
    expect(html).toContain('aria-label="Open Incline Dumbbell Press"');
    expect(html).not.toContain('data-collapse-chevron="true"');
    expect(html).not.toContain('aria-label="Collapse Barbell Bench Press"');
    expect(html).not.toContain('data-chevron="down"');
    // No C1/B1-style code labels in the client logger (2026-12-16);
    // the muscle chip shows instead. Coach keeps the code.
    expect(html).not.toContain(">B1<");
    expect(html).toContain("Chest");
    // No rest timer in the logger (Denis, 2026-12-15): no pinned bar,
    // no countdown controls, no next-set line. The elapsed whole-session
    // clock up top stays, and rest stays as prescription info only.
    expect(html).toContain("12:34");
    expect(html).toContain("rest 90s");
    expect(html).not.toContain("next: set");
    expect(html).not.toContain("superset round");
    expect(html).not.toContain("rest paused");
    expect(html).not.toContain("Close rest timer");
    expect(html).not.toContain("Start rest");
    expect(html).not.toContain("Pause rest");
    expect(html).not.toContain("seconds less rest");
    expect(html).not.toContain("seconds more rest");
    // Coach note bubble removed everywhere client Train (2026-12-16).
    expect(html).not.toContain("Coach:");
    expect(html).not.toContain("Pause on the chest.");
    expect(html).toContain("+ Add set");
    expect(html).toContain("History");
    // Denis 2026-12-16: one action row filling the width, Swap |
    // + Add set | History, equal flex pills. Swap no longer hides
    // in the ... menu and there is no separate swap row below.
    expect(html).toContain('data-exercise-action-row="true"');
    const actionOrder = ['data-action="swap"', 'data-action="add-set"', 'data-action="history"'].map((t) => html.indexOf(t));
    expect(actionOrder.every((v, i) => v >= 0 && (i === 0 || v > actionOrder[i - 1]))).toBe(true);
    expect(html).toContain("⇄ Swap");
    expect(html).not.toContain("Swap exercise");
    expect((html.match(/flex:1 1 0/g) || []).length).toBeGreaterThanOrEqual(3);
    // Finish + Add exercise live at the very end of the exercise
    // list on one row, never a fixed tray over the logging screen
    // (Denis 2026-12-17). Add exercise + sets count share the
    // liquid-glass bubble.
    expect(html).toContain('data-logger-end-actions="true"');
    expect(html).not.toContain('data-fixed-action-bar="true"');
    expect(html).not.toContain('data-action-tray="true"');
    expect(html).toContain('data-add-exercise-bubble="true"');
    expect(html).toContain("+ Add exercise");
    expect(html).toContain("Finish workout");
    expect(html).toMatch(/data-add-exercise-bubble="true" class="liquid-glass"/);
    expect(html.indexOf('data-logger-end-actions="true"')).toBeGreaterThan(html.indexOf("+ Add set"));
    expect(html.replace(/<!-- -->/g, "")).toMatch(/\d+\/\d+ sets/);
    // Logger top bar is FIXED via portal, never sticky in the grid
    // page where it scrolls away. Denis 2026-12-15: Exit left bigger
    // and teal, session name centre bold capitals, clock right, NO
    // progress line and no hairline cutting the screen in half -
    // the bar fades into the page instead. Denis 2026-12-16: Exit
    // and timer each in a glass capsule pill, name plain between
    // them, equal side columns so the name stays truly centred.
    expect(html).toContain('data-fixed-top-bar="true"');
    expect(html).toContain("position:fixed;left:0;right:0;top:0");
    expect(html).not.toContain("position:sticky;top:0");
    expect(html.indexOf("‹ Exit")).toBeLessThan(html.indexOf("12:34"));
    expect(html).toContain("text-transform:uppercase");
    expect(html).toContain('data-logger-exit-pill="true"');
    expect(html).toContain('data-logger-timer-pill="true"');
    expect(html).toContain("grid-template-columns:96px minmax(0,1fr) 96px");
    expect((html.match(/border-radius:999px/g) || []).length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("min-height:44px");
    expect(html).toContain("width:96px");
    expect(html).not.toContain("sets done");
    expect(html).toContain("linear-gradient(to bottom, var(--page)");
    expect(html).not.toContain("border-bottom:1px solid var(--line)");
    expect(html).toContain("‹ Exit");
    const coachHtml = renderToString(<WorkoutSession isCoach client={client} program={program} week={week} workout={workout} session={session} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect(coachHtml).toContain(">B1<");
    expect(coachHtml).not.toContain('data-fixed-top-bar="true"');
    expect(coachHtml).toContain("‹ Exit");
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
    const html = renderToString(<SetLogRows entry={entry} timed={false} lastSets={lastSets} best={best} rpePickerFor={null} setRpePickerFor={() => {}} patchSet={() => {}} addSet={() => {}} toggleDone={() => {}} onHistory={() => {}} onSwap={() => {}} />);
    expect(html).toContain("Best");
    expect(html).toContain("50kg x 10 reps");
    expect(html).not.toContain("Last");
    expect(html).not.toContain("45kg x 8 reps");
    // Grey prefill placeholders still carry last session's numbers.
    expect(html).toContain('placeholder="45"');
    expect(html).toContain('placeholder="8"');
    expect(html).toContain("History");
    expect(html.indexOf("⇄ Swap")).toBeLessThan(html.indexOf("+ Add set"));
    expect(html.indexOf("+ Add set")).toBeLessThan(html.indexOf("History"));
  });
  it("set numbers grey unticked, bold ink once ticked (Denis 2026-12-16)", () => {
    const entry = { id: "e1", name: "Shoulder Press Machine", sets: [
      { load: "45", reps: "8", duration: "", rpe: "8", done: true },
      { load: "50", reps: "10", duration: "", rpe: "", done: false },
      { load: "52", reps: "10", duration: "", rpe: "", done: false },
    ] };
    const lastSets = [
      { load: "45", reps: "8", rpe: "8", done: true },
      { load: "50", reps: "10", done: true },
      { load: "45", reps: "6", done: true },
    ];
    const html = renderToString(<SetLogRows entry={entry} timed={false} lastSets={lastSets} best={null} rpePickerFor={null} setRpePickerFor={() => {}} patchSet={() => {}} addSet={() => {}} toggleDone={() => {}} onHistory={() => {}} onSwap={() => {}} />);
    // Ticked set 1: bold ink numbers, marked logged.
    expect((html.match(/data-set-number="logged"/g) || []).length).toBe(3);
    expect(html).toContain("font-weight:850");
    // Unticked previous values (set 2 = last session) stay grey 500.
    expect(html).toContain("font-weight:500");
    // Edited unticked (52 vs previous 45) and active next set stay
    // grey too - only ticking bolds. No 650/700 anywhere.
    expect(html).not.toContain("font-weight:650");
    expect(html).not.toContain("font-weight:700");
    expect((html.match(/data-set-number="pending"/g) || []).length).toBe(6);
    expect(html).not.toContain("Same weight");
    expect(html).not.toContain("Progressive overload");
  });
  it("superset selected exercise has the same Swap | Add set | History row", () => {
    const program = sampleProgram();
    const week = program.weeks[0];
    const workout = week.workouts[0];
    const session = startSession(program, week, workout);
    // Finish warm-up + main so the superset step opens.
    session.entries.slice(0, 3).forEach((e) => e.sets.forEach((x) => { x.done = true; }));
    const client = { id: "c1", name: "DENIS", trainer_id: null };
    const html = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={session} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect(html).toContain("Incline Dumbbell Press");
    // No collapse chevron on the open superset either (2026-12-17).
    expect(html).not.toContain("Collapse superset");
    expect(html).not.toContain('data-collapse-chevron="true"');
    expect(html).toContain('data-exercise-action-row="true"');
    const order = ['data-action="swap"', 'data-action="add-set"', 'data-action="history"'].map((t) => html.indexOf(t));
    expect(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1]))).toBe(true);
    expect(html).not.toContain("Swap exercise");
  });
  it("no Total kg under the kg input; RPE picker in flow above the action row (Denis 2026-12-17)", () => {
    const entry = { id: "e1", name: "DB Lateral Raises", sets: [1, 2, 3].map(() => ({ load: "12.5", reps: "15", duration: "", rpe: "", done: false })) };
    const html = renderToString(<SetLogRows entry={entry} timed={false} lastSets={[]} best={null} rpePickerFor="e1:2" setRpePickerFor={() => {}} patchSet={() => {}} addSet={() => {}} toggleDone={() => {}} onHistory={() => {}} onSwap={() => {}} />);
    // One-side math stays background: no Total text, rows stay aligned.
    expect(html).not.toContain("Total 25kg");
    expect(html).not.toContain("data-total-load");
    expect(html).toContain("Kg each");
    // Picker renders in flow (not absolute) between the last set row
    // and the Swap | Add set | History row, so it can never sit
    // behind that row.
    expect(html).toContain('data-rpe-picker="true"');
    const pickerAt = html.indexOf('data-rpe-picker="true"');
    expect(html.slice(pickerAt, pickerAt + 220)).not.toContain("position:absolute");
    expect(pickerAt).toBeLessThan(html.indexOf('data-exercise-action-row="true"'));
    expect(html).toContain('data-rpe-toggle="true"');
  });
  it("RPE picker dismisses on outside tap, not on picker or toggle taps", () => {
    const el = (inside) => ({ closest: (sel) => (inside.includes(sel) ? {} : null) });
    expect(rpePickerDismissedBy(el([]))).toBe(true);
    expect(rpePickerDismissedBy(null)).toBe(true);
    expect(rpePickerDismissedBy(el(["[data-rpe-picker]"]))).toBe(false);
    expect(rpePickerDismissedBy(el(["[data-rpe-toggle]"]))).toBe(false);
    const src = readFileSync(new URL("./SetLogRows.jsx", import.meta.url), "utf8");
    expect(src).toContain('document.addEventListener("pointerdown"');
    expect(src).toContain('window.addEventListener("scroll"');
  });
  it("no auto-advance: ticking last set or a superset set never switches exercise (Denis 2026-12-17)", () => {
    const screens = readFileSync(new URL("./TrainScreens.jsx", import.meta.url), "utf8");
    const superset = readFileSync(new URL("./SupersetLogger.jsx", import.meta.url), "utf8");
    // Single: toggleDone only logs the set, no advance/collapse/scroll.
    expect(screens).not.toContain("advanceFrom");
    expect(screens).not.toContain("collapseAndNext");
    const toggle = screens.slice(screens.indexOf("function toggleDone"), screens.indexOf("function finish()"));
    expect(toggle).not.toContain("setOpenIdx");
    expect(toggle).not.toContain("scrollIntoView");
    // Superset: ticking stays on the same exercise, no auto-turn.
    expect(superset).not.toContain("onAllDone");
    expect(superset).not.toContain("(active + 1) % group.length");
    const handle = superset.slice(superset.indexOf("function handleToggleDone"), superset.indexOf("return ("));
    expect(handle).not.toContain("setActiveIdx");
    // Manual switching still exists: small rows and superset tabs.
    expect(screens).toContain("onTap={() => selectStep(i)}");
    expect(superset).toContain("onClick={() => selectTab(i)}");
    // Tapping superset video itself plays it, not only switches tab.
    expect(superset).toContain("onPlayVideo(enThumb.videoId, enName)");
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
  it("renders workout preview with tiny muscle+target rows, no play badge, centred start", () => {
    const program = sampleProgram();
    const days = buildProgramDays(program, emptyTrainingLogs());
    const today = days.find((d) => !d.isRest && d.weekNum === 1);
    today.workout.blocks[1].exercises[0].videoUrl = "https://www.youtube.com/watch?v=abc123";
    const html = renderToString(<DayDetail day={today} onBack={() => {}} onStart={() => {}} canStart />);
    expect(html).toContain("Upper Body Strength");
    expect(html).toContain("6 Exercises");
    expect(html).not.toContain("Week 1 of 4");
    expect(html).toContain("Warm-up");
    expect((html.match(/>Main</g) || []).length).toBe(1);
    expect(html).toContain(">Superset<");
    expect(html).toContain("Finisher");
    expect(html).toContain('data-roadmap-thread="true"');
    expect(html).toContain("Incline Dumbbell Press");
    expect(html).not.toContain("A · Incline");
    expect(html).toContain('aria-label="Barbell Bench Press details"');
    // Same 56px rows, now with muscle pill under the name and the
    // TARGET prescription right (Denis, 2026-12-16). No load shown.
    expect(html).toContain("width:36px;height:36px");
    expect(html).toContain("height:56px");
    expect(html).toContain('data-muscle-pill="true"');
    expect(html).toContain("Chest");
    expect(html).toContain('data-preview-target="true"');
    expect(html).toContain("TARGET");
    expect(html).toContain("3 × 8, 8, 8");
    expect(html).toContain("3 × 12, 12, 12");
    expect(html).not.toContain("60kg");
    expect(html).not.toContain('data-small-row-meta="true"');
    // Small preview rows carry no play badge, even with a video.
    expect(html).not.toContain("yt-play-badge");
    // Start takes centre stage: big centred pill pinned bottom centre.
    expect(html).toContain("Start workout");
    expect(html).toContain("width:min(72%, 330px)");
    // Start is FIXED to the screen bottom (portal bar), never sticky
    // in the page flow where it scrolls away with the content.
    expect(html).toContain('data-fixed-action-bar="true"');
    expect(html).toContain("position:fixed");
    expect(html).not.toContain("position:sticky;bottom:0");
    // Preview header (back + session name) is FIXED to the screen top
    // via portal, never sticky: sticky inside the grid page is trapped
    // in its own row and scrolls off-screen (live verification fail).
    expect(html).toContain('data-fixed-top-bar="true"');
    expect(html).toContain("position:fixed;left:0;right:0;top:0");
    expect(html).not.toContain("position:sticky;top:0");
    expect(html).toContain('aria-label="Back"');
    // Back is a labelled liquid-glass pill ("‹ Back"), word visible.
    expect(html).toContain(">Back</button>");
    expect(html).toContain('data-back-bubble="true"');
    expect(html).toContain("border-radius:999px");
    // Content starts below the fixed header, not underneath it.
    expect(html).toContain("padding:116px 0 132px");
    // Coach keeps the in-flow header under the coach shell header.
    const coachHtml = renderToString(<DayDetail isCoach day={today} onBack={() => {}} onStart={() => {}} canStart />);
    expect(coachHtml).not.toContain('data-fixed-top-bar="true"');
    expect(coachHtml).toContain('aria-label="Back"');
  });
  it("legacy FUNCTIONAL blocks named Main / Circuit x3 / Main show Main once in preview and logger", () => {
    // Denis's live shape: straight blocks, sections named by hand.
    const program = sampleProgram();
    const week = program.weeks[0];
    const workout = newWorkout("FUNCTIONAL");
    const block = (name, names) => {
      const b = newBlock("straight"); b.name = name;
      b.exercises = names.map((n) => newExercise(n));
      return b;
    };
    workout.blocks = [
      block("Main", ["SLED PUSH", "SLED PULL", "SKIERG"]),
      block("Circuit x3", ["ABB CRUNCH", "RUSSIAN TWIST", "DECLINE SIT UPS"]),
      block("Main", ["PLANK", "INTERVAL INCLINE TREADMILL WALK"]),
    ];
    const day = { key: "functional", weekNum: 1, dow: 2, date: new Date(), dateISO: isoDate(new Date()), isRest: false, workout, state: "today", session: null };
    const preview = renderToString(<DayDetail day={day} onBack={() => {}} onStart={() => {}} canStart />);
    expect((preview.match(/>Main</g) || []).length).toBe(1);
    expect((preview.match(/>Circuit x3</g) || []).length).toBe(1);
    const session = startSession(program, week, workout);
    const client = { id: "c1", name: "DENIS", trainer_id: null };
    const logger = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={session} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect((logger.match(/>Main</g) || []).length).toBe(1);
    expect((logger.match(/>Circuit x3</g) || []).length).toBe(1);
    // Circuit outline contains ONLY Abb/Russian/Decline; Plank and
    // Interval are plain Main rows below the closed outline.
    for (const html of [preview, logger]) {
      expect((html.match(/data-roadmap-group="Circuit x3"/g) || []).length).toBe(1);
      const outline = html.indexOf('data-roadmap-group="Circuit x3"');
      expect(outline).toBeLessThan(html.indexOf("ABB CRUNCH"));
      expect(html.indexOf("DECLINE SIT UPS")).toBeLessThan(html.indexOf("PLANK"));
      expect(html.indexOf("PLANK")).toBeLessThan(html.indexOf("INTERVAL INCLINE TREADMILL WALK"));
    }
    // One outline only (Denis, 2026-12-16): with the circuit exercise
    // open, the group outline is the card - no second box inside it.
    const done3 = { ...session, entries: session.entries.map((e, i) => i < 3 ? { ...e, sets: e.sets.map((x) => ({ ...x, done: true })) } : e) };
    const loggerOpen = renderToString(<WorkoutSession client={client} program={program} week={week} workout={workout} session={done3} logsBefore={emptyTrainingLogs()} onUpdate={() => {}} onFinish={() => {}} onExit={() => {}} />);
    expect((loggerOpen.match(/data-single-outline="true"/g) || []).length).toBe(1);
    expect(loggerOpen).toContain('data-roadmap-group="Circuit x3" data-single-outline="true"');
  });
  it("future preview shows Coming up instead of an enabled start", () => {
    const day = manualDay({ offset: 3, name: "LOWER STRENGTH", state: "scheduled", exercises: 2 });
    const html = renderToString(<DayDetail day={day} onBack={() => {}} onStart={() => {}} canStart={false} />);
    expect(html).toContain("Coming up");
    expect(html).toContain("disabled");
    expect(html).not.toContain("Start workout");
  });
  it("training screens hide the bottom nav; Train home keeps it", () => {
    // Days home: nothing open, nav stays.
    expect(isTrainImmersive(null, null)).toBe(false);
    // Workout preview / session report / rest day: a day is open.
    expect(isTrainImmersive(null, "2026-12-15")).toBe(true);
    // Logger and finish summary: a live session is open.
    expect(isTrainImmersive({ id: "s1" }, null)).toBe(true);
    expect(isTrainImmersive({ id: "s1" }, "2026-12-15")).toBe(true);
  });
  it("exercise sheet shows big video, chips, notes and best", () => {
    const ex = newExercise("Dumbbell Bench Press");
    ex.note = "Press through the palms.";
    ex.sets = [
      { ...ex.sets[0], targetLoad: "50", targetReps: "12" },
      { ...ex.sets[0], targetLoad: "50", targetReps: "10" },
      { ...ex.sets[0], targetLoad: "50", targetReps: "15" },
    ];
    const thumb = { videoId: "abc", thumb: "https://img.youtube.com/vi/abc/mqdefault.jpg", thumbs: ["https://img.youtube.com/vi/abc/mqdefault.jpg"] };
    const html = renderToString(<ExercisePreviewSheet inline ex={ex} thumb={thumb} meta={{ cues: ["Ribs down.", "Control the way down."] }} best={{ set: { load: "52", reps: "8", done: true }, date: "2026-12-01" }} onClose={() => {}} />);
    expect(html).toContain("Dumbbell Bench Press");
    expect(html).toContain('data-testid="yt-play-badge"');
    expect(html).toContain("background:#FF0000");
    expect(html).toContain("3 sets");
    expect(html).toContain("50kg");
    expect(html).not.toContain("50kg kg");
    expect(html).toContain("12, 10, 15 reps");
    expect(html).toContain("Notes");
    expect(html).not.toContain("Coach:");
    expect(html).not.toContain("Press through the palms.");
    expect(html).toContain("Ribs down.");
    expect(html).toContain("Best");
    expect(html).toContain("104kg x 8 reps"); // Best shows real total: 52 per dumbbell x2
    expect(html).toContain("1 Dec 2026");
    // Sheet grab/title/close sticks inside the sheet's own scroller.
    expect(html).toContain("position:sticky;top:-10px");
    expect(html).toContain('aria-label="Close"');
  });
});

describe("calendar Home visual + week/month (Denis final, 2026-12-16)", () => {
  it("train ring states", () => {
    const t = isoDate(new Date());
    expect(trainRingState({ isRest: true, dateISO: t }, t)).toBe("rest");
    expect(trainRingState({ state: "completed", dateISO: t }, t)).toBe("done");
    expect(trainRingState({ state: "in_progress", dateISO: t }, t)).toBe("started");
    expect(trainRingState({ state: "missed", dateISO: "2020-01-01" }, t)).toBe("missed");
    expect(trainRingState({ state: "scheduled", dateISO: "2999-01-01" }, t)).toBe("scheduled");
    // Future completed flag is stale: scheduled, never done.
    expect(trainRingState({ state: "completed", dateISO: "2999-01-01" }, t)).toBe("scheduled");
    expect(trainRingState({ state: "completed", session: { status: "in_progress" }, dateISO: "2999-01-01" }, t)).toBe("started");
  });
  it("client Train home: Week|Month bubble, no Week X of Y, no bottom weeks", () => {
    const program = sampleProgram();
    const client = { id: "c1", name: "DENIS", goal: "Build muscle", program, trainingLogs: emptyTrainingLogs(), trainer_id: null };
    const html = renderToString(<ProgramTab client={client} updateClient={() => {}} isCoach={false} />);
    expect(html).toContain('aria-label="Calendar view"');
    expect(html).toContain(">Week<");
    expect(html).toContain(">Month<");
    expect(html).not.toContain("Week 1 of 4");
    expect(html).not.toContain("Your program");
    expect(html).toContain('data-testid="calendar-strip"');
  });
  it("month view: week selector on top of the calendar, plain numbers", () => {
    const program = sampleProgram();
    const days = buildProgramDays(program, emptyTrainingLogs());
    const html = renderToString(<ProgramMonthView days={days} cursor={new Date()} setCursor={() => {}} onOpen={() => {}} program={program} weekNum={1} setWeekNum={() => {}} onPickWeek={() => {}} />);
    expect(html).toContain("Your program");
    expect(html).toContain('data-month-week-selector="true"');
    // Selector sits ABOVE the month calendar (Denis, 2026-12-16).
    expect(html.indexOf('data-month-week-selector="true"')).toBeLessThan(html.indexOf("Previous month"));
    expect(html).toMatch(/Week.*1/);
    expect(html).toContain('data-today="true"');
    expect(html).not.toContain("data-day-state=");
    expect(html).not.toContain("Scheduled days show");
  });
});

describe("program builder save bar (Denis, 2026-12-21)", () => {
  it("save endings render above the builder modal backdrop", () => {
    const program = sampleProgram();
    const client = { id: "c1", name: "DENIS", goal: "Build muscle", trainer_id: null };
    const html = renderToString(<ProgramBuilder client={client} program={program} onClose={() => {}} onSave={() => {}} />);
    expect(html).toContain("Save program");
    expect(html).toContain("Save as template");
    expect(html).toContain("Send to client");
    // Modal backdrop is z-index 1000; the fixed save bar must beat it,
    // otherwise it hides behind the blur and cannot be tapped.
    expect(html).toContain("z-index:1100");
  });
});

describe("logger done tick (Denis 2026-12-22)", () => {
  it("outline circle, small green tick, never filled green", () => {
    const entry = { id: "e9", name: "Walking Lunge", sets: [{ load: "7.5", reps: "10", duration: "", rpe: "", done: true }] };
    const html = renderToString(<SetLogRows entry={entry} timed={false} lastSets={[]} best={null} rpePickerFor={null} setRpePickerFor={() => {}} patchSet={() => {}} addSet={() => {}} toggleDone={() => {}} />);
    expect(html).toContain('data-set-tick="done"');
    expect(html).toContain("✓");
    expect(html).toContain("background:var(--card)");
  });
});
