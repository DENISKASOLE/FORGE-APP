// Recovering the client's signature from an old stored PAR-Q PDF
// (Denis, 2026-12-16). Screenings signed through the older flow keep
// their answers in health_screenings and the signature ONLY inside
// the stored PDF - there is no signature_data_url on those rows.
// Regenerating the redesigned PDF from answers alone dropped the
// signature, which Denis flagged as very important. So: pull the
// signature image back out of the stored PDF with pdf.js and embed
// it in the new design; if extraction fails for any reason the
// caller opens the stored signed PDF instead. A signed copy without
// the signature is never shown when one exists somewhere.

// Which route openPdf takes for a screening record.
export function screeningPdfPlan(screening) {
  if (!screening) return "none";
  if (screening.signature_data_url) return "regenerate";
  if (screening.pdf_path && screening.answers) return "extract-or-stored";
  if (screening.pdf_path) return "stored";
  return "regenerate";
}

// pdf.js image kinds (ImageKind): 1 = grayscale 1bpp, 2 = RGB 24bpp,
// 3 = RGBA 32bpp. Convert raw pixels to RGBA for canvas ImageData.
export function imageToRgba(img) {
  const { width, height, data, kind } = img || {};
  if (!width || !height || !data) return null;
  const out = new Uint8ClampedArray(width * height * 4);
  if (kind === 3) {
    out.set(data.subarray(0, out.length));
  } else if (kind === 2) {
    for (let i = 0, j = 0; i < width * height; i++, j += 3) {
      out[i * 4] = data[j]; out[i * 4 + 1] = data[j + 1]; out[i * 4 + 2] = data[j + 2]; out[i * 4 + 3] = 255;
    }
  } else if (kind === 1) {
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const bit = (data[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
        const v = bit ? 255 : 0;
        const o = (y * width + x) * 4;
        out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
      }
    }
  } else {
    return null;
  }
  return out;
}

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([lib, worker]) => {
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    });
  }
  return pdfjsPromise;
}

function imageFromPage(page, name) {
  return new Promise((resolve) => {
    try {
      // objs.get with a callback resolves once the image is decoded;
      // the sync form throws while it is still pending.
      page.objs.get(name, (img) => resolve(img || null));
    } catch {
      resolve(null);
    }
  });
}

// Largest embedded image in the PDF (the signature is the only image
// in a PAR-Q copy) as PNG bytes, or null when none can be recovered.
export async function extractSignaturePngBytes(pdfBytes) {
  const lib = await loadPdfjs();
  const pdf = await lib.getDocument({ data: pdfBytes }).promise;
  let best = null;
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const ops = await page.getOperatorList();
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i];
      if (fn !== lib.OPS.paintImageXObject && fn !== lib.OPS.paintInlineImageXObject) continue;
      const arg = ops.argsArray[i]?.[0];
      const img = typeof arg === "string" ? await imageFromPage(page, arg) : arg;
      if (!img?.width || !img?.height) continue;
      if (!best || img.width * img.height > best.width * best.height) best = img;
    }
  }
  if (!best) return null;
  const canvas = document.createElement("canvas");
  canvas.width = best.width;
  canvas.height = best.height;
  const ctx = canvas.getContext("2d");
  if (best.bitmap) {
    ctx.drawImage(best.bitmap, 0, 0);
  } else {
    const rgba = imageToRgba(best);
    if (!rgba) return null;
    ctx.putImageData(new ImageData(rgba, best.width, best.height), 0, 0);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}
