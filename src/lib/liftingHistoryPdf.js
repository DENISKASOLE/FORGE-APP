// Lifting-history PDF, generated on the client's device (pdf-lib, no
// Supabase storage/egress). Every day in the chosen period is listed.
const rgb = (r, g, b) => ({ type: "RGB", red: r, green: g, blue: b }); // pdf-lib colour shape, library itself loads lazily in the builder
import { safe } from "./progressReportPdf.js";

const W = 595.28, H = 841.89, M = 44, CW = W - M * 2;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const C = { ink: hex("#152321"), muted: hex("#6E7A77"), teal: hex("#0E7C72"), red: hex("#C2412D"), line: hex("#E7E1D7"), card: hex("#F6F2EB"), white: rgb(1, 1, 1) };
const STATE_LABEL = { done: "Done", missed: "Missed session", rest: "Rest day", scheduled: "Scheduled", in_progress: "In progress", none: "No session scheduled" };
const STATE_COLOR = { done: C.teal, missed: C.red, rest: C.muted, scheduled: C.muted, in_progress: C.teal, none: C.muted };

function dayLabel(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export async function buildLiftingHistoryPDF(history) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(`${history.clientName} - lifting history`);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([W, H]);
  let y = H - 56;
  const ensure = (need) => { if (y - need < 48) { page = doc.addPage([W, H]); y = H - 56; } };
  const T = (txt, x, yy, { size = 10, font = reg, color = C.ink } = {}) => page.drawText(safe(txt), { x, y: yy, size, font, color });
  const wrap = (txt, size, w, font = reg) => {
    const out = []; let line = "";
    for (const word of safe(txt).split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > w && line) { out.push(line); line = word; } else line = test;
    }
    if (line) out.push(line);
    return out;
  };

  T("FORGE PERFORMANCE", M, y, { size: 9, font: bold, color: C.teal }); y -= 30;
  T("Lifting history", M, y, { size: 28, font: bold }); y -= 24;
  T(`${history.clientName}  ·  ${history.label}  ·  ${dayLabel(history.from)} - ${dayLabel(history.to)}`, M, y, { size: 11, color: C.muted }); y -= 20;
  const c = history.counts;
  T(`${c.done} done  ·  ${c.missed} missed  ·  ${c.rest} rest days`, M, y, { size: 11, font: bold, color: C.teal }); y -= 16;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.75, color: C.line }); y -= 24;

  for (const day of history.days) {
    const exLines = day.sessions.flatMap((s) => s.exercises.map((e) => `${e.name}: ${e.sets.join(", ")}`));
    ensure(44 + exLines.length * 14);
    T(dayLabel(day.date), M, y, { size: 12, font: bold });
    const label = STATE_LABEL[day.state] || day.state;
    const lw = bold.widthOfTextAtSize(label, 9);
    T(label, W - M - lw, y, { size: 9, font: bold, color: STATE_COLOR[day.state] || C.muted });
    y -= 16;
    if (day.state === "done") {
      day.sessions.forEach((s) => {
        T(`${s.name}${s.volume ? `  ·  ${s.volume.toLocaleString("en-GB")} kg volume` : ""}`, M + 10, y, { size: 10, font: bold, color: C.teal }); y -= 15;
        s.exercises.forEach((e) => {
          wrap(`${e.name}: ${e.sets.join(", ")}`, 9.5, CW - 20).forEach((l) => { ensure(14); T(l, M + 10, y, { size: 9.5 }); y -= 14; });
        });
      });
    } else if (day.state === "missed") {
      T(`${day.title} was scheduled and not completed.`, M + 10, y, { size: 10, color: C.red }); y -= 15;
    } else if (day.state === "rest") {
      T(day.note ? `Rest day - ${day.note}` : "Rest day. Recovery is part of the program.", M + 10, y, { size: 10, color: C.muted }); y -= 15;
    } else if (day.state === "scheduled") {
      T(`${day.title} is scheduled.`, M + 10, y, { size: 10, color: C.muted }); y -= 15;
    } else if (day.state === "in_progress") {
      T(`${day.title} started, not finished yet.`, M + 10, y, { size: 10, color: C.teal }); y -= 15;
    } else {
      T("No session was scheduled this day.", M + 10, y, { size: 10, color: C.muted }); y -= 15;
    }
    y -= 8;
    ensure(12);
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: C.line }); y -= 18;
  }
  const bytes = await doc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
