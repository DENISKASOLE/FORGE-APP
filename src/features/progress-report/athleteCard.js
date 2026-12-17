// Athlete Card derivation for the coach Progress Report (Denis, 2026-12-17).
//
// HONEST MAPPING - Forge does not track jump height, sprint times or
// mobility tests, so no attribute below pretends to measure them directly.
// Each score is a documented proxy from data Forge actually holds, and is
// null ("No data yet" in the report) when that data is absent. Nothing is
// invented for a client with no logs.
//   Power      - personal bests + positive top-set gains in the period
//   Speed      - session completion rate (showing up at planned pace)
//   Strength   - mean top-set load change across progressed exercises + PBs
//   Engine     - weekly training-volume trend (last vs first week) + logging
//   Mobility   - check-in energy/soreness balance when numeric answers exist
//   Resilience - consistency + sleep average when tracked, else consistency
// Rating is the mean of the available attributes only; with fewer than two
// available attributes the rating is null rather than a made-up number.
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const round = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(clamp(v)));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export const ATHLETE_ATTRIBUTES = [
  { key: "power", label: "Power", basis: "Personal bests and top-set gains" },
  { key: "speed", label: "Speed", basis: "Sessions completed at planned pace" },
  { key: "strength", label: "Strength", basis: "Top-set load progression" },
  { key: "engine", label: "Engine", basis: "Weekly volume trend and food logging" },
  { key: "mobility", label: "Mobility", basis: "Check-in energy and soreness balance" },
  { key: "resilience", label: "Resilience", basis: "Consistency and sleep" },
];

export function athleteAttributesFor(model) {
  const t = model.training || {};
  const prog = (t.progression || []).filter((p) => p.hasData);
  const gains = prog.filter((p) => p.change > 0);
  const pbs = (t.pbs || []).length;
  const due = (t.completedCount || 0) + (t.missed || 0);
  const completion = due ? t.completedCount / due : null;

  const power = prog.length || pbs
    ? round(55 + Math.min(25, pbs * 6) + Math.min(20, gains.length * 5))
    : null;
  const speed = completion == null ? null : round(40 + completion * 60);
  const meanGainPct = avg(gains.map((p) => (p.first?.load ? (p.change / p.first.load) * 100 : 0)).filter((v) => v > 0));
  const strength = prog.length
    ? round(55 + Math.min(30, (meanGainPct || 0) * 2) + Math.min(15, pbs * 3))
    : null;

  const weeks = t.weeklyVolume || [];
  const volWeeks = weeks.filter((w) => w.count > 0);
  let engine = null;
  if (volWeeks.length >= 2) {
    const first = volWeeks[0].volume, last = volWeeks[volWeeks.length - 1].volume;
    const trend = first > 0 ? ((last - first) / first) * 100 : 0;
    engine = round(62 + Math.max(-22, Math.min(28, trend * 0.7)));
  } else if (model.nutrition?.totalDays && model.nutrition.loggedCount) {
    engine = round(45 + (model.nutrition.loggedCount / model.nutrition.totalDays) * 45);
  }

  const checks = model.recovery?.checkins?.checks || [];
  const energy = avg(checks.map((c) => c.energy).filter((v) => v != null));
  const soreness = avg(checks.map((c) => c.soreness).filter((v) => v != null));
  const mobility = energy == null && soreness == null
    ? null
    : round(50 + ((energy ?? 5) - 5) * 6 - ((soreness ?? 5) - 5) * 5);

  const sleep = avg((model.recovery?.sleep || []).map((s) => Number(s.value)).filter((v) => v > 0));
  const resilience = completion == null && sleep == null
    ? null
    : round((completion == null ? 60 : 40 + completion * 50) + (sleep == null ? 0 : Math.max(-10, Math.min(10, (sleep - 7) * 6))));

  const values = { power, speed, strength, engine, mobility, resilience };
  return ATHLETE_ATTRIBUTES.map((a) => ({ ...a, value: values[a.key] }));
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

export function nextQuestFor(attributes, rating) {
  const available = (attributes || []).filter((a) => a.value != null).sort((a, b) => a.value - b.value);
  if (!available.length || rating == null) return { title: "Build the baseline", line: "Log sessions, food and check-ins so the next report can rate every quality." };
  const weakest = available[0];
  return {
    title: `Reach ${Math.min(99, rating + 3)} rating`,
    line: `${weakest.label} is the lowest quality right now (${weakest.value}). That is where the next block focuses.`,
  };
}

export function athleteCardFor(model) {
  const attributes = athleteAttributesFor(model);
  const rating = athleteRatingFor(attributes);
  const trend = ratingTrendFor(model, rating);
  const ratingChange = trend.length >= 2 ? trend[trend.length - 1].value - trend[0].value : null;
  return {
    attributes, rating, ratingChange, trend,
    wins: headlineWinsFor(model),
    milestones: milestonesFor(model),
    nextQuest: nextQuestFor(attributes, rating),
  };
}
