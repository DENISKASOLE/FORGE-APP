import { useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { useIsMobile, useCoachLayout } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { DAYS } from "../../lib/dateUtils.js";
import { DEFAULT_TIME_SLOTS } from "../../lib/constants.js";
import { timeLabel, upsertSection, makeInviteCode } from "../../lib/clientData.js";
import { updateClientRow } from "../../lib/cache.js";
import { openWhatsApp } from "../../lib/externalLinks.js";
import { cleanClientEmail, isValidClientEmail, inviteLink, inviteMessage, FORGE_EMAIL_INVITE_READY } from "../auth/inviteSignup.js";
import { showToast } from "../../components/ui/Toast.jsx";

export function ScheduleTab({ client, updateClient }) {
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout();
  const [schedule, setSchedule] = useState(client.schedule || []);
  const [form, setForm] = useState({ day: "Mon", time: DEFAULT_TIME_SLOTS[0] });
  async function save(next) { setSchedule(next); await upsertSection(client.id, "sessions", { schedule: next, checkIns: client.legacyCheckIns || [], sessions: client.sessions || 0 }); updateClient({ ...client, schedule: next }); }
  return (
    <Card style={{ padding: isMobile ? 12 : 16 }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 12 }}>Recurring Schedule</div>
      <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, lineHeight: 1.6, marginBottom: 12 }}>These recurring times automatically appear in the main Calendar.</div>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr auto", gap: 8 }}>
        <select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} style={inputStyle()}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select>
        <select value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} style={inputStyle()}>{DEFAULT_TIME_SLOTS.map((t, i) => <option key={`${t}_${i}`} value={t}>{timeLabel(t)}</option>)}</select>
        <Button onClick={() => save([...schedule, { ...form, id: uid() }])}>Add</Button>
      </div>
      <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(280px,1fr))", columnGap: 24 }}>
        {schedule.length === 0 ? (
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, textAlign: "center", padding: "18px 0" }}>No recurring sessions yet. Add a day and time above.</div>
        ) : schedule.map((s, i) => (
          <div key={s.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, padding: "12px 0" }}>
            <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{s.day} · {timeLabel(s.time)}</span>
            <Button variant="red" onClick={() => save(schedule.filter((_, j) => j !== i))}>x</Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
// Reset codes are 8 characters (invite codes are 6) - the server only
// accepts an 8-character code for a password reset (forge-auth).
function makeResetCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % 32]).join("");
}
export function InviteTab({ client, updateClient }) {
  const coachLayout = useCoachLayout();
  const [code, setCode] = useState(client.inviteCode || makeInviteCode());
  const [email, setEmail] = useState(client.email || "");
  const [phone, setPhone] = useState(client.phone || "");
  const [resetCode, setResetCode] = useState("");
  const [busy, setBusy] = useState(false);
  const cleanEmail = cleanClientEmail(email);
  const emailOk = isValidClientEmail(cleanEmail);
  async function saveInvite(status) {
    const patch = { invite_code: code, email: cleanEmail, phone: phone.trim() };
    if (status) patch.invite_status = status;
    const r = await updateClientRow(client.id, patch);
    if (r?.error) { showToast(r.error.message || "Couldn't save. Check your connection.", "error"); return false; }
    updateClient({ ...client, inviteCode: code, email: cleanEmail, phone: phone.trim(), ...(status ? { inviteStatus: status } : {}) });
    return true;
  }
  async function makeReset() {
    setBusy(true);
    const next = makeResetCode();
    try {
      await updateClientRow(client.id, { invite_code: next });
      updateClient({ ...client, inviteCode: next });
      setResetCode(next);
    } finally { setBusy(false); }
  }
  const origin = window.location.origin;
  const link = inviteLink(origin, code, cleanEmail);
  const first = (client.name || "").split(" ")[0] || "there";
  const inviteMsg = inviteMessage({ name: client.name, origin, code, email: cleanEmail });
  const resetMsg = `Hi ${first}, here's your Forge password reset code: ${resetCode}\nOpen ${origin}, tap "Forgot Password?", then "I have a code from my coach", and enter your email (${client.email || "your email"}), this code and a new password.`;
  const label = { fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, lineHeight: 1.6, marginBottom: 12 };
  const wa = { display: "block", width: "100%", border: "none", cursor: "pointer", boxSizing: "border-box", textAlign: "center", marginTop: 10, padding: "12px 16px", borderRadius: 999, background: "#25D366", color: "#fff", fontFamily: BRAND.sans, fontWeight: 600, fontSize: 15, textDecoration: "none" };
  if (client.client_user_id) {
    return (
      <Card>
        <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 8 }}>Login & password</div>
        <div style={label}>{client.name} has an account{client.email ? <> ({client.email})</> : null}. If they can't log in or the reset email didn't arrive, make a reset code and send it to them. It works once.</div>
        <Button onClick={makeReset} disabled={busy}>{busy ? "…" : resetCode ? "Make a new code" : "Reset password"}</Button>
        {resetCode && (
          <>
            <div style={{ fontFamily: BRAND.display, fontSize: 30, fontWeight: 700, letterSpacing: ".18em", textAlign: "center", color: BRAND.text, margin: "16px 0 4px" }}>{resetCode}</div>
            <div style={{ ...label, textAlign: "center", marginBottom: 0 }}>They enter it under Forgot Password? → I have a code from my coach.</div>
            {client.phone ? <button type="button" onClick={() => openWhatsApp(client.phone, { text: resetMsg })} style={wa}>Send on WhatsApp</button> : null}
          </>
        )}
      </Card>
    );
  }
  return (
    <Card>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 8 }}>Invite Client</div>
      <div style={label}>You add their email, it becomes their login. Send the invite by email or WhatsApp. They open the link, see their email already filled in, and choose a password.</div>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(260px,1fr))" }}>
        <Field label="Client email (required, becomes their login)" type="email" autoComplete="email" value={email} onChange={setEmail} placeholder="client@example.com" />
        <Field label="Phone (optional, for WhatsApp)" type="tel" autoComplete="tel" value={phone} onChange={setPhone} placeholder="+971 …" />
        <Field label="Invitation code" value={code} onChange={(v) => setCode(v.toUpperCase())} />
      </div>
      {!emailOk && <div role="alert" style={{ fontFamily: BRAND.sans, color: "var(--red)", fontSize: 13, fontWeight: 600, marginTop: 12 }}>Add their email first. Without it they cannot finish signup.</div>}
      <div style={{ fontFamily: BRAND.sans, marginTop: 12, color: BRAND.green, fontSize: 13, wordBreak: "break-all" }}>{link}</div>
      <Button onClick={() => emailOk ? saveInvite() : showToast("Add a valid client email first.", "warn")} style={{ marginTop: 10 }}>Save invite details</Button>
      <button type="button" disabled={!FORGE_EMAIL_INVITE_READY || !emailOk} aria-disabled={!FORGE_EMAIL_INVITE_READY || !emailOk}
        title={FORGE_EMAIL_INVITE_READY ? "Send invite email from Forge" : "Email sending is not set up yet"}
        style={{ display: "block", width: "100%", border: `${BRAND.hairline} solid ${BRAND.line}`, boxSizing: "border-box", textAlign: "center", marginTop: 10, padding: "12px 16px", borderRadius: 999, background: BRAND.card2, color: BRAND.muted, fontFamily: BRAND.sans, fontWeight: 600, fontSize: 15, cursor: "not-allowed", opacity: 0.75 }}>
        Send email from Forge
      </button>
      {!FORGE_EMAIL_INVITE_READY && <div style={{ ...label, fontSize: 12.5, marginTop: 8, marginBottom: 0 }}>Email sending is not set up yet, so this cannot send. Use WhatsApp or copy the link for now. Nothing has been emailed.</div>}
      {phone.trim() ? (
        <button type="button" disabled={!emailOk} onClick={async () => { if (await saveInvite("sent")) openWhatsApp(phone, { text: inviteMsg }); }} style={{ ...wa, opacity: emailOk ? 1 : 0.5, cursor: emailOk ? "pointer" : "not-allowed" }}>Send on WhatsApp</button>
      ) : (
        <div style={{ ...label, fontSize: 12.5, marginTop: 10, marginBottom: 0 }}>Add their phone above to send on WhatsApp.</div>
      )}
      <Button variant="ghost" onClick={async () => {
        if (!emailOk) { showToast("Add a valid client email first.", "warn"); return; }
        if (!(await saveInvite())) return;
        try { await navigator.clipboard.writeText(inviteMsg); showToast("Invite message copied."); }
        catch { showToast("Copy failed. Long-press the link above.", "warn"); }
      }} style={{ marginTop: 10, width: "100%" }}>Copy invite message</Button>
    </Card>
  );
}
