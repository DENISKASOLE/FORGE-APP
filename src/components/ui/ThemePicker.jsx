import { THEMES, useTheme } from "../../lib/theme.js";

// Muse-style theme picker: a preview card per theme (mini canvas, sand hero
// bar, text lines, colour dots), name + description, selected ring + check.
// Applies instantly and persists per device via useTheme.
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" style={{ display: "grid", gap: 10 }}>
      {THEMES.map((t) => {
        const selected = theme === t.id;
        const p = t.preview;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(t.id)}
            style={{
              display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left",
              padding: 12, borderRadius: 18, cursor: "pointer",
              background: "var(--card)",
              border: selected ? "2px solid var(--ink)" : "var(--hairline) solid var(--line)",
              boxShadow: selected ? "0 10px 26px -16px var(--glass-shadow)" : "none",
              fontFamily: "var(--sans)", color: "var(--ink)",
            }}
          >
            <span aria-hidden="true" style={{
              width: 74, height: 56, flexShrink: 0, borderRadius: 12, padding: 7,
              background: p.canvas, border: "1px solid rgba(0,0,0,.08)",
              display: "flex", flexDirection: "column", gap: 5, boxSizing: "border-box",
            }}>
              <span style={{ height: 16, borderRadius: 6, background: p.hero, display: "block" }} />
              <span style={{ height: 5, width: "72%", borderRadius: 99, background: p.ink, opacity: 0.75, display: "block" }} />
              <span style={{ height: 5, width: "48%", borderRadius: 99, background: p.ink, opacity: 0.35, display: "block" }} />
              <span style={{ display: "flex", gap: 4, marginTop: "auto" }}>
                {[p.hero, p.accent, p.active, p.ink].map((c, i) => (
                  <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: c, border: "1px solid rgba(0,0,0,.10)", display: "block" }} />
                ))}
              </span>
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontFamily: "var(--display)", fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>{t.name}</span>
              <span style={{ display: "block", fontSize: 12, color: "var(--ink-2)", marginTop: 2 }}>{t.description}</span>
            </span>
            <span aria-hidden="true" style={{
              width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
              background: selected ? "var(--ink)" : "transparent",
              color: selected ? "var(--page)" : "transparent",
              border: selected ? "none" : "1.5px solid var(--line-strong)",
              fontSize: 13, fontWeight: 800, lineHeight: 1,
            }}>✓</span>
          </button>
        );
      })}
    </div>
  );
}
