// Program PDF the coach sends the client (Denis, 2026-12-17):
// well designed, on-device pdf-lib, zero Supabase storage/egress.
// No emojis, no em dashes. Only what is in the program is printed:
// video links appear only when the exercise actually has one.
const rgb = (r, g, b) => ({ type: "RGB", red: r, green: g, blue: b }); // pdf-lib colour shape, library itself loads lazily in the builder
import { safe } from "./progressReportPdf.js";
import { DOW_LABEL, weekDayMap } from "./programModel.js";
import { fmtExerciseSummary } from "./trainingLogs.js";

const W = 595.28, H = 841.89, M = 44, CW = W - M * 2;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const C = { ink: hex("#152321"), muted: hex("#6E7A77"), teal: hex("#0E7C72"), line: hex("#E7E1D7"), cream: hex("#F7F3EA") };

// Pure model, tested separately from rendering.
export function programPdfModel(client, program) {
  const weeks = (program?.weeks || []).map((week) => {
    const map = weekDayMap(week);
    const days = [];
    for (let dow = 1; dow <= 7; dow++) {
      const wo = map[dow];
      if (!wo) { days.push({ dow, label: DOW_LABEL[dow - 1], rest: true, note: week.restDays?.[dow] || "" }); continue; }
      days.push({
        dow, label: DOW_LABEL[dow - 1], rest: false, name: wo.name, note: wo.note || "",
        sections: (wo.blocks || []).filter((b) => (b.exercises || []).some((e) => e.name?.trim())).map((b) => ({
          title: b.name || (b.type === "circuit" ? "Circuit" : b.type === "superset" ? "Superset" : "Main"),
          rounds: b.type === "circuit" && b.rounds > 1 ? b.rounds : null,
          exercises: b.exercises.filter((e) => e.name?.trim()).map((e) => ({
            name: e.name.trim(),
            prescription: fmtExerciseSummary(e),
            cue: (e.note || "").trim(),
            videoUrl: (e.videoUrl || "").trim(),
          })),
        })),
      });
    }
    return { weekNum: week.weekNum, label: week.label || "", focus: week.focus || "", targetRpe: week.targetRpe || "", days };
  });
  const trainingDays = weeks[0] ? weeks[0].days.filter((d) => !d.rest).length : 0;
  return {
    clientName: client?.name || "Client",
    programName: program?.name || "Program",
    goal: program?.goal || "",
    weeksCount: weeks.length,
    trainingDays,
    weeks,
    progression: weeks.map((w) => ({ week: w.weekNum, label: w.label, focus: w.focus, rpe: w.targetRpe })),
  };
}

