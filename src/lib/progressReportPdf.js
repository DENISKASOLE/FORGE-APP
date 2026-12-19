// Progress Report PDF (redesigned Nov 19 2026 - Denis: "the worst report
// ever designed... make it more meaningful to the client, think like an
// executive").
//
// Two pages, written for the client, not the coach:
//   Page 1 "Your month at a glance": headline verdict, a four-pillar
//          scorecard (training, nutrition, sleep, body weight) with a
//          plain status each, biggest wins, the coach's note and the three
//          things to focus on next.
//   Page 2 "The detail": sessions per week, strength changes and personal
//          bests, calories vs target, measurements, goals.
// Sections with no data are left out instead of printing "Not enough
// data" placeholders. Charts are drawn as vector shapes (crisp, no canvas).
// The story itself (headline, statuses, wins, priorities) comes from
// features/progress-report/reportInsights.js.
const rgb = (r, g, b) => ({ type: "RGB", red: r, green: g, blue: b }); // pdf-lib colour shape, library itself loads lazily in the builder
import { REPORT_COLORS } from "../features/progress-report/progressReportModel.js";
import { buildInsights, niceName, shortDate, weeklySessions } from "../features/progress-report/reportInsights.js";

const W = 595.28, H = 841.89, M = 44, CW = W - M * 2;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const C = {
  ink: hex(REPORT_COLORS.ink), ink2: hex("#3D4F4C"), muted: hex("#6E7A77"), faint: hex("#A3ABA8"),
  teal: hex("#0E7C72"), tealDeep: hex("#0A4744"), tealSoft: hex("#E3EFEC"), gold: hex("#F6C76B"), cream: hex("#FFFDF8"), black: hex("#111111"), darkCard: hex("#1A2220"),
  page: hex("#FFFFFF"), card: hex("#F6F2EB"), line: hex("#E7E1D7"), white: rgb(1, 1, 1),
  carbs: hex(REPORT_COLORS.carbs), green: hex("#3A9A68"),
};

const REPL = [[/[→⇒]/g, "->"], [/[←⇐]/g, "<-"], [/×/g, "x"], [/[‘’]/g, "'"], [/[“”]/g, '"'], [/[–—]/g, "-"], [/…/g, "..."], [/•/g, "-"]];
export function safe(str) {
  let s = String(str ?? "");
  for (const [re, r] of REPL) s = s.replace(re, r);
  return Array.from(s).map((ch) => (ch.codePointAt(0) <= 0xff ? ch : "?")).join("");
}

function makeKit(doc, f) {
  let page = null;
  const T = (txt, x, y, { size = 10, font = f.reg, color = C.ink, align = "left", w = 0 } = {}) => {
    const s = safe(txt);
    const tw = font.widthOfTextAtSize(s, size);
    const dx = align === "right" ? w - tw : align === "center" ? (w - tw) / 2 : 0;
    page.drawText(s, { x: x + dx, y, size, font, color });
    return tw;
  };
  const wrap = (txt, size, w, font = f.reg) => {
    const out = []; let line = "";
    for (const word of safe(txt).split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > w && line) { out.push(line); line = word; } else line = test;
    }
    if (line) out.push(line);
    return out;
  };
  const para = (txt, x, y, w, { size = 10, font = f.reg, color = C.ink, lh = 1.45, max = 99 } = {}) => {
    const lines = wrap(txt, size, w, font).slice(0, max);
    lines.forEach((l, i) => page.drawText(l, { x, y: y - i * size * lh, size, font, color }));
    return lines.length * size * lh;
  };
  const rect = (x, y, w, h, color, opts = {}) => page.drawRectangle({ x, y, width: w, height: h, color, ...opts });
  const round = (x, y, w, h, r, color) => {
    // pdf-lib has no rounded rect primitive; build one from an SVG path.
    const p = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    page.drawSvgPath(p, { x, y: y + h, color, borderWidth: 0 });
  };
  const line = (x1, y1, x2, y2, color = C.line, t = 0.75, dash) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color, dashArray: dash });
  const dot = (x, y, r, color) => page.drawCircle({ x, y, size: r, color });
  return {
    newPage() { page = doc.addPage([W, H]); return page; },
    T, wrap, para, rect, round, line, dot, f,
  };
}

