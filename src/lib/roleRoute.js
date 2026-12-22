// Role-aware landing after login.
//
// The login form renders on whatever URL the phone happens to be sitting
// on: the root "/" after a client session, or a "/coach/..." deep link
// after Denis was last in coach view. Before the 404 screen existed, the
// catch-all route silently redirected those cross-role URLs home. Turning
// the catch-all into a real 404 (PR #170) broke that: a valid coach
// logging in at "/" and a valid client logging in at "/coach/..." both
// landed on "This page is not here."
//
// This helper separates the two cases. A KNOWN route belonging to the
// other role redirects to this role's home. A genuinely unknown URL
// returns null and keeps the 404.

export const CLIENT_TABS = new Set(["home", "profile", "program", "nutrition", "progress", "progress_hub", "notifications", "photos", "schedule", "packages", "sessions", "challenge", "checkins", "learn", "intake", "payments", "invite", "messages", "ai_coach", "train_hub", "me_hub"]);
export const COACH_TABS = new Set(["today", "review", "business", "resources", "home", "clients", "tools", "alerts", "settings", "templates", "exercise_library", "calendar", "analytics", "trials", "challenges", "buddypairs", "content", "packages", "finances", "forms", "broadcast", "automations", "foods", "nutrition_dashboard", "whatsapp", "payments"]);
export const COACH_CLIENT_TABS = new Set([...CLIENT_TABS, "notes", "overview"]);

// Returns the path to redirect to, or null to leave the URL alone
// (correct role route, or unknown URL that should show the 404).
export function crossRoleRedirect(role, pathname) {
  const path = (pathname || "/").replace(/\/+$/, "") || "/";
  const parts = path.split("/").filter(Boolean);

  if (role === "client") {
    if (parts[0] !== "coach") return null;
    // /coach, /coach/<known coach tab>, /coach/clients[/<id>[/<known tab>]]
    if (parts.length === 1) return "/";
    if (parts.length === 2 && COACH_TABS.has(parts[1])) return "/";
    if (parts[1] === "clients" && parts.length <= 3) return "/";
    if (parts[1] === "clients" && parts.length === 4 && COACH_CLIENT_TABS.has(parts[3])) return "/";
    return null; // /coach/<garbage> stays a real 404
  }

  if (role === "coach") {
    if (parts[0] === "coach") return null;
    if (parts.length === 0) return "/coach"; // logged in at the client root
    if (parts.length === 1 && CLIENT_TABS.has(parts[0])) return "/coach";
    if (parts.length === 1 && COACH_TABS.has(parts[0])) return `/coach/${parts[0]}`;
    return null; // unknown URL stays a real 404
  }

  return null;
}
