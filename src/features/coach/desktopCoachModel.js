// Pure row/filter/sort logic for the dedicated desktop coach web layout
// (Denis, 2026-12-25). Kept separate from the component so the table
// behaviour is unit-testable without rendering. Reuses the same package
// ledger and payment truth as the phone/tablet coach screens.
import { paymentStatus } from "../../lib/clientData.js";
import { activePackage, packageLeft, upcomingSessions } from "../../lib/sessionLedger.js";
import { isoDate, addDays } from "../../lib/dateUtils.js";

export const DESKTOP_CLIENT_FILTERS = [
  { key: "all", label: "All" },
  { key: "needs", label: "Needs you" },
  { key: "1:1", label: "In person" },
  { key: "Online", label: "Online" },
  { key: "Self-guided", label: "Self-guided" },
];

export function clientTypeLabel(client) {
  if (client.clientType === "Online") return "Online";
  if (client.clientType === "Self-guided") return "Self-guided";
  return "In person";
}

export function lastWorkoutDate(client) {
  return (client.trainingLogs?.sessions || [])
    .filter((s) => s.status === "completed" && s.date)
    .map((s) => s.date)
    .sort()
    .pop() || null;
}

function dayLabel(dateISO, now) {
  if (!dateISO) return "—";
  if (dateISO === isoDate(now)) return "Today";
  if (dateISO === isoDate(addDays(now, 1))) return "Tomorrow";
  if (dateISO === isoDate(addDays(now, -1))) return "Yesterday";
  return new Date(`${dateISO}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// One dense table row. `attention` is the existing clientAttention()
// result (or null) so desktop ordering matches the Clients list Denis
// already knows: who needs him first.
export function desktopClientRow(client, attention = null, now = new Date()) {
  const pkg = activePackage(client);
  const left = pkg ? packageLeft(pkg) : null;
  const pay = paymentStatus(client);
  const next = upcomingSessions(client, now, 30)[0] || null;
  const last = lastWorkoutDate(client);
  return {
    client,
    id: client.id,
    name: client.name || "",
    type: clientTypeLabel(client),
    typeKey: client.clientType || "1:1",
    sessionsLeft: left,
    sessionsTotal: pkg?.total ?? null,
    sessionsLabel: pkg ? `${left} / ${pkg.total}` : "—",
    payment: pay,
    lastWorkout: last,
    lastWorkoutLabel: dayLabel(last, now),
    nextSession: next,
    nextSessionLabel: next ? `${dayLabel(next.date, now)} ${next.time || ""}`.trim() : "—",
    attention,
    statusLabel: attention ? attention.reason : "Active",
    searchText: [client.name, client.email, client.phone, client.goal, ...(client.goals || [])]
      .filter(Boolean).join(" ").toLowerCase(),
  };
}

export function filterDesktopRows(rows, { query = "", filter = "all" } = {}) {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (q && !row.searchText.includes(q)) return false;
    if (filter === "all") return true;
    if (filter === "needs") return !!row.attention;
    return row.typeKey === filter;
  });
}

const byName = (a, b) => a.name.localeCompare(b.name);

export function sortDesktopRows(rows, sortBy = "needs") {
  const list = [...rows];
  if (sortBy === "name") return list.sort(byName);
  if (sortBy === "sessions") {
    return list.sort((a, b) => (a.sessionsLeft ?? 999) - (b.sessionsLeft ?? 999) || byName(a, b));
  }
  if (sortBy === "next") {
    return list.sort((a, b) => {
      const ka = a.nextSession ? `${a.nextSession.date}${a.nextSession.time || ""}` : "9999";
      const kb = b.nextSession ? `${b.nextSession.date}${b.nextSession.time || ""}` : "9999";
      return ka.localeCompare(kb) || byName(a, b);
    });
  }
  if (sortBy === "last") {
    return list.sort((a, b) => String(b.lastWorkout || "").localeCompare(String(a.lastWorkout || "")) || byName(a, b));
  }
  // needs: attention rank first, then soonest session, then name.
  return list.sort((a, b) => {
    const ra = a.attention ? a.attention.rank : 99;
    const rb = b.attention ? b.attention.rank : 99;
    if (ra !== rb) return ra - rb;
    const ka = a.nextSession ? `${a.nextSession.date}${a.nextSession.time || ""}` : "9999";
    const kb = b.nextSession ? `${b.nextSession.date}${b.nextSession.time || ""}` : "9999";
    return ka.localeCompare(kb) || byName(a, b);
  });
}

export function desktopBusinessSnapshot(rows, notifications = []) {
  return {
    clients: rows.length,
    renewSoon: rows.filter((r) => r.sessionsLeft !== null && r.sessionsLeft <= 3).length,
    paymentsAttention: rows.filter((r) => /overdue|due/i.test(r.payment.label || "")).length,
    toReview: notifications.length,
    sessionsLeftTotal: rows.reduce((n, r) => n + Math.max(0, r.sessionsLeft || 0), 0),
  };
}
