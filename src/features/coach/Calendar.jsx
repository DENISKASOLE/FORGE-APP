// Coach calendar (Denis approved 2026-12-23): phone day agenda + tablet
// week grid, one merged truth (calendarModel.js). No zoom controls, no
// empty-cell wall: free time is one collapsed row, tablet shows working
// blocks only. Client app never renders this.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { coachModalBackdrop, coachPanelCard } from "../../components/ui/modal.js";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { useCoachLayout, useCoachDesktop } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { addDays, isoDate, startOfWeek, weekDays, weekRangeLabel, DAYS } from "../../lib/dateUtils.js";
import { upsertSection, upsertTrainerData, initials } from "../../lib/clientData.js";
import { DEFAULT_TIME_SLOTS } from "../../lib/constants.js";
import { inkOn } from "../../lib/colorUtils.js";
import { openWhatsApp } from "../../lib/externalLinks.js";
import {
  activePackage, packageLeft, sessionsLeft, spendSession, undoUse, cancelSession,
  usedEventFor, ledgerOf,
} from "../../lib/sessionLedger.js";
import { saveSessionState } from "../sessions/saveSessionState.js";
import {
  mergedBookings, activeBookings, conflictsFor, nearestFreeSlot, seriesOccurrences,
  packageWarning, paymentLabel, cancelPolicy, freeGaps, daySection, currentOrNext,
  minutesOf, timeFromMinutes, durationOf,
} from "./calendarModel.js";

