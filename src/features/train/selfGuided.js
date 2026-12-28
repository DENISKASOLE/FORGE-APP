// Self-guided training (pure logic, no UI). A client is coach-led by
// default: their coach's sessions are protected and they cannot create
// workouts unless the coach turns that on. A self-guided client builds
// their own training from templates or blank workouts, and the coach
// can still see and edit everything. Programs stay in the existing
// program model (programModel), progression follows the Forge Method
// wave, and every exercise name comes from the exercise library, the
// athletic catalogue, or the agreed new-exercise list.
import { uid } from "../../lib/uid.js";
import { isoDate, startOfWeek } from "../../lib/dateUtils.js";
import { normalizeProgramDays, cloneWithNewIds, weekDayMap } from "../../lib/programModel.js";
import { PROGRESSION_WAVE, ATHLETIC_CATALOGUE, exerciseFromCatalogue, qualityOfExercise } from "./forgeMethod.js";

// ---------- Access ----------
function profileOf(input) {
  if (!input || typeof input !== "object") return {};
  // Accept a client wrapper ({ profile: {...} }) as well as a profile.
  if (input.profile && typeof input.profile === "object" && !input.selfGuided) {
    return { accessMode: input.accessMode, ...input.profile };
  }
  return input;
}
function selfGuidedOf(profile) {
  const sg = profileOf(profile).selfGuided;
  return sg && typeof sg === "object" ? sg : {};
}

export function normalizeAccess(profile) {
  const p = profileOf(profile);
  const sg = selfGuidedOf(p);
  // The coach-facing switch is profile.accessMode, so it wins over
  // any mode recorded inside selfGuided during onboarding.
  const modeRaw = p.accessMode || p.mode || sg.mode || sg.accessMode;
  const mode = modeRaw === "self-guided" || p.selfGuided === true || sg.enabled === true
    ? "self-guided"
    : "coach-led";
  // Coach-led clients can only create when explicitly allowed.
  // Self-guided clients can create unless explicitly switched off.
  const canCreate = mode === "self-guided"
    ? true
    : sg.canCreateWorkouts === true;
  return {
    mode,
    canCreateWorkouts: canCreate,
    coachSessionsProtected: true,
    coachCanSeeAndEdit: true,
  };
}

export function canCreateWorkouts(profileOrClient) {
  return normalizeAccess(profileOrClient).canCreateWorkouts;
}

// Only the client's own work is theirs to edit: workouts they created
// (origin "self") or their copy of a template (origin "template").
// Coach-written workouts, and legacy workouts with no origin, are
// never client-editable.
export function canClientEditWorkout(workout, profile) {
  if (!workout || (workout.origin !== "self" && workout.origin !== "template")) return false;
  return canCreateWorkouts(profile);
}

// ---------- Exercise / block / session builders ----------
function setsOf(count, reps) {
  return Array.from({ length: count }, () => ({ id: uid(), targetReps: String(reps), targetLoad: "", targetRpe: "" }));
}
function ex(name, sets, reps, rest, cue, loadType = "kg") {
  return { id: uid(), name, loadType, tempo: "", rest, note: cue, videoUrl: "", quality: qualityOfExercise(name), sets: setsOf(sets, reps) };
}
function bw(name, sets, reps, rest, cue) {
  return ex(name, sets, reps, rest, cue, "BW");
}
// Athletic catalogue exercise with its prescribed sets/reps/rest/cue,
// optionally trimmed (circuits run the exercise once per round).
function cat(name, setCount) {
  const entry = ATHLETIC_CATALOGUE.find((c) => c.name === name);
  const exercise = exerciseFromCatalogue(entry);
  if (setCount) exercise.sets = exercise.sets.slice(0, setCount);
  return exercise;
}
function block(name, exercises, type = "straight", rounds = 1) {
  return { id: uid(), type, name, rounds, exercises };
}
function session(name, dayOfWeek, blocks) {
  return { id: uid(), name, note: "", dayOfWeek, blocks };
}
function warmUpper() {
  return block("Warm-up", [
    bw("Inchworm Walkout", 1, "5", "30s", "Walk out to a strong plank, walk back, stand tall."),
    bw("Band Pull-Apart", 2, "12", "30s", "Straight arms, pull to the chest, control the return."),
    bw("Scapular Push-Up", 1, "8", "30s", "Straight elbows, let the shoulder blades move."),
  ]);
}
function warmLower() {
  return block("Warm-up", [
    bw("Front-to-Back Leg Swing", 1, "8 / side", "30s", "Hold a wall for balance, swing from the hip."),
    bw("Lateral Leg Swing", 1, "8 / side", "30s", "Hold a wall, swing across the body, hips still."),
    bw("Deep Squat Hold", 1, "30s", "30s", "Sit deep, chest tall, heels down if you can."),
    bw("Glute Bridge", 1, "10", "30s", "Push through the heels, squeeze at the top."),
  ]);
}
function warmFull() {
  return block("Warm-up", [
    bw("World's Greatest Stretch", 1, "4 / side", "30s", "Lunge, elbow to instep, reach the top arm to the ceiling."),
    bw("Inchworm Walkout", 1, "5", "30s", "Walk out to a strong plank, walk back, stand tall."),
    bw("Deep Squat Hold", 1, "30s", "30s", "Sit deep, chest tall, heels down if you can."),
  ]);
}

