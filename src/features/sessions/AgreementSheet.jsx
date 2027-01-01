import { useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { screenCard, screenLabel } from "../../components/ui/screenStyles.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { isoDate } from "../../lib/dateUtils.js";
import { activePackage, packageLeft, ledgerOf, scheduledOn, spendSession } from "../../lib/sessionLedger.js";
import { AGREEMENT_SECTIONS, createAgreement, latestAgreement } from "../../lib/agreements.js";
import { saveSessionState } from "./saveSessionState.js";
import { SignaturePad } from "./SignaturePad.jsx";
import { downloadAgreementPdf } from "./agreementPdf.js";

const card = { ...screenCard, padding: 16 };
const input = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 12, border: `1px solid ${BRAND.line}`, background: BRAND.card2, color: BRAND.text, fontFamily: BRAND.sans, fontSize: 14 };
const label = { fontSize: 12, color: BRAND.muted, display: "grid", gap: 5 };
const primary = { padding: "12px 16px", borderRadius: 999, border: "none", cursor: "pointer", fontFamily: BRAND.sans, fontSize: 14, fontWeight: 700, background: "var(--btn-bg)", color: "var(--btn-ink)" };
const ghost = { ...primary, background: BRAND.card2, color: BRAND.text };
const fmtDay = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "");
const nowTime = () => new Date().toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();

function EventDetail({ e }) {
  if (!e) return <div style={{ color: BRAND.muted, fontSize: 13 }}>Used before signed sheets. No signature recorded.</div>;
  return (
    <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
      <div><b>{fmtDay(e.date)}</b>{e.time ? ` · ${e.time}` : ""}{e.sessionNumber ? ` · Session ${e.sessionNumber}` : ""}</div>
      {e.place && <div style={{ color: BRAND.muted }}>Place: {e.place}</div>}
      {e.workout && <div style={{ color: BRAND.muted }}>Workout: {e.workout}</div>}
      {e.signature_data_url
        ? <img src={e.signature_data_url} alt="Client signature" style={{ maxWidth: 260, width: "100%", background: "#fff", border: `1px solid ${BRAND.line}`, borderRadius: 12 }} />
        : <div style={{ color: BRAND.muted, fontSize: 13 }}>No signature on this record.</div>}
    </div>
  );
}

