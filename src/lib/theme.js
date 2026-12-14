import { useEffect, useState } from "react";

const THEME_KEY = "forge_theme";
const THEME_VERSION_KEY = "forge_theme_v";
const THEME_VERSION = "3";

// Premium theme set (Dec 2026). Sand/beige hero surfaces are the centre of
// every theme; green/blue identities stay restrained. `preview` colours are
// only for the Settings picker cards and the browser chrome colour.
export const THEMES = [
  {
    id: "sandstone",
    name: "Sandstone",
    description: "Warm cream, sand and clay",
    metaColor: "#F7F0E7",
    dark: false,
    preview: { canvas: "#F7F0E7", card: "#FFFDF9", hero: "#E9DCCB", ink: "#26241F", accent: "#A2674E", active: "#40584C" },
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Warm black and copper",
    metaColor: "#12100E",
    dark: true,
    preview: { canvas: "#12100E", card: "#1E1B17", hero: "#2C261E", ink: "#F6F0E7", accent: "#C98B6B", active: "#7FA98A" },
  },
  {
    id: "porcelain",
    name: "Porcelain",
    description: "Cool white and sage grey",
    metaColor: "#F4F5F3",
    dark: false,
    preview: { canvas: "#F4F5F3", card: "#FFFFFF", hero: "#E4E8E3", ink: "#1E2422", accent: "#5B6B73", active: "#3E5C4B" },
  },
  {
    id: "forest",
    name: "Forest",
    description: "Sage cream and deep green",
    metaColor: "#EEF2EA",
    dark: false,
    preview: { canvas: "#EEF2EA", card: "#FDFEFB", hero: "#DCE7D8", ink: "#223528", accent: "#2F4A3A", active: "#2F4A3A" },
  },
  {
    id: "ocean",
    name: "Ocean",
    description: "Pale mist and deep ocean",
    metaColor: "#EDF2F5",
    dark: false,
    preview: { canvas: "#EDF2F5", card: "#FFFFFF", hero: "#D8E5EE", ink: "#1C2E3A", accent: "#23465E", active: "#23465E" },
  },
];

export const THEME_IDS = THEMES.map((t) => t.id);
export const DEFAULT_THEME = "sandstone";

// Legacy light/dark values migrate to their premium equivalents; anything
// unrecognised falls back to the default rather than breaking the app.
export function resolveTheme(value) {
  if (THEME_IDS.includes(value)) return value;
  if (value === "dark") return "midnight";
  return DEFAULT_THEME;
}

export function themeMeta(id) {
  return THEMES.find((t) => t.id === resolveTheme(id)) || THEMES[0];
}

export function getStoredTheme() {
  if (typeof localStorage === "undefined") return DEFAULT_THEME;
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
    const resolved = resolveTheme(saved);
    if (localStorage.getItem(THEME_VERSION_KEY) !== THEME_VERSION || saved !== resolved) {
      localStorage.setItem(THEME_KEY, resolved);
      localStorage.setItem(THEME_VERSION_KEY, THEME_VERSION);
    }
    return resolved;
  } catch {
    return resolveTheme(saved);
  }
}

export function applyTheme(theme) {
  const resolved = resolveTheme(theme);
  const meta = themeMeta(resolved);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.style.colorScheme = meta.dark ? "dark" : "light";
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", meta.metaColor);
  }
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(THEME_KEY, resolved);
      localStorage.setItem(THEME_VERSION_KEY, THEME_VERSION);
    } catch { /* private mode: theme still applies for this session */ }
  }
  return resolved;
}

// The <head> inline script in index.html already sets data-theme before
// first paint (avoiding a flash); this hook lets components read and
// change it afterward, staying in sync with what's on <html>.
export function useTheme() {
  const [theme, setThemeState] = useState(getStoredTheme);
  useEffect(() => { applyTheme(theme); }, [theme]);
  function setTheme(next) { setThemeState(resolveTheme(next)); }
  return { theme, setTheme };
}