// ---------- Gym sessions ----------
function fullBodyA(day) {
  return session("Full Body A", day, [
    warmFull(),
    block("Main", [
      ex("Back Squat", 4, "5", "2 min", "Brace hard, sit between the knees, drive up tall."),
      ex("Barbell Bench Press", 4, "6", "2 min", "Feet planted, shoulder blades into the bench, press up and back."),
      ex("Chest-Supported Row", 3, "10", "90s", "Reach long at the bottom, row to the lower ribs."),
      ex("Romanian Deadlift", 3, "8", "90s", "Hips back, soft knees, feel the hamstrings load."),
    ]),
    block("Main", [
      ex("Hammer Curl", 2, "12", "60s", "Elbows pinned, no swinging."),
      ex("Rope Tricep Pushdown", 2, "12", "60s", "Lock the elbows to your sides, split the rope at the bottom."),
    ], "superset"),
    block("Finisher", [
      ex("Farmer Carry", 3, "40 m", "60s", "Tall, ribs down, crush the handles, walk slow."),
    ]),
  ]);
}
function fullBodyB(day) {
  return session("Full Body B", day, [
    warmFull(),
    block("Main", [
      ex("Trap Bar Deadlift", 3, "5", "2 min", "Push the floor away, stand tall, lats on."),
      ex("Overhead Press", 4, "6", "2 min", "Squeeze the glutes, press straight up, head through at the top."),
      ex("Lat Pulldown", 3, "10", "90s", "Chest tall, pull the bar to the upper chest."),
      ex("Bulgarian Split Squat", 2, "8 / side", "60s", "Torso tall, front shin near vertical, control the bottom."),
    ]),
    block("Main", [
      ex("Face Pull", 2, "15", "45s", "Pull to the forehead, elbows high, thumbs to ears."),
      ex("Cable Curl", 2, "12", "45s", "Elbows still, squeeze at the top, slow on the way down."),
    ], "superset"),
    block("Finisher", [
      cat("Battle Ropes"),
    ]),
  ]);
}
function fullBodyC(day) {
  return session("Full Body C", day, [
    warmFull(),
    block("Main", [
      ex("Front Squat", 4, "6", "2 min", "Elbows high, torso tall, sit straight down."),
      ex("Incline DB Chest Press", 3, "10", "90s", "Control the stretch, press up and slightly together."),
      ex("Seated Cable Row", 3, "12", "90s", "Reach long, row to the stomach, squeeze the shoulder blades."),
      ex("Barbell Hip Thrust", 3, "8", "90s", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
    ]),
    block("Main", [
      ex("Cable Lateral Raise", 2, "15", "45s", "Lead with the elbows, stop at shoulder height."),
      ex("Overhead Cable Tricep Extension", 2, "12", "45s", "Elbows narrow and still, full stretch behind the head."),
    ], "superset"),
    block("Finisher", [
      cat("Pallof Press"),
      bw("Dead Bug", 2, "8 / side", "45s", "Low back glued to the floor, move slow."),
    ]),
  ]);
}
function upperA(day) {
  return session("Upper A", day, [
    warmUpper(),
    block("Main", [
      ex("Barbell Bench Press", 4, "5", "2 min", "Feet planted, shoulder blades into the bench, press up and back."),
      ex("Chest-Supported Row", 4, "8", "90s", "Reach long at the bottom, row to the lower ribs."),
      ex("Seated DB Shoulder Press", 3, "10", "90s", "Ribs down, press straight up, no leaning back."),
      ex("Lat Pulldown", 3, "10", "90s", "Chest tall, pull the bar to the upper chest."),
    ]),
    block("Main", [
      ex("Incline DB Curl", 2, "12", "60s", "Let the arms hang behind you, curl without swinging."),
      ex("Rope Tricep Pushdown", 2, "12", "60s", "Lock the elbows to your sides, split the rope at the bottom."),
    ], "superset"),
    block("Finisher", [
      ex("Face Pull", 2, "15", "45s", "Pull to the forehead, elbows high, thumbs to ears."),
    ]),
  ]);
}
function upperB(day) {
  return session("Upper B", day, [
    warmUpper(),
    block("Main", [
      ex("Overhead Press", 4, "6", "2 min", "Squeeze the glutes, press straight up, head through at the top."),
      bw("Pull-Up", 4, "6", "2 min", "Full hang at the bottom, chest to the bar. Use assistance if needed."),
      ex("Incline DB Chest Press", 3, "10", "90s", "Control the stretch, press up and slightly together."),
      ex("Single-Arm Dumbbell Row", 3, "10 / side", "60s", "Flat back, row the dumbbell to your hip."),
    ]),
    block("Main", [
      ex("Hammer Curl", 2, "12", "60s", "Elbows pinned, no swinging."),
      ex("Skull Crusher", 2, "10", "60s", "Elbows narrow, lower to the forehead, press up tall."),
    ], "superset"),
    block("Finisher", [
      ex("DB Lateral Raises", 2, "15", "45s", "Lead with the elbows, slight bend, no shrugging."),
      ex("Rear Delt Fly", 2, "15", "45s", "Chest supported if you can, open the arms wide."),
    ]),
  ]);
}
function lowerA(day) {
  return session("Lower A", day, [
    warmLower(),
    block("Main", [
      ex("Back Squat", 4, "5", "2 min", "Brace hard, sit between the knees, drive up tall."),
      ex("Romanian Deadlift", 3, "8", "90s", "Hips back, soft knees, feel the hamstrings load."),
      ex("Leg Press", 3, "10", "90s", "Full foot on the plate, control the bottom, no bouncing."),
      ex("Lying Leg Curl", 3, "12", "60s", "Hips pinned to the pad, curl hard, slow return."),
    ]),
    block("Main", [
      ex("Standing Calf Raise", 3, "12", "45s", "Full stretch at the bottom, pause at the top."),
      ex("Cable Crunch", 2, "12", "45s", "Curl the ribs to the pelvis, hips still."),
    ], "superset"),
    block("Finisher", [
      cat("Sled Push"),
    ]),
  ]);
}
function lowerB(day) {
  return session("Lower B", day, [
    warmLower(),
    block("Main", [
      ex("Trap Bar Deadlift", 4, "5", "2 min", "Push the floor away, stand tall, lats on."),
      ex("Bulgarian Split Squat", 3, "8 / side", "60s", "Torso tall, front shin near vertical, control the bottom."),
      ex("Barbell Hip Thrust", 3, "8", "90s", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
      ex("Leg Extension", 2, "12", "60s", "Pause at the top, lower slow."),
    ]),
    block("Main", [
      ex("Seated Calf Raise", 3, "15", "45s", "Full stretch at the bottom, pause at the top."),
      bw("Hanging Knee Raise", 2, "10", "45s", "No swinging, curl the pelvis up."),
    ], "superset"),
    block("Finisher", [
      cat("Assault Bike Intervals"),
    ]),
  ]);
}
function pushA(day) {
  return session("Push A", day, [
    warmUpper(),
    block("Main", [
      ex("Barbell Bench Press", 4, "6", "2 min", "Feet planted, shoulder blades into the bench, press up and back."),
      ex("Seated DB Shoulder Press", 3, "10", "90s", "Ribs down, press straight up, no leaning back."),
      ex("Incline DB Chest Press", 3, "10", "90s", "Control the stretch, press up and slightly together."),
    ]),
    block("Main", [
      ex("Cable Crossover", 2, "12", "60s", "Soft elbows, hug the cables together, squeeze the chest."),
      ex("DB Lateral Raises", 2, "15", "60s", "Lead with the elbows, slight bend, no shrugging."),
    ], "superset"),
    block("Finisher", [
      ex("Rope Tricep Pushdown", 2, "12", "45s", "Lock the elbows to your sides, split the rope at the bottom."),
      bw("Push-Up", 2, "Near failure", "60s", "Straight line head to heels, stop 2 reps before form breaks."),
    ]),
  ]);
}
function pushB(day) {
  return session("Push B", day, [
    warmUpper(),
    block("Main", [
      ex("Overhead Press", 4, "6", "2 min", "Squeeze the glutes, press straight up, head through at the top."),
      ex("Incline Barbell Bench Press", 3, "8", "2 min", "Touch the upper chest, press up and back."),
      ex("Machine Chest Press", 3, "12", "90s", "Control the stretch, press without shrugging."),
    ]),
    block("Main", [
      ex("Cable Lateral Raise", 2, "15", "45s", "Lead with the elbows, stop at shoulder height."),
      ex("Pec Deck Fly", 2, "12", "45s", "Soft elbows, squeeze the chest hard in the middle."),
    ], "superset"),
    block("Finisher", [
      ex("Skull Crusher", 2, "10", "45s", "Elbows narrow, lower to the forehead, press up tall."),
      bw("Diamond Push-Up", 2, "Near failure", "60s", "Hands under the sternum, elbows track back."),
    ]),
  ]);
}
function pullA(day) {
  return session("Pull A", day, [
    warmUpper(),
    block("Main", [
      bw("Pull-Up", 4, "6", "2 min", "Full hang at the bottom, chest to the bar. Use assistance if needed."),
      ex("Barbell Row", 4, "8", "90s", "Flat back, row to the lower ribs, no bouncing."),
      ex("Lat Pulldown", 3, "10", "90s", "Chest tall, pull the bar to the upper chest."),
      ex("Seated Cable Row", 3, "12", "90s", "Reach long, row to the stomach, squeeze the shoulder blades."),
    ]),
    block("Main", [
      ex("Face Pull", 2, "15", "45s", "Pull to the forehead, elbows high, thumbs to ears."),
      ex("Barbell Curl", 2, "10", "45s", "Elbows pinned, no hip swing."),
    ], "superset"),
    block("Finisher", [
      ex("Hammer Curl", 2, "12", "45s", "Elbows pinned, no swinging."),
      bw("Dead Hang", 2, "30s", "45s", "Relaxed shoulders, breathe slow, grip hard."),
    ]),
  ]);
}
function pullB(day) {
  return session("Pull B", day, [
    warmUpper(),
    block("Main", [
      ex("Chest-Supported Row", 4, "10", "90s", "Reach long at the bottom, row to the lower ribs."),
      bw("Neutral-Grip Pull-Up", 3, "8", "2 min", "Full hang at the bottom, pull the chest up. Use assistance if needed."),
      ex("Single-Arm Cable Row", 3, "12 / side", "60s", "Reach long, row to the hip, hips square."),
      ex("Straight-Arm Pulldown", 2, "12", "60s", "Straight elbows, pull the bar to your thighs with the lats."),
    ]),
    block("Main", [
      ex("Rear Delt Fly", 2, "15", "45s", "Chest supported if you can, open the arms wide."),
      ex("Incline DB Curl", 2, "12", "45s", "Let the arms hang behind you, curl without swinging."),
    ], "superset"),
    block("Finisher", [
      ex("Cable Curl", 2, "12", "45s", "Elbows still, squeeze at the top, slow on the way down."),
      bw("Dead Hang", 2, "30s", "45s", "Relaxed shoulders, breathe slow, grip hard."),
    ]),
  ]);
}
function legsA(day) {
  return session("Legs A", day, [
    warmLower(),
    block("Main", [
      ex("Back Squat", 4, "5", "2 min", "Brace hard, sit between the knees, drive up tall."),
      ex("Romanian Deadlift", 3, "8", "90s", "Hips back, soft knees, feel the hamstrings load."),
      ex("Leg Press", 3, "12", "90s", "Full foot on the plate, control the bottom, no bouncing."),
      ex("Lying Leg Curl", 3, "12", "60s", "Hips pinned to the pad, curl hard, slow return."),
    ]),
    block("Main", [
      ex("Standing Calf Raise", 3, "12", "45s", "Full stretch at the bottom, pause at the top."),
      ex("Cable Crunch", 2, "12", "45s", "Curl the ribs to the pelvis, hips still."),
    ], "superset"),
    block("Finisher", [
      ex("Walking Lunge", 2, "20 steps", "60s", "Long steps, torso tall, push through the front foot."),
    ]),
  ]);
}
function legsB(day) {
  return session("Legs B", day, [
    warmLower(),
    block("Main", [
      ex("Front Squat", 4, "6", "2 min", "Elbows high, torso tall, sit straight down."),
      ex("Barbell Hip Thrust", 4, "8", "90s", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
      ex("Bulgarian Split Squat", 3, "8 / side", "60s", "Torso tall, front shin near vertical, control the bottom."),
      ex("Seated Leg Curl", 3, "12", "60s", "Curl hard, slow return, hips still."),
    ]),
    block("Main", [
      ex("Leg Extension", 2, "15", "45s", "Pause at the top, lower slow."),
      ex("Seated Calf Raise", 3, "15", "45s", "Full stretch at the bottom, pause at the top."),
    ], "superset"),
    block("Finisher", [
      cat("Sled Push"),
    ]),
  ]);
}

// ---------- Home sessions: bodyweight, a chair and a wall only ----------
function warmHome() {
  return block("Warm-up", [
    bw("Inchworm Walkout", 1, "5", "30s", "Walk out to a strong plank, walk back, stand tall."),
    bw("Front-to-Back Leg Swing", 1, "8 / side", "30s", "Hold a wall for balance, swing from the hip."),
    bw("Cat-Cow", 1, "6", "30s", "Move slow, breathe out as you round."),
  ]);
}
function homeA(day) {
  return session("Home Full Body A", day, [
    warmHome(),
    block("Main", [
      bw("Push-Up", 4, "8 to 15", "90s", "Straight line head to heels. Hands on a chair to make it easier."),
      bw("Split Squat", 3, "10 / side", "60s", "Torso tall, drop straight down, push through the front foot."),
      bw("Pike Push-Up", 3, "8", "90s", "Hips high, head between the arms, press the floor away."),
      bw("Single-Leg Glute Bridge", 3, "12 / side", "45s", "Push through the heel, hips level, squeeze at the top."),
    ]),
    block("Main", [
      bw("Diamond Push-Up", 2, "10", "60s", "Hands under the sternum, elbows track back."),
      bw("Wall Sit", 2, "40s", "60s", "Back flat on the wall, knees at 90 degrees, breathe."),
    ], "superset"),
    block("Finisher", [
      bw("Mountain Climber", 1, "30s", "30s", "Hips level, drive the knees fast."),
      bw("Dead Bug", 1, "8 / side", "30s", "Low back glued to the floor, move slow."),
    ], "circuit", 3),
  ]);
}
function homeB(day) {
  return session("Home Full Body B", day, [
    warmHome(),
    block("Main", [
      bw("Bulgarian Split Squat", 3, "10 / side", "60s", "Rear foot on a sturdy chair, torso tall, control the bottom."),
      bw("Reverse Lunge", 3, "10 / side", "60s", "Step back long, drop straight down, push through the front foot."),
      bw("Superman Hold", 3, "30s", "45s", "Lift chest and thighs, squeeze the back and glutes."),
      bw("Prone Y Raise", 3, "10", "45s", "Thumbs up, lift the arms into a Y, neck relaxed."),
    ]),
    block("Main", [
      bw("Bench Dips", 3, "12", "60s", "Hands on a sturdy chair behind you, elbows track back."),
      bw("Copenhagen Plank", 2, "20s / side", "45s", "Top leg on a chair, hips tall, straight line."),
    ], "superset"),
    block("Finisher", [
      bw("Bear Crawl", 1, "30s", "30s", "Knees just off the floor, hips level, opposite hand and foot."),
      bw("Side Plank", 1, "30s / side", "30s", "Elbow under the shoulder, hips stacked and tall."),
    ], "circuit", 3),
  ]);
}
function homeC(day) {
  return session("Home Full Body C", day, [
    warmHome(),
    block("Main", [
      bw("Step-Up", 3, "10 / side", "60s", "Use a sturdy chair, push through the top foot, stand tall."),
      bw("Decline Push-Up", 3, "10", "90s", "Feet on a chair, straight line, chest to the floor."),
      bw("Lateral Lunge", 3, "8 / side", "60s", "Sit into one hip, other leg straight, chest tall."),
      bw("Prone T Raise", 3, "10", "45s", "Arms out to a T, squeeze the shoulder blades."),
      bw("Reverse Nordic Curl", 2, "6", "60s", "Kneeling tall, lean back slow from the knees, use a wall if needed."),
    ]),
    block("Main", [
      bw("Scapular Push-Up", 2, "12", "45s", "Straight elbows, let the shoulder blades move."),
      bw("Glute Bridge", 2, "15", "45s", "Push through the heels, squeeze at the top."),
    ], "superset"),
    block("Finisher", [
      bw("Burpee", 1, "8", "30s", "Chest to the floor, jump tall, land soft."),
      bw("Hollow Hold", 1, "30s", "30s", "Low back pressed down, ribs down, breathe behind the brace."),
    ], "circuit", 3),
  ]);
}

// ---------- Athletic sessions: Forge Method sections and qualities ----------
function lowerAthletic(day) {
  return session("Lower Athletic", day, [
    block("Prepare", [cat("Deep Split Squat"), cat("Lateral Lunge")]),
    block("Primer", [cat("Pogo Hops")]),
    block("Power", [cat("Trap Bar Jump")]),
    block("Strength", [cat("Trap Bar Deadlift"), cat("Single-Leg Romanian Deadlift")]),
    block("Athletic Circuit", [cat("Lateral Bounds", 2), cat("Sled Push", 2), cat("Farmer Carry", 2)], "circuit", 2),
    block("Finisher", [cat("Assault Bike Intervals")]),
  ]);
}
function upperAthletic(day) {
  return session("Upper Athletic", day, [
    block("Prepare", [cat("Scapular Pull-Up"), cat("Band Pull-Apart")]),
    block("Primer", [cat("Medicine Ball Rotational Throw")]),
    block("Power", [bw("Plyometric Push-Up", 4, "4", "90s", "Explode up, hands leave the floor, land soft and reset.")]),
    block("Strength", [
      ex("Barbell Bench Press", 4, "5", "2 min", "Feet planted, shoulder blades into the bench, press up and back."),
      ex("Chest-Supported Row", 3, "8", "90s", "Reach long at the bottom, row to the lower ribs."),
    ]),
    block("Athletic Circuit", [
      cat("Half-Kneeling Lat Pulldown to Press", 2),
      cat("Cable Rotation with Adductor Squeeze", 2),
      cat("Suitcase Carry", 2),
    ], "circuit", 2),
    block("Finisher", [cat("Face Pull")]),
  ]);
}
function fullAthletic(day) {
  return session("Full Body Athletic", day, [
    block("Prepare", [cat("Deep Split Squat"), cat("Band Pull-Apart")]),
    block("Primer", [bw("A-Skip", 3, "20 m", "60s", "Tall posture, snap the knee up, land under your hips.")]),
    block("Power", [
      ex("Hang Power Clean", 4, "3", "2 min", "Start above the knee, jump the bar up, catch tall. Light and fast."),
      cat("Medicine Ball Slam"),
    ]),
    block("Strength", [cat("Trap Bar Deadlift"), cat("Bottoms-Up Kettlebell Press")]),
    block("Athletic Circuit", [
      cat("Half-Kneeling Cable Chop", 2),
      cat("Single-Leg Hop and Stick", 2),
      cat("Sled Drag", 2),
    ], "circuit", 2),
    block("Finisher", [cat("Battle Ropes")]),
  ]);
}
function athleticB(day) {
  return session("Athletic B", day, [
    block("Prepare", [
      bw("90/90 Hip Rotation", 1, "6 / side", "30s", "Tall chest, rotate both knees side to side slow."),
      bw("Open Book Rotation", 1, "6 / side", "30s", "Knees stacked, open the top arm wide, breathe out."),
    ]),
    block("Primer", [cat("Countermovement Jump")]),
    block("Power", [
      ex("Half-Kneeling Rotational Medicine Ball Throw", 3, "4 / side", "60s", "Hips locked, turn the trunk and throw through the wall."),
    ]),
    block("Strength", [cat("Single-Leg Romanian Deadlift"), cat("Deficit Push-Up")]),
    block("Athletic Circuit", [
      cat("Lateral Bear Crawl with Kettlebell Drag", 2),
      cat("Pallof Press", 2),
      cat("Farmer Carry", 2),
    ], "circuit", 2),
    block("Finisher", [cat("Rower Intervals")]),
  ]);
}


// ---------- Female sessions: glute/lower emphasis, upper kept strong ----------
function warmGlute() {
  return block("Warm-up", [
    bw("Glute Bridge", 1, "12", "30s", "Push through the heels, squeeze hard at the top."),
    bw("Frog Stretch", 1, "30s", "30s", "Knees wide, hips back slow, breathe into the stretch."),
    bw("Front-to-Back Leg Swing", 1, "8 / side", "30s", "Hold a wall for balance, swing from the hip."),
  ]);
}
function gluteHam(day) {
  return session("Glutes + Hamstrings", day, [
    warmGlute(),
    block("Main", [
      ex("Barbell Hip Thrust", 4, "8", "2 min", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
      ex("Romanian Deadlift", 3, "10", "90s", "Hips back, soft knees, feel the hamstrings and glutes load."),
      ex("Bulgarian Split Squat", 3, "8 / side", "60s", "Torso hinged slightly forward, push through the front heel."),
      ex("45-Degree Glute-Biased Hip Extension", 2, "12", "60s", "Round the upper back, drive the hips into the pad, squeeze."),
    ]),
    block("Main", [
      ex("Cable Kickback", 2, "12 / side", "45s", "Hips square, kick back and slightly out, no low back arch."),
      ex("Hip Abduction Machine", 2, "15", "45s", "Lean forward slightly, open slow, pause wide."),
    ], "superset"),
    block("Finisher", [bw("Frog Pump", 2, "20", "45s", "Soles together, knees wide, squeeze every rep at the top.")]),
  ]);
}
function upperCore(day) {
  return session("Upper + Core", day, [
    warmUpper(),
    block("Main", [
      ex("Lat Pulldown", 4, "10", "90s", "Chest tall, pull the bar to the upper chest."),
      ex("Incline DB Chest Press", 3, "10", "90s", "Control the stretch, press up and slightly together."),
      ex("Seated Cable Row", 3, "12", "90s", "Reach long, row to the stomach, squeeze the shoulder blades."),
      ex("Seated DB Shoulder Press", 2, "10", "90s", "Ribs down, press straight up, no leaning back."),
    ]),
    block("Main", [
      ex("Cable Lateral Raise", 2, "15", "45s", "Lead with the elbows, stop at shoulder height."),
      ex("Hammer Curl", 2, "12", "45s", "Elbows pinned, no swinging."),
      ex("Rope Tricep Pushdown", 2, "12", "45s", "Lock the elbows to your sides, split the rope at the bottom."),
    ], "superset"),
    block("Finisher", [
      ex("Cable Crunch", 2, "12", "45s", "Curl the ribs to the pelvis, hips still. Waist work, not hip flexors."),
      bw("Dead Bug", 2, "8 / side", "45s", "Low back glued to the floor, move slow."),
    ]),
  ]);
}
function gluteQuad(day) {
  return session("Glutes + Quads", day, [
    warmGlute(),
    block("Main", [
      ex("Smith Machine Hip Thrust", 4, "10", "2 min", "Feet planted, chin tucked, squeeze the glutes hard at the top."),
      ex("Leg Press", 3, "12", "90s", "Feet a little high on the plate, full foot, control the bottom."),
      ex("Box Step-Up", 3, "8 / side", "60s", "Push through the top foot only, stand tall, lower slow."),
      ex("Curtsy Lunge", 2, "10 / side", "60s", "Step back and across, hips square, knee tracks over toes."),
    ]),
    block("Main", [
      ex("Leg Extension", 2, "15", "45s", "Pause at the top, lower slow."),
      ex("Cable Abduction", 2, "12 / side", "45s", "Stand tall, move the leg out slow, hips still."),
    ], "superset"),
    block("Finisher", [bw("Wall Sit", 2, "40s", "60s", "Back flat on the wall, knees at 90 degrees, breathe.")]),
  ]);
}
function backShoulderGlute(day) {
  return session("Back, Shoulders + Glute Pump", day, [
    warmUpper(),
    block("Main", [
      ex("Chest-Supported Row", 4, "10", "90s", "Reach long at the bottom, row to the lower ribs."),
      bw("Assisted Pull-Up", 3, "8", "90s", "Full hang at the bottom, chest up. Less assistance as you get stronger."),
      ex("Machine Chest Press", 2, "12", "90s", "Control the stretch, press without shrugging."),
      ex("Kas Glute Bridge", 3, "10", "60s", "Short range, constant tension, squeeze hard, no resting at the bottom."),
    ]),
    block("Main", [
      ex("DB Lateral Raises", 2, "15", "45s", "Lead with the elbows, slight bend, no shrugging."),
      ex("Face Pull", 2, "15", "45s", "Pull to the forehead, elbows high, thumbs to ears."),
      ex("Cable Kickback", 2, "12 / side", "45s", "Hips square, kick back and slightly out, no low back arch."),
    ], "superset"),
    block("Finisher", [cat("Pallof Press")]),
  ]);
}
function femaleFullA(day) {
  return session("Glute-Led Full Body A", day, [
    warmGlute(),
    block("Main", [
      ex("Barbell Hip Thrust", 4, "8", "2 min", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
      ex("Goblet Squat", 3, "10", "90s", "Elbows inside the knees, chest tall, sit straight down."),
      ex("Lat Pulldown", 3, "10", "90s", "Chest tall, pull the bar to the upper chest."),
      ex("Incline DB Chest Press", 2, "10", "90s", "Control the stretch, press up and slightly together."),
    ]),
    block("Main", [
      ex("Cable Kickback", 2, "12 / side", "45s", "Hips square, kick back and slightly out, no low back arch."),
      ex("Cable Crunch", 2, "12", "45s", "Curl the ribs to the pelvis, hips still."),
    ], "superset"),
    block("Finisher", [bw("Frog Pump", 2, "20", "45s", "Soles together, knees wide, squeeze every rep at the top.")]),
  ]);
}
function femaleFullB(day) {
  return session("Glute-Led Full Body B", day, [
    warmGlute(),
    block("Main", [
      ex("Romanian Deadlift", 4, "8", "2 min", "Hips back, soft knees, feel the hamstrings and glutes load."),
      ex("Bulgarian Split Squat", 3, "8 / side", "60s", "Torso hinged slightly forward, push through the front heel."),
      ex("Seated Cable Row", 3, "12", "90s", "Reach long, row to the stomach, squeeze the shoulder blades."),
      ex("Seated DB Shoulder Press", 2, "10", "90s", "Ribs down, press straight up, no leaning back."),
    ]),
    block("Main", [
      ex("Hip Abduction Machine", 2, "15", "45s", "Lean forward slightly, open slow, pause wide."),
      ex("Hammer Curl", 2, "12", "45s", "Elbows pinned, no swinging."),
    ], "superset"),
    block("Finisher", [bw("Dead Bug", 2, "8 / side", "45s", "Low back glued to the floor, move slow.")]),
  ]);
}
function femaleFullC(day) {
  return session("Glute-Led Full Body C", day, [
    warmGlute(),
    block("Main", [
      ex("B-Stance Hip Thrust", 3, "10 / side", "90s", "Most weight through the front heel, hips level, squeeze."),
      ex("Leg Press", 3, "12", "90s", "Feet a little high on the plate, full foot, control the bottom."),
      ex("Chest-Supported Row", 3, "10", "90s", "Reach long at the bottom, row to the lower ribs."),
      ex("Cable Lateral Raise", 2, "15", "45s", "Lead with the elbows, stop at shoulder height."),
    ]),
    block("Main", [
      ex("Lying Leg Curl", 2, "12", "45s", "Hips pinned to the pad, curl hard, slow return."),
      ex("Rope Tricep Pushdown", 2, "12", "45s", "Lock the elbows to your sides, split the rope at the bottom."),
    ], "superset"),
    block("Finisher", [cat("Pallof Press")]),
  ]);
}
// Female home: glute-led, chair and wall only.
function homeFemaleA(day) {
  return session("Home Glutes + Upper A", day, [
    warmHome(),
    block("Main", [
      bw("Single-Leg Glute Bridge", 3, "12 / side", "45s", "Push through the heel, hips level, squeeze at the top."),
      bw("Split Squat", 3, "10 / side", "60s", "Torso hinged slightly forward, push through the front heel."),
      bw("Push-Up", 3, "8 to 15", "90s", "Straight line head to heels. Hands on a chair to make it easier."),
      bw("Superman Hold", 2, "30s", "45s", "Lift chest and thighs, squeeze the back and glutes."),
    ]),
    block("Main", [
      bw("Frog Pump", 2, "20", "45s", "Soles together, knees wide, squeeze every rep at the top."),
      bw("Dead Bug", 2, "8 / side", "45s", "Low back glued to the floor, move slow."),
    ], "superset"),
    block("Finisher", [bw("Wall Sit", 2, "40s", "60s", "Back flat on the wall, knees at 90 degrees, breathe.")]),
  ]);
}
function homeFemaleB(day) {
  return session("Home Glutes + Upper B", day, [
    warmHome(),
    block("Main", [
      bw("Step-Up", 3, "10 / side", "60s", "Use a sturdy chair, push through the top foot, stand tall."),
      bw("Reverse Lunge", 3, "10 / side", "60s", "Step back long, hinge slightly, push through the front heel."),
      bw("Pike Push-Up", 2, "8", "90s", "Hips high, head between the arms, press the floor away."),
      bw("Prone Y Raise", 2, "10", "45s", "Thumbs up, lift the arms into a Y, neck relaxed."),
    ]),
    block("Main", [
      bw("Glute Bridge", 2, "15", "45s", "Push through the heels, squeeze at the top."),
      bw("Side Plank", 2, "30s / side", "45s", "Elbow under the shoulder, hips stacked and tall."),
    ], "superset"),
    block("Finisher", [bw("Mountain Climber", 1, "30s", "30s", "Hips level, drive the knees fast.")], "circuit", 3),
  ]);
}
function homeFemaleC(day) {
  return session("Home Glutes + Core C", day, [
    warmHome(),
    block("Main", [
      bw("Bulgarian Split Squat", 3, "10 / side", "60s", "Rear foot on a sturdy chair, hinge slightly, front heel heavy."),
      bw("Lateral Lunge", 2, "8 / side", "60s", "Sit into one hip, other leg straight, chest tall."),
      bw("Bench Dips", 2, "12", "60s", "Hands on a sturdy chair behind you, elbows track back."),
      bw("Prone T Raise", 2, "10", "45s", "Arms out to a T, squeeze the shoulder blades."),
    ]),
    block("Main", [
      bw("Single-Leg Glute Bridge", 2, "12 / side", "45s", "Push through the heel, hips level, squeeze at the top."),
      bw("Hollow Hold", 2, "30s", "45s", "Low back pressed down, ribs down, breathe behind the brace."),
    ], "superset"),
    block("Finisher", [bw("Bear Crawl", 1, "30s", "30s", "Knees just off the floor, hips level, opposite hand and foot.")], "circuit", 3),
  ]);
}
// Functional 40+: bone loading, balance, carries, mobility, knee friendly.
function functionalA(day) {
  return session("Functional Full Body A", day, [
    block("Warm-up", [
      bw("90/90 Hip Rotation", 1, "6 / side", "30s", "Tall chest, rotate both knees side to side slow."),
      bw("Single-Leg Balance Reach", 1, "6 / side", "30s", "Soft knee, reach long, hips level. Hold a wall if needed."),
      bw("Glute Bridge", 1, "10", "30s", "Push through the heels, squeeze at the top."),
    ]),
    block("Main", [
      ex("Trap Bar Deadlift", 3, "6", "2 min", "Push the floor away, stand tall. Heavy enough to build bone and muscle."),
      ex("Goblet Squat", 3, "8", "90s", "Elbows inside the knees, chest tall, sit to a comfortable depth."),
      ex("Chest-Supported Row", 3, "10", "90s", "Reach long at the bottom, row to the lower ribs."),
      ex("Machine Chest Press", 2, "10", "90s", "Control the stretch, press without shrugging."),
    ]),
    block("Main", [
      ex("Step-Up", 2, "8 / side", "60s", "Low step, push through the top foot, stand tall, lower slow."),
      bw("Dead Bug", 2, "8 / side", "45s", "Low back glued to the floor, move slow."),
    ], "superset"),
    block("Finisher", [ex("Suitcase Carry", 2, "30 m / side", "60s", "One weight, ribs down, walk tall without leaning.")]),
  ]);
}
function functionalB(day) {
  return session("Functional Full Body B", day, [
    block("Warm-up", [
      bw("Open Book Rotation", 1, "6 / side", "30s", "Knees stacked, open the top arm wide, breathe out."),
      bw("Front-to-Back Leg Swing", 1, "8 / side", "30s", "Hold a wall for balance, swing from the hip."),
      bw("Cat-Cow", 1, "6", "30s", "Move slow, breathe out as you round."),
    ]),
    block("Main", [
      ex("Barbell Hip Thrust", 3, "8", "2 min", "Chin tucked, ribs down, squeeze the glutes hard at the top."),
      ex("Lat Pulldown", 3, "10", "90s", "Chest tall, pull the bar to the upper chest."),
      ex("Leg Press", 3, "10", "90s", "Full foot on the plate, comfortable depth, control the bottom."),
      ex("Landmine Press", 2, "8 / side", "60s", "Ribs down, press up and forward, shoulder friendly."),
    ]),
    block("Main", [
      ex("Single-Leg Balance Reach", 2, "6 / side", "45s", "Soft knee, reach long, hips level. Hold a wall if needed."),
      ex("Face Pull", 2, "15", "45s", "Pull to the forehead, elbows high, thumbs to ears."),
    ], "superset"),
    block("Finisher", [ex("Farmer Carry", 2, "40 m", "60s", "Tall, ribs down, crush the handles, walk slow.")]),
  ]);
}
function functionalC(day) {
  return session("Glutes, Core + Carry", day, [
    block("Warm-up", [
      bw("90/90 Hip Rotation", 1, "6 / side", "30s", "Tall chest, rotate both knees side to side slow."),
      bw("Inchworm Walkout", 1, "5", "30s", "Walk out to a strong plank, walk back, stand tall."),
      bw("Deep Squat Hold", 1, "30s", "30s", "Sit deep, chest tall, heels down if you can. Hold support if needed."),
    ]),
    block("Main", [
      ex("Romanian Deadlift", 3, "8", "2 min", "Hips back, soft knees, feel the hamstrings and glutes load."),
      ex("Seated Cable Row", 3, "12", "90s", "Reach long, row to the stomach, squeeze the shoulder blades."),
      ex("Box Step-Up", 2, "8 / side", "60s", "Low box, push through the top foot, stand tall, lower slow."),
      ex("Cable Abduction", 2, "12 / side", "45s", "Stand tall, move the leg out slow. Hip strength for balance."),
    ]),
    block("Main", [
      cat("Pallof Press"),
      ex("Standing Calf Raise", 2, "12", "45s", "Full stretch at the bottom, pause at the top. Ankle strength matters."),
    ], "superset"),
    block("Finisher", [ex("Suitcase Carry", 2, "30 m / side", "60s", "One weight, ribs down, walk tall without leaning.")]),
  ]);
}


// ---------- Sex / age / goal adjustments ----------
export function genderOf(answers = {}) {
  const g = answerText(answers, ["gender", "sex"]);
  if (/female|woman|women/.test(g)) return "female";
  if (/male|man|men/.test(g)) return "male";
  return "";
}
export function ageBandOf(answers = {}) {
  const raw = answers?.ageBand ?? answers?.age ?? answers?.ageGroup;
  if (typeof raw === "number") return raw >= 50 ? "50+" : raw >= 40 ? "40-49" : raw >= 30 ? "30-39" : "18-29";
  const t = String(raw || "").trim();
  if (/50/.test(t)) return "50+";
  if (/40/.test(t)) return "40-49";
  if (/30/.test(t)) return "30-39";
  if (/18|20/.test(t)) return "18-29";
  return "";
}
function is40Plus(answers) { const a = ageBandOf(answers); return a === "40-49" || a === "50+"; }
const JUMPING = /jump|bound|hop and stick|plyometric|burpee|pogo/i;
function lowImpactSwap(name) {
  if (/trap bar jump|countermovement|tuck|split jump/i.test(name)) return ex("Box Step-Up", 3, "6 / side", "90s", "Low box, drive up fast, stand tall, lower slow. Power without landing.");
  if (/bound|hop/i.test(name)) return ex("Single-Leg Balance Reach", 2, "6 / side", "60s", "Soft knee, reach long, hips level. Balance before impact.");
  if (/plyometric/i.test(name)) return bw("Push-Up", 3, "8", "90s", "Fast on the way up, hands stay down, straight line head to heels.");
  if (/burpee/i.test(name)) return bw("Mountain Climber", 2, "30s", "60s", "Hips level, drive the knees, no jumping.");
  if (/pogo/i.test(name)) return ex("Standing Calf Raise", 2, "12", "60s", "Full stretch at the bottom, pause at the top.");
  return null;
}
// Age and goal shape the same template differently: 40+ swaps jumping
// for low-impact power and adds balance/mobility, fat loss adds engine
// work, strength drops main-lift reps. No answers = template as designed.
function adjustWorkouts(workouts, answers = {}) {
  if (!answers || !Object.keys(answers).length) return workouts;
  const goal = answerText(answers, ["goal", "mainGoal", "focus"]);
  const older = is40Plus(answers);
  for (const w of workouts) {
    for (const b of w.blocks || []) {
      if (older) {
        b.exercises = b.exercises.map((e) => (JUMPING.test(e.name) ? (lowImpactSwap(e.name) || e) : e));
      }
      if (/stronger|strength/.test(goal) && b.name === "Main" && b.exercises[0]) {
        const first = b.exercises[0];
        first.sets = first.sets.map((set) => ({ ...set, targetReps: "5" }));
        if (first.sets.length < 4) first.sets.push({ id: uid(), targetReps: "5", targetLoad: "", targetRpe: "" });
      }
    }
    if (older && !w.blocks.some((b) => b.exercises.some((e) => /Balance Reach/.test(e.name)))) {
      const finisher = w.blocks[w.blocks.length - 1];
      finisher?.exercises.push(ex("Single-Leg Balance Reach", 1, "6 / side", "45s", "Soft knee, reach long, hips level. Hold a wall if needed."));
    }
    if (/lose fat|fat loss/.test(goal)) {
      const finisher = w.blocks[w.blocks.length - 1];
      const home = wantsHome(answers);
      finisher?.exercises.push(home
        ? bw("Mountain Climber", 1, "30s", "30s", "Hips level, drive the knees fast.")
        : cat("Assault Bike Intervals"));
    }
  }
  return workouts;
}

// ---------- Templates ----------
function templateWorkouts(templateId, workouts) {
  return workouts.map((w) => ({ ...w, origin: "template", sourceTemplateId: templateId }));
}

export const SELF_GUIDED_TEMPLATES = [
  {
    id: "full-body-3",
    name: "3-Day Full Body",
    days: 3,
    level: "All levels",
    equipment: "Full gym",
    duration: "45 to 60 minutes",
    goal: "Muscle and strength",
    description: "Three full body sessions a week. Every muscle trained every session, with rest days between, so it fits a busy week and still progresses.",
    category: "gym", sex: "male",
    build: (answers) => adjustWorkouts(templateWorkouts("full-body-3", [fullBodyA(1), fullBodyB(3), fullBodyC(5)]), answers),
  },
  {
    id: "upper-lower-4",
    name: "4-Day Upper / Lower",
    days: 4,
    level: "Beginner to intermediate",
    equipment: "Full gym",
    duration: "60 minutes",
    goal: "Muscle and strength",
    description: "Upper and lower body twice a week. More volume per muscle than full body, with a rest day in the middle of the week.",
    category: "gym", sex: "male",
    build: (answers) => adjustWorkouts(templateWorkouts("upper-lower-4", [upperA(1), lowerA(2), upperB(4), lowerB(5)]), answers),
  },
  {
    id: "ppl-upper-lower-5",
    name: "5-Day Push Pull Legs + Upper / Lower",
    days: 5,
    level: "Intermediate to advanced",
    equipment: "Full gym",
    duration: "60 to 75 minutes",
    goal: "Muscle",
    description: "Push, pull and legs, then an upper and a lower day. Five sessions for lifters who want more volume and can recover from it.",
    category: "gym", sex: "male",
    build: (answers) => adjustWorkouts(templateWorkouts("ppl-upper-lower-5", [pushA(1), pullA(2), legsA(3), upperB(5), lowerB(6)]), answers),
  },
  {
    id: "ppl-6",
    name: "6-Day Push Pull Legs ×2",
    days: 6,
    level: "Intermediate to advanced",
    equipment: "Full gym",
    duration: "60 to 75 minutes",
    goal: "Muscle",
    description: "Push, pull and legs twice a week with one rest day. The highest volume option, for lifters who train most days.",
    category: "gym", sex: "male",
    build: (answers) => adjustWorkouts(templateWorkouts("ppl-6", [pushA(1), pullA(2), legsA(3), pushB(4), pullB(5), legsB(6)]), answers),
  },
  {
    id: "home-zero-equipment",
    name: "Home Zero Equipment",
    days: 3,
    level: "All levels",
    equipment: "No equipment",
    duration: "30 to 45 minutes",
    goal: "General fitness",
    description: "Three full body sessions at home using only your bodyweight, a sturdy chair and a wall. No kit to buy, no gym to get to.",
    category: "home", sex: "male",
    build: (answers) => adjustWorkouts(templateWorkouts("home-zero-equipment", [homeA(1), homeB(3), homeC(5)]), answers),
  },
  {
    id: "athletic-performance",
    name: "Athletic Performance",
    days: 4,
    level: "Intermediate to advanced",
    equipment: "Full gym",
    duration: "60 to 75 minutes",
    goal: "Athletic performance",
    description: "Forge Method training. Prepare, primer, power, heavy strength, an athletic circuit and a finisher, so you jump, rotate and move like an athlete.",
    category: "athletic", sex: "all",
    build: (answers) => adjustWorkouts(templateWorkouts("athletic-performance", [lowerAthletic(1), upperAthletic(2), fullAthletic(4), athleticB(5)]), answers),
  },
  {
    id: "female-glute-full-body-3",
    name: "3-Day Glute + Full Body",
    days: 3, level: "All levels", equipment: "Full gym", duration: "45 to 60 minutes",
    goal: "Glute growth and shape", category: "gym", sex: "female",
    description: "Three glute-led full body sessions. Hip thrusts, hinges and kickbacks for glute growth, upper body kept strong and toned, waist work built in.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-glute-full-body-3", [femaleFullA(1), femaleFullB(3), femaleFullC(5)]), answers),
  },
  {
    id: "female-glute-upper-4",
    name: "4-Day Glute + Upper",
    days: 4, level: "Beginner to intermediate", equipment: "Full gym", duration: "60 minutes",
    goal: "Glute growth and shape", category: "gym", sex: "female",
    description: "Glutes and hamstrings, upper and core, glutes and quads, then back and shoulders with a glute pump. Built to build the glutes and keep the waist snatched.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-glute-upper-4", [gluteHam(1), upperCore(2), gluteQuad(4), backShoulderGlute(5)]), answers),
  },
  {
    id: "female-glute-5",
    name: "5-Day Glute, Upper + Lower",
    days: 5, level: "Intermediate to advanced", equipment: "Full gym", duration: "60 to 75 minutes",
    goal: "Glute growth and shape", category: "gym", sex: "female",
    description: "Five sessions with glutes trained three times a week, upper body twice. For maximum glute volume and can recover from it.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-glute-5", [gluteHam(1), upperCore(2), gluteQuad(3), backShoulderGlute(5), femaleFullC(6)]), answers),
  },
  {
    id: "female-glute-6",
    name: "6-Day Glute + Upper / Lower",
    days: 6, level: "Intermediate to advanced", equipment: "Full gym", duration: "60 to 75 minutes",
    goal: "Glute growth and shape", category: "gym", sex: "female",
    description: "Six sessions, glutes and lower body three times, upper body three times, one rest day. The highest volume option.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-glute-6", [gluteHam(1), upperCore(2), gluteQuad(3), backShoulderGlute(4), femaleFullA(5), femaleFullB(6)]), answers),
  },
  {
    id: "female-home-zero-equipment",
    name: "Home Zero Equipment",
    days: 3, level: "All levels", equipment: "No equipment", duration: "30 to 45 minutes",
    goal: "Glute growth and shape", category: "home", sex: "female",
    description: "Three glute-led sessions at home with only your bodyweight, a sturdy chair and a wall. Glute bridges, split squats, step-ups and core.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-home-zero-equipment", [homeFemaleA(1), homeFemaleB(3), homeFemaleC(5)]), answers),
  },
  {
    id: "female-functional-strength",
    name: "3-Day Functional Strength",
    days: 3, level: "All levels", equipment: "Full gym", duration: "45 to 60 minutes",
    goal: "Functional strength", category: "functional", sex: "female",
    description: "Strength for life after 40. Heavy enough to protect muscle and bone, balance and carries every week, mobility built in, knee friendly with no jumping.",
    build: (answers) => adjustWorkouts(templateWorkouts("female-functional-strength", [functionalA(1), functionalB(3), functionalC(5)]), answers),
  },
];

