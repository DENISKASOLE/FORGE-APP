import { useEffect, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { fetchScreeningRecord } from "./data.js";
import { getSignedScreeningUrl } from "./storage.js";
import { buildScreeningPdf } from "./pdf.js";
import { ScreeningForm } from "./ScreeningForm.jsx";
import { screeningPdfPlan, extractSignaturePngBytes } from "./signatureExtract.js";

// PAR-Q in Client profile, below everything else (Denis, 2026-12-16):
// signed date, SIGNED badge, and the signed copy. The PDF is built on
// the phone from the stored answers and signature; screenings signed
// through the older storage flow open their stored PDF instead.
export function HealthScreeningSection({ client, isCoach, updateClient }) {
  const [fetched, setFetched] = useState(null);
  const screening = client.healthScreening || fetched;
  const [loading, setLoading] = useState(!client.healthScreening);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [opening, setOpening] = useState(false);
  const [signing, setSigning] = useState(false);

  useEffect(() => {
    if (client.healthScreening) return;
    let cancelled = false;
    fetchScreeningRecord(client)
      .then((s) => { if (!cancelled) setFetched(s); })
      .catch(() => { if (!cancelled) setFetchFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id]);

  async function openPdf() {
    if (!screening) return;
    setOpening(true);
    try {
      const plan = screeningPdfPlan(screening);
      let signaturePngBytes = screening.signature_data_url
        ? Uint8Array.from(atob(screening.signature_data_url.split(",")[1] || ""), (c) => c.charCodeAt(0))
        : null;
      if (plan === "stored" || plan === "extract-or-stored") {
        const url = await getSignedScreeningUrl(screening.pdf_path);
        if (!url) return;
        if (plan === "stored") {
          window.open(url, "_blank", "noopener,noreferrer");
          return;
        }
        // Old record: answers on the row, signature only inside the
        // stored PDF. Recover it for the redesigned copy; any failure
        // opens the stored signed PDF - never a signature-less copy.
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error("stored pdf fetch failed");
          signaturePngBytes = await extractSignaturePngBytes(new Uint8Array(await res.arrayBuffer()));
        } catch {
          signaturePngBytes = null;
        }
        if (!signaturePngBytes) {
          window.open(url, "_blank", "noopener,noreferrer");
          return;
        }
      }
      const blob = await buildScreeningPdf({
        signedName: screening.signed_name,
        signaturePngBytes,
        screeningVersion: screening.screening_version,
        signedAt: screening.signed_at,
        answers: screening.answers,
        needsClearance: screening.needs_clearance,
        consents: screening.consents,
      });
      window.open(URL.createObjectURL(blob), "_blank", "noopener,noreferrer");
    } finally {
      setOpening(false);
    }
  }

  function onScreened(record) {
    setSigning(false);
    setFetched(record);
    updateClient?.({ ...client, healthScreening: record });
  }

  const signedDate = screening?.signed_at
    ? new Date(screening.signed_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <div>
      <div style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: BRAND.dim, margin: "4px 4px 7px" }}>Health screening</div>
      <div style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 18, padding: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: BRAND.sans, fontSize: 14, fontWeight: 700, color: BRAND.text }}>PAR-Q</div>
            <div style={{ fontFamily: BRAND.sans, fontSize: 12, fontWeight: 500, color: BRAND.muted, marginTop: 2 }}>
              {loading ? "Checking…"
                : screening ? `Signed ${signedDate}`
                : fetchFailed ? "Couldn't check right now"
                : isCoach ? "Not signed yet"
                : "Not signed yet. A few health questions and a signature."}
            </div>
            {screening?.needs_clearance && (
              <div style={{ fontFamily: BRAND.sans, fontSize: 12, fontWeight: 600, color: BRAND.gold, marginTop: 4 }}>Medical clearance was recommended at screening.</div>
            )}
          </div>
          {screening && (
            <span style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)", color: BRAND.green, borderRadius: 999, padding: "6px 11px", fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", flexShrink: 0 }}>SIGNED ✓</span>
          )}
        </div>
        {screening ? (
          <button onClick={openPdf} disabled={opening} style={{ width: "100%", marginTop: 14, background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: 12, fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 700, color: BRAND.text, cursor: "pointer" }}>
            {opening ? "Opening…" : "View signed copy (PDF)"}
          </button>
        ) : !loading && !fetchFailed && !isCoach ? (
          <button onClick={() => setSigning(true)} style={{ width: "100%", marginTop: 14, background: BRAND.btnBg, border: "none", borderRadius: 999, padding: 12, fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 700, color: BRAND.btnInk, cursor: "pointer" }}>
            Complete PAR-Q
          </button>
        ) : null}
      </div>
      {signing && <ScreeningForm client={client} onScreened={onScreened} />}
    </div>
  );
}
