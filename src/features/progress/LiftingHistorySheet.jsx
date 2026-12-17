import { useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Sheet } from "../../components/ui/Sheet.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Chip } from "../../components/ui/Chip.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { sharePdfBlob, safeFilename } from "../../lib/pdf.js";
import { buildLiftingHistory, LIFTING_PERIODS } from "./liftingHistory.js";
import { buildLiftingHistoryPDF } from "../../lib/liftingHistoryPdf.js";

// Client lifting history: Progress > Trends > Lifting history.
// Choose a period, preview the day-by-day summary, download/share the PDF.
// Generated on device; nothing is uploaded or stored.
const STATE_TEXT = {
  done: ["Done", "var(--accent)"],
  missed: ["Missed session", BRAND.red],
  rest: ["Rest day", BRAND.muted],
  scheduled: ["Scheduled", BRAND.muted],
  in_progress: ["In progress", "var(--accent)"],
  none: ["No session", BRAND.muted],
};

export function LiftingHistorySheet({ client, onClose }) {
  const [period, setPeriod] = useState("4w");
  const [busy, setBusy] = useState(false);
  const history = useMemo(() => buildLiftingHistory(client, { period }), [client, period]);

  async function download() {
    setBusy(true);
    try {
      const blob = await buildLiftingHistoryPDF(history);
      const filename = `${safeFilename(client.name)}_lifting-history_${history.from}_${history.to}.pdf`;
      const result = await sharePdfBlob(blob, filename, "My lifting history");
      if (result !== "cancelled") showToast(result === "shared" ? "Lifting history shared." : "Lifting history downloaded.", "success");
    } catch (e) {
      showToast(e.message || "Couldn't build the PDF.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Lifting history" onClose={onClose} maxWidth={560}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontFamily: BRAND.sans, fontSize: 13, color: BRAND.muted, lineHeight: 1.5 }}>
          Every day in the period, what you lifted, missed sessions and rest days. Choose a period, then download the PDF.
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {LIFTING_PERIODS.map((p) => (
            <Chip key={p.key} selected={period === p.key} onClick={() => setPeriod(p.key)}>{p.label}</Chip>
          ))}
        </div>
        <div style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted }}>
          {history.from} – {history.to} · {history.counts.done} done · {history.counts.missed} missed · {history.counts.rest} rest days
        </div>
        <div className="glass" style={{ padding: "4px 14px", maxHeight: "46dvh", overflowY: "auto" }}>
          {[...history.days].reverse().map((d, i) => {
            const [label, color] = STATE_TEXT[d.state] || STATE_TEXT.none;
            return (
              <div key={d.date} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 0", borderTop: i === 0 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: BRAND.sans, fontWeight: 700, fontSize: 12.5, color: BRAND.text }}>
                    {new Date(`${d.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
                  </div>
                  <div style={{ fontFamily: BRAND.sans, fontSize: 11.5, color: BRAND.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.title}</div>
                </div>
                <span style={{ fontFamily: BRAND.sans, fontWeight: 800, fontSize: 11, color, whiteSpace: "nowrap" }}>{label}</span>
              </div>
            );
          })}
        </div>
        <Button onClick={download} disabled={busy} style={{ width: "100%" }}>
          {busy ? "Preparing PDF..." : "Download PDF"}
        </Button>
      </div>
    </Sheet>
  );
}
