// Client notifications (Denis, 2026-12-16). Derived from the client's
// own real data on every render - nothing stored server-side, no fake
// items. Each has a stable id; read state is per device in localStorage.
// Tapping marks that one read and deep-links (link.tab + sub-target).
import { isoDate, weekKey } from "./dateUtils.js";
import { buildProgramDays } from "./programModel.js";
import { thisWeeksCheckin } from "./checkinV2.js";
import { weightHistoryFromCheckins } from "./clientMetrics.js";

const dayName = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function planForToday(client, today) {
  const plans = Array.isArray(client?.nutritionV2Plans) ? client.nutritionV2Plans : [];
  const version = plans.find((p) => p?.status === "published" && p.from <= today && (!p.to || p.to >= today)) || null;
  if (!version) return { version: null, meals: [], targets: {} };
  const dow = new Date(`${today}T12:00:00`).getDay();
  const day = version.days?.[String(dow === 0 ? 7 : dow)];
  return {
    version,
    meals: Array.isArray(day?.meals) && day.meals.length ? day.meals : version.meals || [],
    targets: day?.targets ? { ...(version.targets || {}), ...day.targets } : version.targets || {},
  };
}

export function clientNotifications(client, now = new Date()) {
  if (!client) return [];
  const today = isoDate(now);
  const dow = now.getDay();
  const out = [];
  const push = (n) => out.push({ urgent: false, date: today, ...n });

  // Check-in: Friday heads-up, Saturday open, Sunday still open.
  if ((dow === 5 || dow === 6 || dow === 0) && !thisWeeksCheckin(client.checkIns, now)) {
    push({
      id: `checkin:${weekKey(now)}:${dow}`, kind: "checkin", target: "progress_hub",
      link: { tab: "progress_hub", sub: "checkins" }, urgent: dow === 0,
      title: dow === 5 ? "Check-in opens Saturday" : dow === 6 ? "Check-in is open" : "Check-in still open",
      body: dow === 5
        ? "Your weekly check-in opens Saturday. Photos, weight and how the week felt."
        : "Your weekly check-in is open. Photos, weight and how the week felt.",
    });
  }

  // Training: today, resume unfinished, missed. Resume and missed are
  // current week only (Mon-Sun containing today, Denis 2026-12-16): a
  // past-week session cannot be logged, so it is never notified.
  const days = buildProgramDays(client.program, client.trainingLogs);
  const todayDay = days.find((d) => d.dateISO === today && d.workout);
  if (todayDay && todayDay.session?.status !== "completed") {
    const resume = todayDay.session?.status === "in_progress";
    push({
      id: `${resume ? "resume" : "today"}:${todayDay.key}`, kind: resume ? "resume" : "today", target: "program",
      link: { tab: "program", dayKey: todayDay.key, resume },
      title: resume ? `Resume ${todayDay.workout.name || "your session"}` : `Today: ${todayDay.workout.name || "Training"}`,
      body: resume ? "You started this session. Pick up where you left off." : "Your session is ready when you are.",
    });
  }
  days
    .filter((d) => d.workout && d.dateISO < today && d.dateISO >= weekKey(now) && d.session?.status === "in_progress")
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
    .forEach((d) => push({
      id: `resume:${d.key}`, kind: "resume", target: "program", date: d.dateISO,
      link: { tab: "program", dayKey: d.key, resume: true },
      title: `Resume ${d.workout.name || "your session"}`,
      body: `Started ${dayName(d.dateISO)} and not finished yet.`,
    }));
  days
    .filter((d) => d.state === "missed" && d.dateISO >= weekKey(now) && d.dateISO < today)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
    .forEach((d) => push({
      id: `missed:${d.dateISO}:${d.workout?.id || d.key}`, kind: "missed", target: "program", date: d.dateISO,
      link: { tab: "program", dayKey: d.key },
      title: `Session missed: ${d.workout?.name || "Workout"}`,
      body: `Planned for ${dayName(d.dateISO)}. Catch up when you can.`,
    }));

  // Fuel: a planned meal whose time has passed unlogged, and protein
  // still to go in the evening.
  const { version, meals, targets } = planForToday(client, today);
  const entries = client.nutritionV2Logs?.[today] || [];
  const marks = client.nutritionV2Marks?.[today] || {};
  if (version && meals.length) {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const unlogged = meals
      .filter((m) => {
        const [h, min] = String(m.time || "").split(":").map(Number);
        if (!Number.isFinite(h)) return false;
        if (h * 60 + (min || 0) + 60 > nowMins) return false;
        if (marks[m.key] === "skipped") return false;
        return !entries.some((e) => e.meal === m.key && !e.extra);
      })
      .sort((a, b) => String(b.time).localeCompare(String(a.time)))[0];
    if (unlogged) {
      push({
        id: `meal:${today}:${unlogged.key}`, kind: "meal", target: "nutrition",
        link: { tab: "nutrition", fuelView: "log" },
        title: `${cap(unlogged.name || unlogged.key || "Meal")} not logged`,
        body: `Planned for ${unlogged.time}. Tap to log it in Nutrition.`,
      });
    }
    const proteinTarget = Number(targets.protein) || 0;
    if (now.getHours() >= 17 && proteinTarget > 0) {
      const eaten = entries.reduce((s, e) => s + (Number(e.protein) || 0), 0);
      const left = Math.round(proteinTarget - eaten);
      if (left >= 20) {
        push({
          id: `protein:${today}`, kind: "protein", target: "nutrition",
          link: { tab: "nutrition", fuelView: "log" },
          title: "Protein still to go",
          body: `${left}g protein left today. Dinner can close the gap.`,
        });
      }
    }
  }

  // Coach updates, only from real version/publish/start fields.
  if (version) {
    const published = String(version.published || version.from || "").slice(0, 10);
    const age = published ? daysBetween(published, today) : -1;
    if (age >= 0 && age <= 7) {
      push({
        id: `plan:${version.id || version.version}:${published}`, kind: "plan", target: "nutrition", date: published,
        link: { tab: "nutrition", fuelView: "plan" },
        title: "New nutrition plan",
        body: `Coach Denis updated your plan${version.version ? ` to v${version.version}` : ""}.`,
      });
    }
  }
  const programStamp = String(client.program?.updatedAt || client.program?.publishedAt || client.program?.startDate || "").slice(0, 10);
  if (client.program && programStamp) {
    const age = daysBetween(programStamp, today);
    if (age >= 0 && age <= 7) {
      push({
        id: `program:${client.program.id || programStamp}:${programStamp}`, kind: "program", target: "program", date: programStamp,
        link: { tab: "program" },
        title: "New program",
        body: `${client.program.name || "Your program"} is ready in Train.`,
      });
    }
  }

  // Payment due soon / overdue, with the amount; sessions running low.
  if (client.paymentDueDate && !client.paymentPaid) {
    const d = daysBetween(today, client.paymentDueDate);
    if (d <= 5) {
      const overdue = d < 0;
      const amount = Number(client.price) > 0 ? `$${client.price} ` : "";
      push({
        id: `pay:${client.paymentDueDate}:${overdue ? "late" : "due"}`, kind: "payment", target: "payments",
        link: { tab: "payments" }, urgent: overdue || d <= 1, date: client.paymentDueDate,
        title: overdue ? "Payment overdue" : d === 0 ? "Payment due today" : "Payment due soon",
        body: overdue
          ? `${amount}was due ${dayName(client.paymentDueDate)}. Tap to see what to pay.`
          : `${amount}due ${d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`} (${dayName(client.paymentDueDate)}).`,
      });
    }
  }
  const packages = Array.isArray(client.packages) ? client.packages : [];
  const pkg = packages.find((x) => Number(x.used || 0) < Number(x.total || 0)) || packages[0] || null;
  const packageLeft = (x) => Math.max(0, Number(x?.total || 0) - Number(x?.used || 0));
  if (pkg && Number(pkg.total) > 0 && packageLeft(pkg) <= 2) {
    push({
      id: `sessions:${pkg.id || pkg.name}:${packageLeft(pkg)}`, kind: "sessions", target: "payments",
      link: { tab: "payments" },
      title: "Sessions running low",
      body: `${packageLeft(pkg)} of ${pkg.total} sessions left. Tap to see your payment.`,
    });
  }

  // Progress: weight or photos gone stale (only when there is history,
  // so a brand-new client is not nagged).
  const weights = weightHistoryFromCheckins(client.checkIns, client.measurementsHistory);
  const lastWeight = weights[weights.length - 1];
  if (lastWeight && daysBetween(lastWeight.date, today) >= 10) {
    push({
      id: `weight:${weekKey(now)}`, kind: "weight", target: "progress_hub", date: lastWeight.date,
      link: { tab: "progress_hub", sub: "trends" },
      title: "Weight not logged",
      body: `Last weigh-in was ${dayName(lastWeight.date)}. Log this week's in Progress.`,
    });
  }
  const photoDates = (client.transformPhotos || []).map((p) => p?.date).filter(Boolean).sort();
  const lastPhoto = photoDates[photoDates.length - 1];
  if (lastPhoto && daysBetween(lastPhoto, today) >= 28) {
    push({
      id: `photos:${weekKey(now)}`, kind: "photos", target: "progress_hub", date: lastPhoto,
      link: { tab: "progress_hub", sub: "photos" },
      title: "Progress photos due",
      body: `Last photos were ${dayName(lastPhoto)}. A fresh set shows the change.`,
    });
  }

  return out;
}

const SEEN_KEY = (id) => `forge_notif_seen_${id}`;
export function readSeen(clientId) {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY(clientId)) || "[]")); } catch { return new Set(); }
}
export function markSeen(clientId, ids) {
  try {
    localStorage.setItem(SEEN_KEY(clientId), JSON.stringify([...new Set([...readSeen(clientId), ...ids])].slice(-200)));
    window.dispatchEvent(new CustomEvent("forge-notifications-read", { detail: { clientId } }));
  } catch { /* ignore */ }
}
export function unreadCount(client, seen = readSeen(client?.id)) {
  return clientNotifications(client).filter((n) => !seen.has(n.id)).length;
}
