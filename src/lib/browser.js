import { useEffect, useState } from "react";
import { DEFAULT_TIME_SLOTS, TIMED_EXERCISES } from "./constants.js";

export function isTimedExercise(name = "") {
  const n = String(name).toLowerCase();
  return TIMED_EXERCISES.some((x) => n.includes(x));
}
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
export function ensureMobileViewport() {
  if (typeof document === "undefined") return;
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "viewport");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover");
  document.documentElement.style.maxWidth = "100%";
  document.body.style.maxWidth = "100%";
  document.body.style.overflowX = "hidden";
}
// Coach-only breakpoint ladder (tablet phases 1-2, approved mockups):
// phone <=600 unchanged bottom nav, 601-1023 icon rail, >=1024 sidebar.
// Client app never uses this; its useIsMobile(520) behaviour is untouched.
export function coachLayoutForWidth(width) {
  if (!width || width <= 600) return "phone";
  if (width <= 1023) return "rail";
  return "sidebar";
}
export function useCoachLayout() {
  const [layout, setLayout] = useState(() => coachLayoutForWidth(typeof window !== "undefined" ? window.innerWidth : 0));
  useEffect(() => {
    const onResize = () => setLayout(coachLayoutForWidth(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return layout;
}
// Dedicated desktop coach web layout (Denis, 2026-12-25): at computer
// width the coach side gets its own dense multi-pane layout instead of
// the tablet sidebar stretched wide. Additive only - coachLayoutForWidth
// above is unchanged, so phone/tablet behaviour cannot move.
export const COACH_DESKTOP_MIN_WIDTH = 1180;
export function isCoachDesktopWidth(width) {
  return !!width && width >= COACH_DESKTOP_MIN_WIDTH;
}
export function useCoachDesktop() {
  const [desktop, setDesktop] = useState(() => isCoachDesktopWidth(typeof window !== "undefined" ? window.innerWidth : 0));
  useEffect(() => {
    const onResize = () => setDesktop(isCoachDesktopWidth(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return desktop;
}
export function useIsMobile(breakpoint = 760) {
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" ? window.innerWidth <= breakpoint : false);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= breakpoint);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return isMobile;
}
// iOS keyboard detection: the visual viewport shrinks by roughly the
// keyboard height while window.innerHeight (layout viewport) stays put.
// Fixed bottom bars otherwise ride up above the keyboard on iOS.
export function keyboardOpenFromViewport(innerHeight, visualHeight) {
  if (!innerHeight || !visualHeight) return false;
  return innerHeight - visualHeight > 120;
}
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return undefined;
    const check = () => setOpen(keyboardOpenFromViewport(window.innerHeight, vv.height));
    check();
    vv.addEventListener("resize", check);
    vv.addEventListener("scroll", check);
    return () => { vv.removeEventListener("resize", check); vv.removeEventListener("scroll", check); };
  }, []);
  return open;
}
export function normalizeSlotLabel(value = "") {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const match = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return raw.toUpperCase();
  const hour = Number(match[1]);
  const mins = match[2] || "00";
  const period = match[3] ? match[3].toUpperCase() : "";
  return `${hour}:${mins}${period ? ` ${period}` : ""}`;
}
export function timeKey(value = "") {
  return normalizeSlotLabel(value).toLowerCase().replace(/\s+/g, " ").trim();
}
export function normalizeSlots(raw) {
  const hasAmPm = Array.isArray(raw) && raw.some((s) => /\b(am|pm)\b/i.test(typeof s === "string" ? s : s?.label || s?.time || ""));
  const source = Array.isArray(raw) && raw.length && hasAmPm ? raw : DEFAULT_TIME_SLOTS;
  return source.map((s, i) => {
    const label = normalizeSlotLabel(typeof s === "string" ? s : s.label || s.time || String(s));
    return { id: typeof s === "object" && s.id ? s.id : `slot_${i}_${label}`, label };
  });
}
