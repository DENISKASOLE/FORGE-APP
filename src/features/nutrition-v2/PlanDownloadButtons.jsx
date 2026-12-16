import { useState } from "react";
import { showToast } from "../../components/ui/Toast.jsx";
import { generatePlanPdf, planPdfFilename, downloadPdfBytes } from "./planPdf.js";
import { buildWeekRows, buildGroceryList, freshnessNotes } from "./planPdfData.js";
import { groceryListImageFile, grocerySharePayload, downloadImageFile } from "./groceryImage.js";

// Download / share buttons for the client plan PDF (Dec 2026).
// The PDF is built on the device from the plan and cached plate
// pictures: no Supabase storage, no egress. Used in the client
// Fuel plan view and on the coach builder (draft preview).
export function PlanDownloadButtons({ plan, clientName, compact = false }) {
  const [busy, setBusy] = useState("");
  if (!plan) return null;

  async function download() {
    setBusy("plan");
    try {
      const { bytes } = await generatePlanPdf({ plan, clientName });
      downloadPdfBytes(bytes, planPdfFilename(clientName));
    } catch {
      showToast("Could not build the PDF. Try again.", "error");
    } finally {
      setBusy("");
    }
  }

  async function shareGrocery() {
    setBusy("grocery");
    try {
      const week = buildWeekRows(plan);
      const grocery = buildGroceryList(week);
      // Image only (Denis, 2026-12-16): no text, title or message
      // body ever rides along into WhatsApp.
      const file = await groceryListImageFile({ clientName, grocery, notes: freshnessNotes(week) });
      if (navigator.canShare?.(grocerySharePayload(file))) {
        await navigator.share(grocerySharePayload(file));
      } else {
        downloadImageFile(file);
      }
    } catch (e) {
      if (e?.name !== "AbortError") showToast("Could not share the grocery list. Try again.", "error");
    } finally {
      setBusy("");
    }
  }

  // Denis, 2026-12-16: one line each, small pills, never wrap into
  // tall bubbles. Share is liquid glass like the other floating pills.
  const base = {
    fontFamily: "inherit", fontWeight: 700, cursor: busy ? "wait" : "pointer",
    borderRadius: 999, padding: compact ? "9px 14px" : "10px 6px", fontSize: 13,
    whiteSpace: "nowrap", minHeight: 38, lineHeight: 1.2,
  };
  return (
    <div data-plan-downloads="true" style={{ display: "flex", gap: 8, flexWrap: "nowrap" }}>
      <button onClick={download} disabled={Boolean(busy)} style={{ ...base, flex: compact ? "none" : 1.15, minWidth: 0, background: "var(--accent, #0E5E5A)", color: "var(--btn-ink, #fff)", border: "none" }}>
        {busy === "plan" ? "Building PDF..." : "Download plan (PDF)"}
      </button>
      <button onClick={shareGrocery} disabled={Boolean(busy)} className="liquid-glass" style={{ ...base, flex: compact ? "none" : 1, minWidth: 0, color: "inherit" }}>
        {busy === "grocery" ? "Preparing..." : "Share grocery list"}
      </button>
    </div>
  );
}