function footer(k, model, n, total) {
  const coach = model.trainerName && model.trainerName !== "Coach" ? `Coach ${model.trainerName}` : "your coach";
  k.line(M, 34, W - M, 34, C.line, 0.75);
  k.T(`Forge Performance  ·  Prepared by ${coach}  ·  ${shortDate(model.generatedAt)} ${new Date(`${model.generatedAt}T00:00:00`).getFullYear()}`, M, 20, { size: 8, color: C.muted });
  k.T(`${n} / ${total}`, M, 20, { size: 8, color: C.muted, align: "right", w: CW });
}
function sectionTitle(k, txt, y) {
  k.T(txt.toUpperCase(), M, y, { size: 9, font: k.f.bold, color: C.teal });
  return y - 16;
}

// ---------------- page 1: Athlete Card (Denis, 2026-12-17) ----------------
// Card = rating, change, name, period, coach verdict, 3 headline wins,
// Signed Coach Denis. Attributes are NOT on the card (they duplicated the
// attribute graph); they appear once, below, as bars. No emojis.
function lineChart(k, x, y, w, h, points, { color = C.teal } = {}) {
  const { f } = k;
  if (!points || points.length < 2) return;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(1, max - min);
  const px = (i) => x + (i * w) / (points.length - 1);
  const py = (v) => y + ((v - min) / span) * (h - 24) + 6;
  for (let i = 1; i < points.length; i++) k.line(px(i - 1), py(vals[i - 1]), px(i), py(vals[i]), color, 2.5);
  k.dot(px(0), py(vals[0]), 4, C.muted);
  k.dot(px(points.length - 1), py(vals[vals.length - 1]), 5, color);
  k.T(String(vals[0]), px(0) - 6, py(vals[0]) + 9, { size: 9, font: f.bold, color: C.muted });
  k.T(String(vals[vals.length - 1]), px(points.length - 1) - 14, py(vals[vals.length - 1]) + 10, { size: 10, font: f.bold, color: C.ink });
  points.forEach((pt, i) => { if (pt.label) k.T(pt.label, px(i) - 8, y - 13, { size: 7.5, color: C.muted }); });
}

