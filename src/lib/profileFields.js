// Client profile fields (Denis, 2026-12-16): the short list that helps
// coaching - sex, height, date of birth, goal, training experience,
// injuries, food allergies, phone, emergency contact. Everything else
// that used to sit in Profile (barriers, sleep, NEAT, motivation style…)
// stays in the stored profile object untouched, just not shown.

export const SEX_OPTIONS = ["Female", "Male", "Prefer not to say"];

export const EXPERIENCE_OPTIONS = [
  "New to training",
  "Under 1 year",
  "1–3 years",
  "3+ years",
];

export const INJURY_AREAS = ["Knee", "Shoulder", "Lower back", "Neck", "Hip", "Ankle"];

export const ALLERGY_ITEMS = ["Peanuts", "Shellfish", "Dairy", "Eggs", "Gluten", "Soy", "Fish"];

// Row summaries: chips first, then free text, "None" only when the
// client actually said none (injuriesNone/allergiesNone), blank = "Add".
export function injuriesSummary(profile = {}) {
  const parts = [...(profile.injuryAreas || [])];
  const note = String(profile.injuries || "").trim();
  if (note && note.toLowerCase() !== "none") parts.push(note);
  if (parts.length) return parts.join(" · ");
  return profile.injuriesNone ? "None" : "";
}

export function allergiesSummary(profile = {}) {
  const parts = [...(profile.allergyItems || [])];
  const note = String(profile.allergies || "").trim();
  if (note && note.toLowerCase() !== "none") parts.push(note);
  if (parts.length) return parts.join(" · ");
  return profile.allergiesNone ? "None" : "";
}

export function emergencySummary(profile = {}) {
  const name = String(profile.emergencyContactName || "").trim();
  const phone = String(profile.emergencyContactPhone || "").trim();
  return [name, phone].filter(Boolean).join(" · ");
}

// "10 May 1996 · 30" - date of birth with the age it makes today.
export function dobLabel(birthday, age) {
  if (!birthday) return "";
  const d = new Date(`${birthday}T12:00:00`);
  if (isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return age != null ? `${date} · ${age}` : date;
}
