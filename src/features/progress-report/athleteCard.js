// Athlete Card derivation for the coach Progress Report (Denis, 2026-12-17).
//
// ADAPTIVE RULE (Denis, 2026-12-17): the report pulls from the client's
// actual program and logs. A quality the client does not train is not
// mentioned at all - no Power/Speed/Engine/Mobility row, no "No data yet"
// placeholder, no next-quest focus on it. A push/pull strength client gets
// Strength (and Resilience, from showing up / sleep) and nothing else; the
// athletic qualities appear only when that work is actually in their logs.
//
// Each score is a documented proxy from data Forge actually holds:
//   Power      - only with logged power work (jumps, throws, cleans,
//                swings...): its PBs + top-set gains, else how often it
//                was trained
//   Speed      - only with logged speed work (sprints, agility, reactive)
//   Strength   - mean top-set load change across progressed exercises + PBs
//   Engine     - only with logged conditioning (bike, rower, sled, runs,
//                battle ropes...): weekly volume trend, else frequency
//   Mobility   - only with logged mobility work (stretches, mobility
//                drills): check-in energy/soreness balance when numeric
//                answers exist, else how often it was trained
//   Resilience - consistency + sleep average when tracked, else consistency
// Rating is the mean of the present attributes only, labelled with the
// period; with fewer than two present attributes there is no rating and
// no graph - the card leads with the coach verdict and actual wins.
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const round = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(clamp(v)));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export const ATHLETE_ATTRIBUTES = [
  { key: "power", label: "Power", basis: "Power work in your program" },
  { key: "speed", label: "Speed", basis: "Speed work in your program" },
  { key: "strength", label: "Strength", basis: "Top-set load progression" },
  { key: "engine", label: "Engine", basis: "Conditioning in your program" },
  { key: "mobility", label: "Mobility", basis: "Mobility work in your program" },
  { key: "resilience", label: "Resilience", basis: "Consistency and sleep" },
];

// Exercise-name patterns per athletic quality. Deliberately conservative:
// a generic lift (bench, row, deadlift) never counts as power/speed, and
// check-in answers alone never count as mobility.
const QUALITY_PATTERNS = {
  power: /\b(jump|plyo\w*|throw|slam|clean|snatch|swing|bound\w*|hop|explosive|push press|jerk|med(?:icine)? ball (?:slam|throw|rotational)|wall ball)\b/i,
  speed: /\b(sprint\w*|agility|ladder|shuttle|reactive|a-skip|b-skip|fast feet|drop catch|acceleration)\b/i,
  engine: /\b(bike|rower|erg|treadmill|run|running|sled|battle rope\w*|burpee\w*|conditioning|stair\w*|elliptical|cross trainer|ski erg|prowler|jump rope|skipping)\b/i,
  mobility: /\b(stretch\w*|mobility|90\/90|open book|thoracic rotation|world'?s greatest|foam roll\w*|pigeon|couch stretch|cat[- ]cow|car'?s\b|hip airplane|ankle rock\w*)/i,
};
// Medicine-ball push-ups and battle-rope slams are not power work.
const NOT_POWER = /\b(push[- ]?up|battle rope)\b/i;

export function qualityOfExercise(name) {
  const n = String(name || "");
  const out = [];
  if (QUALITY_PATTERNS.power.test(n) && !NOT_POWER.test(n)) out.push("power");
  if (QUALITY_PATTERNS.speed.test(n)) out.push("speed");
  if (QUALITY_PATTERNS.engine.test(n)) out.push("engine");
  if (QUALITY_PATTERNS.mobility.test(n)) out.push("mobility");
  return out;
}

// Exercise names the client actually logged this period (session entries,
// progression and PBs all come from logs). Programmed-but-never-done work
// does not earn a mention.
export function loggedExerciseNames(model) {
  const t = model.training || {};
  const names = new Set();
  (t.sessions || []).forEach((s) => (s.session?.entries || []).forEach((e) => {
    const n = e.substitutedName || e.name;
    if (n) names.add(n);
  }));
  (t.progression || []).forEach((p) => { if (p.name) names.add(p.name); });
  (t.pbs || []).forEach((p) => { if (p.name) names.add(p.name); });
  return [...names];
}

