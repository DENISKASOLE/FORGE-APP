import { injuriesText } from "./injuries.js";
import { supabase } from "../supabaseClient.js";
import { isoDate } from "./dateUtils.js";
import "./cache.js"; // registers the Supabase sender for the outbox
import { saveAndWait } from "./sync.js";
import { normalizeSlotLabel } from "./browser.js";
import { CLIENT_COLORS } from "./constants.js";
import { BRAND } from "../theme/tokens.js";
import { normalizeNutritionState } from "./nutrition.js";
import { emptyClientSetup, normalizeClientType, accessModeForType } from "./clientTypes.js";

export function ageFromBirthday(birthday) {
  if (!birthday) return null;
  const b = new Date(birthday);
  if (isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const t1 = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((t1 - t0) / (24 * 3600 * 1000));
}
export function nextBirthdayDaysAway(birthday) {
  if (!birthday) return null;
  const b = new Date(birthday);
  if (isNaN(b.getTime())) return null;
  const today = new Date();
  let next = new Date(today.getFullYear(), b.getMonth(), b.getDate());
  if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) next.setFullYear(today.getFullYear() + 1);
  return Math.round((next - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / (24 * 3600 * 1000));
}
export function daysSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return Math.round((Date.now() - d.getTime()) / (24 * 3600 * 1000));
}
export function initials(name = "") {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "??";
}
// Stored colours from the old palette (incl. purples) are remapped onto
// the Talas palette, keeping each client's colour stable via their id.
export function talasColor(stored, id, index = 0) {
  const s = String(stored || "").toUpperCase();
  return CLIENT_COLORS.includes(s) ? s : getClientColor(id, index);
}
export function getClientColor(id, index = 0) {
  const raw = String(id || index);
  const seed = raw.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return CLIENT_COLORS[(seed + index) % CLIENT_COLORS.length];
}
export function normalizeGoals(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return String(value).split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
}
export function normalizeInjuries(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  return String(value).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
}
export function timeLabel(t) {
  return normalizeSlotLabel(t).replace(/^0/, "");
}
export function moneyAED(n) {
  return `AED ${Number(n || 0).toLocaleString()}`;
}
export function paymentStatus(client) {
  if (!client.paymentDueDate) return { label: "Not scheduled", color: BRAND.muted };
  if (client.paymentPaid) return { label: "Paid", color: BRAND.green };
  const d = daysUntil(client.paymentDueDate);
  if (d < 0) return { label: `Overdue by ${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"}`, color: BRAND.red };
  if (d <= 2) return { label: d === 0 ? "Due today" : `Due in ${d} day${d === 1 ? "" : "s"}`, color: BRAND.red };
  if (d <= 5) return { label: `Due in ${d} days`, color: BRAND.gold };
  // Human date, never ISO (Denis, 2026-12-16): "Due 25 Dec 2026".
  const due = new Date(`${client.paymentDueDate}T12:00:00`);
  const dueLabel = isNaN(due.getTime())
    ? client.paymentDueDate
    : due.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return { label: `Due ${dueLabel}`, color: BRAND.text };
}
// Grace period + lockout for online clients who miss a payment: the app
// stays open for 5 days past the due date, then locks. Scoped to Online
// clients only - in-person clients are paid in person/cash and never go
// through the self-serve payment flow this lockout is meant to enforce.
export function paymentLockout(client) {
  if (client.clientType !== "Online" || !client.paymentDueDate || client.paymentPaid) {
    return { overdueDays: 0, daysUntilLockout: null, locked: false };
  }
  const d = daysUntil(client.paymentDueDate);
  if (d === null || d >= 0) return { overdueDays: 0, daysUntilLockout: null, locked: false };
  const overdueDays = -d;
  return { overdueDays, daysUntilLockout: Math.max(0, 5 - overdueDays), locked: overdueDays >= 5 };
}
export function makeInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}
export function emptyProfile() {
  return {
    clientType: "1:1",
    paymentDueDate: "",
    paymentPaid: false,
    goals: [],
    birthday: "",
    sex: "",
    heightCm: "",
    trainingExperience: "",
    injuryAreas: [],
    injuriesNone: false,
    allergyItems: [],
    allergiesNone: false,
    injuries: "",
    medicalIssues: "",
    barriers: "",
    sleep: "",
    neat: "",
    workSchedule: "",
    vegetarianStatus: "non-vegetarian",
    allergies: "",
    lactoseIntolerant: false,
    glutenIntolerant: false,
    lifeContext: "",
    proudGoal: "",
    motivationStyle: "",
    celebrationStyle: "",
    // Access (Denis, 2026-12-19): coach-led default for every existing
    // client; self-guided only when the coach switches it on.
    accessMode: "coach-led",
    clientSetup: emptyClientSetup(),
    selfGuided: { canCreateWorkouts: false, answers: null, myWorkouts: [], myExercises: [] },
    emergencyContactName: "",
    emergencyContactPhone: "",
    notes: "",
    photo: "",
    measurements: {},
  };
}
export function mapClient(row, dataRows = [], index = 0) {
  const sections = {};
  dataRows.forEach((r) => {
    if (r.client_id === row.id) sections[r.section] = r.data || {};
  });
  const profile = { ...emptyProfile(), ...(sections.profile || {}) };
  profile.clientSetup = { ...emptyClientSetup(), ...(profile.clientSetup || {}) };
  profile.clientType = normalizeClientType(profile);
  profile.accessMode = accessModeForType(profile.clientType);
  profile.goals = normalizeGoals(profile.goals?.length ? profile.goals : row.goal);
  if (!profile.injuries && row.injuries) profile.injuries = normalizeInjuries(row.injuries).join("\n");
  if (profile.injuries != null && typeof profile.injuries !== "string") profile.injuries = injuriesText(profile.injuries);
  return {
    id: row.id,
    trainer_id: row.trainer_id,
    client_user_id: row.client_user_id || null,
    name: row.name || "Unnamed Client",
    email: row.email || "",
    phone: row.phone || "",
    age: ageFromBirthday(profile.birthday) ?? (row.age || ""),
    weight: row.weight_kg || row.weight || "",
    joinDate: row.created_at ? row.created_at.split("T")[0] : isoDate(),
    inviteCode: row.invite_code || "",
    inviteStatus: row.invite_status || "not_sent",
    goals: profile.goals,
    goal: profile.goals?.[0] || row.goal || "General Fitness",
    profile,
    color: talasColor(row.color || profile.color, row.id, index),
    photo: profile.photo || row.photo || "",
    avatar: initials(row.name),
    packages: sections.packages || row.packages || [],
    program: sections.program || row.program || null,
    nutrition: normalizeNutritionState(sections.nutrition),
    transformPhotos: sections.transformPhotos || [],
    progress: sections.progress?.progress || row.progress || [],
    measurements: sections.progress?.measurements || row.measurements || {},
    schedule: sections.sessions?.schedule || row.schedule || [],
    legacyCheckIns: sections.sessions?.checkIns || row.checkIns || [],
    sessions: sections.sessions?.sessions || row.sessions_conducted || 0,
    workoutLogs: sections.workoutLogs || [],
    trialData: sections.trial || null,
    clientType: profile.clientType,
    accessMode: profile.accessMode,
    paymentDueDate: profile.paymentDueDate || "",
    paymentPaid: !!profile.paymentPaid,
    price: profile.price || "",
    checkIns: sections.checkins?.submissions || [],
    messages: sections.messages?.list || [],
    aiChat: sections.ai_chat?.list || [],
    bodyAnalysis: sections.body_analysis?.reports || [],
    // Body composition scans entered by the coach (Nov 2026; replaces AI-read reports).
    bodyComposition: sections.body_composition?.scans || [],
    intake: sections.intake || null,
    // Signed PAR-Q (Denis, 2026-12-16): answers, consents, signature
    // image, date and version live in this client_data section - no
    // storage bucket, the signed PDF is generated on the phone from it.
    // Older screenings signed through the storage flow are read from
    // the health_screenings table instead (features/screening/data.js).
    healthScreening: sections.health_screening?.signed_at ? sections.health_screening : null,
    trainingLogs: sections.training_logs || null,
    // "prescribed plan" nutrition mode (NUTRITION_SPEC.md) - a third
    // tracking_mode alongside food_log/macros in sections.nutrition.
    // Raw here; normalizeClientPlanState() in lib/nutritionPlan.js is
    // what callers should read through, same as nutrition's own
    // normalizeNutritionState() pattern.
    nutritionPlan: sections.nutrition_plan || null,
    nutritionPlanLogs: sections.nutrition_plan_logs || {},
    // Nutrition redesign (DECISIONS.md) - the unified replacement for
    // food_log/macros/prescribed_plan above. Raw here; normalize through
    // lib/nutritionV2.js's normalizePlans/normalizeLogs/normalizeMarks/
    // normalizeNotes, same convention as the two nutrition sections above.
    nutritionV2Plans: sections.nutrition_v2_plans || [],
    nutritionV2Logs: sections.nutrition_v2_logs || {},
    nutritionV2Marks: sections.nutrition_v2_marks || {},
    nutritionV2Notes: sections.nutrition_v2_notes || null,
    // Client-built reusable meals - a new section, additive only, never
    // touches nutrition_v2_logs above (no client's logged history is ever
    // read, rewritten or deleted by this feature).
    nutritionV2Meals: sections.nutrition_v2_meals || [],
    // Progress Report (DECISIONS.md) - dated measurement snapshots (the
    // single `measurements` field above only ever holds the latest one),
    // a per-client draft of coach notes for the next report, and a list
    // of previously exported reports. Raw here; normalize through
    // lib/progressReports.js, same convention as the nutrition sections.
    measurementsHistory: sections.measurements_history?.entries || [],
    // Home mood check-in (Nov 2026): { "YYYY-MM-DD": 1..5 }.
    moodLog: sections.mood_log?.entries || {},
    habitGoals: sections.habit_goals || null,
    progressReportNotes: sections.progress_report_notes || null,
    // Coach-only per-client notes (Nov 2026, replaces the coach Messages tab).
    coachNotes: sections.coach_notes?.list || [],
    progressReportHistory: sections.progress_report_history?.entries || [],
    // Coach-set challenges (Nov 26 2026) - lib/challenges.js.
    challenges: Array.isArray(sections.challenges?.items) ? sections.challenges.items : [],
    // Session usage + cancellations (Nov 28 2026) - lib/sessionLedger.js.
    sessionLedger: sections.session_ledger || null,
    // Signed personal training agreements - lib/agreements.js.
    agreements: Array.isArray(sections.agreements) ? sections.agreements : sections.agreements?.items || [],
    notes: profile.notes || row.notes || "",
  };
}
// Saves go to the on-device outbox first and sync in the background
// (lib/sync.js). Resolves within a few seconds either way:
// { queued: false } = on the server; { queued: true, error: null } = saved
// on this device, will sync; { queued: true, error } = server rejected it.
export function upsertSection(clientId, section, data) {
  return saveAndWait({ type: "client_data", clientId, section, data });
}
export function upsertTrainerData(trainerId, section, data) {
  return saveAndWait({ type: "trainer_data", trainerId, section, data });
}
export async function loadTrainerTemplates(trainerId) {
  if (!trainerId) return [];
  const { data } = await supabase.from("trainer_data").select("data").eq("trainer_id", trainerId).eq("section", "templates").maybeSingle();
  return data?.data?.templates || [];
}
export async function safeSelect(table, queryBuilder) {
  try {
    const res = await queryBuilder(supabase.from(table));
    return res;
  } catch (e) {
    return { data: null, error: e };
  }
}
