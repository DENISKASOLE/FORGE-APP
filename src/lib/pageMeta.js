const TITLES = {
  "/": "Today", "/program": "Train", "/nutrition": "Nutrition", "/progress": "Progress",
  "/progress_hub": "Progress", "/profile": "Settings", "/home": "Today", "/photos": "Photos",
  "/schedule": "Schedule", "/packages": "Packages", "/sessions": "Sessions", "/challenge": "Challenge",
  "/checkins": "Check-in", "/learn": "Learn", "/intake": "Intake", "/payments": "Payments",
  "/invite": "Invite", "/notes": "Notes", "/messages": "Messages", "/notifications": "Notifications",
  "/coach": "Coach", "/coach/clients": "Clients", "/coach/tools": "Tools", "/coach/alerts": "Alerts",
  "/coach/settings": "Settings", "/coach/templates": "Programs", "/coach/exercise_library": "Exercise Library",
  "/coach/calendar": "Calendar", "/coach/analytics": "Analytics", "/coach/trials": "Trials",
  "/coach/challenges": "Challenges", "/coach/buddypairs": "Buddy Pairs", "/coach/content": "Content",
  "/coach/packages": "Packages", "/coach/finances": "Finances", "/coach/forms": "Intake Forms",
  "/coach/broadcast": "Broadcast", "/coach/automations": "Automations", "/coach/foods": "Foods",
  "/coach/nutrition_dashboard": "Nutrition",
};
export function pageTitleFor(pathname) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (TITLES[clean]) return `${TITLES[clean]} · Forge`;
  const clientTab = clean.match(/^\/coach\/clients\/[^/]+\/(.+)$/)?.[1];
  if (clientTab && TITLES[`/${clientTab}`]) return `${TITLES[`/${clientTab}`]} · Forge`;
  if (clean.startsWith("/coach/clients/")) return "Client · Forge";
  return "Forge by Coach Denis";
}
export function applyPageMeta(pathname) {
  if (typeof document === "undefined") return;
  const title = pageTitleFor(pathname);
  document.title = title;
  const url = `https://app.forgeperformance.online${pathname === "/" ? "/" : pathname}`;
  const set = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
  set('link[rel="canonical"]', "href", url);
  set('meta[property="og:title"]', "content", title);
  set('meta[property="og:url"]', "content", url);
  set('meta[name="twitter:title"]', "content", title);
}