export async function buildProgramPDF(client, program) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const model = programPdfModel(client, program);
  const doc = await PDFDocument.create();
  doc.setTitle(`${model.clientName} - ${model.programName}`);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([W, H]);
  let pageNum = 1;
  const footer = () => {
    page.drawText(safe(`Forge Performance  ·  Signed Coach Denis`), { x: M, y: 34, size: 8.5, font: reg, color: C.muted });
    const n = String(pageNum);
    page.drawText(n, { x: W - M - reg.widthOfTextAtSize(n, 8.5), y: 34, size: 8.5, font: reg, color: C.muted });
  };
  let y = H - 56;
  const ensure = (need) => { if (y - need < 56) { footer(); page = doc.addPage([W, H]); pageNum += 1; y = H - 56; } };
  const T = (txt, x, yy, { size = 10, font = reg, color = C.ink } = {}) => page.drawText(safe(txt), { x, y: yy, size, font, color });
  const wrap = (txt, size, w, font = reg) => {
    const out = []; let line = "";
    for (const word of safe(txt).split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > w && line) { out.push(line); line = word; } else line = test;
    }
    if (line) out.push(line);
    return out;
  };
  const para = (txt, { size = 10, font = reg, color = C.ink, x = M, w = CW, gap = 14 } = {}) => {
    for (const l of wrap(txt, size, w, font)) { ensure(gap); T(l, x, y, { size, font, color }); y -= gap; }
  };
  const rule = () => { ensure(16); page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.75, color: C.line }); y -= 16; };

  // Cover header on cream band
  page.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: C.cream });
  T("FORGE PERFORMANCE  ·  BY COACH DENIS", M, y, { size: 9, font: bold, color: C.teal }); y -= 34;
  para(`${model.clientName.split(/\s+/)[0]}, your program.`, { size: 30, font: bold, gap: 34 });
  para([model.programName, model.goal, `${model.weeksCount} weeks`, model.trainingDays ? `${model.trainingDays} days a week` : ""].filter(Boolean).join("  ·  "), { size: 11, color: C.muted, gap: 16 });
  y = H - 176;
  para("Every session follows the Forge Method: Prepare, Primer, Power, Strength, Athletic Circuit, Finisher. Lift heavy, move athletic, leave the gym better than you came in.", { size: 10.5, color: C.muted, gap: 15 });
  y -= 6; rule();

  for (const week of model.weeks) {
    ensure(40);
    T(`Week ${week.weekNum}${week.label ? `  ·  ${week.label}` : ""}`, M, y, { size: 16, font: bold }); y -= 18;
    if (week.focus || week.targetRpe) para([week.focus, week.targetRpe ? `Target RPE ${week.targetRpe}` : ""].filter(Boolean).join("  ·  "), { size: 10, color: C.muted, gap: 14 });
    y -= 4;
    for (const day of week.days) {
      if (day.rest) {
        ensure(20);
        T(day.label, M, y, { size: 10, font: bold, color: C.muted });
        T(day.note ? `Rest. ${day.note}` : "Rest day. Recovery is part of the program.", M + 52, y, { size: 10, color: C.muted });
        y -= 20;
        continue;
      }
      ensure(34);
      page.drawLine({ start: { x: M, y: y + 12 }, end: { x: W - M, y: y + 12 }, thickness: 1.4, color: C.ink });
      T(`${day.label}  ·  ${day.name}`, M, y - 6, { size: 13, font: bold }); y -= 26;
      if (day.note) para(day.note, { size: 10, color: C.muted, gap: 14 });
      for (const section of day.sections) {
        ensure(24);
        T(section.title.toUpperCase() + (section.rounds ? `  ·  ${section.rounds} ROUNDS` : ""), M, y, { size: 8.5, font: bold, color: C.teal }); y -= 16;
        for (const e of section.exercises) {
          ensure(28);
          const presW = bold.widthOfTextAtSize(safe(e.prescription), 10);
          para(e.name, { size: 11, font: bold, w: CW - presW - 16, gap: 14 });
          T(e.prescription, W - M - presW, y + 14, { size: 10, font: bold, color: C.teal });
          if (e.cue) para(e.cue, { size: 9.5, color: C.muted, x: M + 10, w: CW - 10, gap: 13 });
          if (e.videoUrl) para(`Video: ${e.videoUrl}`, { size: 8.5, color: C.teal, x: M + 10, w: CW - 10, gap: 12 });
          y -= 4;
        }
        y -= 4;
      }
      y -= 8;
    }
    y -= 10;
  }

  // Progression table
  ensure(60);
  T("Your 8 weeks", M, y, { size: 16, font: bold }); y -= 22;
  for (const row of model.progression) {
    ensure(20);
    T(`Week ${row.week}`, M, y, { size: 10, font: bold });
    T(row.label || "", M + 64, y, { size: 10, font: bold, color: C.teal });
    para([row.focus, row.rpe ? `RPE ${row.rpe}` : ""].filter(Boolean).join("  ·  "), { size: 9.5, color: C.muted, x: M + 150, w: CW - 150, gap: 13 });
    y -= 6;
  }
  y -= 8; rule();
  para("Questions on any exercise, message Coach Denis before you guess. Train hard, recover harder.", { size: 10.5, gap: 15 });
  y -= 10;
  T("Signed", M, y, { size: 10, color: C.muted });
  T("Coach Denis", W - M - bold.widthOfTextAtSize("Coach Denis", 12), y, { size: 12, font: bold });
  footer();
  const bytes = await doc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