function pageOne(k, model, ins, notes) {
  const { f } = k;
  const athlete = model.athlete || {};
  k.rect(0, 0, W, H, C.cream);
  let y = H - 52;
  k.T("FORGE  ·  PROGRESS REPORT", M, y, { size: 9, font: f.bold, color: C.teal });
  k.T(ins.period, M, y, { size: 9, color: C.muted, align: "right", w: CW });
  y -= 36;
  k.T(athlete.rating == null ? ((athlete.wins || []).length ? "Your progress, in plain numbers." : "Your progress report.") : athlete.ratingChange > 0 ? "Your rating went up." : athlete.ratingChange < 0 ? "Your athlete profile." : "Your rating held strong.", M, y, { size: 30, font: f.bold, color: C.ink });
  y -= 22;
  k.T(`${model.period.days} days  ·  Coach chooses the period, every number recalculates.`, M, y, { size: 10.5, color: C.muted });
  y -= 18;
  // Period pills, selected state mirrors the builder choice.
  const pills = [["1w", "1 week"], ["2w", "2 weeks"], ["4w", "4 weeks"], ["6w", "6 weeks"], ["8w", "8 weeks"]];
  let px = M;
  pills.forEach(([key, label]) => {
    const w = f.bold.widthOfTextAtSize(label, 9) + 22;
    const on = model.period.key === key;
    k.round(px, y - 22, w, 22, 11, on ? C.black : C.white);
    k.T(label, px, y - 15, { size: 9, font: f.bold, color: on ? C.white : C.muted, align: "center", w });
    px += w + 7;
  });
  if (model.period.key === "custom") k.T("Custom period", px + 2, y - 15, { size: 9, font: f.bold, color: C.teal });
  y -= 40;

  // Athlete card (black, readable, no attribute duplication)
  const cardH = athlete.rating != null ? 326 : (athlete.wins || []).length ? 252 : 196;
  k.round(M, y - cardH, CW, cardH, 18, C.black);
  const cx = M + 24, cw = CW - 48;
  let cy = y - 34;
  if (athlete.rating != null) {
    k.T(String(athlete.rating), cx, cy - 44, { size: 64, font: f.bold, color: C.white });
    k.T(`ATHLETE RATING  ·  ${model.period.days} DAYS`, cx, cy - 64, { size: 9, font: f.bold, color: hex("#5EEAD4") });
    if (athlete.ratingChange != null) {
      const label = `${athlete.ratingChange >= 0 ? "+" : ""}${athlete.ratingChange} this period`;
      const w = f.bold.widthOfTextAtSize(label, 9) + 20;
      k.round(cx + cw - w, cy - 26, w, 22, 11, hex("#12312D"));
      k.T(label, cx + cw - w, cy - 19, { size: 9, font: f.bold, color: hex("#5EEAD4"), align: "center", w });
    }
    cy -= 96;
  } else {
    // Fewer than two rated qualities: no rating, no graph. The card leads
    // with the client, the coach verdict and their actual wins.
    cy -= 22;
  }
  k.T(niceName(model.client.name), cx, cy, { size: 24, font: f.bold, color: C.white });
  cy -= 18;
  k.T(`${model.period.days}-day progress profile`, cx, cy, { size: 10.5, color: hex("#A8A29E") });
  cy -= 24;
  k.line(cx, cy + 8, cx + cw, cy + 8, hex("#2B3532"), 0.75);
  k.T("COACH VERDICT", cx, cy - 6, { size: 8.5, font: f.bold, color: hex("#5EEAD4") });
  const verdict = (notes.summary || "").trim() || ins.headline;
  const vh = k.para(verdict, cx, cy - 24, cw, { size: 14, font: f.bold, color: C.white, max: 2, lh: 1.3 });
  cy -= 24 + vh + 8;
  const wins = (athlete.wins || []).slice(0, 3);
  if (wins.length) {
    const gap = 10, ww = (cw - gap * (wins.length - 1)) / wins.length, wh = 52;
    wins.forEach((win, i) => {
      const x = cx + i * (ww + gap);
      k.round(x, cy - wh, ww, wh, 12, C.darkCard);
      k.T(win.big, x + 12, cy - 24, { size: 16, font: f.bold, color: C.white });
      k.para(win.label, x + 12, cy - 38, ww - 24, { size: 8.5, color: hex("#A8A29E"), max: 1 });
    });
    cy -= wh + 16;
  }
  k.T("Signed", cx, cy, { size: 10, color: hex("#A8A29E") });
  const coach = model.trainerName && model.trainerName !== "Coach" ? `Coach ${model.trainerName}` : "Coach Denis";
  k.T(coach, cx, cy, { size: 11, font: f.bold, color: C.white, align: "right", w: cw });
  y -= cardH + 28;

  // Rating trend
  if ((athlete.trend || []).length >= 2) {
    y = sectionTitle(k, "Rating trend", y);
    lineChart(k, M + 8, y - 64, CW - 24, 58, athlete.trend);
    y -= 88;
    k.T(`Rating ${athlete.trend[0].value} to ${athlete.trend[athlete.trend.length - 1].value} across this period.`, M, y, { size: 9, color: C.muted });
    y -= 24;
  }

  // Attribute graph, once - only the qualities in this client's program
  // and logs. A quality they do not train is not mentioned at all.
  const presentAttrs = (athlete.attributes || []).filter((a) => a.value != null);
  if (athlete.showGraph && presentAttrs.length >= 2) {
    y = sectionTitle(k, "Attribute graph", y);
    presentAttrs.forEach((a) => {
      k.T(a.label.toUpperCase(), M, y, { size: 9, font: f.bold, color: C.ink2 });
      const bx = M + 104, bw = CW - 104 - 44;
      k.round(bx, y - 3, bw, 8, 4, C.line);
      k.round(bx, y - 3, Math.max(8, (bw * a.value) / 100), 8, 4, C.teal);
      k.T(String(a.value), bx + bw + 8, y, { size: 9, font: f.bold, color: C.ink });
      y -= 20;
    });
    k.T("Scores come from the work in your program this period, nothing else.", M, y, { size: 8, color: C.muted });
  }
}

