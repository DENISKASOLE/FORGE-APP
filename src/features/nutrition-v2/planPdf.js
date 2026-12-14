// Client nutrition plan PDF, built entirely on the phone (Dec 2026,
// Denis approved design): page 1 the whole Mon-Sun week in his
// template style with the exact plate picture on every meal, cheat
// day/meal included and badged; page 2 the grocery list totalled
// from the week; page 3 the rules. No Supabase storage or egress:
// the plan data is already on the device and plate pictures are
// static app assets, decoded and embedded locally. pdf-lib is
// loaded on demand so it never weighs down the app bundle.
import { buildWeekRows, buildGroceryList, freshnessNotes, planTargetBoxes } from "./planPdfData.js";
import { plateBytesFromArrayBuffer } from "./plateImageLoader.js";

const PAGE = { width: 842, height: 595 }; // A4 landscape
const COLORS = {
  cream: [0.961, 0.949, 0.925],
  ink: [0.09, 0.125, 0.114],
  teal: [0.055, 0.369, 0.353],
  tan: [0.784, 0.631, 0.396],
  orange: [0.851, 0.424, 0.2],
  muted: [0.42, 0.447, 0.408],
  line: [0.906, 0.878, 0.816],
  white: [1, 1, 1],
  cheat: [0.72, 0.16, 0.12],
};