// Session sheet (package grid + client-only signing on the coach device)
// and the personal training agreement (coach left, client right).
// Visible to coach and client; only the coach can sign/deduct or create.
export function AgreementSheet({ client, updateClient, isCoach }) {
  const pkg = activePackage(client);
  const agreement = latestAgreement(client);
  const today = isoDate(new Date());
  const slot = scheduledOn(client, today)[0];
  const [pickedCell, setPickedCell] = useState(null);
  const [showSign, setShowSign] = useState(false);
  const [showContract, setShowContract] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [sig, setSig] = useState("");
  const [place, setPlace] = useState(agreement?.place || "");
  const [workout, setWorkout] = useState("");
  const [time, setTime] = useState(slot?.time || nowTime());
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);
  const [coachSig, setCoachSig] = useState("");
  const [clientSig, setClientSig] = useState("");

  const usedEvents = useMemo(
    () => ledgerOf(client).events.filter((e) => e.type === "used" && (!pkg || e.packageId === pkg.id))
      .sort((a, b) => String(a.at).localeCompare(String(b.at))),
    [client, pkg],
  );
  // Map recorded events onto the last used cells, so legacy used counts
  // (from before the ledger) still show as ticked cells without records.
  const eventForCell = (cell) => {
    if (!pkg) return null;
    const idx = cell - (Number(pkg.used || 0) - usedEvents.length) - 1;
    return idx >= 0 && idx < usedEvents.length ? usedEvents[idx] : null;
  };

  async function signSession() {
    if (!sig || busy) return;
    setBusy(true);
    try {
      const { client: next, duplicate } = spendSession(client, {
        date: today, time, reason: slot ? "session" : "manual",
        signature: sig, place: place.trim(), workout: workout.trim(),
      });
      if (duplicate) { showToast("Already signed for this date and time. Nothing deducted again.", "info"); return; }
      const { queued } = await saveSessionState(client, next, updateClient);
      const left = packageLeft(activePackage(next));
      showToast(queued || !navigator.onLine
        ? `Signed. Saved on this device, will sync when online · ${left} left`
        : `Signed · ${left} left`, "success");
      setShowSign(false); setSig(""); setWorkout("");
    } finally { setBusy(false); }
  }

  function openContract() {
    setForm({
      useActivePackage: !!pkg,
      totalSessions: pkg?.total || 36,
      price: pkg?.price || "",
      paidNote: "",
      startDate: today,
      expiryDate: pkg?.expiry || "",
      place: agreement?.place || "",
      usualDaysTime: (client.schedule || []).map((s) => `${s.day} ${s.time}`).join(", "),
    });
    setCoachSig(""); setClientSig("");
    setShowContract(true); setShowTerms(true);
  }

  async function signContract() {
    if (!coachSig || !clientSig || busy) return;
    setBusy(true);
    try {
      const { client: next } = createAgreement(client, { ...form, totalSessions: Number(form.totalSessions), price: Number(form.price) }, { coach: coachSig, client: clientSig });
      const { queued } = await saveSessionState(client, next, updateClient);
      showToast(queued || !navigator.onLine ? "Agreement signed. Saved on this device, will sync when online." : "Agreement signed", "success");
      setShowContract(false);
    } finally { setBusy(false); }
  }

  const total = Number(pkg?.total || 0);
  const used = Number(pkg?.used || 0);
  const left = packageLeft(pkg);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {pkg && (
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Session sheet</div>
            <div style={{ color: BRAND.muted, fontSize: 13 }}>{left} left of {total}</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(40px,1fr))", gap: 7, marginTop: 12 }}>
            {Array.from({ length: total }, (_, i) => i + 1).map((cell) => {
              const done = cell <= used;
              const isNext = cell === used + 1;
              return (
                <button key={cell} type="button" disabled={!done} onClick={() => setPickedCell(pickedCell === cell ? null : cell)}
                  aria-label={done ? `Session ${cell}, signed record` : `Session ${cell}`}
                  style={{
                    aspectRatio: "1", borderRadius: 10, fontFamily: BRAND.sans, fontSize: 13, padding: 0,
                    cursor: done ? "pointer" : "default",
                    border: isNext ? "2px solid var(--red)" : `1px solid ${BRAND.line}`,
                    background: done ? "var(--ink)" : "transparent",
                    color: done ? "var(--card)" : isNext ? "var(--red)" : BRAND.muted,
                    fontWeight: isNext ? 700 : 500,
                  }}>{done ? "✓" : cell}</button>
              );
            })}
          </div>
          {pickedCell != null && pickedCell <= used && (
            <div style={{ marginTop: 12, borderTop: `1px solid ${BRAND.line}`, paddingTop: 12 }}>
              <EventDetail e={eventForCell(pickedCell)} />
            </div>
          )}
          {isCoach && left > 0 && !showSign && (
            <button type="button" onClick={() => { setPlace(agreement?.place || place); setShowSign(true); }} style={{ ...primary, marginTop: 14, width: "100%" }}>
              Client sign session {used + 1}
            </button>
          )}
          {isCoach && showSign && (
            <div style={{ display: "grid", gap: 10, marginTop: 14, borderTop: `1px solid ${BRAND.line}`, paddingTop: 14 }}>
              <div style={{ fontSize: 14 }}><b>{fmtDay(today)}</b> · Session {used + 1} of {total}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
                <label style={label}>Time<input style={input} value={time} onChange={(e) => setTime(e.target.value)} /></label>
                <label style={label}>Place<input style={input} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Home / gym name" /></label>
                <label style={label}>Workout<input style={input} value={workout} onChange={(e) => setWorkout(e.target.value)} placeholder="Lower strength" /></label>
              </div>
              <SignaturePad label={`${client.name || "Client"} sign here`} onChange={setSig} />
              <div style={{ color: BRAND.muted, fontSize: 12 }}>Works offline. The signature saves on this device first and syncs when connection returns.</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" disabled={!sig || busy} onClick={signSession} style={{ ...primary, flex: 1, opacity: sig ? 1 : 0.5 }}>{busy ? "Saving..." : "Sign and deduct 1 session"}</button>
                <button type="button" onClick={() => setShowSign(false)} style={ghost}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Training agreement</div>
          {agreement && <div style={{ color: BRAND.muted, fontSize: 13 }}>Signed {fmtDay(String(agreement.signedAt || "").slice(0, 10))} · {agreement.totalSessions} sessions</div>}
        </div>
        {agreement ? (
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
            <div style={{ color: BRAND.muted, fontSize: 13, lineHeight: 1.6 }}>
              {agreement.place}{agreement.expiryDate ? ` · expires ${fmtDay(agreement.expiryDate)}` : ""}{agreement.price ? ` · AED ${agreement.price}` : ""}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
              {[["Coach Denis", agreement.coachSignature], [agreement.clientName || "Client", agreement.clientSignature]].map(([name, s]) => (
                <div key={name} style={{ display: "grid", gap: 5 }}>
                  <div style={screenLabel}>{name}</div>
                  {s && <img src={s} alt={`${name} signature`} style={{ width: "100%", background: "#fff", border: `1px solid ${BRAND.line}`, borderRadius: 12 }} />}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => downloadAgreementPdf(agreement)} style={primary}>Download signed PDF</button>
              <button type="button" onClick={() => setShowTerms(!showTerms)} style={ghost}>{showTerms ? "Hide terms" : "Read terms"}</button>
              {isCoach && <button type="button" onClick={openContract} style={ghost}>New agreement</button>}
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
            <div style={{ color: BRAND.muted, fontSize: 14 }}>{isCoach ? "No agreement signed yet." : "Your coach will sign the agreement with you."}</div>
            {isCoach && !showContract && <button type="button" onClick={openContract} style={primary}>Create and sign agreement</button>}
          </div>
        )}

        {isCoach && showContract && form && (
          <div style={{ display: "grid", gap: 12, marginTop: 14, borderTop: `1px solid ${BRAND.line}`, paddingTop: 14 }}>
            {pkg && (
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: BRAND.text }}>
                <input type="checkbox" checked={form.useActivePackage} onChange={(e) => setForm({ ...form, useActivePackage: e.target.checked })} />
                Use current package ({pkg.total} sessions, {packageLeft(pkg)} left). No duplicate package.
              </label>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
              <label style={label}>Total sessions<input style={input} type="number" disabled={form.useActivePackage} value={form.totalSessions} onChange={(e) => setForm({ ...form, totalSessions: e.target.value })} /></label>
              <label style={label}>Price AED<input style={input} type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
              <label style={label}>Paid date / method note<input style={input} value={form.paidNote} onChange={(e) => setForm({ ...form, paidNote: e.target.value })} placeholder="1 Jan 2027, bank transfer" /></label>
              <label style={label}>Start date<input style={input} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
              <label style={label}>Expiry date<input style={input} type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></label>
              <label style={label}>Place, home or gym<input style={input} value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder="Client home, Jumeirah" /></label>
              <label style={label}>Usual days and time<input style={input} value={form.usualDaysTime} onChange={(e) => setForm({ ...form, usualDaysTime: e.target.value })} placeholder="Mon Wed Fri, 9:00 PM" /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
              <SignaturePad label="Coach Denis sign here" onChange={setCoachSig} />
              <SignaturePad label={`${client.name || "Client"} sign here`} onChange={setClientSig} />
            </div>
            <div style={{ color: BRAND.muted, fontSize: 12 }}>Coach signs on the left, client on the right. Works offline, syncs later.</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={!coachSig || !clientSig || busy} onClick={signContract} style={{ ...primary, flex: 1, opacity: coachSig && clientSig ? 1 : 0.5 }}>{busy ? "Saving..." : "Sign agreement"}</button>
              <button type="button" onClick={() => setShowContract(false)} style={ghost}>Cancel</button>
            </div>
          </div>
        )}

        {showTerms && (
          <div style={{ marginTop: 14, borderTop: `1px solid ${BRAND.line}`, paddingTop: 12, display: "grid", gap: 10 }}>
            {AGREEMENT_SECTIONS.map(([title, body]) => (
              <div key={title} style={{ fontSize: 13.5, lineHeight: 1.6, color: BRAND.text }}>
                <b>{title}</b><div style={{ color: BRAND.muted }}>{body}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