// ---------------- page 2 ----------------
function barChart(k, x, y, w, h, bars, { color, target, labelFmt = (v) => String(v), maxV } = {}) {
  const { f } = k;
  const top = Math.max(maxV || 0, target || 0, ...bars.map((b) => b.v), 1) * 1.12;
  const bw = Math.min(46, (w / bars.length) * 0.62), step = w / bars.length;
  k.line(x, y, x + w, y, C.line, 0.75);
  bars.forEach((b, i) => {
    const bh = (b.v / top) * h, bx = x + i * step + (step - bw) / 2;
    if (b.ghost) k.round(bx, y, bw, (b.ghost / top) * h, 4, C.line);
    if (bh > 0) k.round(bx, y, bw, Math.max(bh, 3), 4, b.color || color);
    if (b.v > 0 || b.ghost) k.T(labelFmt(b.v), bx - 10, y + Math.max(bh, b.ghost ? (b.ghost / top) * h : 0) + 4, { size: 7.5, font: f.bold, color: C.ink2, align: "center", w: bw + 20 });
    k.T(b.label, bx - 14, y - 12, { size: 7.5, color: C.muted, align: "center", w: bw + 28 });
  });
  if (target) {
    const ty = y + (target / top) * h;
    k.line(x, ty, x + w, ty, C.ink2, 0.8, [3, 3]);
    k.T(`Target ${Math.round(target).toLocaleString("en-GB")}`, x, ty + 4, { size: 7.5, color: C.ink2, align: "right", w });
  }
}

