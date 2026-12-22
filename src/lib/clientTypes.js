// Client types (Denis, 2026-12-19): every client is created as
// one-on-one in person, online coaching, or self-guided. The stored
// value stays in profile.clientType ("1:1" / "Online" / "Self-guided")
// so existing clients, filters and tabs keep working; accessMode is
// derived from it (self-guided type = self-guided access, the other
// two are coach-led). Type can change later in the coach Profile:
// only these profile fields change, history is never touched.

export const CLIENT_TYPE_OPTIONS = [
  {
    value: "1:1",
    label: "One-on-one in person",
    short: "In-person",
    badge: "IN-PERSON",
    accessMode: "coach-led",
    lines: [
      ["Access", "Full app, coach-led"],
      ["Program", "Coach Denis builds it"],
      ["Nutrition", "Plan from Coach Denis"],
      ["Check-ins", "In session, plus weekly"],
    ],
  },
  {
    value: "Online",
    label: "Online coaching",
    short: "Online",
    badge: "ONLINE",
    accessMode: "coach-led",
    lines: [
      ["Access", "Full app, coach-led"],
      ["Program", "Coach Denis builds it, they log alone"],
      ["Nutrition", "Plan from Coach Denis"],
      ["Check-ins", "Weekly in-app check-in"],
    ],
  },
  {
    value: "Self-guided",
    label: "Self-guided",
    short: "Self-guided",
    badge: "SELF-GUIDED",
    accessMode: "self-guided",
    lines: [
      ["Access", "App only, no sessions"],
      ["Program", "Recommended program, they can edit or create their own"],
      ["Nutrition", "Targets, self-logged"],
      ["Check-ins", "None, Coach Denis can view everything"],
    ],
  },
];

export const CHECKIN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const REVIEW_RHYTHMS = ["Weekly", "Every 2 weeks", "Monthly"];

export function emptyClientSetup() {
  return {
    packageSessions: "",
    packageExpiry: "",
    checkInDay: "Saturday",
    reviewRhythm: "Weekly",
    accessStart: "",
    accessWeeks: 8,
  };
}

// Existing clients: a stored type wins. A client switched to
// self-guided access before types existed reads as Self-guided.
// Anything else defaults to the in-person coach-led they already were.
export function normalizeClientType(profile = {}) {
  if (CLIENT_TYPE_OPTIONS.some((t) => t.value === profile.clientType)) return profile.clientType;
  if (profile.accessMode === "self-guided") return "Self-guided";
  return "1:1";
}

export function clientTypeOption(value) {
  return CLIENT_TYPE_OPTIONS.find((t) => t.value === value) || CLIENT_TYPE_OPTIONS[0];
}
export function accessModeForType(value) {
  return clientTypeOption(value).accessMode;
}
export function badgeForType(value) {
  return clientTypeOption(value).badge;
}
export function labelForType(value) {
  return clientTypeOption(value).label;
}

// Apply a type (and optional setup fields) to a profile. Setup values
// for the other types are kept, so switching back restores them.
export function applyClientType(profile = {}, type, setupPatch = {}) {
  const value = normalizeClientType({ clientType: type });
  return {
    ...profile,
    clientType: value,
    accessMode: accessModeForType(value),
    clientSetup: { ...emptyClientSetup(), ...(profile.clientSetup || {}), ...setupPatch },
  };
}

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));

// Returns an error string, or "" when the create form is valid.
export function validateClientSetup(form = {}) {
  if (!String(form.name || "").trim()) return "Add the client name first.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.email || "").trim())) return "Add the client email. It becomes their login.";
  const type = normalizeClientType(form.profile || {});
  const setup = { ...emptyClientSetup(), ...(form.profile?.clientSetup || {}) };
  if (type === "1:1") {
    const sessions = Number(setup.packageSessions);
    if (setup.packageSessions !== "" && (!Number.isInteger(sessions) || sessions < 1 || sessions > 500)) {
      return "Package sessions must be a whole number, or left blank to add a package later.";
    }
    if (setup.packageExpiry && !isDate(setup.packageExpiry)) return "Package expiry must be a date.";
  }
  if (type === "Online") {
    if (!CHECKIN_DAYS.includes(setup.checkInDay)) return "Pick the weekly check-in day.";
    if (!REVIEW_RHYTHMS.includes(setup.reviewRhythm)) return "Pick how often you review their check-in.";
  }
  if (type === "Self-guided") {
    if (!isDate(setup.accessStart)) return "Pick the day their access starts.";
    const weeks = Number(setup.accessWeeks);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 104) return "Access length must be 1 to 104 weeks.";
  }
  return "";
}

// The first package created with a one-on-one client, or null when
// sessions were left blank (add a package later from Packages).
export function initialPackage(form = {}, id) {
  const type = normalizeClientType(form.profile || {});
  const setup = { ...emptyClientSetup(), ...(form.profile?.clientSetup || {}) };
  const total = Number(setup.packageSessions);
  if (type !== "1:1" || !Number.isInteger(total) || total < 1) return null;
  return {
    id,
    name: `${total} Session Pack`,
    total,
    used: 0,
    price: Number(form.profile?.price || 0),
    paid: false,
    expiry: setup.packageExpiry || "",
  };
}
