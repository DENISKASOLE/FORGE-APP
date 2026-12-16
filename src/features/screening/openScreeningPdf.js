import { screeningPdfPlan, extractSignaturePngBytes } from "./signatureExtract.js";

// Opening the signed PAR-Q copy (Denis, 2026-12-16): building the PDF
// can take seconds (signed-URL fetch, signature extraction from the old
// stored PDF, pdf-lib build). Calling window.open only after that work
// loses the tap gesture, so iOS blocks the popup and nothing happens.
// The blank tab is therefore opened synchronously on tap, before any
// await, and navigated to the blob/stored URL once it is ready. If the
// popup was blocked outright, an anchor download is the fallback; if
// everything fails the blank tab is closed and an error is reported.

export function openBlankPdfTab(win = globalThis.window) {
  try {
    const tab = win?.open("about:blank", "_blank");
    if (!tab) return null;
    try { tab.opener = null; } catch { /* cross-origin guard, ignore */ }
    try {
      tab.document.title = "Opening PAR-Q…";
      if (tab.document.body) {
        tab.document.body.textContent = "Opening your signed PAR-Q…";
        tab.document.body.style.fontFamily = "system-ui, sans-serif";
        tab.document.body.style.padding = "24px";
      }
    } catch { /* blank tab may not be writable; navigation still works */ }
    return tab;
  } catch {
    return null;
  }
}

export function navigatePdfTab(tab, url) {
  if (!tab || tab.closed) return false;
  try {
    tab.location.href = url;
    return true;
  } catch {
    return false;
  }
}

export function downloadPdfFallback(url, filename = "PAR-Q-signed-copy.pdf", doc = globalThis.document) {
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener noreferrer";
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function decodeSignatureDataUrl(dataUrl) {
  if (!dataUrl) return null;
  return Uint8Array.from(atob(dataUrl.split(",")[1] || ""), (c) => c.charCodeAt(0));
}

export async function openScreeningPdf({
  screening,
  getSignedUrl,
  buildPdf,
  openTab = openBlankPdfTab,
  navigateTab = navigatePdfTab,
  download = downloadPdfFallback,
  fetchImpl = (...args) => fetch(...args),
  extract = extractSignaturePngBytes,
  createObjectUrl = (blob) => URL.createObjectURL(blob),
  revokeObjectUrl = (url) => URL.revokeObjectURL(url),
  onError = () => {},
}) {
  // Synchronous, still inside the tap gesture: this must stay the first
  // thing that happens, before any await below.
  const tab = openTab();
  let storedUrl = null;
  let plan = null;

  const show = (url) => {
    if (navigateTab(tab, url)) return true;
    try {
      download(url);
      return true;
    } catch {
      return false;
    }
  };

  try {
    plan = screeningPdfPlan(screening);
    let signaturePngBytes = decodeSignatureDataUrl(screening.signature_data_url);

    if (plan === "stored" || plan === "extract-or-stored") {
      storedUrl = await getSignedUrl(screening.pdf_path);
      if (!storedUrl) throw new Error("signed screening URL unavailable");
      if (plan === "stored") {
        if (!show(storedUrl)) throw new Error("could not open stored PAR-Q");
        return { ok: true, source: "stored" };
      }
      // Old record: answers on the row, signature only inside the stored
      // PDF. Recover it for the redesigned copy; any extraction failure
      // navigates the pre-opened tab to the stored signed PDF instead -
      // never a signature-less copy.
      try {
        const res = await fetchImpl(storedUrl);
        if (!res.ok) throw new Error("stored pdf fetch failed");
        signaturePngBytes = await extract(new Uint8Array(await res.arrayBuffer()));
      } catch {
        signaturePngBytes = null;
      }
      if (!signaturePngBytes) {
        if (!show(storedUrl)) throw new Error("could not open stored PAR-Q");
        return { ok: true, source: "stored" };
      }
    }

    const blob = await buildPdf({
      signedName: screening.signed_name,
      signaturePngBytes,
      screeningVersion: screening.screening_version,
      signedAt: screening.signed_at,
      answers: screening.answers,
      needsClearance: screening.needs_clearance,
      consents: screening.consents,
    });
    const url = createObjectUrl(blob);
    if (!show(url)) {
      revokeObjectUrl(url);
      throw new Error("could not open PAR-Q PDF");
    }
    // Keep the blob alive long enough for the tab/download to load it.
    const timer = setTimeout(() => revokeObjectUrl(url), 60_000);
    timer?.unref?.();
    return { ok: true, source: "generated" };
  } catch {
    // Last resort: the stored signed PDF in the same pre-opened tab.
    if (!storedUrl && screening?.pdf_path && plan === "regenerate") {
      try { storedUrl = await getSignedUrl(screening.pdf_path); } catch { storedUrl = null; }
    }
    if (storedUrl && show(storedUrl)) return { ok: true, source: "stored-fallback" };
    try { tab?.close(); } catch { /* already gone */ }
    onError();
    return { ok: false };
  }
}