export function athleteAttributesFor(model) {
  const t = model.training || {};
  const prog = (t.progression || []).filter((p) => p.hasData);
  const gains = prog.filter((p) => p.change > 0);
  const pbs = t.pbs || [];
  const due = (t.completedCount || 0) + (t.missed || 0);
  const completion = due ? t.completedCount / due : null;

  // Which athletic qualities are present in the logs, and how often each
  // was trained (sessions containing at least one such exercise).
  const logged = loggedExerciseNames(model);
  const present = { power: [], speed: [], engine: [], mobility: [] };
  logged.forEach((name) => qualityOfExercise(name).forEach((q) => present[q].push(name)));
  const sessionsWith = (names) => {
    const set = new Set(names.map((n) => n.toLowerCase()));
    const counted = (t.sessions || []).filter((s) => (s.session?.entries || []).some((e) => set.has(String(e.substitutedName || e.name || "").toLowerCase()))).length;
    return counted || (names.length ? 1 : 0);
  };
  const frequencyScore = (names) => {
    const done = Math.max(1, t.completedCount || sessionsWith(names));
    return round(55 + Math.min(40, (sessionsWith(names) / done) * 60));
  };
  const subsetGains = (names) => {
    const set = new Set(names.map((n) => n.toLowerCase()));
    return {
      gains: gains.filter((p) => set.has(String(p.name).toLowerCase())),
      pbs: pbs.filter((p) => set.has(String(p.name).toLowerCase())).length,
      prog: prog.filter((p) => set.has(String(p.name).toLowerCase())),
    };
  };

  let power = null;
  if (present.power.length) {
    const sub = subsetGains(present.power);
    power = sub.prog.length || sub.pbs
      ? round(55 + Math.min(25, sub.pbs * 6) + Math.min(20, sub.gains.length * 5))
      : frequencyScore(present.power);
  }
  const speed = present.speed.length ? frequencyScore(present.speed) : null;

  const meanGainPct = avg(gains.map((p) => (p.first?.load ? (p.change / p.first.load) * 100 : 0)).filter((v) => v > 0));
  const strength = prog.length
    ? round(55 + Math.min(30, (meanGainPct || 0) * 2) + Math.min(15, pbs.length * 3))
    : null;

  let engine = null;
  if (present.engine.length) {
    const volWeeks = (t.weeklyVolume || []).filter((w) => w.count > 0);
    if (volWeeks.length >= 2) {
      const first = volWeeks[0].volume, last = volWeeks[volWeeks.length - 1].volume;
      const trend = first > 0 ? ((last - first) / first) * 100 : 0;
      engine = round(62 + Math.max(-22, Math.min(28, trend * 0.7)));
    } else {
      engine = frequencyScore(present.engine);
    }
  }

  let mobility = null;
  if (present.mobility.length) {
    const checks = model.recovery?.checkins?.checks || [];
    const energy = avg(checks.map((c) => c.energy).filter((v) => v != null));
    const soreness = avg(checks.map((c) => c.soreness).filter((v) => v != null));
    mobility = energy == null && soreness == null
      ? frequencyScore(present.mobility)
      : round(50 + ((energy ?? 5) - 5) * 6 - ((soreness ?? 5) - 5) * 5);
  }

  const sleep = avg((model.recovery?.sleep || []).map((s) => Number(s.value)).filter((v) => v > 0));
  const resilience = completion == null && sleep == null
    ? null
    : round((completion == null ? 60 : 40 + completion * 50) + (sleep == null ? 0 : Math.max(-10, Math.min(10, (sleep - 7) * 6))));

  const values = { power, speed, strength, engine, mobility, resilience };
  // Only qualities with real supporting data appear at all.
  return ATHLETE_ATTRIBUTES
    .filter((a) => values[a.key] != null)
    .map((a) => ({ ...a, value: values[a.key], exercises: present[a.key] || [] }));
}

export function athleteRatingFor(attributes) {
  const available = (attributes || []).map((a) => a.value).filter((v) => v != null);
  if (available.length < 2) return null;
  return Math.round(avg(available));
}

// Weekly rating proxy for the trend graph: cumulative completion through
// each week, anchored so the final point equals the real rating. This is
// a shape-of-the-block graph, labelled as such, not weekly test data.
export function ratingTrendFor(model, rating) {
  const weeks = model.training?.weeklyVolume || [];
  if (rating == null || weeks.length < 2) return [];
  const plannedPerWeek = Math.max(1, Math.round((model.training.planned || 0) / weeks.length));
  let done = 0, due = 0;
  const raw = weeks.map((w) => {
    done += w.count; due += plannedPerWeek;
    return due ? done / due : 0;
  });
  const last = raw[raw.length - 1] || 1;
  return raw.map((r, i) => ({
    label: `W${i + 1}`,
    value: Math.round(clamp(rating - (last - r) * 30, 30, 100)),
  }));
}

