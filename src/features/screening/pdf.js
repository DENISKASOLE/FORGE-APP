const rgb = (r, g, b) => ({ type: "RGB", red: r, green: g, blue: b }); // pdf-lib colour shape, library itself loads lazily in the builder
import { SCREENING_QUESTIONS, CLEARANCE_ADVISORY, CONSENT_ITEMS } from "./screeningText.js";

// Signed PAR-Q copy (Denis, 2026-12-16): a serious black-and-white
// document. Forge header with ink F tile, client/signed tiles, the 7
// questions with bold YES/NO, acknowledgments in black outlined
// boxes with black ticks, signature and date.
const PAGE = { width: 595.28, height: 841.89, margin: 50 }; // A4, points
const INK = rgb(0.09, 0.11, 0.11);
const GREY = rgb(0.42, 0.45, 0.44);
const TILE = rgb(0.96, 0.95, 0.93);
const HAIRLINE = rgb(0.88, 0.87, 0.84);
const WHITE = rgb(1, 1, 1);

function formatDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || "");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export async function buildScreeningPdf({ signedName, signaturePngBytes, screeningVersion, signedAt, answers, needsClearance, consents }) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { width, height, margin } = PAGE;
  const maxWidth = width - margin * 2;
  let page = pdfDoc.addPage([width, height]);
  let y = height - margin;

  function ensureSpace(needed) {
    if (y - needed < margin) { page = pdfDoc.addPage([width, height]); y = height - margin; }
  }
  function wrap(text, f, size, limit) {
    const lines = [];
    let line = "";
    for (const w of String(text ?? "").split(" ")) {
      const test = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(test, size) > limit && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }
  // Black tick drawn as two strokes (Helvetica has no check glyph).
  function drawTick(x, baseline, scale = 1) {
    page.drawLine({ start: { x, y: baseline + 3 * scale }, end: { x: x + 3.5 * scale, y: baseline }, thickness: 1.4 * scale, color: INK });
    page.drawLine({ start: { x: x + 3.5 * scale, y: baseline }, end: { x: x + 9 * scale, y: baseline + 7 * scale }, thickness: 1.4 * scale, color: INK });
  }

  // Header: ink F tile, name, subtitle, outlined SIGNED badge.
  const tile = 44;
  page.drawRectangle({ x: margin, y: y - tile, width: tile, height: tile, color: INK });
  page.drawText("F", { x: margin + 15, y: y - 31, size: 22, font: boldFont, color: WHITE });
  page.drawText("Forge Performance", { x: margin + tile + 12, y: y - 18, size: 15, font: boldFont, color: INK });
  page.drawText("Health Readiness Screening · PAR-Q", { x: margin + tile + 12, y: y - 34, size: 10, font, color: GREY });
  const badgeW = 86;
  page.drawRectangle({ x: width - margin - badgeW, y: y - 30, width: badgeW, height: 22, borderColor: INK, borderWidth: 1 });
  page.drawText("SIGNED", { x: width - margin - badgeW + 10, y: y - 23, size: 10, font: boldFont, color: INK });
  drawTick(width - margin - 24, y - 24, 0.9);
  y -= tile + 18;

  // Client / signed tiles.
  const gap = 10;
  const tileW = (maxWidth - gap) / 2;
  const tileH = 48;
  [["CLIENT", signedName || ""], ["SIGNED", formatDate(signedAt)]].forEach(([label, value], i) => {
    const x = margin + i * (tileW + gap);
    page.drawRectangle({ x, y: y - tileH, width: tileW, height: tileH, color: TILE });
    page.drawText(label, { x: x + 12, y: y - 18, size: 8.5, font: boldFont, color: GREY });
    page.drawText(String(value), { x: x + 12, y: y - 36, size: 12, font: boldFont, color: INK });
  });
  y -= tileH + 22;

  // Health questions with bold answers on the right.
  page.drawText("Health questions", { x: margin, y, size: 13, font: boldFont, color: INK });
  y -= 8;
  SCREENING_QUESTIONS.forEach((q, i) => {
    const answer = answers?.[q.key] === "yes" ? "YES" : answers?.[q.key] === "no" ? "NO" : "—";
    const lines = wrap(`${i + 1}. ${q.text}`, font, 10, maxWidth - 52);
    ensureSpace(lines.length * 14 + 16);
    lines.forEach((l, li) => {
      y -= 14;
      page.drawText(l, { x: margin, y, size: 10, font, color: INK });
      if (li === 0) {
        const aw = boldFont.widthOfTextAtSize(answer, 10.5);
        page.drawText(answer, { x: width - margin - aw, y, size: 10.5, font: boldFont, color: INK });
      }
    });
    y -= 9;
    page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.75, color: HAIRLINE });
    y -= 3;
  });

  if (needsClearance) {
    const lines = wrap(CLEARANCE_ADVISORY, font, 10, maxWidth - 24);
    ensureSpace(lines.length * 14 + 44);
    y -= 12;
    const boxH = lines.length * 14 + 34;
    page.drawRectangle({ x: margin, y: y - boxH, width: maxWidth, height: boxH, borderColor: INK, borderWidth: 1 });
    page.drawText("Medical clearance recommended", { x: margin + 12, y: y - 20, size: 11, font: boldFont, color: INK });
    lines.forEach((l, li) => page.drawText(l, { x: margin + 12, y: y - 38 - li * 14, size: 10, font, color: INK }));
    y -= boxH;
  }

  // Acknowledgments: black outlined box, black tick when consented.
  ensureSpace(40);
  y -= 20;
  page.drawText("Acknowledgments", { x: margin, y, size: 13, font: boldFont, color: INK });
  y -= 6;
  CONSENT_ITEMS.forEach((c) => {
    const lines = wrap(c.label, font, 10, maxWidth - 34);
    ensureSpace(lines.length * 14 + 12);
    const top = y;
    lines.forEach((l, li) => {
      y -= 14;
      page.drawText(l, { x: margin + 34, y, size: 10, font, color: INK });
      if (li === 0) {
        page.drawRectangle({ x: margin, y: y - 2, width: 15, height: 15, borderColor: INK, borderWidth: 1.2 });
        if (consents?.[c.key]) drawTick(margin + 3, y + 1, 1);
      }
    });
    void top;
    y -= 8;
  });

  // Signature block: the client's actual signature image first, then
  // Signed by / date under it (Denis, 2026-12-16 - "just saying
  // signed is not enough, I need the signatures").
  ensureSpace(150);
  y -= 14;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.75, color: HAIRLINE });
  if (signaturePngBytes) {
    const sigImage = await pdfDoc.embedPng(signaturePngBytes);
    const sigHeight = Math.min(90, (sigImage.height / sigImage.width) * 220);
    const sigWidth = sigImage.width * (sigHeight / sigImage.height);
    ensureSpace(sigHeight + 44);
    y -= 10;
    page.drawImage(sigImage, { x: margin, y: y - sigHeight, width: sigWidth, height: sigHeight });
    y -= sigHeight + 8;
    page.drawLine({ start: { x: margin, y }, end: { x: margin + Math.max(sigWidth, 180), y }, thickness: 0.75, color: HAIRLINE });
    y -= 18;
  } else {
    y -= 22;
  }
  page.drawText(`Signed by ${signedName || ""}`, { x: margin, y, size: 11, font: boldFont, color: INK });
  page.drawText(formatDate(signedAt), { x: margin + boldFont.widthOfTextAtSize(`Signed by ${signedName || ""}`, 11) + 10, y, size: 10, font, color: GREY });
  page.drawText(`Screening version ${screeningVersion || ""}`, { x: margin, y: y - 16, size: 8.5, font, color: GREY });

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: "application/pdf" });
}