function clean(text) {
  return String(text || "")
    .replace(/½/g, "1/2")
    .replace(/¼/g, "1/4")
    .replace(/¾/g, "3/4")
    .replace(/[—–]/g, ", ")
    .replace(/·/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wrap(font, text, size, maxWidth, maxLines) {
  const words = clean(text).split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[maxLines - 1];
    while (last && font.widthOfTextAtSize(`${last}...`, size) > maxWidth) last = last.slice(0, -1).trim();
    lines[maxLines - 1] = `${last}...`;
  }
  return lines;
}

// Plate webp bytes -> JPEG bytes pdf-lib can embed. The browser
// decodes the webp (however the server sent it, binary or base64
// text, via plateBytesFromArrayBuffer), draws it to a canvas capped
// at 384px and re-encodes at quality 0.72, so 21 meal pictures keep
// the PDF to a few hundred KB. Any failure returns null and the
// meal card renders without a picture, never a broken PDF.
const jpegCache = new Map();
export async function plateJpegBytes(src, fetchImpl = fetch) {
  if (!src) return null;
  if (!jpegCache.has(src)) {
    jpegCache.set(src, (async () => {
      try {
        const url = src.startsWith("/plates/") ? `${src}?v=2` : src;
        const res = await fetchImpl(url);
        if (!res.ok) return null;
        const buffer = await res.arrayBuffer();
        let blob;
        if (src.startsWith("/plates/")) {
          blob = new Blob([plateBytesFromArrayBuffer(buffer)], { type: "image/webp" });
        } else {
          blob = new Blob([buffer]);
        }
        const bitmap = await createImageBitmap(blob);
        const scale = Math.min(1, 384 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
        if (!jpeg) return null;
        return new Uint8Array(await jpeg.arrayBuffer());
      } catch {
        return null;
      }
    })());
  }
  return jpegCache.get(src);
}

export async function generatePlanPdf({ plan, clientName, groceryOnly = false }) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const week = buildWeekRows(plan);
  const grocery = buildGroceryList(week);
  const notes = freshnessNotes(week);
  const name = clean(clientName || "Your") || "Your";
  const c = (key) => rgb(...COLORS[key]);

  const newPage = () => {
    const page = doc.addPage([PAGE.width, PAGE.height]);
    page.drawRectangle({ x: 0, y: 0, width: PAGE.width, height: PAGE.height, color: c("cream") });
    return page;
  };
  const text = (page, str, x, y, size, f = font, color = "ink") =>
    page.drawText(clean(str), { x, y, size, font: f, color: c(color) });

  if (!groceryOnly) {
    // Embed every distinct plate once, reuse across the week.
    const embedded = new Map();
    const srcs = [...new Set(week.flatMap((d) => d.meals.map((m) => m.image)).filter(Boolean))];
    await Promise.all(srcs.map(async (src) => {
      const bytes = await plateJpegBytes(src);
      if (bytes) {
        try { embedded.set(src, await doc.embedJpg(bytes)); } catch { /* card without picture */ }
      }
    }));

    const page = newPage();
    const margin = 36;
    text(page, "THE FORGE METHOD - PERFORMANCE NUTRITION", margin, PAGE.height - 34, 8, bold, "orange");
    text(page, `${name},`, margin, PAGE.height - 62, 24, bold, "ink");
    const nameWidth = bold.widthOfTextAtSize(`${name}, `, 24);
    text(page, "your week of eating", margin + nameWidth, PAGE.height - 62, 24, bold, "orange");

    const boxes = planTargetBoxes(plan, week);
    const boxData = boxes.hasTrainingRest
      ? [["TRAINING DAY", `${boxes.trainingKcal.toLocaleString()} kcal`, "teal"], ["REST DAY", `${boxes.restKcal.toLocaleString()} kcal`, "tan"], ["EVERY DAY", `${boxes.protein}g protein`, "orange"]]
      : [["EVERY DAY", `${boxes.trainingKcal.toLocaleString()} kcal`, "teal"], ["PROTEIN", `${boxes.protein}g`, "orange"]];
    const boxW = 118;
    boxData.forEach(([label, value, color], i) => {
      const x = PAGE.width - margin - boxData.length * (boxW + 8) + i * (boxW + 8);
      page.drawRectangle({ x, y: PAGE.height - 72, width: boxW, height: 44, color: c(color) });
      text(page, label, x + 10, PAGE.height - 42, 7, bold, "white");
      text(page, value, x + 10, PAGE.height - 60, 14, bold, "white");
    });

    // Seven day rows, meal cards across. Card count per day varies
    // (cheat day included), so card width flexes to fit the row.
    const top = PAGE.height - 92;
    const rowH = (top - margin) / 7;
    const labelW = 92;
    week.forEach((day, di) => {
      const rowTop = top - di * rowH;
      const dayColor = day.cheatDay ? "cheat" : di % 2 === 0 ? "teal" : "tan";
      page.drawRectangle({ x: margin, y: rowTop - rowH + 4, width: labelW, height: rowH - 8, color: c(dayColor) });
      text(page, day.name.toUpperCase(), margin + 8, rowTop - 20, 9, bold, "white");
      if (day.label) wrap(font, day.label, 7.5, labelW - 14, 2).forEach((l, li) => text(page, l, margin + 8, rowTop - 32 - li * 9, 7.5, font, "white"));
      if (day.cheatDay) text(page, "CHEAT DAY", margin + 8, rowTop - rowH + 14, 8, bold, "white");
      else text(page, `${day.totals.kcal.toLocaleString()} kcal`, margin + 8, rowTop - rowH + 14, 8, bold, "white");

      const meals = day.meals.length ? day.meals : [];
      const areaX = margin + labelW + 8;
      const areaW = PAGE.width - margin - areaX;
      if (!meals.length) {
        text(page, "No meals planned.", areaX + 4, rowTop - 24, 9, font, "muted");
        return;
      }
      const cardW = (areaW - (meals.length - 1) * 8) / meals.length;
      meals.forEach((meal, mi) => {
        const x = areaX + mi * (cardW + 8);
        const y = rowTop - rowH + 4;
        const h = rowH - 8;
        page.drawRectangle({ x, y, width: cardW, height: h, color: c("white"), borderColor: meal.cheat ? c("cheat") : c("line"), borderWidth: meal.cheat ? 1.4 : 0.7 });
        const img = meal.image ? embedded.get(meal.image) : null;
        const imgSize = Math.min(h - 10, 56);
        let tx = x + 7;
        if (img) {
          page.drawImage(img, { x: x + 5, y: y + (h - imgSize) / 2, width: imgSize, height: imgSize });
          tx = x + 5 + imgSize + 7;
        }
        const tw = x + cardW - tx - 6;
        text(page, `${meal.slot.toUpperCase()}${meal.time ? ` ${meal.time}` : ""}`, tx, rowTop - 15, 6.5, bold, meal.cheat ? "cheat" : "teal");
        if (meal.cheat) text(page, "CHEAT MEAL", tx + bold.widthOfTextAtSize(`${meal.slot.toUpperCase()} ${meal.time} `, 6.5), rowTop - 15, 6.5, bold, "cheat");
        wrap(bold, meal.title, 8.5, tw, 2).forEach((l, li) => text(page, l, tx, rowTop - 26 - li * 10, 8.5, bold, "ink"));
        wrap(font, meal.detail, 7, tw, 3).forEach((l, li) => text(page, l, tx, rowTop - 48 - li * 8.5, 7, font, "muted"));
        if (meal.totals.kcal > 0) text(page, `${meal.totals.kcal} kcal - ${meal.totals.protein}g protein`, tx, y + 7, 7.5, bold, "orange");
      });
    });
  }

  // Grocery page.
  {
    const page = newPage();
    const margin = 36;
    text(page, "THE FORGE METHOD - GROCERY LIST", margin, PAGE.height - 34, 8, bold, "orange");
    text(page, `${name},`, margin, PAGE.height - 62, 24, bold, "ink");
    text(page, "your grocery list", margin + bold.widthOfTextAtSize(`${name}, `, 24), PAGE.height - 62, 24, bold, "orange");
    text(page, "Everything for the week, totalled from your plan. Tick items off as you shop.", margin, PAGE.height - 82, 10, font, "muted");

    const colW = (PAGE.width - margin * 2 - 24) / 2;
    let col = 0;
    let y = PAGE.height - 116;
    const colX = () => margin + col * (colW + 24);
    for (const { group, items } of grocery.groups) {
      const needed = 22 + items.length * 17;
      if (y - needed < margin + 40 && col === 0) { col = 1; y = PAGE.height - 116; }
      text(page, group.toUpperCase(), colX(), y, 10, bold, "teal");
      y -= 8;
      page.drawLine({ start: { x: colX(), y }, end: { x: colX() + colW, y }, thickness: 1.4, color: c("orange") });
      y -= 16;
      for (const item of items) {
        page.drawRectangle({ x: colX(), y: y - 2, width: 10, height: 10, borderColor: c("muted"), borderWidth: 0.8, color: c("white") });
        text(page, item.label, colX() + 18, y, 10.5, font, "ink");
        y -= 17;
      }
      y -= 14;
    }
    const footnotes = [...notes];
    if (grocery.cheatItems.length) footnotes.push("Cheat meal items are not counted in this list. Enjoy it, then back on plan.");
    footnotes.forEach((note, i) => text(page, note, margin, margin + 22 - i * 13, 9.5, font, "muted"));
  }

  // Rules page.
  if (!groceryOnly) {
    const page = newPage();
    const margin = 36;
    text(page, "THE FORGE METHOD - THE RULES", margin, PAGE.height - 34, 8, bold, "orange");
    text(page, "How to run this plan", margin, PAGE.height - 62, 24, bold, "ink");
    const rules = [
      ["Oil", "Oil is already counted in each meal. Measure it with a spoon, do not free-pour."],
      ["Weights", "Meat, fish and prawns are weighed raw. Rice, quinoa, lentils and chickpeas are weighed cooked. Weigh everything for the first two weeks."],
      ["Training days", "Eat the bigger carb meal after training. Rest days, keep meals as written."],
      ["Between meals", "Water, black coffee or black tea only, unless your plan says otherwise. Drink at least 3 litres of water a day."],
      ["Cheat meal", "If your week has a cheat meal or cheat day, enjoy it properly and do not try to earn it back. The next meal is back on plan."],
      ["Swaps", "Swap options in the app keep the same calories and protein. If you swap, log the swap so your coach sees it."],
    ];
    const cardW = (PAGE.width - margin * 2 - 16) / 3;
    rules.forEach(([title, body], i) => {
      const x = margin + (i % 3) * (cardW + 8);
      const yTop = PAGE.height - 110 - Math.floor(i / 3) * 150;
      page.drawRectangle({ x, y: yTop - 130, width: cardW, height: 130, color: c("white"), borderColor: c("line"), borderWidth: 0.7 });
      text(page, title, x + 14, yTop - 26, 13, bold, "teal");
      wrap(font, body, 10.5, cardW - 28, 7).forEach((l, li) => text(page, l, x + 14, yTop - 48 - li * 14, 10.5, font, "ink"));
    });
    text(page, "Signed by Coach Denis. Questions on any meal, message your coach before you guess.", margin, margin + 6, 10, font, "muted");
  }

  const bytes = await doc.save();
  return { bytes, week, grocery, notes };
}

export function planPdfFilename(clientName, groceryOnly = false) {
  const slug = clean(clientName || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "client";
  return groceryOnly ? `${slug}-grocery-list.pdf` : `${slug}-nutrition-plan.pdf`;
}

export function downloadPdfBytes(bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
