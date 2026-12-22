import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { coachModalBackdrop, coachPanelCard } from "../../components/ui/modal.js";
import { normalizeSlots, timeKey, useCoachLayout } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { startOfWeek, addDays, weekKey, weekRangeLabel, weekDays } from "../../lib/dateUtils.js";
import { upsertTrainerData, timeLabel } from "../../lib/clientData.js";
import { CLIENT_COLORS } from "../../lib/constants.js";
import { autoBookingsFor } from "./coachHelpers.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { inkOn } from "../../lib/colorUtils.js";
import { HeroCard, SectionCard } from "../../components/ui/DesignSystem.jsx";

function fieldLabel(text) {
  return <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 11, fontWeight: 500, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.14em" }}>{text}</div>;
}

export function Calendar({ clients, refresh: _refresh, user }) {
  const coachLayout = useCoachLayout();
  const fluid = coachLayout !== "phone";
  const [slots, setSlots] = useState(() => normalizeSlots(JSON.parse(localStorage.getItem("forge_time_slots") || "null")));
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("forge_calendar_zoom") || 1));
  const [bookings, setBookings] = useState([]);
  const [newSlot, setNewSlot] = useState("");
  const [draft, setDraft] = useState(null);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const days = weekDays(weekStart);
  const currentWeekKey = weekKey(weekStart);
  useEffect(() => { load(); }, []);
  async function load() { const uidVal = user?.id || (await supabase.auth.getUser()).data.user?.id; const { data } = await supabase.from("trainer_data").select("data").eq("trainer_id", uidVal).eq("section", "calendar").maybeSingle(); setBookings(data?.data?.bookings || []); }
  async function save(next) { setBookings(next); const uidVal = user?.id || (await supabase.auth.getUser()).data.user?.id; await upsertTrainerData(uidVal, "calendar", { bookings: next }); }
  function autoBookings() { return autoBookingsFor(clients, weekStart); }
  const all = [...autoBookings(), ...bookings.filter((b) => b.weekKey === currentWeekKey || days.some((d) => d.date === b.date))];
  function removeSlot(id) { const next = slots.filter((x) => x.id !== id); setSlots(next); localStorage.setItem("forge_time_slots", JSON.stringify(next)); }
  function addSlot() { if (!newSlot) return; const next = [...slots, { id: uid(), label: newSlot }]; setSlots(next); localStorage.setItem("forge_time_slots", JSON.stringify(next)); setNewSlot(""); }
  function openBooking(dayObj, slot, existing) { const b = existing || {}; const client = clients.find((c) => c.id === b.clientId) || clients[0]; setDraft({ id: b.id || null, weekKey: currentWeekKey, date: dayObj.date, day: dayObj.name, time: b.time || slot.label, type: b.type || "Client Session", clientId: b.clientId || client?.id || "", title: b.title || client?.name || "", color: b.color || client?.color || BRAND.blue, auto: !!b.auto }); }
  function saveDraft() { if (!draft?.title) { showToast("Add a booking name or choose a client.", "warn"); return; } const color = draft.type === "Free Trial" ? BRAND.yellow : draft.color; const clean = { ...draft, color, auto: false, id: draft.id?.startsWith("auto_") ? uid() : draft.id || uid() }; save([...(bookings.filter((x) => x.id !== draft.id)), clean]); setDraft(null); }
  const goWeek = (n) => setWeekStart((w) => addDays(w, n * 7));
  function setCalendarZoom(next) {
    const clean = Math.max(0.45, Math.min(1.8, Number(next)));
    setZoom(clean);
    localStorage.setItem("forge_calendar_zoom", String(clean));
  }
  const calendarCellHeight = zoom <= 0.7 ? 48 : zoom >= 1.25 ? 82 : 64;
  const calendarMinWidth = fluid ? 0 : zoom <= 0.75 ? 760 : 920;
  const trialsThisWeek = all.filter((b) => b.type === "Free Trial").length;
  const bookedDays = new Set(all.map((b) => b.date || b.day)).size;
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <HeroCard
        eyebrow={`Calendar · ${weekRangeLabel(weekStart)}`}
        value={`${all.length} session${all.length === 1 ? "" : "s"}`}
        support={all.length ? `Booked across ${bookedDays} day${bookedDays === 1 ? "" : "s"} this week. Tap any slot to book or reschedule.` : "Nothing booked this week yet. Tap any slot to add a session."}
        stats={[
          { label: "Booked", value: String(all.length) },
          { label: "Trials", value: String(trialsThisWeek) },
          { label: "Days used", value: `${bookedDays}/7` },
        ]}
      />
    <SectionCard title="Week view" sub={weekRangeLabel(weekStart)} className="h-scroll">
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <Button variant="dark" onClick={() => goWeek(-1)}>Previous Week</Button>
        <Button variant="dark" onClick={() => setWeekStart(startOfWeek(new Date()))}>This Week</Button>
        <Button variant="dark" onClick={() => goWeek(1)}>Next Week</Button>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
        <input value={newSlot} onChange={(e) => setNewSlot(e.target.value)} placeholder="Add time e.g. 6:30 PM" style={inputStyle({ maxWidth: 190 })} />
        <Button onClick={addSlot}>Add time</Button>
        {!fluid && <Button variant="dark" onClick={() => setCalendarZoom(zoom - 0.1)}>Zoom -</Button>}
        {!fluid && <input type="range" min="0.45" max="1.8" step="0.05" value={zoom} onChange={(e) => setCalendarZoom(e.target.value)} style={{ width: 180 }} />}
        {!fluid && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontWeight: 500, fontSize: 13 }}>{Math.round(zoom * 100)}%</div>}
        {!fluid && <Button variant="dark" onClick={() => setCalendarZoom(zoom + 0.1)}>Zoom +</Button>}
        {!fluid && <Button variant="ghost" onClick={() => setCalendarZoom(0.65)}>Fit Week</Button>}
        {!fluid && <Button variant="ghost" onClick={() => setCalendarZoom(1)}>Reset</Button>}
      </div>
      <div className="h-scroll" style={{ overflowY: "hidden", width: "100%" }}>
        <div style={fluid ? { width: "100%" } : { transform: `scale(${zoom})`, transformOrigin: "top left", width: `${100 / zoom}%`, minWidth: calendarMinWidth }} data-calendar-fluid={fluid ? "true" : "false"}>
          <table style={{ width: "100%", tableLayout: "fixed", borderCollapse: "separate", borderSpacing: zoom < 0.75 ? 4 : 6, minWidth: calendarMinWidth, fontFamily: BRAND.sans }}>
            <thead>
              <tr>
                <th style={{ width: fluid ? 64 : 90 }}></th>
                {days.map((d) => { const isToday = d.date === new Date().toISOString().slice(0, 10); return <th key={d.date} style={{ fontFamily: BRAND.display, color: isToday ? "var(--accent)" : BRAND.text, fontWeight: 700, letterSpacing: "-0.02em", fontSize: 13, paddingBottom: 4 }}>{d.label}</th>; })}
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot.id}>
                  <td style={{ color: BRAND.muted, fontWeight: 500, fontSize: 13, width: fluid ? 64 : 90 }}>
                    {timeLabel(slot.label)} <button onClick={() => removeSlot(slot.id)} style={{ background: "transparent", border: "none", color: BRAND.yellow, cursor: "pointer" }}>x</button>
                  </td>
                  {days.map((d) => {
                    const b = all.find((x) => (x.date === d.date || x.day === d.name) && timeKey(x.time) === timeKey(slot.label));
                    return (
                      <td key={d.date} onClick={() => openBooking(d, slot, b)} style={{ height: calendarCellHeight, background: b ? b.color : BRAND.card2, color: b ? inkOn(b.color) : BRAND.dim, border: d.date === new Date().toISOString().slice(0, 10) ? "2px solid var(--accent)" : `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 15, padding: zoom < 0.75 ? 5 : 8, cursor: "pointer", fontWeight: 500, verticalAlign: "top", overflow: "hidden" }}>
                        {b ? (
                          <>
                            <div style={{ fontSize: zoom < 0.75 ? 10 : 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.type === "Free Trial" ? "TRIAL" : b.title}</div>
                            <div style={{ fontSize: 10, opacity: .75 }}>{b.time}</div>
                          </>
                        ) : ""}
                        {b && !b.auto && <button onClick={(e) => { e.stopPropagation(); save(bookings.filter((x) => x.id !== b.id)); }} style={{ float: "right", background: "transparent", border: "none", color: "inherit", cursor: "pointer" }}>x</button>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {draft && (
        <div style={coachModalBackdrop(coachLayout)}>
          <Card style={coachPanelCard(coachLayout, 540)}>
            <div style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em", color: BRAND.text, marginBottom: 12 }}>{draft.auto ? "Reschedule" : "Book"} {draft.day} · {draft.time}</div>
            <label>
              {fieldLabel("TYPE")}
              <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value, color: e.target.value === "Free Trial" ? BRAND.yellow : draft.color })} style={inputStyle()}>
                <option>Client Session</option>
                <option>Free Trial</option>
                <option>Consultation</option>
              </select>
            </label>
            {draft.type !== "Free Trial" && (
              <label style={{ display: "block", marginTop: 10 }}>
                {fieldLabel("CLIENT")}
                <select value={draft.clientId} onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); setDraft({ ...draft, clientId: e.target.value, title: c?.name || draft.title, color: c?.color || draft.color }); }} style={inputStyle()}>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
            <Field label="Booking name" value={draft.title} onChange={(v) => setDraft({ ...draft, title: v })} />
            <label style={{ display: "block", marginTop: 10 }}>
              {fieldLabel("TIME")}
              <select value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} style={inputStyle()}>
                {slots.map((s) => <option key={s.id}>{s.label}</option>)}
              </select>
            </label>
            <div style={{ marginTop: 10 }}>
              {fieldLabel("COLOR")}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {CLIENT_COLORS.map((c) => (
                  <button key={c} disabled={draft.type === "Free Trial"} onClick={() => setDraft({ ...draft, color: c })} style={{ width: 34, height: 34, borderRadius: BRAND.radiusControl, border: draft.color === c ? `3px solid ${BRAND.text}` : `${BRAND.hairline} solid ${BRAND.line}`, background: draft.type === "Free Trial" ? BRAND.yellow : c, opacity: draft.type === "Free Trial" ? .45 : 1, cursor: "pointer" }} />
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <Button onClick={saveDraft} style={{ flex: 1 }}>Save booking</Button>
              <Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
            </div>
          </Card>
        </div>
      )}
    </SectionCard>
    </div>
  );
}
