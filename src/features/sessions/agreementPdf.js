import { AGREEMENT_SECTIONS, AGREEMENT_TITLE } from "../../lib/agreements.js";

const rgb = (r, g, b) => ({ type: "RGB", red: r, green: g, blue: b });
const INK = rgb(0.07, 0.07, 0.07);
const GREY = rgb(0.42, 0.42, 0.42);
const RED = rgb(0.78, 0.06, 0.18);
const TILE = rgb(0.96, 0.95, 0.93);
const HAIRLINE = rgb(0.88, 0.87, 0.84);
const PAGE = { width: 595.28, height: 841.89, margin: 50 };

export function dataUrlToBytes(dataUrl) {
  const base64 = String(dataUrl || "").split(",")[1] || "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Signed agreement PDF, generated on device (pdf-lib lazy). Both actual
// signatures are embedded: coach left, client right.
export async function buildAgreementPdf(agreement) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { width, height, margin } = PAGE;
  const maxW = width - margin * 2;
  let page = pdf.addPage([width, height]);
  let y = height - margin;
  const ensure = (n) => { if (y - n < margin) { page = pdf.addPage([width, height]); y = height - margin; } };
  const wrap = (text, f, size, limit) => {
    const lines = []; let line = "";
    for (const w of String(text ?? "").split(" ")) {
      const t = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) > limit && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  };
  const text = (t, size, f = font, color = INK, x = margin) => { ensure(size + 6); y -= size + 4; page.drawText(String(t), { x, y, size, font: f, color }); };

  page.drawRectangle({ x: margin, y: y - 44, width: 44, height: 44, color: INK });
  page.drawText("F", { x: margin + 15, y: y - 31, size: 22, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Forge Performance by Coach Denis", { x: margin + 56, y: y - 18, size: 14, font: bold, color: INK });
  page.drawText(AGREEMENT_TITLE, { x: margin + 56, y: y - 34, size: 11, font, color: GREY });
  y -= 62;
  page.drawRectangle({ x: margin, y, width: 36, height: 3, color: RED });
  y -= 14;

  const rows = [
    ["Coach", "Denis Kasole, Forge Performance by Coach Denis"],
    ["Client", agreement.clientName || ""],
    ["Phone", agreement.phone || ""], ["Email", agreement.email || ""],
    ["Package", `${agreement.totalSessions || ""} sessions`],
    ["Price", `AED ${agreement.price ?? ""}`],
    ["Paid", agreement.paidNote || ""],
    ["Start date", agreement.startDate || ""], ["Expiry date", agreement.expiryDate || ""],
    ["Place", agreement.place || ""], ["Usual days and time", agreement.usualDaysTime || ""],
  ];
  rows.forEach(([label, value]) => {
    ensure(20); y -= 18;
    page.drawText(label, { x: margin, y, size: 10, font: bold, color: GREY });
    wrap(value, font, 10.5, maxW - 150).forEach((l, i) => {
      if (i) { ensure(15); y -= 15; }
      page.drawText(l, { x: margin + 150, y, size: 10.5, font, color: INK });
    });
  });
  y -= 10;

  AGREEMENT_SECTIONS.forEach(([title, body]) => {
    ensure(34); y -= 20;
    page.drawText(title, { x: margin, y, size: 11.5, font: bold, color: INK });
    wrap(body, font, 10, maxW).forEach((l) => text(l, 10));
    y -= 4;
  });

  // Signatures side by side: coach left, client right.
  ensure(170); y -= 16;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.75, color: HAIRLINE });
  const colW = (maxW - 24) / 2;
  const sides = [
    { label: "Coach Denis signature", name: "Denis Kasole", sig: agreement.coachSignature, x: margin },
    { label: "Client signature", name: agreement.clientName || "", sig: agreement.clientSignature, x: margin + colW + 24 },
  ];
  const top = y;
  for (const s of sides) {
    let sy = top - 22;
    page.drawText(s.label, { x: s.x, y: sy, size: 9, font: bold, color: GREY });
    if (s.sig) {
      const img = await pdf.embedPng(dataUrlToBytes(s.sig));
      const h = Math.min(80, (img.height / img.width) * colW);
      const w = img.width * (h / img.height);
      page.drawImage(img, { x: s.x, y: sy - 8 - h, width: w, height: h });
      sy -= 8 + h;
    } else sy -= 88;
    page.drawLine({ start: { x: s.x, y: sy - 4 }, end: { x: s.x + colW, y: sy - 4 }, thickness: 0.75, color: HAIRLINE });
    page.drawText(s.name, { x: s.x, y: sy - 20, size: 10.5, font: bold, color: INK });
    const date = agreement.signedAt ? new Date(agreement.signedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
    page.drawText(`Date: ${date}`, { x: s.x, y: sy - 36, size: 10, font, color: GREY });
  }
  void TILE;
  const bytes = await pdf.save();
  return new Blob([bytes], { type: "application/pdf" });
}

export async function downloadAgreementPdf(agreement) {
  const blob = await buildAgreementPdf(agreement);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Forge-Agreement-${String(agreement.clientName || "client").replace(/\s+/g, "-")}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