function templateById(id) {
  return SELF_GUIDED_TEMPLATES.find((t) => t.id === id) || null;
}
function resolveTemplate(templateOrId) {
  if (!templateOrId) return null;
  if (typeof templateOrId === "string") return templateById(templateOrId);
  if (typeof templateOrId.build === "function") return templateOrId;
  return templateById(templateOrId.id);
}

// ---------- Recommendation ----------
function answerText(answers, keys) {
  for (const key of keys) {
    const value = answers?.[key];
    if (Array.isArray(value) && value.length) return value.join(" ").toLowerCase();
    if (typeof value === "string" && value.trim()) return value.trim().toLowerCase();
  }
  return "";
}
function answerDays(answers) {
  const raw = answers?.days ?? answers?.daysPerWeek ?? answers?.sessionsPerWeek ?? answers?.trainingDays;
  if (Array.isArray(raw)) return raw.length;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
function wantsHome(answers) {
  const equipment = answerText(answers, ["equipment", "equipmentAccess", "location", "where"]);
  if (!equipment) return false;
  if (/no equipment|zero equipment|none|bodyweight|body weight/.test(equipment)) return true;
  if (/dumbbell|full gym|commercial gym|barbell/.test(equipment)) return false;
  return /\bhome\b/.test(equipment);
}
function wantsAthletic(answers) {
  const goal = answerText(answers, ["goal", "mainGoal", "focus"]);
  return /athletic|performance|sport/.test(goal);
}

export function recommendTemplate(answers = {}) {
  const female = genderOf(answers) === "female";
  if (wantsHome(answers)) return templateById(female ? "female-home-zero-equipment" : "home-zero-equipment");
  if (wantsAthletic(answers)) return templateById("athletic-performance");
  // Women 40+ get functional strength first: bone, balance, mobility,
  // knee friendly. Days and goal still shape it in build().
  if (female && is40Plus(answers)) return templateById("female-functional-strength");
  const days = answerDays(answers);
  if (female) {
    if (days === 4) return templateById("female-glute-upper-4");
    if (days === 5) return templateById("female-glute-5");
    if (days === 6) return templateById("female-glute-6");
    return templateById("female-glute-full-body-3");
  }
  if (days === 4) return templateById("upper-lower-4");
  if (days === 5) return templateById("ppl-upper-lower-5");
  if (days === 6) return templateById("ppl-6");
  return templateById("full-body-3");
}

export function whyTemplateFits(template, answers = {}) {
  const t = resolveTemplate(template);
  if (!t) return [];
  const reasons = [];
  if (t.category === "home" && wantsHome(answers)) {
    reasons.push("No equipment needed. Every exercise uses your bodyweight, a sturdy chair or a wall.");
  }
  if (t.category === "athletic" && wantsAthletic(answers)) {
    reasons.push("Built on the Forge Method, with power, rotation, resilience and engine work alongside heavy lifting.");
  }
  const gender = genderOf(answers);
  const age = ageBandOf(answers);
  if (t.sex === "female" && gender === "female" && t.category === "gym") {
    reasons.push(age === "18-29"
      ? "Glute growth and a snatched waist, with upper body toned and strong."
      : "Glutes and lower body lead, upper body kept strong, waist work built in.");
  }
  if (t.category === "functional") {
    reasons.push("Built for 40+: muscle and bone protection, balance and carries, mobility every session, no jumping.");
  }
  if (gender === "male" && is40Plus(answers)) {
    reasons.push("Joint friendly at 40+: jumping swapped for low-impact power, balance and mobility added.");
  }
  if (/lose fat|fat loss/.test(answerText(answers, ["goal", "mainGoal", "focus"]))) {
    reasons.push("Fat loss finishers added, so conditioning supports the goal without eating recovery.");
  }
  const days = answerDays(answers);
  if (days === t.days) {
    reasons.push(`${t.days} training days a week, matching the days you picked.`);
  } else {
    reasons.push(`Runs ${t.days} days a week, so the week stays manageable.`);
  }
  reasons.push(`Built for ${t.goal.toLowerCase()}, made for ${t.level.toLowerCase()}.`);
  reasons.push(`Sessions run about ${t.duration}.`);
  reasons.push("Eight weeks with a deload in week 4, so progress is planned and recovery is built in.");
  reasons.push("Your coach can still see and adjust everything.");
  return [...new Set(reasons)].slice(0, 6);
}

// ---------- Programs ----------
function mondayISO() {
  return isoDate(startOfWeek(new Date()));
}
function waveWeeks(workoutsForWeek) {
  return PROGRESSION_WAVE.map((wave, i) => ({
    id: uid(),
    weekNum: i + 1,
    label: wave.label,
    focus: wave.focus,
    targetRpe: wave.targetRpe,
    workouts: workoutsForWeek(wave, i),
    restDays: {},
  }));
}

export function programFromSelfGuidedTemplate(templateOrId, answers = {}, _clientName = "") {
  const template = resolveTemplate(templateOrId);
  if (!template) return null;
  const weeks = waveWeeks((wave) => {
    // Fresh ids every week, and a copy, so editing the program can
    // never mutate the template or another week.
    const workouts = cloneWithNewIds(template.build(answers)).map((w) => ({
      ...w,
      origin: "template",
      sourceTemplateId: template.id,
    }));
    if (wave.label === "Deload") {
      for (const wo of workouts) {
        for (const b of wo.blocks || []) {
          for (const e of b.exercises || []) {
            e.sets = (e.sets || []).slice(0, Math.max(1, Math.ceil((e.sets || []).length / 2)));
          }
        }
      }
    }
    return workouts;
  });
  return normalizeProgramDays({
    version: 2,
    id: uid(),
    name: template.name,
    goal: template.goal,
    startDate: mondayISO(),
    sourceTemplateId: template.id,
    selfGuidedAnswers: { ...(answers || {}) },
    weeks,
  });
}

export function blankSelfGuidedProgram(clientName = "") {
  const first = String(clientName || "").trim().split(/\s+/)[0];
  return normalizeProgramDays({
    version: 2,
    id: uid(),
    name: first ? `${first}'s Program` : "My Program",
    goal: "General Fitness",
    startDate: mondayISO(),
    sourceTemplateId: null,
    selfGuidedAnswers: {},
    weeks: waveWeeks(() => []),
  });
}

// ---------- Materializing a client workout into a program ----------
function clonePlain(value) {
  if (value == null) return value;
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}
function isCoachProtected(workout) {
  return !!workout && workout.origin !== "self" && workout.origin !== "template";
}

// Place a client-created or template-copy workout into a program.
// Creates an 8-week blank program when there is none. With repeat,
// the workout lands in the chosen week and every week after it, with
// fresh ids per week and one shared sourceWorkoutId. A coach-written
// (or legacy no-origin) workout on any target day refuses the whole
// operation, untouched, so coach sessions are never overwritten.
export function materializeWorkout(program, workout, { weekNum = 1, repeat = false } = {}) {
  if (!workout || typeof workout !== "object") return { program: program || null, error: "invalid-workout" };
  const base = program?.weeks?.length ? program : blankSelfGuidedProgram("");
  const startWeek = Math.min(Math.max(1, Number(weekNum) || 1), base.weeks.length);
  const dayOfWeek = Number(workout.dayOfWeek) >= 1 && Number(workout.dayOfWeek) <= 7
    ? Number(workout.dayOfWeek)
    : 1;
  const sourceWorkoutId = workout.sourceWorkoutId || workout.id || uid();
  const targetWeeks = base.weeks.filter((w) => (repeat ? w.weekNum >= startWeek : w.weekNum === startWeek));

  for (const week of targetWeeks) {
    const occupant = weekDayMap(week)[dayOfWeek] || null;
    if (isCoachProtected(occupant)) return { program: program || null, error: "coach-protected" };
  }

  const next = clonePlain(base);
  next.weeks = next.weeks.map((week) => {
    if (!targetWeeks.some((w) => w.weekNum === week.weekNum)) return week;
    const occupant = weekDayMap(week)[dayOfWeek] || null;
    const kept = (week.workouts || []).filter((w) => w !== occupant
      && w.id !== occupant?.id
      && !(occupant && w.sourceWorkoutId && w.sourceWorkoutId === occupant.sourceWorkoutId && Number(w.dayOfWeek) === dayOfWeek));
    const placed = {
      ...cloneWithNewIds(workout),
      dayOfWeek,
      origin: workout.origin || "self",
      sourceWorkoutId,
    };
    if (workout.sourceTemplateId) placed.sourceTemplateId = workout.sourceTemplateId;
    return { ...week, workouts: [...kept, placed] };
  });
  return { program: normalizeProgramDays(next), error: null };
}

// ---------- My workouts + onboarding answers on the profile ----------
export function myWorkoutsOf(profile) {
  const p = profileOf(profile);
  const list = selfGuidedOf(p).myWorkouts ?? p.myWorkouts;
  return Array.isArray(list) ? clonePlain(list) : [];
}

export function saveMyWorkoutTemplate(profile, workout) {
  const p = profileOf(profile);
  const sg = selfGuidedOf(p);
  if (!workout || typeof workout !== "object") {
    return { ...p, selfGuided: { ...sg, myWorkouts: myWorkoutsOf(p) } };
  }
  const saved = { ...clonePlain(workout), id: workout.id || uid(), origin: workout.origin || "self" };
  const existing = myWorkoutsOf(p);
  const index = existing.findIndex((w) => w.id === saved.id);
  const myWorkouts = index >= 0
    ? existing.map((w, i) => (i === index ? saved : w))
    : [...existing, saved];
  return { ...p, selfGuided: { ...sg, myWorkouts } };
}

export function applySelfGuidedAnswers(profile, answers = {}) {
  const p = profileOf(profile);
  const sg = selfGuidedOf(p);
  return {
    ...p,
    accessMode: "self-guided",
    selfGuided: {
      ...sg,
      mode: "self-guided",
      canCreateWorkouts: true,
      answers: clonePlain(answers || {}),
      onboardedAt: new Date().toISOString(),
    },
  };
}

// ---------- Phase 1: own nutrition targets + program history ----------
export function isSelfGuided(profileOrClient) {
  return normalizeAccess(profileOrClient).mode === "self-guided";
}

const TARGET_KEYS = ["kcal", "protein", "carbs", "fat"];
export function normalizeNutritionTargets(value) {
  if (!value || typeof value !== "object") return null;
  const targets = {};
  for (const key of TARGET_KEYS) {
    const n = Math.round(Number(value[key]));
    targets[key] = Number.isFinite(n) && n > 0 ? n : 0;
  }
  return targets.kcal > 0 ? targets : null;
}
export function nutritionTargetsOf(profileOrClient) {
  return normalizeNutritionTargets(selfGuidedOf(profileOrClient).nutritionTargets);
}
export function applyNutritionTargets(profile, targets) {
  const p = profileOf(profile);
  const sg = selfGuidedOf(p);
  const normalized = normalizeNutritionTargets(targets);
  const selfGuided = { ...sg };
  if (normalized) selfGuided.nutritionTargets = { ...normalized, updatedAt: new Date().toISOString() };
  else delete selfGuided.nutritionTargets;
  return { ...p, selfGuided };
}

function programMeta(program, answers) {
  if (!program) return null;
  return {
    id: program.id || null,
    name: program.name || "My program",
    goal: program.goal || "",
    sourceTemplateId: program.sourceTemplateId || null,
    startDate: program.startDate || null,
    answers: clonePlain(answers || program.selfGuidedAnswers || {}),
  };
}
// Switching replaces the live program (existing model), but logged
// sessions live separately in training_logs and are never touched.
// Keep a small metadata history on the profile so the previous
// program is not silently forgotten; no full program copies, so this
// adds no meaningful storage.
export function recordProgramChange(profile, { previous = null, next = null, answers = {} } = {}) {
  const p = profileOf(profile);
  const sg = selfGuidedOf(p);
  const now = new Date().toISOString();
  const history = Array.isArray(sg.programHistory) ? clonePlain(sg.programHistory) : [];
  const previousMeta = programMeta(previous, previous?.selfGuidedAnswers);
  if (previousMeta && previousMeta.id !== next?.id) {
    history.push({ ...previousMeta, endedAt: now });
  }
  return {
    ...p,
    selfGuided: {
      ...sg,
      programHistory: history.slice(-20),
      currentProgram: next ? { ...programMeta(next, answers), startedAt: now } : sg.currentProgram || null,
    },
  };
}
export function programHistoryOf(profileOrClient) {
  const history = selfGuidedOf(profileOrClient).programHistory;
  return Array.isArray(history) ? clonePlain(history) : [];
}