function pageTwo(k, model, notes) {
  const { f } = k;
  k.T("The detail", M, H - 64, { size: 22, font: f.bold, color: C.ink });
  k.T(`${niceName(model.client.name)}  ·  ${shortDate(model.period.from)} - ${shortDate(model.period.to)}`, M, H - 82, { size: 10, color: C.muted });
  let y = H - 116;

  // Headline stats, milestones, next quest (Athlete Card detail)
  const athlete = model.athlete || {};
  const due = (model.training.completedCount || 0) + (model.training.missed || 0);
  const stats = [];
  if (due || model.training.completedCount) stats.push(["Workouts", due ? `${model.training.completedCount}/${due}` : String(model.training.completedCount || 0), due ? `${Math.round((model.training.completedCount / due) * 100)}% consistency` : "sessions done"]);
  if (model.nutrition.loggedCount) stats.push(["Food logged", `${model.nutrition.loggedCount}/${model.nutrition.totalDays}`, "days"]);
  if ((model.training.pbs || []).length) stats.push(["Personal bests", String(model.training.pbs.length), "this period"]);
  if (model.training.totalVolume) stats.push(["Volume", `${Math.round(model.training.totalVolume).toLocaleString("en-GB")} kg`, "total lifted"]);
  if (stats.length) y = sectionTitle(k, "Headline stats", y);
  const sgap = 10, sw = (CW - sgap) / 2, sh = 64;
  stats.forEach((s, i) => {
    const x = M + (i % 2) * (sw + sgap), top = y - Math.floor(i / 2) * (sh + sgap);
    k.round(x, top - sh, sw, sh, 10, C.card);
    k.T(s[0], x + 14, top - 18, { size: 9, font: f.bold, color: C.muted });
    k.T(s[1], x + 14, top - 42, { size: 19, font: f.bold, color: C.ink });
    k.T(s[2], x + 14, top - 56, { size: 8.5, color: C.teal });
  });
  if (stats.length) y -= Math.ceil(stats.length / 2) * sh + (Math.ceil(stats.length / 2) - 1) * sgap + 24;
  if ((athlete.milestones || []).length) {
    y = sectionTitle(k, "Milestones earned", y);
    let mx = M;
    athlete.milestones.forEach((ms) => {
      const w = f.bold.widthOfTextAtSize(ms, 9) + 20;
      if (mx + w > W - M) { mx = M; y -= 28; }
      k.round(mx, y - 20, w, 20, 10, C.tealSoft);
      k.T(ms, mx, y - 13, { size: 9, font: f.bold, color: C.tealDeep, align: "center", w });
      mx += w + 8;
    });
    y -= 42;
  }
  if (athlete.nextQuest) {
    k.round(M, y - 74, CW, 74, 14, C.black);
    k.T("NEXT QUEST", M + 18, y - 20, { size: 8.5, font: f.bold, color: hex("#5EEAD4") });
    k.T(athlete.nextQuest.title, M + 18, y - 42, { size: 17, font: f.bold, color: C.white });
    k.para(athlete.nextQuest.line, M + 18, y - 58, CW - 36, { size: 9.5, color: hex("#D6D3CD"), max: 1 });
    y -= 98;
  }
  const prios = (notes.prios || []).map((s) => (s || "").trim()).filter(Boolean);
  if (prios.length && y > 180) {
    y = sectionTitle(k, "Coach focus for the next block", y);
    prios.forEach((prio, i) => { k.T(`${i + 1}. ${prio}`, M, y, { size: 10.5, font: f.bold, color: C.ink }); y -= 18; });
    y -= 10;
  }
  const weightPts = model.body.weightRoll?.length >= 2 ? model.body.weightRoll : model.body.weight;
  if ((weightPts || []).length >= 2 && y > 300) {
    y = sectionTitle(k, "Body trend - weekly average weight", y);
    lineChart(k, M + 8, y - 72, CW - 24, 66, weightPts.map((p) => ({ value: Math.round(p.value * 10) / 10 })), { color: C.ink });
    y -= 98;
  }

  // Training
  const t = model.training;
  const wk = weeklySessions(model);
  const perWeek = Math.max(1, Math.round((t.planned || 0) / Math.max(1, wk.length || Math.round(model.period.days / 7))));
  if (t.planned && y > 260) {
    y = sectionTitle(k, "Training - sessions per week", y);
    barChart(k, M, y - 96, CW, 80, wk.map((w) => ({ label: `w/c ${shortDate(w.start)}`, v: w.done, ghost: perWeek, color: w.done >= perWeek ? C.green : C.teal })), { maxV: perWeek, labelFmt: (v) => `${v} / ${perWeek}` });
    k.T(`Grey = planned (${perWeek} a week)   Teal = done   Green = full week`, M, y - 124, { size: 7.5, color: C.muted });
    y -= 146;

    const prog = (t.progression || []).filter((p) => p.hasData && p.change !== 0).sort((a, b) => b.change - a.change).slice(0, 6);
    const pbs = t.pbs || [];
    if (prog.length || pbs.length) {
      y = sectionTitle(k, "Strength", y);
      const colX = [M, M + 250, M + 340, M + 430];
      ["Exercise", "Start", "Now", "Change"].forEach((h, i) => k.T(h, colX[i], y, { size: 8, font: f.bold, color: C.muted }));
      y -= 8; k.line(M, y, W - M, y); y -= 14;
      prog.forEach((p) => {
        k.T(niceName(p.name), colX[0], y, { size: 9.5, color: C.ink });
        k.T(`${p.first.load} kg x ${p.first.reps}`, colX[1], y, { size: 9.5, color: C.ink2 });
        k.T(`${p.last.load} kg x ${p.last.reps}`, colX[2], y, { size: 9.5, color: C.ink2 });
        k.T(`${p.change > 0 ? "+" : ""}${p.change} kg`, colX[3], y, { size: 9.5, font: f.bold, color: p.change > 0 ? C.green : hex("#C2412D") });
        y -= 17;
      });
      if (pbs.length) {
        y -= 4;
        k.T(`Personal bests (${pbs.length})`, M, y, { size: 9, font: f.bold, color: C.ink2 }); y -= 15;
        pbs.slice(0, 6).forEach((pb) => { k.dot(M + 3, y + 3, 2, C.gold); k.T(`${niceName(pb.name)}  -  ${pb.detail}  (${shortDate(pb.date)})`, M + 12, y, { size: 9, color: C.ink }); y -= 14; });
      }
      y -= 16;
    }
  }

  // Nutrition
  const n = model.nutrition;
  const logged = (n.days || []).filter((d) => d.has);
  if (logged.length && y > 240) {
    const target = logged.map((d) => d.target?.kcal).filter(Boolean)[0] || 0;
    y = sectionTitle(k, "Nutrition - calories on the days you logged", y);
    const bars = logged.slice(-14).map((d) => {
      const v = Math.round(d.totals.kcal || 0);
      const within = target && Math.abs(v - target) <= target * 0.1;
      return { label: shortDate(d.date), v, color: within ? C.green : C.carbs };
    });
    barChart(k, M, y - 96, CW, 76, bars, { target, labelFmt: (v) => v.toLocaleString("en-GB") });
    y -= 120;
    const avgK = Math.round(logged.reduce((s, d) => s + (d.totals.kcal || 0), 0) / logged.length);
    const avgP = Math.round(logged.reduce((s, d) => s + (d.totals.protein || 0), 0) / logged.length);
    const tP = logged.map((d) => d.target?.protein).filter(Boolean)[0];
    k.T(`Average ${avgK.toLocaleString("en-GB")} kcal${target ? ` (target ${Math.round(target).toLocaleString("en-GB")})` : ""}   ·   protein ${avgP} g a day${tP ? ` (target ${Math.round(tP)} g)` : ""}   ·   green = within 10% of target`, M, y, { size: 8, color: C.muted });
    y -= 30;
  }

  // Measurements
  const m = model.body.measurements || {};
  const latest = m.latest, prev = m.prev;
  const fields = latest ? Object.keys(latest).filter((key) => !["id", "date", "weight"].includes(key) && !isNaN(parseFloat(latest[key]))) : [];
  if (fields.length && y > 160) {
    y = sectionTitle(k, "Measurements", y);
    fields.slice(0, 8).forEach((key, i) => {
      const x = M + (i % 4) * (CW / 4), yy = y - Math.floor(i / 4) * 42;
      k.T(niceName(key.replace(/([A-Z])/g, " $1")), x, yy, { size: 8, color: C.muted });
      k.T(`${latest[key]} cm`, x, yy - 15, { size: 13, font: f.bold, color: C.ink });
      if (prev?.[key] != null) { const d = latest[key] - prev[key]; k.T(`${d > 0 ? "+" : ""}${d.toFixed(1)}`, x + 62, yy - 15, { size: 9, font: f.bold, color: d < 0 ? C.green : C.muted }); }
    });
    y -= Math.ceil(Math.min(fields.length, 8) / 4) * 42 + 14;
  }

  // Goals + reflection
  const goals = (notes.goals || []).filter((g) => g[0] || g[1]);
  if (goals.length && y > 120) {
    y = sectionTitle(k, "Goals", y);
    goals.forEach((g) => { k.T(g[0] || "-", M, y, { size: 10, font: f.bold, color: C.ink }); k.T(g[1] || "", M + 200, y, { size: 10, color: C.ink2 }); y -= 17; });
    y -= 12;
  }
  if (notes.reflOn && notes.refl?.trim() && y > 100) {
    y = sectionTitle(k, "In your words", y);
    k.para(`"${notes.refl.trim()}"`, M, y, CW, { size: 10.5, font: f.ital, color: C.ink2, max: 4 });
  }
}

function hasDetail(model, notes) {
  return model.training.planned || model.training.completedCount || (model.nutrition.days || []).some((d) => d.has) || model.body.measurements?.latest || (notes.goals || []).some((g) => g[0] || g[1]) || (model.athlete?.milestones || []).length || model.athlete?.nextQuest;
}

export async function buildProgressReportPDF(model, notes = {}) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(`${model.client.name} - progress report`);
  const f = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    ital: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  const k = makeKit(doc, f);
  const ins = buildInsights(model, notes);
  const total = hasDetail(model, notes) ? 2 : 1;
  k.newPage(); pageOne(k, model, ins, notes); footer(k, model, 1, total);
  if (total === 2) { k.newPage(); pageTwo(k, model, notes); footer(k, model, 2, total); }
  const bytes = await doc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
