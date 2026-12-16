// Grocery list as a picture (Denis, 2026-12-16): sharing sends ONLY
// the image, never a wall of text into WhatsApp. Drawn on-device with
// canvas, no storage, no egress.

export function grocerySharePayload(file) {
  return { files: [file] };
}

export function groceryImageLines(grocery, notes = []) {
  const lines = [];
  for (const { group, items } of grocery?.groups || []) {
    lines.push({ kind: "group", text: group });
    for (const item of items) lines.push({ kind: "item", text: item.label });
  }
  for (const note of notes || []) lines.push({ kind: "note", text: note });
  return lines;
}

export async function groceryListImageFile({ clientName, grocery, notes }) {
  const lines = groceryImageLines(grocery, notes);
  const W = 1080;
  const pad = 72;
  const rowH = (l) => (l.kind === "group" ? 92 : l.kind === "note" ? 56 : 64);
  const H = 300 + lines.reduce((sum, l) => sum + rowH(l), 0) + 90;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#F5F2EC";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#0E5E5A";
  ctx.fillRect(0, 0, W, 210);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 72px Sora, sans-serif";
  ctx.fillText("Grocery list", pad, 112);
  ctx.font = "500 36px Manrope, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText(clientName ? `Forge · ${clientName}` : "Forge", pad, 168);

  let y = 300;
  for (const line of lines) {
    if (line.kind === "group") {
      y += 34;
      ctx.fillStyle = "#0E5E5A";
      ctx.font = "800 34px Manrope, sans-serif";
      ctx.fillText(line.text.toUpperCase(), pad, y);
      y += 58;
    } else if (line.kind === "note") {
      ctx.fillStyle = "#8F9A97";
      ctx.font = "italic 500 32px Manrope, sans-serif";
      ctx.fillText(line.text, pad, y);
      y += rowH(line);
    } else {
      ctx.strokeStyle = "#D9D0C2";
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, y - 34, 36, 36);
      ctx.fillStyle = "#152321";
      ctx.font = "500 40px Manrope, sans-serif";
      ctx.fillText(line.text, pad + 64, y);
      y += rowH(line);
    }
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not build grocery image");
  return new File([blob], "grocery-list.png", { type: "image/png" });
}

export function downloadImageFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
