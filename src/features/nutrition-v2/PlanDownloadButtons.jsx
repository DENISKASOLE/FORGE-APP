import { useState } from "react";
import { showToast } from "../../components/ui/Toast.jsx";
import { generatePlanPdf, planPdfFilename, downloadPdfBytes } from "./planPdf.js";
import { buildWeekRows, buildGroceryList, freshnessNotes, groceryListText } from "./planPdfData.js";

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
      const text = groceryListText(clientName, grocery, freshnessNotes(week));
      const { bytes } = await generatePlanPdf({ plan, clientName, groceryOnly: true });
      const filename = planPdfFilename(clientName, true);
      const file = new File([bytes], filename, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Grocery list", text });
      } else if (navigator.share) {
        await navigator.share({ title: "Grocery list", text });
      } else {
        downloadPdfBytes(bytes, filename);
      }
    } catch (e) {
      if (e?.name !== "AbortError") showToast("Could not share the grocery list. Try again.", "error");
    } finally {
      setBusy("");
    }
  }

  const base = {
    fontFamily: "inherit", fontWeight: 700, cursor: busy ? "wait" : "pointer",
    borderRadius: 999, padding: compact ? "10px 16px" : "13px 18px", fontSize: 13,
  };
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button onClick={download} disabled={Boolean(busy)} style={{ ...base, flex: compact ? "none" : 1, background: "var(--accent, #0E5E5A)", color: "var(--btn-ink, #fff)", border: "none" }}>
        {busy === "plan" ? "Building PDF..." : "Download my plan (PDF)"}
      </button>
      <button onClick={shareGrocery} disabled={Boolean(busy)} style={{ ...base, background: "transparent", color: "inherit", border: "1px solid var(--line-strong, #ddd)" }}>
        {busy === "grocery" ? "Preparing..." : "Share grocery list"}
      </button>
    </div>
  );
}
