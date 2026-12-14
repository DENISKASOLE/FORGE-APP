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
    const margin = 28;
    text(page, "THE FORGE METHOD - PERFORMANCE NUTRITION", margin, PAGE.height - 26, 8, bold, "orange");
    text(page, `${name},`, margin, PAGE.height - 50, 22, bold, "ink");
    const nameWidth = bold.widthOfTextAtSize(`${name}, `, 22);
    text(page, "your week of eating", margin + nameWidth, PAGE.height - 50, 22, bold, "orange");

    const boxes = planTargetBoxes(plan, week);
    const boxData = boxes.hasTrainingRest
      ? [["TRAINING DAY", `${boxes.trainingKcal.toLocaleString()} kcal`, "teal"], ["REST DAY", `${boxes.restKcal.toLocaleString()} kcal`, "tan"], ["EVERY DAY", `${boxes.protein}g protein`, "orange"]]
      : [["EVERY DAY", `${boxes.trainingKcal.toLocaleString()} kcal`, "teal"], ["PROTEIN", `${boxes.protein}g`, "orange"]];
    const boxW = 118;
    boxData.forEach(([label, value, color], i) => {
      const x = PAGE.width - margin - boxData.length * (boxW + 8) + i * (boxW + 8);
      page.drawRectangle({ x, y: PAGE.height - 60, width: boxW, height: 38, color: c(color) });
      text(page, label, x + 10, PAGE.height - 36, 7, bold, "white");
      text(page, value, x + 10, PAGE.height - 52, 14, bold, "white");
    });

    // Seven day rows, meal cards across. Card count per day varies
    // (cheat day included), so card width flexes to fit the row.
    // Text inside a card flows from a cursor: slot, title (1-2
    // lines), ingredients (as many wrapped lines as fit), then the
    // kcal/protein line BELOW the ingredients with a clear gap.
    // Fixed y positions overlapped whenever ingredients wrapped to
    // a second or third line (Denis screenshot, Dec 2026).
    const top = PAGE.height - 72;
    const rowH = (top - 24) / 7;
    const labelW = 84;
    week.forEach((day, di) => {
      const rowTop = top - di * rowH;
      const dayColor = day.cheatDay ? "cheat" : di % 2 === 0 ? "teal" : "tan";
      page.drawRectangle({ x: margin, y: rowTop - rowH + 3, width: labelW, height: rowH - 6, color: c(dayColor) });
      text(page, day.name.toUpperCase(), margin + 8, rowTop - 18, 9, bold, "white");
      if (day.label) wrap(font, day.label, 7.5, labelW - 14, 2).forEach((l, li) => text(page, l, margin + 8, rowTop - 30 - li * 9, 7.5, font, "white"));
      if (day.cheatDay) text(page, "CHEAT DAY", margin + 8, rowTop - rowH + 12, 8, bold, "white");
      else text(page, `${day.totals.kcal.toLocaleString()} kcal`, margin + 8, rowTop - rowH + 12, 8, bold, "white");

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
        const y = rowTop - rowH + 3;
        const h = rowH - 6;
        page.drawRectangle({ x, y, width: cardW, height: h, color: c("white"), borderColor: meal.cheat ? c("cheat") : c("line"), borderWidth: meal.cheat ? 1.4 : 0.7 });
        const img = meal.image ? embedded.get(meal.image) : null;
        const imgSize = Math.min(h - 10, 52);
        let tx = x + 7;
        if (img) {
          page.drawImage(img, { x: x + 5, y: y + (h - imgSize) / 2, width: imgSize, height: imgSize });
          tx = x + 5 + imgSize + 7;
        }
        const tw = x + cardW - tx - 6;
        const slotText = `${meal.slot.toUpperCase()}${meal.time ? ` ${meal.time}` : ""}`;
        text(page, slotText, tx, rowTop - 12, 6.5, bold, meal.cheat ? "cheat" : "teal");
        if (meal.cheat) {
          const badgeX = tx + bold.widthOfTextAtSize(`${slotText}  `, 6.5);
          if (badgeX + bold.widthOfTextAtSize("CHEAT MEAL", 6.5) <= x + cardW - 6) {
            text(page, "CHEAT MEAL", badgeX, rowTop - 12, 6.5, bold, "cheat");
          }
        }
        // Shrink the title a step before letting it wrap, so most
        // titles stay on one line and leave room for ingredients.
        let titleSize = 8.5;
        while (titleSize > 7.5 && bold.widthOfTextAtSize(clean(meal.title), titleSize) > tw) titleSize -= 0.5;
        const titleLines = wrap(bold, meal.title, titleSize, tw, 2);
        let cursor = rowTop - 23;
        titleLines.forEach((l) => { text(page, l, tx, cursor, titleSize, bold, "ink"); cursor -= 10; });
        // Ingredients start below the title; reserve space for the
        // kcal/protein line underneath them.
        cursor -= 1;
        const detailLineH = 8.5;
        const kcalReserve = meal.totals.kcal > 0 ? 12 : 4;
        const maxDetailLines = Math.max(1, Math.floor((cursor - (y + kcalReserve)) / detailLineH) + 1);
        const detailLines = meal.detail ? wrap(font, meal.detail, 7, tw, maxDetailLines) : [];
        detailLines.forEach((l) => { text(page, l, tx, cursor, 7, font, "muted"); cursor -= detailLineH; });
        if (meal.totals.kcal > 0) {
          const kcalY = detailLines.length ? cursor - 2.5 : y + 8;
          text(page, `${meal.totals.kcal} kcal - ${meal.totals.protein}g protein`, tx, Math.max(kcalY, y + 7), 7.5, bold, "orange");
        }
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

    const colW = (PAGE.width - margin * 2 - 32) / 3;
    let page2 = page;
    let col = 0;
    let y = PAGE.height - 116;
    const colX = () => margin + col * (colW + 16);
    // Flow down three columns, then a fresh page, so a long list
    // never runs into the footnotes or off the page.
    const ensure = (needed) => {
      if (y - needed >= margin + 52) return;
      if (col < 2) { col += 1; y = PAGE.height - 116; }
      else { page2 = newPage(); col = 0; y = PAGE.height - 60; }
    };
    for (const { group, items } of grocery.groups) {
      ensure(46);
      text(page2, group.toUpperCase(), colX(), y, 10, bold, "teal");
      y -= 8;
      page2.drawLine({ start: { x: colX(), y }, end: { x: colX() + colW, y }, thickness: 1.4, color: c("orange") });
      y -= 16;
      for (const item of items) {
        ensure(17);
        page2.drawRectangle({ x: colX(), y: y - 2, width: 10, height: 10, borderColor: c("muted"), borderWidth: 0.8, color: c("white") });
        const labelLines = wrap(font, item.label, 10, colW - 24, 2);
        labelLines.forEach((l, li) => text(page2, l, colX() + 18, y - li * 12, 10, font, "ink"));
        y -= 17 + (labelLines.length - 1) * 12;
      }
      y -= 14;
    }
    const footnotes = [...notes];
    if (grocery.cheatItems.length) footnotes.push("Cheat meal items are not counted in this list. Enjoy it, then back on plan.");
    footnotes.forEach((note, i) => text(page2, note, margin, margin + 30 - i * 13, 9.5, font, "muted"));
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
      wrap(font, body, 10, cardW - 28, 6).forEach((l, li) => text(page, l, x + 14, yTop - 46 - li * 13, 10, font, "ink"));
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
