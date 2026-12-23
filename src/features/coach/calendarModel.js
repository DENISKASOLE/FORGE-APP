// Coach calendar: one merged truth from the three existing stores.
// - client.schedule: indefinite weekly recurring sessions
// - trainer_data "calendar" bookings: one-offs, finite series, blocks,
//   reschedule exceptions and status overrides
// - client.sessionLedger: used / cancelled truth for package deduction
import { addDays, isoDate, startOfWeek, weekDays, DAYS } from "../../lib/dateUtils.js";
import { slotMinutes } from "../../lib/whatsappQueue.js";
import { cancelEventFor, usedEventFor, sessionsLeft, activePackage } from "../../lib/sessionLedger.js";
import { paymentStatus } from "../../lib/clientData.js";

export const CANCEL_WINDOW_HOURS = 10;
export const DEFAULT_DURATION = 60;

export const minutesOf = (time) => slotMinutes(time) ?? 0;
export const durationOf = (b) => Math.max(15, Number(b?.duration || DEFAULT_DURATION) || DEFAULT_DURATION);
export const endMinutes = (b) => minutesOf(b.time) + durationOf(b);
export const bookingKey = (b) => `${b.clientId || b.title || ""}|${b.date}|${minutesOf(b.time)}`;

export function timeFromMinutes(mins) {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const period = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 || 12;
  return `${h}:${String(m % 60).padStart(2, "0")} ${period}`;
}

export function startsAtBooking(b) {
  const d = new Date(`${b.date}T00:00:00`);
  d.setMinutes(minutesOf(b.time));
  return d;
}

function statusFor(client, b) {
  if (["no_show", "late_cancel"].includes(b.status)) return b.status;
  if (client && usedEventFor(client, b.date, b.time)) return "done";
  const cancelled = client && cancelEventFor(client, b.date, b.time);
  if (cancelled) return cancelled.late && cancelled.decision === "used" ? "late_cancel" : "cancelled";
  return b.status || "scheduled";
}

export function enrichBooking(b, clients = []) {
  const client = clients.find((c) => c.id === b.clientId) || null;
  return {
    ...b,
    duration: durationOf(b),
    title: b.title || client?.name || "Session",
    color: b.color || client?.color || "var(--accent)",
    client: client || undefined,
    status: statusFor(client, b),
  };
}

// All bookings whose date falls in [fromISO, toISO]. Manual records win over
// an auto recurring occurrence at the same client/date/time; a manual record
// with replaces:{clientId,date,time} suppresses that auto occurrence (the
// reschedule-exception pattern, so the old slot never reappears).
export function mergedBookings({ clients = [], bookings = [], from, to }) {
  const fromISO = typeof from === "string" ? from : isoDate(from);
  const toISO = typeof to === "string" ? to : isoDate(to);
  const manual = (bookings || []).filter((b) => b.date >= fromISO && b.date <= toISO);
  const replaced = new Set((bookings || [])
    .filter((b) => b.replaces?.date >= fromISO && b.replaces?.date <= toISO)
    .map((b) => `${b.replaces.clientId}|${b.replaces.date}|${minutesOf(b.replaces.time)}`));
  const manualKeys = new Set(manual.map(bookingKey));
  const out = manual.map((b) => enrichBooking(b, clients));

  let cursor = new Date(`${fromISO}T12:00:00`);
  const end = new Date(`${toISO}T12:00:00`);
  while (cursor <= end) {
    const date = isoDate(cursor);
    const dayName = DAYS[(cursor.getDay() + 6) % 7];
    for (const client of clients) {
      for (const s of client.schedule || []) {
        if (s.day !== dayName || slotMinutes(s.time) == null) continue;
        const auto = {
          id: `auto_${date}_${client.id}_${s.day}_${s.time}`,
          date, day: s.day, time: s.time, duration: s.duration || DEFAULT_DURATION,
          title: client.name, type: "Client Session", color: client.color,
          auto: true, clientId: client.id, scheduleId: s.id || null,
        };
        if (manualKeys.has(bookingKey(auto)) || replaced.has(bookingKey(auto))) continue;
        out.push(enrichBooking(auto, clients));
      }
    }
    cursor = addDays(cursor, 1);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || minutesOf(a.time) - minutesOf(b.time) || String(a.title).localeCompare(String(b.title)));
}

export function weekBookings({ clients, bookings, weekStart }) {
  const days = weekDays(weekStart);
  return mergedBookings({ clients, bookings, from: days[0].date, to: days[6].date });
}

