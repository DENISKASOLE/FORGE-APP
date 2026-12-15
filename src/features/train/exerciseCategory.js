// Which artwork an exercise gets, from its name first and the coach
// taxonomy second. Pure and testable.

export function exerciseCategory(name = "", muscleGroup = "") {
  const n = `${name} ${muscleGroup}`.toLowerCase();
  if (/bike|cycle|rower|erg|treadmill|run|jog|walk|cardio|warm|mobility|stretch|foam|band pull|activation/.test(n)) {
    return /stretch|mobility|foam/.test(n) ? "stretch" : "cardio";
  }
  if (/plank|core|ab |abs|crunch|dead bug|pallof|hollow|sit-up|leg raise|russian/.test(n)) return "core";
  if (/deadlift|hinge|rdl|romanian|good morning|hip thrust|glute bridge|swing/.test(n)) return "hinge";
  if (/squat|lunge|leg press|leg extension|leg curl|calf|step.?up|split squat|hack/.test(n)) return "legs";
  if (/pull.?up|chin|lat pull|pulldown/.test(n)) return "pull";
  if (/row|face pull|rear delt|back/.test(n)) return "back";
  if (/bench|chest|fly|push.?up|dip|press/.test(n) && !/shoulder|overhead|military/.test(n)) return "press";
  if (/shoulder|overhead|military|lateral raise|arnold|upright/.test(n)) return "shoulders";
  if (/curl|bicep|tricep|extension|pushdown|arm/.test(n)) return "arms";
  if (/kettlebell|battle|sled|carry|conditioning|burpee|box jump|slam/.test(n)) return "conditioning";
  if (/glute|hamstring|quad|leg/.test(n)) return "legs";
  return "generic";
}