const label = { fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 11, fontWeight: 700, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.14em" };
const pill = (active) => ({
  flex: 1, padding: "10px 14px", borderRadius: 999, border: "none", cursor: "pointer",
  fontFamily: BRAND.sans, fontSize: 14, fontWeight: 700,
  background: active ? "var(--btn-bg)" : "transparent", color: active ? "var(--btn-ink)" : BRAND.muted,
});
const chipBtn = (kind) => ({
  padding: "8px 13px", borderRadius: 999, border: `${BRAND.hairline} solid ${BRAND.line}`, cursor: "pointer",
  fontFamily: BRAND.sans, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap",
  ...(kind === "primary" ? { background: "var(--btn-bg)", color: "var(--btn-ink)", border: "none" }
    : kind === "wa" ? { background: "var(--green-bg)", color: "var(--green)", border: "none" }
    : kind === "danger" ? { background: "var(--red-bg)", color: "var(--red)", border: "none" }
    : { background: BRAND.card2, color: BRAND.text }),
});
const fmtDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const STATUS_TEXT = { done: "Done", cancelled: "Cancelled", late_cancel: "Late cancel, used", no_show: "No-show, used" };

export function Calendar({ clients = [], user, updateClient, initialBookings = null, now: nowProp = null }) {
  const coachLayout = useCoachLayout();
  const isPhone = coachLayout === "phone";
  // Dedicated desktop web (>=1180px): wider week grid + day rail.
  // Phone/tablet render exactly as before.
  const isDesktopWeb = useCoachDesktop();
  const now = nowProp || new Date();
  const todayISO = isoDate(now);
  const [bookings, setBookings] = useState(initialBookings || []);
  const [loaded, setLoaded] = useState(initialBookings != null);
  const [viewChoice, setView] = useState(null);
  const view = viewChoice || (isPhone ? "day" : "week");
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now));
  const [selected, setSelected] = useState(null); // booking shown in session sheet
  const [draft, setDraft] = useState(null); // booking / reschedule draft
  const touchX = useRef(null);

  useEffect(() => {
    if (initialBookings != null) return;
    let live = true;
    (async () => {
      const trainerId = user?.id || (await supabase.auth.getUser()).data.user?.id;
      if (!trainerId) return;
      const { data } = await supabase.from("trainer_data").select("data").eq("trainer_id", trainerId).eq("section", "calendar").maybeSingle();
      if (live) { setBookings(data?.data?.bookings || []); setLoaded(true); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = weekDays(weekStart);
  const week = useMemo(
    () => mergedBookings({ clients, bookings, from: days[0].date, to: days[6].date }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clients, bookings, weekStart],
  );
  const dayList = week.filter((b) => b.date === selectedDate);
  const highlight = currentOrNext(dayList, now);
  const gaps = freeGaps(dayList);
  const weekActive = activeBookings(week);

  async function saveBookings(next) {
    setBookings(next);
    if (initialBookings != null) return; // harness / tests: local only
    const trainerId = user?.id || (await supabase.auth.getUser()).data.user?.id;
    if (trainerId) await upsertTrainerData(trainerId, "calendar", { bookings: next });
  }
  // Persist a manual record for an auto occurrence (status / exception).
  function upsertManual(record) {
    const rest = bookings.filter((b) => b.id !== record.id);
    return saveBookings([...rest, record]);
  }
  function manualRecord(booking, patch = {}) {
    const { client: _client, ...rest } = booking;
    return {
      ...rest, ...patch,
      id: booking.auto ? uid() : booking.id,
      auto: false,
      ...(booking.auto ? { replaces: { clientId: booking.clientId, date: booking.date, time: booking.time } } : {}),
    };
  }

  function goWeek(n) {
    const next = addDays(weekStart, n * 7);
    setWeekStart(next);
    setSelectedDate(isoDate(addDays(new Date(`${selectedDate}T12:00:00`), n * 7)));
  }
  function pickDay(date) {
    setSelectedDate(date);
    setWeekStart(startOfWeek(new Date(`${date}T12:00:00`)));
  }
  function shiftDay(n) { pickDay(isoDate(addDays(new Date(`${selectedDate}T12:00:00`), n))); }

  /* ---------------- session actions ---------------- */
  async function checkIn(booking) {
    const client = booking.client;
    if (!client) return;
    const used = usedEventFor(client, booking.date, booking.time);
    if (used) {
      await saveSessionState(client, undoUse(client, used.id), updateClient);
      if (!booking.auto) await upsertManual(manualRecord(booking, { status: "scheduled" }));
      showToast(`${client.name}: check-in undone, session returned`, "success");
    } else {
      const { client: next } = spendSession(client, { date: booking.date, time: booking.time });
      await saveSessionState(client, next, updateClient);
      if (!booking.auto) await upsertManual(manualRecord(booking, { status: "done" }));
      showToast(`${client.name}: checked in, ${sessionsLeft(next)} left`, "success");
    }
    setSelected(null);
  }

  function whatsapp(booking) {
    const client = booking.client;
    if (!client?.phone) { showToast("No phone number saved for this client.", "warn"); return; }
    const first = String(client.name || "").split(" ")[0];
    openWhatsApp(client.phone, { text: `Hi ${first}, reminder: your session is ${fmtDay(booking.date)} at ${booking.time}. See you there!` });
  }

  async function noShow(booking) {
    const client = booking.client;
    if (!client) return;
    if (!(await confirmDialog(`${client.name} did not show for ${fmtDay(booking.date)} ${booking.time}? This uses 1 session from their package.`, { confirmLabel: "No-show, use session", danger: true }))) return;
    if (!usedEventFor(client, booking.date, booking.time)) {
      const { client: next } = spendSession(client, { date: booking.date, time: booking.time, reason: "manual" });
      await saveSessionState(client, next, updateClient);
    }
    await upsertManual(manualRecord(booking, { status: "no_show" }));
    showToast(`${client.name}: no-show recorded, session used`, "success");
    setSelected(null);
  }

  async function cancelBooking(booking, scope = "this") {
    const policy = cancelPolicy(booking, now);
    const seriesNote = booking.seriesId && scope !== "this" ? ` This cancels ${scope === "following" ? "this and following sessions" : "the whole series"}.` : "";
    if (!(await confirmDialog(`Cancel ${booking.title} ${fmtDay(booking.date)} ${booking.time}? ${policy.text}${seriesNote}`, { confirmLabel: "Cancel session", cancelLabel: "Keep it", danger: policy.deducts }))) return;
    const client = booking.client;
    if (client && policy.deducts && !usedEventFor(client, booking.date, booking.time)) {
      const { client: next } = spendSession(client, { date: booking.date, time: booking.time, reason: "late_cancel" });
      await saveSessionState(client, next, updateClient);
    } else if (client && !policy.deducts) {
      await saveSessionState(client, cancelSession(client, { date: booking.date, time: booking.time, by: "coach" }), updateClient);
    }
    let next = [...bookings];
    const mark = (b) => ({ ...b, status: policy.deducts && b.id === booking.id ? "late_cancel" : "cancelled" });
    if (booking.seriesId && scope !== "this") {
      next = next.map((b) => (b.seriesId === booking.seriesId && (scope === "all" || b.date >= booking.date) ? mark(b) : b));
    } else if (!booking.auto) {
      next = next.map((b) => (b.id === booking.id ? mark(b) : b));
    } else {
      next = [...next, manualRecord(booking, { status: policy.deducts ? "late_cancel" : "cancelled" })];
    }
    await saveBookings(next);
    showToast(policy.deducts ? "Cancelled inside 10 hours, session used" : "Cancelled, session returned", "success");
    setSelected(null);
  }

  /* ---------------- booking draft ---------------- */
  function openBook({ date = selectedDate, time = "6:00 PM", type = "Client Session" } = {}) {
    const client = clients.find((c) => (c.clientType || "1:1") === "1:1") || clients[0];
    setDraft({
      mode: "book", type, clientId: client?.id || "", title: type === "Block" ? "Blocked" : client?.name || "",
      date, time, duration: 60, repeat: false, repeatDays: [DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7]],
      count: 8, remind24: true, remind1: true, scope: "this",
    });
  }
  function openReschedule(booking) {
    setSelected(null);
    setDraft({
      mode: "reschedule", booking, type: booking.type || "Client Session",
      clientId: booking.clientId || "", title: booking.title,
      date: booking.date, time: booking.time, duration: durationOf(booking),
      repeat: false, repeatDays: [], count: 1, remind24: true, remind1: true, scope: "this",
    });
  }

  const draftClient = draft ? clients.find((c) => c.id === draft.clientId) : null;
  const draftOccurrences = draft
    ? (draft.mode === "book" && draft.repeat
      ? seriesOccurrences({ startDate: draft.date, days: draft.repeatDays, count: draft.count, time: draft.time, duration: draft.duration })
      : [{ date: draft.date, day: DAYS[(new Date(`${draft.date}T12:00:00`).getDay() + 6) % 7], time: draft.time, duration: draft.duration }])
    : [];
  const draftExisting = draft ? mergedBookings({
    clients, bookings,
    from: draftOccurrences[0]?.date || draft.date,
    to: draftOccurrences[draftOccurrences.length - 1]?.date || draft.date,
  }) : [];
  const draftConflicts = draft ? draftOccurrences.flatMap((o) =>
    conflictsFor({ ...o, id: draft.mode === "reschedule" ? draft.booking.id : "__new" }, draftExisting)
      .filter((b) => !(draft.mode === "reschedule" && b.date === draft.booking.date && minutesOf(b.time) === minutesOf(draft.booking.time) && b.clientId === draft.booking.clientId))
      .map((b) => ({ occurrence: o, clash: b }))) : [];
  const draftWarning = draft && draft.type === "Client Session" ? packageWarning(draftClient, draftOccurrences.length) : null;

  async function saveDraft() {
    if (!draft) return;
    if (draft.type !== "Block" && !draft.title.trim()) { showToast("Choose a client or add a name.", "warn"); return; }
    if (draftConflicts.length) {
      const free = nearestFreeSlot(draftOccurrences[0], draftExisting);
      showToast(`Clashes with ${draftConflicts[0].clash.title} ${fmtDay(draftConflicts[0].occurrence.date)} ${draftConflicts[0].clash.time}.${free ? ` Nearest free: ${free}.` : ""}`, "warn");
      return;
    }
    if (draft.mode === "reschedule") {
      const b = draft.booking;
      const dateShift = Math.round((new Date(`${draft.date}T12:00:00`) - new Date(`${b.date}T12:00:00`)) / 86400000);
      if (b.auto && draft.scope === "all" && draftClient) {
        // Whole recurring series: move the client's weekly schedule itself.
        const schedule = (draftClient.schedule || []).map((s) =>
          (s.day === b.day && minutesOf(s.time) === minutesOf(b.time)
            ? { ...s, day: DAYS[(new Date(`${draft.date}T12:00:00`).getDay() + 6) % 7], time: draft.time, duration: draft.duration }
            : s));
        await upsertSection(draftClient.id, "sessions", { schedule, checkIns: draftClient.legacyCheckIns || [], sessions: draftClient.sessions || 0 });
        updateClient?.({ ...draftClient, schedule });
        showToast("Weekly series moved", "success");
      } else if (b.seriesId && draft.scope !== "this") {
        const next = bookings.map((x) => (x.seriesId === b.seriesId && (draft.scope === "all" || x.date >= b.date)
          ? { ...x, date: isoDate(addDays(new Date(`${x.date}T12:00:00`), dateShift)), day: DAYS[(addDays(new Date(`${x.date}T12:00:00`), dateShift).getDay() + 6) % 7], time: draft.time, duration: draft.duration }
          : x));
        await saveBookings(next);
        showToast("Series rescheduled", "success");
      } else {
        await upsertManual(manualRecord(b, {
          date: draft.date, day: DAYS[(new Date(`${draft.date}T12:00:00`).getDay() + 6) % 7],
          time: draft.time, duration: draft.duration, status: "scheduled",
        }));
        showToast("Session rescheduled", "success");
      }
      pickDay(draft.date);
      setDraft(null);
      return;
    }
    const seriesId = draft.repeat ? uid() : null;
    const color = draft.type === "Free Trial" ? "var(--yellow)" : draft.type === "Block" ? "var(--ink-3)" : draftClient?.color;
    const records = draftOccurrences.map((o) => ({
      id: uid(), seriesId, date: o.date, day: o.day, time: o.time, duration: o.duration,
      type: draft.type, clientId: draft.type === "Block" ? "" : draft.clientId,
      title: draft.type === "Block" ? (draft.title.trim() || "Blocked") : draft.title.trim(),
      color, status: "scheduled", remind24: draft.remind24, remind1: draft.remind1,
    }));
    await saveBookings([...bookings, ...records]);
    showToast(records.length > 1 ? `${records.length} sessions booked, ends ${fmtDay(records[records.length - 1].date)}` : "Session booked", "success");
    pickDay(draft.date);
    setDraft(null);
  }

  /* ---------------- drag (tablet / mouse) ---------------- */
  function onDropSession(e, date, time) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/forge-booking");
    const booking = week.find((b) => b.id === id);
    if (!booking || (booking.date === date && minutesOf(booking.time) === minutesOf(time))) return;
    const existing = mergedBookings({ clients, bookings, from: date, to: date });
    const clash = conflictsFor({ ...booking, date, time }, existing)
      .filter((b) => !(b.date === booking.date && minutesOf(b.time) === minutesOf(booking.time) && b.clientId === booking.clientId));
    if (clash.length) {
      const free = nearestFreeSlot({ ...booking, date, time }, existing);
      showToast(`Clashes with ${clash[0].title} at ${clash[0].time}.${free ? ` Nearest free: ${free}.` : ""} Not moved.`, "warn");
      return;
    }
    upsertManual(manualRecord(booking, {
      date, day: DAYS[(new Date(`${date}T12:00:00`).getDay() + 6) % 7], time, status: "scheduled",
    }));
    showToast(`${booking.title} moved to ${fmtDay(date)} ${time}`, "success");
  }
  const dragProps = (booking) => ({
    draggable: booking.status === "scheduled",
    onDragStart: (e) => e.dataTransfer.setData("text/forge-booking", booking.id),
  });

  /* ---------------- pieces ---------------- */
  function SessionRow({ booking }) {
    const client = booking.client;
    const done = booking.status === "done";
    const dead = ["cancelled", "late_cancel", "no_show"].includes(booking.status);
    const pay = client ? paymentLabel(client) : "";
    return (
      <div {...dragProps(booking)} onClick={() => setSelected(booking)} role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") setSelected(booking); }}
        style={{
          display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", cursor: "pointer",
          background: BRAND.card, borderRadius: 16, opacity: dead ? 0.55 : 1,
          border: highlight?.id === booking.id ? "2px solid var(--accent)" : `${BRAND.hairline} solid ${BRAND.line}`,
        }}>
        <div style={{ width: 52, flexShrink: 0 }}>
          <div style={{ fontFamily: BRAND.display, fontWeight: 700, fontSize: 15, color: BRAND.text }}>{booking.time.replace(/\s?(AM|PM)$/i, "")}</div>
          <div style={{ fontSize: 11, color: BRAND.muted, fontWeight: 700 }}>{/PM$/i.test(booking.time) ? "PM" : "AM"} · {durationOf(booking)}m</div>
        </div>
        <div style={{ width: 38, height: 38, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: booking.color || BRAND.card2, color: inkOn(booking.color || "#888"), fontWeight: 800, fontSize: 13 }}>
          {initials(booking.title)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: dead ? "line-through" : "none" }}>
            {booking.type === "Free Trial" ? `Trial · ${booking.title}` : booking.title}
          </div>
          <div style={{ fontSize: 12.5, color: pay === "Payment due" ? "var(--red)" : pay === "Renew soon" ? "var(--yellow)" : BRAND.muted, fontWeight: 600 }}>
            {client ? `${sessionsLeft(client)} left · ${pay}` : booking.type}
            {booking.seriesId ? " · series" : booking.auto ? " · weekly" : ""}
          </div>
        </div>
        {done ? <span style={{ ...chipBtn(), color: "var(--green)", background: "var(--green-bg)", border: "none" }}>Done</span>
          : dead ? <span style={{ fontSize: 12, fontWeight: 700, color: BRAND.muted }}>{STATUS_TEXT[booking.status]}</span>
          : highlight?.id === booking.id
            ? <button type="button" style={chipBtn("primary")} onClick={(e) => { e.stopPropagation(); checkIn(booking); }}>Check in</button>
            : client?.phone
              ? <button type="button" style={chipBtn("wa")} onClick={(e) => { e.stopPropagation(); whatsapp(booking); }}>WhatsApp</button>
              : <span style={{ color: BRAND.dim, fontSize: 18 }}>›</span>}
      </div>
    );
  }

  function DayAgenda() {
    const sections = ["Morning", "Afternoon", "Evening"]
      .map((name) => ({ name, list: dayList.filter((b) => daySection(b) === name) }))
      .filter((s) => s.list.length);
    if (!loaded) return <Card flat><div style={{ color: BRAND.muted }}>Loading calendar…</div></Card>;
    if (!dayList.length) {
      return (
        <Card flat style={{ textAlign: "center", padding: 26 }}>
          <div style={{ fontFamily: BRAND.display, fontWeight: 700, fontSize: 17, color: BRAND.text }}>Nothing booked {fmtDay(selectedDate)}</div>
          <div style={{ color: BRAND.muted, fontSize: 13.5, margin: "6px 0 14px" }}>The whole day is free.</div>
          <Button onClick={() => openBook({ date: selectedDate })}>+ Book session</Button>
        </Card>
      );
    }
    return (
      <div style={{ display: "grid", gap: 14 }}>
        {sections.map((section) => (
          <div key={section.name} style={{ display: "grid", gap: 8 }}>
            <div style={label}>{section.name}</div>
            {section.list.map((booking) => (
              <div key={booking.id} style={{ display: "grid", gap: 8 }}>
                {SessionRow({ booking })}
                {gaps.filter((g) => g.afterId === booking.id).map((g) => (
                  <button key={`${g.from}-${g.to}`} type="button" onClick={() => openBook({ date: selectedDate, time: g.from })}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "11px 14px", borderRadius: 16, cursor: "pointer", textAlign: "left", background: "transparent", border: `1.5px dashed var(--line-strong)`, fontFamily: BRAND.sans }}>
                    <span>
                      <span style={{ fontWeight: 700, fontSize: 14, color: BRAND.text }}>Free {g.from} – {g.to}</span>
                      <span style={{ display: "block", fontSize: 12, color: BRAND.muted, marginTop: 2 }}>Tap to book or block time</span>
                    </span>
                    <span style={chipBtn("primary")}>+ Book</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  function WeekSummaries() {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        {days.map((d) => {
          const list = activeBookings(week.filter((b) => b.date === d.date));
          const first = list[0]; const last = list[list.length - 1];
          return (
            <button key={d.date} type="button" onClick={() => { pickDay(d.date); setView("day"); }}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "13px 14px", borderRadius: 16, cursor: "pointer", textAlign: "left", fontFamily: BRAND.sans, background: BRAND.card, border: d.date === todayISO ? "2px solid var(--accent)" : `${BRAND.hairline} solid ${BRAND.line}` }}>
              <span>
                <span style={{ fontWeight: 700, fontSize: 15, color: BRAND.text }}>{fmtDay(d.date)}{d.date === todayISO ? " · Today" : ""}</span>
                <span style={{ display: "block", fontSize: 12.5, color: BRAND.muted, marginTop: 2 }}>
                  {list.length ? `${list.length} session${list.length === 1 ? "" : "s"} · ${first.time} – ${timeFromMinutes(minutesOf(last.time) + durationOf(last))}` : "Free all day"}
                </span>
              </span>
              <span style={{ color: BRAND.dim, fontSize: 18 }}>›</span>
            </button>
          );
        })}
      </div>
    );
  }

  function WeekGrid() {
    const times = [...new Set(weekActive.map((b) => minutesOf(b.time)))].sort((a, b) => a - b);
    const morning = times.filter((t) => t < 12 * 60);
    const midday = times.filter((t) => t >= 12 * 60 && t < 17 * 60);
    const evening = times.filter((t) => t >= 17 * 60);
    const lastMorningEnd = morning.length ? Math.max(...weekActive.filter((b) => minutesOf(b.time) < 12 * 60).map((b) => minutesOf(b.time) + durationOf(b))) : null;
    const firstEvening = evening.length ? Math.min(...evening) : null;
    const showFreeBand = !midday.length && lastMorningEnd != null && firstEvening != null && firstEvening - lastMorningEnd >= 120;
    const rows = [
      ...morning.map((t) => ({ kind: "time", mins: t })),
      ...midday.map((t) => ({ kind: "time", mins: t })),
      ...(showFreeBand ? [{ kind: "free", from: lastMorningEnd, to: firstEvening }] : []),
      ...evening.map((t) => ({ kind: "time", mins: t })),
    ];
    if (!rows.length) return <DayAgenda />;
    const cell = { minHeight: isDesktopWeb ? 68 : 54, borderRadius: 12, padding: 3 };
    return (
      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: `58px repeat(7, minmax(${isDesktopWeb ? 128 : 104}px, 1fr))`, gap: 6, minWidth: isDesktopWeb ? 960 : 820 }}>
          <div />
          {days.map((d) => (
            <button key={d.date} type="button" onClick={() => { pickDay(d.date); setView("day"); }}
              style={{ padding: "8px 4px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: BRAND.sans, fontWeight: 700, fontSize: 13, background: d.date === todayISO ? "var(--btn-bg)" : "transparent", color: d.date === todayISO ? "var(--btn-ink)" : BRAND.text }}>
              {d.name} {new Date(`${d.date}T12:00:00`).getDate()}
              <span style={{ display: "block", fontSize: 11, fontWeight: 600, opacity: 0.75 }}>{activeBookings(week.filter((b) => b.date === d.date)).length} sessions</span>
            </button>
          ))}
          {rows.map((row) => row.kind === "free" ? (
            <div key="free" style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 12, padding: "4px 2px" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: BRAND.muted, width: 52 }}>{timeFromMinutes(row.from).replace(":00", "")}</span>
              <button type="button" onClick={() => openBook({ date: selectedDate, time: timeFromMinutes(row.from) })}
                style={{ flex: 1, padding: "9px 14px", borderRadius: 12, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, letterSpacing: "0.08em", color: BRAND.muted, background: "transparent", border: "1.5px dashed var(--line-strong)" }}>
                FREE {timeFromMinutes(row.from)} – {timeFromMinutes(row.to)} · tap to book or block
              </button>
            </div>
          ) : (
            <Fragment key={`row-${row.mins}`}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: BRAND.muted, paddingTop: 8 }}>{timeFromMinutes(row.mins).replace(/\s?(AM|PM)$/i, "")}<span style={{ display: "block", fontSize: 10 }}>{row.mins >= 720 ? "PM" : "AM"}</span></div>
              {days.map((d) => {
                const here = week.filter((b) => b.date === d.date && minutesOf(b.time) === row.mins);
                return (
                  <div key={`${d.date}-${row.mins}`} style={cell}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => onDropSession(e, d.date, timeFromMinutes(row.mins))}
                    onClick={() => { if (!here.length) openBook({ date: d.date, time: timeFromMinutes(row.mins) }); }}>
                    {here.map((b) => (
                      <div key={b.id} {...dragProps(b)} onClick={(e) => { e.stopPropagation(); setSelected(b); }} role="button" tabIndex={0}
                        style={{ borderRadius: 11, padding: "7px 9px", cursor: "pointer", marginBottom: 4, background: b.color || BRAND.card2, color: inkOn(b.color || "#888"), opacity: ["cancelled", "late_cancel", "no_show"].includes(b.status) ? 0.5 : 1, outline: highlight?.id === b.id ? "2px solid var(--accent)" : "none" }}>
                        <div style={{ fontWeight: 700, fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.title}</div>
                        <div style={{ fontSize: 10.5, opacity: 0.8 }}>{durationOf(b)} min{b.status !== "scheduled" ? ` · ${STATUS_TEXT[b.status] || b.status}` : ""}</div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 10 }}>Drag a session to another day or time. A clash is refused with the nearest free slot, never double-booked.</div>
      </div>
    );
  }

  /* ---------------- sheets ---------------- */
  function SessionSheet() {
    const booking = selected;
    if (!booking) return null;
    const client = booking.client;
    const pkg = client ? activePackage(client) : null;
    const policy = cancelPolicy(booking, now);
    const lastUsed = client ? [...ledgerOf(client).events].filter((e) => e.type === "used").sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] : null;
    const series = booking.seriesId ? bookings.filter((b) => b.seriesId === booking.seriesId) : [];
    const row = (k, v) => (
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "11px 13px", borderRadius: 13, background: BRAND.card2, fontSize: 14 }}>
        <span style={{ color: BRAND.muted, fontWeight: 600 }}>{k}</span><span style={{ fontWeight: 700, color: BRAND.text, textAlign: "right" }}>{v}</span>
      </div>
    );
    return (
      <div style={coachModalBackdrop(coachLayout)} onClick={() => setSelected(null)}>
        <div onClick={(e) => e.stopPropagation()}><Card flat style={coachPanelCard(coachLayout, 520)}>
          <div style={{ fontFamily: BRAND.display, fontSize: 21, fontWeight: 800, color: BRAND.text }}>{booking.title} · {fmtDay(booking.date)} {booking.time}</div>
          <div style={{ color: BRAND.muted, fontSize: 13, margin: "4px 0 14px" }}>
            {durationOf(booking)} min · {booking.type}{booking.auto ? " · weekly recurring" : series.length ? ` · series of ${series.length}, ends ${fmtDay(series[series.length - 1].date)}` : ""}
            {booking.status !== "scheduled" ? ` · ${STATUS_TEXT[booking.status] || booking.status}` : ""}
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {client && row("Package", pkg ? `${packageLeft(pkg)} of ${pkg.total} sessions left` : "No package")}
            {client && row("Payment", paymentLabel(client))}
            {lastUsed && row("Last session used", `${fmtDay(lastUsed.date)}${lastUsed.time ? ` · ${lastUsed.time}` : ""}`)}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
            {client && booking.status !== "no_show" && (
              <Button onClick={() => checkIn(booking)} style={{ flex: 1, minWidth: 140 }}>{booking.status === "done" ? "Undo check-in" : "Check in"}</Button>
            )}
            {client?.phone && <button type="button" style={{ ...chipBtn("wa"), padding: "13px 16px", fontSize: 14 }} onClick={() => whatsapp(booking)}>WhatsApp remind</button>}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" style={{ ...chipBtn(), flex: 1 }} onClick={() => openReschedule(booking)}>Reschedule</button>
            {client && booking.status === "scheduled" && <button type="button" style={{ ...chipBtn(), flex: 1 }} onClick={() => noShow(booking)}>No-show</button>}
            {booking.status === "scheduled" && <button type="button" style={{ ...chipBtn("danger"), flex: 1 }} onClick={() => cancelBooking(booking)}>Cancel</button>}
          </div>
          {booking.seriesId && booking.status === "scheduled" && (
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" style={{ ...chipBtn(), flex: 1 }} onClick={() => cancelBooking(booking, "following")}>Cancel this + following</button>
              <button type="button" style={{ ...chipBtn(), flex: 1 }} onClick={() => cancelBooking(booking, "all")}>Cancel whole series</button>
            </div>
          )}
          <div style={{ color: policy.deducts ? "var(--yellow)" : BRAND.muted, fontSize: 12.5, lineHeight: 1.5, marginTop: 14 }}>
            {policy.text} No-show deducts 1 session.
          </div>
          <Button variant="ghost" onClick={() => setSelected(null)} style={{ width: "100%", marginTop: 10 }}>Close</Button>
        </Card></div>
      </div>
    );
  }

  function BookSheet() {
    if (!draft) return null;
    const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
    const isReschedule = draft.mode === "reschedule";
    const free = draftConflicts.length ? nearestFreeSlot(draftOccurrences[0], draftExisting) : null;
    return (
      <div style={coachModalBackdrop(coachLayout)} onClick={() => setDraft(null)}>
        <div onClick={(e) => e.stopPropagation()}><Card flat style={coachPanelCard(coachLayout, 560)}>
          <div style={{ fontFamily: BRAND.display, fontSize: 21, fontWeight: 800, color: BRAND.text }}>
            {isReschedule ? `Reschedule ${draft.title}` : draft.type === "Block" ? "Block time" : "Book session"}
          </div>
          <div style={{ color: BRAND.muted, fontSize: 13, margin: "4px 0 14px" }}>{fmtDay(draft.date)} · {draft.time} · {draft.duration} min</div>
          <div style={{ display: "grid", gap: 12 }}>
            {!isReschedule && (
              <div>
                <div style={label}>Type</div>
                <div style={{ display: "flex", gap: 6, background: BRAND.card2, borderRadius: 999, padding: 4 }}>
                  {["Client Session", "Free Trial", "Block"].map((t) => (
                    <button key={t} type="button" style={pill(draft.type === t)} onClick={() => set({ type: t, title: t === "Block" ? "Blocked" : draftClient?.name || draft.title })}>{t === "Client Session" ? "Session" : t}</button>
                  ))}
                </div>
              </div>
            )}
            {draft.type !== "Block" && !isReschedule && (
              <label><div style={label}>Client</div>
                <select value={draft.clientId} onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); set({ clientId: e.target.value, title: c?.name || draft.title }); }} style={inputStyle()}>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name} · {sessionsLeft(c)} left</option>)}
                </select>
              </label>
            )}
            {draft.type === "Block" && (
              <label><div style={label}>Block name</div>
                <input value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="Lunch, travel, off…" style={inputStyle()} />
              </label>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label><div style={label}>Date</div>
                <input type="date" value={draft.date} onChange={(e) => e.target.value && set({ date: e.target.value })} style={inputStyle()} />
              </label>
              <label><div style={label}>Time</div>
                <select value={draft.time} onChange={(e) => set({ time: e.target.value })} style={inputStyle()}>
                  {[...new Set([draft.time, ...DEFAULT_TIME_SLOTS])].sort((a, b) => minutesOf(a) - minutesOf(b)).map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            </div>
            <label><div style={label}>Duration</div>
              <select value={draft.duration} onChange={(e) => set({ duration: Number(e.target.value) })} style={inputStyle()}>
                {[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </label>
            {isReschedule && (draft.booking.seriesId || draft.booking.auto) && (
              <label><div style={label}>Apply to</div>
                <select value={draft.scope} onChange={(e) => set({ scope: e.target.value })} style={inputStyle()}>
                  <option value="this">This session only</option>
                  {draft.booking.seriesId && <option value="following">This + following</option>}
                  <option value="all">{draft.booking.auto ? "Whole weekly series" : "Whole series"}</option>
                </select>
              </label>
            )}
            {!isReschedule && draft.type !== "Block" && (
              <>
                <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 700, color: BRAND.text }}>
                  <input type="checkbox" checked={draft.repeat} onChange={(e) => set({ repeat: e.target.checked })} style={{ width: 19, height: 19 }} />
                  Repeat weekly
                </label>
                {draft.repeat && (
                  <>
                    <div>
                      <div style={label}>Days</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {DAYS.map((d) => {
                          const on = draft.repeatDays.includes(d);
                          return <button key={d} type="button" onClick={() => set({ repeatDays: on ? draft.repeatDays.filter((x) => x !== d) : [...draft.repeatDays, d] })}
                            style={{ padding: "9px 13px", borderRadius: 999, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 13, fontWeight: 700, border: on ? "none" : `${BRAND.hairline} solid ${BRAND.line}`, background: on ? "var(--btn-bg)" : BRAND.card2, color: on ? "var(--btn-ink)" : BRAND.text }}>{d}</button>;
                        })}
                      </div>
                    </div>
                    <label><div style={label}>Ends after</div>
                      <select value={draft.count} onChange={(e) => set({ count: Number(e.target.value) })} style={inputStyle()}>
                        {[4, 6, 8, 10, 12, 16, 20, 24, 36].map((n) => <option key={n} value={n}>{n} sessions</option>)}
                      </select>
                    </label>
                    <div style={{ color: BRAND.muted, fontSize: 13 }}>
                      {draftOccurrences.length} sessions · {fmtDay(draftOccurrences[0].date)} to {fmtDay(draftOccurrences[draftOccurrences.length - 1].date)}
                    </div>
                  </>
                )}
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  {[["remind24", "WhatsApp 24h before"], ["remind1", "WhatsApp 1h before"]].map(([key, text]) => (
                    <label key={key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600, color: BRAND.text }}>
                      <input type="checkbox" checked={draft[key]} onChange={(e) => set({ [key]: e.target.checked })} style={{ width: 18, height: 18 }} />{text}
                    </label>
                  ))}
                </div>
                <div style={{ color: BRAND.muted, fontSize: 12 }}>Reminder preference is saved on the booking. Forge has no automatic sender yet, so send from the session's WhatsApp button.</div>
              </>
            )}
            {draftWarning && (
              <div style={{ padding: "12px 14px", borderRadius: 14, background: "var(--yellow-bg)", color: "var(--yellow)", fontSize: 13.5, fontWeight: 700, lineHeight: 1.45 }}>
                {draftWarning.text} Book anyway, or remind them to renew first.
                {draftClient?.phone && (
                  <button type="button" style={{ ...chipBtn("wa"), display: "block", marginTop: 9 }}
                    onClick={() => openWhatsApp(draftClient.phone, { text: `Hi ${String(draftClient.name).split(" ")[0]}, you have ${draftWarning.left} session${draftWarning.left === 1 ? "" : "s"} left. Shall we renew your package so we can book the next block?` })}>
                    WhatsApp renewal reminder
                  </button>
                )}
              </div>
            )}
            {draftConflicts.length > 0 && (
              <div style={{ padding: "12px 14px", borderRadius: 14, background: "var(--red-bg)", color: "var(--red)", fontSize: 13.5, fontWeight: 700, lineHeight: 1.45 }}>
                Clashes with {draftConflicts[0].clash.title} {fmtDay(draftConflicts[0].occurrence.date)} at {draftConflicts[0].clash.time}.
                {free && <button type="button" style={{ ...chipBtn(), display: "block", marginTop: 9 }} onClick={() => set({ time: free })}>Use nearest free slot · {free}</button>}
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <Button onClick={saveDraft} disabled={draftConflicts.length > 0} style={{ flex: 1 }}>
              {isReschedule ? "Save new time" : draft.repeat ? `Book ${draftOccurrences.length} sessions` : draft.type === "Block" ? "Block time" : "Book session"}
            </Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </Card></div>
      </div>
    );
  }

  /* ---------------- screen ---------------- */
  return (
    <div style={{ display: "grid", gap: 14, fontFamily: BRAND.sans }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current == null || view !== "day") return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 70) shiftDay(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontFamily: BRAND.display, fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", color: BRAND.text }}>Calendar</div>
          <div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            {view === "day" ? `${fmtDay(selectedDate)} · ${activeBookings(dayList).length} sessions` : `${weekRangeLabel(weekStart)} · ${weekActive.length} sessions`}
          </div>
        </div>
        <Button onClick={() => openBook()} style={{ padding: "11px 18px" }}>+ Book{isPhone ? "" : " session"}</Button>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 4, background: BRAND.card2, borderRadius: 999, padding: 4, flex: isPhone ? 1 : "0 0 240px" }}>
          <button type="button" style={pill(view === "day")} onClick={() => setView("day")}>Day</button>
          <button type="button" style={pill(view === "week")} onClick={() => setView("week")}>Week</button>
        </div>
        <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <button type="button" style={chipBtn()} onClick={() => goWeek(-1)} aria-label="Previous week">‹ Week</button>
          <button type="button" style={chipBtn()} onClick={() => pickDay(todayISO)}>Today</button>
          <button type="button" style={chipBtn()} onClick={() => goWeek(1)} aria-label="Next week">Week ›</button>
        </div>
      </div>

      {(isPhone || view === "day") && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {days.map((d) => {
          const count = activeBookings(week.filter((b) => b.date === d.date)).length;
          const active = d.date === selectedDate;
          return (
            <button key={d.date} type="button" onClick={() => { pickDay(d.date); if (view === "week" && isPhone) setView("day"); }}
              style={{ padding: "9px 2px", borderRadius: 14, cursor: "pointer", fontFamily: BRAND.sans, border: d.date === todayISO && !active ? "1.5px solid var(--accent)" : `${BRAND.hairline} solid ${BRAND.line}`, background: active ? "var(--btn-bg)" : BRAND.card, color: active ? "var(--btn-ink)" : BRAND.text }}>
              <span style={{ display: "block", fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.8 }}>{d.name}</span>
              <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 17, fontWeight: 800, lineHeight: 1.15 }}>{new Date(`${d.date}T12:00:00`).getDate()}</span>
              <span style={{ display: "block", fontSize: 10.5, fontWeight: 600, opacity: 0.75 }}>{count || "·"}</span>
            </button>
          );
        })}
      </div>
      )}

      {isDesktopWeb ? (
        <div data-desktop-calendar="true" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 14, alignItems: "start" }}>
          <div style={{ minWidth: 0 }}>{view === "day" ? DayAgenda() : WeekGrid()}</div>
          <aside style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", overflow: "hidden", position: "sticky", top: 76 }} aria-label="Selected day">
            <div style={{ padding: "14px 16px 10px", borderBottom: `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
              <div style={{ fontFamily: BRAND.display, fontSize: 16, fontWeight: 800, color: BRAND.text }}>{fmtDay(selectedDate)}{selectedDate === todayISO ? " · Today" : ""}</div>
              <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 500, marginTop: 2 }}>{activeBookings(dayList).length} sessions · {weekActive.length} this week</div>
            </div>
            {dayList.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5, padding: "14px 16px" }}>Nothing booked. The whole day is free.</div>}
            {dayList.map((b, i) => (
              <button key={b.id} type="button" className="desktop-row" onClick={() => setSelected(b)}
                style={{ fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", background: "transparent", border: "none", borderBottom: i === dayList.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box", opacity: ["cancelled", "late_cancel", "no_show"].includes(b.status) ? 0.55 : 1 }}>
                <span style={{ width: 58, flexShrink: 0, color: BRAND.muted, fontSize: 12, fontWeight: 700 }}>{b.time}</span>
                <span style={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: b.color || BRAND.card2, color: inkOn(b.color || "#888"), fontWeight: 800, fontSize: 11 }}>{initials(b.title)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.title}</span>
                  <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5 }}>{durationOf(b)} min{b.status !== "scheduled" ? ` · ${STATUS_TEXT[b.status] || b.status}` : ""}</span>
                </span>
              </button>
            ))}
            <div style={{ padding: 14, display: "grid", gap: 8 }}>
              <Button onClick={() => openBook({ date: selectedDate })}>+ Book session</Button>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 }}>
                {days.map((d) => (
                  <button key={d.date} type="button" onClick={() => pickDay(d.date)} aria-label={fmtDay(d.date)}
                    style={{ fontFamily: BRAND.sans, padding: "7px 0", borderRadius: 10, cursor: "pointer", fontSize: 11, fontWeight: 700, border: `${BRAND.hairline} solid ${BRAND.line}`, background: d.date === selectedDate ? "var(--btn-bg)" : "transparent", color: d.date === selectedDate ? "var(--btn-ink)" : BRAND.muted }}>
                    {d.name.slice(0, 1)}<span style={{ display: "block", fontSize: 12 }}>{new Date(`${d.date}T12:00:00`).getDate()}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      ) : view === "day" ? DayAgenda() : isPhone ? WeekSummaries() : WeekGrid()}
      {SessionSheet()}
      {BookSheet()}
    </div>
  );
}