export function headlineWinsFor(model) {
  const wins = [];
  const t = model.training || {};
  const due = (t.completedCount || 0) + (t.missed || 0);
  if (due) wins.push({ big: `${Math.round((t.completedCount / due) * 100)}%`, label: "Consistency" });
  const best = (t.progression || []).filter((p) => p.hasData && p.change > 0).sort((a, b) => b.change - a.change)[0];
  if (best) wins.push({ big: `+${best.change} kg`, label: best.name });
  const m = model.body?.measurements || {};
  if (m.latest?.waist != null && m.prev?.waist != null && m.latest.waist !== m.prev.waist) {
    const d = Math.round((m.latest.waist - m.prev.waist) * 10) / 10;
    wins.push({ big: `${d > 0 ? "+" : ""}${d} cm`, label: "Waist" });
  }
  if (wins.length < 3 && (t.pbs || []).length) wins.push({ big: String(t.pbs.length), label: t.pbs.length === 1 ? "Personal best" : "Personal bests" });
  if (wins.length < 3 && model.nutrition?.totalDays && model.nutrition.loggedCount) {
    wins.push({ big: `${model.nutrition.loggedCount}/${model.nutrition.totalDays}`, label: "Days food logged" });
  }
  if (wins.length < 3 && t.completedCount) wins.push({ big: String(t.completedCount), label: "Sessions done" });
  return wins.slice(0, 3);
}

export function milestonesFor(model) {
  const out = [];
  const t = model.training || {};
  const due = (t.completedCount || 0) + (t.missed || 0);
  if (due && t.completedCount / due >= 0.9) out.push("90%+ consistency");
  if ((t.pbs || []).length) out.push(`${t.pbs.length} personal best${t.pbs.length === 1 ? "" : "s"}`);
  const gains = (t.progression || []).filter((p) => p.hasData && p.change > 0);
  if (gains.length >= 3) out.push("Strength up on 3+ lifts");
  if (model.nutrition?.totalDays && model.nutrition.loggedCount / model.nutrition.totalDays >= 0.8) out.push("Food logged 80%+ of days");
  const sleep = avg((model.recovery?.sleep || []).map((s) => Number(s.value)).filter((v) => v > 0));
  if (sleep != null && sleep >= 7) out.push("Sleep averaging 7h+");
  return out.slice(0, 4);
}

// Next quest only ever focuses on a quality present in the client's work.
// With no rated qualities it builds on an actual win; with nothing logged
// there is no quest to print.
export function nextQuestFor(attributes, rating, model) {
  const available = (attributes || []).filter((a) => a.value != null).sort((a, b) => a.value - b.value);
  if (available.length >= 2 && rating != null) {
    const weakest = available[0];
    return {
      title: `Reach ${Math.min(99, rating + 3)} rating`,
      line: `${weakest.label} is the lowest quality in your program right now (${weakest.value}). That is where the next block focuses.`,
    };
  }
  const t = model?.training || {};
  const best = (t.progression || []).filter((p) => p.hasData && p.change > 0).sort((a, b) => b.change - a.change)[0];
  if (best) return { title: "Keep the momentum", line: `${best.name} is moving (+${best.change} kg this period). The next block builds on it.` };
  if (t.completedCount) return { title: "Keep showing up", line: `${t.completedCount} session${t.completedCount === 1 ? "" : "s"} done this period. Consistency is what the next block builds on.` };
  return null;
}

export function athleteCardFor(model) {
  const attributes = athleteAttributesFor(model);
  const rating = athleteRatingFor(attributes);
  const trend = ratingTrendFor(model, rating);
  const ratingChange = trend.length >= 2 ? trend[trend.length - 1].value - trend[0].value : null;
  return {
    attributes, rating, ratingChange, trend,
    // Graph and rating only render with at least two present qualities.
    showGraph: attributes.length >= 2 && rating != null,
    wins: headlineWinsFor(model),
    milestones: milestonesFor(model),
    nextQuest: nextQuestFor(attributes, rating, model),
  };
}
