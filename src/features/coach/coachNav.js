// Shared coach navigation data (redesign phase 1, Denis 2026-12-22).
// Main: Today · Clients · Review · Calendar · Business · Resources.
// Settings sits below the line. Resources replaces Tools/Library:
// program templates and nutrition plans are designed/saved there and
// assigned to clients (assign flows already live in those screens);
// the same design work can also be done inside each client.
import { BRAND } from "../../theme/tokens.js";

export const COACH_NAV = [
  { key: "today", label: "Today", icon: "home" },
  { key: "clients", label: "Clients", icon: "clients" },
  { key: "review", label: "Review", icon: "bell" },
  { key: "calendar", label: "Calendar", icon: "calendar" },
  { key: "business", label: "Business", icon: "payments" },
  { key: "resources", label: "Resources", icon: "templates" },
];
export const COACH_SETTINGS_NAV = { key: "settings", label: "Settings", icon: "gear" };

// Existing destinations, re-homed. Nothing is deleted in phase 1.
export const TOOLS = [
  { key: "templates", name: "Programs", meta: "Design templates, assign to clients", icon: "templates", color: BRAND.cyan, home: "resources" },
  { key: "nutrition_dashboard", name: "Nutrition", meta: "Plans and who needs attention", icon: "nutrition_plans", color: BRAND.orange, home: "resources" },
  { key: "exercise_library", name: "Exercises", meta: "Library, custom moves & video", icon: "exlib", color: BRAND.yellow, home: "resources" },
  { key: "foods", name: "Foods", meta: "Food library for nutrition plans", icon: "foods", color: BRAND.accent, home: "resources" },
  { key: "content", name: "Content", meta: "Forge Academy articles", icon: "content", color: BRAND.blue, home: "resources" },
  { key: "forms", name: "Intake Forms", meta: "Onboarding & health", icon: "forms", color: BRAND.yellow, home: "resources" },
  { key: "challenges", name: "Challenges", meta: "Daily goals for 30-90 days", icon: "challenges", color: BRAND.orange, home: "resources" },
  { key: "buddypairs", name: "Buddy Pairs", meta: "Two clients, one slot", icon: "buddypairs", color: BRAND.violet, home: "resources" },
  { key: "finances", name: "Finances", meta: "Safe to Spend, income, owed", icon: "payments", color: BRAND.accent, home: "business" },
  { key: "payments", name: "Payments", meta: "Due and overdue by client", icon: "payments", color: BRAND.yellow, home: "business" },
  { key: "packages", name: "Packages", meta: "Design your offers", icon: "packages", color: BRAND.violet, home: "business" },
  { key: "analytics", name: "Analytics", meta: "Adherence & trends", icon: "analytics", color: BRAND.accent, home: "business" },
  { key: "trials", name: "Trials", meta: "Consults & assessments", icon: "trials", color: BRAND.red, home: "business" },
  { key: "whatsapp", name: "WhatsApp", meta: "Message queue", icon: "broadcast", color: BRAND.green, home: "review" },
  { key: "broadcast", name: "Broadcast", meta: "Message every client", icon: "broadcast", color: BRAND.orange, home: "review" },
  { key: "automations", name: "Automations", meta: "Reminders & nudges", icon: "automations", color: BRAND.cyan, home: "settings" },
  { key: "calendar", name: "Calendar", meta: "Sessions & bookings", icon: "calendar", color: BRAND.accent, home: "calendar" },
];
export const RESOURCE_ITEMS = TOOLS.filter((t) => t.home === "resources");
export const BUSINESS_ITEMS = TOOLS.filter((t) => t.home === "business");
export const REVIEW_ITEMS = TOOLS.filter((t) => t.home === "review");

// Which main destination lights up for a route/tab/screen key, including
// legacy keys (home/tools/alerts) so old links keep working.
export function coachNavHome(key) {
  if (!key || key === "home" || key === "today") return "today";
  if (key === "tools") return "resources";
  if (key === "alerts") return "review";
  const tool = TOOLS.find((t) => t.key === key);
  if (tool) return tool.home;
  return key;
}
