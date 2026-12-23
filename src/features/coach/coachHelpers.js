import { supabase } from "../../supabaseClient.js";
import { isoDate, startOfWeek, weekDays, isCheckInDue } from "../../lib/dateUtils.js";
import { paymentStatus } from "../../lib/clientData.js";
import { mergedBookings, activeBookings, minutesOf } from "./calendarModel.js";

export function autoBookingsFor(clients, weekStart) {
  const days = weekDays(weekStart);
  return mergedBookings({ clients, bookings: [], from: days[0].date, to: days[6].date })
    .map(({ client: _client, ...b }) => b);
}

async function savedBookings(trainerId) {
  if (!trainerId) return [];
  const { data } = await supabase.from("trainer_data").select("data").eq("trainer_id", trainerId).eq("section", "calendar").maybeSingle();
  return data?.data?.bookings || [];
}

// One truth: Today counts/agenda use the same merged calendar bookings
// (recurring schedule + manual bookings + ledger status), so a rescheduled
// or cancelled session never appears twice or in its old slot.
export async function countTodaysCalendarSessions(clients, trainerId) {
  const todayISO = isoDate(new Date());
  const saved = await savedBookings(trainerId);
  return activeBookings(mergedBookings({ clients, bookings: saved, from: todayISO, to: todayISO })).length;
}

export async function loadTodaysAgenda(clients, trainerId) {
  const todayISO = isoDate(new Date());
  const saved = await savedBookings(trainerId);
  const sessions = activeBookings(mergedBookings({ clients, bookings: saved, from: todayISO, to: todayISO }))
    .map((b) => {
      const client = b.client;
      const hasInjury = !!(client?.profile?.injuries || "").trim() && !/^none\b|^no\b|^n\/a$/i.test((client?.profile?.injuries || "").trim());
      const { client: _client, ...rest } = b;
      return { ...rest, hasInjury, injuryNote: hasInjury ? client.profile.injuries : "" };
    })
    .sort((a, b) => minutesOf(a.time) - minutesOf(b.time));

  const checkInsDue = clients.filter((c) => isCheckInDue(c.checkIns || []));
  const paymentsDue = clients.filter((c) => c.clientType === "Online" && ["overdue", "due"].some((k) => (paymentStatus(c).label || "").toLowerCase().includes(k)));
  return { sessions, checkInsDue, paymentsDue };
}

export { startOfWeek };