export function activeBookings(list) {
  return (list || []).filter((b) => !["cancelled", "late_cancel"].includes(b.status));
}

export function conflictsFor(candidate, existing) {
  const start = minutesOf(candidate.time);
  const end = start + durationOf(candidate);
  return activeBookings(existing).filter((b) =>
    b.date === candidate.date && b.id !== candidate.id &&
    !(candidate.seriesId && b.seriesId === candidate.seriesId && candidate.id === b.id) &&
    start < endMinutes(b) && minutesOf(b.time) < end);
}

// Nearest free start on the same day, scanning outwards in 15-minute steps
// inside a sane coaching day. Returns a time label or null.
export function nearestFreeSlot(candidate, existing) {
  const wanted = minutesOf(candidate.time);
  for (let step = 15; step <= 12 * 60; step += 15) {
    for (const mins of [wanted + step, wanted - step]) {
      if (mins < 5 * 60 || mins + durationOf(candidate) > 22 * 60 + 30) continue;
      const trial = { ...candidate, time: timeFromMinutes(mins) };
      if (!conflictsFor(trial, existing).length) return trial.time;
    }
  }
  return null;
}

// Finite weekly series: selected weekdays from the start date until N
// occurrences exist. Returns plain booking drafts (ids added by caller).
export function seriesOccurrences({ startDate, days, count, time, duration = DEFAULT_DURATION }) {
  const wanted = new Set(days?.length ? days : [DAYS[(new Date(`${startDate}T12:00:00`).getDay() + 6) % 7]]);
  const out = [];
  let cursor = new Date(`${startDate}T12:00:00`);
  let guard = 0;
  while (out.length < Math.max(1, Number(count) || 1) && guard < 400) {
    const name = DAYS[(cursor.getDay() + 6) % 7];
    if (wanted.has(name)) out.push({ date: isoDate(cursor), day: name, time, duration });
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}

export function packageWarning(client, needed) {
  if (!client || !needed) return null;
  const left = sessionsLeft(client);
  if (left >= needed) return null;
  return {
    left, needed,
    text: left === 0
      ? `No sessions left, this booking needs ${needed}.`
      : `${left} left, this needs ${needed}. Credits run out after session ${left}.`,
  };
}

export function paymentLabel(client) {
  if (!client) return "";
  const pkg = activePackage(client);
  const status = paymentStatus(client);
  if (/overdue|due/i.test(status.label) && status.label !== "Not scheduled") return "Payment due";
  if (pkg && pkg.paid === false) return "Payment due";
  if (pkg && sessionsLeft(client) <= 2) return "Renew soon";
  if (pkg?.paid || client.paymentPaid) return "Paid";
  return pkg ? "Paid" : "No package";
}

export function cancelPolicy(booking, now = new Date()) {
  const hours = (startsAtBooking(booking).getTime() - now.getTime()) / 3600000;
  const late = hours < CANCEL_WINDOW_HOURS;
  return {
    hours, late, deducts: late,
    text: late
      ? `Inside ${CANCEL_WINDOW_HOURS} hours, cancelling counts as used. 15+ minutes late is missed.`
      : `More than ${CANCEL_WINDOW_HOURS} hours away, cancelling returns the session.`,
  };
}

// Collapsed free gaps for one day's agenda: gaps of 75+ minutes between
// sessions (and the split-day gap), never a wall of empty cells.
export function freeGaps(dayBookings) {
  const list = activeBookings(dayBookings).sort((a, b) => minutesOf(a.time) - minutesOf(b.time));
  const gaps = [];
  for (let i = 0; i < list.length - 1; i += 1) {
    const from = endMinutes(list[i]);
    const to = minutesOf(list[i + 1].time);
    if (to - from >= 75) gaps.push({ from: timeFromMinutes(from), to: timeFromMinutes(to), minutes: to - from, afterId: list[i].id });
  }
  return gaps;
}

export function daySection(booking) {
  const mins = minutesOf(booking.time);
  if (mins < 12 * 60) return "Morning";
  if (mins < 17 * 60) return "Afternoon";
  return "Evening";
}

export function currentOrNext(dayBookings, now = new Date()) {
  const today = isoDate(now);
  const list = activeBookings(dayBookings).filter((b) => b.date === today && b.status === "scheduled");
  const nowMins = now.getHours() * 60 + now.getMinutes();
  return list.find((b) => minutesOf(b.time) <= nowMins && nowMins < endMinutes(b))
    || list.find((b) => minutesOf(b.time) > nowMins)
    || null;
}

export { startOfWeek };
